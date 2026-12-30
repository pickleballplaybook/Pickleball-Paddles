import { Metadata } from "next";
import Link from "next/link";
import Image from "next/image";
import { paddles } from "@/data/paddles";
import { siteConfig } from "@/config/site";

export const metadata: Metadata = {
  title: "What Paddle Do the Pros Play? | Pickleball Playbook",
  description: "See exactly which pickleball paddles the pros are playing — Ben Johns, Anna Bright, Dylan Frazier, Augie Ge, and more. Updated with real-world equipment data.",
  alternates: { canonical: `${siteConfig.siteUrl}/pros` },
  openGraph: {
    title: "What Paddle Do the Pros Play?",
    description: "See exactly which paddles Ben Johns, Anna Bright, Dylan Frazier, and other top pros use.",
    url: `${siteConfig.siteUrl}/pros`,
    type: "website",
    siteName: siteConfig.name,
  },
};

function nameToSlug(name: string): string {
  return name.toLowerCase().replace(/\s+/g, "-").replace(/[^a-z0-9-]/g, "");
}

interface ProEntry {
  name: string;
  playerSlug: string;
  paddleName: string;
  paddleBrand: string;
  paddleSlug: string;
  paddleImage: string;
  paddleShape: string;
}

export default function ProsPage() {
  // Build a flat list of all pro → paddle mappings
  const proEntries: ProEntry[] = [];

  for (const paddle of paddles) {
    if (!paddle.proPlayers || paddle.proPlayers.length === 0) continue;
    for (const pro of paddle.proPlayers) {
      proEntries.push({
        name: pro,
        playerSlug: nameToSlug(pro),
        paddleName: `${paddle.brand} ${paddle.name}`,
        paddleBrand: paddle.brand,
        paddleSlug: paddle.slug,
        paddleImage: paddle.image ?? "",
        paddleShape: paddle.shape,
      });
    }
  }

  // Sort alphabetically by pro's last name
  proEntries.sort((a, b) => {
    const lastA = a.name.split(" ").pop() ?? a.name;
    const lastB = b.name.split(" ").pop() ?? b.name;
    return lastA.localeCompare(lastB);
  });

  return (
    <div className="min-h-screen pt-[156px] pb-24" style={{ background: "var(--bg-page)" }}>
      <div className="container-xl py-12">

        {/* Header */}
        <div className="mb-12 max-w-2xl">
          <p
            className="text-[11px] font-extrabold uppercase tracking-[0.25em] mb-3"
            style={{ color: "var(--sk-a, #60a5fa)" }}
          >
            Pro Equipment
          </p>
          <h1
            className="text-4xl md:text-5xl font-extrabold tracking-tight mb-4"
            style={{ color: "var(--text-primary)" }}
          >
            What Paddle Do the Pros Play?
          </h1>
          <p className="text-base leading-relaxed" style={{ color: "var(--text-secondary)" }}>
            Every pro&apos;s exact paddle — not just the brand, but the specific model and shape
            they compete with. We track what&apos;s on court, not what&apos;s in an ad.
          </p>
        </div>

        {/* Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {proEntries.map((entry) => (
            <Link
              key={`${entry.name}-${entry.paddleSlug}`}
              href={`/pros/${entry.playerSlug}`}
              className="group rounded-2xl p-5 flex items-center gap-4 transition-all hover:scale-[1.02]"
              style={{
                background: "var(--flip-bg-card)",
                border: "1px solid var(--flip-card-border)",
              }}
            >
              {/* Paddle image */}
              <div
                className="relative flex-shrink-0 rounded-xl overflow-hidden"
                style={{
                  width: 72,
                  height: 72,
                  background: "var(--product-bg-base, #111)",
                }}
              >
                {entry.paddleImage && (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={entry.paddleImage}
                    alt={entry.paddleName}
                    className="w-full h-full object-contain p-1"
                    draggable={false}
                  />
                )}
              </div>

              {/* Info */}
              <div className="min-w-0 flex-1">
                {/* Pro name */}
                <div className="flex items-center gap-2 mb-1">
                  <span
                    className="text-[9px] font-extrabold uppercase tracking-widest"
                    style={{ color: "var(--sk-a, #5a9df9)" }}
                  >
                    Pro Player
                  </span>
                </div>
                <p
                  className="text-base font-extrabold leading-tight truncate"
                  style={{ color: "var(--flip-text-head)" }}
                >
                  {entry.name}
                </p>
                <p
                  className="text-xs font-semibold mt-1 truncate"
                  style={{ color: "var(--flip-text-muted)" }}
                >
                  {entry.paddleName}
                </p>
                <span
                  className="inline-block mt-1.5 text-[9px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full"
                  style={{
                    background: "rgba(255,255,255,0.07)",
                    color: "rgba(255,255,255,0.45)",
                    border: "1px solid rgba(255,255,255,0.1)",
                  }}
                >
                  {entry.paddleShape}
                </span>
              </div>

              {/* Arrow */}
              <svg
                width="16"
                height="16"
                viewBox="0 0 16 16"
                fill="none"
                className="flex-shrink-0 opacity-30 group-hover:opacity-70 transition-opacity"
              >
                <path d="M6 3l5 5-5 5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            </Link>
          ))}
        </div>

        {/* Footer note */}
        <p className="text-xs mt-10" style={{ color: "var(--flip-text-muted)" }}>
          Equipment data sourced from tournament play and official sponsor announcements.
          Click any card to see the full paddle review and specs.
        </p>
      </div>
    </div>
  );
}
