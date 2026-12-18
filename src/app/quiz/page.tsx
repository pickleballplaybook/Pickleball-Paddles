import { Metadata } from "next";
import { siteConfig } from "@/config/site";
import QuizClient from "./_components/QuizClient";

export const metadata: Metadata = {
  title: "What Pickleball Paddle Should I Buy? Take the Quiz",
  description: "Answer 4 quick questions and get your top 5 paddle recommendations — matched by skill level, play style, budget, and handle preference. 140+ paddles tested.",
  alternates: { canonical: `${siteConfig.siteUrl}/quiz` },
  openGraph: {
    title: "Pickleball Paddle Quiz — Find Your Perfect Paddle",
    description: "4 questions. 5 personalized paddle picks. Filtered by your skill, priorities, and budget.",
    url: `${siteConfig.siteUrl}/quiz`,
    type: "website",
    siteName: siteConfig.name,
  },
  twitter: {
    card: "summary_large_image",
    title: "Pickleball Paddle Quiz — Find Your Perfect Paddle",
    description: "4 questions. 5 personalized paddle picks from 140+ reviewed paddles.",
  },
};

const pageSchema = {
  "@context": "https://schema.org",
  "@type": "WebPage",
  name: "Pickleball Paddle Quiz",
  description: "Answer 4 questions and get your top 5 paddle matches — filtered from 140+ lab-tested paddles by skill level, play style, budget, and handle preference.",
  url: `${siteConfig.siteUrl}/quiz`,
  publisher: {
    "@type": "Organization",
    "@id": `${siteConfig.siteUrl}#organization`,
    name: "Pickleball Playbook",
  },
};

export default function QuizPage() {
  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(pageSchema) }}
      />
      <QuizClient />
    </>
  );
}
