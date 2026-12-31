import { createClient } from "@supabase/supabase-js";
process.loadEnvFile(".env.local");
const db = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, { auth: { persistSession: false } });
const { data: p } = await db.from("players").select("*").ilike("full_name", "%LEVISTE%");
console.log(p);
for (const pl of p ?? []) {
  const { data: r } = await db.from("registrations").select("*").eq("player_id", pl.id);
  console.log("REGS", r);
}
const { data: tees } = await db.from("tees").select("*");
console.log(tees?.map((t) => [t.id, t.name, t.course_rating, t.slope, t.par]));
const { data: t } = await db.from("tournaments").select("id,name,allowance,flight_basis,cut_off_date,config").limit(2);
console.log(JSON.stringify(t));
