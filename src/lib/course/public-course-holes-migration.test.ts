import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

/**
 * The read-only course holes function is approved for the local database only and is not on the
 * live project yet, so the guard is text-based. It pins the additive, read-only posture, the
 * confirmation and hole-validity gate, the public grants and the absence of yardages or maps.
 */

const FILE = "20261231000100_public_course_holes.sql";

const sql = readFileSync(join(process.cwd(), "supabase/migrations", FILE), "utf8").replace(
  /\r\n/g,
  "\n",
);

/** Only SQL statements count: comments mention maps, yardages and the live project. */
const statements = sql.replace(/\/\*[\s\S]*?\*\//g, " ").replace(/--[^\n]*/g, " ");

const functionStart = sql.indexOf("create or replace function public.public_course_holes(");
const functionEnd = sql.indexOf("\n$$;", functionStart) + 4;
const functionBody = sql.slice(functionStart, functionEnd);
const bodyWithoutComments = functionBody
  .replace(/\/\*[\s\S]*?\*\//g, " ")
  .replace(/--[^\n]*/g, " ");

describe("public_course_holes migration", () => {
  it("is marked approved by name and names the migrations it depends on", () => {
    const header = sql.slice(0, functionStart);

    expect(header).toContain("APPROVED by the owner on 31 December 2026 by name");
    expect(header).toContain(FILE);
    expect(header).toContain("20261017000000_init.sql");
    expect(header).toContain("20261029000000_course_data_confirmed.sql");
    expect(header).toContain("20261110000100_public_release_enforcement.sql");
    expect(header).toContain("ADDITIVE");
  });

  it("creates exactly one read-only function with the existing public RPC posture", () => {
    const created = [...statements.matchAll(/create or replace function public\.(\w+)\(/g)].map(
      (match) => match[1],
    );
    expect(created).toEqual(["public_course_holes"]);

    expect(functionBody).toMatch(
      /create or replace function public\.public_course_holes\(\s*p_tournament uuid default null\s*\)\s*returns jsonb\s*language sql\s*stable\s*security definer\s*set search_path = ''/,
    );
    expect(sql).toMatch(/revoke all on function public\.public_course_holes\(uuid\) from public;/);
    expect(sql).toMatch(
      /grant execute on function public\.public_course_holes\(uuid\) to anon, authenticated;/,
    );
  });

  it("is additive and never changes a table, policy, index, trigger or other function", () => {
    expect(statements).not.toMatch(
      /\b(create|alter|drop)\s+(?:or\s+replace\s+)?(table|policy|index|trigger|type|schema)\b/i,
    );
    expect(statements).not.toMatch(/\bdrop\s+function\b/i);
    expect(statements).not.toMatch(/\b(insert\s+into|update\s+public\.|delete\s+from|truncate)\b/i);
    expect(statements).not.toMatch(/storage\.(buckets|objects)/i);
  });

  it("reads only the event, its course and its holes", () => {
    const tables = [...statements.matchAll(/\b(?:from|join)\s+public\.(\w+)/g)].map(
      (match) => match[1],
    );
    expect(new Set(tables)).toEqual(new Set(["tournaments", "courses", "holes"]));
    expect(statements).not.toMatch(
      /public\.(players|registrations|registrations_days|tee_holes|tees|course_maps|course_map_holes|course_map_reviews)\b/,
    );
  });

  it("gates par and stroke index on the event's confirmed flag and 18 valid holes", () => {
    expect(functionBody).toContain("t.course_data_confirmed");
    expect(functionBody).toContain("st.hole_count = 18");
    expect(functionBody).toContain("st.number_count = 18");
    expect(functionBody).toContain("st.stroke_index_count = 18");
    expect(functionBody).toContain("bool_and(h.number between 1 and 18)");
    expect(functionBody).toContain("bool_and(h.par between 3 and 6)");
    expect(functionBody).toContain("bool_and(h.stroke_index between 1 and 18)");
    expect(functionBody).toMatch(
      /when v\.course_data_confirmed and v\.holes_valid then v\.course_name\s+else null/,
    );
    expect(functionBody).toMatch(
      /'confirmed', coalesce\(v\.course_data_confirmed and v\.holes_valid, false\)/,
    );
    expect(functionBody).toMatch(
      /'holes', case\s+when v\.course_data_confirmed and v\.holes_valid then coalesce\(/,
    );
    expect(functionBody).toMatch(/else '\[\]'::jsonb\s+end/);
  });

  it("returns only number, par and stroke index, with no yardages, maps or private data", () => {
    expect(functionBody).toContain("'number', h.number");
    expect(functionBody).toContain("'par', h.par");
    expect(functionBody).toContain("'strokeIndex', h.stroke_index");
    expect(bodyWithoutComments).not.toMatch(/yard|yardage|\byards\b/i);
    expect(bodyWithoutComments).not.toMatch(/\b(lat|lng|latitude|longitude|gps)\b/i);
    expect(bodyWithoutComments).not.toMatch(/course_map|base_image|marker/i);
    expect(bodyWithoutComments).not.toMatch(
      /\b(email|phone|birthdate|ngap|full_name|player_id|registration_id|photo)\b/i,
    );

    const keys = [...functionBody.matchAll(/'([A-Za-z]+)',/g)].map((match) => match[1]);
    // The only JSON keys the function builds are the event envelope and the three hole fields.
    for (const key of [
      "number",
      "par",
      "strokeIndex",
      "tournamentId",
      "courseName",
      "confirmed",
      "holes",
    ]) {
      expect(keys).toContain(key);
    }
    for (const key of keys) {
      expect([
        "number",
        "par",
        "strokeIndex",
        "tournamentId",
        "courseName",
        "confirmed",
        "holes",
      ]).toContain(key);
    }
  });

  it("answers an unconfirmed payload with no par or stroke index when no event exists", () => {
    expect(functionBody).toMatch(
      /select jsonb_build_object\(\s*'tournamentId', null,\s*'courseName', null,\s*'confirmed', false,\s*'holes', '\[\]'::jsonb\s*\)\s*where not exists \(select 1 from validated\)/,
    );
  });

  it("ends with a posture self-check for the function", () => {
    expect(sql).toContain("public.public_course_holes(uuid)");
    expect(sql).toContain("do $$");
    expect(sql).toContain("prosecdef");
    expect(sql).toContain("proconfig");
    expect(sql).toContain("search_path=%");
    expect(sql).toContain("has_function_privilege('anon'");
    expect(sql).toContain("has_function_privilege('authenticated'");
  });

  it("has the matching Database function entry in src/lib/supabase/types.ts", () => {
    const types = readFileSync(join(process.cwd(), "src/lib/supabase/types.ts"), "utf8");
    expect(types).toMatch(
      /public_course_holes:\s*\{\s*Args:\s*\{\s*p_tournament\?: string \| null\s*\};?\s*Returns:\s*Json;?\s*\}/,
    );
    expect(types).toContain("20261231000100_public_course_holes.sql");
  });
});
