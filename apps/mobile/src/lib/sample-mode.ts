import { resolveGuestDataSource } from "@teeline/core";
import { readPublicSupabaseConfig } from "./public-data";

/**
 * True when the guest tabs should show the bundled sample preview instead of calling Supabase.
 *
 * Sample mode is chosen before any request is made: an explicit EXPO_PUBLIC_DEMO=1 opt-in, or no
 * valid EXPO_PUBLIC_SUPABASE_URL + EXPO_PUBLIC_SUPABASE_ANON_KEY. A configured build without the
 * opt-in is live-only; a failed live request keeps its honest unavailable state and never falls
 * back to sample data.
 */
export function isSampleMode(): boolean {
  return (
    resolveGuestDataSource({
      demoFlag: process.env.EXPO_PUBLIC_DEMO,
      hasPublicConfig: readPublicSupabaseConfig() !== null,
    }) === "sample"
  );
}
