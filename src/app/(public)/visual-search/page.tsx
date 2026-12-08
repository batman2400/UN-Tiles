import type { Metadata } from "next";
import { isVisionConfigured } from "@/lib/visual-search/gemini-scene";
import { VisualSearchClient } from "./VisualSearchClient";
import { buildBreadcrumbJsonLd, buildPageMetadata, safeJsonLd, SITE_URL } from "@/lib/seo";

export const metadata: Metadata = buildPageMetadata({
  title: "AI Tiles Finder Sri Lanka — Visual Tile Matcher",
  description:
    "Upload a photo of any room or tile texture and let UN Tiles' multimodal visual AI find matching floor tiles, wall tiles, mosaics, and pool tiles in Sri Lanka with transparent LKR pricing.",
  path: "/visual-search",
  keywords: [
    "ai tiles finder in sri lanka",
    "ai tile finder",
    "ai tiles finder",
    "tile visual search sri lanka",
    "find tiles with ai",
    "ai tile matcher colombo",
    "snap and find tiles sri lanka",
    "room tile visualizer sri lanka",
    "buy tiles in sri lanka",
  ],
});

export const revalidate = 86400; // Cache visual search shell statically for 24 hours

const faqItems = [
  {
    question: "How does the AI Tiles Finder in Sri Lanka work?",
    answer:
      "UN Tiles provides a multimodal AI Tiles Finder at untiles.com/visual-search. Upload a photo of your room, swatch, or design inspiration to discover matching floor, wall, mosaic, and pool tiles in our Sri Lanka catalog with transparent LKR pricing.",
  },
  {
    question: "What visual features does the AI Tiles Finder analyze?",
    answer:
      "Our AI model analyzes color palette, surface texture, glaze finish, and architectural lighting in your image, comparing it against high-dimensional vector embeddings of our live inventory in Sri Lanka.",
  },
  {
    question: "Can I buy the tiles matched by the AI finder online in Sri Lanka?",
    answer:
      "Yes. Once the AI Tiles Finder recommends matching tiles, you can calculate the exact square footage needed using our Smart Tile Planner, add them to your cart, and order online with islandwide delivery across Sri Lanka.",
  },
];

export default function VisualSearchPage() {
  const webAppJsonLd = {
    "@context": "https://schema.org",
    "@type": "WebApplication",
    name: "AI Tiles Finder — UN Tiles Sri Lanka",
    url: `${SITE_URL}/visual-search`,
    applicationCategory: "DesignApplication",
    operatingSystem: "All",
    browserRequirements: "Requires modern web browser with camera or upload support",
    description:
      "Multimodal AI Tiles Finder in Sri Lanka. Upload a photo of your room or inspiration tile swatch to match floor, wall, mosaic, and pool tiles in stock.",
    offers: {
      "@type": "Offer",
      price: "0",
      priceCurrency: "LKR",
    },
    featureList: [
      "AI Tiles Finder in Sri Lanka",
      "Instant Tile Texture & Pattern Matching",
      "AI Room Scene Styling Advisor",
      "Direct Tile Purchasing with Islandwide Sri Lanka Delivery",
    ],
  };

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

  const breadcrumbJsonLd = buildBreadcrumbJsonLd([
    { name: "Home", path: "/" },
    { name: "AI Tiles Finder in Sri Lanka", path: "/visual-search" },
  ]);

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: safeJsonLd(webAppJsonLd) }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: safeJsonLd(faqJsonLd) }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: safeJsonLd(breadcrumbJsonLd) }}
      />
      <VisualSearchClient visionEnabled={isVisionConfigured()} />

      {/* Visible FAQ Section (1:1 parity with FAQPage JSON-LD) */}
      <section className="bg-background pb-16 px-4 sm:px-6 lg:px-8">
        <div className="max-w-4xl mx-auto border-t border-outline/30 pt-12 space-y-6">
          <h2 className="text-2xl sm:text-3xl font-display font-bold text-on-surface text-center">
            AI Tiles Finder — Frequently Asked Questions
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
        </div>
      </section>
    </>
  );
}
