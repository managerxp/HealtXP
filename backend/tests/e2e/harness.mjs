// Starts a backend on a throwaway copy of the database. Never touches the dev database.
import { spawn } from "node:child_process";
import { readFileSync, mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import dotenv from "dotenv";
import pg from "pg";

const here = path.dirname(fileURLToPath(import.meta.url));
export const backend = path.resolve(here, "../..");
export const env = dotenv.parse(readFileSync(path.join(backend, ".env")));
const dev = new URL(env.DATABASE_URL);
if (!["localhost", "127.0.0.1"].includes(dev.hostname)) throw new Error("e2e tests only run against a local database");

export const PORT = 6199;
export const BASE = `http://localhost:${PORT}`;
const withDb = (name) => Object.assign(new URL(dev), { pathname: `/${name}` }).href;

export async function resetDb() {
  const c = new pg.Client({ connectionString: withDb("postgres") });
  await c.connect();
  // xp1_seed is a one-time snapshot of the dev db (stop the dev backend before the first run).
  const seed = await c.query("select 1 from pg_database where datname='xp1_seed'");
  if (!seed.rowCount) await c.query(`create database xp1_seed template "${dev.pathname.slice(1)}"`);
  await c.query("drop database if exists xp1_test with (force)");
  await c.query("create database xp1_test template xp1_seed");
  await c.end();
}

export async function startServer({ dumpRoutes, extraEnv = {} } = {}) {
  const childEnv = { ...process.env, ...env, DATABASE_URL: withDb("xp1_test"), PORT: String(PORT), NODE_ENV: "development" };
  // no outbound email / SMS / WhatsApp from tests
  for (const k of Object.keys(childEnv)) if (/^(SMTP|SMS|WHATSAPP)_/.test(k)) delete childEnv[k];
  Object.assign(childEnv, extraEnv);
  const args = dumpRoutes ? ["--import", pathToFileURL(path.join(here, "dump-routes.mjs")).href] : [];
  childEnv.ROUTES_OUT = dumpRoutes || "";
  const cwd = mkdtempSync(path.join(tmpdir(), "xp1-e2e-")); // uploads land here, not in the repo
  const child = spawn(process.execPath, [...args, path.join(backend, "server.js")], { cwd, env: childEnv });
  let log = "";
  const server = { child, cwd, get log() { return log; }, stop: () => child.kill() };
  await new Promise((resolve, reject) => {
    const t = setTimeout(() => reject(new Error("server did not start:\n" + log.slice(-2000))), 420000);
    const on = (d) => {
      log += d;
      if (log.includes("Database initialization completed")) { clearTimeout(t); resolve(); }
      if (log.includes("Table creation failed")) { clearTimeout(t); child.kill(); reject(new Error("database init failed:\n" + log.slice(-2000))); }
    };
    child.stdout.on("data", on);
    child.stderr.on("data", on);
    child.on("exit", (code) => reject(new Error(`server exited ${code}:\n` + log.slice(-2000))));
  });
  return server;
}

export async function api(method, url, { token, body } = {}) {
  try {
    const res = await fetch(BASE + url, {
      method,
      headers: { ...(token && { authorization: `Bearer ${token}` }), ...(body !== undefined && { "content-type": "application/json" }) },
      body: body === undefined ? undefined : JSON.stringify(body),
      signal: AbortSignal.timeout(15000),
      redirect: "manual",
    });
    const text = await res.text();
    let data = text;
    try { data = JSON.parse(text); } catch {}
    return { status: res.status, data };
  } catch (e) {
    return { status: 0, data: String(e.cause?.code || e.name) };
  }
}

export async function adminToken() {
  const r = await api("POST", "/api/auth/login", { body: { email: env.ADMIN_EMAIL.trim(), password: env.ADMIN_PASSWORD.trim() } });
  if (r.status !== 200) throw new Error("admin login failed: " + r.status);
  return r.data.token;
}
