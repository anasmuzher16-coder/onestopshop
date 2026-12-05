// The ship guard and the remote-SQL wrapper (roadmap 1.7), node only. Never deploys and never touches the live database:
// tools/ship.mjs runs only with --check, against a throwaway git repo built here (its own bare "origin"), and
// tools/d1-remote.mjs runs only in refusal cases or with --dry-run.
//   node store/tools/test-ship.mjs      (npm run test:ship)
import { spawnSync } from "node:child_process";
import { mkdtempSync, mkdirSync, writeFileSync, rmSync, readdirSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { REQUIRED, treeState, recordPasses, marksDir } from "./ship-marks.mjs";

let n = 0, f = 0; const ok = (c, msg, extra = "") => { n++; if (!c) { f++; console.log("FAIL", msg, extra); } };
const TOOLS = fileURLToPath(new URL("./", import.meta.url)), REPO = fileURLToPath(new URL("../../", import.meta.url));
const run = (cmd, args, cwd) => { const r = spawnSync(cmd, args, { cwd, encoding: "utf8" }); return { code: r.status, out: (r.stdout || "") + (r.stderr || "") }; };
const git = (cwd, ...a) => run("git", ["-c", "user.name=test", "-c", "user.email=test@shop.test", "-c", "commit.gpgsign=false", ...a], cwd);
const ship = (repo, ...extra) => run(process.execPath, [join(TOOLS, "ship.mjs"), "--check", "--no-unit", "--repo", repo, ...extra], repo);

const tmp = mkdtempSync(join(tmpdir(), "oss-ship-test-")), origin = join(tmp, "origin.git"), work = join(tmp, "work");
try {
  run("git", ["init", "-q", "--bare", "-b", "shop-quality", origin], tmp);
  run("git", ["clone", "-q", origin, work], tmp);
  mkdirSync(join(work, "store", "src"), { recursive: true });
  writeFileSync(join(work, "store", "src", "img-versions.json"), JSON.stringify({ a: 1, b: 2, c: 3 }));
  writeFileSync(join(work, "README"), "shop\n");
  git(work, "checkout", "-q", "-b", "shop-quality"); git(work, "add", "README", "store/src/img-versions.json"); git(work, "commit", "-q", "-m", "first"); git(work, "push", "-q", "origin", "shop-quality");

  // wrong branch, everything else fine
  git(work, "checkout", "-q", "-b", "fleet/other");
  let r = ship(work);
  ok(r.code === 1 && /NO +wrong branch: on "fleet\/other"/.test(r.out) && /REFUSED/.test(r.out), "refuses a branch other than shop-quality", r.out);
  git(work, "checkout", "-q", "shop-quality");

  // a dirty tree: an edited file, then a new untracked file (it would be deployed too)
  writeFileSync(join(work, "README"), "shop, edited\n");
  r = ship(work); ok(r.code === 1 && /NO +the tree is not clean \(1 change\)/.test(r.out) && /README/.test(r.out), "refuses an edited tracked file", r.out);
  git(work, "checkout", "-q", "--", "README");
  writeFileSync(join(work, "stray.js"), "x");
  r = ship(work); ok(r.code === 1 && /NO +the tree is not clean/.test(r.out) && /stray\.js/.test(r.out), "refuses an untracked file", r.out);
  rmSync(join(work, "stray.js"));

  // a commit not pushed
  writeFileSync(join(work, "README"), "shop 2\n"); git(work, "commit", "-q", "-am", "second");
  r = ship(work); ok(r.code === 1 && /NO +HEAD \w{7} is not origin\/shop-quality/.test(r.out), "refuses a HEAD that is not on origin", r.out);
  // breaker 2026-12-04: a local branch named "origin/shop-quality" must not stand in for the remote
  git(work, "branch", "origin/shop-quality", "HEAD");
  r = ship(work); ok(r.code === 1 && /NO +HEAD \w{7} is not origin\/shop-quality/.test(r.out), "a local branch called origin/shop-quality does not fool the pushed check", r.out);
  git(work, "branch", "-d", "origin/shop-quality");
  git(work, "push", "-q", "origin", "shop-quality");

  // pushed and clean, but no suite has passed on this SHA
  r = ship(work); ok(r.code === 1 && new RegExp(`NO +suites not passed on \\w{7}: ${REQUIRED.join(", ").replace(/\+/g, "\\+")}`).test(r.out), "refuses a SHA with no pass marks, naming every missing suite", r.out);
  ok(/ok +on shop-quality/.test(r.out) && /ok +the tree is clean/.test(r.out) && /ok +HEAD \w{7} is origin\/shop-quality/.test(r.out), "the other checks say ok", r.out);

  // marks: a run on a dirty tree writes none; a failed suite does not count; all required passing makes it READY
  const head = treeState(work).head;
  writeFileSync(join(work, "stray.js"), "x");
  const dirtyStart = treeState(work); ok(recordPasses(work, dirtyStart, REQUIRED.map(s => [s, 0])).recorded === false, "no pass marks from a run on a dirty tree"); rmSync(join(work, "stray.js"));
  const start = treeState(work);
  ok(recordPasses(work, start, REQUIRED.map((s, i) => [s, i === 0 ? 1 : 0])).recorded, "marks are written for a clean run");
  r = ship(work); ok(r.code === 1 && new RegExp(`suites not passed on \\w{7}: ${REQUIRED[0]} \\(run`).test(r.out), "a failed suite still blocks", r.out);
  recordPasses(work, start, [[REQUIRED[0], 0]]);
  r = ship(work); ok(r.code === 0 && /READY: \w{7} may ship\. --check given, so nothing was deployed\./.test(r.out), "all required suites passed: READY, and --check deploys nothing", r.out);
  ok(readdirSync(join(marksDir(work), "pass")).includes(head + ".json"), "the marks are keyed by the full SHA in the git folder");

  // a tree with fewer photos than the last shipped one would roll photos back
  writeFileSync(join(marksDir(work), "shipped.log"), `2026-12-01T00:00:00Z sha=${"0".repeat(40)} photos=5\n`);
  r = ship(work); ok(r.code === 1 && /NO +the photo list has 3 entries, fewer than the 5 last shipped/.test(r.out), "refuses a photo list smaller than the last shipped", r.out);
} finally { rmSync(tmp, { recursive: true, force: true }); }

// the remote-SQL wrapper: refusals, then one allowed file with --dry-run (never a real run)
const d1 = (...a) => run(process.execPath, [join(TOOLS, "d1-remote.mjs"), ...a], REPO);
let r = d1("store/seed/seed.sql"); ok(r.code === 1 && /REFUSED: seed\/seed\.sql is under store\/seed\//.test(r.out), "refuses store/seed/seed.sql", r.out);
r = d1("store/seed/seed.sql", "--dry-run"); ok(r.code === 1 && /REFUSED/.test(r.out), "refuses seed/ even with --dry-run", r.out);
const out = readdirSync(join(REPO, "store", "catalog", "out")).find(x => x.endsWith(".sql"));
r = d1(`store/catalog/out/${out}`); ok(r.code === 1 && /is under store\/catalog\/out\//.test(r.out), "refuses generated catalogue SQL in catalog/out/", r.out);
r = d1("STORE/Catalog/OUT/" + out); ok(r.code === 1 && /REFUSED/.test(r.out), "refuses catalog/out/ however the path is cased", r.out);
r = d1(`store/catalog/live/../out/${out}`); ok(r.code === 1 && /catalog\/out\//.test(r.out), "refuses a path that climbs into catalog/out/", r.out);
r = d1("package.json"); ok(r.code === 1 && /outside store\//.test(r.out), "refuses a file outside store/", r.out);
r = d1("store/wrangler.jsonc"); ok(r.code === 1 && /not a \.sql file/.test(r.out), "refuses a file that is not .sql", r.out);
r = d1("store/migrations/0001_init.sql", "--dry-run"); ok(r.code === 1 && /not in store\/catalog\/live\//.test(r.out), "refuses anything outside catalog/live/, migrations included", r.out);
r = d1("store/catalog/live/no-such-file.sql"); ok(r.code === 1 && /not a file/.test(r.out), "refuses a missing file", r.out);
r = d1(); ok(r.code === 1 && /name one \.sql file/.test(r.out), "refuses no file at all", r.out);
const live = readdirSync(join(REPO, "store", "catalog", "live")).find(x => x.endsWith(".sql"));
r = d1(`store/catalog/live/${live}`, "--dry-run"); ok(r.code === 0 && /OK: catalog\/live\/.+ may run\. --dry-run given, so nothing was run\./.test(r.out) && /--remote --file/.test(r.out), "a catalog/live file passes the check; --dry-run runs nothing", r.out);

console.log(f ? `FAILED ${f} of ${n}` : `PASS ${n}/${n}`); process.exit(f ? 1 : 0);
