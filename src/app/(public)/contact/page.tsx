import Image from "next/image";
import type { Metadata } from "next";
import { ParallaxLayer } from "@/components/ParallaxLayer";
import { ScrollReveal } from "@/components/ScrollReveal";
import { MapPin } from "lucide-react";
import ContactBlock from "@/components/ui/contact-1";
import ContactSolutionForm from "@/components/ui/contact-4";
import {
  buildBreadcrumbJsonLd,
  buildPageMetadata,
  BUSINESS_HOURS_DISPLAY,
  ORG_ID,
  safeJsonLd,
  SITE_URL,
} from "@/lib/seo";

export const revalidate = 86400;

export const metadata: Metadata = buildPageMetadata({
  title: "Contact & Colombo Showroom",
  description:
    "Visit the UN Tiles showroom at No. 161/A, Polhengoda Road, Colombo 05 (Mon–Sat, 9:00 AM – 6:00 PM) or purchase online. Call +94 77 350 8325 for floor, wall, mosaic, and pool tiles across Sri Lanka.",
  path: "/contact",
  ogTitle: "Contact UN Tiles | Colombo 05 Showroom & Tile Orders",
  ogDescription:
    "Visit our Colombo 05 showroom (Mon–Sat, 9 AM – 6 PM) or order online with islandwide Sri Lanka delivery.",
});

export default function Contact() {
  const contactPageJsonLd = {
    "@context": "https://schema.org",
    "@type": "ContactPage",
    name: "Contact UN Tiles & Colombo 05 Showroom",
    url: `${SITE_URL}/contact`,
    description:
      "Visit the UN Tiles (Unicorn Enterprises) showroom at No. 161/A, Polhengoda Road, Colombo 05, open Monday to Saturday 9:00 AM – 6:00 PM, or submit an online project inquiry.",
    mainEntity: {
      "@id": ORG_ID,
    },
  };

  const breadcrumbJsonLd = buildBreadcrumbJsonLd([
    { name: "Home", path: "/" },
    { name: "Colombo Showroom & Contact", path: "/contact" },
  ]);

  return (
    <div className="flex flex-col min-h-screen">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: safeJsonLd(contactPageJsonLd) }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: safeJsonLd(breadcrumbJsonLd) }}
      />

      {/* ══════ HERO ══════ */}
      <section className="relative h-[42vh] min-h-[280px] sm:h-[55vh] sm:min-h-[350px] flex items-center justify-center bg-zinc-900 overflow-hidden pt-24 sm:pt-32">
        <ParallaxLayer
          speed={0.2}
          maxOffset={48}
          className="absolute -inset-x-0 -top-[10%] h-[120%] w-full"
        >
          <Image
            src="/images/contact_hero.jpg"
            alt="UN Tiles Showroom in Colombo 05"
            fill
            sizes="100vw"
            className="object-cover"
            priority
          />
        </ParallaxLayer>
        <div className="absolute inset-0 bg-gradient-to-b from-black/65 via-black/35 to-black/70" />
        <div className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 w-full text-center">
          <p className="text-sm uppercase tracking-[0.3em] text-amber-300 font-semibold mb-4 motion-fade-up">Let&apos;s Connect</p>
          <h1 className="text-3xl sm:text-4xl md:text-6xl font-display font-bold tracking-tight text-white motion-fade-up motion-delay-1">
            Get in Touch
          </h1>
          <p className="mt-3 text-xs sm:text-sm text-white/80 font-medium">
            Colombo 05 Showroom · {BUSINESS_HOURS_DISPLAY}
          </p>
        </div>
      </section>

      {/* ══════ CONTACT METHODS (contact-1) ══════ */}
      <ScrollReveal>
        <ContactBlock />
      </ScrollReveal>

      {/* ══════ CONTACT SOLUTION FORM (contact-4) ══════ */}
      <ScrollReveal>
        <ContactSolutionForm />
      </ScrollReveal>

      {/* ══════ MAP ══════ */}
      <section className="w-full">
        <ScrollReveal>
          <div className="sm:hidden bg-surface-dark px-4 py-3.5 flex items-start gap-3 border-t border-white/10">
            <MapPin className="w-4 h-4 text-amber-300 flex-shrink-0 mt-0.5" aria-hidden="true" />
            <div className="min-w-0">
              <p className="text-[10px] uppercase tracking-widest text-on-surface-dark-variant">
                Head Office · {BUSINESS_HOURS_DISPLAY}
              </p>
              <p className="text-sm font-semibold text-on-surface-dark break-words">No. 161/A, Polhengoda Road, Colombo 05</p>
            </div>
          </div>
          <div className="relative w-full h-[320px] sm:h-[480px] overflow-hidden bg-surface-container">
            {/* Accent top border */}
            <div className="hidden sm:block absolute top-0 inset-x-0 h-px bg-gradient-to-r from-transparent via-accent/40 to-transparent z-10" />
            {/* Dark overlay label (desktop/tablet) */}
            <div className="hidden sm:flex absolute top-6 right-6 z-10 bg-surface-dark/90 backdrop-blur-sm px-5 py-3 rounded-xl premium-shadow items-center gap-3 max-w-md">
              <MapPin className="w-4 h-4 text-amber-300 flex-shrink-0" aria-hidden="true" />
              <div className="min-w-0">
                <p className="text-[10px] uppercase tracking-widest text-on-surface-dark-variant">
                  Head Office · {BUSINESS_HOURS_DISPLAY}
                </p>
                <p className="text-sm font-semibold text-on-surface-dark break-words">No. 161/A, Polhengoda Road, Colombo 05</p>
              </div>
            </div>
            <iframe
              title="UN Tiles Location"
              src="https://maps.google.com/maps?q=6.8823419,79.8808345&z=17&output=embed"
              width="100%"
              height="100%"
              style={{ border: 0 }}
              allowFullScreen
              loading="lazy"
              referrerPolicy="no-referrer-when-downgrade"
              className="absolute inset-0"
            />
            {/* Bottom gradient fade */}
            <div className="absolute bottom-0 inset-x-0 h-12 bg-gradient-to-t from-background/20 to-transparent pointer-events-none z-10" />
          </div>
        </ScrollReveal>
      </section>

    </div>
  );
}
