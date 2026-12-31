// Local-only QA: demo mode (no Supabase) served from the qa-develop worktree on port 3011.
const path = require("node:path");
process.chdir(path.join(__dirname, "..", ".worktrees", "qa-develop"));
process.env.NEXT_PUBLIC_SUPABASE_URL = "";
process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = "";
process.argv = [process.argv[0], "next", "dev", "-p", "3011"];
require(path.join(process.cwd(), "node_modules", "next", "dist", "bin", "next"));
