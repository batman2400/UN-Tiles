import Link from "next/link";
import React from "react";
import { ArrowUpRight, Mail } from "lucide-react";
import { BUSINESS_EMAIL, BUSINESS_HOURS_DISPLAY } from "@/lib/seo";

function InstagramIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden="true">
      <rect width="20" height="20" x="2" y="2" rx="5" ry="5" />
      <path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z" />
      <line x1="17.5" x2="17.51" y1="6.5" y2="6.5" />
    </svg>
  );
}

function FacebookIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden="true">
      <path d="M14 13.5h2.5l1-4H14v-2c0-1.03 0-2 2-2h1.5V2.14c-.326-.043-1.557-.14-2.857-.14C11.928 2 10 3.657 10 6.7v2.8H7v4h3V22h4v-8.5z" />
    </svg>
  );
}

function WhatsAppIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden="true">
      <path d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z" />
    </svg>
  );
}

export function Footer() {
  const navLinks = [
    { href: "/collections", label: "Buy Tiles & Collections" },
    { href: "/tile-prices-sri-lanka", label: "2026 Sri Lanka Tile Prices" },
    { href: "/planner", label: "Smart Tile Planner" },
    { href: "/visual-search", label: "AI Tile Finder" },
    { href: "/contact", label: "Colombo Showroom & Contact" },
    { href: "/about", label: "About UN Tiles" },
  ];

  const socialLinks = [
    { label: "INSTAGRAM", Icon: InstagramIcon, href: "https://www.instagram.com/un_tiles_/" },
    { label: "FACEBOOK", Icon: FacebookIcon, href: "https://www.facebook.com/unicornenterpriseslk/" },
    { label: "WHATSAPP", Icon: WhatsAppIcon, href: "https://wa.me/94773508325" },
    { label: "EMAIL", Icon: Mail, href: `mailto:${BUSINESS_EMAIL}` },
  ];

  const legalLinks = [
    { href: "/terms", label: "Terms of Service" },
    { href: "/privacy", label: "Privacy Policy" },
  ];

  return (
    <footer className="w-full px-3 py-6 sm:px-4 sm:py-8 md:px-6 md:py-12 bg-background">
      <div className="relative mx-auto max-w-[1400px] overflow-hidden rounded-[1.75rem] md:rounded-[2.5rem] bg-primary before:absolute before:inset-x-0 before:top-0 before:h-px before:bg-gradient-to-r before:from-transparent before:via-amber-300/60 before:to-transparent premium-shadow-lg">
        <div className="p-1.5">
          <div className="rounded-[1.5rem] md:rounded-[2.25rem] bg-primary">
            <div className="flex flex-col justify-between px-5 pb-8 pt-10 sm:px-8 md:px-12 md:pb-8 md:pt-16">
              {/* Top Grid Content */}
              <div className="grid w-full grid-cols-1 gap-12 lg:grid-cols-12 lg:gap-8">
                {/* Brand & Description */}
                <div className="flex flex-col items-start lg:col-span-5 xl:col-span-4">
                  <div className="mb-4 flex items-center gap-3">
                    <span className="font-display text-3xl font-bold tracking-tight text-white">
                      UN TILES
                    </span>
                  </div>
                  <p className="mb-4 max-w-sm text-sm leading-relaxed text-white/85">
                    Sri Lanka&apos;s trusted importer of ceramic and porcelain tiles since 2004. Explore curated collections with transparent LKR pricing and islandwide delivery.
                  </p>
                  <p className="text-xs text-white/80 mb-2 leading-relaxed">
                    <strong className="text-white">Showroom:</strong> No. 161/A, Polhengoda Road, Colombo 05, Sri Lanka. Island-wide delivery available.
                  </p>
                  <p className="text-xs text-amber-200/90 font-medium">
                    <strong className="text-white">Hours:</strong> {BUSINESS_HOURS_DISPLAY}
                  </p>
                </div>

                {/* Links & Socials Grid */}
                <div className="lg:col-span-7 lg:mt-2 xl:col-span-8">
                  <div className="grid grid-cols-1 gap-12 sm:grid-cols-2 md:gap-8">
                    {/* Navigation */}
                    <div className="flex flex-col gap-5">
                      <h2 className="text-sm font-semibold uppercase tracking-[0.2em] text-amber-300">
                        Menu
                      </h2>
                      <ul className="flex flex-col gap-3">
                        {navLinks.map((link) => (
                          <li key={link.href}>
                            <Link
                              href={link.href}
                              className="inline-block py-1 text-lg font-medium text-white/85 transition-colors hover:text-white md:text-xl"
                            >
                              {link.label}
                            </Link>
                          </li>
                        ))}
                      </ul>
                    </div>

                    {/* Socials */}
                    <div className="flex flex-col gap-5">
                      <h2 className="text-sm font-semibold uppercase tracking-[0.2em] text-amber-300">
                        Connect
                      </h2>
                      <ul className="flex flex-col gap-3">
                        {socialLinks.map((social) => {
                          const Icon = social.Icon;
                          const isExternal = social.href.startsWith("http");
                          return (
                            <li key={social.label}>
                              <a
                                href={social.href}
                                target={isExternal ? "_blank" : undefined}
                                rel={isExternal ? "noopener noreferrer" : undefined}
                                className="group inline-flex items-center gap-2 py-1.5 text-sm font-bold tracking-[0.15em] text-white/85 transition-colors hover:text-amber-300"
                              >
                                <Icon className="size-4" aria-hidden="true" />
                                {social.label}
                                <ArrowUpRight
                                  className="size-4 ml-1 opacity-60 transition-all duration-300 group-hover:opacity-100 group-hover:-translate-y-0.5 group-hover:translate-x-0.5"
                                  aria-hidden="true"
                                />
                              </a>
                            </li>
                          );
                        })}
                      </ul>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Bottom Strip */}
        <div className="border-t border-white/15 px-5 py-5 sm:px-8 md:px-12 md:py-6">
          <div className="flex flex-col items-center justify-between gap-4 md:flex-row">
            <p className="text-sm font-medium text-white/80">
              &copy; 2026 UN Tiles (Unicorn Enterprises).
            </p>

            <div className="flex flex-wrap items-center justify-center gap-4 text-sm font-medium text-white/80">
              {legalLinks.map((link, index) => (
                <React.Fragment key={link.href}>
                  <Link
                    href={link.href}
                    className="py-1 transition-colors hover:text-white"
                  >
                    {link.label}
                  </Link>
                  {index < legalLinks.length - 1 && (
                    <span className="h-4 w-px bg-white/25" aria-hidden="true" />
                  )}
                </React.Fragment>
              ))}
            </div>
          </div>
        </div>
      </div>
    </footer>
  );
}
