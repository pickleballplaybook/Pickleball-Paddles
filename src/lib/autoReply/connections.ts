import type { SupabaseClient } from "@supabase/supabase-js";

export type ConnectionRow = {
  id: string;
  platform: "instagram" | "facebook" | "youtube";
  account_id: string;
  account_name: string | null;
  access_token: string;
  refresh_token: string | null;
  token_expires_at: string | null;
  page_id: string | null;
  metadata: Record<string, any>;
  is_active: boolean;
};

/**
 * Look up the active connection for a given platform.
 *
 * When pageAccountId is provided (a FB page ID or IG business account ID),
 * we filter to the connection that owns that account before falling back to
 * the most-recently-updated one. This matters when multiple pages/accounts
 * share the same platform (e.g. the user admins 5 FB pages).
 */
export async function getConnection(
  supabase: SupabaseClient,
  platform: "instagram" | "facebook" | "youtube",
  pageAccountId?: string
): Promise<ConnectionRow | null> {
  // If we know which page/account this event belongs to, prefer that connection.
  if (pageAccountId) {
    const { data, error } = await supabase
      .from("social_connections")
      .select("*")
      .eq("platform", platform)
      .eq("is_active", true)
      .or(`account_id.eq.${pageAccountId},page_id.eq.${pageAccountId}`)
      .order("updated_at", { ascending: false })
      .limit(1);

    if (!error && data?.[0]) {
      return data[0] as ConnectionRow;
    }
    // Fall through to unfiltered lookup if no match found.
  }

  const { data, error } = await supabase
    .from("social_connections")
    .select("*")
    .eq("platform", platform)
    .eq("is_active", true)
    .order("updated_at", { ascending: false })
    .limit(1);

  if (error) {
    console.error(`[connections] failed to load ${platform}:`, error);
    return null;
  }
  return (data?.[0] as ConnectionRow) || null;
}
