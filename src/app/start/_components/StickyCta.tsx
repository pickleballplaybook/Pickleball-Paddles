"use client";

import { useEffect, useState } from "react";

// Floating "Get started" bar. Hidden while the hero CTA is on screen, then
// pinned to the bottom for the rest of the page (like the Ladder page).
export default function StickyCta({
  href,
  watchId,
  label,
  note,
  className,
}: {
  href: string;
  watchId: string;
  label: string;
  note: string;
  className?: string;
}) {
  const [show, setShow] = useState(false);

  // watchId can list several hero elements (comma separated): the mobile button and the
  // desktop QR block. Only one of them is displayed at a time (the other is display:none and
  // never intersects), so the bar shows once none of them is on screen.
  useEffect(() => {
    const els = watchId
      .split(",")
      .map((id) => document.getElementById(id.trim()))
      .filter((el): el is HTMLElement => !!el);
    if (!els.length) {
      setShow(true);
      return;
    }
    const visible = new Set<Element>();
    const io = new IntersectionObserver(
      (entries) => {
        for (const e of entries) {
          if (e.isIntersecting) visible.add(e.target);
          else visible.delete(e.target);
        }
        setShow(visible.size === 0);
      },
      { threshold: 0 },
    );
    els.forEach((el) => io.observe(el));
    return () => io.disconnect();
  }, [watchId]);

  return (
    <div
      className={`fixed inset-x-0 bottom-0 z-[320] transition-all duration-300 ${
        show ? "translate-y-0 opacity-100" : "translate-y-full opacity-0 pointer-events-none"
      }`}
      style={{ paddingBottom: "max(14px, env(safe-area-inset-bottom))" }}
    >
      <div
        className="absolute inset-0 pointer-events-none"
        style={{ background: "linear-gradient(to top, rgba(15,15,15,0.96) 55%, rgba(15,15,15,0))" }}
      />
      <div className="relative mx-auto max-w-[520px] px-5 pt-8">
        <a
          href={href}
          className={`block w-full text-center rounded-full py-[18px] text-[19px] font-extrabold uppercase tracking-tight text-black ${className ?? ""}`}
          style={{ background: "#E6FF03" }}
        >
          {label}
        </a>
        <p className="text-center text-[15px] mt-3" style={{ color: "#A8F0A0" }}>
          {note}
        </p>
      </div>
    </div>
  );
}
