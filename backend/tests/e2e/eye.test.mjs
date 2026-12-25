// Ophthalmology: IOL formula and entry rules, then the real server (entries, summary, images, follow-ups, access).
import test, { after } from "node:test";
import assert from "node:assert/strict";
import jwt from "jsonwebtoken";
import { srk2, validateEntry, summarize } from "../../utils/eye.js";
import { env, resetDb, startServer, api, adminToken, BASE } from "./harness.mjs";

test("EY-01 SRK II lens power: worked examples, axial-length adjustment, target refraction", () => {
  assert.equal(srk2({ a: 118.4, al: 23.5, k1: 43.5 }).emmetropia, 20.5, "118.4 - 2.5x23.5 - 0.9x43.5");
  assert.equal(srk2({ a: 118.4, al: 21.5, k1: 44 }).emmetropia, 26.1, "short eye: A + 1");
  assert.equal(srk2({ a: 118.4, al: 26, k1: 42 }).emmetropia, 15.1, "long eye: A - 0.5");
  assert.equal(srk2({ a: 118.4, al: 19.5, k1: 44 }).emmetropia, 33.1, "very short eye: A + 3");
  const t = srk2({ a: 118.4, al: 23.5, k1: 43, k2: 44, target: -1 });
  assert.equal(t.k, 43.5); assert.equal(t.power, 22, "a myopic target needs a stronger lens: 20.5 + 1.5");
  assert.equal(t.options.length, 5); assert.deepEqual(t.options.map((o) => o.power), [21, 21.5, 22, 22.5, 23]);
  assert.equal(t.options[2].refraction, -1);
  assert.match(srk2({ a: 90, al: 23, k1: 43 }).error, /A-constant/);
  assert.match(srk2({ a: 118, al: 50, k1: 43 }).error, /Axial length/);
  assert.match(srk2({ a: 118, al: 23, k1: 10 }).error, /Keratometry/);
  assert.match(srk2({ a: 118, al: 23, k1: 43, target: -9 }).error, /Target/);
});
const eyeOk = { unaided: "6/18", glasses: "6/9", pinhole: "6/6", near: "N6", iop: 14, sph: -1.5, cyl: -0.5, axis: 90 };
const slit = { lids: "normal", conjunctiva: "normal", cornea: "clear", anterior_chamber: "deep and quiet", iris: "normal", lens: "nuclear sclerosis", disc: "normal", macula: "normal", retina: "normal", cdr: 0.3 };
test("EY-02 entries are checked", () => {
  assert.equal(validateEntry("acuity", { details: { right: eyeOk, left: { unaided: "6/6" } } }).details.right.refraction.axis, 90);
  assert.match(validateEntry("acuity", { details: { right: eyeOk } }).error, /left eye/);
  assert.match(validateEntry("acuity", { details: { right: { unaided: "6/7" }, left: eyeOk } }).error, /not a valid/);
  assert.match(validateEntry("acuity", { details: { right: { ...eyeOk, iop: 120 }, left: eyeOk } }).error, /pressure/);
  assert.match(validateEntry("acuity", { details: { right: { ...eyeOk, axis: 300 }, left: eyeOk } }).error, /axis/);
  assert.equal(validateEntry("slitlamp", { details: { right: slit, left: slit } }).details.left.lens, "nuclear sclerosis");
  assert.match(validateEntry("slitlamp", { details: { right: slit, left: { ...slit, cornea: "dirty" } } }).error, /cornea/);
  assert.match(validateEntry("slitlamp", { details: { right: { ...slit, cdr: 2 }, left: slit } }).error, /Cup to disc/);
  const plan = { eye: "right", procedure: "Phacoemulsification with IOL", anaesthesia: "Topical", planned_date: "2027-01-10" };
  assert.equal(validateEntry("plan", { details: plan }).details.status, "planned");
  assert.match(validateEntry("plan", { details: { ...plan, planned_date: "soon" } }).error, /planned date/);
  assert.match(validateEntry("followup", { details: { due_date: "2027-01-10" } }).error, /for/);
  assert.equal(validateEntry("iol", { details: { eye: "left", a: 118.4, al: 23.5, k1: 43.5 } }).details.result.emmetropia, 20.5);
  assert.match(validateEntry("iol", { details: { a: 118.4, al: 23.5, k1: 43.5 } }).error, /which eye/);
});
test("EY-03 summary: best vision, pressure and glaucoma flags, next surgery, follow-ups", () => {
  const d = (n) => new Date(Date.now() - n * 864e5).toISOString();
  const s = summarize([
    { kind: "acuity", recorded_at: d(2), details: { right: { ...eyeOk, iop: 26 }, left: { unaided: "3/60", glasses: null, pinhole: null, near: null, iop: 15 } } },
    { kind: "acuity", recorded_at: d(200), details: { right: { unaided: "6/36", iop: 12 }, left: { unaided: "6/36", iop: 12 } } },
    { kind: "slitlamp", recorded_at: d(2), details: { right: { ...slit, cdr: 0.8 }, left: slit } },
    { kind: "plan", record_id: 1, recorded_at: d(1), details: { status: "planned", planned_date: "2027-03-01", procedure: "SICS with IOL", eye: "left" } },
    { kind: "plan", record_id: 2, recorded_at: d(1), details: { status: "planned", planned_date: "2027-02-01", procedure: "Pterygium excision", eye: "right" } },
    { kind: "plan", record_id: 3, recorded_at: d(1), details: { status: "done", planned_date: "2026-01-01", procedure: "Other", eye: "right" } },
    { kind: "followup", record_id: 4, recorded_at: d(1), details: { status: "open", due_date: "2020-01-01", reason: "Review", eye: "both" } },
    { kind: "followup", record_id: 5, recorded_at: d(1), details: { status: "done", due_date: "2026-01-01", reason: "Old", eye: "both" } },
  ]);
  assert.equal(s.right.best, "6/6", "pinhole is better than glasses"); assert.equal(s.right.unaided, "6/18"); assert.equal(s.left.best, null);
  assert.equal(s.nextSurgery.procedure, "Pterygium excision", "earliest planned, not the one already done");
  assert.equal(s.followups.length, 1); assert.equal(s.followups[0].overdue, true);
  assert.equal(s.flags.length, 3); assert.match(s.flags.join(" "), /above 21.*right/); assert.match(s.flags.join(" "), /left eye is 6\/60/); assert.match(s.flags.join(" "), /0\.8 in the right/);
});

