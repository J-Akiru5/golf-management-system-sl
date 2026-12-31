import { createClient } from "@supabase/supabase-js";
process.loadEnvFile(".env.local");
const db = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, { auth: { persistSession: false } });
const T = "1f0d98d4-e5c8-4929-bca9-2920c1a74cbb", P = "3ef5d1a6-7e73-4cea-a96b-4129153b584a", R = "108e5653-bef1-4017-83ab-ed6652c833b7";
const { data: t } = await db.from("tournaments").select("*").eq("id", T).single();
console.log("TOUR", { allowance: t?.allowance, basis: t?.flight_basis, cut: t?.cut_off_date, max: t?.max_index });
for (const tbl of ["round_entries", "scorecards", "competition_entries", "registration_pairs", "pair_scores"]) {
  const r = await db.from(tbl).select("*").limit(1);
  console.log(tbl, r.error ? "ERR " + r.error.message : Object.keys(r.data?.[0] ?? {}).join(","));
}
