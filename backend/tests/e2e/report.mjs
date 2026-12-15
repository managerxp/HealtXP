// Turns results/sweep.json into a test case sheet (one row per case) and a per-module summary.
import { readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const out = path.join(path.dirname(fileURLToPath(import.meta.url)), "results");
const { results } = JSON.parse(readFileSync(path.join(out, "sweep.json")));
// meant to be reachable without login
const PUBLIC = /^\/api\/(auth\/|health$|country-currencies(\/active)?\/?$|patients\/public-register|feedback\/(submit|:token)$)/;

function judge(r) {
  const isPublic = PUBLIC.test(r.path) || (r.method === "POST" && /^\/api\/hospital-info\/?$/.test(r.path));
  const write = r.method !== "GET";
  let scenario, expected;
  if (r.case === "no-token") { scenario = "Call without login"; expected = isPublic ? "no server error" : "401/403"; }
  else if (r.case === "bad-token") { scenario = "Call with an invalid token"; expected = isPublic ? "no server error" : "401/403"; }
  else if (!write) { scenario = r.path.includes(":") ? "Logged in, record that does not exist" : "Logged in, list/read with no filters"; expected = "200/400/404"; }
  else if (r.method === "DELETE") { scenario = "Logged in, delete a record that does not exist"; expected = "400/404"; }
  else { scenario = "Logged in, empty request body"; expected = "400/404/409/422"; }
  let result = "PASS", why = "";
  if (r.crashed) [result, why] = ["FAIL", "server crashed"];
  else if (r.status === 0) [result, why] = ["FAIL", "no response"];
  else if (r.status >= 500) [result, why] = ["FAIL", "server error"];
  else if (expected === "401/403") { if (![401, 403].includes(r.status)) [result, why] = ["FAIL", "no login required"]; }
  else if (r.case === "admin" && write && !isPublic && r.status < 300) [result, why] = ["FAIL", "reports success for an invalid request"];
  return { ...r, scenario, expected, result, why };
}

const rows = results.map(judge);
const q = (v) => `"${String(v ?? "").replace(/"/g, '""').replace(/^[=+\-@]/, "'$&")}"`;
writeFileSync(path.join(out, "test-cases.csv"), ["ID,Module,Method,Endpoint,Scenario,Expected,Actual status,Result,Reason,Server message",
  ...rows.map((r, i) => [`API-${String(i + 1).padStart(4, "0")}`, r.path.split("/")[2], r.method, r.path, r.scenario, r.expected, r.status, r.result, r.why, r.msg].map(q).join(","))].join("\n"));

const count = (list) => list.reduce((m, r) => ((m[r.why || "pass"] = (m[r.why || "pass"] || 0) + 1), m), {});
const modules = {};
for (const r of rows) (modules[r.path.split("/")[2]] ??= []).push(r);
const endpoints = (pred) => new Set(rows.filter(pred).map((r) => r.method + " " + r.path));
const summary = {
  cases: rows.length, totals: count(rows),
  endpoints: endpoints(() => true).size,
  endpointsWithServerError: endpoints((r) => r.why === "server error" || r.why === "server crashed").size,
  endpointsOpenWithoutLogin: endpoints((r) => r.case === "no-token" && r.expected === "401/403" && ![401, 403].includes(r.status)).size,
  crashes: [...endpoints((r) => r.crashed)],
  missing: [...new Set(rows.flatMap((r) => r.msg.match(/(relation|column) \S+ does not exist/g) ?? []))],
};
const table = Object.entries(modules).map(([m, l]) => [m, l.length, l.filter((r) => r.result === "PASS").length, l.filter((r) => r.why === "server error").length, l.filter((r) => r.why === "no login required").length])
  .sort((a, b) => b[3] - a[3]);
writeFileSync(path.join(out, "modules.md"), "| Module | Cases | Pass | Server errors | No login required |\n|---|---|---|---|---|\n" + table.map((r) => `| ${r.join(" | ")} |`).join("\n") + "\n");
console.log(JSON.stringify(summary, null, 1));
