import Link from "next/link";
import type { Metadata } from "next";
import { getCatalogData } from "@/data/products";
import { ChevronRight, ArrowRight, Calculator, Sparkles, MapPin, Clock } from "lucide-react";
import {
  buildBreadcrumbJsonLd,
  buildPageMetadata,
  BUSINESS_ADDRESS,
  BUSINESS_HOURS_DISPLAY,
  BUSINESS_PHONE,
  ORG_ID,
  safeJsonLd,
  SITE_URL,
} from "@/lib/seo";

export const revalidate = 86400;

export const metadata: Metadata = buildPageMetadata({
  title: "Tile Prices in Sri Lanka (2026) — Per Sq Ft LKR Guide",
  description:
    "Check 2026 tile prices in Sri Lanka per square foot in LKR. Compare UN Tiles live rates across Floor Tiles, Wall Tiles, Mosaics, and Pool Tiles (LKR 1,500–3,500/sq ft) with wastage and room budgeting tips.",
  path: "/tile-prices-sri-lanka",
  type: "article",
  keywords: [
    "tile prices in sri lanka",
    "tile price per sq ft sri lanka",
    "floor tile price in sri lanka",
    "wall tile price in sri lanka",
    "porcelain tile price sri lanka",
    "2x2 tile price in sri lanka",
    "60x60 tile price sri lanka",
    "pool tile price sri lanka",
    "un tiles price list",
  ],
});

const LKR = new Intl.NumberFormat("en-LK", {
  style: "currency",
  currency: "LKR",
  minimumFractionDigits: 0,
  maximumFractionDigits: 0,
});

