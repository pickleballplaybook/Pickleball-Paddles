// Admin sign-in session. The cookie is `<expiry>.<nonce>.<HMAC-SHA256>`, so it can only be
// made by the login route. Uses Web Crypto because middleware runs on the Edge runtime.
//
// The key includes ADMIN_SHORTS_PASSWORD: changing the password signs everyone out.

export const ADMIN_COOKIE = "shorts_auth";
export const ADMIN_TTL_SECONDS = 60 * 60 * 24 * 30; // 30 days

const encoder = new TextEncoder();

async function signingKey(): Promise<CryptoKey | null> {
  const password = process.env.ADMIN_SHORTS_PASSWORD;
  if (!password) return null; // not configured: nobody can be signed in
  const material = JSON.stringify(["admin-session-v1", process.env.BUNDLE_SESSION_SECRET ?? "", password]);
  return crypto.subtle.importKey("raw", encoder.encode(material), { name: "HMAC", hash: "SHA-256" }, false, ["sign", "verify"]);
}

const toHex = (bytes: Uint8Array) => Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");

export async function createAdminSession(): Promise<string> {
  const key = await signingKey();
  if (!key) throw new Error("ADMIN_SHORTS_PASSWORD env var not set");
  const expires = Math.floor(Date.now() / 1000) + ADMIN_TTL_SECONDS;
  const payload = `${expires}.${toHex(crypto.getRandomValues(new Uint8Array(16)))}`;
  const signature = await crypto.subtle.sign("HMAC", key, encoder.encode(payload));
  return `${payload}.${toHex(new Uint8Array(signature))}`;
}

export async function isAdminSession(token: string | undefined): Promise<boolean> {
  const match = /^((\d{1,12})\.[0-9a-f]{32})\.([0-9a-f]{64})$/.exec(token ?? "");
  if (!match) return false;
  const [, payload, expires, signatureHex] = match;
  if (Number(expires) * 1000 <= Date.now()) return false;
  const key = await signingKey();
  if (!key) return false;
  const signature = Uint8Array.from(signatureHex.match(/../g)!, (h) => parseInt(h, 16));
  return crypto.subtle.verify("HMAC", key, signature, encoder.encode(payload)); // constant-time
}

/** For API routes that check the sign-in themselves, on top of middleware. */
export function isAdminRequest(req: { cookies: { get(name: string): { value: string } | undefined } }): Promise<boolean> {
  return isAdminSession(req.cookies.get(ADMIN_COOKIE)?.value);
}
