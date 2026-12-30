import { Metadata } from "next";
import { Suspense } from "react";
import Link from "next/link";
import { FileDown } from "lucide-react";
import { rackets } from "@/data/rackets";
import TyptiPage from "./TyptiPage";

export const metadata: Metadata = {
  title: "Best Rally Rackets — Tested & Ranked",
  description:
    "Every Rally racket independently tested and reviewed. Expert Rally racket picks for every play style — power, control, and all-court players covered. Save with code PLAYBOOK.",
  keywords: ["rally rackets", "best rally rackets", "rally racket review", "typti", "typti rackets"],
};

export default function TyptiRoute() {
  return (
    <div className="min-h-screen" style={{ background: "var(--bg-page)", paddingTop: "calc(var(--topbar-h, 72px) + 104px)" }}>
      <div className="container-xl">

        <div className="pt-6 pb-5 mb-5" style={{ borderBottom: "1px solid var(--border)" }}>
          <p className="text-xs font-bold uppercase tracking-widest mb-1.5 text-brand-500">
            {rackets.length} Rally Rackets Listed
          </p>
          <h1
            className="text-5xl md:text-6xl font-extrabold tracking-tight mb-2"
            style={{ color: "var(--text-primary)" }}
          >
            Rally Racket Database
          </h1>
          <p className="text-lg max-w-xl mb-4" style={{ color: "var(--text-muted)" }}>
            Filter by play style or string pattern. Save with code{" "}
            <span className="font-mono font-semibold text-brand-600">PLAYBOOK</span>
            {" "}at checkout.
          </p>
          <Link
            href="/typti/specs"
            className="inline-flex items-center gap-2 font-bold text-sm px-4 py-2 rounded-xl transition-all hover:opacity-80"
            style={{
              background: "rgba(var(--sk-a-rgb, 90,157,249), calc(0.12 * var(--sk-k, 1)))",
              color: "var(--sk-a, #5a9df9)",
              border: "1px solid rgba(var(--sk-a-rgb, 90,157,249), calc(0.28 * var(--sk-k, 1)))",
            }}
          >
            <FileDown className="w-4 h-4" />
            Download Spec Sheets
          </Link>
        </div>

        <div className="min-w-0">
          <Suspense fallback={
            <div className="h-12 mb-8 rounded-xl animate-pulse" style={{ background: "var(--bg-section)" }} />
          }>
            <TyptiPage rackets={rackets} />
          </Suspense>
        </div>

      </div>
    </div>
  );
}
