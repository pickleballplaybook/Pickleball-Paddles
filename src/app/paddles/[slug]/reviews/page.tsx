import { notFound } from "next/navigation";
import { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { getPaddleBySlug, paddles } from "@/data/paddles";
import { fetchPlaylistVideos, getVideoForPaddle } from "@/lib/youtube";
import type { Paddle } from "@/types";
import PaddleVideoStrip from "@/components/PaddleVideoStrip";

export const revalidate = 3600;

export async function generateStaticParams() {
  return paddles.map((p) => ({ slug: p.slug }));
}

export async function generateMetadata({ params }: { params: { slug: string } }): Promise<Metadata> {
  const paddle = getPaddleBySlug(params.slug);
  if (!paddle) return {};
  return {
    title: `All Reviews — ${paddle.brand} ${paddle.name} | Playbook Paddles`,
    description: `Watch every video review of the ${paddle.brand} ${paddle.name} pickleball paddle.`,
  };
}

function buildVideos(paddle: Paddle, videoId: string | null) {
  const videos: { id: string; label: string }[] = [];
  if (videoId) videos.push({ id: videoId, label: "Full Review" });
  [
    ...(paddle.featuredReviewUrl ? [paddle.featuredReviewUrl] : []),
    ...(paddle.featuredReviewUrls ?? []),
  ].forEach((url, i) => {
    const m = url.match(/(?:youtu\.be\/|v=|embed\/)([A-Za-z0-9_-]{11})/);
    if (m?.[1]) videos.push({ id: m[1], label: i === 0 && !videoId ? "Full Review" : "Also Reviewed" });
  });
  return videos;
}

export default async function PaddleReviewsPage({ params }: { params: { slug: string } }) {
  const paddle = getPaddleBySlug(params.slug);
  if (!paddle) notFound();

  const playlistVideos = await fetchPlaylistVideos();
  const resolved = await getVideoForPaddle(
    { ...paddle, manualVideoId: paddle.manualVideoId ?? "" } as Parameters<typeof getVideoForPaddle>[0],
    playlistVideos,
  );

  const videos = buildVideos(paddle, resolved.videoId ?? null);
  if (videos.length === 0) notFound();

  const paddleName = `${paddle.brand} ${paddle.name}${paddle.shape ? ` ${paddle.shape}` : ""}`;

  return (
    <div style={{ minHeight: "100vh", background: "var(--flip-bg)" }}>
      {/* Back link + title */}
      <div className="container-xl max-w-4xl mx-auto pt-[calc(var(--topbar-h,72px)+32px)] pb-2 px-4">
        <Link
          href={`/paddles/${params.slug}`}
          className="inline-flex items-center gap-1.5 text-sm font-semibold transition-opacity hover:opacity-70 mb-6"
          style={{ color: "var(--flip-text-muted)" }}
        >
          <ArrowLeft className="w-4 h-4" />
          Back to {paddleName}
        </Link>

        <h1 className="text-2xl font-black tracking-tight mb-1" style={{ color: "var(--flip-text-head)" }}>
          All Reviews
        </h1>
        <p className="text-sm mb-2" style={{ color: "var(--flip-text-muted)" }}>
          {paddleName} · {videos.length} video{videos.length > 1 ? "s" : ""}
        </p>
      </div>

      {/* Full video strip with all videos visible */}
      <PaddleVideoStrip
        videos={videos}
        paddleName={paddleName}
        paddleSlug={params.slug}
        showAll
      />
    </div>
  );
}
