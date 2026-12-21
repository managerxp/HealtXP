// The WhatsApp Inbox: patient messages are kept per clinic, staff answer them, and clinics never see each other's chats. Meta is faked.
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { createServer } from "node:http";
import { createHmac } from "node:crypto";
import pg from "pg";
import { env, resetDb, startServer, api, adminToken } from "./harness.mjs";

let server, meta;
const id = {}, tok = {}, sent = [];
let metaMode = "ok";
const SECRET = "app-secret-for-tests", BASE = "http://localhost:6199", password = "E2e-Passw0rd!";
const sql = async (text, values) => {
  const c = new pg.Client({ connectionString: Object.assign(new URL(env.DATABASE_URL), { pathname: "/xp1_test" }).href });
  await c.connect();
  try { return await c.query(text, values); } finally { await c.end(); }
};
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const incoming = (from, text, msgId) => {
  const body = JSON.stringify({ entry: [{ changes: [{ value: { metadata: { phone_number_id: "111" }, messages: [{ from, id: msgId, type: "text", text: { body: text } }] } }] }] });
  return fetch(`${BASE}/api/whatsapp/webhook`, { method: "POST", headers: { "content-type": "application/json", "x-hub-signature-256": `sha256=${createHmac("sha256", SECRET).update(body).digest("hex")}` }, body });
};

before(async () => {
  meta = createServer((req, res) => {
    let body = "";
    req.on("data", (d) => (body += d));
    req.on("end", () => {
      if (req.method === "GET") { // the number's health
        if (metaMode === "expired") { res.statusCode = 400; return res.end(JSON.stringify({ error: { code: 190 } })); }
        return res.end(JSON.stringify({ display_phone_number: "+91 99999 00000", verified_name: "Test Clinic", quality_rating: metaMode === "red" ? "RED" : "GREEN", status: "CONNECTED", name_status: "APPROVED" }));
      }
      sent.push({ url: req.url, body: JSON.parse(body) });
      res.end(JSON.stringify({ messages: [{ id: `wamid.out${sent.length}` }] }));
    });
  }).listen(6195);
  await resetDb();
  server = await startServer({ extraEnv: { WHATSAPP_GRAPH_URL: "http://localhost:6195", WHATSAPP_TOKEN: "env-token", WHATSAPP_PHONE_ID: "111", WHATSAPP_APP_SECRET: SECRET } });
  const root = await adminToken();
  for (const [h, phone] of [["a", "9000000601"], ["b", "9000000602"]]) {
    const email = `${h}.inbox@example.test`;
    const r = await api("POST", "/api/hospital-info", { token: root, body: { country_id: 1, hospital_name: `Inbox ${h.toUpperCase()}`, email, password, admin_first_name: h, admin_last_name: "Owner" } });
    assert.equal(r.status, 201, JSON.stringify(r.data).slice(0, 200));
    id[h] = r.data.data.hospital.id;
    tok[h] = (await api("POST", "/api/auth/login", { body: { email, password } })).data.token;
    await api("POST", "/api/patients", { token: tok[h], body: { hospital_id: id[h], FirstName: "Pat" + h, LastName: "Inbox", Gender: "Male", DateOfBirth: "1990-01-01", PhoneNumber: phone, PrivacyConsent: "true" } });
  }
}, { timeout: 600000 });
after(() => { server?.stop(); meta?.close(); });

test("a patient's message is saved under their own clinic and shows as unread", async () => {
  assert.equal((await incoming("919000000601", "Can I come at 5?", "wamid.i1")).status, 200);
  assert.equal((await incoming("919000000601", "Can I come at 5?", "wamid.i1")).status, 200); // Meta retry: saved once
  await wait(500);
  const a = await api("GET", "/api/whatsapp-inbox", { token: tok.a });
  assert.equal(a.data.length, 1);
  assert.equal(a.data[0].unread, 1);
  assert.equal(a.data[0].patient_name, "Pata Inbox");
  assert.deepEqual((await api("GET", "/api/whatsapp-inbox", { token: tok.b })).data, []);
  assert.equal((await api("GET", "/api/whatsapp-inbox/unread", { token: tok.a })).data.unread, 1);
});

