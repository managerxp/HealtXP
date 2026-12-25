// Database backups: pg_dump into a folder, keep the last N days, optionally every night.
// The dump holds EVERY clinic on this server, so only the platform admin (the ADMIN_EMAIL login) can see or download it.
// Settings (.env): BACKUP_DIR (default backend/backups), BACKUP_KEEP_DAYS (14), BACKUP_HOUR (2 = 2 am server time),
// BACKUP_AUTO ("false" turns the nightly run off; it only runs in production), PG_DUMP_PATH (if pg_dump is not on PATH).
import { spawn } from "node:child_process";
import fs from "node:fs";
import path from "node:path";

const dir = () => path.resolve(process.env.BACKUP_DIR || "backups");
const keepDays = () => Math.max(1, Number(process.env.BACKUP_KEEP_DAYS) || 14);
const NAME = /^xp-backup-\d{8}-\d{6}\.dump$/;
const stateFile = () => path.join(dir(), "status.json");
let running = false;

const readState = () => { try { return JSON.parse(fs.readFileSync(stateFile(), "utf8")); } catch { return {}; } };
const writeState = (s) => { fs.mkdirSync(dir(), { recursive: true }); fs.writeFileSync(stateFile(), JSON.stringify({ ...readState(), ...s })); };

export const listBackups = () => {
  let files = [];
  try { files = fs.readdirSync(dir()).filter((f) => NAME.test(f)); } catch {}
  const items = files.map((f) => { const st = fs.statSync(path.join(dir(), f)); return { name: f, bytes: st.size, at: st.mtime }; }).sort((a, b) => b.at - a.at);
  return { items, keepDays: keepDays(), auto: autoOn(), hour: Number(process.env.BACKUP_HOUR ?? 2), ...readState() };
};
export const backupPath = (name) => (NAME.test(name) && fs.existsSync(path.join(dir(), name)) ? path.join(dir(), name) : null);

const stamp = () => new Date().toISOString().replace(/[-:]/g, "").replace(/\.\d+Z$/, "").replace("T", "-");

export function runBackup() {
  if (running) return Promise.reject(new Error("A backup is already running."));
  running = true;
  fs.mkdirSync(dir(), { recursive: true });
  const name = `xp-backup-${stamp()}.dump`, out = path.join(dir(), name);
  const bin = process.env.PG_DUMP_PATH || "pg_dump";
  return new Promise((resolve, reject) => {
    // the database address goes in the environment, never on the command line where other users could see the password
    const child = spawn(bin, ["--format=custom", "--no-owner", "--file", out], { env: { ...process.env, ...pgEnv() } });
    let err = ""; child.stderr.on("data", (d) => { err += d; });
    child.on("error", (e) => done(e.code === "ENOENT" ? "pg_dump was not found on this server. Install the PostgreSQL client tools, or set PG_DUMP_PATH." : e.message));
    child.on("close", (code) => done(code === 0 ? null : (err.trim().split("\n").pop() || `pg_dump stopped with code ${code}`)));
    function done(message) {
      if (!running) return; running = false;
      if (message) { try { fs.rmSync(out, { force: true }); } catch {} writeState({ lastError: message, lastErrorAt: new Date().toISOString() }); return reject(new Error(message)); }
      const bytes = fs.statSync(out).size;
      writeState({ lastOk: new Date().toISOString(), lastName: name, lastBytes: bytes, lastError: null });
      prune(); resolve({ name, bytes });
    }
  });
}
function pgEnv() {
  const u = new URL(process.env.DATABASE_URL);
  return { PGHOST: u.hostname, PGPORT: u.port || "5432", PGUSER: decodeURIComponent(u.username), PGPASSWORD: decodeURIComponent(u.password), PGDATABASE: u.pathname.slice(1) };
}
function prune() {
  const cutoff = Date.now() - keepDays() * 864e5;
  for (const b of listBackups().items) if (new Date(b.at) < cutoff && b.name !== readState().lastName) { try { fs.rmSync(path.join(dir(), b.name)); } catch {} }
}

const autoOn = () => process.env.NODE_ENV === "production" && process.env.BACKUP_AUTO !== "false";
// checks every 10 minutes; runs once after BACKUP_HOUR each day if today has no backup yet
export function startNightlyBackups() {
  if (!autoOn()) return;
  const tick = () => {
    const now = new Date();
    if (now.getHours() < Number(process.env.BACKUP_HOUR ?? 2)) return;
    const last = readState().lastOk;
    if (last && new Date(last).toDateString() === now.toDateString()) return;
    runBackup().then((b) => console.log("Nightly backup done:", b.name), (e) => console.error("Nightly backup failed:", e.message));
  };
  setInterval(tick, 10 * 60 * 1000).unref();
  setTimeout(tick, 60 * 1000).unref();
}
