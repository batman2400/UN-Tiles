import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { getCatalogData } from "@/data/products";
import { ProductCard } from "@/components/ProductCard";
import { ProductDetailActions } from "./ProductDetailActions";
import { ShieldCheck, Truck, MapPin, Sparkles, ChevronRight } from "lucide-react";
import { parseDimensions, tileAreaSqft } from "@/lib/tile-planner";
import {
  buildBreadcrumbJsonLd,
  buildMerchantReturnPolicy,
  buildOfferShippingDetails,
  buildPageMetadata,
  BUSINESS_ADDRESS,
  BUSINESS_HOURS_DISPLAY,
  ORG_ID,
  safeJsonLd,
  SITE_URL,
  toAbsoluteImageUrl,
} from "@/lib/seo";

export const revalidate = 86400;

interface ProductPageProps {
  params: Promise<{ id: string }>;
}

const LKR_FORMATTER = new Intl.NumberFormat("en-LK", {
  style: "currency",
  currency: "LKR",
  minimumFractionDigits: 0,
  maximumFractionDigits: 0,
});

export async function generateStaticParams() {
  const { allProducts } = await getCatalogData();
  return allProducts.map((p) => ({ id: p.id }));
}

export async function generateMetadata({ params }: ProductPageProps): Promise<Metadata> {
  const { id } = await params;
  const { allProducts } = await getCatalogData();
  const product = allProducts.find((p) => p.id === id);

  if (!product) {
    return {
      title: "Tile Not Found",
    };
  }

  const title = `${product.name} (${product.dimensions}) — ${product.category}`;
  const description = `Buy ${product.name} ${product.dimensions} ${product.finish.toLowerCase()} ${product.category.toLowerCase()} in Sri Lanka at UN Tiles. ${LKR_FORMATTER.format(product.pricePerSqft)}/sq ft${product.sku ? ` (SKU: ${product.sku})` : ""} with islandwide delivery or Colombo 05 showroom pickup.`;
  const absoluteImage = toAbsoluteImageUrl(product.image);

  return buildPageMetadata({
    title,
    description,
    path: `/collections/${product.id}`,
    keywords: [
      `buy ${product.name.toLowerCase()} tile sri lanka`,
      `${product.name.toLowerCase()} price sri lanka`,
      `${product.category.toLowerCase()} sri lanka`,
      `${product.dimensions} tiles sri lanka`,
      `${product.finish.toLowerCase()} tile price in sri lanka`,
      "buy tiles in sri lanka",
    ],
    image: absoluteImage,
    imageAlt: `${product.name} ${product.dimensions} ${product.finish} ${product.category} tile`,
  });
}

