import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

/**
 * The own-active-round function is approved for the local database only and is not on the live
 * project yet, so the guard is text-based. It pins the additive, read-only posture, the
 * session-only identity check, the tournament/day scoping, the narrow return shape and the grants.
 */

const FILE = "20270101000000_player_active_round.sql";

const sql = readFileSync(join(process.cwd(), "supabase/migrations", FILE), "utf8").replace(
  /\r\n/g,
  "\n",
);

/** Only SQL statements count: comments mention tables, columns and the live project. */
const statements = sql.replace(/\/\*[\s\S]*?\*\//g, " ").replace(/--[^\n]*/g, " ");

const functionStart = sql.indexOf("create or replace function public.player_active_round(");
const functionEnd = sql.indexOf("\n$$;", functionStart) + 4;
const functionBody = sql.slice(functionStart, functionEnd);
const bodyWithoutComments = functionBody
  .replace(/\/\*[\s\S]*?\*\//g, " ")
  .replace(/--[^\n]*/g, " ");
const compactBody = bodyWithoutComments.replace(/\s+/g, " ");

describe("player_active_round migration", () => {
  it("is marked approved by name and names the migrations it depends on", () => {
    const header = sql.slice(0, functionStart);

    expect(header).toContain("APPROVED by the owner on 1 January 2027 by name");
    expect(header).toContain('owner: "I approve"');
    expect(header).toContain(FILE);
    expect(header).toContain("20261017000000_init.sql");
    expect(header).toContain("20261023000000_player_portal.sql");
    expect(header).toContain("20261035000000_scoring_schema.sql");
    expect(header).toContain("ADDITIVE");
    expect(header.replace(/\s+/g, " ")).toContain(
      "No table, column, policy or row level security change",
    );
  });

  it("creates exactly one stable security definer function", () => {
    const created = [...statements.matchAll(/create or replace function public\.(\w+)\(/g)].map(
      (match) => match[1],
    );
    expect(created).toEqual(["player_active_round"]);

    expect(functionBody).toMatch(
      /create or replace function public\.player_active_round\(\s*p_tournament uuid,\s*p_day_number smallint\s*\)\s*returns jsonb\s*language plpgsql\s*stable\s*security definer\s*set search_path = ''/,
    );
    expect(functionBody).toContain("set search_path = ''");
  });

  it("is executable only by authenticated, never anon or public", () => {
    expect(statements).toMatch(
      /revoke all on function public\.player_active_round\(uuid, smallint\)\s+from public, anon;/,
    );
    expect(statements).toMatch(
      /grant execute on function public\.player_active_round\(uuid, smallint\)\s+to authenticated;/,
    );
    expect(statements).not.toMatch(/grant execute[\s\S]*?\bto\b[^;]*\banon\b/i);
    expect(statements).not.toMatch(/grant execute[\s\S]*?\bto\b[^;]*\bpublic\b/i);
  });

  it("is additive and never changes a table, column, policy, index, trigger or other function", () => {
    expect(statements).not.toMatch(
      /\b(create|alter|drop)\s+(?:or\s+replace\s+)?(table|column|policy|index|trigger|type|schema|sequence|view|materialized view)\b/i,
    );
    expect(statements).not.toMatch(/\bdrop\s+(function|table|policy|index|trigger|type)\b/i);
    expect(statements).not.toMatch(/\balter\s+table\b/i);
    expect(statements).not.toMatch(/\benable\s+row\s+level\s+security\b/i);
    expect(statements).not.toMatch(/\b(insert\s+into|update\s+public\.|delete\s+from|truncate)\b/i);
    expect(statements).not.toMatch(/storage\.(buckets|objects)/i);
  });

  it("resolves the player only from the signed-in account and never takes a player id", () => {
    expect(functionBody).toContain("v_uid uuid := (select auth.uid())");
    expect(compactBody).toContain("where p.user_id = v_uid");
    expect(compactBody).toContain("join public.registrations reg on reg.player_id = p.id");
    expect(compactBody).toContain("and reg.status = 'ok'");
    expect(compactBody).toContain("and t.published and t.published_snapshot is not null");
    expect(functionBody).not.toMatch(
      /\bp_(player|user|registration|club|round|entry|email|phone)\b/,
    );
    expect(functionBody).not.toMatch(/\bv_(player|user|registration|club)\b/);
  });

  it("scopes the round to the same tournament, club and playing day only", () => {
    expect(compactBody).toContain("and reg.tournament_id = p_tournament");
    expect(compactBody).toContain("and t.id = p_tournament");
    expect(compactBody).toContain("join public.tournaments t on t.id = reg.tournament_id");
    expect(compactBody).toContain("and t.club_id = reg.club_id");
    expect(compactBody).toContain("join public.competition_rounds cr on cr.tournament_id = t.id");
    expect(compactBody).toContain("and cr.club_id = t.club_id");
    expect(compactBody).toContain("and cr.day_number = p_day_number");
    expect(compactBody).toContain("limit 1");
  });

  it("validates the playing day range and returns null when unlinked or not found", () => {
    expect(compactBody).toContain(
      "if p_day_number is null or p_day_number < 1 or p_day_number > 14 then",
    );
    expect(compactBody).toContain("raise exception 'The playing day must be between 1 and 14'");
    expect(compactBody).toContain("using errcode = '22023'");
    expect(compactBody).toContain("if v_uid is null or p_tournament is null then return null;");
    expect(compactBody).toContain("if v_round_id is null then return null;");
  });

  it("returns only the player's own open, scoring or provisional round", () => {
    expect(compactBody).toContain("and cr.status in ('open', 'scoring', 'provisional')");
    expect(functionBody).not.toMatch(/'draft'|'final'/);
    expect(compactBody).toContain(
      "select cr.id, cr.status, cr.day_number, cr.play_date into v_round_id, v_status, v_day_number, v_play_date",
    );
  });

  it("returns only roundId, status, dayNumber and playDate, with no private fields", () => {
    const block = /return jsonb_build_object\(([\s\S]*?)\);/.exec(functionBody)?.[1] ?? "";
    const keys = [...block.matchAll(/'([A-Za-z]+)'/g)].map((match) => match[1]);

    expect(keys).toEqual(["roundId", "status", "dayNumber", "playDate"]);
    expect(block).toContain("'roundId', v_round_id");
    expect(block).toContain("'status', v_status");
    expect(block).toContain("'dayNumber', v_day_number");
    expect(block).toContain("'playDate', v_play_date");

    expect(bodyWithoutComments).not.toMatch(
      /\b(full_name|phone|email|birthdate|ngap_id|photo_path|photo_public_path|frozen_index|playing_handicap|payment_status|answers|gender)\b/i,
    );
    expect(bodyWithoutComments).not.toMatch(
      /\bp\.(full_name|phone|email|birthdate|ngap_id|photo_path|frozen_index|playing_handicap|payment_status|answers|gender)\b/i,
    );
    expect(functionBody).not.toMatch(/select\s+\*/i);
  });

  it("ends with a posture self-check for the function", () => {
    const selfCheck = sql.slice(sql.indexOf("-- Posture self-check"));

    expect(selfCheck).toContain("do $$");
    expect(selfCheck).toContain("to_regprocedure('public.player_active_round(uuid, smallint)')");
    expect(selfCheck).toContain("prosecdef");
    expect(selfCheck).toContain("proconfig");
    expect(selfCheck).toContain("search_path=%");
    expect(selfCheck).toContain("has_function_privilege('authenticated'");
    expect(selfCheck).toContain("has_function_privilege('anon'");
    expect(selfCheck.replace(/\s+/g, " ")).toContain(
      "if has_function_privilege('anon', v_fn::oid, 'execute') then raise exception 'anon must not be able to execute player_active_round';",
    );
  });

  it("has the matching Database function entry in src/lib/supabase/types.ts", () => {
    const types = readFileSync(join(process.cwd(), "src/lib/supabase/types.ts"), "utf8");
    expect(types).toMatch(
      /player_active_round:\s*\{\s*Args:\s*\{\s*p_tournament: string; p_day_number: number\s*\};?\s*Returns:\s*Json;?\s*\}/,
    );
    expect(types).toContain(FILE);
  });
});
