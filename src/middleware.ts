import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { updateSession } from "@/lib/supabase/middleware";

const SHORTS_COOKIE = "shorts_auth";

export async function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;

  // pbdrills.com (once pointed at this site) serves the app landing page at "/".
  const host = (request.headers.get("host") || "").toLowerCase().replace(/^www\./, "");
  if (host === "pbdrills.com" && pathname === "/") {
    const url = request.nextUrl.clone();
    url.pathname = "/start";
    return NextResponse.rewrite(url);
  }

  // ── Admin gating ──────────────────────────────────────────────────────
  const isShortsApi = pathname.startsWith("/api/admin/shorts/");
  const isShortsPage = pathname.startsWith("/admin/shorts");
  const isPublishApi = pathname.startsWith("/api/admin/publish/");
  const isPublishPage = pathname.startsWith("/admin/publish");
  const isPublishOAuth =
    pathname.startsWith("/auth/youtube") || pathname.startsWith("/auth/meta");
  // Newsletter admin export — uses the same shorts_auth cookie gating.
  const isNewsletterApi  = pathname.startsWith("/api/admin/newsletter-emails");
  const isNewsletterPage = pathname.startsWith("/admin/newsletter-emails");
  // Drills upload — same shorts_auth cookie gating.
  const isDrillsApi  = pathname.startsWith("/api/admin/drills");
  const isDrillsPage = pathname.startsWith("/admin/drills");
  // Member bundles admin.
  const isBundlesApi  = pathname.startsWith("/api/admin/bundles");
  const isBundlesPage = pathname.startsWith("/admin/bundles");
  // Video dubbing — same shorts_auth cookie gating.
  const isDubApi  = pathname.startsWith("/api/admin/dub");
  const isDubPage = pathname.startsWith("/admin/dub");
  // Cal Mitchell Series — AI script generator for the 30-day short-form video series.
  const isCalApi  = pathname.startsWith("/api/admin/cal");
  const isCalPage = pathname.startsWith("/admin/cal");
  // Email automation — trial signup CSV export, drip log, FAQ auto-reply.
  const isEmailApi  = pathname.startsWith("/api/admin/email");
  const isEmailPage = pathname.startsWith("/admin/email");
  // Churn reasons — Firestore-backed cancellation reason capture from the
  // Pickleball Drills Flutter app's cancel flow.
  const isChurnApi  = pathname.startsWith("/api/admin/churn");
  const isChurnPage = pathname.startsWith("/admin/churn");
  // Acquisition attribution — Firestore-backed "How did you hear about us?"
  // capture from the Pickleball Drills onboarding flow.
  const isAcquisitionApi  = pathname.startsWith("/api/admin/acquisition");
  const isAcquisitionPage = pathname.startsWith("/admin/acquisition");
  // App usage report — anonymous screen-time data from the Flutter app.
  const isUsageApi  = pathname.startsWith("/api/admin/usage");
  const isUsagePage = pathname.startsWith("/admin/usage");
  // Community challenges — Firestore-backed weekly/rolling challenges surfaced
  // in the Pickleball Drills Flutter app.
  const isPopupsApi  = pathname.startsWith("/api/admin/popups");
  const isPopupsPage = pathname.startsWith("/admin/popups");
  const isNotifApi  = pathname.startsWith("/api/admin/notifications");
  const isNotifPage = pathname.startsWith("/admin/notifications");
  const isTrialsPage = pathname.startsWith("/admin/trials");
  // Every page under /admin requires the admin login (the waitlist / affiliate /
  // paddle-preview pages used to be reachable without one).
  const isAnyAdminPage = pathname === "/admin" || pathname.startsWith("/admin/");
  // Same for the admin API: sessions, courses, uploads, user deletion and the waitlist
  // exports had no lock at all. (Login/logout are exempt further down.)
  const isAnyAdminApi = pathname.startsWith("/api/admin/");
  const isWelcomeApi  = pathname.startsWith("/api/admin/welcome");
  const isWelcomePage = pathname.startsWith("/admin/welcome");
  const isChallengesApi  = pathname.startsWith("/api/admin/challenges");
  const isChallengesPage = pathname.startsWith("/admin/challenges");
  // Scheduled posts viewer — the page reads from /api/admin/publish/scheduled*
  // (already gated as part of isPublishApi). Just the page itself needs gating.
  const isScheduledPage = pathname.startsWith("/admin/scheduled");
  // Stripe backfill + mirror diagnostics + one-shot maintenance endpoints.
  // Bucketing them under a single `/api/admin/*` catch-all so future admin
  // routes don't leak by default.
  const isAdminMaintenanceApi =
    pathname.startsWith("/api/admin/stripe-backfill") ||
    pathname.startsWith("/api/admin/mirror-diagnostic") ||
    pathname.startsWith("/api/admin/hide-test-accounts") ||
    pathname.startsWith("/api/admin/purge-austin-plus") ||
    pathname.startsWith("/api/admin/winback-diagnostic") ||
    pathname.startsWith("/api/admin/send-test-comeback-email") ||
    pathname.startsWith("/api/admin/sync-substack");
  const isApiGated = isShortsApi || isPublishApi || isNewsletterApi || isDrillsApi || isEmailApi || isChurnApi || isAcquisitionApi || isUsageApi || isPopupsApi || isNotifApi || isWelcomeApi || isAnyAdminApi || isChallengesApi || isAdminMaintenanceApi || isBundlesApi || isDubApi || isCalApi;
  const isGated =
    isShortsPage || isShortsApi || isPublishPage || isPublishApi || isPublishOAuth ||
    isNewsletterApi || isNewsletterPage || isDrillsApi || isDrillsPage ||
    isEmailApi || isEmailPage ||
    isChurnApi || isChurnPage ||
    isAcquisitionApi || isAcquisitionPage ||
    isUsageApi || isUsagePage ||
    isPopupsApi || isPopupsPage ||
    isNotifApi || isNotifPage ||
    isTrialsPage ||
    isWelcomeApi || isWelcomePage ||
    isAnyAdminPage || isAnyAdminApi ||
    isChallengesApi || isChallengesPage ||
    isScheduledPage ||
    isAdminMaintenanceApi ||
    isBundlesApi || isBundlesPage ||
    isDubApi || isDubPage ||
    isCalApi || isCalPage;

  if (isGated) {
    const isLoginPage = pathname === "/admin/shorts/login";
    const isAuthApi =
      pathname === "/api/admin/shorts/login" ||
      pathname === "/api/admin/shorts/logout";
    const hasCookie = request.cookies.get(SHORTS_COOKIE)?.value === "ok";

    if (!hasCookie && !isLoginPage && !isAuthApi) {
      if (isApiGated) {
        return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
      }
      const url = request.nextUrl.clone();
      url.pathname = "/admin/shorts/login";
      url.searchParams.set("next", pathname);
      return NextResponse.redirect(url);
    }
    if (hasCookie && isLoginPage) {
      const url = request.nextUrl.clone();
      url.pathname = "/admin";
      url.searchParams.delete("next");
      return NextResponse.redirect(url);
    }
  }

  // ── Member bundle page gating ─────────────────────────────────────────
  // Full HMAC verification happens inside the Server Component;
  // middleware just does a fast presence check and redirects to login.
  const isMemberBundle =
    pathname.startsWith("/members/") &&
    !pathname.startsWith("/members/login") &&
    !pathname.startsWith("/members/reset-password");
  if (isMemberBundle) {
    const hasSession = !!request.cookies.get("bundle_session")?.value;
    if (!hasSession) {
      const url = request.nextUrl.clone();
      url.pathname = "/members/login";
      url.searchParams.set("next", pathname);
      return NextResponse.redirect(url);
    }
  }

  // ── Supabase user-auth session refresh ────────────────────────────────
  // Refresh auth cookies on every request so /match/* and other user-
  // scoped routes see the live session. Must run on the response we
  // return so Set-Cookie headers from Supabase are preserved.
  const response = await updateSession(request);
  response.headers.set("x-pathname", pathname);
  return response;
}

export const config = {
  matcher: "/((?!_next/static|_next/image|favicon.ico).*)",
};
