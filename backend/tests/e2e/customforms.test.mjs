// Form builder: design checks, answer checks, then the real server (design, publish, fill, versions, access).
import test, { after } from "node:test";
import assert from "node:assert/strict";
import jwt from "jsonwebtoken";
import { TEMPLATES } from "../../utils/customFormTemplates.js";
import { validateDesign, validateAnswers, canPublish } from "../../utils/customForms.js";
import { env, resetDb, startServer, api, adminToken, BASE } from "./harness.mjs";

const design = { name: "Pre-anaesthesia check", fields: [
  { type: "heading", label: "History" },
  { type: "yesno", label: "Fasting?", required: true },
  { type: "number", label: "Weight", unit: "kg", min: 2, max: 300, required: true },
  { type: "select", label: "ASA grade", options: "I, II, III, IV" },
  { type: "multiselect", label: "Conditions", options: ["Asthma", "Diabetes", "Hypertension"] },
  { type: "date", label: "Last meal date" }, { type: "text", label: "Notes" }, { type: "longtext", label: "Plan" }] };

test("CF-01 design checks", () => {
  const v = validateDesign(design).value;
  assert.equal(v.fields.length, 8); assert.deepEqual(v.fields[3].options, ["I", "II", "III", "IV"]); assert.equal(v.fields[0].required, false, "headings are never required");
  assert.deepEqual(new Set(v.fields.map((f) => f.id)).size, 8, "unique ids");
  const twice = validateDesign({ name: "X", fields: [{ type: "text", label: "Name" }, { type: "text", label: "Name" }] }).value.fields.map((f) => f.id); assert.notEqual(twice[0], twice[1]);
  assert.equal(validateDesign({ name: "X", fields: [{ id: "weight", type: "number", label: "Body weight" }] }).value.fields[0].id, "weight", "existing id kept when the label changes");
  assert.match(validateDesign({ ...design, name: " " }).error, /name/); assert.match(validateDesign({ name: "X", fields: [{ type: "color", label: "a" }] }).error, /type/);
  assert.match(validateDesign({ name: "X", fields: [{ type: "text", label: "" }] }).error, /label/); assert.match(validateDesign({ name: "X", fields: [{ type: "select", label: "A", options: "only" }] }).error, /2 to 20/);
  assert.match(validateDesign({ name: "X", fields: [{ type: "number", label: "A", min: 9, max: 1 }] }).error, /minimum/);
  assert.match(validateDesign({ name: "X", fields: Array.from({ length: 61 }, (_, i) => ({ type: "text", label: `F${i}` })) }).error, /at most 60/);
  assert.equal(canPublish([{ type: "heading" }]), false); assert.equal(canPublish(v.fields), true);
});
test("CF-02 answer checks", () => {
  const f = validateDesign(design).value.fields, id = (l) => f.find((x) => x.label === l).id;
  const ok = { [id("Fasting?")]: "yes", [id("Weight")]: "62.5" };
  const r = validateAnswers(f, ok).value; assert.equal(r[id("Weight")], 62.5); assert.equal(r[id("Notes")], null);
  assert.match(validateAnswers(f, { [id("Weight")]: 60 }).error, /Fasting\?” is required/);
  assert.match(validateAnswers(f, { ...ok, [id("Weight")]: 1 }).error, /between 2 and 300 kg/); assert.match(validateAnswers(f, { ...ok, [id("Weight")]: "abc" }).error, /number/);
  assert.match(validateAnswers(f, { ...ok, [id("ASA grade")]: "V" }).error, /options/); assert.match(validateAnswers(f, { ...ok, [id("Conditions")]: ["Asthma", "Gout"] }).error, /options/);
  assert.deepEqual(validateAnswers(f, { ...ok, [id("Conditions")]: ["Asthma", "Asthma"] }).value[id("Conditions")], ["Asthma"]);
  assert.match(validateAnswers(f, { ...ok, [id("Last meal date")]: "yesterday" }).error, /date/); assert.match(validateAnswers(f, { ...ok, [id("Fasting?")]: "maybe" }).error, /yes or no/);
  assert.match(validateAnswers(f, { ...ok, ghost: 1 }).error, /changed/);
});

