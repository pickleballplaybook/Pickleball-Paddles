import {
  LayoutDashboard, Users, MessageSquare, Dumbbell, Layers, Handshake,
  type LucideIcon,
} from "lucide-react";

export type Tab = {
  label: string;
  href: string;
  /** Path prefix that marks this tab active (the longest matching prefix wins). */
  match: string;
  /** For pages that share a path and differ by ?view= */
  view?: string;
};

export type Hub = {
  key: string;
  label: string;
  icon: LucideIcon;
  /** Where the sidebar link goes (the first tab). */
  href: string;
  tabs: Tab[];
};

export const OVERVIEW = { label: "Overview", href: "/admin", icon: LayoutDashboard };

export const HUBS: Hub[] = [
  {
    key: "members",
    label: "Members",
    icon: Users,
    href: "/admin/email",
    tabs: [
      { label: "Signups", href: "/admin/email", match: "/admin/email", view: "funnel" },
      { label: "Free trials", href: "/admin/trials", match: "/admin/trials" },
      { label: "Welcome session", href: "/admin/welcome", match: "/admin/welcome" },
      { label: "Churn", href: "/admin/email?view=churn&window=365", match: "/admin/email", view: "churn" },
      { label: "Acquisition", href: "/admin/email?view=acquisition", match: "/admin/email", view: "acquisition" },
      { label: "Sources", href: "/admin/acquisition", match: "/admin/acquisition" },
      { label: "App usage", href: "/admin/usage", match: "/admin/usage" },
    ],
  },
  {
    key: "messaging",
    label: "Messaging",
    icon: MessageSquare,
    href: "/admin/notifications",
    tabs: [
      { label: "Push notifications", href: "/admin/notifications", match: "/admin/notifications" },
      { label: "Pop-ups", href: "/admin/popups", match: "/admin/popups" },
      { label: "Challenges", href: "/admin/challenges", match: "/admin/challenges" },
      { label: "Auto reply", href: "/admin/auto-reply", match: "/admin/auto-reply" },
    ],
  },
  {
    key: "content",
    label: "App content",
    icon: Dumbbell,
    href: "/admin/drills",
    tabs: [
      { label: "Drills", href: "/admin/drills", match: "/admin/drills" },
      { label: "Daily sessions", href: "/admin/drills/sessions", match: "/admin/drills/sessions" },
      { label: "Lessons", href: "/admin/lessons", match: "/admin/lessons" },
      { label: "Bundles", href: "/admin/bundles", match: "/admin/bundles" },
    ],
  },
  {
    key: "social",
    label: "Social & video",
    icon: Layers,
    href: "/admin/carousels",
    tabs: [
      { label: "Carousels", href: "/admin/carousels", match: "/admin/carousels" },
      { label: "Paddle carousels", href: "/admin/paddle-preview", match: "/admin/paddle-preview" },
      { label: "Shorts", href: "/admin/shorts", match: "/admin/shorts" },
      { label: "Cal series", href: "/admin/cal", match: "/admin/cal" },
      { label: "Weekly thumbnail", href: "/admin/weekly-thumbnail", match: "/admin/weekly-thumbnail" },
      { label: "Video dubbing", href: "/admin/dub", match: "/admin/dub" },
      { label: "Publish", href: "/admin/publish", match: "/admin/publish" },
      { label: "Scheduled", href: "/admin/scheduled", match: "/admin/scheduled" },
    ],
  },
  {
    key: "partners",
    label: "Partners & lists",
    icon: Handshake,
    href: "/admin/affiliates",
    tabs: [
      { label: "Affiliates", href: "/admin/affiliates", match: "/admin/affiliates" },
      { label: "Coach waitlist", href: "/admin/coach-waitlist", match: "/admin/coach-waitlist" },
      { label: "Student waitlist", href: "/admin/student-waitlist", match: "/admin/student-waitlist" },
      { label: "Newsletter emails", href: "/admin/newsletter-emails", match: "/admin/newsletter-emails" },
    ],
  },
];

/** The tab (and its hub) that best matches the current URL, or null. */
export function findActive(pathname: string, view: string | null): { hub: Hub; tab: Tab } | null {
  let best: { hub: Hub; tab: Tab } | null = null;
  for (const hub of HUBS) {
    for (const tab of hub.tabs) {
      const underPath = pathname === tab.match || pathname.startsWith(tab.match + "/");
      if (!underPath) continue;
      if (tab.view && (view ?? "funnel") !== tab.view) continue;
      if (!best || tab.match.length > best.tab.match.length) best = { hub, tab };
    }
  }
  return best;
}
