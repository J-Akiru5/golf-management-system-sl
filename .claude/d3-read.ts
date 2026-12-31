// Local-only, read-only: dumps the Day 3 field, pairs, classes and current board to JSON.
import { writeFileSync } from "node:fs";
import { createClient } from "@supabase/supabase-js";

process.loadEnvFile(".env.local");
const db = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, {
  auth: { persistSession: false, autoRefreshToken: false },
});
const out = process.argv[2]!;
const q = async (name: string, p: PromiseLike<{ data: unknown; error: { message: string } | null }>) => {
  const r = await p;
  if (r.error) throw new Error(`${name}: ${r.error.message}`);
  return r.data as Record<string, unknown>[];
};
const tours = await q("tournaments", db.from("tournaments").select("*"));
const days = await q("days", db.from("tournament_days").select("*").order("day_number"));
const rounds = await q("rounds", db.from("competition_rounds").select("id, tournament_id, day_number, play_date, status"));
const flights = await q("flights", db.from("flights").select("*"));
const regs = await q("regs", db.from("registrations").select("id, tournament_id, player_id, status, tee_id, flight_id"));
const players = await q("players", db.from("players").select("*"));
const regDays = await q("regDays", db.from("registration_days").select("registration_id, tournament_day_id, session, selected"));
const pairs = await q("pairs", db.from("registration_pairs").select("id, number"));
const pairMembers = await q("pairMembers", db.from("registration_pair_members").select("pair_id, registration_id, side"));
const groups = await q("groups", db.from("groups").select("*"));
const members = await q("members", db.from("group_members").select("*"));
const tees = await q("tees", db.from("tees").select("*"));
writeFileSync(out, JSON.stringify({ tours, days, rounds, flights, regs, players, regDays, pairs, pairMembers, groups, members, tees }, null, 1));
console.log("tours", tours.length, "days", days.length, "rounds", rounds.length, "regs", regs.length, "players", players.length, "pairs", pairs.length, "groups", groups.length, "members", members.length);
