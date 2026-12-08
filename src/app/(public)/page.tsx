import Image from "next/image";
import Link from "next/link";
import type { Metadata } from "next";
import { Suspense } from "react";
import { getCatalogData } from "@/data/products";
import { ArrowRight, Shield, Truck, Award, Gem, Calculator } from "lucide-react";
import { AiFeatureIcon } from "@/components/ui/AiFeatureIcon";
import { ParallaxLayer } from "@/components/ParallaxLayer";
import { ScrollReveal } from "@/components/ScrollReveal";
import { StatsCounter } from "@/components/StatsCounter";
import { ProductCard } from "@/components/ProductCard";
import { Hero10 } from "@/components/ui/hero-10";
import {
  buildPageMetadata,
  BUSINESS_ADDRESS,
  BUSINESS_HOURS_DISPLAY,
  safeJsonLd,
} from "@/lib/seo";

export const revalidate = 86400; // Cache home page for 24 hours

export const metadata: Metadata = buildPageMetadata({
  title: "UN Tiles Sri Lanka | Buy Floor, Wall & Porcelain Tiles",
  absoluteTitle: true,
  description:
    "UN Tiles (Unicorn Enterprises) is Sri Lanka's trusted tile importer and store since 2004. Buy porcelain floor tiles, wall tiles, mosaics, and pool tiles with transparent LKR per-sqft pricing (LKR 1,500–3,500/sq ft), Colombo 05 showroom, and islandwide delivery.",
  path: "/",
  keywords: [
    "buy tiles in sri lanka",
    "tile prices in sri lanka",
    "un tiles",
    "untiles",
    "tiles showroom colombo",
    "floor tiles sri lanka",
    "wall tiles sri lanka",
    "ai tiles finder sri lanka",
    "smart tile planner sri lanka",
  ],
});

const LKR = new Intl.NumberFormat("en-LK", {
  style: "currency",
  currency: "LKR",
  minimumFractionDigits: 0,
  maximumFractionDigits: 0,
});

