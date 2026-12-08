import Link from "next/link";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { getCatalogData } from "@/data/products";
import { ProductCard } from "@/components/ProductCard";
import { ChevronRight, ArrowRight, Calculator, Sparkles, Truck, MapPin } from "lucide-react";
import {
  buildBreadcrumbJsonLd,
  buildOfferShippingDetails,
  buildMerchantReturnPolicy,
  buildPageMetadata,
  ORG_ID,
  safeJsonLd,
  SITE_URL,
  toAbsoluteImageUrl,
} from "@/lib/seo";

export const revalidate = 86400;

interface CategoryPageProps {
  params: Promise<{ slug: string }>;
}

const LKR_FORMATTER = new Intl.NumberFormat("en-LK", {
  style: "currency",
  currency: "LKR",
  minimumFractionDigits: 0,
  maximumFractionDigits: 0,
});

const CATEGORY_COPY: Record<
  string,
  {
    intro: string;
    usageTips: string[];
  }
> = {
  floor: {
    intro:
      "Engineered for living rooms, bedrooms, corridors, and commercial lobbies across Sri Lanka. Choose from polished marble-look porcelain, subtle travertine, and slip-resistant matte finishes.",
    usageTips: [
      "120x60 cm and 80x80 cm slabs minimize grout lines in open-plan Sri Lankan homes.",
      "Allow a 10% wastage buffer for straight layouts and 12–15% for L-shaped or staggered joints.",
      "All floor tiles ship islandwide from our Colombo 05 warehouse or can be inspected in person.",
    ],
  },
  wall: {
    intro:
      "Designed for bathrooms, kitchen backsplashes, shower enclosures, and feature walls. Moisture-resistant glazed ceramic and porcelain bodies simplify cleaning in tropical humidity.",
    usageTips: [
      "Pair glossy wall tiles with matte or textured floor tiles for safe wet-area contrast.",
      "Use our Smart Tile Planner to compute exact cut counts around niches and doorways.",
      "Order all boxes for a room in a single batch to ensure uniform shade and caliber.",
    ],
  },
  mosaics: {
    intro:
      "Mesh-mounted geometric, hexagon, arabesque, picket, and square mosaics tailored for shower floors, kitchen splashbacks, vanity surrounds, and architectural accents.",
    usageTips: [
      "Higher grout-line density naturally increases underfoot grip in wet shower zones.",
      "Ideal for curved walls, recessed bathroom niches, and decorative border strips.",
      "Available in ceramic, porcelain, and glass-blend sheets with transparent per-sqft pricing.",
    ],
  },
  "pool-tiles": {
    intro:
      "Vitrified, chemical- and UV-resistant swimming pool tiles crafted for residential lap pools, resort decks, infinity edges, and water features across Sri Lanka.",
    usageTips: [
      "Non-porous vitrified glaze resists chlorine, saltwater, and algae buildup.",
      "Select cobalt, deep teal, or mineral blue tones to shape water depth reflection.",
      "Verify adhesive and waterproof grout compatibility (C2S1/epoxy) before installation.",
    ],
  },
};

export async function generateStaticParams() {
  const { categories } = await getCatalogData();
  return categories.map((c) => ({ slug: c.slug }));
}

export async function generateMetadata({ params }: CategoryPageProps): Promise<Metadata> {
  const { slug } = await params;
  const { allProducts, categories } = await getCatalogData();
  const category = categories.find((c) => c.slug === slug);

  if (!category) {
    return { title: "Category Not Found" };
  }

  const categoryProducts = allProducts.filter((p) => p.categorySlug === slug);
  const prices = categoryProducts.map((p) => p.pricePerSqft).filter((n) => n > 0);
  const minPrice = prices.length ? Math.min(...prices) : 1500;
  const maxPrice = prices.length ? Math.max(...prices) : 3500;

  return buildPageMetadata({
    title: `${category.name} in Sri Lanka — Prices & Styles`,
    description: `Buy ${categoryProducts.length} curated ${category.name.toLowerCase()} in Sri Lanka from ${LKR_FORMATTER.format(minPrice)} to ${LKR_FORMATTER.format(maxPrice)} per sq ft. Transparent LKR pricing, Colombo 05 showroom, and islandwide delivery.`,
    path: `/collections/category/${category.slug}`,
    keywords: [
      `${category.name.toLowerCase()} sri lanka`,
      `buy ${category.name.toLowerCase()} sri lanka`,
      `${category.name.toLowerCase()} prices in sri lanka`,
      `${category.name.toLowerCase()} colombo`,
      "un tiles sri lanka",
    ],
    image: toAbsoluteImageUrl(category.image),
    imageAlt: `${category.name} collection at UN Tiles Sri Lanka`,
  });
}

