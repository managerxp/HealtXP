// ABDM M1 create ABHA with a pretend ABDM (stubbed fetch) on a throwaway database:
// consent first, strict Aadhaar, resend rules, mobile check, address, card, one ABHA per patient.
import test, { before, after } from "node:test";
import assert from "node:assert/strict";
import crypto from "node:crypto";
import http from "node:http";
import pg from "pg";
import express from "express";
import { env, resetDb, startServer, api, adminToken } from "./harness.mjs";

const dbUrl = Object.assign(new URL(env.DATABASE_URL), { pathname: "/xp1_test" }).href;
await resetDb();
const server = await startServer(); // builds the new tables in xp1_test
const made = await api("POST", "/api/hospital-info", { token: await adminToken(), body: { country_id: 1, hospital_name: "Abha Clinic", email: "abha@example.test", password: "E2e-Passw0rd!", admin_first_name: "Doc", admin_last_name: "Tor" } });
assert.equal(made.status, 201, JSON.stringify(made.data));
server.stop();
process.env.DATABASE_URL = dbUrl; process.env.ABDM_CLIENT_ID = "id"; process.env.ABDM_CLIENT_SECRET = "secret"; delete process.env.ABDM_ENV;

const { publicKey, privateKey } = crypto.generateKeyPairSync("rsa", { modulusLength: 2048 });
const der = publicKey.export({ type: "spki", format: "der" }).toString("base64");
const dec = (v) => crypto.privateDecrypt({ key: privateKey, padding: crypto.constants.RSA_PKCS1_OAEP_PADDING }, Buffer.from(v, "base64")).toString();
const calls = [];
const realFetch = globalThis.fetch;
const ok = (b) => ({ ok: true, status: 200, json: async () => b, headers: new Headers() });
const bad = (message) => ({ ok: false, status: 400, json: async () => ({ message }) });
const shares = [];
let aadhaarMobileLast4 = "7930";
globalThis.fetch = async (url, o = {}) => {
  const u = String(url);
  if (!u.includes("abdm.gov.in")) return realFetch(url, o);
  const body = o.body ? JSON.parse(o.body) : {}, h = o.headers || {};
  calls.push(u.split("abdm.gov.in")[1]);
  if (u.endsWith("/patient-share/v3/on-share")) { shares.push(body); return { ok: true, status: 202, json: async () => ({}), text: async () => "" }; }
  if (u.includes("/sessions")) return ok({ accessToken: "t", expiresIn: 1200 });
  if (u.includes("public/certificate")) return ok({ publicKey: der, encryptionAlgorithm: "RSA/ECB/OAEPWithSHA-1AndMGF1Padding" });
  if (u.endsWith("/enrollment/request/otp") && body.scope.includes("mobile-verify")) { assert.equal(dec(body.loginId), "9000000001"); return ok({ txnId: body.txnId, message: "OTP sent to mobile" }); }
  if (u.endsWith("/enrollment/request/otp")) { assert.equal(dec(body.loginId), "123456789012"); return ok({ txnId: "tx1", message: "OTP is sent to Aadhaar registered mobile ending xxx001" }); }
  if (u.endsWith("/enrol/byAadhaar")) { assert.equal(dec(body.authData.otp.otpValue), "654321"); assert.equal(body.consent.version, "1.4"); const m = dec(body.authData.otp.mobile); return ok({ txnId: "tx1", isNew: true, tokens: { token: "SECRET" }, ABHAProfile: { ABHANumber: "91-1111-2222-3333", firstName: "Asha", lastName: "Rao", dob: "01-02-1990", gender: "F", mobile: "******" + (m.endsWith(aadhaarMobileLast4) ? m.slice(-4) : aadhaarMobileLast4), photo: "BIG", phrAddress: [] } }); }
  if (u.endsWith("/auth/byAbdm")) { assert.equal(dec(body.authData.otp.otpValue), "111222"); return ok({}); }
  if (u.includes("/enrol/suggestion")) { assert.equal(h.TRANSACTION_ID, "tx1"); return ok({ abhaAddressList: ["asha.rao90", "asharao1990", "asha_rao"] }); }
  if (u.endsWith("/enrol/abha-address")) { assert.equal(body.preferred, 1); return body.abhaAddress === "taken1234" ? bad("ABHA address already exist") : ok({ healthIdNumber: "91-1111-2222-3333", preferredAbhaAddress: body.abhaAddress + "@sbx" }); }
  if (u.endsWith("/profile/account") ) { assert.equal(h["X-token"], "Bearer SECRET"); return ok({ ABHANumber: "91-1111-2222-3333", name: "Asha Rao", gender: "F", dayOfBirth: "01", monthOfBirth: "02", yearOfBirth: "1990", mobile: "******0001", phrAddress: ["asha.rao90@sbx"], kycVerified: true, profilePhoto: "BIG" }); }
  if (u.endsWith("/abha-card")) { assert.equal(h["X-token"], "Bearer SECRET"); return { ok: true, status: 200, headers: new Headers({ "content-type": "image/png" }), arrayBuffer: async () => Uint8Array.from([137, 80, 78, 71]).buffer }; }
  // ---- log in / find ----
  const notFound = (code, message) => ({ ok: false, status: 404, json: async () => ({ error: { code, message } }) });
  const acct = { ABHANumber: "91-1111-2222-3333", name: "Asha Rao", preferredAbhaAddress: "asha.rao90@sbx", status: "ACTIVE" };
  if (u.includes("/phr/web/login/abha/search")) return body.abhaAddress === "asha.rao90@sbx" ? ok({ authMethods: ["AADHAAR_OTP", "MOBILE_OTP"] }) : notFound("ABDM-1114", "User not found.");
  if (u.includes("/phr/web/login/abha/request/otp")) { assert.equal(dec(body.loginId), "asha.rao90@sbx"); assert.equal(body.scope[0], "abha-address-login"); return ok({ txnId: "txp", message: "OTP sent" }); }
  if (u.includes("/phr/web/login/abha/verify")) return ok({ txnId: "txp", token: "SECRET" });
  if (u.endsWith("/login/profile/abha-profile")) { assert.equal(h["X-token"], "Bearer SECRET"); return ok({ healthIdNumber: "91-1111-2222-3333", name: "Asha Rao" }); }
  if (u.endsWith("/login/profile/abha/phr-card")) return { ok: true, status: 200, headers: new Headers({ "content-type": "image/png" }), arrayBuffer: async () => Uint8Array.from([1, 2, 3]).buffer };
  if (u.endsWith("/abha/search")) return dec(body.mobile) === "9000000009" ? ok({ txnId: "txs", ABHA: [{ index: 1, ABHANumber: "91-XXXX-XXXX-3333", name: "Asha Rao" }, { index: 2, ABHANumber: "91-XXXX-XXXX-4444", name: "Other" }] }) : notFound("ABDM-1114", "User not found.");
  if (u.endsWith("/profile/login/request/otp")) {
    if (body.loginHint === "index") { assert.equal(dec(body.loginId), "1"); assert.equal(body.txnId, "txs"); return ok({ txnId: "txf", message: "OTP sent to mobile" }); }
    if (body.loginHint === "aadhaar") return dec(body.loginId) === "999999999999" ? notFound("ABDM-1114", "User not found.") : ok({ txnId: "txa", message: "OTP sent to Aadhaar linked mobile number ending with ******7930" });
    assert.match(dec(body.loginId), /^\d\d-\d{4}-\d{4}-\d{4}$/, "ABHA number keeps its dashes"); assert.deepEqual(body.scope, body.otpSystem === "aadhaar" ? ["abha-login", "aadhaar-verify"] : ["abha-login", "mobile-verify"]);
    return ok({ txnId: "txn1", message: "OTP sent" });
  }
  if (u.endsWith("/profile/login/verify")) {
    assert.equal(dec(body.authData.otp.otpValue), "222333");
    if (body.authData.otp.txnId === "txa") return ok({ txnId: "txa", authResult: "success", token: "SECRET", refreshToken: "R", accounts: [acct] });
    if (body.authData.otp.txnId === "txn1") return ok({ txnId: "txn1", authResult: "success", token: "T1", accounts: [acct, { ...acct, ABHANumber: "91-5555-6666-7777", name: "Second" }] });
    return ok({ txnId: body.authData.otp.txnId, authResult: "success", token: "T1", accounts: [acct] });
  }
  if (u.endsWith("/login/verify/user")) { assert.equal(h["T-token"], "Bearer T1"); assert.equal(body.ABHANumber, "91-1111-2222-3333"); return ok({ token: "SECRET", refreshToken: "R" }); }
  if (u.endsWith("/profile/account/request/otp")) { assert.equal(h["X-token"], "Bearer SECRET"); assert.equal(dec(body.loginId), "9111111111"); return ok({ txnId: "txu", message: "OTP sent" }); }
  if (u.endsWith("/profile/account/verify")) return ok({});
  return { ok: false, status: 404, json: async () => ({}) };
};

