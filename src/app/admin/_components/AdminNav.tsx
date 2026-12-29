"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const TABS = [
  { href: "/admin/carousels", label: "Carousels", match: "/admin/carousels" },
  { href: "/admin/shorts", label: "Shorts Generator", match: "/admin/shorts" },
  { href: "/admin/cal", label: "Cal Series", match: "/admin/cal" },
  { href: "/admin/publish", label: "Publish", match: "/admin/publish" },
  { href: "/admin/scheduled", label: "Scheduled", match: "/admin/scheduled" },
  { href: "/admin/auto-reply", label: "Auto Reply", match: "/admin/auto-reply" },
  { href: "/admin/weekly-thumbnail", label: "Weekly Thumbnail", match: "/admin/weekly-thumbnail" },
  { href: "/admin/drills", label: "Drills", match: "/admin/drills" },
  { href: "/admin/lessons", label: "Lessons", match: "/admin/lessons" },
  { href: "/admin/email?view=funnel", label: "Acquisition", match: "/admin/email" },
  { href: "/admin/usage", label: "Usage", match: "/admin/usage" },
  { href: "/admin/trials", label: "Trials", match: "/admin/trials" },
  { href: "/admin/welcome", label: "Welcome", match: "/admin/welcome" },
  { href: "/admin/popups", label: "Pop-ups", match: "/admin/popups" },
  { href: "/admin/notifications", label: "Notifications", match: "/admin/notifications" },
  { href: "/admin/challenges", label: "Challenges", match: "/admin/challenges" },
  { href: "/admin/bundles", label: "Bundles", match: "/admin/bundles" },
  { href: "/admin/dub", label: "Dub", match: "/admin/dub" },
];

export function AdminNav() {
  const pathname = usePathname();
  return (
    <div className="inline-flex bg-gray-900 border border-gray-800 rounded-xl p-1 mb-6">
      {TABS.map((t) => {
        const active = pathname.startsWith(t.match);
        return (
          <Link
            key={t.href}
            href={t.href}
            className={`px-5 py-2 rounded-lg text-sm font-medium transition ${
              active
                ? "bg-accent-500 text-black"
                : "text-gray-400 hover:text-white"
            }`}
          >
            {t.label}
          </Link>
        );
      })}
    </div>
  );
}
