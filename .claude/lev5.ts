import { createClient } from "@supabase/supabase-js";
process.loadEnvFile(".env.local");
const db = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, { auth: { persistSession: false } });
const P = "3ef5d1a6-7e73-4cea-a96b-4129153b584a", R3 = "7d74d5ac-9595-4fe0-9785-c59ec99e79b8";
const { data: rr } = await db.from("round_results").select("*").eq("player_id", P).eq("round_id", R3).is("superseded_at", null);
console.log(rr);
for (const r of rr ?? []) {
  const id = (r as Record<string, string>).handicap_snapshot_id;
  if (id) { const { data } = await db.from("handicap_snapshots").select("*").eq("id", id); console.log("SNAP", data); }
}