const sql = async (text, values) => { const c = new pg.Client({ connectionString: dbUrl }); await c.connect(); try { return await c.query(text, values); } finally { await c.end(); } };
const { rows: [staff] } = await sql("SELECT employee_id, hospital_id FROM employees ORDER BY employee_id LIMIT 1");
let user = { id: staff.employee_id, hospital_id: staff.hospital_id, role: "doctor" };
const { default: router, shareRouter } = await import("../../routes/abdm.js");
const app = express(); app.use(express.json()); app.use((req, _r, n) => { req.user = user; n(); }); app.use(shareRouter); app.use("/abdm", router);
const srv = http.createServer(app); await new Promise((r) => srv.listen(0, r));
const url = (p) => `http://localhost:${srv.address().port}/abdm${p}`;
const post = async (p, b) => { const r = await realFetch(url(p), { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(b) }); return { s: r.status, b: await r.json() }; };
const get = async (p) => { const r = await realFetch(url(p)); return { s: r.status, b: r.headers.get("content-type")?.includes("json") ? await r.json() : Buffer.from(await r.arrayBuffer()) }; };
after(() => { srv.close(); globalThis.fetch = realFetch; });

const AGREED = ["d1", "d3", "d4", "d5", "worker", "patient"];
let consentId, realNow = Date.now;

