/**
 * GET /api/trending-top → the 3 most-engaged paddles of the CURRENT calendar month (UTC).
 *
 * Used by the Pickleball Drills app's "Paddle Shop" card. Score matches the site's
 * engagement formula (views + hearts x15) but only counts activity since the 1st of the
 * month, so the list resets itself every month. Excluded paddles are skipped and a series
 * can only take one slot. If fewer than 3 paddles have activity yet (start of a month),
 * the remaining slots are filled from the all-time trending order.
 */

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

import { NextResponse } from "next/server";
import { supabase } from "@/lib/supabaseClient";
import { paddles, getTrending } from "@/data/paddles";
import { engagementScore, isTrendingExcluded } from "@/lib/trending";

const PAGE_SIZE = 1000;
const MAX_ROWS = 100000;
const CORS = { "Access-Control-Allow-Origin": "*" };

async function pagedRows<T>(table: string, columns: string, apply: (q: any) => any): Promise<T[]> {
  const out: T[] = [];
  let from = 0;
  while (from < MAX_ROWS) {
    const { data, error } = await apply(supabase.from(table).select(columns)).range(from, from + PAGE_SIZE - 1);
    if (error || !data || data.length === 0) break;
    out.push(...(data as T[]));
    if (data.length < PAGE_SIZE) break;
    from += PAGE_SIZE;
  }
  return out;
}

export async function GET() {
  const now = new Date();
  const monthStart = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1)).toISOString();

  const views = new Map<string, number>();
  const hearts = new Map<string, number>();
  try {
    const viewRows = await pagedRows<{ slug: string }>("page_views", "slug", (q) =>
      q.eq("page_type", "paddle").gte("created_at", monthStart).order("created_at", { ascending: false }),
    );
    for (const r of viewRows) if (r.slug) views.set(r.slug, (views.get(r.slug) ?? 0) + 1);

    const heartRows = await pagedRows<{ paddle_id: string }>("paddle_hearts", "paddle_id", (q) =>
      q.gte("created_at", monthStart).order("created_at", { ascending: false }),
    );
    for (const r of heartRows) if (r.paddle_id) hearts.set(r.paddle_id, (hearts.get(r.paddle_id) ?? 0) + 1);
  } catch {
    // fall through to the backfill below
  }

  const scored = paddles
    .filter((p) => p.image && !isTrendingExcluded(p.slug))
    .map((p) => ({ p, score: engagementScore(hearts.get(p.id) ?? 0, views.get(p.slug) ?? 0) }))
    .filter((x) => x.score > 0)
    .sort((a, b) => b.score - a.score);

  const picked: typeof paddles = [];
  const seriesSeen = new Set<string>();
  const take = (p: (typeof paddles)[number]) => {
    if (picked.length >= 3 || picked.some((x) => x.slug === p.slug)) return;
    if (p.seriesSlug) {
      if (seriesSeen.has(p.seriesSlug)) return;
      seriesSeen.add(p.seriesSlug);
    }
    picked.push(p);
  };
  for (const x of scored) take(x.p);
  if (picked.length < 3) {
    for (const p of getTrending(30)) {
      if (p.image && !isTrendingExcluded(p.slug)) take(p);
    }
  }

  const origin = "https://playbookpaddles.com";
  const body = {
    month: monthStart.slice(0, 7),
    paddles: picked.map((p) => ({
      slug: p.slug,
      name: p.name,
      brand: p.brand,
      image: p.image!.startsWith("http") ? p.image : `${origin}${p.image}`,
    })),
  };
  return NextResponse.json(body, {
    headers: { ...CORS, "Cache-Control": "public, s-maxage=3600, stale-while-revalidate=86400" },
  });
}