test("opening the chat marks it read; clinic B cannot read it", async () => {
  const t = await api("GET", "/api/whatsapp-inbox/919000000601", { token: tok.a });
  assert.equal(t.data.messages.length, 1);
  assert.equal(t.data.can_reply, true);
  assert.equal((await api("GET", "/api/whatsapp-inbox/unread", { token: tok.a })).data.unread, 0);
  assert.deepEqual((await api("GET", "/api/whatsapp-inbox/919000000601", { token: tok.b })).data.messages, []);
});

test("staff reply goes out on WhatsApp and appears in the chat", async () => {
  const r = await api("POST", "/api/whatsapp-inbox/919000000601", { token: tok.a, body: { text: "Yes, 5 pm is fine." } });
  assert.equal(r.status, 201);
  assert.equal(sent.at(-1).body.text.body, "Yes, 5 pm is fine.");
  const t = await api("GET", "/api/whatsapp-inbox/919000000601", { token: tok.a });
  assert.deepEqual(t.data.messages.map((m) => m.direction), ["in", "out"]);
});

test("after 24 hours a plain reply is refused", async () => {
  await sql("UPDATE whatsapp_messages SET created_at = NOW() - INTERVAL '25 hours' WHERE direction = 'in'");
  const before = sent.length;
  const r = await api("POST", "/api/whatsapp-inbox/919000000601", { token: tok.a, body: { text: "Hello again" } });
  assert.equal(r.status, 409);
  assert.equal(sent.length, before);
  assert.equal((await api("GET", "/api/whatsapp-inbox/919000000601", { token: tok.a })).data.can_reply, false);
});

test("clinic B cannot answer a patient who never wrote to it", async () => {
  assert.equal((await api("POST", "/api/whatsapp-inbox/919000000601", { token: tok.b, body: { text: "Hi" } })).status, 409);
});

test("chats quiet for 90 days are deleted whole; a chat with a recent message keeps its old ones", async () => {
  process.env.DATABASE_URL = Object.assign(new URL(env.DATABASE_URL), { pathname: "/xp1_test" }).href;
  const { forgetOldChats } = await import("../../services/whatsappInbox.js");
  await sql("DELETE FROM whatsapp_messages");
  const add = (phone, days) => sql("INSERT INTO whatsapp_messages (hospital_id, phone, direction, body, created_at) VALUES ($1,$2,'in','x', NOW() - make_interval(days => $3))", [id.a, phone, days]);
  await add("911111111111", 100); await add("911111111111", 95);   // quiet: goes
  await add("922222222222", 120); await add("922222222222", 5);    // came back: stays, with the old one
  await sql("INSERT INTO whatsapp_notes (hospital_id, phone, body) VALUES ($1,'911111111111','old note'), ($1,'922222222222','kept note')", [id.a]);
  assert.equal(await forgetOldChats(), 2);
  assert.deepEqual((await sql("SELECT body FROM whatsapp_notes")).rows, [{ body: "kept note" }]);
  assert.deepEqual((await sql("SELECT phone, COUNT(*)::int AS n FROM whatsapp_messages GROUP BY phone")).rows, [{ phone: "922222222222", n: 2 }]);
});

const statusHook = (waId, status) => {
  const body = JSON.stringify({ entry: [{ changes: [{ value: { metadata: { phone_number_id: "111" }, statuses: [{ id: waId, status }] } }] }] });
  return fetch(`${BASE}/api/whatsapp/webhook`, { method: "POST", headers: { "content-type": "application/json", "x-hub-signature-256": `sha256=${createHmac("sha256", SECRET).update(body).digest("hex")}` }, body });
};

test("a sent reply shows Sent, Delivered, Read and never moves backwards", async () => {
  await sql("DELETE FROM whatsapp_messages");
  await incoming("919000000601", "Hi again", "wamid.i9");
  await wait(400);
  assert.equal((await api("POST", "/api/whatsapp-inbox/919000000601", { token: tok.a, body: { text: "Hello!" } })).status, 201);
  const waId = (await sql("SELECT wa_message_id FROM whatsapp_messages WHERE direction = 'out'")).rows[0].wa_message_id;
  const state = async () => (await api("GET", "/api/whatsapp-inbox/919000000601", { token: tok.a })).data.messages.find((m) => m.direction === "out").status;
  assert.equal(await state(), "sent");
  for (const [s, want] of [["delivered", "delivered"], ["read", "read"], ["delivered", "read"]]) {
    assert.equal((await statusHook(waId, s)).status, 200);
    await wait(300);
    assert.equal(await state(), want);
  }
  await statusHook(waId, "failed");
  await wait(300);
  assert.equal(await state(), "failed");
});