test("consent comes first, and a bad Aadhaar sends nothing", async () => {
  assert.equal((await post("/create/otp", { aadhaar: "123456789012" })).s, 400, "no consent yet");
  assert.equal((await post("/consent", { beneficiaryName: "Asha Rao", agreed: ["d1"] })).s, 400, "every declaration is needed");
  assert.equal((await post("/consent", { beneficiaryName: "Asha Rao", agreed: [...AGREED, "d2"] })).s, 400, "the other-ID box stays unticked");
  const c = await post("/consent", { beneficiaryName: "Asha Rao", agreed: AGREED }); assert.equal(c.s, 200); consentId = c.b.consentId;
  const row = (await sql("SELECT worker_name, beneficiary_name, version FROM abha_consent WHERE consent_id = $1", [consentId])).rows[0];
  assert.equal(row.beneficiary_name, "Asha Rao"); assert.equal(row.version, "1.4"); assert.ok(row.worker_name);
  calls.length = 0;
  for (const bad of ["12345", "1234567890123", "12345678901a", "1234-5678-9012"]) {
    const r = await post("/create/otp", { aadhaar: bad, consentId }); assert.equal(r.s, 400); assert.equal(r.b.message, "Aadhaar Number is not valid");
  }
  assert.equal(calls.length, 0, "ABDM was never called for a bad number");
});

test("OTP, resend rules (60 s, two resends), create, mobile check", async () => {
  let r = await post("/create/otp", { aadhaar: "1234 5678 9012".replace(/\s/g, ""), consentId }); assert.equal(r.b.txnId, "tx1"); assert.match(r.b.message, /xxx001/);
  assert.equal((await post("/create/otp", { aadhaar: "123456789012", txnId: "tx1", consentId })).s, 429, "too soon");
  let t = 0; Date.now = () => realNow() + t;
  t = 61000; assert.equal((await post("/create/otp", { aadhaar: "123456789012", txnId: "tx1", consentId })).s, 200, "resend 1");
  t = 130000; assert.equal((await post("/create/otp", { aadhaar: "123456789012", txnId: "tx1", consentId })).s, 200, "resend 2");
  t = 200000; r = await post("/create/otp", { aadhaar: "123456789012", txnId: "tx1", consentId });
  assert.equal(r.s, 429); assert.equal(r.b.message, "Maximum OTP resend attempts reached. Please try again after 30 mins");
  Date.now = realNow;
  r = await post("/create/confirm", { txnId: "tx1", otp: "654321", mobile: "+91 90000 00001", consentId });
  assert.equal(r.s, 200); assert.equal(r.b.abhaNumber, "91-1111-2222-3333"); assert.equal(r.b.needsMobileVerify, true, "mobile differs from the Aadhaar one");
  assert.ok(!JSON.stringify(r.b).includes("SECRET") && !JSON.stringify(r.b).includes("BIG"), "no token or photo reaches the browser");
  assert.equal((await sql("SELECT abha_number FROM abha_consent WHERE consent_id = $1", [consentId])).rows[0].abha_number, "91-1111-2222-3333");
  aadhaarMobileLast4 = "0001";
  assert.equal((await post("/create/confirm", { txnId: "tx1", otp: "654321", mobile: "9000000001", consentId })).b.needsMobileVerify, false, "same last digits, no second OTP");
  assert.equal((await post("/mobile/otp", { txnId: "tx1", mobile: "9000000001" })).s, 200);
  assert.equal((await post("/mobile/confirm", { txnId: "tx1", otp: "111222" })).s, 200);
});

