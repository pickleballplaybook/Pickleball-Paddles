"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowRight, Play } from "lucide-react";
import AffiliateBuyButton from "@/components/AffiliateBuyButton";
import type { HeroOffer, HeroReview } from "@/lib/homeHero";

/** The header's video panel: the pinned video, its paddles to buy, and the newest reviews. */
export default function HeroVideos({ reviews }: { reviews: HeroReview[] }) {
  const [active, setActive] = useState(0);
  const [playing, setPlaying] = useState(false);
  const review = reviews[active];
  if (!review) return null;

  const pick = (i: number) => {
    setActive(i);
    setPlaying(true);
  };

  return (
    <div className="home-hero-stage">
      <div className="home-hero-video">
        {playing ? (
          <iframe
            key={review.videoId}
            src={`https://www.youtube.com/embed/${review.videoId}?autoplay=1&rel=0&playsinline=1`}
            title={`${fullName(review.brand, review.title)} video review`}
            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
            allowFullScreen
          />
        ) : (
          <button type="button" onClick={() => setPlaying(true)} aria-label={`Play the ${fullName(review.brand, review.title)} review`}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={`https://img.youtube.com/vi/${review.videoId}/maxresdefault.jpg`} alt="" fetchPriority="high" />
            <span className="home-hero-play"><Play className="w-6 h-6" strokeWidth={0} fill="currentColor" /></span>
          </button>
        )}
      </div>

      <div className="home-hero-offers">
        {review.offers.map((o) => <Offer key={o.slug} offer={o} />)}
      </div>

      {reviews.length > 1 && (
        <div className="home-hero-picks" role="group" aria-label="More video reviews">
          {reviews.map((r, i) => (
            <button key={r.videoId} type="button" onClick={() => pick(i)} aria-pressed={i === active}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={`https://img.youtube.com/vi/${r.videoId}/mqdefault.jpg`} alt="" loading="lazy" />
              <span>{fullName(r.brand, r.title)}</span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

/** "Fang" + "Fang 1" reads as "Fang 1", not "Fang Fang 1". */
const fullName = (brand: string, name: string) => (name.startsWith(brand) ? name : `${brand} ${name}`);

function Offer({ offer: o }: { offer: HeroOffer }) {
  return (
    <div className="home-hero-offer">
      <Link href={`/paddles/${o.slug}`} className="home-hero-offer-info">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={o.image} alt="" />
        <span>
          <strong>{fullName(o.brand, o.name)}</strong>
          <span className="home-hero-price">
            {o.price && <b>{o.price}</b>}
            {o.listPrice && <s>{o.listPrice}</s>}
            {o.savings && <em>{o.savings} off</em>}
          </span>
        </span>
      </Link>
      <AffiliateBuyButton
        href={o.buyUrl}
        code={o.code ?? undefined}
        className="home-hero-buy"
        ariaLabel={`${o.buyLabel}: ${o.brand} ${o.name}${o.code ? `, copies code ${o.code}` : ""}`}
      >
        {o.code ? "Copy code & buy" : "Buy now"} <ArrowRight className="w-4 h-4" />
      </AffiliateBuyButton>
    </div>
  );
}
