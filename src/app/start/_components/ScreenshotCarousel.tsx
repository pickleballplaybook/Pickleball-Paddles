"use client";

import { useRef } from "react";
import Image from "next/image";

export type Shot = { src: string; alt: string };

// Horizontal, swipeable card carousel with prev / next arrows ("How it works").
export default function ScreenshotCarousel({ shots }: { shots: Shot[] }) {
  const ref = useRef<HTMLDivElement>(null);

  const scrollByCard = (dir: 1 | -1) => {
    const el = ref.current;
    if (!el) return;
    const card = el.querySelector<HTMLElement>("[data-card]");
    const step = (card?.offsetWidth ?? 280) + 16;
    el.scrollBy({ left: dir * step, behavior: "smooth" });
  };

  return (
    <div>
      <div
        ref={ref}
        className="flex gap-4 overflow-x-auto snap-x snap-mandatory px-5 lg:px-0 pb-2 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
      >
        {shots.map((s, i) => (
          <div
            key={s.src}
            data-card
            className="snap-center shrink-0 w-[78%] max-w-[320px] rounded-[28px] overflow-hidden bg-white"
          >
            <Image
              src={s.src}
              alt={s.alt}
              width={780}
              height={1690}
              sizes="320px"
              priority={i < 2}
              className="w-full h-auto block"
            />
          </div>
        ))}
      </div>
      <div className="flex justify-end gap-3 px-5 lg:px-0 mt-5">
        {([-1, 1] as const).map((d) => (
          <button
            key={d}
            type="button"
            aria-label={d === -1 ? "Previous screenshot" : "Next screenshot"}
            onClick={() => scrollByCard(d)}
            className="w-14 h-14 rounded-full flex items-center justify-center bg-[#222] hover:bg-[#2c2c2c] transition-colors"
          >
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
              {d === -1 ? <path d="M15 5l-7 7 7 7" /> : <path d="M9 5l7 7-7 7" />}
            </svg>
          </button>
        ))}
      </div>
    </div>
  );
}
