import { Suspense } from "react";
import Link from "next/link";
import type { Metadata } from "next";
import { getCatalogData } from "@/data/products";
import { PlannerClient } from "./PlannerClient";
import { ArrowRight } from "lucide-react";
import { buildBreadcrumbJsonLd, buildPageMetadata, safeJsonLd } from "@/lib/seo";

export const revalidate = 86400; // Cache planner statically for 24 hours

export const metadata: Metadata = buildPageMetadata({
  title: "Smart Tile Planner — Room & Cut Calculator",
  description:
    "Plan a rectangle, L-shaped, or curved room, preview tile cuts and waste, and add the recommended square footage to your cart. Free online tile calculator in Sri Lanka by UN Tiles.",
  path: "/planner",
  keywords: [
    "tile calculator sri lanka",
    "smart tile planner",
    "room tile calculator",
    "tile wastage calculator",
    "floor tile quantity estimator",
    "un tiles planner",
  ],
});

const howToSteps = [
  {
    name: "Select a tile",
    text: "Choose a tile from our collections or enter via the product page.",
  },
  {
    name: "Enter room dimensions",
    text: "Input the length and width of your room. Supports rectangle, L-shaped, and curved-wall layouts.",
  },
  {
    name: "Preview the layout",
    text: "See a visual preview of how tiles will be laid out, including cuts and waste percentage.",
  },
  {
    name: "Add to cart",
    text: "Add the recommended square footage (including waste buffer) directly to your cart.",
  },
];

export default async function PlannerPage() {
  const { allProducts } = await getCatalogData();

  const howToJsonLd = {
    "@context": "https://schema.org",
    "@type": "HowTo",
    name: "How to Plan Your Tile Layout with UN Tiles Smart Planner",
    description:
      "Use our free online tile planner to calculate exactly how many tiles you need, preview cuts and waste, and add the right quantity to your cart.",
    step: howToSteps.map((step, idx) => ({
      "@type": "HowToStep",
      position: idx + 1,
      name: step.name,
      text: step.text,
    })),
    tool: [
      {
        "@type": "HowToTool",
        name: "UN Tiles Smart Planner (free online tool)",
      },
    ],
  };

  const breadcrumbJsonLd = buildBreadcrumbJsonLd([
    { name: "Home", path: "/" },
    { name: "Smart Tile Planner", path: "/planner" },
  ]);

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: safeJsonLd(howToJsonLd) }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: safeJsonLd(breadcrumbJsonLd) }}
      />
      <Suspense fallback={<div className="min-h-screen bg-background" />}>
        <PlannerClient products={allProducts} />
      </Suspense>

      {/* Visible HowTo Guide (1:1 parity with HowTo JSON-LD) */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 pb-16 pt-6">
        <div className="rounded-3xl border border-outline/25 bg-surface-container-low/60 p-6 sm:p-10 space-y-8">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
            <div>
              <p className="text-xs uppercase tracking-[0.2em] text-amber-800 font-semibold mb-2">
                Step-by-Step Guide
              </p>
              <h2 className="text-2xl sm:text-3xl font-display font-bold text-on-surface">
                How to Plan Your Tile Layout with UN Tiles Smart Planner
              </h2>
            </div>
            <Link
              href="/tile-prices-sri-lanka"
              className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-amber-800 hover:underline shrink-0"
            >
              <span>View 2026 LKR Tile Price Guide</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>

          <ol className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {howToSteps.map((step, idx) => (
              <li
                key={step.name}
                className="rounded-2xl bg-white border border-outline/20 p-5 space-y-2"
              >
                <span className="text-xs font-bold uppercase tracking-widest text-amber-800">
                  Step {idx + 1}
                </span>
                <h3 className="font-display font-bold text-base text-on-surface">{step.name}</h3>
                <p className="text-xs text-on-surface-variant leading-relaxed">{step.text}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>
    </>
  );
}
