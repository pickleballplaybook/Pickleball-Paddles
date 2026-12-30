import { Metadata } from "next";
import { paddles, reviewDates } from "@/data/paddles";
import { getReviewGroups } from "@/lib/youtube";
import { siteConfig } from "@/config/site";
import ReviewsGrid, { type ReviewCardData } from "./ReviewsGrid";

export const revalidate = 3600;

export const metadata: Metadata = {
  title: "Pickleball Paddle Reviews — Full In-Depth Reviews",
  description: `Full in-depth reviews for 100+ pickleball paddles. Every paddle tested on court with lab-measured specs. Subscribe to @playbookpaddles for new reviews weekly.`,
  alternates: { canonical: `${siteConfig.siteUrl}/reviews` },
  openGraph: {
    title: "Pickleball Paddle Reviews",
    description: "Full in-depth reviews for every paddle in our database. Tested on court by Austin Hardy.",
    url: `${siteConfig.siteUrl}/reviews`,
    type: "website",
    siteName: siteConfig.name,
  },
};

export default async function ReviewsHubPage() {
  const groups = await getReviewGroups(paddles, reviewDates);

  const cards: ReviewCardData[] = groups.map((group) => {
    const primary = paddles.find((p) => p.slug === group.primarySlug);
    return {
      videoId:      group.videoId,
      brand:        group.brand,
      title:        group.title,
      primarySlug:  group.primarySlug,
      reviewDate:   group.reviewDate,
      viewCount:    group.viewCount,
      paddleNames:  group.paddles.map((p) => p.name),
      paddleImage:  primary?.image,
      description:  primary?.description || primary?.tagline,
      shape:        primary?.shape,
      playStyle:    primary?.playStyle,
    };
  });

  return (
    <div className="min-h-screen pt-[156px]" style={{ background: "var(--bg-page)" }}>
      <div className="container-xl py-20">

        {/* Header */}
        <div className="mb-12">
          <p className="text-xs font-bold uppercase tracking-widest mb-2" style={{ color: "var(--flip-accent, var(--sk-a, #5a9df9))" }}>
            Paddle Reviews
          </p>
          <h1
            className="text-5xl md:text-6xl font-extrabold tracking-tight mb-3"
            style={{ color: "var(--text-primary)" }}
          >
            Pickleball Paddle Reviews
          </h1>
          <p className="text-lg max-w-2xl" style={{ color: "var(--text-muted)" }}>
            Every paddle tested on court and in the lab. Click any card to read the full review — specs, feel, x-ray construction, and who it&apos;s actually for.
          </p>
        </div>

        <ReviewsGrid cards={cards} />

      </div>
    </div>
  );
}
