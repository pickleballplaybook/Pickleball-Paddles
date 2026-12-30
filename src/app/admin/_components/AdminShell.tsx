"use client";

import { Suspense, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { ExternalLink, LogOut, Menu, Search, X } from "lucide-react";
import { HUBS, OVERVIEW, findActive } from "./nav-config";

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
  const active = findActive(pathname, view);
  // Searching jumps straight to any tab; otherwise the sidebar shows the sections.
  const results = useMemo(
    () =>
      query
        ? HUBS.flatMap((h) => h.tabs.map((t) => ({ ...t, hub: h.label }))).filter((t) =>
            `${t.label} ${t.hub}`.toLowerCase().includes(query)
          )
        : [],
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
              if (e.key === "Enter" && results[0]) {
                router.push(results[0].href);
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
        {query ? (
          <>
            {results.map((t) => (
              <Link
                key={t.href}
                href={t.href}
                onClick={() => {
                  setQ("");
                  onNavigate?.();
                }}
                className="mb-0.5 block rounded-xl px-3 py-2 text-[13.5px] text-white/75 hover:bg-white/[0.06] hover:text-white"
              >
                {t.label} <span className="text-white/35">· {t.hub}</span>
              </Link>
            ))}
            {results.length === 0 && <p className="px-3 py-6 text-sm text-white/40">Nothing matches “{q}”.</p>}
          </>
        ) : (
          [{ key: "overview", label: OVERVIEW.label, icon: OVERVIEW.icon, href: OVERVIEW.href }, ...HUBS].map((h) => {
            const on = h.key === "overview" ? pathname === "/admin" : active?.hub.key === h.key;
            const Icon = h.icon;
            return (
              <Link
                key={h.key}
                href={h.href}
                onClick={onNavigate}
                className={`mb-1 flex items-center gap-3 rounded-xl px-3 py-2.5 text-[14px] font-semibold transition ${
                  on ? "bg-[#defa32] text-black" : "text-white/70 hover:bg-white/[0.06] hover:text-white"
                }`}
              >
                <Icon className={`h-[18px] w-[18px] shrink-0 ${on ? "text-black" : "text-white/45"}`} />
                <span className="truncate">{h.label}</span>
              </Link>
            );
          })
        )}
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

function TabBar() {
  const pathname = usePathname();
  const params = useSearchParams();
  const active = findActive(pathname, params.get("view"));
  if (!active) return null;
  return (
    <div className="sticky top-[57px] z-30 border-b border-white/[0.07] bg-black/90 backdrop-blur lg:top-0">
      <div className="flex items-center gap-1 overflow-x-auto px-4 py-2.5 lg:px-10 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        <span className="mr-3 hidden shrink-0 text-[11px] font-semibold uppercase tracking-[0.18em] text-white/35 md:block">
          {active.hub.label}
        </span>
        {active.hub.tabs.map((t) => {
          const on = t === active.tab;
          return (
            <Link
              key={t.href}
              href={t.href}
              className={`shrink-0 rounded-full px-4 py-1.5 text-[13.5px] font-semibold transition ${
                on ? "bg-[#defa32] text-black" : "text-white/60 hover:bg-white/[0.07] hover:text-white"
              }`}
            >
              {t.label}
            </Link>
          );
        })}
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

      <main className="lg:pl-[256px]">
        <Suspense fallback={null}>
          <TabBar />
        </Suspense>
        {children}
      </main>
    </div>
  );
}
