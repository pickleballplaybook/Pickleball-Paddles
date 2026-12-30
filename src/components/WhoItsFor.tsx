import type { Paddle } from "@/types";
import { CheckCircle2, XCircle } from "lucide-react";

function generateBuyReasons(p: Paddle): string[] {
  const bullets: string[] = [];
  const sw = p.swingWeight;
  const tw = p.twistWeight;
  const price = p.price ? parseFloat(p.price.replace(/[^0-9.]/g, "")) : 0;

  // On-court play style feel
  if (p.playStyle === "power")
    bullets.push("You want to end rallies with pace. Drives and serves jump off this paddle");
  if (p.playStyle === "control")
    bullets.push("Touch players will love the soft feel at the kitchen. Dinks and resets feel dialed");
  if (p.playStyle === "all-court")
    bullets.push("Versatile enough to handle dinks, drives, and resets without compromising any one shot");
  if (p.playStyle === "spin")
    bullets.push("Heavy topspin and sharp angles are where this paddle earns its money");

  // Shape - on-court benefit, not spec recitation
  if (p.shape === "Elongated")
    bullets.push("Extra reach at the baseline makes passing shots and two-handed backhands easier");
  if (p.shape === "Widebody")
    bullets.push("Huge sweet spot means mishits still land. Great for players still building consistency");
  if (p.shape === "Hybrid")
    bullets.push("Blends reach and sweet spot. You get a bit of both without sacrificing one for the other");

  // Swing weight - court feel, not number
  if (sw > 0) {
    if (sw >= 118) bullets.push("Plow-through on drives is elite. Once it's moving, the ball doesn't slow down");
    else if (sw >= 112) bullets.push("Balanced between power and quickness. Responsive without feeling heavy in fast exchanges");
    else bullets.push("Lightweight swing makes rapid exchanges at the kitchen feel effortless");
  }

  // Thickness - feel, not spec
  if (p.thickness === "16mm")
    bullets.push("The 16mm core absorbs pace well. Resets and dinks feel soft and controlled");
  if (p.thickness === "14mm")
    bullets.push("Snappier 14mm response means you feel exactly where the ball hits. Better for feedback-driven players");

  // Twist weight - only if genuinely good
  if (tw > 0 && tw >= 6.0)
    bullets.push("Off-center hits stay in play. The stability makes it very forgiving on wide dinks");

  // Price value
  if (price > 0 && price <= 150)
    bullets.push("Strong value for the money. Most paddles at this performance level cost significantly more");

  return bullets.slice(0, 5);
}

function generateSkipReason(p: Paddle): string {
  const sw = p.swingWeight;
  const tw = p.twistWeight;
  const price = p.price ? parseFloat(p.price.replace(/[^0-9.]/g, "")) : 0;

  // Most impactful single trade-off - prioritize in order of likely deal-breaker
  if (sw >= 120)
    return "Heavy swing weight demands full swings to shine. Kitchen players who rely on soft hands may struggle";
  if (sw > 0 && sw <= 107)
    return "Lacks the plow-through for big drives. Players who want pace off the bounce may feel underpowered";
  if (tw > 0 && tw < 5.5)
    return "Low twist weight means off-center contact costs you. This paddle rewards center-hit precision";
  if (p.shape === "Elongated")
    return "Narrower face can make fast-hands exchanges harder. Wide-body shooters may find the sweet spot less forgiving";
  if (p.thickness === "14mm")
    return "The snappy 14mm response can feel harsh on resets. Players who soften up dinks may prefer a thicker core";
  if (price >= 300)
    return "Premium price point. If you're not sure this is your style of paddle, it's a costly experiment";
  if (p.playStyle === "power")
    return "If you're a touch-first dink-heavy player, all that power bias works against you at the kitchen";
  if (p.playStyle === "control")
    return "Drive-heavy bangers may find this too soft. You'll need clean mechanics to generate pace";

  return "Best for intermediate to advanced players. Beginners may find the performance harder to unlock early on";
}

export default function WhoItsFor({ paddle }: { paddle: Paddle }) {
  const buyReasons = paddle.buyReasons ?? generateBuyReasons(paddle);
  const skipReason = paddle.skipReason ?? generateSkipReason(paddle);

  return (
    <div
      className="rounded-2xl p-6 md:p-8"
      style={{ background: "var(--flip-bg-card)", border: "1px solid var(--flip-card-border)" }}
    >
      <h2 className="text-2xl font-extrabold mb-6" style={{ color: "var(--flip-text-head)" }}>
        Who {paddle.name} Is For
      </h2>

      <div className="space-y-5">
        {/* Buy reasons */}
        <div
          className="rounded-xl p-5"
          style={{ background: "rgba(var(--sk-a-rgb, 34,197,94), 0.05)", border: "1px solid rgba(var(--sk-a-rgb, 34,197,94), 0.25)" }}
        >
          <div className="flex items-center gap-2 mb-4">
            <CheckCircle2 className="w-5 h-5 text-[var(--sk-a,#4ade80)] flex-shrink-0" />
            <span className="font-bold text-[var(--sk-a,#4ade80)]">Reasons to Buy</span>
          </div>
          <ul className="space-y-3">
            {buyReasons.map((b, i) => (
              <li key={i} className="flex items-start gap-2.5 text-sm" style={{ color: "var(--flip-text-body)" }}>
                <span className="mt-1.5 w-1.5 h-1.5 rounded-full bg-[var(--sk-a,#4ade80)] flex-shrink-0" />
                {b}
              </li>
            ))}
          </ul>
        </div>

        {/* Single skip reason */}
        <div
          className="rounded-xl p-5"
          style={{ background: "var(--flip-bg-alt)", border: "1px solid var(--flip-card-border)" }}
        >
          <div className="flex items-center gap-2 mb-3">
            <XCircle className="w-5 h-5 text-neutral-300 flex-shrink-0" />
            <span className="font-bold text-neutral-300">When to Skip</span>
          </div>
          <p className="flex items-start gap-2.5 text-sm" style={{ color: "var(--flip-text-body)" }}>
            <span className="mt-1.5 w-1.5 h-1.5 rounded-full bg-neutral-400 flex-shrink-0" />
            {skipReason}
          </p>
        </div>
      </div>
    </div>
  );
}
