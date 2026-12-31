import { createClient } from "@supabase/supabase-js";
process.loadEnvFile(".env.local");
const db = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, { auth: { persistSession: false } });
const R3 = "7d74d5ac-9595-4fe0-9785-c59ec99e79b8", T = "1f0d98d4-e5c8-4929-bca9-2920c1a74cbb";
const { data: pub } = await db.from("round_publications").select("snapshot").eq("round_id", R3).order("version", { ascending: false }).limit(1).single();
const cards = (pub?.snapshot as { cards: { playerId: string; playerName: string; courseHandicap: number; playingHandicap: number }[] }).cards;
const { data: regs } = await db.from("registrations").select("player_id,frozen_index,tee_id,playing_handicap").eq("tournament_id", T);
const { data: tees } = await db.from("tees").select("*");
const tee = new Map(tees!.map((t) => [t.id, t]));
const reg = new Map(regs!.map((r) => [r.player_id, r]));
let ok = 0, bad: string[] = [];
for (const c of cards) {
  const r = reg.get(c.playerId); if (!r) continue;
  const t = tee.get(r.tee_id); if (!t) { bad.push(`${c.playerName} no tee card ${c.playingHandicap} idx ${r.frozen_index}`); continue; }
  const calc = Math.round(Number(r.frozen_index) * (t.slope / 113) + (t.course_rating - t.par));
  if (calc === c.playingHandicap) ok++; else bad.push(`${c.playerName} idx ${r.frozen_index} ${t.name} calc ${calc} card ${c.playingHandicap} regPH ${r.playing_handicap}`);
}
console.log("cards", cards.length, "match", ok, "mismatch", bad.length); console.log(bad.join("\n"));
