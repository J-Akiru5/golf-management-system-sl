import { isSupabaseConfigured } from "@/lib/supabase/env";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { activeRoundFor } from "./active-round";
import { manilaToday } from "./dashboard";
import { demoPortalState } from "./demo";
import { loadPortal } from "./portal";

/**
 * Best-effort active-round flag for the player shell.
 *
 * The player layout is rendered on every player screen, so a failed read must never break the page
 * or reveal an error: any failure falls back to false, which keeps Course in the bar and leaves
 * Score out. The demo build reads the sample portal, whose round is on today's Manila date.
 */
export async function loadShellActiveRound(now: Date = new Date()): Promise<boolean> {
  const today = manilaToday(now);
  if (!isSupabaseConfigured()) {
    return activeRoundFor(demoPortalState(now).entries, today) !== null;
  }
  try {
    const client = await createSupabaseServerClient();
    const portal = await loadPortal(client);
    return activeRoundFor(portal.entries, today) !== null;
  } catch {
    return false;
  }
}
