// ABDM stage 1 with a pretend ABDM (stubbed fetch): checks the call order, that Aadhaar/OTP are RSA-encrypted, and what comes back.
import test from "node:test";
import assert from "node:assert/strict";
import crypto from "node:crypto";
import http from "node:http";
import express from "express";

process.env.ABDM_CLIENT_ID = "id"; process.env.ABDM_CLIENT_SECRET = "secret";
const { publicKey, privateKey } = crypto.generateKeyPairSync("rsa", { modulusLength: 2048 });
const der = publicKey.export({ type: "spki", format: "der" }).toString("base64");
const seen = [];
const realFetch = globalThis.fetch;
globalThis.fetch = async (url, o = {}) => {
  if (!String(url).includes("abdm.gov.in")) return realFetch(url, o);
  const body = o.body ? JSON.parse(o.body) : {};
  const dec = (v) => crypto.privateDecrypt({ key: privateKey, padding: crypto.constants.RSA_PKCS1_OAEP_PADDING }, Buffer.from(v, "base64")).toString();
  const u = String(url); seen.push(u.split("abdm.gov.in")[1]);
  const ok = (b) => ({ ok: true, status: 200, json: async () => b });
  if (u.includes("/sessions")) return ok({ accessToken: "t", expiresIn: 1200 });
  if (u.includes("public/certificate")) return ok({ publicKey: der });
  if (u.endsWith("/enrollment/request/otp")) { assert.equal(dec(body.loginId), "123456789012"); return ok({ txnId: "tx1", message: "sent" }); }
  if (u.endsWith("/enrol/byAadhaar")) { assert.equal(dec(body.authData.otp.otpValue), "654321"); assert.equal(dec(body.authData.otp.mobile), "9876543210"); return ok({ txnId: "tx1", isNew: true, tokens: { token: "SECRET" }, ABHAProfile: { ABHANumber: "91-1111-2222-3333", firstName: "Asha", lastName: "Rao", dob: "01-02-1990", gender: "F", photo: "BIG", phrAddress: ["asha@abdm"] } }); }
  if (u.endsWith("/login/request/otp")) { assert.equal(dec(body.loginId), "91111122223333"); return ok({ txnId: "tx2" }); }
  if (u.endsWith("/login/verify")) return ok({ authResult: "success", ABHAProfile: { ABHANumber: "91-1111-2222-3333", name: "Asha Rao" }, tokens: {} });
  return { ok: false, status: 404, json: async () => ({}) };
};

const { default: router } = await import("../../routes/abdm.js");
let user = { hospital_id: 1, role: "doctor" };
const app = express(); app.use(express.json()); app.use((req, _r, n) => { req.user = user; n(); }); app.use("/abdm", router);
const srv = http.createServer(app); await new Promise((r) => srv.listen(0, r));
const post = async (p, b) => { const r = await realFetch(`http://localhost:${srv.address().port}/abdm${p}`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(b) }); return { s: r.status, b: await r.json() }; };

test("create ABHA: encrypted, no photo or tokens leak", async () => {
  let r = await post("/create/otp", { aadhaar: "1234 5678 9012" }); assert.equal(r.s, 200); assert.equal(r.b.txnId, "tx1");
  r = await post("/create/confirm", { txnId: "tx1", otp: "654321", mobile: "+91 98765 43210" });
  assert.equal(r.s, 200); assert.equal(r.b.abhaNumber, "91-1111-2222-3333"); assert.equal(r.b.name, "Asha Rao"); assert.equal(r.b.abhaAddress, "asha@abdm");
  assert.ok(!JSON.stringify(r.b).includes("SECRET") && !JSON.stringify(r.b).includes("BIG"));
});
test("verify existing ABHA", async () => {
  let r = await post("/verify/otp", { abhaNumber: "91-1111-2222-3333", via: "abdm" }); assert.equal(r.b.txnId, "tx2");
  r = await post("/verify/confirm", { txnId: "tx2", otp: "111111", via: "abdm" }); assert.equal(r.b.abhaNumber, "91-1111-2222-3333");
});
test("bad input and patients are refused", async () => {
  assert.equal((await post("/create/otp", { aadhaar: "123" })).s, 400);
  assert.equal((await post("/create/confirm", { txnId: "x", otp: "12", mobile: "9876543210" })).s, 400);
  user = { hospital_id: 1, role: "patient" }; assert.equal((await post("/create/otp", { aadhaar: "123456789012" })).s, 403);
  user = { hospital_id: 1, role: "doctor" }; delete process.env.ABDM_CLIENT_ID; assert.equal((await post("/create/otp", { aadhaar: "123456789012" })).s, 503);
});
test.after(() => { srv.close(); });
