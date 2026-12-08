import type { Metadata, Viewport } from "next";
import { Inter, Manrope } from "next/font/google";
import "./globals.css";
import { Providers } from "@/components/Providers";
import { cn } from "@/lib/utils";
import { DEFAULT_OG_IMAGE, SITE_URL } from "@/lib/seo";

const inter = Inter({
  variable: "--font-inter",
  subsets: ["latin"],
  display: "swap",
});

const manrope = Manrope({
  variable: "--font-manrope",
  subsets: ["latin"],
  display: "swap",
});

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: {
    default: "UN Tiles Sri Lanka | Buy Floor, Wall & Porcelain Tiles",
    template: "%s | UN Tiles Sri Lanka",
  },
  description:
    "UN Tiles (Unicorn Enterprises) is Sri Lanka's trusted tile importer and store since 2004. Buy porcelain floor tiles, wall tiles, mosaics, and pool tiles with transparent LKR per-sqft pricing, Colombo 05 showroom, and islandwide delivery.",
  applicationName: "UN Tiles Sri Lanka",
  keywords: [
    "buy tiles in sri lanka",
    "purchase tiles in sri lanka",
    "un tiles",
    "untiles",
    "untiles.com",
    "tiles shop in sri lanka",
    "tiles showroom colombo",
    "buy floor tiles sri lanka",
    "buy wall tiles sri lanka",
    "porcelain tiles sri lanka",
    "ceramic tiles colombo",
    "tile prices in sri lanka",
    "order tiles online sri lanka",
    "unicorn enterprises tiles",
    "vitrified tiles sri lanka",
    "architectural tiles sri lanka",
    "ai tiles finder sri lanka",
    "smart tile planner sri lanka",
  ],
  authors: [{ name: "UN Tiles" }],
  creator: "UN Tiles",
  publisher: "UN Tiles",
  openGraph: {
    type: "website",
    locale: "en_LK",
    siteName: "UN Tiles Sri Lanka",
    title: "UN Tiles Sri Lanka | Buy Floor, Wall & Porcelain Tiles",
    description:
      "UN Tiles (Unicorn Enterprises) is Sri Lanka's trusted tile importer and store since 2004. Buy floor tiles, wall tiles, mosaics, and pool tiles with transparent LKR pricing, Colombo 05 showroom, and islandwide delivery.",
    url: SITE_URL,
    images: [
      {
        url: DEFAULT_OG_IMAGE.url,
        width: DEFAULT_OG_IMAGE.width,
        height: DEFAULT_OG_IMAGE.height,
        alt: DEFAULT_OG_IMAGE.alt,
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "UN Tiles Sri Lanka | Buy Floor, Wall & Porcelain Tiles",
    description:
      "Buy tiles in Sri Lanka from UN Tiles. Browse floor, wall, mosaic & pool tiles with transparent LKR pricing, Colombo 05 showroom, and islandwide delivery.",
    images: [DEFAULT_OG_IMAGE.url],
  },
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      "max-video-preview": -1,
      "max-image-preview": "large",
      "max-snippet": -1,
    },
  },
  icons: {
    icon: [
      { url: "/favicon.ico", sizes: "any" },
      { url: "/icons/icon-192.png", sizes: "192x192", type: "image/png" },
      { url: "/icons/icon-512.png", sizes: "512x512", type: "image/png" },
    ],
    shortcut: "/favicon.ico",
    apple: "/apple-touch-icon.png?v=2",
  },
  appleWebApp: {
    capable: true,
    statusBarStyle: "default",
    title: "UN Tiles",
  },
  formatDetection: {
    telephone: false,
  },
  verification: {
    other: {
      "msvalidate.01": "29E279796686D822DDAD973C17292E95",
    },
  },
};

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#faf8f5" },
    { media: "(prefers-color-scheme: dark)", color: "#faf8f5" },
  ],
  colorScheme: "light",
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={cn("h-full", "antialiased", inter.variable, manrope.variable, "font-sans")}
      style={{ backgroundColor: "#faf8f5", colorScheme: "light" }}
    >
      <body
        className="min-h-full flex flex-col font-sans bg-noise ambient-glow-bg bg-background"
        style={{ backgroundColor: "#faf8f5" }}
      >
        <Providers>
          <div className="flex-1 flex flex-col">
            {children}
          </div>
        </Providers>
      </body>
    </html>
  );
}
