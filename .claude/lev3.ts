import { createClient } from "@supabase/supabase-js";
process.loadEnvFile(".env.local");
const db = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, { auth: { persistSession: false } });
const R = "108e5653-bef1-4017-83ab-ed6652c833b7";
const { data: ents } = await db.from("round_entries").select("id,round_id,status").eq("registration_id", R);
const { data: rounds } = await db.from("competition_rounds").select("id,day_number,status");
for (const e of ents ?? []) {
  const { data: s } = await db.from("handicap_snapshots").select("*").eq("round_entry_id", e.id);
  const day = rounds?.find((r) => r.id === e.round_id)?.day_number;
  console.log("DAY", day, "entry", e.id, e.status);
  for (const x of s ?? []) console.log("  snap", x.id, { idx: x.handicap_index, src: x.index_source, tee: x.tee_id.slice(0,4), cr: x.course_rating, slope: x.slope, par: x.course_par, allow: x.allowance, round: x.rounding, ch: x.course_handicap, ph: x.playing_handicap });
}