test("quick replies are saved per clinic", async () => {
  const made = await api("POST", "/api/whatsapp-inbox/quick-replies", { token: tok.a, body: { title: "Timings", body: "We are open 9 to 5." } });
  assert.equal(made.status, 201);
  assert.equal((await api("GET", "/api/whatsapp-inbox/quick-replies", { token: tok.a })).data.length, 1);
  assert.deepEqual((await api("GET", "/api/whatsapp-inbox/quick-replies", { token: tok.b })).data, []);
  assert.equal((await api("POST", "/api/whatsapp-inbox/quick-replies", { token: tok.a, body: { title: "", body: "x" } })).status, 400);
  await api("DELETE", `/api/whatsapp-inbox/quick-replies/${made.data.reply_id}`, { token: tok.b }); // another clinic cannot remove it
  assert.equal((await api("GET", "/api/whatsapp-inbox/quick-replies", { token: tok.a })).data.length, 1);
  await api("DELETE", `/api/whatsapp-inbox/quick-replies/${made.data.reply_id}`, { token: tok.a });
  assert.deepEqual((await api("GET", "/api/whatsapp-inbox/quick-replies", { token: tok.a })).data, []);
});

test("a chat can be handed to a staff member of the same clinic only", async () => {
  const mine = (await api("GET", "/api/whatsapp-inbox/staff", { token: tok.a })).data[0];
  const theirs = (await api("GET", "/api/whatsapp-inbox/staff", { token: tok.b })).data[0];
  assert.equal((await api("PUT", "/api/whatsapp-inbox/919000000601/assign", { token: tok.a, body: { employee_id: theirs.employee_id } })).status, 400);
  assert.equal((await api("PUT", "/api/whatsapp-inbox/919000000601/assign", { token: tok.a, body: { employee_id: mine.employee_id } })).status, 200);
  const chat = (await api("GET", "/api/whatsapp-inbox", { token: tok.a })).data[0];
  assert.equal(chat.assigned_to, mine.employee_id);
  assert.equal(chat.assigned_name, mine.name);
  await api("PUT", "/api/whatsapp-inbox/919000000601/assign", { token: tok.a, body: { employee_id: null } });
  assert.equal((await api("GET", "/api/whatsapp-inbox", { token: tok.a })).data[0].assigned_to, null);
});

test("the connection check explains in plain words, and notes stay with their clinic", async () => {
  const ok = (await api("GET", "/api/whatsapp-inbox/health", { token: tok.a })).data;
  assert.equal(ok.connected, true);
  assert.equal(ok.number, "+91 99999 00000");
  assert.match(ok.quality, /High/);
  metaMode = "red";
  assert.match((await api("GET", "/api/whatsapp-inbox/health", { token: tok.a })).data.problems[0], /Low/);
  metaMode = "expired";
  const bad = (await api("GET", "/api/whatsapp-inbox/health", { token: tok.a })).data;
  assert.equal(bad.connected, false);
  assert.match(bad.problems[0], /Connect WhatsApp again/);
  metaMode = "ok";
});

test("staff notes on a chat are saved, shown with the author, and private to the clinic", async () => {
  assert.equal((await api("POST", "/api/whatsapp-inbox/919000000601/notes", { token: tok.a, body: { body: "Wants an evening slot" } })).status, 201);
  assert.equal((await api("POST", "/api/whatsapp-inbox/919000000601/notes", { token: tok.a, body: { body: "  " } })).status, 400);
  const t = (await api("GET", "/api/whatsapp-inbox/919000000601", { token: tok.a })).data;
  assert.equal(t.notes.length, 1);
  assert.equal(t.notes[0].body, "Wants an evening slot");
  assert.ok(t.notes[0].author);
  assert.deepEqual((await api("GET", "/api/whatsapp-inbox/919000000601", { token: tok.b })).data.notes, []);
  assert.equal(sent.filter((m) => /evening slot/.test(JSON.stringify(m))).length, 0); // never sent to the patient
});
