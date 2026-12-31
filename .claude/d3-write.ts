// Local-only: replaces the Day 3 board (one round) the same way save_draw does, with the service role.
// Usage: tsx .claude/d3-write.ts <plan.json> <backup.json> <expectedRevision>
import { readFileSync, writeFileSync } from "node:fs";
import { createClient } from "@supabase/supabase-js";

process.loadEnvFile(".env.local");
const db = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, {
  auth: { persistSession: false, autoRefreshToken: false },
});
const [planPath, backupPath, expected] = process.argv.slice(2) as [string, string, string];
const ROUND = "7d74d5ac-9595-4fe0-9785-c59ec99e79b8";
const plan = JSON.parse(readFileSync(planPath, "utf8")) as {
  rows: { number: number; startHole: number; time: string; flightId: string; playerIds: string[] }[];
};
const must = <T>(r: { data: T; error: { message: string } | null }, what: string): T => {
  if (r.error) throw new Error(`${what}: ${r.error.message}`);
  return r.data;
};

const round = must(await db.from("competition_rounds").select("id, club_id, tournament_id, day_number").eq("id", ROUND).single(), "round");
if (round.day_number !== 3) throw new Error("not day 3");
const tour = must(await db.from("tournaments").select("id, draw_revision").eq("id", round.tournament_id).single(), "tournament");
if (String(tour.draw_revision) !== expected) throw new Error(`draw revision is ${tour.draw_revision}, expected ${expected}; someone changed the draw`);

const regs = must(await db.from("registrations").select("id, player_id").eq("tournament_id", round.tournament_id), "registrations");
const regByPlayer = new Map(regs.map((r) => [r.player_id, r.id]));
for (const row of plan.rows) for (const p of row.playerIds) if (!regByPlayer.has(p)) throw new Error(`player ${p} not registered`);

const oldGroups = must(await db.from("groups").select("*").eq("round_id", ROUND), "old groups");
const oldMembers = must(await db.from("group_members").select("*").eq("round_id", ROUND), "old members");
writeFileSync(backupPath, JSON.stringify({ revision: tour.draw_revision, groups: oldGroups, members: oldMembers }, null, 1));
console.log(`backup: ${oldGroups.length} groups, ${oldMembers.length} members`);

must(await db.from("group_members").delete().in("group_id", oldGroups.map((g) => g.id)), "delete members");
must(await db.from("groups").delete().eq("round_id", ROUND), "delete groups");

let members = 0;
for (const row of plan.rows) {
  const g = must(
    await db.from("groups").insert({
      club_id: round.club_id, tournament_id: round.tournament_id, flight_id: row.flightId, number: row.number,
      start_hole: row.startHole, wave: null, tee_time: row.time, locked: false, round_id: ROUND,
    }).select("id").single(),
    `insert group ${row.number}`,
  );
  const rows = row.playerIds.map((p, i) => ({
    club_id: round.club_id, group_id: g.id, registration_id: regByPlayer.get(p)!, position: i + 1, round_id: ROUND,
  }));
  must(await db.from("group_members").insert(rows), `insert members ${row.number}`);
  members += rows.length;
}
must(await db.from("tournaments").update({ draw_revision: tour.draw_revision + 1 }).eq("id", tour.id), "bump revision");
console.log(`wrote ${plan.rows.length} groups, ${members} members; draw revision ${tour.draw_revision} -> ${tour.draw_revision + 1}`);
