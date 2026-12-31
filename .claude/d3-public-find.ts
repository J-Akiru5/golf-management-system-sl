import { createClient } from "@supabase/supabase-js";
import { loadPublicPairings } from "../src/lib/data/supabase/public-pairings";
process.loadEnvFile(".env.local");
const anon = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, { auth: { persistSession: false } });
const r = (await loadPublicPairings(anon as never)) as unknown as Record<string, unknown>;
const pub = ("published" in r ? r.published : r) as { groups: { dayNumber?: number; time: string; startHole: number; players: string[] }[] };
for (const g of pub.groups.filter((g) => g.dayNumber === 3 && g.players.some((p) => /VILLARUZ|GURREA/.test(p)))) console.log(`${g.time} hole ${g.startHole}: ${g.players.join("; ")}`);
