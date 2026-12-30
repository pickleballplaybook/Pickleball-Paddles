"use client";

import { useState, useEffect, useRef, useMemo } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { Menu, X, Search, BookOpen, FileText, Tag } from "lucide-react";
import { siteConfig } from "@/config/site";
import { paddles } from "@/data/paddles";
import { blogPosts } from "@/data/blogPosts";
import { guides, GUIDE_CATEGORIES } from "@/data/guides";
import { brands } from "@/data/brands";
import { rackets } from "@/data/rackets";
import PaddleQuiz from "@/components/PaddleQuiz";
import { CodePill } from "@/components/CopyCode";

// Primary nav — high-intent, conversion-driving destinations only. Compare
// and Guides moved to footer-only to slim the hamburger; both still reachable
// from every page via Footer.tsx's main column.
const navLinks = [
  { label: "Paddles",        href: "/paddles" },
  { label: "Best Paddles",   href: "/best-pickleball-paddles" },
  { label: "Compare",        href: "/compare" },
  { label: "Paddle Reviews", href: "/reviews" },
  { label: "Gear",           href: "/gear" },
  { label: "Rally Rackets",  href: "/typti" },
  { label: "Discount Codes", href: "/discount-codes" },
];

// ── Global Search ─────────────────────────────────────────────────────────────

// All-terms-match scoring. The query "selkirk omni" splits into
// ["selkirk", "omni"] and a paddle qualifies only if BOTH tokens hit
// somewhere in the haystack — which is "brand name shape thickness slug"
// concatenated. So the brand match on "selkirk" + name match on "omni"
// counts as a hit even though no single field contains the full phrase.
// This is the fix for the "I can only search one word at a time" bug.
// Strip diacritics so "ultre" matches "Ultré", "ultra" matches "Ultré", etc.
function norm(s: string): string {
  return s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
}

function matchesAllTerms(haystack: string, terms: string[]): boolean {
  const h = norm(haystack);
  for (const t of terms) {
    if (!h.includes(norm(t))) return false;
  }
  return true;
}

function termScore(primary: string, secondary: string, terms: string[]): number {
  const p = norm(primary), s = norm(secondary);
  let score = 0;
  for (const t of terms) {
    const nt = norm(t);
    if (p.includes(nt)) score += 2;
    else if (s.includes(nt)) score += 1;
  }
  return score;
}

interface SearchResults {
  paddleResults: typeof paddles;
  reviewResults: typeof blogPosts;
  guideResults: typeof guides;
  brandResults: typeof brands;
  racketResults: typeof rackets;
  totalCount: number;
}

