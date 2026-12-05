// Makes the owner's one-time sign-up link (src/setup.js). A fresh random token; only its SHA-256 goes into the database (settings
// key setup_token_hash, ending in 7 days). The link is printed once and kept nowhere: never paste it into a file in the repo.
// A new run replaces an earlier, unused link. Refuses once the sign-up is done (audit_log setup.done).
//   node store/tools/setup-token.mjs --remote [--base https://onestopshop-store.anas-dev.workers.dev]    the shared database
//   node store/tools/setup-token.mjs --persist-to <dir> [--base http://127.0.0.1:4493] [--days 7]       a local test store
// Back the remote database up first (wrangler d1 export onestopshop --remote --output <file>).
import { execFileSync } from "node:child_process";
import { createHash, randomBytes } from "node:crypto";
import { fileURLToPath } from "node:url";
import { join } from "node:path";

const arg = (k, d = null) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : d; };
const remote = process.argv.includes("--remote"), persist = arg("--persist-to"), days = +(arg("--days", "7")), base = (arg("--base", "https://onestopshop-store.anas-dev.workers.dev")).replace(/\/$/, "");
if (remote === !!persist) { console.error("say --remote or --persist-to <dir>"); process.exit(2); }
if (!(days > -2 && days <= 7)) { console.error("--days is at most 7"); process.exit(2); }
const WIN = process.platform === "win32", STORE = fileURLToPath(new URL("../", import.meta.url));
const where = remote ? ["--remote"] : ["--local", "--persist-to", persist];
// wrangler's own script run by node (no shell, so the SQL text reaches it whole); WRANGLER_JS overrides
const WRANGLER = process.env.WRANGLER_JS || join(execFileSync(WIN ? "npm.cmd" : "npm", ["root", "-g"], { encoding: "utf8", shell: WIN }).trim(), "wrangler", "bin", "wrangler.js");
const d1 = sql => { const out = execFileSync(process.execPath, [WRANGLER, "d1", "execute", "onestopshop", ...where, "--json", "--command", sql], { cwd: STORE, encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] }); return JSON.parse(out.slice(out.indexOf("["))).flatMap(r => r.results || []); };

if (d1("SELECT COUNT(*) AS n FROM audit_log WHERE action = 'setup.done'")[0].n > 0) { console.error("The sign-up is already done. Nothing written."); process.exit(1); }
const token = randomBytes(32).toString("base64url"), h = createHash("sha256").update(token).digest("hex");
// days may be negative only for a local test (an already-ended link); the hash is hex, so it is safe inside the SQL text
if (remote && days < 1) { console.error("a remote link lasts at least a day"); process.exit(2); }
const exp = `strftime('%Y-%m-%dT%H:%M:%SZ','now','${days >= 0 ? "+" : ""}${Math.round(days * 24)} hours')`;
d1(`INSERT INTO settings (key, value, updated_by, updated_at) VALUES ('setup_token_hash', json_object('h', '${h}', 'exp', ${exp}), 'setup-token', strftime('%Y-%m-%dT%H:%M:%SZ','now')) ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_by = excluded.updated_by, updated_at = excluded.updated_at`);
const back = d1("SELECT json_extract(value, '$.h') AS h, json_extract(value, '$.exp') AS exp FROM settings WHERE key = 'setup_token_hash'")[0];
if (!back || back.h !== h) { console.error("The link was not stored."); process.exit(1); }
console.log(JSON.stringify({ link: `${base}/setup/${token}`, token, expires: back.exp }));
