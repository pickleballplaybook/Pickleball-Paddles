import { MetadataRoute } from "next";
import { siteConfig } from "@/config/site";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: "*",
      allow: "/",
      disallow: [
      "/admin",
      "/api",
      "/_next/static/",   // build assets — CSS, JS, fonts; waste crawl budget
      "/_next/image",     // image optimization endpoint, not a page
      "/*?ref=",          // referral tracking params — no unique content
      "/paddles?",        // client-side filter params (?playStyle=, ?q=)
      "/pickleball-101?", // category filter params
      "/compare?",        // query-param compare (no static page, just client redirect)
    ],
    },
    sitemap: [
      `${siteConfig.siteUrl}/sitemap.xml`,
      `${siteConfig.siteUrl}/sitemap-videos.xml`,
    ],
  };
}