await resetDb();
const server = await startServer();
after(() => server.stop());
const mk = async (name, email) => {
  const made = await api("POST", "/api/hospital-info", { token: await adminToken(), body: { country_id: 1, hospital_name: name, email, password: "E2e-Passw0rd!", admin_first_name: "Doc", admin_last_name: "Tor" } });
  assert.equal(made.status, 201, JSON.stringify(made.data));
  return { token: (await api("POST", "/api/auth/login", { body: { email, password: "E2e-Passw0rd!" } })).data.token, id: made.data.data.hospital.id };
};
const A = await mk("Forms Clinic", "f1@example.test"), B = await mk("Other Clinic", "f2@example.test");
{ const f = new FormData(); f.append("file", new Blob(["first_name,last_name,phone\nLata,Menon,9876500051\n"], { type: "text/csv" }), "p.csv");
  assert.equal((await fetch(`${BASE}/api/go-live/import-patients`, { method: "POST", headers: { authorization: `Bearer ${A.token}` }, body: f })).status, 200); }
const pid = (await api("GET", "/api/diabetes/patients?q=Lata", { token: A.token })).data.data[0].patient_id;
const nurse = jwt.sign({ id: 6, hospital_id: A.id, role: "nurse", name: "Nurse N" }, env.JWT_SECRET, { expiresIn: "1h" });
const recep = jwt.sign({ id: 5, hospital_id: A.id, role: "receptionist" }, env.JWT_SECRET, { expiresIn: "1h" });

