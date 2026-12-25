// Backups through the real server: platform admin only, a dump is made and listed, bad names cannot escape the folder.
import test, { after } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { resetDb, startServer, api, adminToken, BASE } from "./harness.mjs";

const PG = "C:/Program Files/PostgreSQL/17/bin/pg_dump.exe";
const dir = fs.mkdtempSync(path.join(os.tmpdir(), "xp-bk-"));
await resetDb();
const server = await startServer({ extraEnv: { BACKUP_DIR: dir, ...(fs.existsSync(PG) ? { PG_DUMP_PATH: PG } : {}) } });
after(() => { server.stop(); fs.rmSync(dir, { recursive: true, force: true }); });
const admin = await adminToken();
const made = await api("POST", "/api/hospital-info", { token: admin, body: { country_id: 1, hospital_name: "Bk Clinic", email: "bk@example.test", password: "E2e-Passw0rd!", admin_first_name: "A", admin_last_name: "B" } });
assert.equal(made.status, 201);
const clinic = (await api("POST", "/api/auth/login", { body: { email: "bk@example.test", password: "E2e-Passw0rd!" } })).data.token;

test("only the platform admin may list, run or download", async () => {
  assert.equal((await api("GET", "/api/backups")).status, 401);
  assert.equal((await api("GET", "/api/backups", { token: clinic })).status, 403);
  assert.equal((await api("POST", "/api/backups/run", { token: clinic })).status, 403);
  assert.equal((await api("GET", "/api/backups", { token: admin })).data.items.length, 0);
});
test("a backup is made, listed, downloadable and holds the data", async () => {
  const r = await api("POST", "/api/backups/run", { token: admin }); assert.equal(r.status, 200, JSON.stringify(r.data));
  assert.match(r.data.name, /^xp-backup-\d{8}-\d{6}\.dump$/); assert.ok(r.data.bytes > 1000);
  const l = (await api("GET", "/api/backups", { token: admin })).data; assert.equal(l.items[0].name, r.data.name); assert.ok(l.lastOk);
  const dl = await fetch(`${BASE}/api/backups/download/${r.data.name}`, { headers: { authorization: `Bearer ${admin}` } });
  assert.equal(dl.status, 200); const buf = Buffer.from(await dl.arrayBuffer()); assert.equal(buf.subarray(0, 5).toString(), "PGDMP");
  const restore = PG.replace("pg_dump", "pg_restore");
  if (fs.existsSync(restore)) assert.match(execFileSync(restore, ["--list", path.join(dir, r.data.name)]).toString(), /TABLE DATA public hospital_info/, "pg_restore can read it and sees the data");
});
test("file names are checked: nothing outside the backup folder can be downloaded", async () => {
  for (const n of ["..%2F..%2F.env", "status.json", "xp-backup-1.dump"]) assert.equal((await api("GET", `/api/backups/download/${n}`, { token: admin })).status, 404);
});
