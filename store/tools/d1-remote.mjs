// The only way to run a SQL file against the live database (roadmap 1.7; adversary.md risk 4).
//   npm run d1-remote -- store/catalog/live/<file>.sql            runs it with `wrangler d1 execute onestopshop --remote --file`
//   npm run d1-remote -- store/catalog/live/<file>.sql --dry-run  checks the file, prints the command, runs nothing
// Refuses anything under store/seed/ (seed.sql starts by deleting every order and product) and store/catalog/out/ (generated
// catalogue SQL rewrites photos and labels the owner already approved), anything outside store/catalog/live/, anything that is not an existing .sql file, and any
// path outside the repo. Before a real run it prints the database's current Time Travel bookmark, so the change can be undone
// (`wrangler d1 time-travel restore onestopshop --bookmark <it>`). Writing to the live database is the owner's call.
import { spawnSync } from "node:child_process";
import { existsSync, realpathSync, statSync } from "node:fs";
import { relative, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";

const args = process.argv.slice(2), DRY = args.includes("--dry-run"), file = args.find(a => !a.startsWith("--"));
const REPO = resolve(fileURLToPath(new URL("../..", import.meta.url))), STORE = resolve(REPO, "store");
const refuse = why => { console.log("REFUSED: " + why + " Nothing was run."); process.exit(1); };
if (!file) refuse("name one .sql file.");
const abs = resolve(process.cwd(), file);
if (!existsSync(abs) || !statSync(abs).isFile()) refuse(`${file} is not a file.`);
const real = realpathSync(abs), rel = relative(realpathSync(STORE), real).split(sep).join("/");
if (rel.startsWith("..") || /^[a-z]:/i.test(rel)) refuse(`${file} is outside store/.`);
if (!/\.sql$/i.test(real)) refuse(`${file} is not a .sql file.`);
const low = rel.toLowerCase();
if (low === "seed" || low.startsWith("seed/")) refuse(`${rel} is under store/seed/: seed files wipe orders and products. They are for local databases only.`);
if (low.startsWith("catalog/out/")) refuse(`${rel} is under store/catalog/out/: generated catalogue SQL overwrites approved photos and labels. Write a guarded file in store/catalog/live/ instead.`);
// only hand-written, guarded live files run here (migrations go through `wrangler d1 migrations apply`, which tracks them)
if (!low.startsWith("catalog/live/")) refuse(`${rel} is not in store/catalog/live/: only guarded live files run against the live database.`);

const npx = process.platform === "win32" ? "npx.cmd" : "npx", sh = process.platform === "win32";
const cmd = ["wrangler", "d1", "execute", "onestopshop", "--remote", "--file", real];
if (DRY) { console.log(`OK: ${rel} may run. --dry-run given, so nothing was run.\n  would run: npx ${cmd.join(" ")}`); process.exit(0); }
const tt = spawnSync(npx, ["wrangler", "d1", "time-travel", "info", "onestopshop"], { cwd: STORE, encoding: "utf8", shell: sh });
if (tt.status !== 0) refuse("could not read the Time Travel bookmark, so the change could not be undone. " + (tt.stderr || "").slice(0, 200));
console.log("Time Travel before this file:\n" + tt.stdout.trim());
const r = spawnSync(npx, cmd, { cwd: STORE, stdio: "inherit", shell: sh });
process.exit(r.status ?? 1);