export default async function ProductDetailPage({ params }: ProductPageProps) {
  const { id } = await params;
  const { allProducts } = await getCatalogData();
  const product = allProducts.find((p) => p.id === id);

  if (!product) {
    notFound();
  }

  const safeImage = product.image || "/tiles/floor_agaria.jpg";
  const absoluteImage = toAbsoluteImageUrl(safeImage);
  const parsedSize = parseDimensions(product.dimensions);
  const perTileSqft = parsedSize ? tileAreaSqft(parsedSize.widthMm, parsedSize.heightMm) : 0;

  const relatedProducts = allProducts
    .filter((p) => p.categorySlug === product.categorySlug && p.id !== product.id)
    .slice(0, 4);

  const productJsonLd = {
    "@context": "https://schema.org",
    "@type": "Product",
    name: product.name,
    image: absoluteImage,
    description: `${product.name} is a ${product.dimensions} ${product.finish.toLowerCase()} ${product.category.toLowerCase()} suitable for ${(product.application || "Interior").toLowerCase()} spaces in Sri Lanka. Priced at ${LKR_FORMATTER.format(product.pricePerSqft)} per sq ft at UN Tiles.`,
    sku: product.sku || product.id,
    category: product.category,
    brand: {
      "@type": "Brand",
      name: "UN Tiles",
    },
    additionalProperty: [
      {
        "@type": "PropertyValue",
        name: "Dimensions",
        value: product.dimensions,
      },
      {
        "@type": "PropertyValue",
        name: "Surface Finish",
        value: product.finish,
      },
      {
        "@type": "PropertyValue",
        name: "Application",
        value: product.application || "Interior",
      },
    ],
    offers: {
      "@type": "Offer",
      url: `${SITE_URL}/collections/${product.id}`,
      priceCurrency: "LKR",
      price: product.pricePerSqft,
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
      shippingDetails: buildOfferShippingDetails(),
      hasMerchantReturnPolicy: buildMerchantReturnPolicy(),
      seller: {
        "@id": ORG_ID,
      },
    },
  };

  const breadcrumbJsonLd = buildBreadcrumbJsonLd([
    { name: "Home", path: "/" },
    { name: "Collections", path: "/collections" },
    { name: product.category, path: `/collections/category/${product.categorySlug}` },
    { name: product.name, path: `/collections/${product.id}` },
  ]);

  return (
    <div className="min-h-screen bg-background text-on-surface pt-24 sm:pt-28 pb-20 px-4 sm:px-6 lg:px-8">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: safeJsonLd(productJsonLd) }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: safeJsonLd(breadcrumbJsonLd) }}
      />

      <div className="max-w-7xl mx-auto space-y-12">
        {/* Breadcrumb row */}
        <nav aria-label="Breadcrumb" className="flex items-center gap-2 text-xs text-on-surface-variant flex-wrap">
          <Link href="/" className="hover:text-accent transition-colors">Home</Link>
          <ChevronRight className="w-3.5 h-3.5 text-outline" />
          <Link href="/collections" className="hover:text-accent transition-colors">Collections</Link>
          <ChevronRight className="w-3.5 h-3.5 text-outline" />
          <Link
            href={`/collections/category/${product.categorySlug}`}
            className="hover:text-accent transition-colors"
          >
            {product.category}
          </Link>
          <ChevronRight className="w-3.5 h-3.5 text-outline" />
          <span className="font-semibold text-on-surface truncate">{product.name}</span>
        </nav>

        {/* Product Main Display */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-8 lg:gap-14 items-start">
          {/* Left: Tile Image Preview */}
          <div className="relative aspect-square rounded-3xl overflow-hidden bg-surface-container border border-outline/30 premium-shadow-lg md:sticky md:top-28">
            <Image
              src={safeImage}
              alt={`${product.name} ${product.dimensions} ${product.finish} ${product.category} tile`}
              fill
              priority
              sizes="(max-width: 768px) 100vw, 50vw"
              className="object-cover"
            />
            <div className="absolute top-4 left-4 z-10">
              <span className="px-3.5 py-1.5 rounded-full bg-black/60 backdrop-blur-md border border-white/20 text-white text-xs font-semibold uppercase tracking-wider">
                {product.category}
              </span>
            </div>
          </div>

          {/* Right: Product Details & Purchase Actions */}
          <div className="space-y-6">
            <div>
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-accent/10 border border-accent/20 text-accent text-xs font-semibold uppercase tracking-widest mb-3">
                <Sparkles className="w-3 h-3" />
                <span>Available in Sri Lanka · {product.sku || product.id}</span>
              </div>
              <h1 className="text-3xl sm:text-4xl lg:text-5xl font-display font-bold text-on-surface tracking-tight">
                {product.name}
              </h1>
              <p className="text-sm sm:text-base text-on-surface-variant mt-3 leading-relaxed">
                {product.name} is a {product.dimensions} {product.finish.toLowerCase()} finish{" "}
                {product.category.toLowerCase()} suited for {(product.application || "Interior").toLowerCase()}{" "}
                residential and commercial projects in Sri Lanka, priced transparently at{" "}
                {LKR_FORMATTER.format(product.pricePerSqft)} per sq ft.
              </p>
            </div>

            {/* Interactive Buy & Add to Cart Component */}
            <ProductDetailActions product={product} />

            {/* Specifications Table */}
            <div className="pt-6 border-t border-outline/20 space-y-4">
              <h2 className="text-sm font-bold uppercase tracking-widest text-on-surface">
                Specifications
              </h2>
              <dl className="grid grid-cols-2 sm:grid-cols-3 gap-3 text-xs sm:text-sm">
                <div className="p-3 rounded-xl bg-surface-container/40 border border-outline/20">
                  <dt className="text-on-surface-variant text-[11px] uppercase tracking-wider">Dimensions</dt>
                  <dd className="font-semibold text-on-surface mt-1">{product.dimensions}</dd>
                </div>
                <div className="p-3 rounded-xl bg-surface-container/40 border border-outline/20">
                  <dt className="text-on-surface-variant text-[11px] uppercase tracking-wider">Surface Finish</dt>
                  <dd className="font-semibold text-on-surface mt-1">{product.finish}</dd>
                </div>
                <div className="p-3 rounded-xl bg-surface-container/40 border border-outline/20">
                  <dt className="text-on-surface-variant text-[11px] uppercase tracking-wider">Category</dt>
                  <dd className="font-semibold text-on-surface mt-1">{product.category}</dd>
                </div>
                <div className="p-3 rounded-xl bg-surface-container/40 border border-outline/20">
                  <dt className="text-on-surface-variant text-[11px] uppercase tracking-wider">Application</dt>
                  <dd className="font-semibold text-on-surface mt-1">{product.application || "Interior"}</dd>
                </div>
                <div className="p-3 rounded-xl bg-surface-container/40 border border-outline/20">
                  <dt className="text-on-surface-variant text-[11px] uppercase tracking-wider">SKU</dt>
                  <dd className="font-semibold text-on-surface mt-1">{product.sku || product.id}</dd>
                </div>
                <div className="p-3 rounded-xl bg-surface-container/40 border border-outline/20">
                  <dt className="text-on-surface-variant text-[11px] uppercase tracking-wider">
                    {perTileSqft > 0 ? "Tile Coverage" : "Price / Sq Ft"}
                  </dt>
                  <dd className="font-semibold text-on-surface mt-1">
                    {perTileSqft > 0
                      ? `${perTileSqft.toFixed(2)} sq ft / tile`
                      : LKR_FORMATTER.format(product.pricePerSqft)}
                  </dd>
                </div>
              </dl>
            </div>

            {/* Delivery & Showroom Guarantee */}
            <div className="p-5 rounded-2xl bg-surface-container/60 border border-outline/30 space-y-3">
              <div className="flex items-start gap-3">
                <Truck className="w-4 h-4 text-accent shrink-0 mt-0.5" />
                <div className="text-xs text-on-surface leading-relaxed">
                  <strong>Islandwide Delivery across Sri Lanka:</strong> Safe packaging and transport to Colombo, Kandy, Galle, Gampaha, Kurunegala, and all 25 districts (1–5 business days).
                </div>
              </div>
              <div className="flex items-start gap-3">
                <MapPin className="w-4 h-4 text-accent shrink-0 mt-0.5" />
                <div className="text-xs text-on-surface leading-relaxed">
                  <strong>Showroom Viewing:</strong> Inspect physical samples at {BUSINESS_ADDRESS} ({BUSINESS_HOURS_DISPLAY}).
                </div>
              </div>
              <div className="flex items-start gap-3">
                <ShieldCheck className="w-4 h-4 text-accent shrink-0 mt-0.5" />
                <div className="text-xs text-on-surface leading-relaxed">
                  <strong>Direct Importer Quality:</strong> Sourced directly by Unicorn Enterprises with 20+ years of architectural excellence in Sri Lanka.
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Related Tiles */}
        {relatedProducts.length > 0 && (
          <div className="pt-14 sm:pt-20 border-t border-outline/20 space-y-8">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs uppercase tracking-widest text-accent font-semibold mb-1">More Options</p>
                <h2 className="text-2xl sm:text-3xl font-display font-bold text-on-surface">
                  Related {product.category} in Sri Lanka
                </h2>
              </div>
              <Link
                href={`/collections/category/${product.categorySlug}`}
                className="text-xs font-bold uppercase tracking-wider text-accent hover:underline hidden sm:inline-flex items-center gap-1.5"
              >
                <span>View All {product.category}</span>
                <span aria-hidden="true">&rarr;</span>
              </Link>
            </div>

            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-6">
              {relatedProducts.map((p) => (
                <ProductCard key={p.id} product={p} />
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