test("address suggestions and rules, existing address, profile and card", async () => {
  const s = await get("/address/suggestions?txnId=tx1"); assert.ok(s.b.list.length >= 3); assert.equal(s.b.suffix, "@sbx");
  assert.equal((await post("/address/create", { txnId: "tx1", abhaAddress: "a.b" })).s, 400, "too short with @sbx");
  assert.equal((await post("/address/create", { txnId: "tx1", abhaAddress: ".asha1234" })).s, 400, "dot first");
  assert.equal((await post("/address/create", { txnId: "tx1", abhaAddress: "a.s.h.a1234" })).s, 400, "two dots");
  const x = await post("/address/create", { txnId: "tx1", abhaAddress: "taken1234" }); assert.equal(x.s, 409); assert.equal(x.b.code, "EXISTS"); assert.equal(x.b.message, "ABHA address already exists.");
  const a = await post("/address/create", { txnId: "tx1", abhaAddress: "asha.rao90" }); assert.equal(a.b.abhaAddress, "asha.rao90@sbx");
  const p = await get("/profile?txnId=tx1"); assert.equal(p.b.abhaAddress, "asha.rao90@sbx"); assert.equal(p.b.kycVerified, true); assert.ok(!JSON.stringify(p.b).includes("BIG"));
  const c = await get("/card?txnId=tx1"); assert.equal(c.s, 200); assert.deepEqual([...c.b], [137, 80, 78, 71]);
  user = { ...user, id: user.id + 999 }; assert.equal((await get("/profile?txnId=tx1")).s, 410, "another user cannot read this session"); user = { ...user, id: user.id - 999 };
});

test("one ABHA per patient, and a returning patient is found", async () => {
  const h = user.hospital_id;
  const ad = (await sql("INSERT INTO address (hospital_id) VALUES ($1) RETURNING address_id", [h])).rows[0].address_id;
  const co = (await sql("INSERT INTO communication (hospital_id, phone_number) VALUES ($1,'9000000001') RETURNING contact_id", [h])).rows[0].contact_id;
  const pid = (await sql("INSERT INTO patients (hospital_id, first_name, last_name, gender, date_of_birth, address_id, contact_id, umr_no) VALUES ($1,'Asha','Rao','female','1990-05-05',$2,$3,'UMR-T1') RETURNING patient_id", [h, ad, co])).rows[0].patient_id;
  let m = await post("/match", { abhaNumber: "91-1111-2222-3333", name: "Asha Rao", gender: "F", dob: "01-02-1990", mobile: "9000000001" });
  assert.equal(m.b.linked, null); assert.equal(m.b.similar.length, 1, "same name, mobile, gender, year of birth");
  assert.equal((await post("/match", { abhaNumber: "x", name: "Asha Rao", gender: "M", dob: "01-02-1990", mobile: "9000000001" })).b.similar.length, 0, "other gender is a different person");
  assert.equal((await post("/link", { patientId: pid, abhaNumber: "91-1111-2222-3333" })).s, 200);
  m = await post("/match", { abhaNumber: "91111122223333", name: "Someone Else", gender: "F", dob: "", mobile: "" });
  assert.equal(m.b.linked.umr_no, "UMR-T1", "already tagged: no second patient");
  const co2 = (await sql("INSERT INTO communication (hospital_id, phone_number) VALUES ($1,'9000000002') RETURNING contact_id", [h])).rows[0].contact_id;
  const p2 = (await sql("INSERT INTO patients (hospital_id, first_name, last_name, address_id, contact_id, umr_no) VALUES ($1,'Other','Person',$2,$3,'UMR-T2') RETURNING patient_id", [h, ad, co2])).rows[0].patient_id;
  assert.equal((await post("/link", { patientId: p2, abhaNumber: "91-1111-2222-3333" })).s, 409, "cannot tag the same ABHA to a second patient");
});

