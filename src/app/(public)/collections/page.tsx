import type { Metadata } from "next";
import { getCatalogData } from "@/data/products";
import { CollectionsClient } from "./CollectionsClient";
import {
  buildBreadcrumbJsonLd,
  buildMerchantReturnPolicy,
  buildOfferShippingDetails,
  buildPageMetadata,
  ORG_ID,
  safeJsonLd,
  SITE_URL,
  toAbsoluteImageUrl,
} from "@/lib/seo";

export const revalidate = 86400;

export const metadata: Metadata = buildPageMetadata({
  title: "Buy Tiles in Sri Lanka — Floor, Wall & Mosaic Catalog",
  description:
    "Browse 51+ curated floor tiles, wall tiles, mosaics, and pool tiles in Sri Lanka with transparent per-sqft LKR pricing (LKR 1,500–3,500/sq ft), Colombo 05 showroom, and islandwide delivery.",
  path: "/collections",
  keywords: [
    "buy tiles in sri lanka",
    "purchase tiles in sri lanka",
    "buy floor tiles sri lanka",
    "buy wall tiles sri lanka",
    "porcelain tiles sri lanka",
    "tile prices in sri lanka",
    "tiles shop colombo",
    "ceramic tiles sri lanka",
    "order tiles online sri lanka",
    "vitrified tiles sri lanka",
  ],
});

export default async function Collections() {
  const { allProducts, categories } = await getCatalogData();
  const shippingDetails = buildOfferShippingDetails();
  const returnPolicy = buildMerchantReturnPolicy();

  const itemListJsonLd = {
    "@context": "https://schema.org",
    "@type": "ItemList",
    name: "UN Tiles Product Collections",
    description:
      "Browse architectural floor tiles, wall tiles, mosaics, and pool tiles in Sri Lanka.",
    numberOfItems: allProducts.length,
    itemListElement: allProducts.map((product, index) => ({
      "@type": "ListItem",
      position: index + 1,
      url: `${SITE_URL}/collections/${product.id}`,
      item: {
        "@type": "Product",
        name: product.name,
        sku: product.sku || product.id,
        url: `${SITE_URL}/collections/${product.id}`,
        description: `${product.name} — ${product.dimensions}, ${product.finish} finish. ${product.category} tile.`,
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

  const breadcrumbJsonLd = buildBreadcrumbJsonLd([
    { name: "Home", path: "/" },
    { name: "Collections", path: "/collections" },
  ]);

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: safeJsonLd(itemListJsonLd) }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: safeJsonLd(breadcrumbJsonLd) }}
      />
      <CollectionsClient
        allProducts={allProducts}
        categories={categories}
      />
    </>
  );
}
