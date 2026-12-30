"use client";

import { Suspense, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { ExternalLink, LogOut, Menu, Search, X } from "lucide-react";
import { NAV_GROUPS, type NavItem } from "./nav-config";

function isActive(item: NavItem, pathname: string, view: string | null): boolean {
  if (item.match === "/admin") return pathname === "/admin";
  if (!pathname.startsWith(item.match)) return false;
  if (item.view) return (view ?? "funnel") === item.view;
  // /admin/email has two sidebar entries that differ only by ?view=.
  if (item.match === "/admin/email") return false;
  return true;
}

function SidebarBody({ onNavigate }: { onNavigate?: () => void }) {
  const pathname = usePathname();
  const router = useRouter();
  const params = useSearchParams();
  const view = params.get("view");
  const [q, setQ] = useState("");
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        inputRef.current?.focus();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const query = q.trim().toLowerCase();
  const groups = useMemo(
    () =>
      NAV_GROUPS.map((g) => ({
        ...g,
        items: g.items.filter((i) => !query || i.label.toLowerCase().includes(query)),
      })).filter((g) => g.items.length > 0),
    [query]
  );

  async function signOut() {
    await fetch("/api/admin/shorts/logout", { method: "POST" }).catch(() => {});
    router.replace("/admin/shorts/login");
  }

  return (
    <div className="flex h-full flex-col">
      <div className="px-5 pt-6 pb-4">
        <Link href="/admin" onClick={onNavigate} className="block">
          <span className="block text-[22px] font-black tracking-tight text-white leading-none">PLAYBOOK</span>
          <span className="mt-1 block text-[10px] font-semibold uppercase tracking-[0.22em] text-[#defa32]">Command center</span>
        </Link>
      </div>

      <div className="px-4 pb-3">
        <div className="flex items-center gap-2 rounded-xl border border-white/10 bg-white/[0.04] px-3 py-2 focus-within:border-[#defa32]/60">
          <Search className="h-4 w-4 text-white/40" />
          <input
            ref={inputRef}
            value={q}
            onChange={(e) => setQ(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && groups[0]?.items[0]) {
                router.push(groups[0].items[0].href);
                setQ("");
                onNavigate?.();
              }
              if (e.key === "Escape") {
                setQ("");
                inputRef.current?.blur();
              }
            }}
            placeholder="Jump to…"
            className="w-full bg-transparent text-sm text-white placeholder-white/35 outline-none"
          />
          <kbd className="hidden rounded border border-white/10 px-1.5 text-[10px] text-white/40 lg:block">⌘K</kbd>
        </div>
      </div>

      <nav className="flex-1 overflow-y-auto px-3 pb-4">
        {groups.map((g) => (
          <div key={g.title || "top"} className="mb-4">
            {g.title && (
              <p className="px-3 pb-1.5 pt-2 text-[10px] font-semibold uppercase tracking-[0.18em] text-white/35">{g.title}</p>
            )}
            {g.items.map((item) => {
              const active = isActive(item, pathname, view);
              const Icon = item.icon;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={() => {
                    setQ("");
                    onNavigate?.();
                  }}
                  className={`group mb-0.5 flex items-center gap-3 rounded-xl px-3 py-2 text-[13.5px] font-medium transition ${
                    active ? "bg-[#defa32] text-black" : "text-white/70 hover:bg-white/[0.06] hover:text-white"
                  }`}
                >
                  <Icon className={`h-[17px] w-[17px] shrink-0 ${active ? "text-black" : "text-white/45 group-hover:text-white/80"}`} />
                  <span className="truncate">{item.label}</span>
                </Link>
              );
            })}
          </div>
        ))}
        {groups.length === 0 && <p className="px-3 py-6 text-sm text-white/40">Nothing matches “{q}”.</p>}
      </nav>

      <div className="border-t border-white/10 p-3">
        <a
          href="https://pickleball-playbook.web.app"
          target="_blank"
          rel="noreferrer"
          className="mb-0.5 flex items-center gap-3 rounded-xl px-3 py-2 text-[13px] text-white/60 hover:bg-white/[0.06] hover:text-white"
        >
          <ExternalLink className="h-4 w-4" /> Open the app
        </a>
        <button
          onClick={signOut}
          className="flex w-full items-center gap-3 rounded-xl px-3 py-2 text-[13px] text-white/60 hover:bg-white/[0.06] hover:text-white"
        >
          <LogOut className="h-4 w-4" /> Sign out
        </button>
      </div>
    </div>
  );
}

export function AdminShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);

  useEffect(() => setOpen(false), [pathname]);

  // The login screen stands alone.
  if (pathname === "/admin/shorts/login") return <>{children}</>;

  return (
    <div className="admin-shell min-h-screen bg-black text-white">
      {/* Desktop sidebar */}
      <aside className="fixed inset-y-0 left-0 z-40 hidden w-[256px] border-r border-white/[0.07] bg-[#070707] lg:block">
        <Suspense fallback={null}>
          <SidebarBody />
        </Suspense>
      </aside>

      {/* Mobile bar */}
      <div className="sticky top-0 z-40 flex items-center justify-between border-b border-white/[0.07] bg-black/90 px-4 py-3 backdrop-blur lg:hidden">
        <Link href="/admin" className="text-lg font-black tracking-tight">
          PLAYBOOK <span className="text-[10px] font-semibold uppercase tracking-[0.2em] text-[#defa32]">Admin</span>
        </Link>
        <button onClick={() => setOpen(true)} aria-label="Open menu" className="rounded-lg border border-white/10 p-2">
          <Menu className="h-5 w-5" />
        </button>
      </div>
      {open && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <div className="absolute inset-0 bg-black/70" onClick={() => setOpen(false)} />
          <div className="absolute inset-y-0 left-0 w-[290px] bg-[#070707] shadow-2xl">
            <button onClick={() => setOpen(false)} aria-label="Close menu" className="absolute right-3 top-4 rounded-lg p-2 text-white/60">
              <X className="h-5 w-5" />
            </button>
            <Suspense fallback={null}>
              <SidebarBody onNavigate={() => setOpen(false)} />
            </Suspense>
          </div>
        </div>
      )}

      <main className="lg:pl-[256px]">{children}</main>
    </div>
  );
}
