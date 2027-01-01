#!/usr/bin/env node
/**
 * Local Supabase replica helper.
 *
 * Commands:
 *   node scripts/local-db.mjs status
 *   node scripts/local-db.mjs local-env [--dir <path>] [--force]
 *   node scripts/local-db.mjs replicate --url <remote-postgres-url> [--with-auth]
 *
 * `replicate` copies the remote project's public data into the local stack so local work runs on
 * the same rows the deployed app has. It needs a direct Postgres connection string for the remote
 * project, which only exists once that project is reachable (the Supabase project in
 * NEXT_PUBLIC_SUPABASE_URL was NXDOMAIN on 31 Dec 2026 and resumes later).
 *
 * It never writes to the remote database: every remote call is a dump (read-only).
 */
import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const CONTAINER = "supabase_db_golf-management-system-sl";

function quoteArg(value) {
  const text = String(value);
  return /[\s"]/.test(text) ? `"${text.replace(/"/g, '\\"')}"` : text;
}

function run(command, args, options = {}) {
  // `supabase` on Windows is a .ps1 shim, so it needs a shell; Docker resolves to docker.exe and
  // runs directly, which keeps psql's SQL quoting intact.
  const useShell = process.platform === "win32" && command === "supabase";
  const spawnArgs = useShell ? [[command, ...args.map(quoteArg)].join(" ")] : [command, ...args];
  const result = spawnSync(spawnArgs[0], spawnArgs.slice(1), {
    encoding: "utf8",
    stdio: options.input === undefined ? ["ignore", "pipe", "pipe"] : ["pipe", "pipe", "pipe"],
    input: options.input,
    shell: useShell,
  });
  if (result.status !== 0) {
    const detail = (result.stderr || result.stdout || "").trim();
    const spawnError = result.error?.message ? ` (${result.error.message})` : "";
    throw new Error(
      `${command} ${args.join(" ")} failed (${result.status})${spawnError}: ${detail.slice(0, 800)}`,
    );
  }
  return (result.stdout ?? "").trim();
}

function submit(command, args, input) {
  const result = spawnSync(command, args, {
    input,
    encoding: "utf8",
    stdio: ["pipe", "pipe", "pipe"],
  });
  if (result.status !== 0) {
    throw new Error((result.stderr || "").trim().slice(0, 800));
  }
}

function supabaseStatus() {
  return JSON.parse(run("supabase", ["status", "--output", "json"]));
}

function query(sql) {
  return run("docker", [
    "exec",
    CONTAINER,
    "psql",
    "-U",
    "postgres",
    "-d",
    "postgres",
    "-Atc",
    sql,
  ]);
}

function commandStatus() {
  const status = supabaseStatus();
  console.log(
    JSON.stringify(
      {
        localDb: status.DB_URL,
        api: status.REST_URL,
        studio: status.STUDIO_URL,
        tables: Number(query("select count(*) from information_schema.tables where table_schema='public'")),
        migrations: Number(query("select count(*) from supabase_migrations.schema_migrations")),
        clubs: Number(query("select count(*) from public.clubs")),
        tournaments: Number(query("select count(*) from public.tournaments")),
        registrations: Number(query("select count(*) from public.registrations")),
      },
      null,
      1,
    ),
  );
}

function commandLocalEnv(args) {
  const dirIndex = args.indexOf("--dir");
  const dir = dirIndex >= 0 ? args[dirIndex + 1] : process.cwd();
  const force = args.includes("--force");
  const target = join(dir, ".env.local");
  if (existsSync(target) && !force) {
    throw new Error(`${target} already exists; pass --force to overwrite it with the local stack values`);
  }
  const status = supabaseStatus();
  const anon = status.ANON_KEY ?? status.PUBLISHABLE_KEY;
  const service = status.SERVICE_ROLE_KEY ?? status.SECRET_KEY;
  if (!anon || !service) throw new Error("The local stack is not running. Start it with `supabase start`.");
  writeFileSync(
    target,
    [
      `# Local Supabase stack, written by scripts/local-db.mjs. Never commit this file.`,
      `NEXT_PUBLIC_SUPABASE_URL=${status.API_URL}`,
      `NEXT_PUBLIC_SUPABASE_ANON_KEY=${anon}`,
      `SUPABASE_SERVICE_ROLE_KEY=${service}`,
      "",
    ].join("\n"),
    "utf8",
  );
  console.log(`wrote ${target}`);
}

function commandReplicate(args) {
  const urlIndex = args.indexOf("--url");
  const url = urlIndex >= 0 ? args[urlIndex + 1] : process.env.REMOTE_DB_URL;
  if (!url || !/^postgres(ql)?:\/\//.test(url)) {
    throw new Error(
      "Pass --url <remote postgres connection string> (or set REMOTE_DB_URL). It is only available when the Supabase project is reachable.",
    );
  }
  const withAuth = args.includes("--with-auth");
  const backups = join(process.cwd(), "supabase", "backups");
  mkdirSync(backups, { recursive: true });
  const stamp = new Date().toISOString().replace(/[:.]/g, "-");
  const fullPath = join(backups, `remote-${stamp}-public.sql`);
  const dataPath = join(backups, `remote-${stamp}-public-data.sql`);

  console.log("Dumping remote public schema and data (read-only on the remote)...");
  run("supabase", ["db", "dump", "--db-url", url, "--schema", "public", "-f", fullPath]);
  console.log("Dumping remote public data only...");
  run("supabase", [
    "db",
    "dump",
    "--db-url",
    url,
    "--schema",
    "public",
    "--data-only",
    "--use-copy",
    "-f",
    dataPath,
  ]);

  console.log("Resetting the local stack from the repository migrations (no seed)...");
  run("supabase", ["db", "reset", "--no-seed"]);

  console.log("Loading the remote rows into the local database...");
  submit(
    "docker",
    ["exec", "-i", CONTAINER, "psql", "-U", "postgres", "-d", "postgres", "-v", "ON_ERROR_STOP=1", "-q"],
    readFileSync(dataPath, "utf8"),
  );

  if (withAuth) {
    const authPath = join(backups, `remote-${stamp}-auth-data.sql`);
    console.log("Dumping and loading the remote auth users...");
    run("supabase", [
      "db",
      "dump",
      "--db-url",
      url,
      "--schema",
      "auth",
      "--data-only",
      "--use-copy",
      "-f",
      authPath,
    ]);
    submit(
      "docker",
      ["exec", "-i", CONTAINER, "psql", "-U", "postgres", "-d", "postgres", "-v", "ON_ERROR_STOP=1", "-q"],
      readFileSync(authPath, "utf8"),
    );
  }

  console.log("Loaded. Local counts now:");
  commandStatus();
  console.log(`Backups kept in ${backups}`);
}

const [command, ...rest] = process.argv.slice(2);
try {
  if (command === "status") commandStatus();
  else if (command === "local-env") commandLocalEnv(rest);
  else if (command === "replicate") commandReplicate(rest);
  else {
    console.log("Usage: node scripts/local-db.mjs status | local-env [--dir path] [--force] | replicate --url <remote-db-url> [--with-auth]");
    process.exitCode = 1;
  }
} catch (error) {
  console.error(error instanceof Error ? error.message : String(error));
  process.exitCode = 1;
}