await resetDb();
const server = await startServer();
after(() => server.stop());
const mk = async (name, email) => {
  const made = await api("POST", "/api/hospital-info", { token: await adminToken(), body: { country_id: 1, hospital_name: name, email, password: "E2e-Passw0rd!", admin_first_name: "Doc", admin_last_name: "Tor" } });
  assert.equal(made.status, 201, JSON.stringify(made.data));
  return { token: (await api("POST", "/api/auth/login", { body: { email, password: "E2e-Passw0rd!" } })).data.token, id: made.data.data.hospital.id };
};
const A = await mk("Eye Clinic", "e1@example.test"), B = await mk("Other Clinic", "e2@example.test");
{ const f = new FormData(); f.append("file", new Blob(["first_name,last_name,phone\nSita,Rao,9876500003\n"], { type: "text/csv" }), "p.csv");
  assert.equal((await fetch(`${BASE}/api/go-live/import-patients`, { method: "POST", headers: { authorization: `Bearer ${A.token}` }, body: f })).status, 200); }
const pid = (await api("GET", "/api/diabetes/patients?q=Sita", { token: A.token })).data.data[0].patient_id;
const recep = jwt.sign({ id: 5, hospital_id: A.id, role: "receptionist" }, env.JWT_SECRET, { expiresIn: "1h" });
const nurse = jwt.sign({ id: 6, hospital_id: A.id, role: "nurse", name: "Nurse N" }, env.JWT_SECRET, { expiresIn: "1h" });
const post = (token, body) => api("POST", `/api/eye/patient/${pid}`, { token, body });
const PNG = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==", "base64");
const upload = async (token, bytes, extra = {}) => { const f = new FormData(); f.append("file", new Blob([bytes]), "x.png"); for (const [k, v] of Object.entries({ eye: "right", image_type: "fundus", ...extra })) f.append(k, v); const r = await fetch(`${BASE}/api/eye/patient/${pid}/image`, { method: "POST", headers: { authorization: `Bearer ${token}` }, body: f }); return { status: r.status, data: await r.json() }; };

