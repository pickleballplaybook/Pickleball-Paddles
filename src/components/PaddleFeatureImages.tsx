interface FeatureRow {
  image: string;
  headline: string;
  body: string;
}

interface Props {
  features: FeatureRow[];
  brand: string;
  name: string;
}

export default function PaddleFeatureImages({ features, brand, name }: Props) {
  if (!features || features.length === 0) return null;

  return (
    <section style={{ background: "var(--flip-bg)", borderTop: "1px solid var(--flip-card-border)" }}>
      {features.map((feature, i) => {
        const reversed = i % 2 === 1;
        return (
          <div
            key={i}
            className="container-xl py-16"
            style={{
              borderBottom: i < features.length - 1 ? "1px solid var(--flip-card-border)" : undefined,
            }}
          >
            <div
              className={`grid grid-cols-1 md:grid-cols-2 gap-10 md:gap-16 items-center ${reversed ? "md:[direction:rtl]" : ""}`}
            >
              {/* Image — no background card, paddle floats freely */}
              <div
                className="relative flex items-center justify-center"
                style={{ aspectRatio: "4 / 3", direction: "ltr" }}
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={feature.image}
                  alt={`${brand} ${name} — ${feature.headline}`}
                  className="w-full h-full object-contain"
                  style={{ filter: "drop-shadow(0 12px 40px rgba(0,0,0,0.35))" }}
                />
              </div>

              {/* Text */}
              <div style={{ direction: "ltr" }}>
                <p
                  className="text-[11px] font-extrabold uppercase tracking-[0.2em] mb-3"
                  style={{ color: "var(--sk-a, #60a5fa)" }}
                >
                  {brand}
                </p>
                <h3
                  className="text-2xl md:text-3xl font-extrabold tracking-tight leading-tight mb-4"
                  style={{ color: "var(--flip-text-head)" }}
                >
                  {feature.headline}
                </h3>
                <p
                  className="text-base leading-relaxed"
                  style={{ color: "var(--flip-text-body)" }}
                >
                  {feature.body}
                </p>
              </div>
            </div>
          </div>
        );
      })}
    </section>
  );
}
