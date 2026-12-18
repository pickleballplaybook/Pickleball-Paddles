import type { Metadata } from "next";
import { paddles } from "@/data/paddles";
import { siteConfig } from "@/config/site";
import ComparePage from "./ComparePage";

export const metadata: Metadata = {
  title: "Compare Paddles",
  description: "Side-by-side comparison of pickleball paddles. Compare specs, ratings, price, and more.",
  alternates: { canonical: `${siteConfig.siteUrl}/compare` },
};

interface Props {
  searchParams: { a?: string; b?: string; c?: string };
}

export default function ComparePageWrapper({ searchParams }: Props) {
  const initialSlugs = [searchParams.a, searchParams.b, searchParams.c].filter(Boolean) as string[];
  return <ComparePage paddles={paddles} initialSlugs={initialSlugs} />;
}