test("EY-04 entries, images, follow-ups, status changes, and who may see them", async () => {
  assert.equal((await api("GET", "/api/eye/forms")).status, 401);
  assert.equal((await api("GET", "/api/eye/forms", { token: recep })).status, 403, "reception is kept out");
  assert.equal((await api("GET", "/api/eye/forms", { token: nurse })).status, 200);
  assert.equal((await api("POST", "/api/eye/iol", { token: nurse, body: { a: 118.4, al: 23.5, k1: 43.5 } })).data.data.emmetropia, 20.5);

  assert.equal((await post(nurse, { kind: "acuity", details: { right: eyeOk, left: eyeOk } })).status, 201);
  assert.equal((await post(A.token, { kind: "slitlamp", details: { right: slit, left: slit } })).status, 201);
  assert.equal((await post(A.token, { kind: "acuity", details: { right: eyeOk } })).status, 400);
  assert.equal((await post(B.token, { kind: "acuity", details: { right: eyeOk, left: eyeOk } })).status, 404, "other clinic");
  const plan = await post(A.token, { kind: "plan", details: { eye: "left", procedure: "SICS with IOL", anaesthesia: "Local (peribulbar)", planned_date: "2027-02-01", iol_power: 21 } });
  assert.equal(plan.status, 201);
  const fu = await post(A.token, { kind: "followup", details: { due_date: "2020-05-05", reason: "Pressure check", eye: "right" } });
  assert.equal(fu.status, 201);

  const list = (await api("GET", "/api/eye/followups", { token: A.token })).data.data;
  assert.equal(list.length, 1); assert.equal(list[0].name, "Sita Rao"); assert.equal(list[0].overdue, true);
  assert.equal((await api("GET", "/api/eye/followups", { token: B.token })).data.data.length, 0, "other clinic sees none");
  assert.equal((await api("PATCH", `/api/eye/record/${fu.data.data.record_id}/status`, { token: A.token, body: { status: "planned" } })).status, 400);
  assert.equal((await api("PATCH", `/api/eye/record/${fu.data.data.record_id}/status`, { token: A.token, body: { status: "done" } })).status, 200);
  assert.equal((await api("GET", "/api/eye/followups", { token: A.token })).data.data.length, 0);

  const img = await upload(nurse, PNG); assert.equal(img.status, 201, JSON.stringify(img.data));
  assert.equal((await upload(nurse, Buffer.from("<html>not an image</html>"))).status, 400, "content is checked, not the file name");
  assert.equal((await upload(nurse, PNG, { eye: "middle" })).status, 400);
  const got = await fetch(`${BASE}/api/eye/image/${img.data.data.image_id}`, { headers: { authorization: `Bearer ${A.token}` } });
  assert.equal(got.status, 200); assert.equal(got.headers.get("content-type"), "image/png"); assert.deepEqual(Buffer.from(await got.arrayBuffer()), PNG);
  assert.equal((await fetch(`${BASE}/api/eye/image/${img.data.data.image_id}`)).status, 401);
  assert.equal((await fetch(`${BASE}/api/eye/image/${img.data.data.image_id}`, { headers: { authorization: `Bearer ${B.token}` } })).status, 404, "other clinic");

  const g = (await api("GET", `/api/eye/patient/${pid}`, { token: A.token })).data;
  assert.equal(g.images.length, 1); assert.equal(g.images[0].data, undefined, "the list carries no image bytes");
  assert.equal(g.summary.right.best, "6/6"); assert.equal(g.summary.nextSurgery.procedure, "SICS with IOL");
  assert.equal((await api("GET", `/api/eye/patient/${pid}`, { token: B.token })).status, 404);
  assert.equal((await api("DELETE", `/api/eye/image/${img.data.data.image_id}`, { token: B.token })).status, 404);
  assert.equal((await api("DELETE", `/api/eye/image/${img.data.data.image_id}`, { token: A.token })).status, 200);
});