const login = async (b) => post("/login/otp", b);
const confirm = async (b) => post("/login/confirm", { otp: "222333", ...b });

test("log in with an ABHA number (mobile OTP): dashes kept, short token exchanged", async () => {
  let r = await login({ mode: "abha", value: "91111122223333", via: "abdm" }); assert.equal(r.s, 200); assert.equal(r.b.txnId, "txn1");
  r = await post("/login/confirm", { mode: "abha", txnId: "txn1", otp: "222333", via: "abdm" });
  assert.equal(r.b.accounts.length, 2, "two accounts on one login: the person picks"); assert.ok(!JSON.stringify(r.b).includes("T1"));
  r = await post("/login/select", { txnId: "txn1", abhaNumber: "91-1111-2222-3333" });
  assert.equal(r.s, 200); assert.equal(r.b.name, "Asha Rao"); assert.equal(r.b.abhaAddress, "asha.rao90@sbx");
  assert.equal((await get("/card?txnId=txn1")).s, 200, "the exchanged token opens the profile and the card");
});

test("log in with Aadhaar: consent, strict number, no ABHA offers creation, refresh token used directly", async () => {
  assert.equal((await login({ mode: "aadhaar", value: "123456789012" })).s, 400, "consent first");
  const c = await post("/consent", { beneficiaryName: "Asha Rao", agreed: AGREED });
  assert.equal((await login({ mode: "aadhaar", value: "1234-5678-9012", consentId: c.b.consentId })).b.message, "Aadhaar Number is not valid");
  const nf = await login({ mode: "aadhaar", value: "999999999999", consentId: c.b.consentId });
  assert.equal(nf.s, 404); assert.equal(nf.b.message, "NO ABHA user registered with this Aadhaar Number"); assert.equal(nf.b.code, "NOT_FOUND");
  let r = await login({ mode: "aadhaar", value: "123456789012", consentId: c.b.consentId }); assert.match(r.b.message, /ending with \*{6}7930/);
  calls.length = 0;
  r = await post("/login/confirm", { mode: "aadhaar", txnId: "txa", otp: "222333" });
  assert.equal(r.b.abhaNumber, "91-1111-2222-3333"); assert.ok(!calls.some((x) => x.includes("verify/user")), "no exchange when a refresh token came back");
});

test("find a forgotten ABHA by mobile: list first, OTP only for the chosen one", async () => {
  assert.equal((await post("/find/search", { mobile: "12345" })).b.message, "Please enter a valid mobile number.");
  const nf = await post("/find/search", { mobile: "9000000000" }); assert.equal(nf.s, 404); assert.match(nf.b.message, /ABHA details not found/);
  const s = await post("/find/search", { mobile: "9000000009" }); assert.equal(s.b.list.length, 2); assert.equal(s.b.list[0].index, 1);
  const o = await login({ mode: "find", index: 1, searchTxn: s.b.txnId }); assert.equal(o.b.txnId, "txf");
  const r = await post("/login/confirm", { mode: "find", txnId: "txf", otp: "222333" });
  assert.equal(r.b.abhaNumber, "91-1111-2222-3333");
});

test("log in with an ABHA address, and update a different ABHA mobile", async () => {
  assert.equal((await login({ mode: "address", value: "nobody@abdm", via: "abdm" })).s, 404);
  assert.equal((await login({ mode: "address", value: "bad address", via: "abdm" })).s, 400);
  assert.equal((await login({ mode: "address", value: "asha.rao90@sbx", via: "aadhaar" })).b.txnId, "txp");
  const r = await post("/login/confirm", { mode: "address", txnId: "txp", otp: "222333", via: "aadhaar" }); assert.equal(r.b.abhaNumber, "91-1111-2222-3333");
  assert.deepEqual([...(await get("/card?txnId=txp")).b], [1, 2, 3], "ABHA address accounts use their own card");
  const u = await post("/mobile-update/otp", { txnId: "txa", mobile: "9111111111" }); assert.equal(u.b.txnId, "txu");
  assert.equal((await post("/mobile-update/confirm", { txnId: "txu", otp: "222333" })).s, 200);
});

