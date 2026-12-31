import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

/**
 * The player scorecard intake migration is approved for the local database only and is not on the
 * live project yet, so the guard is text-based. These checks pin the additive table, the read-only
 * RLS posture, the three security definer RPCs and the rules that keep a personal card out of
 * official scoring.
 */

const FILE = "20261231000000_player_scorecards.sql";

const sql = readFileSync(join(process.cwd(), "supabase/migrations", FILE), "utf8");

const FUNCTIONS = [
  "player_submit_scorecard",
  "player_own_scorecards",
  "decide_player_scorecard",
] as const;

function functionMarker(name: string): string {
  return `create or replace function public.${name}(`;
}

/** One function, from its `create` line to the line before the next function, grants included. */
function section(name: string): string {
  const start = sql.indexOf(functionMarker(name));
  expect(start, `${name} is missing from the migration`).toBeGreaterThan(-1);

  const later = FUNCTIONS.map((other) => sql.indexOf(functionMarker(other))).filter(
    (index) => index > start,
  );
  const end = later.length > 0 ? Math.min(...later) : sql.length;
  return sql.slice(start, end);
}

describe("player scorecards migration", () => {
  it("is marked approved by name and names the migrations it depends on", () => {
    const header = sql.slice(0, sql.indexOf("-- 1. Table"));

    expect(header).toContain("APPROVED by the owner on 31 December 2026 by name");
    expect(header).toContain(FILE);
    expect(header).toContain("20261035000000_scoring_schema.sql");
    expect(header).toContain("20261023000000_player_portal.sql");
    expect(header).toContain("ADDITIVE");
  });

  it("creates only the player_scorecards table", () => {
    const tables = sql.match(/create table\s+[a-z_.]+/gi) ?? [];
    expect(tables).toEqual(["create table public.player_scorecards"]);
  });

  it("carries the columns, checks, unique keys and foreign keys from the design", () => {
    expect(sql).toContain("status text not null default 'pending'");
    expect(sql).toMatch(/status in \('pending', 'accepted', 'rejected', 'superseded'\)/);
    expect(sql).toContain(
      "capture_key text not null check (btrim(capture_key) <> '' and char_length(capture_key) <= 80)",
    );
    expect(sql).toContain(
      "holes jsonb not null check (jsonb_typeof(holes) = 'array' and jsonb_array_length(holes) > 0)",
    );
    expect(sql).toContain(
      "written_total smallint check (written_total is null or written_total > 0)",
    );
    expect(sql).toContain("unique (id, club_id)");
    expect(sql).toContain("unique (player_id, capture_key)");
    expect(sql).toContain("unique (round_id, player_id, revision)");
    expect(sql).toMatch(
      /foreign key \(accepted_scorecard_id, club_id\)\s+references public\.scorecards \(id, club_id\) on delete set null \(accepted_scorecard_id\)/,
    );
    expect(sql).toContain("constraint player_scorecards_state check");
    expect(sql).toMatch(
      /status = 'accepted' and decided_by is not null and decided_at is not null\s+and accepted_scorecard_id is not null and decision_reason is null/,
    );
    expect(sql).toMatch(
      /status = 'rejected' and decided_by is not null and decided_at is not null\s+and decision_reason is not null and length\(btrim\(decision_reason\)\) >= 3\s+and accepted_scorecard_id is null/,
    );
    expect(sql).toMatch(/status = 'superseded' and decided_by is null and decided_at is null/);
  });

  it("enables RLS with own-read and staff-read select policies and no write policy", () => {
    expect(sql).toContain("alter table public.player_scorecards enable row level security;");

    const policies =
      sql.match(/create policy [\s\S]*?on public\.player_scorecards[\s\S]*?;/g) ?? [];
    expect(policies).toHaveLength(2);

    for (const policy of policies) {
      expect(policy).toContain("for select to authenticated");
      expect(policy).not.toMatch(/for (insert|update|delete|all)/);
    }

    expect(policies[0]).toContain("player_scorecards_own_read");
    expect(policies[0]).toContain("player_id = public.current_player_id()");
    expect(policies[1]).toContain("player_scorecards_staff_read");
    expect(policies[1]).toMatch(
      /public\.has_club_role\(club_id, array\['owner', 'organizer', 'desk'\]\)/,
    );

    expect(sql).toContain(
      "revoke all on table public.player_scorecards from public, anon, authenticated;",
    );
    expect(sql).toContain("grant select on table public.player_scorecards to authenticated;");
    expect(sql).not.toMatch(
      /grant (insert|update|delete|all)[^;]*on table public\.player_scorecards/i,
    );
  });

  it("creates exactly the three player scorecard functions", () => {
    const created = [...sql.matchAll(/create or replace function public\.(\w+)\(/g)].map(
      (match) => match[1],
    );
    expect(created).toEqual([...FUNCTIONS]);
  });

  it.each(FUNCTIONS)("%s is security definer and executable only by authenticated", (name) => {
    const body = section(name);

    expect(body).toContain("security definer");
    expect(body).toContain("set search_path = ''");
    expect(body).toMatch(/revoke all on function public\.\w+\([\s\S]*?from public, anon;/);
    expect(body).toMatch(/grant execute on function public\.\w+\([\s\S]*?to authenticated;/);
  });

  it("declares the signatures and defaults from the design", () => {
    expect(section("player_submit_scorecard")).toMatch(
      /create or replace function public\.player_submit_scorecard\(\s*p_round uuid,\s*p_capture_key text,\s*p_holes jsonb,\s*p_written_total smallint default null\s*\)\s*returns jsonb/,
    );
    expect(section("player_own_scorecards")).toMatch(
      /create or replace function public\.player_own_scorecards\(\)\s*returns jsonb\s*language sql\s*stable/,
    );
    expect(section("decide_player_scorecard")).toMatch(
      /create or replace function public\.decide_player_scorecard\(\s*p_submission uuid,\s*p_decision text,\s*p_reason text default null,\s*p_scorecard uuid default null\s*\)\s*returns void/,
    );
  });

  it("submit resolves the player only from the signed-in account", () => {
    const body = section("player_submit_scorecard");

    expect(body).toContain("v_uid uuid := (select auth.uid())");
    expect(body).toMatch(/from public\.players p\s+where p\.user_id = v_uid/);
    expect(body).not.toMatch(/p_player\b|p_registration\b|p_club\b/);
  });

  it("submit requires an active entry and an open round", () => {
    const body = section("player_submit_scorecard");

    expect(body).toMatch(/from public\.round_entries re\s+join public\.registrations reg/);
    expect(body).toContain("re.status = 'active'");
    expect(body).toContain("reg.player_id = v_player");
    expect(body).toContain("v_status not in ('open', 'scoring', 'provisional')");
    expect(body).toContain("'The round is not accepting scorecards'");
  });

  it("submit validates the card shape and hole rules", () => {
    const body = section("player_submit_scorecard");

    expect(body).toContain("char_length(p_capture_key) > 80");
    expect(body).toContain(
      "not (v_entry ? 'hole') or not (v_entry ? 'strokes') or not (v_entry ? 'pickedUp')",
    );
    expect(body).toContain("v_seen");
    expect(body).toContain("v_hole = any(v_seen)");
    expect(body).toMatch(
      /from public\.holes h\s+where h\.course_id = v_course and h\.club_id = v_club and h\.number = v_hole/,
    );
    expect(body).toContain("v_strokes < v_stroke_min or v_strokes > v_stroke_max");
    expect(body).toContain("v_picked_up");
    expect(body).toContain("'A picked-up hole has no stroke count'");
  });

  it("submit is idempotent and guards key reuse, supersession and the revision cap", () => {
    const body = section("player_submit_scorecard");

    expect(body).toMatch(
      /from public\.player_scorecards ps\s+where ps\.player_id = v_player and ps\.capture_key = p_capture_key/,
    );
    expect(body).toContain("'id', v_existing");
    expect(body).toContain("'status', v_existing_status");
    expect(body).toContain("'revision', v_existing_revision");
    expect(body).toContain("capture_key_reused");
    expect(body).toContain("using errcode = '23505'");
    expect(body).toMatch(
      /set status = 'superseded'\s+where round_id = p_round and player_id = v_player and status = 'pending'/,
    );
    expect(body).toContain("coalesce(max(ps.revision), 0)");
    expect(body).toContain("v_max_revision >= 10");
    expect(body).toContain("'revision_cap_reached");

    expect(body).toContain("insert into public.scoring_audit");
    expect(body).toContain("'player_scorecard'");
    expect(body).toContain("'submitted'");
    expect(body).toMatch(
      /return jsonb_build_object\('id', v_id, 'status', 'pending', 'revision', v_revision\)/,
    );
  });

  it("own scorecards is scoped to current_player_id and returns the latest revision per round", () => {
    const body = section("player_own_scorecards");

    expect(body).toContain("where ps.player_id = (select public.current_player_id())");
    expect(body).toContain("distinct on (ps.round_id)");
    expect(body).toContain("order by ps.round_id, ps.revision desc");
    expect(body).not.toMatch(/p_player|p_user|p_id/);
  });

  it("decision is staff-only, locked and only moves a pending row", () => {
    const body = section("decide_player_scorecard");

    expect(body).toMatch(/public\.has_club_role\(v_club, array\['owner', 'organizer', 'desk'\]\)/);
    expect(body).toContain("'owner'");
    expect(body).toContain("'organizer'");
    expect(body).toContain("'desk'");
    expect(body).toContain("using errcode = '42501'");
    expect(body).toContain("for update;");
    expect(body).toContain("v_status <> 'pending'");
    expect(body).toContain("p_decision not in ('accepted', 'rejected')");
  });

  it("rejection needs a reason and acceptance links an approved same-player desk card", () => {
    const body = section("decide_player_scorecard");

    expect(body).toContain("char_length(v_reason) < 3");
    expect(body).toContain("'A rejection needs a reason of at least 3 characters'");
    expect(body).toMatch(/from public\.scorecards s\s+where s\.id = p_scorecard/);
    expect(body).toContain("s.club_id = v_club");
    expect(body).toContain("s.round_id = v_round");
    expect(body).toContain("s.player_id = v_player");
    expect(body).toContain("s.status = 'approved'");
    expect(body).toContain("accepted_scorecard_id = p_scorecard");
    expect(body).toContain("insert into public.scoring_audit");
    expect(body).toContain("'accepted'");
    expect(body).toContain("'rejected'");
  });

  it("is additive and never writes official scoring tables", () => {
    expect(sql).not.toMatch(/\bdrop (table|column|policy|function|index|trigger|type|schema)\b/i);
    expect(sql).not.toMatch(/\bdelete from\b/i);
    expect(sql).not.toMatch(/\btruncate\b/i);
    expect(sql).not.toMatch(/storage\.(buckets|objects)/i);
    expect(sql).not.toMatch(
      /\b(insert into|update|delete from)\s+public\.(scorecards|scorecard_entries|approved_hole_scores|round_results|round_publications)\b/i,
    );

    const altered = sql.match(/alter table\s+[a-z_.]+/gi) ?? [];
    expect(altered).toEqual(["alter table public.player_scorecards"]);
  });

  it("ends with a posture self-check for the table, policies and functions", () => {
    const selfCheck = sql.slice(sql.indexOf("-- 6. Posture self-check"));
    expect(selfCheck).toContain("do $$");
    expect(selfCheck).toContain("public.player_submit_scorecard(uuid, text, jsonb, smallint)");
    expect(selfCheck).toContain("public.player_own_scorecards()");
    expect(selfCheck).toContain("public.decide_player_scorecard(uuid, text, text, uuid)");
    expect(selfCheck).toContain("relrowsecurity");
    expect(selfCheck).toContain("prosecdef");
  });
});
