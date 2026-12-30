import {
  LayoutDashboard, Users, Sparkles, Activity, TrendingDown, BarChart3, Bell, MessageSquare,
  Trophy, Dumbbell, GraduationCap, Package, Image as ImageIcon, Layers, Video, CalendarClock,
  Send, Link2, Megaphone, Gift, ListChecks, Mail, Handshake,
  type LucideIcon,
} from "lucide-react";

export type NavItem = {
  label: string;
  href: string;
  icon: LucideIcon;
  /** Path prefix that marks this item active. */
  match: string;
  /** For pages that share a path and differ by ?view= */
  view?: string;
};

export type NavGroup = { title: string; items: NavItem[] };

export const NAV_GROUPS: NavGroup[] = [
  {
    title: "",
    items: [{ label: "Overview", href: "/admin", icon: LayoutDashboard, match: "/admin" }],
  },
  {
    title: "Members & growth",
    items: [
      { label: "Free trials", href: "/admin/trials", icon: Users, match: "/admin/trials" },
      { label: "Welcome sessions", href: "/admin/welcome", icon: Sparkles, match: "/admin/welcome" },
      { label: "Cancellations", href: "/admin/email?view=churn&window=365", icon: TrendingDown, match: "/admin/email", view: "churn" },
      { label: "Signups & funnel", href: "/admin/email?view=funnel", icon: BarChart3, match: "/admin/email", view: "funnel" },
      { label: "Acquisition sources", href: "/admin/acquisition", icon: Megaphone, match: "/admin/acquisition" },
      { label: "App usage", href: "/admin/usage", icon: Activity, match: "/admin/usage" },
    ],
  },
  {
    title: "Talk to members",
    items: [
      { label: "Push notifications", href: "/admin/notifications", icon: Bell, match: "/admin/notifications" },
      { label: "In-app pop-ups", href: "/admin/popups", icon: MessageSquare, match: "/admin/popups" },
      { label: "Challenges", href: "/admin/challenges", icon: Trophy, match: "/admin/challenges" },
      { label: "Auto reply", href: "/admin/auto-reply", icon: Mail, match: "/admin/auto-reply" },
    ],
  },
  {
    title: "App content",
    items: [
      { label: "Drills", href: "/admin/drills", icon: Dumbbell, match: "/admin/drills" },
      { label: "Lessons", href: "/admin/lessons", icon: GraduationCap, match: "/admin/lessons" },
      { label: "Bundles", href: "/admin/bundles", icon: Package, match: "/admin/bundles" },
    ],
  },
  {
    title: "Social & video",
    items: [
      { label: "Carousels", href: "/admin/carousels", icon: Layers, match: "/admin/carousels" },
      { label: "Shorts generator", href: "/admin/shorts", icon: Video, match: "/admin/shorts" },
      { label: "Cal series", href: "/admin/cal", icon: ListChecks, match: "/admin/cal" },
      { label: "Weekly thumbnail", href: "/admin/weekly-thumbnail", icon: ImageIcon, match: "/admin/weekly-thumbnail" },
      { label: "Publish", href: "/admin/publish", icon: Send, match: "/admin/publish" },
      { label: "Scheduled posts", href: "/admin/scheduled", icon: CalendarClock, match: "/admin/scheduled" },
    ],
  },
  {
    title: "Partners & lists",
    items: [
      { label: "Short links", href: "/admin/dub", icon: Link2, match: "/admin/dub" },
      { label: "Affiliates", href: "/admin/affiliates", icon: Handshake, match: "/admin/affiliates" },
      { label: "Coach waitlist", href: "/admin/coach-waitlist", icon: Gift, match: "/admin/coach-waitlist" },
      { label: "Student waitlist", href: "/admin/student-waitlist", icon: Users, match: "/admin/student-waitlist" },
      { label: "Newsletter emails", href: "/admin/newsletter-emails", icon: Mail, match: "/admin/newsletter-emails" },
    ],
  },
];