const scan = async (p, counter = "OPD1", hip = "IN0000TEST", auth = "Bearer x") => {
  const before = shares.length;
  const r = await realFetch(url("").replace("/abdm", "/api/v3/hip/patient/share"), { method: "POST", headers: { "Content-Type": "application/json", Authorization: auth, "X-HIP-ID": hip }, body: JSON.stringify({ requestId: "r-" + before, intent: "PROFILE_SHARE", metaData: { hipId: hip, context: counter }, profile: { patient: p } }) });
  for (let i = 0; i < 50 && shares.length === before && r.status === 200; i++) await new Promise((z) => setTimeout(z, 100));
  return { s: r.status, ack: shares[before]?.acknowledgement };
};
test("scan and share: new patient registered with a token, returning patient reused, queues by counter", async () => {
  await sql("UPDATE hospital_info SET abdm_hip_id='IN0000TEST' WHERE hospital_id=$1", [user.hospital_id]);
  const me = { abhaNumber: "91-7777-8888-9999", abhaAddress: "ravi.k@sbx", name: "Ravi Kumar", gender: "M", yearOfBirth: "1985", phoneNumber: "9111122222", address: { line: "1 Main Rd", district: "Pune", state: "MH", pincode: "411001" } };
  assert.equal((await scan(me, "OPD1", "IN0000TEST", "")).s, 400, "no bearer token");
  assert.equal((await scan(me, "OPD1", "NOPE")).s, 404, "unknown facility");
  let r = await scan(me); assert.equal(r.s, 200); assert.equal(r.ack.status, "SUCCESS"); assert.equal(r.ack.profile.context, "OPD1"); assert.equal(r.ack.profile.tokenNumber, "1"); assert.equal(r.ack.abhaAddress, "ravi.k@sbx");
  let pts = (await sql("SELECT patient_id, abha_address, first_name, last_name, gender FROM patients WHERE abha_id='91-7777-8888-9999'")).rows;
  assert.equal(pts.length, 1); assert.equal(pts[0].last_name, "Kumar"); assert.equal(pts[0].gender, "male");
  // same code, same address, entry still open: one entry, same token, one patient
  r = await scan(me); assert.equal(r.ack.profile.tokenNumber, "1");
  assert.equal((await sql("SELECT 1 FROM abdm_queue WHERE patient_id=$1", [pts[0].patient_id])).rows.length, 1);
  // another ABHA address of the same person: same patient row, address updated
  r = await scan({ ...me, abhaAddress: "ravi.second@sbx" }); assert.equal(r.ack.abhaAddress, "ravi.second@sbx");
  pts = (await sql("SELECT abha_address FROM patients WHERE abha_id='91-7777-8888-9999'")).rows;
  assert.equal(pts.length, 1); assert.equal(pts[0].abha_address, "ravi.second@sbx");
  // a different counter: a new entry with its own token, same patient
  r = await scan({ ...me, abhaAddress: "ravi.second@sbx" }, "OPD2"); assert.equal(r.ack.profile.context, "OPD2"); assert.equal(r.ack.profile.tokenNumber, "1");
  assert.equal((await sql("SELECT 1 FROM abdm_queue WHERE patient_id=(SELECT patient_id FROM patients WHERE abha_id='91-7777-8888-9999')")).rows.length, 2);
  // closed entry, scan again: a new entry, still one patient
  const info = await get("/share/info"); assert.equal(info.b.hipId, "IN0000TEST"); assert.ok(info.b.queue.length >= 2);
  assert.equal((await post(`/share/queue/${info.b.queue.find((q) => q.counter_id === "OPD1").queue_id}/close`, {})).s, 200);
  r = await scan(me); assert.equal(r.ack.profile.tokenNumber, "2");
  assert.equal((await sql("SELECT 1 FROM patients WHERE abha_id='91-7777-8888-9999'")).rows.length, 1);
  // no ABHA number match but same name, mobile, gender, birth year: still the same person
  r = await scan({ name: "Ravi Kumar", gender: "M", yearOfBirth: "1985", phoneNumber: "9111122222", abhaAddress: "ravi.third@sbx" });
  assert.equal((await sql("SELECT 1 FROM patients WHERE first_name='Ravi' AND last_name='Kumar'")).rows.length, 1);
});

test("patients and a missing key are refused", async () => {
  user = { ...user, role: "patient" }; assert.equal((await post("/consent", { beneficiaryName: "x", agreed: AGREED })).s, 403);
  user = { ...user, role: "doctor" }; delete process.env.ABDM_CLIENT_ID; assert.equal((await post("/consent", { beneficiaryName: "x", agreed: AGREED })).s, 503);
});
