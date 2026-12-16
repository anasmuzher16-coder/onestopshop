// The only way to deploy the live shop (roadmap 1.7; adversary.md risk 3: a deploy from a stale worktree rolls the shop back).
//   npm run ship              check everything, then `wrangler deploy --env live` from store/
//   npm run ship -- --check   check everything, deploy nothing (prints what it would do)
// It refuses unless ALL of these hold, and names every one that fails:
//   1. the branch is shop-quality
//   2. the tree is clean after `git update-index --really-refresh` (untracked files count: they would be deployed too)
//   3. HEAD is exactly origin/shop-quality (fetched now), so what goes live is what everyone can see
//   4. every suite in tools/ship-marks.mjs REQUIRED passed on this SHA (marks written by tools/ci-suites.mjs on a clean tree)
//   5. the node-only unit suites (tools/test-alerts.mjs, tools/test-promise.mjs, tools/test-ledger.mjs) pass now
//   6. the photo list (src/img-versions.json) has at least as many entries as the last shipped one
// A deploy that went through is logged with its SHA and photo count in <repo>/.git/oss-ship/shipped.log.
// Deploying is the owner's call: this script never runs on its own, and agents never run it without --check.
import { spawnSync } from "node:child_process";
import { appendFileSync, existsSync, readFileSync, mkdirSync } from "node:fs";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { REQUIRED, git, marksDir, readPasses, treeState } from "./ship-marks.mjs";

const args = process.argv.slice(2), opt = n => { const i = args.indexOf(n); return i >= 0 ? args[i + 1] : null; };
// --repo (another tree) is for the guard's own test and only works with --check: a real deploy is always this script's own tree
const CHECK = args.includes("--check"), REPO = resolve((CHECK && opt("--repo")) || fileURLToPath(new URL("../..", import.meta.url)));
// --no-fetch and --no-unit exist for the guard's own test and only work with --check: a real deploy always fetches and runs the units
const BRANCH = "shop-quality", NO_FETCH = CHECK && args.includes("--no-fetch"), NO_UNIT = CHECK && args.includes("--no-unit");
const STORE = join(REPO, "store");
const fail = [], ok = [];
const check = (pass, good, bad) => (pass ? ok : fail).push(pass ? good : bad);

const branch = git(REPO, ["rev-parse", "--abbrev-ref", "HEAD"]).out;
check(branch === BRANCH, `on ${BRANCH}`, `wrong branch: on "${branch || "?"}", live ships only from ${BRANCH}`);
const tree = treeState(REPO);
check(tree.clean, "the tree is clean", `the tree is not clean (${tree.dirty.length} change${tree.dirty.length === 1 ? "" : "s"}): ${tree.dirty.slice(0, 5).join(" | ")}${tree.dirty.length > 5 ? " ..." : ""}`);
if (!NO_FETCH) { const f = git(REPO, ["fetch", "-q", "origin", BRANCH]); if (!f.ok) fail.push(`could not fetch origin/${BRANCH}: ${f.err.slice(0, 160)}`); }
// the remote's own answer (ls-remote), never a ref name a local branch called "origin/shop-quality" could shadow
const remote = NO_FETCH ? git(REPO, ["rev-parse", "--verify", "-q", `refs/remotes/origin/${BRANCH}`]).out : (git(REPO, ["ls-remote", "origin", `refs/heads/${BRANCH}`]).out.split(/\s+/)[0] || "");
check(!!tree.head && tree.head === remote, `HEAD ${tree.head.slice(0, 7)} is origin/${BRANCH}`, `HEAD ${tree.head.slice(0, 7) || "?"} is not origin/${BRANCH} (${remote.slice(0, 7) || "missing"}): push first, or pull`);
// ignored files under store/public are invisible to the clean check but wrangler uploads them: none allowed
const ignored = git(REPO, ["status", "--porcelain", "--ignored", "--untracked-files=all", "--", "store/public"]).out.split(/\r?\n/).filter(l => l.startsWith("!!"));
check(!ignored.length, "no ignored files in store/public", `ignored files in store/public would be uploaded: ${ignored.slice(0, 5).map(l => l.slice(3)).join(" | ")}`);
const passes = readPasses(REPO, tree.head), missing = REQUIRED.filter(s => !(passes[s] && passes[s].ok));
check(!missing.length, `all ${REQUIRED.length} required suites passed on ${tree.head.slice(0, 7)}`, `suites not passed on ${tree.head.slice(0, 7) || "this SHA"}: ${missing.join(", ")} (run: node store/tools/ci-suites.mjs ${missing.join(" ")})`);
if (!NO_UNIT) for (const t of ["test-alerts", "test-promise", "test-ledger"]) {
  const u = spawnSync(process.execPath, ["--experimental-sqlite", "--no-warnings", join(STORE, "tools", t + ".mjs")], { cwd: REPO, encoding: "utf8" });
  check(u.status === 0, `${t} passes`, `${t} fails: ${(u.stdout + u.stderr).split(/\r?\n/).filter(l => /FAIL/.test(l)).slice(0, 3).join(" | ") || "exit " + u.status}`);
}
const dir = marksDir(REPO), log = dir && join(dir, "shipped.log");
const photos = (() => { try { return Object.keys(JSON.parse(readFileSync(join(STORE, "src", "img-versions.json"), "utf8"))).length; } catch { return -1; } })();
const last = log && existsSync(log) ? +((readFileSync(log, "utf8").trim().split(/\r?\n/).pop() || "").match(/photos=(\d+)/) || [])[1] || 0 : 0;
check(photos >= last && photos >= 0, `photo list ${photos} >= last shipped ${last}`, `the photo list has ${photos} entries, fewer than the ${last} last shipped: this tree would roll photos back`);

for (const l of ok) console.log("  ok    " + l);
for (const l of fail) console.log("  NO    " + l);
if (fail.length) { console.log(`REFUSED: ${fail.length} check${fail.length === 1 ? "" : "s"} failed. Nothing was deployed.`); process.exit(1); }
if (CHECK) { console.log(`READY: ${tree.head.slice(0, 7)} may ship. --check given, so nothing was deployed.`); process.exit(0); }
const npx = process.platform === "win32" ? "npx.cmd" : "npx";
const d = spawnSync(npx, ["wrangler", "deploy", "--env", "live"], { cwd: STORE, stdio: "inherit", shell: process.platform === "win32" });
if (d.status !== 0) { console.log("DEPLOY FAILED: wrangler exited " + d.status); process.exit(1); }
mkdirSync(dir, { recursive: true });
appendFileSync(log, `${new Date().toISOString()} sha=${tree.head} photos=${photos}\n`);
console.log(`SHIPPED ${tree.head.slice(0, 7)} (photos=${photos}), logged in ${log}`);
