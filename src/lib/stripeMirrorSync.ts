import Stripe from "stripe";
import { resolveStripeKey } from "@/lib/stripeKey";
import { getSupabaseAdmin } from "@/lib/supabaseAdmin";
import { getFirebaseFirestore } from "@/lib/firebase-admin";

/**
 * Full paginated sync from Stripe subscriptions → Supabase
 * `subscription_mirror`. Shared between:
 *   - /api/admin/stripe-backfill (admin-triggered POST from the Sync
 *     button on /admin/email)
 *   - /api/cron/stripe-mirror-sync (nightly Vercel Cron)
 *
 * Guarantees the mirror always reflects the CURRENT Stripe state even
 * when individual webhook events get dropped. Returns counts + errors
 * so callers can surface a "N rows fixed" toast or log to Vercel.
 */

type MirrorRow = {
  stripe_subscription_id: string;
  email: string;
  stripe_customer_id: string;
  status: string;
  subscription_created_at: string;
  trial_end: string | null;
  canceled_at: string | null;
  plan_label: string | null;
};

export type MirrorSyncResult = {
  scanned: number;
  upserted: number;
  skipped: number;
  errors: string[];
  /** true when every subscription was scanned. false = ran out of time; run it again to continue. */
  complete: boolean;
  /** Creation date of the oldest subscription reached so far (Stripe lists newest first). */
  oldestCreated: string | null;
  /** true when this run continued from where an earlier unfinished run stopped. */
  resumed: boolean;
};

// A full scan of a big account can take longer than one serverless run (the first
// version silently stopped part-way, leaving older subscriptions out of the mirror).
// So a run stops itself after this long, remembers where it got to, and the next run
// (nightly cron or the Sync button) carries on from there until it has reached the end.
const TIME_BUDGET_MS = 240_000;
const CURSOR_DOC = { collection: "admin_state", id: "stripe_mirror_sync" };

function planLabel(price?: Stripe.Price): string | null {
  if (!price) return null;
  if (price.nickname) return price.nickname;
  if (typeof price.unit_amount === "number" && price.recurring?.interval) {
    const dollars = (price.unit_amount / 100).toFixed(price.unit_amount % 100 === 0 ? 0 : 2);
    return `$${dollars}/${price.recurring.interval}`;
  }
  return null;
}

export async function syncStripeMirror(opts?: {
  sinceUnix?: number;
}): Promise<MirrorSyncResult> {
  const key = await resolveStripeKey();
  if (!key) {
    return {
      scanned: 0, upserted: 0, skipped: 0, errors: ["Stripe key not configured"],
      complete: false, oldestCreated: null, resumed: false,
    };
  }

  const stripe = new Stripe(key);
  const supabase = getSupabaseAdmin();

  let scanned = 0;
  let upserted = 0;
  let skipped = 0;
  const errors: string[] = [];
  let batch: MirrorRow[] = [];
  const startedAt = Date.now();
  // Only whole-account runs resume; a "since" run is a targeted re-sync.
  const useCursor = !opts?.sinceUnix;
  const cursorRef = getFirebaseFirestore().collection(CURSOR_DOC.collection).doc(CURSOR_DOC.id);
  let startingAfter: string | undefined;
  let resumed = false;
  let complete = false;
  let oldestCreated: string | null = null;
  if (useCursor) {
    try {
      const saved = (await cursorRef.get()).data();
      if (saved?.startingAfter && typeof saved.startingAfter === "string") {
        startingAfter = saved.startingAfter;
        resumed = true;
      }
    } catch {
      // No saved position: start from the newest.
    }
  }

  async function flushBatch() {
    if (batch.length === 0) return;
    const { error } = await supabase
      .from("subscription_mirror")
      .upsert(batch, { onConflict: "stripe_subscription_id" });
    if (error) {
      errors.push(error.message);
    } else {
      upserted += batch.length;
    }
    batch = [];
  }

  try {
    const listParams: Stripe.SubscriptionListParams = {
      limit: 100,
      status: "all",
      expand: ["data.customer", "data.items.data.price"],
    };
    if (opts?.sinceUnix) listParams.created = { gte: opts.sinceUnix };

    while (true) {
      const page = await stripe.subscriptions.list({
        ...listParams,
        ...(startingAfter ? { starting_after: startingAfter } : {}),
      });
      for (const sub of page.data) {
        scanned++;
        const customer = sub.customer;
        if (typeof customer !== "object" || !customer || ("deleted" in customer && customer.deleted)) {
          skipped++;
          continue;
        }
        const email = (customer as Stripe.Customer).email?.toLowerCase().trim();
        if (!email) {
          skipped++;
          continue;
        }
        const customerId = (customer as Stripe.Customer).id;

        batch.push({
          stripe_subscription_id: sub.id,
          email,
          stripe_customer_id: customerId,
          status: sub.status,
          subscription_created_at: new Date(sub.created * 1000).toISOString(),
          trial_end: sub.trial_end ? new Date(sub.trial_end * 1000).toISOString() : null,
          canceled_at: sub.canceled_at ? new Date(sub.canceled_at * 1000).toISOString() : null,
          plan_label: planLabel(sub.items?.data?.[0]?.price),
        });

        if (batch.length >= 200) await flushBatch();

      }
      await flushBatch();
      const last = page.data[page.data.length - 1];
      if (last) {
        startingAfter = last.id;
        oldestCreated = new Date(last.created * 1000).toISOString();
      }
      if (!page.has_more) {
        complete = true;
        break;
      }
      if (useCursor && startingAfter) {
        await cursorRef.set({ startingAfter, updatedAt: new Date().toISOString(), oldestCreated }).catch(() => {});
      }
      if (Date.now() - startedAt > TIME_BUDGET_MS) break; // carry on next run
    }
    await flushBatch();
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Unknown error";
    errors.push(msg);
  }

  // Reached the end of the account: forget the saved position so the next run starts fresh.
  if (useCursor && complete) {
    await cursorRef.delete().catch(() => {});
  }

  return { scanned, upserted, skipped, errors, complete, oldestCreated, resumed };
}
