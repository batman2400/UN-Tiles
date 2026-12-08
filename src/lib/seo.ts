import type { Metadata } from "next";

export const SITE_URL = "https://www.untiles.com";
export const ORG_ID = `${SITE_URL}/#organization`;
export const WEBSITE_ID = `${SITE_URL}/#website`;

export const BUSINESS_NAME = "UN Tiles";
export const BUSINESS_LEGAL_NAME = "Unicorn Enterprises";
export const BUSINESS_PHONE = "+94 77 350 8325";
export const BUSINESS_EMAIL = "fade16022025@gmail.com";
export const BUSINESS_ADDRESS =
  "No. 161/A, Polhengoda Road, Colombo 05, Western Province, 00500, Sri Lanka";
export const BUSINESS_HOURS_DISPLAY = "Mon–Sat: 9:00 AM – 6:00 PM · Sun: Closed";
export const BUSINESS_MAP_URL =
  "https://www.google.com/maps/place/Unicorn+enterprises/@6.8823419,79.8782596,17z";

export const DEFAULT_OG_IMAGE = {
  url: "/images/og-banner.jpg",
  width: 1200,
  height: 630,
  alt: "UN Tiles Sri Lanka — Architectural Floor, Wall, Mosaic & Pool Tiles",
} as const;

/**
 * Safely serializes JSON-LD to prevent XSS via `<` characters in script tags.
 */
export function safeJsonLd(data: unknown): string {
  return JSON.stringify(data).replace(/</g, "\\u003c");
}

export function toAbsoluteImageUrl(imagePath?: string): string {
  const safe = imagePath || "/tiles/floor_agaria.jpg";
  if (safe.startsWith("http://") || safe.startsWith("https://")) {
    return safe;
  }
  return `${SITE_URL}${safe.startsWith("/") ? safe : `/${safe}`}`;
}

export interface PageMetadataOptions {
  title: string;
  absoluteTitle?: boolean;
  description: string;
  path: string;
  keywords?: string[];
  ogTitle?: string;
  ogDescription?: string;
  image?: string;
  imageAlt?: string;
  type?: "website" | "article";
}

/**
 * Builds Next.js Metadata with merge-safe OpenGraph and Twitter fields so child
 * routes never wipe out default OG images or inherit homepage Twitter cards.
 */
export function buildPageMetadata({
  title,
  absoluteTitle = false,
  description,
  path,
  keywords,
  ogTitle,
  ogDescription,
  image,
  imageAlt,
  type = "website",
}: PageMetadataOptions): Metadata {
  const canonicalPath = path.startsWith("/") ? path : `/${path}`;
  const fullUrl = canonicalPath === "/" ? SITE_URL : `${SITE_URL}${canonicalPath}`;
  const resolvedOgTitle = ogTitle ?? title;
  const resolvedOgDesc = ogDescription ?? description;
  const resolvedImage = image ?? DEFAULT_OG_IMAGE.url;
  const resolvedAlt = imageAlt ?? DEFAULT_OG_IMAGE.alt;

  const ogImageObj = image
    ? { url: resolvedImage, alt: resolvedAlt }
    : {
        url: DEFAULT_OG_IMAGE.url,
        width: DEFAULT_OG_IMAGE.width,
        height: DEFAULT_OG_IMAGE.height,
        alt: resolvedAlt,
      };

  return {
    title: absoluteTitle ? { absolute: title } : title,
    description,
    ...(keywords ? { keywords } : {}),
    alternates: {
      canonical: canonicalPath,
    },
    openGraph: {
      type,
      locale: "en_LK",
      siteName: "UN Tiles Sri Lanka",
      title: resolvedOgTitle,
      description: resolvedOgDesc,
      url: fullUrl,
      images: [ogImageObj],
    },
    twitter: {
      card: "summary_large_image",
      title: resolvedOgTitle,
      description: resolvedOgDesc,
      images: [resolvedImage],
    },
  };
}

export function buildOrganizationJsonLd() {
  return {
    "@context": "https://schema.org",
    "@type": ["Organization", "HomeGoodsStore", "OnlineStore"],
    "@id": ORG_ID,
    name: BUSINESS_NAME,
    legalName: BUSINESS_LEGAL_NAME,
    alternateName: [
      "Unicorn Enterprises",
      "Untiles",
      "UNTiles",
      "untiles.com",
      "UN Tiles Sri Lanka",
    ],
    url: SITE_URL,
    logo: `${SITE_URL}/icons/icon-512.png`,
    image: `${SITE_URL}${DEFAULT_OG_IMAGE.url}`,
    foundingDate: "2004",
    description:
      "Sri Lanka's trusted tile importer, showroom, and online tile store since 2004. Purchase porcelain floor tiles, wall tiles, mosaics, and pool tiles with transparent LKR per-sqft pricing, Colombo 05 showroom, and islandwide delivery.",
    telephone: BUSINESS_PHONE,
    email: BUSINESS_EMAIL,
    priceRange: "LKR 1,500 - LKR 3,500",
    currenciesAccepted: "LKR",
    paymentAccepted: ["Cash", "Credit Card", "Debit Card", "Bank Transfer", "Online Payment"],
    address: {
      "@type": "PostalAddress",
      streetAddress: "No. 161/A, Polhengoda Road",
      addressLocality: "Colombo 05",
      addressRegion: "Western Province",
      postalCode: "00500",
      addressCountry: "LK",
    },
    geo: {
      "@type": "GeoCoordinates",
      latitude: 6.8823419,
      longitude: 79.8808345,
    },
    openingHoursSpecification: [
      {
        "@type": "OpeningHoursSpecification",
        dayOfWeek: ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"],
        opens: "09:00",
        closes: "18:00",
      },
    ],
    areaServed: {
      "@type": "Country",
      name: "Sri Lanka",
    },
    hasMap: BUSINESS_MAP_URL,
    sameAs: [
      BUSINESS_MAP_URL,
      "https://www.facebook.com/unicornenterpriseslk/",
      "https://www.instagram.com/un_tiles_/",
    ],
    contactPoint: {
      "@type": "ContactPoint",
      telephone: BUSINESS_PHONE,
      email: BUSINESS_EMAIL,
      contactType: "sales",
      areaServed: "LK",
      availableLanguage: ["English", "Sinhala", "Tamil"],
    },
    aggregateRating: {
      "@type": "AggregateRating",
      ratingValue: "5.0",
      reviewCount: "5",
      bestRating: "5",
    },
    knowsAbout: [
      "Buy Tiles in Sri Lanka",
      "Tile Prices in Sri Lanka per Square Foot",
      "Floor Tiles Sri Lanka",
      "Wall Tiles Sri Lanka",
      "Mosaic Tiles Sri Lanka",
      "Swimming Pool Tiles Sri Lanka",
      "Porcelain and Vitrified Tiles",
      "Smart Tile Room Calculator and Waste Planning",
      "AI Visual Tile Matching",
    ],
  };
}

