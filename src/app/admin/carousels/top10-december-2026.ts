import type { PaddleCarousel, PaddleSlide } from "@/app/api/admin/carousels/generate-paddle/route";
import { paddleFields } from "./ListSlides";

// Order copied from /trending on 2026-12-29 (weighted views over the last 30 days, one paddle per series).
// Every note comes from the paddle's own entry in src/data/paddles.ts.
const TOP_10: [slug: string, note: string][] = [
  ["honolulu-j6cr-m105-crystal-blue-elongated", "Dwelly feel that makes drops and resets easier to control, with a large sweet spot."],
  ["pickleball-apes-zen-y-plus-pro-elongated", "Highest twist weight in this top 10 at 7.14, so it stays steady on off-center hits."],
  ["gruvn-muvn-16hd-pro-hybrid", "Power hybrid with a 113.6 swing weight and a 6.45 twist weight."],
  ["11six24-ultre-power-2-hybrid", "Elite power with a muted, control-first feel on drops, resets and dinks."],
  ["luzz-inferno-2-m3-elongated", "Gen 4 power in an elongated shape, with a long 5.91 inch handle."],
  ["luzz-cannon-xpp-elongated", "Buttery, high-dwell contact and one of the largest sweet spots in pickleball."],
  ["6-0-coral-pro-hybrid", "One of the spinniest paddles out there, with a stable, plush feel at the net."],
  ["fang-fang-1-elongated", "Multi-density foam core and FlexGrit surface, with a forgiving 6.67 twist weight."],
  ["honolulu-j2cr-crystal-blue-hybrid", "Fast through the air, with top-tier spin and more forgiveness than the J6."],
  ["spartus-spitfire-elongated", "The lowest price in this top 10. Gen 4 power for under $100 with the code."],
];

// Paddle-only versions, sized like the rest: the database photos have a cover in shot (Gruvn) or fill the frame (Zen Y).
const PHOTO: Record<string, string> = {
  "gruvn-muvn-16hd-pro-hybrid": "/images/paddles/Gruvn-Muvn-16HD-Pro-Paddle-Only-16mm.png",
  "pickleball-apes-zen-y-plus-pro-elongated": "/images/paddles/Pickleball-Apes-Zen-Y-Plus-Pro-Elongated-16mm-fit.png",
};

export const TOP10_SEED_KEY = "pb_paddle_seed_top10_2026_12";

export function buildTop10December2026(): PaddleCarousel {
  const ranks = TOP_10.flatMap(([slug, note], i): Extract<PaddleSlide, { type: "paddle-rank" }>[] => {
    const fields = paddleFields(slug);
    return fields ? [{ type: "paddle-rank", rank: i + 1, note, ...fields, imageUrl: PHOTO[slug] ?? fields.imageUrl }] : [];
  });
  return {
    id: "top10-2026-12",
    paddleName: "Top 10 Paddles of December",
    brand: "Playbook Paddles",
    sourceUrl: "https://playbookpaddles.com/trending",
    coverLabel: "DECEMBER 2026",
    allImages: ranks.map((r) => r.imageUrl),
    slides: [
      { type: "paddle-list-cover", title: "Top 10 most popular paddles", tagline: "The paddles players looked at most on our site this month.", images: ranks.slice(0, 3).map((r) => r.imageUrl) },
      ...[...ranks].reverse(), // countdown, so #1 lands last
      { type: "paddle-list-cta", title: "Which one are you playing?", tagline: "Tell us in the comments. Save on these paddles with our code:", code: "PLAYBOOK" },
    ],
  };
}
