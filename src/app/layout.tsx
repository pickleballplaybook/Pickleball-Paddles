import type { Metadata, Viewport } from "next";
import { Inter, Space_Grotesk, JetBrains_Mono, Figtree, Poppins } from "next/font/google";
import localFont from "next/font/local";
import { headers } from "next/headers";
import "./globals.css";
import Navigation from "@/components/Navigation";
import TopBar from "@/components/TopBar";
import Footer from "@/components/Footer";
import ThemeProvider from "@/components/ThemeProvider";
import SkinScope from "@/components/SkinScope";
import { siteConfig } from "@/config/site";

const inter = Inter({
  subsets: ["latin"],
  variable: "--font-inter",
  display: "swap",
  preload: false,
  weight: ["300", "400", "500", "600", "700", "800"],
});

const spaceGrotesk = Space_Grotesk({
  subsets: ["latin"],
  variable: "--font-space-grotesk",
  display: "swap",
  preload: false,
  weight: ["300", "400", "500", "600", "700"],
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ["latin"],
  variable: "--font-jetbrains-mono",
  display: "swap",
  preload: false,
  weight: ["400", "500", "600", "700"],
});

const figtree = Figtree({
  subsets: ["latin"],
  variable: "--font-figtree",
  display: "swap",
  preload: false,
  weight: ["300", "400", "500", "600", "700", "800", "900"],
});

// Volt skin fonts — the same two faces the Pickleball Drills app uses.
const poppins = Poppins({
  subsets: ["latin"],
  variable: "--font-poppins",
  display: "swap",
  preload: false,
  weight: ["300", "400", "500", "600", "700", "800"],
});

const archivo = localFont({
  src: "./fonts/Archivo-ExpandedBlack.woff2",
  variable: "--font-archivo",
  display: "swap",
  weight: "900",
});

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
  viewportFit: "cover",
  themeColor: "#ffffff",
};

export const metadata: Metadata = {
  title: {
    default: `${siteConfig.name} — Best Paddle Deals & Discount Codes`,
    template: `%s | ${siteConfig.name}`,
  },
  description:
    "Find the best pickleball paddle deals with expert reviews, specs, and exclusive discount codes. Use code PLAYBOOK at checkout to save on every paddle.",
  keywords: [
    "pickleball paddles",
    "pickleball discount code",
    "pickleball deals",
    "best pickleball paddle",
    "PLAYBOOK discount",
    "paddle reviews",
    "Pickleball Playbook",
    "JOOLA",
    "Selkirk",
    "Engage",
    "Paddletek",
  ],
  // Bump ?v= when the artwork changes, so browsers drop their cached icon.
  icons: {
    icon: [
      { url: "/favicon.svg?v=4", type: "image/svg+xml" },
      { url: "/favicon.ico?v=4", sizes: "any" },
      { url: "/favicon-32x32.png?v=4", type: "image/png", sizes: "32x32" },
      { url: "/favicon-192.png?v=4", type: "image/png", sizes: "192x192" },
      { url: "/favicon-512.png?v=4", type: "image/png", sizes: "512x512" },
    ],
    apple: { url: "/apple-touch-icon.png?v=4", sizes: "180x180", type: "image/png" },
    shortcut: "/favicon.ico?v=4",
  },
  openGraph: {
    type: "website",
    locale: "en_US",
    siteName: siteConfig.name,
    url: siteConfig.siteUrl,
    images: [{ url: `${siteConfig.siteUrl}/images/og-logo.png`, width: 512, height: 512, alt: "Pickleball Playbook" }],
  },
  twitter: {
    card: "summary_large_image",
    site: siteConfig.twitterHandle,
  },
  robots: { index: true, follow: true },
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  // Hide marketing chrome on admin routes so the dashboard gets full-height canvas
  const headersList = headers();
  const pathname =
    headersList.get("x-invoke-path") ||
    headersList.get("next-url") ||
    headersList.get("x-pathname") ||
    "";
  const isAdmin = pathname.startsWith("/admin");
  const isStandalone = pathname.startsWith("/app-update");
  const isMembers = pathname.startsWith("/members");

  return (
    <html lang="en" className={`${inter.variable} ${spaceGrotesk.variable} ${jetbrainsMono.variable} ${figtree.variable} ${poppins.variable} ${archivo.variable}`}>
      <head>
        {/* Google AdSense — loader script + site-ownership verification
            for pub-1759885338421837. Once AdSense verifies + approves
            the domain, this same script powers the ad slots on
            /pickleball-101 posts (AdSlot component uses `pb-ad-*` IDs). */}
        <script
          async
          src="https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=ca-pub-1759885338421837"
          crossOrigin="anonymous"
        />
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify({
            "@context": "https://schema.org",
            "@type": "Organization",
            "name": "Pickleball Playbook",
            "url": siteConfig.siteUrl,
            "logo": {
              "@type": "ImageObject",
              "url": `${siteConfig.siteUrl}/favicon-512.png`,
              "width": 512,
              "height": 512,
            },
            "description": "Independent pickleball paddle reviews, lab-measured specs, and exclusive discount codes. Every review is unsponsored.",
            "sameAs": [siteConfig.youtubeChannelUrl],
            "founder": { "@type": "Person", "name": "Austin Hardy" },
          }) }}
        />
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify({
            "@context": "https://schema.org",
            "@type": "WebSite",
            "name": "Pickleball Playbook",
            "url": siteConfig.siteUrl,
            "potentialAction": {
              "@type": "SearchAction",
              "target": `${siteConfig.siteUrl}/paddles?q={search_term_string}`,
              "query-input": "required name=search_term_string",
            },
          }) }}
        />
        <script dangerouslySetInnerHTML={{ __html: `document.documentElement.classList.add('dark');` }} />
        <meta name="apple-mobile-web-app-capable" content="yes" />
        <meta name="apple-mobile-web-app-status-bar-style" content="black" />
        <meta name="theme-color" content="#0a0a0a" />
      </head>
      <body className="font-sans antialiased">
        <ThemeProvider>
          <SkinScope>
            {!isAdmin && !isStandalone && !isMembers && (
              <>
                <div
                  className="fixed inset-x-0 top-0 pointer-events-none"
                  style={{ height: "env(safe-area-inset-top, 0px)", background: "#171717", zIndex: 200 }}
                />
                <div
                  className="fixed inset-x-0 top-0 z-50"
                  style={{ paddingTop: "env(safe-area-inset-top)" }}
                >
                  <TopBar />
                  <Navigation />
                </div>
              </>
            )}
            <main>{children}</main>
            {!isAdmin && !isStandalone && !isMembers && <Footer />}
          </SkinScope>
        </ThemeProvider>
      </body>
    </html>
  );
}
