import type { MetadataRoute } from "next";
import { getCatalogData } from "@/data/products";

export const revalidate = 86400; // Cache sitemap for 24 hours

const BASE_URL = "https://www.untiles.com";
const STATIC_UPDATED_AT = new Date("2026-12-08");
const LEGAL_UPDATED_AT = new Date("2026-10-12");

/**
 * Core static routes with SEO-appropriate priorities and change frequencies.
 * These are always included regardless of database availability.
 */
function getStaticRoutes(): MetadataRoute.Sitemap {
  return [
    {
      url: BASE_URL,
      lastModified: STATIC_UPDATED_AT,
      changeFrequency: "daily",
      priority: 1.0,
    },
    {
      url: `${BASE_URL}/collections`,
      lastModified: STATIC_UPDATED_AT,
      changeFrequency: "daily",
      priority: 0.95,
    },
    {
      url: `${BASE_URL}/tile-prices-sri-lanka`,
      lastModified: STATIC_UPDATED_AT,
      changeFrequency: "weekly",
      priority: 0.9,
    },
    {
      url: `${BASE_URL}/planner`,
      lastModified: STATIC_UPDATED_AT,
      changeFrequency: "weekly",
      priority: 0.9,
    },
    {
      url: `${BASE_URL}/visual-search`,
      lastModified: STATIC_UPDATED_AT,
      changeFrequency: "weekly",
      priority: 0.9,
    },
    {
      url: `${BASE_URL}/contact`,
      lastModified: STATIC_UPDATED_AT,
      changeFrequency: "monthly",
      priority: 0.85,
    },
    {
      url: `${BASE_URL}/about`,
      lastModified: STATIC_UPDATED_AT,
      changeFrequency: "monthly",
      priority: 0.85,
    },
    {
      url: `${BASE_URL}/privacy`,
      lastModified: LEGAL_UPDATED_AT,
      changeFrequency: "yearly",
      priority: 0.3,
    },
    {
      url: `${BASE_URL}/terms`,
      lastModified: LEGAL_UPDATED_AT,
      changeFrequency: "yearly",
      priority: 0.3,
    },
  ];
}

/**
 * Fetches all published categories and products via the unified catalog layer.
 * Uses clean canonical category URLs and permanent /collections/[id] URLs.
 */
async function getProductRoutes(): Promise<MetadataRoute.Sitemap> {
  try {
    const { allProducts, categories } = await getCatalogData();

    const categoryEntries: MetadataRoute.Sitemap = (categories || []).map((cat) => ({
      url: `${BASE_URL}/collections/category/${cat.slug}`,
      lastModified: STATIC_UPDATED_AT,
      changeFrequency: "weekly" as const,
      priority: 0.9,
    }));

    const productEntries: MetadataRoute.Sitemap = (allProducts || []).map((product) => ({
      url: `${BASE_URL}/collections/${product.id}`,
      lastModified: STATIC_UPDATED_AT,
      changeFrequency: "weekly" as const,
      priority: 0.8,
    }));

    return [...categoryEntries, ...productEntries];
  } catch (err) {
    console.error("[sitemap] Failed to fetch product routes:", err);
    return [];
  }
}

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const staticRoutes = getStaticRoutes();
  const productRoutes = await getProductRoutes();

  return [...staticRoutes, ...productRoutes];
}
