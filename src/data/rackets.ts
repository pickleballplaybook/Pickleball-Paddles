import type { Racket } from "@/types/racket";

export const rackets: Racket[] = [
  // ── Grüvn Flux Rally Racket ────────────────────────────────────────────────
  {
    id: "1",
    slug: "gruvn-flux-rally-racket-orange-black",
    brand: "Grüvn",
    name: "Flux Rally Racket",
    subtitle: "Orange & Black — 3K carbon spin frame engineered for precision, control, and reduced noise with foam balls.",
    weight: "8.2 oz",
    swingWeight: 210.10,
    twistWeight: 10.80,
    balancePoint: 29.70,
    headSize: "86 sq in",
    stringPattern: "14×13",
    mains: 14,
    crosses: 13,
    stringTension: "38–48 lbs",
    length: "22 in",
    material: "3K Carbon Fiber",
    image: "/images/rackets/gruvn-flux-rally-orange-black.png",
    price: "$119.00",
    amountOff: "10%",
    tempSaleAmountOff: "$20",
    tempSaleStartAt: "2026-12-07T00:00:00Z",
    tempSaleEndsAt: "2026-12-31T16:59:00Z",
    discountLink: "https://gruvn.co/discount/PLAYBOOK?redirect=/products/flux-gruvn-rally-racket-orange-and-black?sca_ref=10975651.1PBYn4k30m7fDH",
    playStyle: "control",
    seriesSlug: "gruvn-flux-rally",
    addedAt: "2026-12-07",
    trendingScore: 70,
  },
  {
    id: "2",
    slug: "gruvn-flux-rally-racket-teal-blue-black",
    brand: "Grüvn",
    name: "Flux Rally Racket",
    subtitle: "Teal Blue & Black — 3K carbon spin frame engineered for precision, control, and reduced noise with foam balls.",
    weight: "8.2 oz",
    swingWeight: 213.61,
    twistWeight: 10.88,
    balancePoint: 30.10,
    headSize: "86 sq in",
    stringPattern: "14×13",
    mains: 14,
    crosses: 13,
    stringTension: "38–48 lbs",
    length: "22 in",
    material: "3K Carbon Fiber",
    image: "/images/rackets/gruvn-flux-rally-teal-blue-black.png",
    price: "$119.00",
    amountOff: "10%",
    tempSaleAmountOff: "$20",
    tempSaleStartAt: "2026-12-07T00:00:00Z",
    tempSaleEndsAt: "2026-12-31T16:59:00Z",
    discountLink: "https://gruvn.co/discount/PLAYBOOK?redirect=/products/flux-gruvn-rally-racket-blue-and-black?sca_ref=10975651.1PBYn4k30m7fDH",
    playStyle: "control",
    seriesSlug: "gruvn-flux-rally",
    addedAt: "2026-12-07",
    trendingScore: 65,
  },

  // ── Grüvn Havoc Rally Racket ───────────────────────────────────────────────
  {
    id: "3",
    slug: "gruvn-havoc-rally-racket-black-white",
    brand: "Grüvn",
    name: "Havoc Rally Racket",
    subtitle: "Black & White — Unidirectional T700 carbon power frame with an open 10×11 string bed for maximum pop.",
    weight: "9.0 oz",
    swingWeight: 221.66,
    twistWeight: 11.34,
    balancePoint: 28.90,
    headSize: "86 sq in",
    stringPattern: "10×11",
    mains: 10,
    crosses: 11,
    stringTension: "38–48 lbs",
    length: "22 in",
    material: "Unidirectional T700 Carbon Fiber",
    image: "/images/rackets/gruvn-havoc-rally-black-white.png",
    price: "$119.00",
    amountOff: "10%",
    tempSaleAmountOff: "$20",
    tempSaleStartAt: "2026-12-07T00:00:00Z",
    tempSaleEndsAt: "2026-12-31T16:59:00Z",
    discountLink: "https://gruvn.co/discount/PLAYBOOK?redirect=/products/havoc-gruvn-rally-racket-black-and-white?sca_ref=10975651.1PBYn4k30m7fDH",
    playStyle: "power",
    seriesSlug: "gruvn-havoc-rally",
    addedAt: "2026-12-07",
    trendingScore: 75,
  },
  {
    id: "4",
    slug: "gruvn-havoc-light-rally-racket-blue-white",
    brand: "Grüvn",
    name: "Havoc Light Rally Racket",
    subtitle: "Blue & White — 3K carbon power frame with an open 10×11 string bed at a lighter swingweight for easier maneuverability.",
    weight: "8.2 oz",
    swingWeight: 207.95,
    twistWeight: 10.82,
    balancePoint: 29.90,
    headSize: "86 sq in",
    stringPattern: "10×11",
    mains: 10,
    crosses: 11,
    stringTension: "38–48 lbs",
    length: "22 in",
    material: "3K Carbon",
    image: "/images/rackets/gruvn-havoc-light-rally-blue-white.png",
    price: "$119.00",
    amountOff: "10%",
    tempSaleAmountOff: "$20",
    tempSaleStartAt: "2026-12-07T00:00:00Z",
    tempSaleEndsAt: "2026-12-31T16:59:00Z",
    discountLink: "https://gruvn.co/discount/PLAYBOOK?redirect=/products/havoc-lite-gruvn-rally-racket-blue-and-white?sca_ref=10975651.1PBYn4k30m7fDH",
    playStyle: "power",
    seriesSlug: "gruvn-havoc-rally",
    addedAt: "2026-12-07",
    trendingScore: 68,
  },
];

export function getRacketBySlug(slug: string): Racket | undefined {
  return rackets.find((r) => r.slug === slug);
}

export function getDiscountCode(r: Racket): string | null {
  const link = r.discountLink?.trim();
  if (!link) return null;
  try {
    const url = new URL(link);
    // Grüvn-style: /discount/CODE?redirect=...
    const pathParts = url.pathname.split("/").filter(Boolean);
    const discountIdx = pathParts.indexOf("discount");
    if (discountIdx !== -1 && pathParts[discountIdx + 1]) {
      return pathParts[discountIdx + 1].toUpperCase();
    }
    const last = pathParts[pathParts.length - 1];
    if (last && last.length >= 3 && last.length <= 24 && /^[A-Z0-9_-]+$/i.test(last)) {
      return last.toUpperCase();
    }
  } catch { /* invalid URL */ }
  return null;
}
