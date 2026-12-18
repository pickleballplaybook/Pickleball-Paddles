# CLAUDE.md — Pickleball Paddles (playbookpaddles.com)

## CRITICAL: Always commit before finishing

**Before marking any task complete, run:**
```
git status
```

If `git status` shows untracked files (`??`) or modified files (`M`) in `src/` or `public/`, those files **will not be deployed to Vercel**. The production site will silently run an older version.

Always end every session with:
1. `git status` — confirm nothing is left untracked
2. `git add .` + `git commit` if anything is outstanding
3. `git push origin main` to trigger the Vercel deploy

A pre-push hook in `.git/hooks/pre-push` will block any push that has untracked `src/` or `public/` files as a safety net.

## Stack

- **Framework**: Next.js 14 App Router (TypeScript)
- **Deployment**: Vercel — deploys on every push to `main`
- **Database**: Supabase (Postgres + RLS)
- **Auth**: Cookie-based admin auth (`shorts_auth=ok`)
- **Domain**: playbookpaddles.com

## Key directories

- `src/app/` — Next.js App Router pages and API routes
- `src/app/admin/` — admin dashboard pages
- `src/app/api/admin/auto-reply/` — auto-reply management API
- `src/app/api/webhooks/meta/` — Instagram/Facebook webhook handler
- `src/lib/autoReply/` — campaign matching, processing, and Meta API senders
- `public/` — static assets (images, icons)

## Auto-reply system

- Campaigns in `auto_reply_campaigns` table (keywords, platforms, reply_text, dm_text)
- Webhook events land at `/api/webhooks/meta` → verified by HMAC-SHA256 (`META_APP_SECRET`)
- Logs in `auto_reply_logs` table
- Admin UI at `/admin/auto-reply/logs`
- Use the **"🔁 Test Webhook Delivery"** button to confirm signature verification end-to-end
- Use the **"🧪 Test comment pipeline"** panel to confirm campaign matching works
- Use **"Re-subscribe Webhooks"** if Meta stops sending events

## Environment variables (all required in Vercel)

- `META_APP_SECRET` — used to verify webhook signatures
- `META_WEBHOOK_VERIFY_TOKEN` — used for webhook URL verification handshake
- `META_APP_ID` — Meta app ID
- `META_APP_SECRET_OAUTH` / `META_OAUTH_APP_SECRET` — used for OAuth flow
- `NEXT_PUBLIC_SUPABASE_URL`
- `SUPABASE_SERVICE_ROLE_KEY`
