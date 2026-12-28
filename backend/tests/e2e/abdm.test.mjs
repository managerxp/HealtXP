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
const shares = [], outs = [];
let aadhaarMobileLast4 = "7930";
globalThis.fetch = async (url, o = {}) => {
  const u = String(url);
  if (!u.includes("abdm.gov.in")) return realFetch(url, o);
  const body = o.body ? JSON.parse(o.body) : {}, h = o.headers || {};
  calls.push(u.split("abdm.gov.in")[1]);
  if (u.endsWith("/patient-share/v3/on-share")) { shares.push(body); return { ok: true, status: 202, json: async () => ({}), text: async () => "" }; }
  if (u.includes("/sessions")) return ok({ accessToken: "t", expiresIn: 1200 });
  if (u.includes("/api/hiecm/") && !u.includes("/sessions")) { outs.push({ path: u.split("abdm.gov.in")[1], h, body }); return { ok: true, status: 202, json: async () => ({}), text: async () => "" }; }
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
const { dataCallbacks, pushUrlOk } = await import("../../routes/abdmData.js").then((m) => ({ dataCallbacks: m.dataCallbacks, pushUrlOk: m.pushUrlOk }));
const { newKeys, decryptFromProvider } = await import("../../utils/abdmCrypto.js");
const { hipCallbacks, hipStaff, setOtpSender } = await import("../../routes/abdmHip.js");
const { hiuCallbacks, hiuStaff } = await import("../../routes/abdmHiu.js");
const sentOtps = []; setOtpSender(async (m) => { sentOtps.push(m); }); // no real WhatsApp message in tests
const app = express(); app.use(express.json()); app.use((req, _r, n) => { req.user = user; n(); }); app.use(shareRouter); app.use(hipCallbacks); app.use(dataCallbacks); app.use(hiuCallbacks); app.use("/abdm/hip", hipStaff); app.use("/abdm/hiu", hiuStaff); app.use("/abdm", router);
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

const cb = async (path, body, hip = "IN0000TEST", auth = "Bearer x") => {
  const before = outs.length;
  const r = await realFetch(url("").replace("/abdm", path), { method: "POST", headers: { "Content-Type": "application/json", ...(auth ? { Authorization: auth } : {}), ...(hip ? { "X-HIP-ID": hip } : {}) }, body: JSON.stringify(body) });
  if (r.status === 202) for (let i = 0; i < 30 && outs.length === before; i++) await new Promise((z) => setTimeout(z, 100)); // the answer is handled after the 202
  await new Promise((z) => setTimeout(z, 150));
  return r.status;
};
const lastOut = (p) => [...outs].reverse().find((o) => o.path === p);

test("M2: link a patient (token, then care contexts), and answer the phone app's discover, init and confirm", async () => {
  const h = user.hospital_id;
  const ad = (await sql("INSERT INTO address (hospital_id) VALUES ($1) RETURNING address_id", [h])).rows[0].address_id;
  const co = (await sql("INSERT INTO communication (hospital_id, phone_number) VALUES ($1,'9222233333') RETURNING contact_id", [h])).rows[0].contact_id;
  const pid = (await sql("INSERT INTO patients (hospital_id, first_name, last_name, gender, date_of_birth, address_id, contact_id, umr_no, abha_id, abha_address) VALUES ($1,'Meera','Nair','female','1990-05-05',$2,$3,'UMR-M2','91-1234-5678-9012','meera@sbx') RETURNING patient_id", [h, ad, co])).rows[0].patient_id;
  await sql("INSERT INTO opd_visits (visit_id, patient_id, hospital_id, cheif_complaint) VALUES ('V-M2-1',$1,$2,'Cough'),('V-M2-2',$1,$2,'Headache'),('V-M2-E',$1,$2,NULL)", [pid, h]);
  await sql("UPDATE hospital_info SET abdm_hip_id='IN0000TEST' WHERE hospital_id=$1", [h]);

  let r = await get(`/hip/care-contexts/${pid}`);
  assert.equal(r.b.careContexts.length, 3); assert.equal(r.b.notFindable, 2, "visits with a record, not yet findable elsewhere"); assert.equal(r.b.nothingRecorded, 1);
  assert.match(r.b.careContexts[0].display, /^OPD records for \d\d \w{3} \d{4}$/, "no diagnosis in the name");

  // HIP initiated: token first
  r = await post(`/hip/link/${pid}`, {}); assert.equal(r.b.status, "waiting");
  const tok = lastOut("/api/hiecm/v3/token/generate-token");
  assert.equal(tok.h["X-HIP-ID"], "IN0000TEST"); assert.equal(tok.body.abhaAddress, "meera@sbx"); assert.equal(tok.body.abhaNumber, "91123456789012", "digits only");
  // callbacks without a bearer token, or answering nothing we sent, are refused
  assert.equal(await cb("/api/v3/hip/token/on-generate-token", { resp: { requestId: tok.h["REQUEST-ID"] }, linkToken: "LT1" }, null, ""), 401);
  assert.equal(await cb("/api/v3/hip/token/on-generate-token", { resp: { requestId: "never-sent" }, linkToken: "LT1" }, null), 404);
  assert.equal(await cb("/api/v3/hip/token/on-generate-token", { resp: { requestId: tok.h["REQUEST-ID"] }, linkToken: "LT1" }, null), 202);
  const link = lastOut("/api/hiecm/hip/v3/link/carecontext");
  assert.equal(link.h["X-LINK-TOKEN"], "LT1"); assert.equal(link.body.patient[0].careContexts.length, 2); assert.equal(link.body.patient[0].count, 2);
  assert.equal(await cb("/api/v3/link/on_carecontext", { resp: { requestId: link.h["REQUEST-ID"] } }, null), 202);
  r = await get(`/hip/care-contexts/${pid}`); assert.equal(r.b.notFindable, 0); assert.ok(r.b.tokenValidUntil);
  // a second link request reuses the valid token: no new token call
  const n = outs.filter((o) => o.path.endsWith("generate-token")).length;
  await post(`/hip/link/${pid}`, {}); assert.equal(outs.filter((o) => o.path.endsWith("generate-token")).length, n);

  // user initiated: new visit, patient pulls from the phone app
  await sql("INSERT INTO opd_visits (visit_id, patient_id, hospital_id, cheif_complaint) VALUES ('V-M2-3',$1,$2,'Rash')", [pid, h]);
  assert.equal(await cb("/api/v3/hip/patient/care-context/discover", { requestId: "d1", transactionId: "T1", patient: { id: "meera@sbx", name: "Meera Nair", gender: "F", yearOfBirth: 1991, verifiedIdentifiers: [{ type: "MOBILE", value: "+91 9222233333" }] } }, "NOPE"), 404);
  assert.equal(await cb("/api/v3/hip/patient/care-context/discover", { requestId: "d1", transactionId: "T1", patient: { id: "meera@sbx", name: "Meera Nair", gender: "F", yearOfBirth: 1991, verifiedIdentifiers: [{ type: "MOBILE", value: "+91 9222233333" }] } }), 202);
  let d = lastOut("/api/hiecm/user-initiated-linking/v3/patient/care-context/on-discover");
  assert.equal(d.body.response.requestId, "d1"); assert.equal(d.body.patient[0].careContexts.length, 1, "only the unlinked visit is offered"); assert.deepEqual(d.body.matchedBy, ["MOBILE"]);
  assert.equal(await cb("/api/v3/hip/patient/care-context/discover", { requestId: "d2", transactionId: "T2", patient: { name: "Meera Nair", yearOfBirth: 1930, verifiedIdentifiers: [{ type: "MOBILE", value: "9222233333" }] } }), 202);
  d = lastOut("/api/hiecm/user-initiated-linking/v3/patient/care-context/on-discover"); assert.equal(d.body.error.message, "No matching patient", "age outside five years: not a match");
  assert.equal(await cb("/api/v3/hip/link/care-context/init", { requestId: "i1", transactionId: "T1", patient: { id: "meera@sbx" } }), 202);
  const init = lastOut("/api/hiecm/user-initiated-linking/v3/link/care-context/on-init"); assert.ok(init.body.link.referenceNumber);
  assert.equal(sentOtps.length, 1); assert.equal(sentOtps[0].to, "9222233333"); assert.match(sentOtps[0].otp, /^\d{6}$/);
  const wrong = sentOtps[0].otp === "000000" ? "111111" : "000000";
  assert.equal(await cb("/api/v3/hip/link/care-context/confirm", { requestId: "c0", confirmation: { linkRefNumber: init.body.link.referenceNumber, token: wrong } }), 202);
  assert.equal(lastOut("/api/hiecm/user-initiated-linking/v3/link/care-context/on-confirm").body.error.message, "The code is wrong or has expired");
  assert.equal((await get(`/hip/care-contexts/${pid}`)).b.notFindable, 1, "nothing linked on a wrong code");
  assert.equal(await cb("/api/v3/hip/link/care-context/confirm", { requestId: "c1", confirmation: { linkRefNumber: init.body.link.referenceNumber, token: sentOtps[0].otp } }), 202);
  const conf = lastOut("/api/hiecm/user-initiated-linking/v3/link/care-context/on-confirm"); assert.equal(conf.body.patient[0].careContexts.length, 1); assert.equal(conf.body.response.requestId, "c1");
  r = await get(`/hip/care-contexts/${pid}`); assert.equal(r.b.notFindable, 0);
  // a code works once; and with no way to send it, linking is refused rather than skipped
  assert.equal(await cb("/api/v3/hip/link/care-context/confirm", { requestId: "c2", confirmation: { linkRefNumber: init.body.link.referenceNumber, token: sentOtps[0].otp } }), 202);
  assert.ok(lastOut("/api/hiecm/user-initiated-linking/v3/link/care-context/on-confirm").body.error);
  setOtpSender(async () => { throw new Error("WhatsApp is not set up for sending codes"); });
  assert.equal(await cb("/api/v3/hip/link/care-context/init", { requestId: "i2", transactionId: "T1", patient: {} }), 202);
  assert.equal(lastOut("/api/hiecm/user-initiated-linking/v3/link/care-context/on-init").body.error.message, "The code could not be sent");
});

test("M2: the OP consultation record is built from the visit and checked before sending", async () => {
  const h = user.hospital_id;
  const pid = (await sql("SELECT patient_id FROM patients WHERE umr_no='UMR-M2'")).rows[0].patient_id;
  const emp = (await sql("SELECT employee_id FROM employees WHERE hospital_id=$1 LIMIT 1", [h])).rows[0].employee_id;
  await sql("UPDATE opd_visits SET cheif_complaint='Fever for 3 days', diagnosis='Viral fever', icd_codes='[{\"icd_code\":\"B34.9\",\"condition_name\":\"Viral infection, unspecified\"}]' WHERE visit_id='V-M2-1'");
  await sql("INSERT INTO prescriptions (prescription_id, hospital_id, visit_id, prescribed_by, medicine) VALUES ('RX-M2-1',$1,'V-M2-1',$2,$3)", [h, emp, JSON.stringify([{ drug_name: "Paracetamol 500", generic_name: "Paracetamol", dosage: "500 mg", frequency: "1-0-1", no_of_days: 3, food_timing: "after food" }])]);
  const cc = (await get(`/hip/care-contexts/${pid}`)).b.careContexts.find((c) => c.reference_number === "OPD-V-M2-1");
  const r = await get(`/hip/bundle/${cc.care_context_id}`);
  assert.equal(r.s, 200); assert.deepEqual(r.b.problems, []); assert.equal(r.b.ok, true);
  const b = r.b.bundle, by = (t) => b.entry.filter((e) => e.resource.resourceType === t).map((e) => e.resource);
  assert.equal(b.type, "document"); assert.equal(b.entry[0].resource.resourceType, "Composition"); assert.equal(b.entry[0].resource.type.coding[0].code, "371530004");
  assert.deepEqual(b.entry[0].resource.section.map((x) => x.title), ["Chief complaints", "Medical History", "Medications"]);
  assert.equal(by("Patient")[0].identifier[0].value, "UMR-M2"); assert.equal(by("Organization")[0].identifier[0].value, "IN0000TEST");
  assert.equal(by("MedicationRequest")[0].dosageInstruction[0].text, "500 mg, 1-0-1, for 3 days, after food");
  assert.equal(by("Condition").find((c) => c.code.coding)?.code.coding[0].code, "B34.9");
  assert.ok(b.entry.every((e) => e.fullUrl === "urn:uuid:" + e.resource.id));
  // a visit with nothing recorded is flagged, and a reference that leaves the record is caught
  const empty = (await get(`/hip/care-contexts/${pid}`)).b.careContexts.find((c) => c.reference_number === "OPD-V-M2-E");
  assert.match((await get(`/hip/bundle/${empty.care_context_id}`)).b.problems[0], /Nothing is recorded/);
  const { checkBundle } = await import("../../utils/fhirOpConsult.js");
  const bad = structuredClone(b); bad.entry[0].resource.subject = { reference: "urn:uuid:elsewhere" };
  assert.match(checkBundle(bad)[0], /points to urn:uuid:elsewhere/);
  assert.equal((await get("/hip/bundle/999999")).s, 404);
});

test("M2: a granted consent lets the requester pull the record, encrypted, one page per visit", async () => {
  const pid = (await sql("SELECT patient_id FROM patients WHERE umr_no='UMR-M2'")).rows[0].patient_id;
  const pages = [];
  const sink = http.createServer((q, a) => { let t = ""; q.on("data", (c) => (t += c)); q.on("end", () => { pages.push(JSON.parse(t)); a.statusCode = 202; a.end(); }); });
  await new Promise((r) => sink.listen(0, r));
  const pushUrl = `http://localhost:${sink.address().port}/push`;
  const detail = { patient: { id: "meera@sbx" }, hiTypes: ["OPConsultation"], careContexts: [{ patientReference: "meera@sbx", careContextReference: "OPD-V-M2-1" }, { patientReference: "meera@sbx", careContextReference: "OPD-V-M2-E" }, { patientReference: "meera@sbx", careContextReference: "OPD-NOPE" }],
    permission: { accessMode: "VIEW", dateRange: { from: "2000-01-01T00:00:00Z", to: "2100-01-01T00:00:00Z" }, dataEraseAt: "2100-01-01T00:00:00Z" } };
  const notice = (status) => ({ requestId: "n-" + status, notification: { status, consentId: "CONSENT-1", consentDetail: detail } });
  // the notice itself: refused without a bearer token, acknowledged otherwise
  assert.equal(await cb("/api/v3/consent/request/hip/notify", notice("GRANTED"), "IN0000TEST", ""), 401);
  assert.equal(await cb("/api/v3/consent/request/hip/notify", notice("GRANTED")), 202);
  assert.deepEqual(lastOut("/api/hiecm/consent/v3/request/hip/on-notify").body.acknowledgement, { status: "OK", consentId: "CONSENT-1" });
  const hiu = newKeys();
  const ask = (over = {}, id = "r1") => cb("/api/v3/hip/health-information/request", { requestId: id, transactionId: "TX-" + id, hiRequest: { consent: { id: "CONSENT-1" }, dateRange: { from: "2000-01-01T00:00:00Z", to: "2100-01-01T00:00:00Z" }, dataPushUrl: pushUrl,
    keyMaterial: { cryptoAlg: "ECDH", curve: "Curve25519", dhPublicKey: { expiry: "2100-01-01T00:00:00Z", parameters: "x", keyValue: hiu.publicKey }, nonce: hiu.nonce }, ...over } });
  assert.equal(await ask(), 202);
  for (let i = 0; i < 40 && !outs.some((o) => o.path.endsWith("health-information/notify")); i++) await new Promise((z) => setTimeout(z, 100));
  assert.equal(lastOut("/api/hiecm/data-flow/v3/health-information/hip/on-request").body.hiRequest.sessionStatus, "ACKNOWLEDGED");
  assert.equal(pages.length, 1, "only the visit with a record is sent"); assert.equal(pages[0].pageCount, 1); assert.equal(pages[0].transactionId, "TX-r1");
  const e = pages[0].entries[0]; assert.equal(e.careContextReference, "OPD-V-M2-1"); assert.equal(e.media, "application/fhir+json");
  const plain = decryptFromProvider(e.content, { dhPublicKey: pages[0].keyMaterial.dhPublicKey.keyValue, nonce: pages[0].keyMaterial.nonce }, hiu);
  assert.equal(JSON.parse(plain).entry[0].resource.resourceType, "Composition"); assert.equal(crypto.createHash("md5").update(plain).digest("hex"), e.checksum);
  const done = lastOut("/api/hiecm/data-flow/v3/health-information/notify").body.notification;
  assert.equal(done.statusNotification.sessionStatus, "TRANSFERRED"); assert.equal(done.notifier.id, "IN0000TEST");
  const by = Object.fromEntries(done.statusNotification.statusResponses.map((x) => [x.careContextReference, x.hiStatus]));
  assert.deepEqual(by, { "OPD-V-M2-1": "DELIVERED", "OPD-V-M2-E": "ERRORED", "OPD-NOPE": "ERRORED" });
  // refusals: unknown consent, a push address on our own network, a revoked consent
  assert.equal(await cb("/api/v3/hip/health-information/request", { requestId: "r2", transactionId: "TX2", hiRequest: { consent: { id: "NOPE" }, dataPushUrl: pushUrl, keyMaterial: { dhPublicKey: hiu.publicKey, nonce: hiu.nonce } } }), 202);
  assert.equal(lastOut("/api/hiecm/data-flow/v3/health-information/hip/on-request").body.error.message, "Unknown consent");
  assert.equal(await ask({ dataPushUrl: "https://10.0.0.5/push" }, "r3"), 202);
  assert.equal(lastOut("/api/hiecm/data-flow/v3/health-information/hip/on-request").body.error.message, "The data push address is not acceptable");
  assert.equal(await cb("/api/v3/consent/request/hip/notify", notice("REVOKED")), 202);
  assert.equal(await ask({}, "r4"), 202);
  assert.equal(lastOut("/api/hiecm/data-flow/v3/health-information/hip/on-request").body.error.message, "Consent is not granted"); assert.equal(pages.length, 1, "nothing sent after revoke");
  assert.equal(pushUrlOk("https://hiu.example.org/x"), true); assert.equal(pushUrlOk("http://hiu.example.org/x"), false); assert.equal(pushUrlOk("https://127.0.0.1/x"), false); assert.equal(pushUrlOk("https://printer.local/x"), false);
  sink.close();
});

test("M2: lab report, invoice and discharge summary are built from their own records", async () => {
  const h = user.hospital_id;
  const pid = (await sql("SELECT patient_id FROM patients WHERE umr_no='UMR-M2'")).rows[0].patient_id;
  const c = new pg.Client({ connectionString: dbUrl }); await c.connect();
  await c.query("set session_replication_role = replica"); // skip the order / casesheet / service rows this test does not need
  const tid = (await c.query("INSERT INTO master_lab_tests (hospital_id, test_name) VALUES ($1,'Lipid profile') RETURNING test_id", [h])).rows[0].test_id;
  await c.query("INSERT INTO lab_test_result_entry (hospital_id, test_order_id, test_id, patient_id, visit_id, umr_no, result_data, ranges_data) VALUES ($1,1,$2,$3,'V-M2-1','UMR-M2',$4,$5)", [h, tid, pid, { Cholesterol: { value: 156, unit: "mg/dL" }, Note: { value: "clear" } }, { Cholesterol: "up to 200" }]);
  await c.query("INSERT INTO billing_invoice (patient_id, hospital_id, visits_id, invoice_number, total_amount, final_amount, is_paid) VALUES ($1,$2,'V-M2-1','INV-M2-1',500,450,true)", [pid, h]);
  const inv = (await c.query("SELECT id FROM billing_invoice WHERE invoice_number='INV-M2-1'")).rows[0].id;
  await c.query("INSERT INTO billing_invoice_items (invoice_id, service_id, service_name, quantity, unit_price, total_price) VALUES ($1,1,'Consultation',1,300,300),($1,2,'Lipid profile',1,200,200)", [inv]);
  await c.query("INSERT INTO discharge_summaries (hospital_id, patient_id, casesheet_id, admission_id, discharge_type, final_diagnosis_text, procedures_done, medications_prescribed, treatment_summary, advice_on_discharge) VALUES ($1,$2,1,77,'Home',$3,$4,$5,'Recovered well','Rest for a week')",
    [h, pid, JSON.stringify([{ condition_name: "Dengue fever", icd_code: "A90" }]), JSON.stringify(["IV fluids"]), JSON.stringify([{ drug_name: "Paracetamol", dosage: "500 mg", frequency: "1-0-1" }])]);
  await c.end();
  const cts = (await get(`/hip/care-contexts/${pid}`)).b.careContexts, by = (r) => cts.find((x) => x.reference_number === r);
  assert.equal(by("LAB-V-M2-1").hi_type, "DiagnosticReport"); assert.equal(by("BILL-V-M2-1").hi_type, "Invoice"); assert.equal(by("IPD-77").hi_type, "DischargeSummary");
  const bundle = async (r) => { const x = await get(`/hip/bundle/${by(r).care_context_id}`); assert.deepEqual(x.b.problems, [], r); return x.b.bundle; };
  const kinds = (b, t) => b.entry.filter((e) => e.resource.resourceType === t).map((e) => e.resource);
  const lab = await bundle("LAB-V-M2-1");
  assert.equal(lab.entry[0].resource.meta.profile[0].split("/").pop(), "DiagnosticReportRecord");
  assert.equal(kinds(lab, "DiagnosticReport")[0].code.text, "Lipid profile");
  const chol = kinds(lab, "Observation").find((o) => o.code.text === "Cholesterol"); assert.deepEqual(chol.valueQuantity, { value: 156, unit: "mg/dL" }); assert.equal(chol.referenceRange[0].text, "up to 200");
  assert.equal(kinds(lab, "Observation").find((o) => o.code.text === "Note").valueString, "clear");
  const bill = await bundle("BILL-V-M2-1"); const iv = kinds(bill, "Invoice")[0];
  assert.equal(iv.identifier[0].value, "INV-M2-1"); assert.equal(iv.status, "balanced"); assert.equal(iv.lineItem.length, 2); assert.equal(iv.totalNet.value, 450); assert.equal(iv.totalGross.value, 500);
  const dis = await bundle("IPD-77");
  assert.equal(dis.entry[0].resource.type.coding[0].code, "373942005"); assert.equal(kinds(dis, "Encounter")[0].class.code, "IMP");
  assert.equal(kinds(dis, "Condition")[0].code.coding[0].code, "A90"); assert.equal(kinds(dis, "Procedure")[0].code.text, "IV fluids"); assert.equal(kinds(dis, "MedicationRequest")[0].dosageInstruction[0].text, "500 mg, 1-0-1");
  assert.match(kinds(dis, "CarePlan")[0].description, /Recovered well\nRest for a week/);
  // linking sends each record type as its own group
  outs.length = 0;
  await sql("DELETE FROM abdm_link_tokens WHERE patient_id=$1", [pid]); await sql("UPDATE abdm_care_contexts SET linked_at=NULL WHERE patient_id=$1", [pid]);
  await sql("INSERT INTO abdm_link_tokens (hospital_id, patient_id, abha_address, token, expires_at) VALUES ($1,$2,'meera@sbx','LT9', NOW() + interval '1 day')", [h, pid]);
  assert.equal((await post(`/hip/link/${pid}`, {})).s, 200);
  for (let i = 0; i < 30 && !outs.some((o) => o.path.endsWith("/link/carecontext")); i++) await new Promise((z) => setTimeout(z, 100));
  const sent = outs.find((o) => o.path.endsWith("/link/carecontext")).body.patient;
  assert.deepEqual(sent.map((x) => x.hiType).sort(), ["DiagnosticReport", "DischargeSummary", "Invoice", "OPConsultation"]);
  assert.deepEqual(sent.find((x) => x.hiType === "Invoice").careContexts.map((x) => x.referenceNumber), ["BILL-V-M2-1"]);
});

const until = async (f) => { for (let i = 0; i < 50; i++) { if (await f()) return true; await new Promise((z) => setTimeout(z, 100)); } return false; };
const answer = async (path, body, hip = null) => { const r = await realFetch(url("").replace("/abdm", path), { method: "POST", headers: { "Content-Type": "application/json", Authorization: "Bearer x", ...(hip ? { "X-HIP-ID": hip } : {}) }, body: JSON.stringify(body) }); await new Promise((z) => setTimeout(z, 200)); return r.status; };
const outsOf = (p) => outs.filter((o) => o.path === p);

test("M3: ask for records, follow the answer, fetch every artefact, receive and decrypt, and lose access on revoke", async () => {
  const pid = (await sql("SELECT patient_id FROM patients WHERE umr_no='UMR-M2'")).rows[0].patient_id;
  const range = { from: "2020-01-01T00:00:00Z", to: "2100-01-01T00:00:00Z" };
  const ask = (over = {}) => post("/hiu/request", { patientId: pid, hiTypes: ["OPConsultation"], from: "2020-01-01", to: "2030-01-01", ...over });
  // not ready: said up front, nothing sent
  delete process.env.ABDM_PUBLIC_URL;
  let r = await get("/hiu/ready"); assert.equal(r.b.ok, false); assert.match(r.b.missing[0], /ABDM_PUBLIC_URL/);
  const before = outs.length; r = await ask(); assert.equal(r.s, 400); assert.match(r.b.message, /Cannot ask for records yet/); assert.equal(outs.length, before);
  process.env.ABDM_PUBLIC_URL = "http://localhost:" + srv.address().port;
  assert.equal((await get("/hiu/ready")).b.ok, true);
  assert.equal((await ask({ hiTypes: [] })).s, 400); assert.equal((await ask({ hiTypes: ["Nonsense"] })).s, 400); assert.equal((await ask({ from: "2030-01-01", to: "2020-01-01" })).s, 400);

  // raise the request
  r = await ask(); assert.equal(r.s, 200); assert.equal(r.b.status, "REQUESTED");
  const init = lastOut("/api/hiecm/consent/v3/request/init");
  assert.equal(init.h["X-HIU-ID"], "IN0000TEST"); assert.equal(init.body.consent.patient.id, "meera@sbx"); assert.equal(init.body.consent.hiu.id, "IN0000TEST"); assert.deepEqual(init.body.consent.hiTypes, ["OPConsultation"]); assert.equal(init.body.consent.purpose.code, "CAREMGT");
  assert.equal(await answer("/api/v3/hiu/consent/request/on-init", { consentRequest: { id: "CR-1" }, response: { requestId: init.h["REQUEST-ID"] } }), 202);
  r = await get("/hiu/requests/" + pid); assert.equal(r.b.requests[0].abdm_request_id, "CR-1"); assert.equal(r.b.requests[0].status, "REQUESTED");

  // the patient grants: two artefacts, and both are fetched
  assert.equal(await answer("/api/v3/hiu/consent/request/notify", { requestId: "n0", notification: { consentRequestId: "CR-1", status: "GRANTED", consentArtefacts: [{ id: "ART-1" }, { id: "ART-2" }] } }, "NOPE"), 404);
  assert.equal(await answer("/api/v3/hiu/consent/request/notify", { requestId: "n1", notification: { consentRequestId: "CR-1", status: "GRANTED", consentArtefacts: [{ id: "ART-1" }, { id: "ART-2" }] } }, "IN0000TEST"), 202);
  await until(() => outsOf("/api/hiecm/consent/v3/fetch").length >= 2 && outsOf("/api/hiecm/consent/v3/request/hiu/on-notify").length >= 1);
  assert.deepEqual(lastOut("/api/hiecm/consent/v3/request/hiu/on-notify").body.acknowledgement.map((a) => a.consentId), ["ART-1", "ART-2"]);
  const fetches = outsOf("/api/hiecm/consent/v3/fetch"); assert.deepEqual(fetches.map((f) => f.body.consentId).sort(), ["ART-1", "ART-2"]);
  assert.equal((await get("/hiu/requests/" + pid)).b.requests[0].status, "GRANTED");

  // each artefact comes back with its consent: then we ask the other hospital for the records
  const detail = (id) => ({ consentId: id, patient: { id: "meera@sbx" }, hip: { id: "IN0000HIP" }, hiTypes: ["OPConsultation"], permission: { accessMode: "VIEW", dateRange: range, dataEraseAt: "2100-01-01T00:00:00Z" } });
  for (const f of fetches) assert.equal(await answer("/api/v3/hiu/consent/on-fetch", { consent: { status: "GRANTED", consentDetail: detail(f.body.consentId) }, response: { requestId: f.h["REQUEST-ID"] } }), 202);
  await until(() => outsOf("/api/hiecm/data-flow/v3/health-information/request").length >= 2);
  const hirs = outsOf("/api/hiecm/data-flow/v3/health-information/request"); assert.equal(hirs.length, 2, "one request for records per artefact");
  const one = hirs.find((x) => x.body.hiRequest.consent.id === "ART-1").body.hiRequest, two = hirs.find((x) => x.body.hiRequest.consent.id === "ART-2").body.hiRequest;
  assert.match(one.dataPushUrl, new RegExp("^http://localhost:\\d+/api/abdm/hiu/push/[0-9a-f-]{36}$")); assert.equal(one.keyMaterial.curve, "curve25519"); assert.notEqual(one.dataPushUrl, two.dataPushUrl);
  assert.equal(await answer("/api/v3/hiu/health-information/on-request", { hiRequest: { transactionId: "TXN-1", sessionStatus: "ACKNOWLEDGED" }, response: { requestId: hirs.find((x) => x.body.hiRequest.consent.id === "ART-1").h["REQUEST-ID"] } }), 202);

  // stand-in for the other hospital: encrypts one of our own records for the key we sent, posts it to the address we gave
  const cc = (await get("/hip/care-contexts/" + pid)).b.careContexts.find((c) => c.reference_number === "OPD-V-M2-1");
  const bundle = (await get("/hip/bundle/" + cc.care_context_id)).b.bundle, plain = JSON.stringify(bundle);
  const { encryptForRequester } = await import("../../utils/abdmCrypto.js");
  const page = (req, content, over = {}) => { const e = encryptForRequester(content, { dhPublicKey: req.keyMaterial.dhPublicKey.keyValue, nonce: req.keyMaterial.nonce });
    return { pageNumber: 1, pageCount: 1, transactionId: "TXN-1", entries: [{ content: e.data, media: "application/fhir+json", checksum: crypto.createHash("md5").update(plain).digest("hex"), careContextReference: "OPD-V-M2-1" }],
      keyMaterial: { cryptoAlg: "ECDH", curve: "Curve25519", dhPublicKey: { keyValue: e.keyMaterial.dhPublicKey }, nonce: e.keyMaterial.nonce }, ...over }; };
  const push = (u, b) => realFetch(u, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(b) }).then((x) => x.status);
  assert.equal(await push(one.dataPushUrl.replace(/[0-9a-f-]{36}$/, "00000000-0000-0000-0000-000000000000"), page(one, plain)), 404, "an unknown address gets nothing");
  const n0 = outsOf("/api/hiecm/data-flow/v3/health-information/notify").length;
  assert.equal(await push(one.dataPushUrl, page(one, plain)), 202);
  await until(() => outsOf("/api/hiecm/data-flow/v3/health-information/notify").length > n0);
  let note = lastOut("/api/hiecm/data-flow/v3/health-information/notify").body.notification;
  assert.equal(note.notifier.type, "HIU"); assert.equal(note.statusNotification.sessionStatus, "RECEIVED"); assert.equal(note.statusNotification.hipId, "IN0000HIP"); assert.equal(note.statusNotification.statusResponses[0].hiStatus, "OK");
  assert.equal(await push(one.dataPushUrl, page(one, plain)), 404, "a finished transfer takes nothing more");
  assert.equal((await sql("SELECT private_key FROM abdm_fetches WHERE consent_id='ART-1'")).rows[0].private_key, null, "our key is dropped once the records are in");

  // a record that cannot be read is reported, never stored
  const n1 = outsOf("/api/hiecm/data-flow/v3/health-information/notify").length;
  const bad = page(two, plain); bad.entries[0].content = Buffer.from("not a record").toString("base64");
  assert.equal(await push(two.dataPushUrl, bad), 202); await until(() => outsOf("/api/hiecm/data-flow/v3/health-information/notify").length > n1);
  note = lastOut("/api/hiecm/data-flow/v3/health-information/notify").body.notification; assert.equal(note.statusNotification.sessionStatus, "FAILED"); assert.equal(note.statusNotification.statusResponses[0].hiStatus, "ERRORED");
  assert.equal((await sql("SELECT count(*)::int AS n FROM abdm_received WHERE consent_id='ART-2'")).rows[0].n, 0);

  // the doctor sees the record while the consent holds
  r = await get("/hiu/records/" + pid); assert.equal(r.b.records.length, 1); assert.equal(r.b.records[0].hi_type, "OPConsultation"); assert.equal(r.b.records[0].consent_status, "GRANTED");
  const v = await get("/hiu/record/" + r.b.records[0].received_id); assert.equal(v.s, 200); assert.equal(v.b.bundle.resourceType, "Bundle");
  assert.ok(v.b.summary.sections.some((s) => s.lines.some((l) => /Paracetamol/.test(l))), "medicines are readable"); assert.equal(v.b.summary.patient, "Meera Nair");
  // revoked: no more access, and the stored copy is erased
  assert.equal(await answer("/api/v3/hiu/consent/request/notify", { requestId: "n2", notification: { consentRequestId: "CR-1", status: "REVOKED", consentArtefacts: [{ id: "ART-1" }] } }, "IN0000TEST"), 202);
  const gone = await get("/hiu/record/" + r.b.records[0].received_id); assert.equal(gone.s, 403); assert.match(gone.b.message, /revoked/);
  assert.equal((await sql("SELECT content FROM abdm_received WHERE consent_id='ART-1'")).rows[0].content, null);
  assert.equal((await get("/hiu/requests/" + pid)).b.requests[0].artefacts.find((a) => a.consent_id === "ART-1").status, "REVOKED");

  // denied, and a refusal that carries ABDM's own words
  assert.equal((await ask()).s, 200); const i2 = lastOut("/api/hiecm/consent/v3/request/init");
  await answer("/api/v3/hiu/consent/request/on-init", { consentRequest: { id: "CR-2" }, response: { requestId: i2.h["REQUEST-ID"] } });
  const f0 = outsOf("/api/hiecm/consent/v3/fetch").length;
  await answer("/api/v3/hiu/consent/request/notify", { requestId: "n3", notification: { consentRequestId: "CR-2", status: "DENIED" } }, "IN0000TEST");
  assert.equal((await get("/hiu/requests/" + pid)).b.requests[0].status, "DENIED"); assert.equal(outsOf("/api/hiecm/consent/v3/fetch").length, f0, "nothing is fetched for a denial");
  assert.equal((await ask()).s, 200); const i3 = lastOut("/api/hiecm/consent/v3/request/init");
  await answer("/api/v3/hiu/consent/request/on-init", { error: { code: "ABDM-1062", message: "Patient is not reachable" }, response: { requestId: i3.h["REQUEST-ID"] } });
  const last = (await get("/hiu/requests/" + pid)).b.requests[0]; assert.equal(last.status, "ERROR"); assert.equal(last.message, "Patient is not reachable");
});

test("patients and a missing key are refused", async () => {
  user = { ...user, role: "patient" }; assert.equal((await post("/consent", { beneficiaryName: "x", agreed: AGREED })).s, 403);
  user = { ...user, role: "doctor" }; delete process.env.ABDM_CLIENT_ID; assert.equal((await post("/consent", { beneficiaryName: "x", agreed: AGREED })).s, 503);
});