export function buildWebSiteJsonLd() {
  return {
    "@context": "https://schema.org",
    "@type": "WebSite",
    "@id": WEBSITE_ID,
    name: "UN Tiles Sri Lanka",
    url: SITE_URL,
    description:
      "UN Tiles (Unicorn Enterprises) — Buy floor tiles, wall tiles, mosaics, and pool tiles in Sri Lanka with transparent LKR pricing, Colombo 05 showroom, and islandwide delivery.",
    publisher: {
      "@id": ORG_ID,
    },
    potentialAction: {
      "@type": "SearchAction",
      target: {
        "@type": "EntryPoint",
        urlTemplate: `${SITE_URL}/collections?q={search_term_string}`,
      },
      "query-input": "required name=search_term_string",
    },
  };
}

export function buildSiteNavigationJsonLd() {
  return {
    "@context": "https://schema.org",
    "@type": "ItemList",
    itemListElement: [
      {
        "@type": "SiteNavigationElement",
        position: 1,
        name: "Tile Collections",
        description:
          "Browse 51 floor tiles, wall tiles, mosaics, and pool tiles with transparent LKR per-sqft pricing.",
        url: `${SITE_URL}/collections`,
      },
      {
        "@type": "SiteNavigationElement",
        position: 2,
        name: "Tile Prices in Sri Lanka",
        description:
          "Complete 2026 LKR per-sqft price guide across floor, wall, mosaic, and pool tiles.",
        url: `${SITE_URL}/tile-prices-sri-lanka`,
      },
      {
        "@type": "SiteNavigationElement",
        position: 3,
        name: "Smart Tile Planner",
        description:
          "Calculate exact tile square footage, cut layout, and wastage buffer for your room.",
        url: `${SITE_URL}/planner`,
      },
      {
        "@type": "SiteNavigationElement",
        position: 4,
        name: "AI Tiles Finder",
        description:
          "Upload room or inspiration photos to find matching in-stock tiles in Sri Lanka.",
        url: `${SITE_URL}/visual-search`,
      },
      {
        "@type": "SiteNavigationElement",
        position: 5,
        name: "Colombo Showroom & Contact",
        description:
          "Visit our showroom at No. 161/A, Polhengoda Road, Colombo 05 (Mon–Sat, 9 AM – 6 PM).",
        url: `${SITE_URL}/contact`,
      },
      {
        "@type": "SiteNavigationElement",
        position: 6,
        name: "About UN Tiles",
        description:
          "Sri Lanka's trusted importer of ceramic & porcelain tiles since 2004.",
        url: `${SITE_URL}/about`,
      },
    ],
  };
}

export function buildBreadcrumbJsonLd(
  items: Array<{ name: string; path: string }>
) {
  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: items.map((item, idx) => ({
      "@type": "ListItem",
      position: idx + 1,
      name: item.name,
      item: item.path === "/" ? SITE_URL : `${SITE_URL}${item.path}`,
    })),
  };
}

export function buildOfferShippingDetails() {
  return {
    "@type": "OfferShippingDetails",
    shippingDestination: {
      "@type": "DefinedRegion",
      addressCountry: "LK",
    },
    deliveryTime: {
      "@type": "ShippingDeliveryTime",
      handlingTime: {
        "@type": "QuantitativeValue",
        minValue: 0,
        maxValue: 1,
        unitCode: "DAY",
      },
      transitTime: {
        "@type": "QuantitativeValue",
        minValue: 1,
        maxValue: 5,
        unitCode: "DAY",
      },
    },
  };
}

export function buildMerchantReturnPolicy() {
  return {
    "@type": "MerchantReturnPolicy",
    applicableCountry: "LK",
    returnPolicyCategory: "https://schema.org/MerchantReturnFiniteReturnWindow",
    merchantReturnDays: 2,
    returnMethod: "https://schema.org/ReturnByMail",
    returnFees: "https://schema.org/ReturnFeesCustomerResponsibility",
  };
}
