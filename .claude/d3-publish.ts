// Local-only: publishes Day 3 the way buildPublished + publish_pairings do: other days kept, Day 3 replaced.
import { readFileSync, writeFileSync } from "node:fs";
import { createClient } from "@supabase/supabase-js";
process.loadEnvFile(".env.local");
const db = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, { auth: { persistSession: false } });
const [planPath, backupPath, expected] = process.argv.slice(2) as [string, string, string];
const plan = JSON.parse(readFileSync(planPath, "utf8")) as { rows: { number: number; startHole: number; time: string; session: string; cls: string; playerIds: string[]; names: string[] }[] };
const t = (await db.from("tournaments").select("*").single()).data!;
if (String(t.draw_revision) !== expected) throw new Error(`draw revision ${t.draw_revision}, expected ${expected}`);
writeFileSync(backupPath, JSON.stringify(t.published_snapshot, null, 1));
type G = { number: number; time: string; dayNumber?: number; playerIds?: string[] };
const old = (t.published_snapshot?.groups ?? []) as G[];
const others = old.filter((g) => typeof g.dayNumber === "number" && g.dayNumber !== 3);
const day3 = plan.rows.map((r) => ({
  time: r.time, wave: r.session, flight: r.cls, number: r.number, players: r.names, dayLabel: "Day 3",
  playDate: "2026-11-14", dayNumber: 3, playerIds: r.playerIds, startHole: r.startHole,
}));
const groups = [...others, ...day3].sort((a, b) => (a.dayNumber ?? 1) - (b.dayNumber ?? 1) || a.time.localeCompare(b.time) || a.number - b.number);
const signature = groups.map((g) => `${g.dayNumber ?? 1}:${g.number}:${(g.playerIds ?? []).join(",")}`).join("|");
const v = await db.from("pairings_versions").select("version").eq("tournament_id", t.id).order("version", { ascending: false }).limit(1);
if (v.error) throw v.error;
const version = (v.data[0]?.version ?? 0) + 1;
const at = new Date().toISOString();
const snapshot = { version, at, signature, eventName: t.name, date: t.play_date, startFormat: t.start_format, firstTeeTime: t.first_tee_time, groups };
const ins = await db.from("pairings_versions").insert({ club_id: t.club_id, tournament_id: t.id, version, snapshot, note: "Day 3 final pairings from the organizer's sheet", published_by: null, published_at: at });
if (ins.error) throw ins.error;
const up = await db.from("tournaments").update({ published: true, published_snapshot: snapshot }).eq("id", t.id);
if (up.error) throw up.error;
console.log(`published version ${version}: ${others.length} groups kept from other days, ${day3.length} Day 3 groups`);
