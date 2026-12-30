"use client";

import { useEffect, useRef, useState } from "react";
import { Check, Copy } from "lucide-react";

function useCopy(code: string) {
  const [copied, setCopied] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => () => { if (timer.current) clearTimeout(timer.current); }, []);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      if (timer.current) clearTimeout(timer.current);
      timer.current = setTimeout(() => setCopied(false), 2500);
    } catch {
      // Clipboard blocked: the code stays on screen to type by hand.
    }
  };
  return { copied, copy };
}

/** The hero's coupon: the whole ticket copies the code. */
export function CodeTicket({ code, note }: { code: string; note: string }) {
  const { copied, copy } = useCopy(code);
  return (
    <button type="button" onClick={copy} className="code-ticket" aria-label={`Copy discount code ${code}`}>
      <span className="code-ticket-main">
        <span className="code-ticket-note">{note}</span>
        <span className="volt-display code-ticket-code">{code}</span>
      </span>
      <span className="code-ticket-stub" aria-live="polite">
        {copied ? <Check className="w-5 h-5" strokeWidth={3} /> : <Copy className="w-5 h-5" strokeWidth={2.25} />}
        {copied ? "Copied" : "Copy code"}
      </span>
    </button>
  );
}

/** Small version for the nav bar. */
export function CodePill({ code }: { code: string }) {
  const { copied, copy } = useCopy(code);
  return (
    <button type="button" onClick={copy} className="code-pill" aria-label={`Copy discount code ${code}`}>
      <span className="code-pill-label">Code</span>
      <span aria-live="polite">{copied ? "Copied" : code}</span>
      {copied ? <Check className="w-3.5 h-3.5" strokeWidth={3} /> : <Copy className="w-3.5 h-3.5" strokeWidth={2.25} />}
    </button>
  );
}
