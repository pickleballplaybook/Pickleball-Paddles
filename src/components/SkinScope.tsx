"use client";

import { usePathname } from "next/navigation";
import { usesVoltSkin } from "@/lib/skin";

/** Turns the volt skin on for every route that wears it (see lib/skin.ts). */
export default function SkinScope({ children }: { children: React.ReactNode }) {
  const pathname = usePathname() ?? "/";
  return (
    <div data-skin={usesVoltSkin(pathname) ? "volt" : undefined} data-home={pathname === "/" ? "" : undefined}>
      {children}
    </div>
  );
}