export default function Home() {
  return (
    <div className="flex flex-col min-h-screen bg-background">
      {/* ══════ HERO SECTION (KEYWORD OPTIMIZED & READABLE) ══════ */}
      <Hero10
        eyebrowText="Sri Lanka's Trusted Tile Importer • Unicorn Enterprises Since 2004"
        title={"Buy Premium Tiles in Sri Lanka\nFloor, Wall & Porcelain Store"}
        primaryText="Buy Tiles Online"
        primaryHref="/collections"
        studioText="Explore Design Tools"
        studioHref="#studio"
        usersText="20+ Years • 500+ Projects Completed in Sri Lanka"
      />

      {/* ══════ TRUST BAR ══════ */}
      <section className="py-4 sm:py-5 border-b ghost-border bg-surface-container-low/40">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 flex flex-wrap items-center justify-center gap-x-5 gap-y-3 lg:gap-x-7 text-on-surface-variant">
          <div className="flex items-center gap-2 whitespace-nowrap">
            <Shield className="w-4 h-4 text-accent flex-shrink-0" />
            <span className="text-xs font-medium tracking-wide">Direct Importer Pricing</span>
          </div>
          <div className="hidden lg:block w-[1px] h-3.5 bg-outline-variant/30" />
          <div className="flex items-center gap-2 whitespace-nowrap">
            <Truck className="w-4 h-4 text-accent flex-shrink-0" />
            <span className="text-xs font-medium tracking-wide">Islandwide Delivery Sri Lanka</span>
          </div>
          <div className="hidden lg:block w-[1px] h-3.5 bg-outline-variant/30" />
          <div className="flex items-center gap-2 whitespace-nowrap">
            <Award className="w-4 h-4 text-accent flex-shrink-0" />
            <span className="text-xs font-medium tracking-wide">Colombo 05 Showroom</span>
          </div>
          <div className="hidden lg:block w-[1px] h-3.5 bg-outline-variant/30" />
          <div className="flex items-center gap-2 whitespace-nowrap">
            <Gem className="w-4 h-4 text-accent flex-shrink-0" />
            <span className="text-xs font-medium tracking-wide">20+ Years Experience</span>
          </div>
          <div className="hidden lg:block w-[1px] h-3.5 bg-outline-variant/30" />
          <Link
            href="/tile-prices-sri-lanka"
            className="flex items-center gap-2 text-xs font-semibold tracking-wide text-on-surface hover:text-accent transition-colors group whitespace-nowrap"
          >
            <span className="underline-offset-4 hover:underline">2026 LKR Price Guide</span>
          </Link>
        </div>
      </section>

      {/* ══════ DIGITAL STUDIO & SMART TOOLS SUITE (PROMINENT SHOWCASE) ══════ */}
      <section id="studio" className="py-14 sm:py-20 px-4 sm:px-6 bg-gradient-to-b from-surface via-surface-container-low/60 to-surface border-b ghost-border relative overflow-hidden">
        {/* Ambient atmospheric glow */}
        <div className="absolute top-1/2 left-1/4 -translate-y-1/2 w-96 h-96 bg-accent/10 rounded-full blur-[120px] pointer-events-none -z-10" />
        <div className="absolute top-1/2 right-1/4 -translate-y-1/2 w-96 h-96 bg-primary/10 rounded-full blur-[120px] pointer-events-none -z-10" />

        <div className="max-w-7xl mx-auto">
          <ScrollReveal>
            <div className="text-center max-w-3xl mx-auto mb-10 sm:mb-14">
              <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-accent/10 border border-accent/25 text-accent text-xs font-semibold uppercase tracking-widest mb-4">
                <AiFeatureIcon className="w-3.5 h-3.5" />
                <span>Interactive Design Tools</span>
              </div>
              <h2 className="text-3xl sm:text-4xl md:text-5xl font-display font-bold tracking-tight text-on-surface mb-4">
                Plan &amp; Match <span className="text-transparent bg-clip-text bg-gradient-to-r from-accent to-accent/70">Before You Buy</span>
              </h2>
              <p className="text-base sm:text-lg text-on-surface-variant leading-relaxed">
                Upload a photo to match in-stock styles, or map your room dimensions to calculate exact box quantities before ordering.
              </p>
            </div>
          </ScrollReveal>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 sm:gap-8">
            {/* Card 1: AI Tile Finder */}
            <ScrollReveal delay={100}>
              <div className="group relative h-full flex flex-col justify-between rounded-3xl border border-outline/30 bg-surface-container-lowest/80 p-7 sm:p-9 backdrop-blur-md shadow-sm hover:shadow-xl hover:border-accent/40 transition-all duration-500 overflow-hidden">
                <div className="absolute top-0 right-0 w-48 h-48 bg-accent/10 rounded-full blur-2xl group-hover:bg-accent/20 transition-all duration-500 -z-10" />

                <div>
                  <div className="flex items-center justify-between gap-3 mb-6">
                    <div className="w-12 h-12 rounded-2xl bg-accent/10 flex items-center justify-center border border-accent/20 text-accent group-hover:scale-110 group-hover:bg-accent group-hover:text-white transition-all duration-300">
                      <AiFeatureIcon variant="badge" className="w-6 h-6" />
                    </div>
                    <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-bold tracking-wider uppercase bg-accent/10 text-accent border border-accent/30">
                      <span className="w-1.5 h-1.5 rounded-full bg-accent" />
                      Visual Search
                    </span>
                  </div>

                  <h3 className="text-2xl sm:text-3xl font-display font-bold text-on-surface mb-3 group-hover:text-accent transition-colors">
                    AI Tile Finder
                  </h3>
                  <p className="text-on-surface-variant text-sm sm:text-base leading-relaxed mb-6">
                    Upload a room photo, Pinterest inspiration, or an existing tile swatch to find matching porcelain and ceramic tiles available in our Sri Lanka warehouse.
                  </p>

                  <div className="flex flex-wrap gap-2 mb-8">
                    {["Photo & Swatch Upload", "Room Style Match", "In-Stock Results", "LKR Pricing"].map((tag) => (
                      <span key={tag} className="text-xs px-3 py-1 rounded-full bg-surface-container border border-outline/20 text-on-surface-variant font-medium">
                        ✓ {tag}
                      </span>
                    ))}
                  </div>
                </div>

                <div className="pt-2">
                  <Link
                    href="/visual-search"
                    className="inline-flex items-center justify-center gap-2.5 w-full sm:w-auto px-7 py-3.5 rounded-xl bg-zinc-900 text-white font-semibold text-xs sm:text-sm uppercase tracking-wider hover:bg-black group-hover:bg-accent group-hover:text-on-accent transition-all duration-300 shadow-sm"
                  >
                    <span>Try AI Tile Finder</span>
                    <ArrowRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" />
                  </Link>
                </div>
              </div>
            </ScrollReveal>

            {/* Card 2: Smart Tile Planner */}
            <ScrollReveal delay={200}>
              <div className="group relative h-full flex flex-col justify-between rounded-3xl border border-outline/30 bg-surface-container-lowest/80 p-7 sm:p-9 backdrop-blur-md shadow-sm hover:shadow-xl hover:border-accent/40 transition-all duration-500 overflow-hidden">
                <div className="absolute top-0 right-0 w-48 h-48 bg-primary/10 rounded-full blur-2xl group-hover:bg-primary/20 transition-all duration-500 -z-10" />

                <div>
                  <div className="flex items-center justify-between gap-3 mb-6">
                    <div className="w-12 h-12 rounded-2xl bg-accent/10 flex items-center justify-center border border-accent/20 text-accent group-hover:scale-110 group-hover:bg-accent group-hover:text-white transition-all duration-300">
                      <Calculator className="w-6 h-6" />
                    </div>
                    <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-bold tracking-wider uppercase bg-accent/10 text-accent border border-accent/30">
                      <span className="w-1.5 h-1.5 rounded-full bg-accent" />
                      2D Calculator
                    </span>
                  </div>

                  <h3 className="text-2xl sm:text-3xl font-display font-bold text-on-surface mb-3 group-hover:text-accent transition-colors">
                    Smart Tile Planner
                  </h3>
                  <p className="text-on-surface-variant text-sm sm:text-base leading-relaxed mb-6">
                    Calculate square footage and box requirements with zero guesswork. Enter rectangle or L-shaped room dimensions, test layout orientations, and include an automatic cut buffer.
                  </p>

                  <div className="flex flex-wrap gap-2 mb-8">
                    {["Rect & L-Shaped Plans", "Grid & Staggered Layouts", "10% Wastage Buffer", "1-Click Cart Checkout"].map((tag) => (
                      <span key={tag} className="text-xs px-3 py-1 rounded-full bg-surface-container border border-outline/20 text-on-surface-variant font-medium">
                        ✓ {tag}
                      </span>
                    ))}
                  </div>
                </div>

                <div className="pt-2">
                  <Link
                    href="/planner"
                    className="inline-flex items-center justify-center gap-2.5 w-full sm:w-auto px-7 py-3.5 rounded-xl bg-zinc-900 text-white font-semibold text-xs sm:text-sm uppercase tracking-wider hover:bg-black group-hover:bg-accent group-hover:text-on-accent transition-all duration-300 shadow-sm"
                  >
                    <span>Open Tile Planner</span>
                    <ArrowRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" />
                  </Link>
                </div>
              </div>
            </ScrollReveal>
          </div>
        </div>
      </section>

      {/* ══════ ABOUT US (EDITORIAL & COMMERCIAL INTENT) ══════ */}
      <section className="py-14 sm:py-20 md:py-24 px-4 sm:px-6 border-b ghost-border overflow-hidden">
        <div className="max-w-7xl mx-auto">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-10 md:gap-16 items-center">
            <ScrollReveal className="order-2 lg:order-1 relative">
              <div className="aspect-[4/5] md:aspect-square lg:aspect-[4/5] relative rounded-xl overflow-hidden premium-shadow-lg">
                <Image 
                  src="/images/contact_hero_v6.jpg"
                  alt="UN Tiles Colombo Showroom — Floor, Wall, Mosaic and Pool Tiles"
                  fill
                  sizes="(max-width: 1024px) 100vw, 50vw"
                  className="object-cover"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-black/40 to-transparent" />
              </div>
              {/* Decorative element */}
              <div className="absolute -bottom-8 -left-8 w-48 h-48 bg-accent/10 rounded-full blur-3xl -z-10" />
            </ScrollReveal>
            
            <ScrollReveal className="order-1 lg:order-2">
              <p className="text-sm uppercase tracking-[0.2em] text-accent font-semibold mb-4">Our Heritage</p>
              <h2 className="text-3xl sm:text-4xl md:text-5xl font-display font-bold tracking-tight text-on-surface mb-6 md:mb-8 leading-tight">
                Where to Buy Tiles in Sri Lanka Since <span className="text-transparent bg-clip-text bg-gradient-to-r from-accent to-accent/60">2004</span>
              </h2>
              <p className="text-base sm:text-lg leading-relaxed text-on-surface-variant mb-6">
                UN Tiles (Unicorn Enterprises) is Colombo&apos;s leading tile importer and distributor. We empower homeowners, architects, and contractors to purchase premium porcelain floor tiles, wall tiles, and vitrified slabs with transparent per-sqft pricing in LKR.
              </p>
              <p className="text-base sm:text-lg leading-relaxed text-on-surface-variant mb-8 md:mb-10">
                Whether you visit our Colombo 05 showroom to inspect finishes in person or order online with fast delivery across Sri Lanka, we curate tiles from leading manufacturers across China, Vietnam, India, and Lanka Tiles.
              </p>
              <div className="flex flex-col sm:flex-row flex-wrap gap-3.5">
                <Link href="/collections" className="kinetic-button inline-flex items-center justify-center space-x-2.5 bg-zinc-900 text-white px-6 sm:px-7 py-3.5 uppercase tracking-widest text-xs sm:text-sm font-semibold hover:bg-black transition-all rounded-xl shadow-sm">
                  <span>Buy Tiles Online</span>
                  <ArrowRight className="w-4 h-4" />
                </Link>
                <Link href="/contact" className="inline-flex items-center justify-center space-x-2 border border-outline/40 bg-surface-container-lowest/80 px-5 sm:px-6 py-3.5 uppercase tracking-widest text-xs sm:text-sm font-semibold text-on-surface hover:bg-surface-container-high hover:border-accent transition-all rounded-xl shadow-sm">
                  <span>Visit Colombo Showroom</span>
                </Link>
              </div>
            </ScrollReveal>
          </div>
        </div>
      </section>

      <Suspense
        fallback={
          <div className="max-w-7xl mx-auto px-4 sm:px-6 py-14 sm:py-20 space-y-12" aria-hidden="true">
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-6">
              {Array.from({ length: 4 }).map((_, i) => (
                <div key={i} className="aspect-[4/5] rounded-2xl shimmer-skeleton" />
              ))}
            </div>
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-8">
              {Array.from({ length: 4 }).map((_, i) => (
                <div key={i} className="aspect-[4/5] rounded-2xl shimmer-skeleton" />
              ))}
            </div>
          </div>
        }
      >
        <HomeBelowFold />
      </Suspense>
    </div>
  );
}

