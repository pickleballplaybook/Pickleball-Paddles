import { Timestamp } from "firebase-admin/firestore";

/**
 * Offer pop-ups shown inside the Flutter app to people without an active paid
 * membership. Stored in Firestore `app_popups`; the app reads them on launch
 * (lib/pages/popups/admin_popup.dart). Editing here needs no app release.
 */
export const POPUP_COLLECTION = "app_popups";

export const AUDIENCES = ["both", "trial", "nonsubscribed"] as const;
export const FREQUENCIES = ["every_open", "daily", "once"] as const;

export type PopupInput = Record<string, unknown>;

function str(v: unknown, max: number): string {
  return typeof v === "string" ? v.trim().slice(0, max) : "";
}

function httpsOrEmpty(v: unknown, field: string, errors: string[]): string {
  const s = str(v, 2000);
  if (!s) return "";
  if (!/^https:\/\//i.test(s)) errors.push(`${field} must start with https://`);
  return s;
}

function dateOrNull(v: unknown, field: string, errors: string[]): Timestamp | null {
  if (typeof v !== "string" || !v) return null;
  const d = new Date(v);
  if (Number.isNaN(d.getTime())) {
    errors.push(`${field} is not a valid date.`);
    return null;
  }
  return Timestamp.fromDate(d);
}

export function parsePopup(body: PopupInput): {
  data?: Record<string, unknown>;
  error?: string;
} {
  const errors: string[] = [];
  const name = str(body.name, 80);
  if (!name) errors.push("Give the pop-up a name (only you see it).");

  const audience = AUDIENCES.includes(body.audience as never) ? (body.audience as string) : "both";
  const frequency = FREQUENCIES.includes(body.frequency as never)
    ? (body.frequency as string)
    : "every_open";

  const ctaRaw = str(body.ctaUrl, 2000);
  if (ctaRaw && !/^https:\/\//i.test(ctaRaw) && !ctaRaw.startsWith("/")) {
    errors.push("Button link must start with https:// (or / for a screen inside the app).");
  }

  const startsAt = dateOrNull(body.startsAt, "Start", errors);
  const endsAt = dateOrNull(body.endsAt, "End", errors);
  if (startsAt && endsAt && endsAt.toMillis() <= startsAt.toMillis()) {
    errors.push("End must be after start.");
  }

  const price = str(body.price, 40);
  const bodyText = str(body.body, 600);
  if (!price && !bodyText && !str(body.imageUrl, 10)) {
    errors.push("Add at least an image, a price, or some text.");
  }
  const imageUrl = httpsOrEmpty(body.imageUrl, "Image", errors);
  const badgeImageUrl = httpsOrEmpty(body.badgeImageUrl, "Small photo", errors);

  if (errors.length) return { error: errors.join(" ") };

  return {
    data: {
      name,
      active: body.active === true,
      audience,
      frequency,
      startsAt,
      endsAt,
      eyebrow: str(body.eyebrow, 60),
      strikePrice: str(body.strikePrice, 40),
      price,
      body: bodyText,
      imageUrl,
      badgeText: str(body.badgeText, 200),
      badgeImageUrl,
      ctaText: str(body.ctaText, 30),
      ctaUrl: ctaRaw,
      finePrint: str(body.finePrint, 400),
    },
  };
}

/** The New Year offer built into the app lives at this doc id in the same collection.
 *  The app reads it (lib/pages/sale/sale_popup.dart); it has no `active` field so the
 *  generic pop-up flow ignores it. */
export const BUILTIN_ID = "builtin_new_year";

export function parseBuiltin(body: PopupInput): { data?: Record<string, unknown>; error?: string } {
  const errors: string[] = [];
  const endsAt = dateOrNull(body.endsAt, "End", errors);
  if (!endsAt) errors.push("Pick an end date.");
  if (errors.length) return { error: errors.join(" ") };
  return {
    data: {
      enabled: body.enabled !== false,
      endsAt,
      headline: str(body.headline, 40),
      banner: str(body.banner, 70),
      strikePrice: str(body.strikePrice, 20),
      price: str(body.price, 20),
      priceNote: str(body.priceNote, 30),
      body: str(body.body, 500),
      ctaText: str(body.ctaText, 24),
      finePrint: str(body.finePrint, 400),
    },
  };
}
