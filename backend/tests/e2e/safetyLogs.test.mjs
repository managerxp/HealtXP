// NABH-style safety registers through the real server.
import test, { after } from "node:test";
import assert from "node:assert/strict";
import { resetDb, startServer, api, adminToken, BASE } from "./harness.mjs";

await resetDb();
const server = await startServer();
after(() => server.stop());
const mk = async (name, mail) => {
  const m = await api("POST", "/api/hospital-info", { token: await adminToken(), body: { country_id: 1, hospital_name: name, email: mail, password: "E2e-Passw0rd!", admin_first_name: "Asha", admin_last_name: "Rao" } });
  assert.equal(m.status, 201, JSON.stringify(m.data));
  return (await api("POST", "/api/auth/login", { body: { email: mail, password: "E2e-Passw0rd!" } })).data.token;
};
const a = await mk("Safety A", "sa@example.test"), b = await mk("Safety B", "sb@example.test");
const S = (t, m, p, body) => api(m, "/api/safety-logs" + p, { token: t, body });

test("the register list comes from the server; reporting needs login and valid answers", async () => {
  assert.equal((await api("GET", "/api/safety-logs/kinds")).status, 401);
  const k = (await S(a, "GET", "/kinds")).data; assert.ok(k.kinds.length >= 6); assert.ok(k.severity.includes("Sentinel event"));
  const bad = (body) => S(a, "POST", "", body);
  assert.equal((await bad({ kind: "nope" })).status, 400);
  assert.match((await bad({ kind: "fall", summary: "x", severity: "Minor harm", details: { patient: "U1" } })).data.message, /Injury is required/);
  assert.match((await bad({ kind: "fall", summary: "x", severity: "Huge", details: { patient: "U1", injury: "None" } })).data.message, /serious/);
  assert.match((await bad({ kind: "fall", summary: "x", severity: "No harm", details: { patient: "U1", injury: "Broken" } })).data.message, /choose one/);
  assert.match((await bad({ kind: "hand_hygiene", summary: "audit", details: { observed: 10, compliant: 12 } })).data.message, /more than/);
  assert.match((await bad({ kind: "fall", summary: "x", severity: "No harm", happenedAt: "2999-01-01", details: { patient: "U1", injury: "None" } })).data.message, /future/);
});
test("an entry is stored, listed, closed only by an admin with an action, and never edited otherwise", async () => {
  const r = await S(a, "POST", "", { kind: "fall", summary: "Patient slipped in corridor", severity: "Minor harm", location: "Ward 2", details: { patient: "UMR-77", injury: "Bruise or graze", riskScore: 3 } });
  assert.equal(r.status, 201, JSON.stringify(r.data)); const id = r.data.data.log_id; assert.equal(r.data.data.status, "open"); assert.equal(r.data.data.details.riskScore, 3);
  assert.equal((await S(a, "GET", "?kind=fall&status=open")).data.data.length, 1);
  assert.equal((await S(a, "PUT", `/${id}/close`, {})).status, 400, "needs the action taken");
  assert.equal((await S(a, "PUT", `/${id}/close`, { actionTaken: "Wet floor signs added; staff briefed" })).status, 200);
  assert.equal((await S(a, "PUT", `/${id}/close`, { actionTaken: "again" })).status, 404, "already closed");
  const c = (await S(a, "GET", "")).data.data[0]; assert.equal(c.status, "closed"); assert.match(c.action_taken, /Wet floor/); assert.ok(c.closed_at);
  assert.equal((await api("DELETE", `/api/safety-logs/${id}`, { token: a })).status, 404, "no delete");
});
test("one hospital never sees another's entries; the monthly numbers and CSV work", async () => {
  assert.equal((await S(b, "GET", "")).data.data.length, 0);
  assert.equal((await S(b, "PUT", "/1/close", { actionTaken: "x" })).status, 404);
  await S(a, "POST", "", { kind: "hand_hygiene", summary: "ICU audit", location: "ICU", details: { observed: 40, compliant: 34, group: "Nurses" } });
  await S(a, "POST", "", { kind: "hand_hygiene", summary: "Ward audit", details: { observed: 10, compliant: 10 } });
  const s = (await S(a, "GET", "/summary")).data; assert.equal(s.handHygiene[0].percent, 88); assert.ok(s.byMonth.some((x) => x.kind === "fall" && x.n === 1));
  const csv = await fetch(`${BASE}/api/safety-logs/export.csv?kind=hand_hygiene`, { headers: { authorization: `Bearer ${a}` } });
  const text = await csv.text(); assert.match(csv.headers.get("content-type"), /text\/csv/); assert.match(text, /Hand hygiene audit/); assert.ok(!text.includes("Patient slipped"));
  await S(a, "POST", "", { kind: "incident", summary: "=HYPERLINK(\"http://x\")", severity: "No harm", details: { category: "Other", what: "test" } });
  assert.match(await (await fetch(`${BASE}/api/safety-logs/export.csv?kind=incident`, { headers: { authorization: `Bearer ${a}` } })).text(), /'=HYPERLINK/, "spreadsheet formulas are defused");
});
test("death and medico-legal records write their own summary; the controlled drug balance cannot go below zero", async () => {
  const mlc = await S(a, "POST", "", { kind: "mlc", details: { patient: "U9", ageSex: "30 M", caseType: "Assault", broughtBy: "Friend", history: "Told by friend", identification: "Mole on neck; scar on arm", findings: "Cut on scalp", police: "Town", informed: "10:00, Dr A, GD 12", doctor: "Dr A 123" } });
  assert.equal(mlc.status, 201, JSON.stringify(mlc.data)); assert.equal(mlc.data.data.summary, "U9: Assault");
  assert.match((await S(a, "POST", "", { kind: "death", details: { patient: "U9" } })).data.message, /required/);
  const drug = (movement, quantity, extra = {}) => S(a, "POST", "", { kind: "controlled_drug", details: { drug: "Morphine 10 mg/ml", movement, quantity, unit: "Ampoules", patient: "U9", prescriber: "Dr A", witness: "Nurse B", ...extra } });
  assert.equal((await drug("Opening stock", 5)).data.data.details.balance, 5);
  assert.match((await drug("Opening stock", 5)).data.message, /already/);
  assert.match((await drug("Given to patient", 2, { witness: "" })).data.message, /witness/);
  assert.match((await drug("Given to patient", 2, { unit: "Vials" })).data.message, /counted in ampoules/);
  const both = await Promise.all([drug("Given to patient", 3, { drug: "morphine  10 MG/ML" }), drug("Given to patient", 3)]);
  assert.deepEqual(both.map((x) => x.status).sort(), [201, 400], "two at once cannot spend the same stock");
  assert.equal(both.find((x) => x.status === 201).data.data.details.balance, 2);
  assert.equal((await S(b, "POST", "", { kind: "controlled_drug", details: { drug: "Morphine 10 mg/ml", movement: "Wasted or destroyed", quantity: 1, unit: "Ampoules", witness: "x" } })).status, 400, "another hospital has its own stock");
});
