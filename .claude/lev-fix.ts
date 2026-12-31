// Local-only: recompute Leviste Mark's Day 3 card with playing handicap 18 (Blue tee) and publish the next version.
import { writeFileSync } from "node:fs";
import { createClient } from "@supabase/supabase-js";
process.loadEnvFile(".env.local");
const db = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, { auth: { persistSession: false } });
const R3 = "7d74d5ac-9595-4fe0-9785-c59ec99e79b8", P = "3ef5d1a6-7e73-4cea-a96b-4129153b584a", PH = 18;
const apply = process.argv[2] === "apply";
const { data: pub } = await db.from("round_publications").select("*").eq("round_id", R3).order("version", { ascending: false }).limit(1).single();
if (!pub) throw new Error("no publication");
writeFileSync(process.argv[3] ?? "lev-backup.json", JSON.stringify(pub, null, 1));
const snap = structuredClone(pub.snapshot) as any;
const card = snap.cards.find((c: any) => c.playerId === P);
const holeCount = card.holes.length;
const strokesFor = (si: number) => Math.floor(PH / holeCount) + (si <= PH % holeCount ? 1 : 0);
let pts = 0, net = 0, pick = 0;
for (const h of card.holes) {
  h.handicapStrokes = strokesFor(h.strokeIndex);
  if (h.pickedUp) { pick++; h.netStrokes = 0; h.netPoints = 0; continue; }
  h.netStrokes = h.grossStrokes - h.handicapStrokes;
  h.netPoints = Math.max(0, 2 + h.par - h.netStrokes);
  pts += h.netPoints; net += h.netStrokes;
}
const before = { ph: card.playingHandicap, pts: card.netPoints, strokes: card.netStrokes };
card.playingHandicap = PH; card.courseHandicap = PH; card.netPoints = pts; card.netStrokes = pick > 0 ? null : net;
const row = snap.net.find((r: any) => r.playerId === P);
row.points = pts; row.strokes = pick > 0 ? null : net; row.pickups = pick;
snap.net = snap.net.filter((r: any) => r.playerId !== P);
let at = snap.net.findIndex((r: any) => r.points < pts); if (at < 0) at = snap.net.length;
snap.net.splice(at, 0, row);
console.log({ before, after: { ph: PH, pts, strokes: card.netStrokes, pickups: pick }, holes: card.holes.map((h: any) => `${h.hole}:${h.grossStrokes}-${h.handicapStrokes}=${h.netPoints}`).join(" ") });
if (!apply) process.exit(0);
const version = pub.version + 1, at2 = new Date().toISOString();
snap.version = version; snap.publishedAt = at2;
const ins = await db.from("round_publications").insert({ club_id: pub.club_id, round_id: R3, version, state: pub.state, snapshot: snap, published_by: pub.published_by, published_at: at2, note: "Leviste, Mark: playing handicap corrected to 18 (Blue tee); his card is recalculated." });
if (ins.error) throw new Error(ins.error.message);
const up = await db.from("round_results").update({ net_points: pts, net_strokes: pick > 0 ? null : net }).eq("round_id", R3).eq("player_id", P).is("superseded_at", null);
if (up.error) throw new Error("round_results: " + up.error.message);
console.log("published version", version);
