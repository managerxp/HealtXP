// The patient's body report: only their own values, only once a report is released, each put on a body part.
import test, { after } from "node:test";
import assert from "node:assert/strict";
import jwt from "jsonwebtoken";
import pg from "pg";
import { env, resetDb, startServer, api } from "./harness.mjs";
import { bodyReport } from "../../../frontend/src/utils/bodyReport.js";

test("BR-01 values are put on the right part, the ones out of range first", () => {
  const g = bodyReport([
    { test: "CBC", name: "Haemoglobin", status: "normal" }, { test: "LFT", name: "SGPT (ALT)", status: "high" },
    { test: "Urine Routine Examination", name: "Red Blood Cells", status: "high" }, { test: "Lipid Profile", name: "HDL Cholesterol", status: "low" },
  ]);
  assert.deepEqual(g.map((x) => [x.key, x.flagged]), [["liver", 1], ["bladder", 1], ["heart", 1], ["blood", 0]]);
});

let server;
after(() => server?.stop());

test("BR-02 server: released numbers only, newest value, own patient only", async () => {
  await resetDb();
  server = await startServer();
  const c = new pg.Client({ connectionString: Object.assign(new URL(env.DATABASE_URL), { pathname: "/xp1_test" }).href });
  await c.connect();
  try {
    await c.query("set session_replication_role = replica"); // made-up rows without the whole order chain
    const { rows: [{ test_id }] } = await c.query("INSERT INTO master_lab_tests (hospital_id, test_name) VALUES (1, 'Complete Blood Count') RETURNING test_id");
    const add = (order, patient, hb, date) => c.query("INSERT INTO lab_test_result_entry (hospital_id, test_order_id, test_id, patient_id, umr_no, result_data, ranges_data, result_entry_date) VALUES (1,$1,$2,$3,'U1',$4,$5,$6)",
      [order, test_id, patient, { Haemoglobin: { value: hb }, Film: { value: "see note" } }, { Haemoglobin: { min: "12", max: "15", unit: "g/dL" } }, date]);
    await add(1, 5, "11", "2026-01-01"); await add(2, 5, "10", "2026-02-01"); await add(3, 5, "14", "2026-03-01"); await add(4, 6, "9", "2026-04-01");
    for (const order of [1, 2, 4]) await c.query("INSERT INTO lab_test_reports (hospital_id, order_id) VALUES (1, $1)", [order]); // order 3 is not released
  } finally { await c.end(); }
  const get = (claims) => api("GET", "/api/portal/results", { token: jwt.sign(claims, env.JWT_SECRET, { expiresIn: "1h" }) });
  const r = await get({ id: 5, patientId: 5, role: "patient", hospital_id: 1 });
  assert.equal(r.status, 200, JSON.stringify(r.data));
  assert.deepEqual(r.data.results.map((x) => [x.name, x.value, x.status]), [["Haemoglobin", "10", "low"]]);
  assert.equal((await get({ id: 5, role: "admin", hospital_id: 1 })).status, 403);
});