export default async function TilePricesSriLankaPage() {
  const { allProducts, categories } = await getCatalogData();

  const allPrices = allProducts.map((p) => p.pricePerSqft).filter((n) => n > 0);
  const globalMin = allPrices.length ? Math.min(...allPrices) : 1500;
  const globalMax = allPrices.length ? Math.max(...allPrices) : 3500;

  const categoryRows = categories.map((cat) => {
    const items = allProducts.filter((p) => p.categorySlug === cat.slug);
    const prices = items.map((p) => p.pricePerSqft).filter((n) => n > 0);
    const min = prices.length ? Math.min(...prices) : 0;
    const max = prices.length ? Math.max(...prices) : 0;
    const avg = prices.length
      ? Math.round(prices.reduce((sum, n) => sum + n, 0) / prices.length)
      : 0;
    const dims = Array.from(new Set(items.map((p) => p.dimensions)));
    return {
      slug: cat.slug,
      name: cat.name,
      count: items.length,
      min,
      max,
      avg,
      dims,
    };
  });

  const dimensionMap = new Map<string, number[]>();
  for (const product of allProducts) {
    if (!product.dimensions || product.pricePerSqft <= 0) continue;
    const list = dimensionMap.get(product.dimensions) ?? [];
    list.push(product.pricePerSqft);
    dimensionMap.set(product.dimensions, list);
  }
  const dimensionRows = Array.from(dimensionMap.entries())
    .map(([dimension, prices]) => ({
      dimension,
      count: prices.length,
      min: Math.min(...prices),
      max: Math.max(...prices),
      avg: Math.round(prices.reduce((s, n) => s + n, 0) / prices.length),
    }))
    .sort((a, b) => b.count - a.count);

  const finishMap = new Map<string, { prices: number[]; categories: Set<string> }>();
  for (const product of allProducts) {
    if (!product.finish || product.pricePerSqft <= 0) continue;
    const entry = finishMap.get(product.finish) ?? { prices: [], categories: new Set() };
    entry.prices.push(product.pricePerSqft);
    entry.categories.add(product.category);
    finishMap.set(product.finish, entry);
  }
  const finishRows = Array.from(finishMap.entries())
    .map(([finish, data]) => ({
      finish,
      count: data.prices.length,
      min: Math.min(...data.prices),
      max: Math.max(...data.prices),
      categories: Array.from(data.categories),
    }))
    .sort((a, b) => b.count - a.count);

  const floorRow = categoryRows.find((r) => r.slug === "floor");
  const wallRow = categoryRows.find((r) => r.slug === "wall");
  const mosaicRow = categoryRows.find((r) => r.slug === "mosaics");
  const poolRow = categoryRows.find((r) => r.slug === "pool-tiles");

  const faqItems = [
    {
      question: "What are the tile prices in Sri Lanka per square foot at UN Tiles?",
      answer: `Across our ${allProducts.length}-style live catalog at UN Tiles, prices range from ${LKR.format(globalMin)} to ${LKR.format(globalMax)} per sq ft. Floor tiles cost ${LKR.format(floorRow?.min ?? 1500)}–${LKR.format(floorRow?.max ?? 3500)}/sq ft, wall tiles ${LKR.format(wallRow?.min ?? 1500)}–${LKR.format(wallRow?.max ?? 3400)}/sq ft, mosaics ${LKR.format(mosaicRow?.min ?? 1500)}–${LKR.format(mosaicRow?.max ?? 2850)}/sq ft, and pool tiles ${LKR.format(poolRow?.min ?? 1500)}–${LKR.format(poolRow?.max ?? 2550)}/sq ft.`,
    },
    {
      question: "How much does a 10x12 ft room cost to tile in Sri Lanka?",
      answer: `A 10x12 ft room is 120 sq ft. Adding a standard 10% cutting wastage buffer brings the required quantity to 132 sq ft. At UN Tiles catalog rates (${LKR.format(globalMin)}–${LKR.format(globalMax)}/sq ft), tile material costs between ${LKR.format(132 * globalMin)} and ${LKR.format(132 * globalMax)} depending on the selected design and size.`,
    },
    {
      question: "How much extra tile wastage should I budget for cuts?",
      answer:
        "Add 10% extra for standard rectangular rooms laid in a straight grid, and 12% to 15% for L-shaped rooms, staggered/brick patterns, or large-format 120x60 cm slabs with diagonal walls. You can verify the exact cut count using our free Smart Tile Planner.",
    },
    {
      question: "Does UN Tiles charge per tile or per square foot?",
      answer:
        "All UN Tiles online listings and showroom quotes display transparent pricing per square foot (LKR/sq ft). Product pages and the Smart Tile Planner also estimate the approximate tile piece count for your selected square footage.",
    },
    {
      question: "Where can I inspect tiles and get a project quote in Colombo?",
      answer: `Visit the UN Tiles (Unicorn Enterprises) showroom at ${BUSINESS_ADDRESS} (${BUSINESS_HOURS_DISPLAY}), or call/WhatsApp ${BUSINESS_PHONE}. Islandwide delivery is available across all 25 districts in Sri Lanka.`,
    },
  ];

  const breadcrumbJsonLd = buildBreadcrumbJsonLd([
    { name: "Home", path: "/" },
    { name: "Tile Prices in Sri Lanka", path: "/tile-prices-sri-lanka" },
  ]);

  const faqJsonLd = {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: faqItems.map((item) => ({
      "@type": "Question",
      name: item.question,
      acceptedAnswer: {
        "@type": "Answer",
        text: item.answer,
      },
    })),
  };

  const articleJsonLd = {
    "@context": "https://schema.org",
    "@type": "Article",
    headline: "Tile Prices in Sri Lanka (2026) — Per Sq Ft LKR Pricing Guide",
    description: `Live UN Tiles Sri Lanka tile price breakdown across ${allProducts.length} styles (${LKR.format(globalMin)}–${LKR.format(globalMax)} per sq ft).`,
    url: `${SITE_URL}/tile-prices-sri-lanka`,
    datePublished: "2026-12-08",
    dateModified: "2026-12-08",
    author: { "@id": ORG_ID },
    publisher: { "@id": ORG_ID },
  };

  return (
    <article className="min-h-screen bg-background text-on-surface pt-24 sm:pt-28 pb-20">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: safeJsonLd(breadcrumbJsonLd) }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: safeJsonLd(faqJsonLd) }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: safeJsonLd(articleJsonLd) }}
      />

      <div className="max-w-5xl mx-auto px-4 sm:px-6 space-y-12">
        {/* Breadcrumb */}
        <nav aria-label="Breadcrumb" className="flex items-center gap-2 text-xs text-on-surface-variant flex-wrap">
          <Link href="/" className="hover:text-accent transition-colors">
            Home
          </Link>
          <ChevronRight className="w-3.5 h-3.5 text-outline" />
          <span className="font-semibold text-on-surface">Tile Prices in Sri Lanka</span>
        </nav>

        {/* Editorial Hero / Summary */}
        <header className="rounded-3xl border border-outline/25 bg-surface-container-low/70 p-6 sm:p-10 space-y-5">
          <p className="text-xs uppercase tracking-[0.2em] text-amber-800 font-semibold">
            2026 Sri Lanka Tile Price Index · Live Catalog Data
          </p>
          <h1 className="text-3xl sm:text-4xl md:text-5xl font-display font-bold tracking-tight text-on-surface">
            Tile Prices in Sri Lanka (Per Sq Ft in LKR)
          </h1>
          <p className="text-base text-on-surface-variant leading-relaxed">
            At <strong>UN Tiles (Unicorn Enterprises)</strong>, architectural floor tiles, wall tiles,
            mosaics, and swimming pool tiles are priced transparently per square foot in Sri Lankan
            Rupees (LKR). Across our live catalog of <strong>{allProducts.length} curated designs</strong>,
            rates range from <strong>{LKR.format(globalMin)} to {LKR.format(globalMax)} per sq ft</strong>,
            sourced from China, Vietnam, India, and Lanka Tiles.
          </p>

          <div className="flex flex-wrap gap-3 pt-2">
            <Link
              href="/collections"
              className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-zinc-900 text-white text-xs font-semibold uppercase tracking-wider hover:bg-black transition-colors"
            >
              <span>Browse All {allProducts.length} Tiles</span>
              <ArrowRight className="w-4 h-4" />
            </Link>
            <Link
              href="/planner"
              className="inline-flex items-center gap-2 px-5 py-3 rounded-xl border border-outline/40 bg-white text-on-surface text-xs font-semibold uppercase tracking-wider hover:border-accent transition-colors"
            >
              <Calculator className="w-4 h-4 text-amber-800" />
              <span>Estimate Room Cost</span>
            </Link>
          </div>
        </header>

        {/* Table 1: By Category */}
        <section className="space-y-4">
          <h2 className="text-2xl font-display font-bold text-on-surface">
            1. Tile Prices by Category (LKR per Sq Ft)
          </h2>
          <p className="text-sm text-on-surface-variant">
            Live minimum, maximum, and average per-square-foot prices across UN Tiles&apos; four core categories.
          </p>
          <div className="overflow-x-auto rounded-2xl border border-outline/25 bg-white shadow-sm">
            <table className="w-full text-left text-sm">
              <thead className="bg-surface-container-low text-xs uppercase tracking-wider text-on-surface-variant">
                <tr>
                  <th className="px-4 py-3.5 font-semibold">Category</th>
                  <th className="px-4 py-3.5 font-semibold">Styles</th>
                  <th className="px-4 py-3.5 font-semibold">Price Range / Sq Ft</th>
                  <th className="px-4 py-3.5 font-semibold">Average / Sq Ft</th>
                  <th className="px-4 py-3.5 font-semibold">Common Sizes</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-outline/15">
                {categoryRows.map((row) => (
                  <tr key={row.slug} className="hover:bg-surface-container-low/40 transition-colors">
                    <td className="px-4 py-3.5 font-semibold">
                      <Link
                        href={`/collections/category/${row.slug}`}
                        className="text-amber-800 hover:underline"
                      >
                        {row.name}
                      </Link>
                    </td>
                    <td className="px-4 py-3.5 text-on-surface-variant">{row.count}</td>
                    <td className="px-4 py-3.5 font-semibold text-on-surface">
                      {LKR.format(row.min)} – {LKR.format(row.max)}
                    </td>
                    <td className="px-4 py-3.5 text-on-surface-variant">{LKR.format(row.avg)}</td>
                    <td className="px-4 py-3.5 text-on-surface-variant text-xs">
                      {row.dims.slice(0, 3).join(", ")}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        {/* Table 2: By Tile Size / Dimension */}
        <section className="space-y-4">
          <h2 className="text-2xl font-display font-bold text-on-surface">
            2. Tile Prices by Dimension (cm / mm)
          </h2>
          <p className="text-sm text-on-surface-variant">
            Comparing rates across popular Sri Lankan tile formats, from mosaic sheets to large-format 120x60 cm slabs.
          </p>
          <div className="overflow-x-auto rounded-2xl border border-outline/25 bg-white shadow-sm">
            <table className="w-full text-left text-sm">
              <thead className="bg-surface-container-low text-xs uppercase tracking-wider text-on-surface-variant">
                <tr>
                  <th className="px-4 py-3.5 font-semibold">Tile Size</th>
                  <th className="px-4 py-3.5 font-semibold">Available Styles</th>
                  <th className="px-4 py-3.5 font-semibold">Price Range / Sq Ft</th>
                  <th className="px-4 py-3.5 font-semibold">Average / Sq Ft</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-outline/15">
                {dimensionRows.map((row) => (
                  <tr key={row.dimension} className="hover:bg-surface-container-low/40 transition-colors">
                    <td className="px-4 py-3.5 font-semibold text-on-surface">{row.dimension}</td>
                    <td className="px-4 py-3.5 text-on-surface-variant">{row.count}</td>
                    <td className="px-4 py-3.5 font-semibold text-on-surface">
                      {LKR.format(row.min)} – {LKR.format(row.max)}
                    </td>
                    <td className="px-4 py-3.5 text-on-surface-variant">{LKR.format(row.avg)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        {/* Table 3: By Surface Finish */}
        <section className="space-y-4">
          <h2 className="text-2xl font-display font-bold text-on-surface">
            3. Tile Prices by Surface Finish
          </h2>
          <div className="overflow-x-auto rounded-2xl border border-outline/25 bg-white shadow-sm">
            <table className="w-full text-left text-sm">
              <thead className="bg-surface-container-low text-xs uppercase tracking-wider text-on-surface-variant">
                <tr>
                  <th className="px-4 py-3.5 font-semibold">Finish</th>
                  <th className="px-4 py-3.5 font-semibold">Styles</th>
                  <th className="px-4 py-3.5 font-semibold">Price Range / Sq Ft</th>
                  <th className="px-4 py-3.5 font-semibold">Categories</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-outline/15">
                {finishRows.map((row) => (
                  <tr key={row.finish} className="hover:bg-surface-container-low/40 transition-colors">
                    <td className="px-4 py-3.5 font-semibold text-on-surface">{row.finish}</td>
                    <td className="px-4 py-3.5 text-on-surface-variant">{row.count}</td>
                    <td className="px-4 py-3.5 font-semibold text-on-surface">
                      {LKR.format(row.min)} – {LKR.format(row.max)}
                    </td>
                    <td className="px-4 py-3.5 text-on-surface-variant text-xs">
                      {row.categories.join(", ")}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        {/* Budgeting & Wastage Guide */}
        <section className="rounded-3xl border border-outline/25 bg-surface-container-low/70 p-6 sm:p-8 space-y-4">
          <h2 className="text-2xl font-display font-bold text-on-surface">
            How to Budget Your Tiling Project in Sri Lanka
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-sm">
            <div className="rounded-2xl bg-white p-5 border border-outline/20 space-y-2">
              <h3 className="font-bold text-on-surface">Straight Grid (+10% Waste)</h3>
              <p className="text-xs text-on-surface-variant leading-relaxed">
                Standard rectangular bedrooms and living spaces require ~10% extra tile area for perimeter cuts and edge trimming.
              </p>
            </div>
            <div className="rounded-2xl bg-white p-5 border border-outline/20 space-y-2">
              <h3 className="font-bold text-on-surface">L-Shaped / Staggered (+12–15%)</h3>
              <p className="text-xs text-on-surface-variant leading-relaxed">
                Complex hallways, L-shaped kitchens, and 50% offset plank or rectangular layouts generate higher off-cut waste.
              </p>
            </div>
            <div className="rounded-2xl bg-white p-5 border border-outline/20 space-y-2">
              <h3 className="font-bold text-on-surface">Colombo 05 Showroom</h3>
              <p className="text-xs text-on-surface-variant leading-relaxed flex items-start gap-1.5">
                <MapPin className="w-3.5 h-3.5 text-accent shrink-0 mt-0.5" />
                <span>{BUSINESS_ADDRESS}</span>
              </p>
              <p className="text-xs text-on-surface-variant flex items-center gap-1.5">
                <Clock className="w-3.5 h-3.5 text-accent shrink-0" />
                <span>{BUSINESS_HOURS_DISPLAY}</span>
              </p>
            </div>
          </div>

          <div className="flex flex-wrap gap-3 pt-2">
            <Link
              href="/planner"
              className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-zinc-900 text-white text-xs font-semibold uppercase tracking-wider hover:bg-black transition-colors"
            >
              <Calculator className="w-4 h-4 text-amber-300" />
              <span>Open Smart Tile Planner</span>
            </Link>
            <Link
              href="/visual-search"
              className="inline-flex items-center gap-2 px-5 py-3 rounded-xl border border-outline/40 bg-white text-on-surface text-xs font-semibold uppercase tracking-wider hover:border-accent transition-colors"
            >
              <Sparkles className="w-4 h-4 text-amber-800" />
              <span>Match Inspiration Photo with AI</span>
            </Link>
          </div>
        </section>

        {/* Visible FAQ Accordion (Matches FAQPage JSON-LD 1:1) */}
        <section className="space-y-6">
          <h2 className="text-2xl sm:text-3xl font-display font-bold text-on-surface">
            Frequently Asked Questions on Sri Lanka Tile Prices
          </h2>
          <div className="space-y-3">
            {faqItems.map((item) => (
              <details
                key={item.question}
                className="group rounded-2xl border border-outline/30 bg-white/80 overflow-hidden"
              >
                <summary className="flex items-center justify-between cursor-pointer list-none [&::-webkit-details-marker]:hidden px-5 sm:px-6 py-4 text-left">
                  <span className="font-semibold text-on-surface text-sm sm:text-base pr-4">
                    {item.question}
                  </span>
                  <span aria-hidden="true" className="text-amber-800 text-xl font-light group-open:rotate-45 transition-transform">
                    +
                  </span>
                </summary>
                <div className="px-5 sm:px-6 pb-5">
                  <p className="text-sm text-on-surface-variant leading-relaxed">{item.answer}</p>
                </div>
              </details>
            ))}
          </div>
        </section>
      </div>
    </article>
  );
}
