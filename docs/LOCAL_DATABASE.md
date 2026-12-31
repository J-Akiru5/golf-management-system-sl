# Local database replica

Local development and automated task work run against a local Supabase stack (Postgres 17, API,
Auth, Storage, Studio) in Docker, started from this repository's `supabase/` folder.

## Start and stop

```bash
supabase start      # Postgres on 127.0.0.1:54322, API on 127.0.0.1:54321, Studio on 127.0.0.1:54323
supabase status     # connection strings and local keys
supabase stop       # stop without deleting data
supabase stop --no-backup   # stop and drop the local volumes
```

State: 99 migrations applied from `supabase/migrations`, seeded with `supabase/seed.sql`
(one club row). Local data is disposable; never put real player data in a commit.

## Point a checkout at the local stack

```bash
node scripts/local-db.mjs local-env --dir <checkout> --force
```

It writes that checkout's `.env.local` (gitignored) with the local API URL, anon key and service
role key. The primary checkout keeps its remote `.env.local`; use `--dir` for worktrees.

`node scripts/local-db.mjs status` prints the stack health, migration count and a few row counts.

## Replica of the deployed database

The deployed project's host (`egfwfyznbndunqfqzxjx.supabase.co`, the URL in the Vercel production
env and in `.env.local`) returned NXDOMAIN on 31 December 2026. The project is paused or being
moved; the Supabase CLI account that lists projects showed only `mdm` and `syntaxure-labs`.

Until it resumes, the local stack is a **schema replica** (all migrations from `develop`) plus the
development seed — not a copy of the event data.

When the project is reachable again, copy its data into the local stack with:

```bash
# direct connection string for the remote project, e.g. from the Supabase dashboard
# postgresql://postgres:<password>@db.<ref>.supabase.co:5432/postgres
node scripts/local-db.mjs replicate --url "<remote-connection-string>"
# add --with-auth to also copy auth.users so player logins exist locally
```

`replicate` only reads the remote (schema + data dumps), resets the local stack from the repo
migrations without the seed, loads the remote rows, and prints the local counts. Dumps are kept in
`supabase/backups/` (gitignored) so the last replica can be restored again without the remote.

Notes:

- The checkout running `replicate` must contain every migration the remote has applied. Reconcile
  `origin/develop` first.
- `--with-auth` copies `auth.users` rows; passwords are hashes and local auth may still require a
  reset, but the rows let RLS tests resolve `players.user_id` links.
- Storage objects (photos, scorecard images) are not in Postgres; they live in Supabase Storage and
  need a separate export when the project resumes.
