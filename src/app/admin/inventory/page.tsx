import { redirect } from "next/navigation";
import { createClient } from "@/utils/supabase/server";
import { InventoryTable, type AdminProduct, type StockFilter } from "./InventoryTable";

export default async function AdminInventoryPage({
  searchParams,
}: {
  searchParams: Promise<{ stock?: string; category?: string }>;
}) {
  const supabase = await createClient();
  const resolvedParams = await searchParams;

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) redirect("/login");

  const [profileRes, productsRes, categoriesRes] = await Promise.all([
    supabase
      .from("profiles")
      .select("role")
      .eq("id", user.id)
      .single(),
    supabase
      .from("products")
      .select("id, sku, name, stock_sqft, price_per_sqft, category_slug, image, dimensions, finish, application")
      .order("sku", { ascending: true }),
    supabase
      .from("categories")
      .select("name, slug")
      .order("name", { ascending: true }),
  ]);

  const profile = profileRes.data;
  const error = productsRes.error;

  if (!profile || profile.role !== "admin") {
    redirect("/login");
  }

  if (error) {
    console.error("Failed to load inventory:", error);
  }

  const adminProducts: AdminProduct[] = (productsRes.data ?? []).map((row) => ({
    id: row.id,
    sku: row.sku,
    name: row.name,
    stock_sqft: Number(row.stock_sqft),
    price_per_sqft: Number(row.price_per_sqft),
    category_slug: row.category_slug,
    image: row.image,
    dimensions: row.dimensions ?? "",
    finish: row.finish ?? "",
    application: row.application ?? "",
  }));

  const categories = categoriesRes.data ?? [];
  const rawStock = resolvedParams.stock;
  const initialStockFilter: StockFilter =
    rawStock === "low" || rawStock === "out" ? rawStock : "all";
  const initialCategoryFilter =
    resolvedParams.category && categories.some((c) => c.slug === resolvedParams.category)
      ? resolvedParams.category
      : "all";

  return (
    <div className="max-w-[1360px] mx-auto">
      <InventoryTable
        initialProducts={adminProducts}
        categories={categories}
        initialStockFilter={initialStockFilter}
        initialCategoryFilter={initialCategoryFilter}
      />
    </div>
  );
}
