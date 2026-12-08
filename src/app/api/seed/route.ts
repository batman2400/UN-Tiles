import { NextRequest, NextResponse } from "next/server";
import { revalidatePath, revalidateTag } from "next/cache";
import { createClient } from "@/utils/supabase/server";
import catalogSeed from "@/data/catalog.json";
import { CATALOG_CACHE_TAG } from "@/data/products";
import { logAdminAction } from "@/lib/auditLog";

export async function POST(request: NextRequest) {
  try {
    const supabase = await createClient();

    // Require admin authentication before allowing seed
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json({ error: "Authentication required." }, { status: 401 });
    }

    const { data: profile } = await supabase
      .from("profiles")
      .select("role")
      .eq("id", user.id)
      .single();

    if (!profile || profile.role !== "admin") {
      return NextResponse.json({ error: "Admin access required." }, { status: 403 });
    }

    const body = await request.json().catch(() => ({}));
    const overwrite = body?.overwrite === true;

    const categoryRows = catalogSeed.categories.map((category) => ({
      slug: category.slug,
      name: category.name,
      image: category.image,
    }));

    const productRows = catalogSeed.products.map((product) => ({
      id: product.id,
      sku: product.sku,
      name: product.name,
      dimensions: product.dimensions,
      price_per_sqft: product.pricePerSqFt,
      image: product.image,
      category_slug: product.categorySlug,
      featured: product.featured,
      finish: product.finish,
      application: product.application,
      stock_sqft: Number(product.stockSqFt) || 1000,
    }));

    const errors: string[] = [];

    const { error: catErr } = await supabase.from("categories").upsert(categoryRows, {
      onConflict: "slug",
      ignoreDuplicates: !overwrite,
    });
    if (catErr) errors.push(`Categories: ${catErr.message}`);

    const { error: prodErr } = await supabase.from("products").upsert(productRows, {
      onConflict: "id",
      ignoreDuplicates: !overwrite,
    });
    if (prodErr) errors.push(`Products: ${prodErr.message}`);

    const categoriesCount = catErr ? 0 : categoryRows.length;
    const productsCount = prodErr ? 0 : productRows.length;

    await logAdminAction(supabase, {
      adminId: user.id,
      adminEmail: user.email,
      action: "catalog.seeded",
      entityType: "product",
      entityId: "seed",
      details: {
        overwrite,
        categories: categoriesCount,
        products: productsCount,
        errorsCount: errors.length,
      },
    });

    revalidateTag(CATALOG_CACHE_TAG, { expire: 0 });
    revalidatePath("/");
    revalidatePath("/collections");
    revalidatePath("/collections/[id]", "page");
    revalidatePath("/collections/category/[slug]", "page");
    revalidatePath("/tile-prices-sri-lanka");
    revalidatePath("/llms-full.txt");
    revalidatePath("/planner");
    revalidatePath("/sitemap.xml");
    revalidatePath("/admin");
    revalidatePath("/admin/inventory");

    return NextResponse.json({
      success: errors.length === 0,
      message: overwrite ? "Seed overwrite complete" : "Seed missing records complete",
      seeded: {
        categories: categoriesCount,
        products: productsCount,
      },
      errors: errors.length > 0 ? errors : undefined,
    });
  } catch (error) {
    console.error("[/api/seed] Error:", error);
    return NextResponse.json(
      { success: false, error: "Catalog seeding failed. Check server logs for details." },
      { status: 500 }
    );
  }
}

export async function GET() {
  return NextResponse.json(
    { error: "Method Not Allowed. Database seeding requires a POST request with admin credentials." },
    { status: 405, headers: { Allow: "POST" } }
  );
}
