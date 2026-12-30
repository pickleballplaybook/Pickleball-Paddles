import type { Metadata } from "next";
import { ShareRedirect } from "./ShareRedirect";

// Link-preview landing page for workouts and drills shared from the
// Pickleball Drills app. The app puts the title and thumbnail in the URL so
// iMessage / WhatsApp / Slack show a rich card; the page itself just sends
// the visitor to the app download (or to web signup when a referral code
// is attached).

const SITE = "https://playbookpaddles.com";
const FALLBACK_IMAGE = `${SITE}/images/og-logo.png`;
const APP_DOWNLOAD = "https://onelink.to/r436at";

// Only images from our own video/storage hosts can be used as the preview.
const IMAGE_HOSTS = [
  "firebasestorage.googleapis.com",
  "storage.googleapis.com",
  "i.vimeocdn.com",
  "vumbnail.com",
  "playbookpaddles.com",
];

type SP = { [key: string]: string | string[] | undefined };

function one(v: string | string[] | undefined): string {
  return (Array.isArray(v) ? v[0] : v) ?? "";
}

function safeImage(raw: string): string {
  try {
    const u = new URL(raw);
    if (u.protocol !== "https:") return FALLBACK_IMAGE;
    if (!IMAGE_HOSTS.some((h) => u.hostname === h || u.hostname.endsWith("." + h))) return FALLBACK_IMAGE;
    return u.toString();
  } catch {
    return FALLBACK_IMAGE;
  }
}

function parse(searchParams: SP) {
  const title = one(searchParams.t).slice(0, 120).trim() || "Pickleball Drills";
  const kind = one(searchParams.k) === "drill" ? "Drill" : "Workout";
  const image = safeImage(one(searchParams.i));
  const refRaw = one(searchParams.ref).trim();
  const ref = /^r_[A-Za-z0-9]{8}$/.test(refRaw) ? refRaw : "";
  return { title, kind, image, ref };
}

export async function generateMetadata({ searchParams }: { searchParams: SP }): Promise<Metadata> {
  const { title, kind, image } = parse(searchParams);
  const heading = `Pickleball Drills ${kind} | ${title}`;
  const description = "100s of drills taught by pro players at your level. Get the Pickleball Drills app.";
  return {
    title: heading,
    description,
    robots: { index: false, follow: false },
    openGraph: {
      type: "website",
      title: heading,
      description,
      siteName: "Pickleball Drills",
      images: [{ url: image, alt: title }],
    },
    twitter: { card: "summary_large_image", title: heading, description, images: [image] },
  };
}

export default function SharePage({ searchParams }: { searchParams: SP }) {
  const { title, kind, ref } = parse(searchParams);
  // A referral code sends the friend to web signup so the code is captured
  // (and the referrer is credited once the friend subscribes). Otherwise: app download.
  const target = ref ? `https://pballdrills.app/?ref=${ref}` : APP_DOWNLOAD;
  return (
    <main style={{ minHeight: "100vh", display: "grid", placeItems: "center", background: "#0b0b0b", color: "#fff", textAlign: "center", padding: 24 }}>
      <div>
        <p style={{ opacity: 0.6, fontSize: 14, marginBottom: 8 }}>Pickleball Drills {kind}</p>
        <h1 style={{ fontSize: 28, fontWeight: 800, marginBottom: 20 }}>{title}</h1>
        <a href={target} style={{ background: "#e6ff03", color: "#000", fontWeight: 800, padding: "14px 28px", borderRadius: 999, textDecoration: "none" }}>
          Get the app
        </a>
        <ShareRedirect target={target} />
      </div>
    </main>
  );
}
