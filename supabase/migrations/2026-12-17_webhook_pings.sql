-- Tracks every incoming POST to /api/webhooks/meta so we can confirm
-- whether Meta is delivering events at all, independent of campaign matching.
create table if not exists webhook_pings (
  id          uuid        primary key default gen_random_uuid(),
  received_at timestamptz not null    default now(),
  raw_object  text,                    -- e.g. "instagram" / "page"
  fields_seen text[],                  -- e.g. ["comments"] or ["feed"]
  entry_count int         not null default 0,
  sig_valid   boolean     not null default false
);

create index if not exists webhook_pings_received_at_idx
  on webhook_pings (received_at desc);
