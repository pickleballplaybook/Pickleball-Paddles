import Link from "next/link";
import { getTrending } from "@/data/paddles";
import { isTrendingExcluded, takeTopBySeriesDedup } from "@/lib/trending";
import PaddleMiniCard from "@/components/PaddleMiniCard";

interface Props {
  excludeSlug?: string;
  title?: string;
  subtitle?: string;
}

export default function TrendingPaddlesSection({
  excludeSlug,
  title = "Trending Paddles Right Now",
  subtitle = "The most popular paddles in the catalog — sorted by demand, exclusive deals for Playbook readers.",
}: Props) {
  const candidates = getTrending(100).filter(
    (p) => p.image && !isTrendingExcluded(p.slug) && p.slug !== excludeSlug
  );
  const trending = takeTopBySeriesDedup(
    candidates.map((p) => ({ paddle: p })),
    8
  ).map((t) => t.paddle);

  if (trending.length === 0) return null;

  return (
    <section className="py-14">
      <div className="container-xl">
        <div className="flex items-baseline justify-between gap-4 mb-2 flex-wrap">
          <h2 className="text-2xl font-extrabold" style={{ color: "var(--text-primary)" }}>
            {title}
          </h2>
          <Link
            href="/paddles"
            className="text-sm font-semibold transition-colors hover:text-brand-400"
            style={{ color: "var(--sk-a, #5a9df9)" }}
          >
            Browse all paddles →
          </Link>
        </div>
        <p className="text-sm mb-8" style={{ color: "var(--text-muted)" }}>
          {subtitle}
        </p>
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
          {trending.map((p) => (
            <PaddleMiniCard key={p.id} paddle={p} />
          ))}
        </div>
      </div>
    </section>
  );
}