export default async function CategoryPage({ params }: CategoryPageProps) {
  const { slug } = await params;
  const { allProducts, categories } = await getCatalogData();
  const category = categories.find((c) => c.slug === slug);

  if (!category) {
    notFound();
  }

  const categoryProducts = allProducts.filter((p) => p.categorySlug === slug);
  const prices = categoryProducts.map((p) => p.pricePerSqft).filter((n) => n > 0);
  const minPrice = prices.length ? Math.min(...prices) : 0;
  const maxPrice = prices.length ? Math.max(...prices) : 0;
  const uniqueDimensions = Array.from(new Set(categoryProducts.map((p) => p.dimensions)));
  const uniqueFinishes = Array.from(new Set(categoryProducts.map((p) => p.finish)));
  const copy = CATEGORY_COPY[slug] ?? {
    intro: `Explore ${category.name.toLowerCase()} stocked by UN Tiles (Unicorn Enterprises) in Colombo 05 with transparent per-sqft LKR pricing and islandwide delivery.`,
    usageTips: [
      "Transparent LKR per square foot pricing across all in-stock designs.",
      "Inspect physical samples at No. 161/A, Polhengoda Road, Colombo 05.",
      "Use our Smart Tile Planner to estimate box counts and cut wastage.",
    ],
  };

  const breadcrumbJsonLd = buildBreadcrumbJsonLd([
    { name: "Home", path: "/" },
    { name: "Collections", path: "/collections" },
    { name: category.name, path: `/collections/category/${category.slug}` },
  ]);

  const shippingDetails = buildOfferShippingDetails();
  const returnPolicy = buildMerchantReturnPolicy();

  const itemListJsonLd = {
    "@context": "https://schema.org",
    "@type": "ItemList",
    name: `${category.name} in Sri Lanka — UN Tiles`,
    description: `${categoryProducts.length} ${category.name.toLowerCase()} available at UN Tiles Sri Lanka.`,
    numberOfItems: categoryProducts.length,
    itemListElement: categoryProducts.map((product, index) => ({
      "@type": "ListItem",
      position: index + 1,
      url: `${SITE_URL}/collections/${product.id}`,
      item: {
        "@type": "Product",
        name: product.name,
        sku: product.sku || product.id,
        url: `${SITE_URL}/collections/${product.id}`,
        description: `${product.name} — ${product.dimensions}, ${product.finish} finish ${product.category} tile.`,
        image: toAbsoluteImageUrl(product.image),
        category: product.category,
        brand: { "@type": "Brand", name: "UN Tiles" },
        offers: {
          "@type": "Offer",
          url: `${SITE_URL}/collections/${product.id}`,
          price: product.pricePerSqft,
          priceCurrency: "LKR",
          priceValidUntil: "2027-12-31",
          itemCondition: "https://schema.org/NewCondition",
          priceSpecification: {
            "@type": "UnitPriceSpecification",
            price: product.pricePerSqft,
            priceCurrency: "LKR",
            unitText: "sq ft",
          },
          availability:
            product.stockSqft > 0
              ? "https://schema.org/InStock"
              : "https://schema.org/OutOfStock",
          shippingDetails,
          hasMerchantReturnPolicy: returnPolicy,
          seller: { "@id": ORG_ID },
        },
      },
    })),
  };

  return (
    <div className="min-h-screen bg-background text-on-surface pt-24 sm:pt-28 pb-20">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: safeJsonLd(breadcrumbJsonLd) }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: safeJsonLd(itemListJsonLd) }}
      />

      <div className="max-w-7xl mx-auto px-4 sm:px-6 space-y-10">
        {/* Breadcrumb */}
        <nav aria-label="Breadcrumb" className="flex items-center gap-2 text-xs text-on-surface-variant flex-wrap">
          <Link href="/" className="hover:text-accent transition-colors">
            Home
          </Link>
          <ChevronRight className="w-3.5 h-3.5 text-outline" />
          <Link href="/collections" className="hover:text-accent transition-colors">
            Collections
          </Link>
          <ChevronRight className="w-3.5 h-3.5 text-outline" />
          <span className="font-semibold text-on-surface">{category.name}</span>
        </nav>

        {/* Category Header */}
        <header className="rounded-3xl border border-outline/25 bg-surface-container-low/70 p-6 sm:p-10 space-y-6">
          <div className="max-w-3xl space-y-3">
            <p className="text-xs uppercase tracking-[0.2em] text-amber-800 font-semibold">
              UN Tiles Sri Lanka · Category Catalog
            </p>
            <h1 className="text-3xl sm:text-4xl md:text-5xl font-display font-bold tracking-tight text-on-surface">
              {category.name} in Sri Lanka
            </h1>
            <p className="text-sm sm:text-base text-on-surface-variant leading-relaxed">
              {copy.intro}
            </p>
          </div>

          {/* Live Fact Strip */}
          <dl className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-2">
            <div className="rounded-2xl bg-white/80 border border-outline/20 p-4">
              <dt className="text-[11px] uppercase tracking-wider text-on-surface-variant">Styles in Catalog</dt>
              <dd className="text-lg font-display font-bold text-on-surface mt-1">
                {categoryProducts.length} Designs
              </dd>
            </div>
            <div className="rounded-2xl bg-white/80 border border-outline/20 p-4">
              <dt className="text-[11px] uppercase tracking-wider text-on-surface-variant">Price Range / Sq Ft</dt>
              <dd className="text-lg font-display font-bold text-on-surface mt-1">
                {LKR_FORMATTER.format(minPrice)} – {LKR_FORMATTER.format(maxPrice)}
              </dd>
            </div>
            <div className="rounded-2xl bg-white/80 border border-outline/20 p-4">
              <dt className="text-[11px] uppercase tracking-wider text-on-surface-variant">Sizes Stocked</dt>
              <dd className="text-sm font-semibold text-on-surface mt-1 truncate" title={uniqueDimensions.join(", ")}>
                {uniqueDimensions.slice(0, 3).join(", ")}
                {uniqueDimensions.length > 3 ? ` +${uniqueDimensions.length - 3}` : ""}
              </dd>
            </div>
            <div className="rounded-2xl bg-white/80 border border-outline/20 p-4">
              <dt className="text-[11px] uppercase tracking-wider text-on-surface-variant">Finishes</dt>
              <dd className="text-sm font-semibold text-on-surface mt-1 truncate" title={uniqueFinishes.join(", ")}>
                {uniqueFinishes.join(", ")}
              </dd>
            </div>
          </dl>

          {/* Sibling Category Switcher */}
          <nav aria-label="Browse categories" className="flex flex-wrap items-center gap-2 pt-2">
            <Link
              href="/collections"
              className="px-4 py-2 rounded-full text-xs font-semibold border border-outline/30 bg-white text-on-surface-variant hover:text-on-surface hover:border-outline transition-colors"
            >
              All Tiles ({allProducts.length})
            </Link>
            {categories.map((cat) => {
              const active = cat.slug === slug;
              return (
                <Link
                  key={cat.slug}
                  href={`/collections/category/${cat.slug}`}
                  aria-current={active ? "page" : undefined}
                  className={`px-4 py-2 rounded-full text-xs font-semibold transition-colors ${
                    active
                      ? "bg-zinc-900 text-white"
                      : "border border-outline/30 bg-white text-on-surface-variant hover:text-on-surface hover:border-outline"
                  }`}
                >
                  {cat.name} ({cat.items})
                </Link>
              );
            })}
          </nav>
        </header>

        {/* Full SSR Product Grid */}
        <section aria-label={`${category.name} product list`} className="space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-xl sm:text-2xl font-display font-bold text-on-surface">
              All {category.name} ({categoryProducts.length})
            </h2>
            <Link
              href="/tile-prices-sri-lanka"
              className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-amber-800 hover:underline"
            >
              <span>Compare Sri Lanka Tile Prices</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>

          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4 sm:gap-6 items-stretch">
            {categoryProducts.map((product, idx) => (
              <ProductCard key={product.id} product={product} priority={idx < 4} />
            ))}
          </div>
        </section>

        {/* Category Buying Guide & Tools */}
        <section className="rounded-3xl border border-outline/25 bg-surface-container-low/60 p-6 sm:p-10 grid grid-cols-1 lg:grid-cols-3 gap-8">
          <div className="lg:col-span-2 space-y-4">
            <h2 className="text-2xl font-display font-bold text-on-surface">
              Buying {category.name} at UN Tiles Colombo
            </h2>
            <ul className="space-y-2.5 text-sm text-on-surface-variant">
              {copy.usageTips.map((tip) => (
                <li key={tip} className="flex items-start gap-2.5">
                  <span className="mt-1.5 w-1.5 h-1.5 rounded-full bg-amber-700 shrink-0" aria-hidden="true" />
                  <span>{tip}</span>
                </li>
              ))}
            </ul>
            <div className="flex flex-wrap gap-3 pt-2 text-xs text-on-surface-variant">
              <span className="inline-flex items-center gap-1.5">
                <MapPin className="w-3.5 h-3.5 text-accent" />
                No. 161/A, Polhengoda Road, Colombo 05 (Mon–Sat, 9 AM – 6 PM)
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Truck className="w-3.5 h-3.5 text-accent" />
                Islandwide Sri Lanka delivery
              </span>
            </div>
          </div>

          <div className="flex flex-col justify-center gap-3">
            <Link
              href="/planner"
              className="inline-flex items-center justify-between gap-3 px-5 py-3.5 rounded-xl bg-zinc-900 text-white text-xs font-semibold uppercase tracking-wider hover:bg-black transition-colors"
            >
              <span className="inline-flex items-center gap-2">
                <Calculator className="w-4 h-4 text-amber-300" />
                Calculate Room &amp; Cuts
              </span>
              <ArrowRight className="w-4 h-4" />
            </Link>
            <Link
              href="/visual-search"
              className="inline-flex items-center justify-between gap-3 px-5 py-3.5 rounded-xl border border-outline/40 bg-white text-on-surface text-xs font-semibold uppercase tracking-wider hover:border-accent transition-colors"
            >
              <span className="inline-flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-amber-800" />
                Match Photo with AI Finder
              </span>
              <ArrowRight className="w-4 h-4" />
            </Link>
          </div>
        </section>
      </div>
    </div>
  );
}
