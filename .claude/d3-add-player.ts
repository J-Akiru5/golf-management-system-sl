// Local-only: adds GALLAGA, ERIC from the organizer's final Day 3 sheet (Day 3 PM).
import { createClient } from "@supabase/supabase-js";
process.loadEnvFile(".env.local");
const db = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, { auth: { persistSession: false } });
const t = (await db.from("tournaments").select("id, club_id").single()).data!;
const existing = await db.from("players").select("id, full_name").ilike("full_name", "GALLAGA%");
if (existing.error) throw existing.error;
let playerId = existing.data[0]?.id as string | undefined;
if (!playerId) {
  const p = await db.from("players").insert({ club_id: t.club_id, full_name: "GALLAGA, ERIC" }).select("id").single();
  if (p.error) throw p.error;
  playerId = p.data.id;
}
const r = await db.from("registrations").upsert(
  { club_id: t.club_id, tournament_id: t.id, player_id: playerId, status: "ok", answers: { teePreferences: { "2026-11-14": "PM" } } },
  { onConflict: "tournament_id,player_id" },
).select("id").single();
if (r.error) throw r.error;
console.log("player", playerId, "registration", r.data.id);
