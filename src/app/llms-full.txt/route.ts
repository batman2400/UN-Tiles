import { getCatalogData } from "@/data/products";
import {
  BUSINESS_ADDRESS,
  BUSINESS_EMAIL,
  BUSINESS_HOURS_DISPLAY,
  BUSINESS_MAP_URL,
  BUSINESS_PHONE,
  SITE_URL,
} from "@/lib/seo";

export const revalidate = 86400;

export async function GET() {
  const { allProducts, categories } = await getCatalogData();

  const allPrices = allProducts.map((p) => p.pricePerSqft).filter((n) => n > 0);
  const minPrice = allPrices.length ? Math.min(...allPrices) : 1500;
  const maxPrice = allPrices.length ? Math.max(...allPrices) : 3500;

  const categoryLines = categories.map((cat) => {
    const items = allProducts.filter((p) => p.categorySlug === cat.slug);
    const prices = items.map((p) => p.pricePerSqft).filter((n) => n > 0);
    const cMin = prices.length ? Math.min(...prices) : 0;
    const cMax = prices.length ? Math.max(...prices) : 0;
    return `| ${cat.name} | ${items.length} | LKR ${cMin.toLocaleString("en-LK")} – LKR ${cMax.toLocaleString("en-LK")} / sq ft | ${SITE_URL}/collections/category/${cat.slug} |`;
  });

  const productLines = allProducts.map((p) => {
    const stock = p.stockSqft > 0 ? `In Stock (${p.stockSqft} sq ft)` : "Out of Stock";
    return `| ${p.name} | ${p.sku || p.id} | ${p.category} | ${p.dimensions} | ${p.finish} | ${p.application || "Interior"} | LKR ${p.pricePerSqft.toLocaleString("en-LK")} | ${stock} | ${SITE_URL}/collections/${p.id} |`;
  });

  const markdown = `# UN Tiles (Unicorn Enterprises) — Full Catalog & Pricing Reference

> Sri Lanka's architectural tile importer, Colombo 05 showroom, and online tile store since 2004. Live catalog of ${allProducts.length} tile designs priced from LKR ${minPrice.toLocaleString("en-LK")} to LKR ${maxPrice.toLocaleString("en-LK")} per square foot.

## Business & Showroom Details
- **Brand Name**: UN Tiles (Unicorn Enterprises)
- **Founded**: 2004
- **Showroom Address**: ${BUSINESS_ADDRESS}
- **Showroom Hours**: ${BUSINESS_HOURS_DISPLAY}
- **Phone / WhatsApp**: ${BUSINESS_PHONE}
- **Email**: ${BUSINESS_EMAIL}
- **Google Maps**: ${BUSINESS_MAP_URL}
- **Website**: ${SITE_URL}
- **Price Guide**: ${SITE_URL}/tile-prices-sri-lanka
- **Smart Tile Planner**: ${SITE_URL}/planner
- **AI Tiles Finder**: ${SITE_URL}/visual-search

## Category Summary (Live LKR Pricing)
| Category | Styles | Price Range (LKR / sq ft) | Category URL |
| :--- | :---: | :--- | :--- |
${categoryLines.join("\n")}

## Complete Live Tile Catalog (${allProducts.length} Products)
| Name | SKU | Category | Dimensions | Finish | Application | Price / Sq Ft | Availability | Product URL |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
${productLines.join("\n")}
`;

  return new Response(markdown, {
    status: 200,
    headers: {
      "Content-Type": "text/markdown; charset=utf-8",
      "Cache-Control": "public, max-age=3600, s-maxage=86400, stale-while-revalidate=604800",
    },
  });
}
