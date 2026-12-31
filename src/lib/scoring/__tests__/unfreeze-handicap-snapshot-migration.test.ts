import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

/**
 * There is no database in this repository, so the unfreeze migration is guarded as text. These tests
 * do not run SQL. They check that the file replaces only the guard body, that the guard now holds a
 * final round and nothing else, and that it says it has not been applied.
 */

const FILE = "20261115000500_unfreeze_last_minute_handicap.sql";
const sql = readFileSync(join(process.cwd(), "supabase", "migrations", FILE), "utf8");
const code = sql
  .split("\n")
  .filter((line) => !line.trimStart().startsWith("--"))
  .join("\n");

function functionBlock(name: string): string {
  const start = code.indexOf(`create or replace function public.${name}(`);
  if (start === -1) throw new Error(`public.${name} was not found`);
  const end = code.indexOf("$$;", start);
  if (end === -1) throw new Error(`The body of public.${name} was not closed`);
  return code.slice(start, end + 3);
}

const guard = functionBlock("handicap_snapshot_guard");

describe("the unfreeze migration header", () => {
  it("says it has not been applied and needs the owner by name", () => {
    const header = sql.slice(0, 1600);
    expect(header).toContain("NOT APPLIED");
    expect(header).toMatch(/owner must approve/i);
    expect(header).toMatch(/by name/i);
  });

  it("names the reason the desk needs it", () => {
    const header = sql.slice(0, 2400);
    expect(header).toContain("save_card_handicap_snapshot");
    expect(header).toMatch(/last-minute correction/i);
  });
});

describe("what the migration replaces", () => {
  it("replaces the guard and nothing else", () => {
    expect(
      [...code.matchAll(/create or replace function public\.(\w+)\(/g)].map((match) => match[1]),
    ).toEqual(["handicap_snapshot_guard"]);
    for (const forbidden of [
      /\balter\s+table\b/i,
      /\bdrop\b/i,
      /\bcreate\s+table\b/i,
      /\bcreate\s+trigger\b/i,
      /\bdisable\s+trigger\b/i,
      /\bcreate\s+policy\b/i,
      /\btruncate\b/i,
      /\bdelete\s+from\b/i,
      /\bupdate\s+public\./i,
      /\binsert\s+into\b/i,
    ]) {
      expect(code, String(forbidden)).not.toMatch(forbidden);
    }
  });

  it("holds only a final round", () => {
    expect(guard).toContain("r.status = 'final'");
    expect(guard).not.toContain("not in ('draft', 'open')");
    expect(guard).toContain("current_setting('teeline.allow_frozen_snapshot', true)");
    expect(guard).toContain(
      "raise exception 'A handicap snapshot is frozen once the round is final'",
    );
    expect(guard).toContain("using errcode = '23514'");
  });

  it("keeps the delete path and the return value", () => {
    expect(guard).toContain("if tg_op = 'DELETE' then");
    expect(guard).toContain("return old;");
    expect(guard).toContain("return new;");
  });

  it("stays a security definer with an empty search path", () => {
    expect(guard).toContain("security definer");
    expect(guard).toContain("set search_path = ''");
  });

  it("keeps the guard closed to clients", () => {
    expect(code).toContain(
      "revoke all on function public.handicap_snapshot_guard() from public, anon, authenticated;",
    );
    expect(code).not.toMatch(/grant execute [^;]*to (anon|public|authenticated)/i);
  });
});