async function HomeBelowFold() {
  const { allProducts, featuredProducts, categories } = await getCatalogData();

  const allPrices = allProducts.map((p) => p.pricePerSqft).filter((n) => n > 0);
  const minPrice = allPrices.length ? Math.min(...allPrices) : 1500;
  const maxPrice = allPrices.length ? Math.max(...allPrices) : 3500;
  const catSummary = categories
    .map((cat) => {
      const prices = allProducts
        .filter((p) => p.categorySlug === cat.slug && p.pricePerSqft > 0)
        .map((p) => p.pricePerSqft);
      const cMin = prices.length ? Math.min(...prices) : minPrice;
      const cMax = prices.length ? Math.max(...prices) : maxPrice;
      return `${cat.name} (${LKR.format(cMin)}–${LKR.format(cMax)})`;
    })
    .join(", ");

  const faqItems = [
    {
      question: "Where can I buy tiles in Sri Lanka?",
      answer: `You can buy architectural tiles online at UN Tiles (untiles.com) or at our Colombo showroom located at ${BUSINESS_ADDRESS}. We stock ${allProducts.length} curated designs across floor tiles, wall tiles, mosaics, and pool tiles with islandwide delivery across Sri Lanka.`,
    },
    {
      question: "Can I find matching tiles from a photo?",
      answer:
        "Yes. Use our AI Tile Finder at untiles.com/visual-search to upload a room photo, inspiration image, or existing tile swatch to see matching porcelain and ceramic tiles available in our Sri Lanka catalog.",
    },
    {
      question: "Can I purchase floor and wall tiles online in Sri Lanka with delivery?",
      answer:
        "Yes. You can browse our online collections with transparent per-sqft pricing in LKR, calculate exact square footage and cut waste with our Smart Tile Planner, and order securely online with delivery to job sites and residences across all 25 districts in Sri Lanka.",
    },
    {
      question: "What are the tile prices in Sri Lanka per square foot?",
      answer: `At UN Tiles, live tile prices range from ${LKR.format(minPrice)} to ${LKR.format(maxPrice)} per sq ft across ${allProducts.length} styles: ${catSummary}. See the full breakdown by size and finish on our Sri Lanka Tile Prices Guide (/tile-prices-sri-lanka).`,
    },
    {
      question: "What types of tiles does UN Tiles offer?",
      answer:
        "We stock Floor Tiles (including large-format 120x60 cm porcelain slabs), Wall Tiles for bathrooms and kitchens, Mosaics (hexagon, arabesque, picket, square), and vitrified Pool Tiles in polished, matte, glossy, rustic, and textured finishes.",
    },
    {
      question: "Where does UN Tiles source its products?",
      answer:
        "Our products are sourced directly from leading manufacturers across China, Vietnam, India, and Lanka Tiles (Sri Lanka), offering diverse sizes, finishes, and price points.",
    },
    {
      question: "How do I calculate how many tiles I need for my room?",
      answer:
        "Use our free Smart Tile Planner tool at untiles.com/planner. Enter your room dimensions (rectangle or L-shaped layout), pick a tile, and the planner calculates exact square footage, tile count, and a 10%+ wastage buffer.",
    },
    {
      question: "Can I visit the UN Tiles showroom in Colombo?",
      answer: `Yes. Our showroom at ${BUSINESS_ADDRESS} is open ${BUSINESS_HOURS_DISPLAY}. Walk-ins are welcome, or contact us at +94 77 350 8325.`,
    },
  ];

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

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: safeJsonLd(faqJsonLd) }}
      />
      {/* ══════ CATEGORY GRID ══════ */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 py-14 sm:py-20 md:py-24 w-full">
        <ScrollReveal>
          <div className="flex flex-col sm:flex-row sm:justify-between sm:items-end gap-4 mb-8 md:mb-12">
            <div>
              <p className="text-sm uppercase tracking-[0.2em] text-accent font-semibold mb-3">Buy Tiles by Space</p>
              <h2 className="text-3xl md:text-4xl font-display font-bold tracking-tight text-on-surface">Buy Tiles in Sri Lanka — Curated Collections</h2>
            </div>
            <Link href="/collections" className="group flex items-center gap-2 text-sm font-semibold uppercase tracking-widest text-on-surface hover:text-accent transition-colors self-start sm:self-auto">
              <span className="border-b border-transparent group-hover:border-accent pb-0.5 transition-all">Buy & Browse All</span>
              <ArrowRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" />
            </Link>
          </div>
        </ScrollReveal>
        
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-6">
          {categories.map((cat, idx) => (
            <ScrollReveal key={cat.slug} delay={idx * 100}>
              <Link
                href={`/collections/category/${cat.slug}`}
                className="group relative block aspect-[4/5] bg-surface-container overflow-hidden rounded-2xl"
              >
                <Image 
                  src={cat.image} 
                  alt={cat.name} 
                  fill 
                  sizes="(max-width: 768px) 50vw, (max-width: 1200px) 50vw, 25vw"
                  className="object-cover transform group-hover:scale-110 transition-transform duration-1000 ease-[cubic-bezier(0.25,0.46,0.45,0.94)]"
                />
                {/* Gradient overlay that darkens on hover */}
                <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/20 to-transparent opacity-80 group-hover:opacity-90 transition-opacity duration-500" />
                
                {/* Content block sliding up */}
                <div className="absolute bottom-0 left-0 p-4 sm:p-6 w-full transform translate-y-0 [@media(hover:hover)]:translate-y-4 [@media(hover:hover)]:group-hover:translate-y-0 transition-transform duration-500">
                  <h3 className="text-lg sm:text-2xl font-display font-semibold text-white mb-1.5 sm:mb-2">{cat.name}</h3>
                  <div className="flex items-center justify-between opacity-100 [@media(hover:hover)]:opacity-0 [@media(hover:hover)]:group-hover:opacity-100 transition-opacity duration-500 delay-100">
                    <p className="text-xs sm:text-sm text-white/85 font-medium tracking-wide uppercase">{cat.items} Styles</p>
                    <div className="w-8 h-8 rounded-full bg-white/20 backdrop-blur-md flex items-center justify-center">
                      <ArrowRight className="w-4 h-4 text-white -rotate-45 group-hover:rotate-0 transition-transform duration-500" />
                    </div>
                  </div>
                </div>
              </Link>
            </ScrollReveal>
          ))}
        </div>
      </section>

      {/* ══════ WHY CHOOSE US ══════ */}
      <section className="py-14 sm:py-20 md:py-24 border-y ghost-border relative overflow-hidden">
        {/* Background glow */}
        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[800px] h-[800px] bg-accent/5 rounded-full blur-[100px] -z-10" />
        
        <div className="max-w-7xl mx-auto px-4 sm:px-6">
          <ScrollReveal>
            <div className="text-center mb-10 md:mb-16">
              <p className="text-sm uppercase tracking-[0.2em] text-accent font-semibold mb-3">The UN Tiles Difference</p>
              <h2 className="text-3xl md:text-4xl font-display font-bold tracking-tight text-on-surface">Why Choose Us</h2>
            </div>
          </ScrollReveal>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-8">
            {[
              { icon: Shield, title: "Certified Quality", desc: "Every slab undergoes rigorous quality testing to international standards." },
              { icon: Gem, title: "Rare Materials", desc: "Sourced from the world's most renowned quarries and material laboratories." },
              { icon: Truck, title: "Reliable Delivery", desc: "On-time, damage-free delivery with professional handling and installation support." },
              { icon: Award, title: "Expert Guidance", desc: "Our design consultants help you choose the perfect tile for every space." },
            ].map((item, idx) => (
              <ScrollReveal key={item.title} delay={idx * 100}>
                <div className="group relative bg-white/40 dark:bg-black/40 backdrop-blur-md border border-white/20 dark:border-white/10 p-6 sm:p-8 rounded-2xl hover:bg-white/60 dark:hover:bg-black/60 transition-all duration-500 hover:-translate-y-2 hover:premium-shadow-lg overflow-hidden">
                  <div className="absolute inset-0 bg-gradient-to-br from-white/40 to-white/0 dark:from-white/5 dark:to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-500 pointer-events-none" />
                  
                  <div className="relative z-10 w-14 h-14 mb-6 rounded-xl bg-gradient-to-br from-accent/20 to-accent/5 flex items-center justify-center group-hover:scale-110 group-hover:from-accent group-hover:to-accent transition-all duration-500">
                    <item.icon className="w-6 h-6 text-accent group-hover:text-white transition-colors duration-500" />
                  </div>
                  <h3 className="relative z-10 text-xl font-display font-semibold text-on-surface mb-3">{item.title}</h3>
                  <p className="relative z-10 text-sm text-on-surface-variant leading-relaxed">{item.desc}</p>
                </div>
              </ScrollReveal>
            ))}
          </div>
        </div>
      </section>

      {/* ══════ FEATURED PRODUCTS ══════ */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 py-14 sm:py-20 md:py-24 w-full">
        <ScrollReveal>
          <div className="mb-10 md:mb-16">
            <p className="text-sm uppercase tracking-[0.2em] text-accent font-semibold mb-3">Best Sellers</p>
            <h2 className="text-3xl md:text-4xl font-display font-bold tracking-tight text-on-surface mb-4">Featured Collection</h2>
            <p className="text-on-surface-variant max-w-2xl">
              Our most popular tiles — handpicked for quality, style, and value across every space.
            </p>
          </div>
        </ScrollReveal>
        
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-8">
          {featuredProducts.map((product, idx) => (
            <ScrollReveal key={product.id} delay={idx * 100}>
              <ProductCard product={product} />
            </ScrollReveal>
          ))}
        </div>
      </section>

      {/* ══════ STATS BAR ══════ */}
      <section className="relative py-14 sm:py-20 md:py-24 overflow-hidden border-t ghost-border">
        <div className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6">
          <ScrollReveal>
            <div className="text-center mb-10 md:mb-16">
              <p className="text-sm uppercase tracking-[0.2em] text-accent font-semibold mb-3">Our Impact</p>
              <h2 className="text-3xl md:text-4xl font-display font-bold tracking-tight text-on-surface">By the Numbers</h2>
            </div>
          </ScrollReveal>
          
          <div className="grid grid-cols-2 md:grid-cols-4 gap-6 md:gap-8">
            {[
              { end: 500, suffix: "+", label: "Projects Completed" },
              { end: 20, suffix: "+", label: "Years Experience" },
              { end: 4, suffix: "", label: "Sourcing Locations" },
              { end: 1000, suffix: "+", label: "Satisfied Customers" },
            ].map((stat, idx) => (
              <ScrollReveal key={stat.label} delay={idx * 100}>
                <div className="flex flex-col items-center justify-center text-center group bg-white/50 backdrop-blur-md border border-white/40 p-4 sm:p-8 rounded-2xl sm:rounded-3xl hover:bg-white/70 transition-all duration-500 hover:-translate-y-2 premium-shadow hover:premium-shadow-lg">
                  <StatsCounter end={stat.end} suffix={stat.suffix} label={stat.label} />
                </div>
              </ScrollReveal>
            ))}
          </div>
        </div>
      </section>

      {/* ══════ FAQ SECTION (AEO) ══════ */}
      <section className="py-14 sm:py-20 md:py-24 px-4 sm:px-6 border-t ghost-border">
        <div className="max-w-4xl mx-auto">
          <ScrollReveal>
            <div className="text-center mb-10 md:mb-14">
              <p className="text-sm uppercase tracking-[0.2em] text-accent font-semibold mb-3">Common Questions</p>
              <h2 className="text-3xl md:text-4xl font-display font-bold tracking-tight text-on-surface">Frequently Asked Questions</h2>
            </div>
          </ScrollReveal>
          <div className="space-y-4">
            {faqItems.map((item, idx) => (
              <ScrollReveal key={idx} delay={idx * 60}>
                <details className="group rounded-2xl border border-outline bg-white/60 backdrop-blur-sm overflow-hidden transition-all hover:bg-white/80">
                  <summary className="flex items-center justify-between cursor-pointer list-none [&::-webkit-details-marker]:hidden px-5 sm:px-7 py-4 sm:py-5 text-left">
                    <span className="font-semibold text-on-surface text-sm sm:text-base pr-4">{item.question}</span>
                    <span aria-hidden="true" className="flex-shrink-0 text-amber-800 text-xl font-light transition-transform group-open:rotate-45">+</span>
                  </summary>
                  <div className="px-5 sm:px-7 pb-5 sm:pb-6">
                    <p className="text-on-surface-variant text-sm sm:text-base leading-relaxed">{item.answer}</p>
                  </div>
                </details>
              </ScrollReveal>
            ))}
          </div>
        </div>
      </section>

      {/* ══════ CTA SECTION ══════ */}
      <section className="relative py-16 sm:py-24 md:py-32 overflow-hidden">
        <ParallaxLayer
          speed={0.1}
          maxOffset={30}
          className="absolute -inset-x-0 -top-[10%] h-[120%] w-full"
        >
          <Image
            src="/images/contact_hero_v6.jpg"
            alt="UN Tiles Colombo tile showroom"
            fill
            sizes="100vw"
            className="object-cover"
          />
        </ParallaxLayer>
        <div className="absolute inset-0 bg-white/80 backdrop-blur-sm" />
        <div className="relative z-10 max-w-3xl mx-auto px-4 sm:px-6 text-center">
          <ScrollReveal>
            <h2 className="text-3xl md:text-4xl font-display font-bold text-slate-900 mb-6">
              Ready to Transform Your Space?
            </h2>
            <p className="text-base sm:text-lg text-slate-700 mb-8 md:mb-10 max-w-xl mx-auto">
              Visit our showroom or speak with a design consultant to find the perfect tile for your project.
            </p>
            <div className="flex flex-col sm:flex-row gap-3 sm:gap-4 justify-center">
              <Link
                href="/contact"
                className="inline-flex items-center justify-center space-x-3 bg-zinc-900 hover:bg-black text-white font-semibold w-full sm:w-auto px-8 py-4 rounded-lg transition-all uppercase tracking-widest text-sm"
              >
                <span>GET IN TOUCH</span>
                <ArrowRight className="w-4 h-4" />
              </Link>
              <Link
                href="/collections"
                className="kinetic-button inline-flex items-center justify-center space-x-3 bg-white text-slate-900 border border-slate-300 w-full sm:w-auto px-8 py-4 rounded-lg uppercase tracking-widest text-sm font-semibold hover:bg-slate-50 hover:border-slate-400 transition-colors shadow-sm"
              >
                <span>Browse Collections</span>
              </Link>
            </div>
          </ScrollReveal>
        </div>
      </section>
    </>
  );
}
