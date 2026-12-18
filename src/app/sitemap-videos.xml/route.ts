import { NextResponse } from "next/server";
import { paddles } from "@/data/paddles";
import { siteConfig } from "@/config/site";

function extractYouTubeId(url: string): string | null {
  const m = url.match(/(?:youtu\.be\/|[?&]v=|\/embed\/)([A-Za-z0-9_-]{11})/);
  return m?.[1] ?? null;
}

function escapeXml(str: string): string {
  return str
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

export const revalidate = 86400;

export async function GET() {
  interface VideoEntry {
    pageUrl: string;
    videoId: string;
    title: string;
    description: string;
    thumbnail: string;
    publishDate: string;
  }

  const entries: VideoEntry[] = [];

  for (const paddle of paddles) {
    // Prefer manualVideoId, fall back to reviewUrl
    const videoId =
      paddle.manualVideoId?.trim() ||
      (paddle.reviewUrl ? extractYouTubeId(paddle.reviewUrl) : null);

    if (!videoId) continue;

    // Skip YouTube Shorts (URL contains /shorts/ — but we only have the ID here,
    // not the original URL form after extraction). Filter shorts by their
    // presence in reviewUrl before extraction.
    const isShort = paddle.reviewUrl?.includes("/shorts/");
    if (isShort) continue;

    entries.push({
      pageUrl: `${siteConfig.siteUrl}/paddles/${paddle.slug}`,
      videoId,
      title: `${paddle.brand} ${paddle.name} Pickleball Paddle Review`,
      description: `On-court review of the ${paddle.brand} ${paddle.name} — ${paddle.shape} shape, ${paddle.thickness} core${paddle.swingWeight ? `, swing weight ${paddle.swingWeight}` : ""}. Independently tested by Austin Hardy at Pickleball Playbook.`,
      thumbnail: `https://img.youtube.com/vi/${videoId}/maxresdefault.jpg`,
      publishDate: paddle.addedAt,
    });
  }

  // Deduplicate: one entry per unique videoId (paddle series share the same review)
  const seen = new Set<string>();
  const unique = entries.filter((e) => {
    if (seen.has(e.videoId)) return false;
    seen.add(e.videoId);
    return true;
  });

  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"
        xmlns:video="http://www.google.com/schemas/sitemap-video/1.1">
${unique
  .map(
    (e) => `  <url>
    <loc>${e.pageUrl}</loc>
    <video:video>
      <video:thumbnail_loc>${e.thumbnail}</video:thumbnail_loc>
      <video:title>${escapeXml(e.title)}</video:title>
      <video:description>${escapeXml(e.description)}</video:description>
      <video:content_loc>https://www.youtube.com/watch?v=${e.videoId}</video:content_loc>
      <video:player_loc>https://www.youtube.com/embed/${e.videoId}</video:player_loc>
      <video:publication_date>${e.publishDate}T00:00:00Z</video:publication_date>
      <video:family_friendly>yes</video:family_friendly>
      <video:live>no</video:live>
    </video:video>
  </url>`
  )
  .join("\n")}
</urlset>`;

  return new NextResponse(xml, {
    headers: {
      "Content-Type": "application/xml; charset=utf-8",
      "Cache-Control": "public, max-age=86400, stale-while-revalidate=3600",
    },
  });
}