function GlobalSearch({ onClose }: { onClose: () => void }) {
  const [query,   setQuery]   = useState("");
  const inputRef              = useRef<HTMLInputElement>(null);
  const router                = useRouter();

  useEffect(() => {
    inputRef.current?.focus();
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") onClose();
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  const results: SearchResults | null = useMemo(() => {
    const raw = query.trim().toLowerCase();
    if (!raw) return null;
    const terms = raw.split(/\s+/).filter(Boolean);
    if (terms.length === 0) return null;

    // ── Paddles ─────────────────────────────────────────────────────
    const paddleResults = paddles
      .map((p) => {
        const primary = `${p.brand} ${p.name}`.toLowerCase();
        const all = `${primary} ${p.shape} ${p.thickness} ${p.slug.replace(/-/g, " ")}`;
        return { p, hit: matchesAllTerms(all, terms), s: termScore(primary, all, terms) };
      })
      .filter((r) => r.hit)
      .sort((a, b) => b.s - a.s)
      .slice(0, 6)
      .map((r) => r.p);

    // ── Reviews (blog posts) ────────────────────────────────────────
    const reviewResults = blogPosts
      .map((b) => {
        const primary = `${b.brand} ${b.paddleName}`.toLowerCase();
        const all = `${primary} ${b.title.toLowerCase()} ${b.excerpt.toLowerCase()}`;
        return { b, hit: matchesAllTerms(all, terms), s: termScore(primary, all, terms) };
      })
      .filter((r) => r.hit)
      .sort((a, b) => b.s - a.s)
      .slice(0, 4)
      .map((r) => r.b);

    // ── Guides ──────────────────────────────────────────────────────
    const guideResults = guides
      .map((g) => {
        const primary = g.title.toLowerCase();
        const all = `${primary} ${g.excerpt.toLowerCase()} ${GUIDE_CATEGORIES[g.category].label.toLowerCase()} ${g.slug.replace(/-/g, " ")}`;
        return { g, hit: matchesAllTerms(all, terms), s: termScore(primary, all, terms) };
      })
      .filter((r) => r.hit)
      .sort((a, b) => b.s - a.s)
      .slice(0, 4)
      .map((r) => r.g);

    // ── Brands ──────────────────────────────────────────────────────
    const brandResults = brands
      .filter((b) => matchesAllTerms(`${b.name} ${b.slug.replace(/-/g, " ")}`.toLowerCase(), terms))
      .slice(0, 3);

    // ── Rackets (Typti) ─────────────────────────────────────────────
    const racketResults = rackets
      .map((r) => {
        const primary = `${r.brand} ${r.name} typti racket`.toLowerCase();
        const all = `${primary} ${r.slug.replace(/-/g, " ")} ${(r.subtitle ?? "").toLowerCase()}`;
        return { r, hit: matchesAllTerms(all, terms), s: termScore(primary, all, terms) };
      })
      .filter((r) => r.hit)
      .sort((a, b) => b.s - a.s)
      .slice(0, 6)
      .map((r) => r.r);

    const totalCount = paddleResults.length + reviewResults.length + guideResults.length + brandResults.length + racketResults.length;
    return { paddleResults, reviewResults, guideResults, brandResults, racketResults, totalCount };
  }, [query]);

  function go(href: string) {
    router.push(href);
    onClose();
  }

  return (
    <div
      className="fixed inset-0 z-[60] flex flex-col"
      style={{ background: "rgba(0,0,0,0.55)", backdropFilter: "blur(4px)" }}
      onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}
    >
      <div
        className="mx-auto w-full max-w-xl mt-20 rounded-2xl overflow-hidden shadow-2xl flex flex-col"
        style={{ background: "var(--bg-card)", border: "1px solid var(--border)", maxHeight: "calc(100vh - 120px)" }}
      >
        {/* Input row */}
        <div className="flex items-center gap-3 px-4 py-3.5 flex-shrink-0" style={{ borderBottom: "1px solid var(--border)" }}>
          <Search className="w-4 h-4 flex-shrink-0" style={{ color: "var(--text-muted)" }} />
          <input
            ref={inputRef}
            type="text"
            placeholder="Search paddles, reviews, guides, brands…"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            className="flex-1 bg-transparent text-sm font-medium focus:outline-none"
            style={{ color: "var(--text-primary)" }}
          />
          <button
            onClick={onClose}
            className="w-7 h-7 flex items-center justify-center rounded-lg transition-colors hover:text-red-400 flex-shrink-0"
            style={{ color: "var(--text-muted)" }}
            aria-label="Close search"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Results — scrolls if long. Empty / no-results states pinned. */}
        <div className="overflow-y-auto">
          {results === null ? (
            <div className="px-4 py-6 text-center">
              <p className="text-sm" style={{ color: "var(--text-muted)" }}>
                Try a brand and name — like &ldquo;selkirk omni&rdquo;, &ldquo;grüvn flux&rdquo;, or &ldquo;typti racket&rdquo;.
              </p>
            </div>
          ) : results.totalCount === 0 ? (
            <div className="px-4 py-6 text-center">
              <p className="text-sm" style={{ color: "var(--text-muted)" }}>No results for &ldquo;{query}&rdquo;</p>
            </div>
          ) : (
            <>
              {/* ── Paddles ─────────────────────────────────────────── */}
              {results.paddleResults.length > 0 && (
                <>
                  <SectionHeader label="Paddles" count={results.paddleResults.length} />
                  {results.paddleResults.map((p) => (
                    <button
                      key={`paddle-${p.id}`}
                      onClick={() => go(`/paddles/${p.slug}`)}
                      className="w-full flex items-center gap-3 px-4 py-3 text-left transition-colors hover:text-[var(--sk-a,#e11d48)]"
                      style={{ borderBottom: "1px solid var(--border)", color: "var(--text-primary)" }}
                    >
                      {p.image && (
                        <div className="w-9 h-9 flex-shrink-0 relative">
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img src={p.image} alt={p.name} className="w-full h-full object-contain" />
                        </div>
                      )}
                      <div className="flex-1 min-w-0">
                        <p className="text-[10px] font-bold uppercase tracking-widest" style={{ color: "var(--sk-a, #e11d48)" }}>{p.brand}</p>
                        <p className="text-sm font-bold truncate">{p.name}</p>
                      </div>
                      <p className="text-xs flex-shrink-0" style={{ color: "var(--text-muted)" }}>
                        {p.shape} · {p.thickness}
                      </p>
                    </button>
                  ))}
                </>
              )}

              {/* ── Reviews ────────────────────────────────────────── */}
              {results.reviewResults.length > 0 && (
                <>
                  <SectionHeader label="Reviews" count={results.reviewResults.length} />
                  {results.reviewResults.map((b) => (
                    <button
                      key={`review-${b.slug}`}
                      onClick={() => go(`/blog/${b.slug}`)}
                      className="w-full flex items-center gap-3 px-4 py-3 text-left transition-colors hover:text-[var(--sk-a,#e11d48)]"
                      style={{ borderBottom: "1px solid var(--border)", color: "var(--text-primary)" }}
                    >
                      <div
                        className="w-9 h-9 flex-shrink-0 rounded-lg flex items-center justify-center"
                        style={{ background: "rgba(var(--sk-a-rgb, 225,29,72), calc(0.08 * var(--sk-k, 1)))" }}
                      >
                        <FileText className="w-4 h-4" style={{ color: "var(--sk-a, #e11d48)" }} />
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="text-[10px] font-bold uppercase tracking-widest" style={{ color: "var(--sk-a, #5a9df9)" }}>
                          {b.brand} Review
                        </p>
                        <p className="text-sm font-bold truncate">{b.title.replace(/ Review:.*$/, "")}</p>
                      </div>
                    </button>
                  ))}
                </>
              )}

              {/* ── Guides ─────────────────────────────────────────── */}
              {results.guideResults.length > 0 && (
                <>
                  <SectionHeader label="Guides" count={results.guideResults.length} />
                  {results.guideResults.map((g) => (
                    <button
                      key={`guide-${g.slug}`}
                      onClick={() => go(`/guides/${g.slug}`)}
                      className="w-full flex items-center gap-3 px-4 py-3 text-left transition-colors hover:text-[var(--sk-a,#e11d48)]"
                      style={{ borderBottom: "1px solid var(--border)", color: "var(--text-primary)" }}
                    >
                      <div
                        className="w-9 h-9 flex-shrink-0 rounded-lg flex items-center justify-center"
                        style={{ background: "rgba(var(--sk-a-rgb, 225,29,72), calc(0.08 * var(--sk-k, 1)))" }}
                      >
                        <BookOpen className="w-4 h-4" style={{ color: "var(--sk-a, #e11d48)" }} />
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="text-[10px] font-bold uppercase tracking-widest" style={{ color: "var(--sk-a, #5a9df9)" }}>
                          {GUIDE_CATEGORIES[g.category].label}
                        </p>
                        <p className="text-sm font-bold truncate">{g.title}</p>
                      </div>
                    </button>
                  ))}
                </>
              )}

              {/* ── Brands ─────────────────────────────────────────── */}
              {results.brandResults.length > 0 && (
                <>
                  <SectionHeader label="Brands" count={results.brandResults.length} />
                  {results.brandResults.map((b) => (
                    <button
                      key={`brand-${b.slug}`}
                      onClick={() => go(`/brands/${b.slug}`)}
                      className="w-full flex items-center gap-3 px-4 py-3 text-left transition-colors hover:text-[var(--sk-a,#e11d48)]"
                      style={{ borderBottom: "1px solid var(--border)", color: "var(--text-primary)" }}
                    >
                      <div
                        className="w-9 h-9 flex-shrink-0 rounded-lg flex items-center justify-center"
                        style={{ background: "rgba(var(--sk-a-rgb, 225,29,72), calc(0.08 * var(--sk-k, 1)))" }}
                      >
                        <Tag className="w-4 h-4" style={{ color: "var(--sk-a, #e11d48)" }} />
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="text-[10px] font-bold uppercase tracking-widest" style={{ color: "var(--sk-a, #5a9df9)" }}>Brand</p>
                        <p className="text-sm font-bold truncate">{b.name}</p>
                      </div>
                    </button>
                  ))}
                </>
              )}

              {/* ── Rally Rackets ───────────────────────────────────── */}
              {results.racketResults.length > 0 && (
                <>
                  <SectionHeader label="Rally Rackets" count={results.racketResults.length} />
                  {results.racketResults.map((r) => (
                    <button
                      key={`racket-${r.id}`}
                      onClick={() => go(`/typti/${r.slug}`)}
                      className="w-full flex items-center gap-3 px-4 py-3 text-left transition-colors hover:text-[var(--sk-a,#e11d48)]"
                      style={{ borderBottom: "1px solid var(--border)", color: "var(--text-primary)" }}
                    >
                      {r.image && (
                        <div className="w-9 h-9 flex-shrink-0 relative">
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img src={r.image} alt={r.name} className="w-full h-full object-contain" />
                        </div>
                      )}
                      <div className="flex-1 min-w-0">
                        <p className="text-[10px] font-bold uppercase tracking-widest" style={{ color: "var(--sk-a, #e11d48)" }}>{r.brand}</p>
                        <p className="text-sm font-bold truncate">{r.name}</p>
                      </div>
                      <p className="text-xs flex-shrink-0" style={{ color: "var(--text-muted)" }}>Rally</p>
                    </button>
                  ))}
                </>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}

// Small visual divider that introduces each result group.
function SectionHeader({ label, count }: { label: string; count: number }) {
  return (
    <div
      className="flex items-center justify-between px-4 py-2 sticky top-0 z-[1]"
      style={{
        background: "var(--bg-card)",
        borderBottom: "1px solid var(--border)",
      }}
    >
      <p className="text-[10px] font-extrabold uppercase tracking-widest" style={{ color: "var(--text-muted)" }}>
        {label}
      </p>
      <p className="text-[10px] font-bold" style={{ color: "var(--text-muted)", opacity: 0.6 }}>{count}</p>
    </div>
  );
}

// ── Main Navigation ───────────────────────────────────────────────────────────

export default function Navigation() {
  const [isScrolled, setIsScrolled] = useState(false);
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [quizOpen,   setQuizOpen]   = useState(false);
  const pathname = usePathname() ?? "/";
  // Individual paddle pages highlight no tab, so their header matches the home page.
  const isCurrent = (href: string) =>
    pathname === href || (href !== "/paddles" && pathname.startsWith(`${href}/`));

  useEffect(() => {
    const onScroll = () => setIsScrolled(window.scrollY > 12);
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  return (
    <>
      <header
        className="relative transition-all duration-300"
        style={{
          background: isScrolled ? "var(--nav-bg-blur)" : "var(--nav-bg)",
          borderBottom: "1px solid var(--nav-border)",
          boxShadow: isScrolled ? "var(--nav-shadow)" : "none",
          backdropFilter: isScrolled ? "blur(12px)" : "none",
          WebkitBackdropFilter: isScrolled ? "blur(12px)" : "none",
        }}
      >
        <div className="container-xl">
            {/* ── Mobile header: hamburger | centered logo | search ──────── */}
          <div className="flex lg:hidden items-center h-16 relative">
            {/* Left: hamburger */}
            <button
              className="p-2 rounded-lg transition-colors flex-shrink-0"
              style={{ color: "var(--text-muted)" }}
              onClick={() => setIsMenuOpen(!isMenuOpen)}
              aria-label="Toggle menu"
            >
              {isMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>

            {/* Center: logo + brand name (truly centered via absolute) */}
            <Link
              href="/"
              className="absolute left-1/2 -translate-x-1/2 flex items-center gap-2 flex-shrink-0"
              onClick={() => setIsMenuOpen(false)}
            >
              <div className="flex-shrink-0 rounded-lg p-1" style={{ lineHeight: 0 }}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={siteConfig.logoPath}
                  alt={siteConfig.name}
                  width={siteConfig.logoWidth}
                  height={siteConfig.logoHeight}
                  className="site-logo"
                />
              </div>
              <div className="volt-display flex flex-col leading-none">
                <span className="font-extrabold text-[14px] tracking-tight leading-tight" style={{ color: "#ffffff" }}>
                  Pickleball
                </span>
                <span className="font-extrabold text-[14px] tracking-tight leading-tight" style={{ color: "#ffffff" }}>
                  Playbook
                </span>
              </div>
            </Link>

            {/* Right: search */}
            <button
              onClick={() => setSearchOpen(true)}
              className="ml-auto p-2 rounded-lg transition-colors flex-shrink-0"
              style={{ color: "var(--text-muted)" }}
              aria-label="Search"
            >
              <Search className="w-5 h-5" />
            </button>
          </div>

          {/* ── Desktop header (lg+) ─────────────────────────────────────── */}
          <div className="hidden lg:flex items-center justify-between h-16 gap-6">

            {/* Logo */}
            <Link
              href="/"
              className="flex items-center gap-2.5 group flex-shrink-0"
              onClick={() => setIsMenuOpen(false)}
            >
              <div className="flex-shrink-0 transition-transform duration-200 group-hover:scale-105 rounded-lg p-1" style={{ lineHeight: 0 }}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={siteConfig.logoPath}
                  alt={siteConfig.name}
                  width={siteConfig.logoWidth}
                  height={siteConfig.logoHeight}
                  className="site-logo"
                />
              </div>
              <div className="volt-display flex flex-col leading-none">
                <span className="font-extrabold text-[14px] tracking-tight leading-tight" style={{ color: "#ffffff" }}>
                  Pickleball
                </span>
                <span className="font-extrabold text-[14px] tracking-tight leading-tight" style={{ color: "#ffffff" }}>
                  Playbook
                </span>
              </div>
            </Link>

            {/* Inline nav links */}
            <nav className="flex items-center gap-0.5 flex-1">
              {navLinks.map((link) => (
                <Link
                  key={link.href}
                  href={link.href}
                  className="nav-link text-sm font-medium px-3 py-2 rounded-lg transition-colors hover:text-[var(--sk-a,#e11d48)]"
                  aria-current={isCurrent(link.href) ? "page" : undefined}
                  style={{ color: "var(--nav-text)" }}
                >
                  {link.label}
                </Link>
              ))}
            </nav>

            {/* Right actions: search + code */}
            <div className="flex items-center gap-2 flex-shrink-0">
              <button
                onClick={() => setSearchOpen(true)}
                aria-label="Search paddles"
                className="w-9 h-9 flex items-center justify-center rounded-lg transition-all hover:text-[var(--sk-a,#e11d48)]"
                style={{ color: "var(--text-muted)" }}
              >
                <Search className="w-4 h-4" strokeWidth={2} />
              </button>
              <div className="hidden xl:block"><CodePill code={siteConfig.discountCode} /></div>
            </div>
          </div>
        </div>

        {/* ── Menu drawer — mobile + desktop ──────────────────────────────── */}
        <div
          className={`lg:hidden transition-all duration-300 overflow-hidden ${
            isMenuOpen ? "max-h-[600px] opacity-100" : "max-h-0 opacity-0"
          }`}
          style={{ borderTop: "1px solid var(--nav-border)", background: "var(--nav-bg)" }}
        >
          {/* Mobile: vertical stack */}
          <div className="container-xl py-4 flex flex-col gap-1">
            {navLinks.map((link) => (
              <Link
                key={link.href}
                href={link.href}
                className="nav-link text-sm font-medium px-4 py-3 rounded-xl transition-all hover:text-brand-500"
                aria-current={isCurrent(link.href) ? "page" : undefined}
                style={{ color: "var(--nav-text)" }}
                onClick={() => setIsMenuOpen(false)}
              >
                {link.label}
              </Link>
            ))}
          </div>

        </div>
      </header>

      {searchOpen && <GlobalSearch onClose={() => setSearchOpen(false)} />}
      {quizOpen   && <PaddleQuiz   onClose={() => setQuizOpen(false)}   />}
    </>
  );
}
