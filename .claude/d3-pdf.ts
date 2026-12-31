// Local-only: renders the live Day 3 board as a printable start sheet PDF (AM page, PM page).
// Usage: tsx .claude/d3-pdf.ts <out.pdf>
import { readFileSync, writeFileSync } from "node:fs";
import { createClient } from "@supabase/supabase-js";
import { chromium } from "@playwright/test";

process.loadEnvFile(".env.local");
const db = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, {
  auth: { persistSession: false, autoRefreshToken: false },
});
const out = process.argv[2]!;
const ROUND = "7d74d5ac-9595-4fe0-9785-c59ec99e79b8";
const must = <T>(r: { data: T; error: { message: string } | null }, w: string): T => {
  if (r.error) throw new Error(`${w}: ${r.error.message}`);
  return r.data;
};
const round = must(await db.from("competition_rounds").select("tournament_id, play_date").eq("id", ROUND).single(), "round");
const tour = must(await db.from("tournaments").select("name, draw_revision").eq("id", round.tournament_id).single(), "tour");
const groups = must(await db.from("groups").select("id, number, start_hole, tee_time, flight_id").eq("round_id", ROUND), "groups");
const members = must(await db.from("group_members").select("group_id, registration_id, position").eq("round_id", ROUND), "members");
const regs = must(await db.from("registrations").select("id, player_id, frozen_index, playing_handicap, tee_id").eq("tournament_id", round.tournament_id), "regs");
const players = must(await db.from("players").select("id, full_name"), "players");
const flights = must(await db.from("flights").select("id, name"), "flights");
const tees = must(await db.from("tees").select("id, name"), "tees");
const regById = new Map(regs.map((r) => [r.id, r]));
const nameById = new Map(players.map((p) => [p.id, p.full_name as string]));
const flightName = new Map(flights.map((f) => [f.id, f.name as string]));
const teeName = new Map(tees.map((t) => [t.id, t.name as string]));
const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;");
const logo = readFileSync("public/brand/teeline-horizontal-primary.svg", "utf8");
const date = new Date(`${round.play_date}T00:00:00`).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
const fmt = (t: string) => {
  const [h, m] = t.split(":").map(Number) as [number, number];
  return `${((h + 11) % 12) + 1}:${String(m).padStart(2, "0")} ${h < 12 ? "AM" : "PM"}`;
};

const cell = (regId: string | undefined) => {
  if (!regId) return "<td></td>";
  const r = regById.get(regId)!;
  const tee = teeName.get(r.tee_id ?? "") ?? "";
  const hi = r.frozen_index === null ? "–" : Number(r.frozen_index).toFixed(1);
  const ph = r.playing_handicap ?? "–";
  void hi; void ph; void tee;
  return `<td><b>${esc(nameById.get(r.player_id) ?? "?")}</b></td>`;
};

const page = (session: "AM" | "PM") => {
  const gs = groups.filter((g) => (g.tee_time < "12:00") === (session === "AM")).sort((a, b) => a.tee_time.localeCompare(b.tee_time) || a.start_hole - b.start_hole);
  const times = [...new Set(gs.map((g) => g.tee_time))];
  let rows = "";
  times.forEach((t, i) => {
    const fg = gs.filter((g) => g.tee_time === t);
    rows += `<tr class="bar"><td colspan="5">FLIGHT ${String.fromCharCode(65 + i)} · ${fmt(t)} SHOTGUN · ${fg.length} groups</td></tr>`;
    for (const g of fg) {
      const ms = members.filter((m) => m.group_id === g.id).sort((a, b) => a.position - b.position);
      rows += `<tr><th>HOLE ${g.start_hole}${i > 0 ? "B" : ""}</th>${[0, 1, 2, 3].map((k) => cell(ms[k]?.registration_id)).join("")}</tr>`;
    }
  });
  return `<section><header><div class="logo">${logo}</div><div><p>DRAW · START SHEET · ${session}</p><h1>${esc(tour.name.toUpperCase())}</h1><p class="day">Day 3 · ${date}</p></div></header>
<table><thead><tr><th>HOLE</th><th>PLAYER 1</th><th>PLAYER 2</th><th>PLAYER 3</th><th>PLAYER 4</th></tr></thead><tbody>${rows}</tbody></table>
<footer><span>${esc(tour.name)} · Draw · ${session} · Day 3 · ${date}</span><span>TeeLine Golf</span></footer></section>`;
};

const html = `<!doctype html><html><head><meta charset="utf-8"><style>
@page { size: A4 landscape; margin: 7mm 9mm; }
* { box-sizing: border-box; } body { margin: 0; font-family: Arial, Helvetica, sans-serif; color: #111; }
section { page-break-after: always; break-inside: avoid; }
section:last-child { page-break-after: auto; }
header { display: flex; gap: 18px; align-items: center; border-bottom: 1px solid #999; padding-bottom: 6px; margin-bottom: 6px; }
.logo svg { height: 34px; width: auto; } header p { margin: 0; font-size: 9px; letter-spacing: 2px; color: #444; font-weight: 700; }
header h1 { margin: 1px 0; font-size: 18px; } header .day { font-size: 11px; letter-spacing: 0; font-weight: 400; color: #222; }
table { width: 100%; border-collapse: collapse; table-layout: fixed; }
th, td { border: 1px solid #555; padding: 2px 6px; font-size: 11.5px; vertical-align: top; text-align: left; line-height: 1.15; }
thead th { font-size: 8px; letter-spacing: 1px; background: #eee; } thead th:first-child, tbody th { width: 9%; }
tbody th { font-size: 11.5px; } td b { display: inline; font-size: 11.5px; } tbody th small { margin-left: 4px; }
small { display: inline; margin-left: 5px; font-size: 8.2px; color: #333; font-weight: 400; letter-spacing: 0; }
tr.bar td { background: #2b2b2b; color: #fff; font-weight: 700; font-size: 12.5px; letter-spacing: 1px; padding: 3px 6px;
  -webkit-print-color-adjust: exact; print-color-adjust: exact; }
footer { margin-top: 6px; padding-top: 4px; border-top: 1px solid #999; display: flex; justify-content: space-between; font-size: 8px; color: #444; }
</style></head><body>${page("AM")}${page("PM")}</body></html>`;
writeFileSync(out.replace(/\.pdf$/, ".html"), html);
const browser = await chromium.launch();
const p = await browser.newPage();
await p.setContent(html, { waitUntil: "load" });
await p.pdf({ path: out, format: "A4", landscape: true, printBackground: true, preferCSSPageSize: true });
await browser.close();
console.log(`wrote ${out} from draw revision ${tour.draw_revision}: ${groups.length} groups, ${members.length} players`);