test("CF-03 server: design, publish, fill, versions, access", async () => {
  assert.equal((await api("GET", "/api/custom-forms")).status, 401); assert.equal((await api("GET", "/api/custom-forms", { token: recep })).status, 403);
  assert.equal((await api("POST", "/api/custom-forms", { token: nurse, body: design })).status, 403, "admin only");
  assert.equal((await api("POST", "/api/custom-forms", { token: A.token, body: { ...design, name: "" } })).status, 400);
  const c = await api("POST", "/api/custom-forms", { token: A.token, body: design }); assert.equal(c.status, 201, JSON.stringify(c.data));
  const form = c.data.data, fid = form.form_id, id = (l) => form.fields.find((x) => x.label === l).id;
  assert.equal(form.status, "draft");
  assert.equal((await api("GET", "/api/custom-forms", { token: nurse })).data.data.length, 0, "staff see only published forms");
  assert.equal((await api("GET", `/api/custom-forms/${fid}`, { token: nurse })).status, 404);
  const fill = (token, answers, form_id = fid) => api("POST", `/api/custom-forms/${form_id}/fill/${pid}`, { token, body: { answers } });
  assert.equal((await fill(nurse, {})).status, 404, "draft cannot be filled");
  const empty = await api("POST", "/api/custom-forms", { token: A.token, body: { name: "Empty", fields: [{ type: "heading", label: "Only a heading" }] } });
  assert.equal((await api("PATCH", `/api/custom-forms/${empty.data.data.form_id}/status`, { token: A.token, body: { status: "published" } })).status, 400);
  assert.equal((await api("PATCH", `/api/custom-forms/${fid}/status`, { token: nurse, body: { status: "published" } })).status, 403);
  assert.equal((await api("PATCH", `/api/custom-forms/${fid}/status`, { token: A.token, body: { status: "published" } })).status, 200);
  assert.equal((await api("GET", "/api/custom-forms", { token: nurse })).data.data.length, 1);
  assert.equal((await api("GET", "/api/custom-forms", { token: B.token })).data.data.length, 0, "other clinic");

  assert.equal((await fill(nurse, { [id("Weight")]: 60 })).status, 400);
  const good = { [id("Fasting?")]: "yes", [id("Weight")]: 61, [id("Conditions")]: ["Asthma"] };
  assert.equal((await fill(B.token, good)).status, 404);
  const e1 = await fill(nurse, good); assert.equal(e1.status, 201, JSON.stringify(e1.data));

  // changing a published form makes version 2; the filled entry keeps version 1 and the old questions
  const fields = form.fields.map((f) => (f.label === "Weight" ? { ...f, label: "Body weight (kg)" } : f)).concat([{ type: "text", label: "Allergies", required: true }]);
  assert.equal((await api("PUT", `/api/custom-forms/${fid}`, { token: A.token, body: { name: design.name, fields } })).status, 200);
  const v2 = (await api("GET", `/api/custom-forms/${fid}`, { token: nurse })).data.data; assert.equal(v2.version, 2); assert.equal(v2.fields.find((f) => f.id === id("Weight")).label, "Body weight (kg)", "same id, new label");
  assert.equal((await fill(nurse, good)).status, 400, "the new required question must be answered");
  const old = (await api("GET", `/api/custom-forms/entry/${e1.data.data.entry_id}`, { token: nurse })).data.data;
  assert.equal(old.version, 1); assert.equal(old.fields.find((f) => f.id === id("Weight")).label, "Weight"); assert.equal(old.answers[id("Weight")], 61); assert.equal(old.hospital_name, "Forms Clinic");
  assert.equal((await api("GET", `/api/custom-forms/entry/${e1.data.data.entry_id}`, { token: B.token })).status, 404);

  const list = (await api("GET", `/api/custom-forms/patient/${pid}/entries`, { token: nurse })).data.data; assert.equal(list.length, 1); assert.equal(list[0].form_name, design.name);
  assert.equal((await api("DELETE", `/api/custom-forms/${fid}`, { token: A.token })).status, 409, "has entries");
  assert.equal((await api("DELETE", `/api/custom-forms/entry/${e1.data.data.entry_id}`, { token: jwt.sign({ id: 99, hospital_id: A.id, role: "nurse" }, env.JWT_SECRET) })).status, 403);
  assert.equal((await api("DELETE", `/api/custom-forms/entry/${e1.data.data.entry_id}`, { token: nurse })).status, 200);
  assert.equal((await api("PATCH", `/api/custom-forms/${fid}/status`, { token: A.token, body: { status: "archived" } })).status, 200);
  assert.equal((await fill(nurse, good)).status, 404, "archived forms cannot be filled");
  assert.equal((await api("DELETE", `/api/custom-forms/${fid}`, { token: A.token })).status, 200, "no entries left, can delete");
});

test("CF-04 templates: every template is a valid form, copied as a draft by an admin only", async () => {
  for (const [k, t] of Object.entries(TEMPLATES)) { const v = validateDesign(t); assert.ok(!v.error, `${k}: ${v.error}`); assert.ok(canPublish(v.value.fields), k); }
  const list = (await api("GET", "/api/custom-forms/templates", { token: nurse })).data.data; assert.equal(list.length, Object.keys(TEMPLATES).length);
  assert.equal((await api("POST", "/api/custom-forms/templates/history-cardiology", { token: nurse })).status, 403);
  assert.equal((await api("POST", "/api/custom-forms/templates/nope", { token: A.token })).status, 404);
  const c = await api("POST", "/api/custom-forms/templates/history-cardiology", { token: A.token }); assert.equal(c.status, 201);
  const mine = (await api("GET", "/api/custom-forms", { token: A.token })).data.data.find((f) => f.form_id === c.data.data.form_id);
  assert.equal(mine.status, "draft"); assert.equal(mine.name, "Cardiology history");
  assert.equal((await api("GET", "/api/custom-forms", { token: B.token })).data.data.length, 0, "other hospital sees nothing");
});
