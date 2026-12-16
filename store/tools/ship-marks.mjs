// Suite pass marks for the ship guard (roadmap 1.7). tools/ci-suites.mjs records each suite's result against the commit it ran
// on, but only when the tree was clean and HEAD did not move during the run, so a mark always means "this exact SHA passed".
// tools/ship.mjs refuses a live deploy unless every REQUIRED suite has a passing mark for HEAD.
// Marks live in the git common folder (<repo>/.git/oss-ship/pass/<sha>.json): shared by every worktree, never committed.
import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { isAbsolute, join, resolve } from "node:path";

// The suites a live deploy needs green on its SHA: the server walk, production's catalogue rules, the owner app, the owner's settings
// (and the open preview's lock on them), the go-live switches, the owner app and a purchase in a real browser. Add to this list, never take away (never weaken a gate).
export const REQUIRED = ["smoke-http", "test-live-scope+live", "test-shop-app", "test-owner-settings", "test-owner-settings+openall", "test-owner-settings+openitems", "test-golive", "e2e-shop-app", "e2e-buying", "test-orders-off",
  // the staff portal (2026-12-13): customers always get the public answers, staff get their own view with their own rights
  "test-portal", "test-portal+live", "e2e-portal", "e2e-portal+live",
  // local delivery (2026-12-16): an address past 25 km is refused (409) and a forged free delivery fee is refused
  "test-delivery"];

export const git = (repo, args) => { const r = spawnSync("git", args, { cwd: repo, encoding: "utf8" }); return { ok: r.status === 0, out: (r.stdout || "").trim(), err: (r.stderr || "").trim() }; };
export function marksDir(repo) {
  const c = git(repo, ["rev-parse", "--git-common-dir"]).out; if (!c) return null;
  return join(isAbsolute(c) ? c : resolve(repo, c), "oss-ship");
}
// the tree as git sees it, after the stat cache is refreshed (OneDrive and Windows can report clean over a dirty tree)
export function treeState(repo) {
  git(repo, ["update-index", "-q", "--really-refresh"]);
  const head = git(repo, ["rev-parse", "HEAD"]).out, dirty = git(repo, ["status", "--porcelain", "--untracked-files=all"]).out;
  return { head, clean: dirty === "", dirty: dirty ? dirty.split(/\r?\n/) : [] };
}
export function readPasses(repo, sha) {
  const d = marksDir(repo), f = d && join(d, "pass", sha + ".json");
  if (!f || !existsSync(f)) return {};
  try { return JSON.parse(readFileSync(f, "utf8")).suites || {}; } catch { return {}; }
}
// results: [[suite, exitCode], ...]. Recorded only for a clean tree whose HEAD is the one the run started on.
export function recordPasses(repo, start, results) {
  const now = treeState(repo);
  if (!start.clean || !now.clean || start.head !== now.head || !start.head) return { recorded: false, why: !start.clean || !now.clean ? "the tree had changes, so no pass mark" : "HEAD moved during the run, so no pass mark" };
  const d = marksDir(repo); mkdirSync(join(d, "pass"), { recursive: true });
  const f = join(d, "pass", start.head + ".json"), had = readPasses(repo, start.head), at = new Date().toISOString();
  for (const [t, code] of results) had[t] = { ok: code === 0, at };
  writeFileSync(f, JSON.stringify({ sha: start.head, suites: had }, null, 1));
  return { recorded: true, file: f };
}
