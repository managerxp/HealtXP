// Sends generated cases to every endpoint and records what came back. Writes results/sweep.json.
import { writeFileSync, mkdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { backend, resetDb, startServer, api, adminToken } from "./harness.mjs";

const out = path.join(backend, "tests/e2e/results");
mkdirSync(out, { recursive: true });
await resetDb();
let server = await startServer({ dumpRoutes: path.join(out, "routes.json") });
const routes = JSON.parse(readFileSync(path.join(out, "routes.json")));
let token = await adminToken();

const PUBLIC = /^\/api\/(auth|health|public)/;
const fill = (p) => p.replace(/:\w+\??/g, "999999999");
const crashes = [];
const results = [];

async function run(route, name, opts) {
  const r = await api(route.method, fill(route.path), opts);
  await new Promise((res) => setTimeout(res, r.status === 0 || r.status === 500 ? 300 : 0)); // let a crash surface
  const msg = typeof r.data === "string" ? r.data : [r.data?.message, r.data?.error].filter((x) => typeof x === "string").join(" | ");
  results.push({ method: route.method, path: route.path, case: name, status: r.status, success: r.data?.success, msg: msg.slice(0, 200) });
  if (server.child.exitCode !== null) {
    results.at(-1).crashed = true;
    crashes.push({ method: route.method, path: route.path, case: name, log: server.log.slice(-1500) });
    server = await startServer();
    token = await adminToken();
  }
}

// reads first, then writes, deletes last
const order = { GET: 0, POST: 1, PUT: 2, PATCH: 3, DELETE: 4 };
for (const route of [...routes].sort((a, b) => order[a.method] - order[b.method])) {
  const body = route.method === "GET" || route.method === "DELETE" ? undefined : {};
  await run(route, "no-token", { body });
  await run(route, "admin", { token, body });
  if (!PUBLIC.test(route.path) && route.guards.some((g) => /auth/i.test(g))) await run(route, "bad-token", { token: "not.a.jwt", body });
}

server.stop();
writeFileSync(path.join(out, "sweep.json"), JSON.stringify({ routes, results, crashes }));
console.log(`routes ${routes.length}, requests ${results.length}, server crashes ${crashes.length}`);
