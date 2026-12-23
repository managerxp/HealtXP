// A patient asks WhatsApp "do you have paracetamol?" and is told if the pharmacy has it; tablet reminders go out at the morning, lunch and
// night times from the prescription, only for medicines taken then, once, and stop when the patient writes STOP. WhatsApp is faked.
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { createServer } from "node:http";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import pg from "pg";
import { env, resetDb, startServer, api, adminToken } from "./harness.mjs";

let server, wa, token, staffToken, hospital;
const sent = [], ids = {}, umr = {};
const url = Object.assign(new URL(env.DATABASE_URL), { pathname: "/xp1_test" }).href;
const db = async (sql, args, replica) => {
  const c = new pg.Client({ connectionString: url });
  await c.connect();
  await c.query("set session_replication_role = replica"); // only the rows this test needs, no lookup tables
  const r = await c.query(sql, args);
  await c.end();
  return r.rows;
};
const staff = (method, path, body) => api(method, path, { token: staffToken, body });
const settle = () => new Promise((r) => setTimeout(r, 600));
const childEnv = { ...process.env, ...env, DATABASE_URL: url, WHATSAPP_API_URL: "http://localhost:6196/send", WHATSAPP_PRODUCT_TOKEN: "t", WHATSAPP_FROM_NUMBER: "910000000000", WHATSAPP_MEDICINE_REMINDER_TEMPLATE: "medicine_reminder", WHATSAPP_TOKEN: "", WHATSAPP_PHONE_ID: "" };
const run = (code, extra = {}) => promisify(execFile)(process.execPath, ["-e", code], { cwd: new URL("../..", import.meta.url), env: { ...childEnv, ...extra } });
// the time of day is passed in, so the test does not wait for 8 o'clock
const remind = (h, m) => run(`import("./services/medicineReminderNotify.js").then((x) => { const t = new Date(); t.setHours(${h}, ${m}, 0, 0); return x.sendMedicineReminders(undefined, t); }).then(() => process.exit(0))`);
const stop = (phone) => run(`import("./services/medicineReminderNotify.js").then((x) => x.handleStop("${phone}", "STOP", async (m) => console.log("REPLY " + m.text), ${hospital})).then(() => process.exit(0))`);
// what the patient is answered, one line per answer
const ask = async (text, id, from = "919000000611") => {
  const { stdout } = await run(`import("./services/medicineReply.js").then((x) => x.handleMedicineQuestion("${from}", ${JSON.stringify(text)}, "${id}", async (m) => console.log("REPLY " + JSON.stringify(m.text)), ${hospital})).then(() => process.exit(0))`);
  return stdout.split("\n").filter((l) => l.startsWith("REPLY ")).map((l) => JSON.parse(l.slice(6)));
};
// a photo: the download and the AI reading are faked (names = what the AI "read"; null = AI not set up)
const photo = async (id, names) => {
  const code = `import("./services/medicineReply.js").then((x) => x.handleMedicinePhoto("919000000611", "media1", "${id}", async (m) => console.log("REPLY " + JSON.stringify(m.text)), ${hospital}, async () => ${JSON.stringify(names ?? [])}, async () => "data:image/png;base64,AA==")).then(() => process.exit(0))`;
  const { stdout } = await run(code, names ? { AI_BASE_URL: "http://x", AI_MODEL: "x" } : {});
  return stdout.split("\n").filter((l) => l.startsWith("REPLY ")).map((l) => JSON.parse(l.slice(6)));
};
const setAutopilot = async (job, enabled, mode) =>
  assert.equal((await staff("PUT", `/api/autopilot/${job}`, { enabled, mode, quiet_from: "00:00", quiet_to: "00:00" })).status, 200);
const texts = () => sent.map((b) => b.messages.msg[0].richContent.conversation[0].template.whatsapp.components[0].parameters.map((p) => p.text));

before(async () => {
  wa = createServer((req, res) => {
    let body = "";
    req.on("data", (d) => (body += d));
    req.on("end", () => { sent.push(JSON.parse(body)); res.end("{}"); });
  }).listen(6196);
  await resetDb();
  server = await startServer();
  token = await adminToken();
  const h = await api("POST", "/api/hospital-info", { token, body: { country_id: 1, hospital_name: "Mr Clinic", email: "mr.admin@example.test", password: "E2e-Passw0rd!", contact_number: "9000000601", admin_first_name: "A", admin_last_name: "B", facility_type: "clinic" } });
  hospital = h.data.data.hospital.id;
  staffToken = (await api("POST", "/api/auth/login", { body: { email: "mr.admin@example.test", password: "E2e-Passw0rd!" } })).data.token;
  for (const [k, phone] of [["yes", "9000000611"], ["no", "9000000622"]]) {
    const p = await api("POST", "/api/patients", { token, body: { hospital_id: hospital, FirstName: k, LastName: "Patient", PhoneNumber: phone } });
    ids[k] = p.data.patient_id ?? p.data.data?.patient_id ?? p.data.patient?.patient_id;
    umr[k] = (await db("select umr_no from patients where patient_id = $1", [ids[k]]))[0].umr_no;
  }
  await db("update communication set whatsapp_opt_in = true where phone_number = '9000000611'");
  await db("insert into store_master (store_id, hospital_id, store_name, store_code, store_type) values (901,$1,'Pharmacy','P1','Pharmacy')", [hospital]);
  await db("insert into item_master (item_id, hospital_id, item_code, item_name, category_id, uom_id, hsn_code, is_issueable) values (901,$1,'PCM','Paracetamol 500',1,1,'3004',true), (902,$1,'CTZ','Cetirizine 10',1,1,'3004',true)", [hospital]);
  await db("insert into item_varient (id, item_id, varient_name, varient_code, pack_size, sku_code) values (901,901,'Strip','PCM10',10,'PCM-SKU')");
  await db("insert into stock (hospital_id, item_id, item_varient_id, store_id, batch_no, quantity, expiry_date, selling_price) values ($1,901,901,901,'B1',20,'2099-01-01',3)", [hospital]);
}, { timeout: 600000 });
after(() => { server?.stop(); wa?.closeAllConnections(); wa?.close(); });

test("MR-01 a medicine question is answered with stock and price, only under Autopilot, once per message", async () => {
  assert.deepEqual(await ask("do you have paracetamol?", "m1"), [], "Autopilot is off");
  await setAutopilot("all", true, "live");
  await setAutopilot("medicine_reply", true, "live");
  assert.deepEqual(await ask("do you have paracetamol?", "m2"), ["Yes, we have Paracetamol 500. Price: ₹3 each."]);
  assert.deepEqual(await ask("do you have paracetamol?", "m2"), [], "a retried message is answered once");
  assert.match((await ask("cetirizine available?", "m3"))[0], /Cetirizine 10 is out of stock/);
  assert.match((await ask("do you have unobtainium tablets", "m4"))[0], /could not find "unobtainium"/);
  assert.deepEqual(await ask("thank you doctor", "m5"), [], "not a medicine question");
  assert.deepEqual(await ask("do you have paracetamol?", "m6", "919000009999"), ["Yes, we have Paracetamol 500. Price: ₹3 each."], "a new customer is answered too: stock and price are not private");
});

test("MR-03 a photo: the medicines read from it are checked against stock", async () => {
  const [reply] = await photo("p1", ["Paracetamol", "Cetirizine", "Unobtainium"]);
  assert.match(reply, /We read these from your photo/);
  assert.match(reply, /Yes, we have Paracetamol 500\. Price: ₹3 each/);
  assert.match(reply, /Cetirizine 10 is out of stock/);
  assert.match(reply, /could not find "unobtainium"/);
  assert.deepEqual(await photo("p1", ["Paracetamol"]), [], "a retried photo is answered once");
  assert.match((await photo("p2", null))[0], /type the medicine name/, "without an AI server the patient is asked to type it");
});

test("MR-02 tablet reminders: right medicines at the right time, once, with the next visit, until STOP", async () => {
  const visit = new Date(Date.now() + 3 * 86400e3).toISOString().slice(0, 10);
  for (const who of ["yes", "no"]) {
    await db(`insert into prescriptions (prescription_id, hospital_id, prescribed_by, umr_no, prescription_date, follow_up_date, medicine) values ($1,$2,1,$3, now(), $4, $5::jsonb)`,
      [`RX-M-${who}`, hospital, umr[who], visit, JSON.stringify([
        { drug_name: "Paracetamol", dosage: "500mg", frequency: "1-0-1", duration: "5", food_timing: "After food" },
        { drug_name: "Vitamin D", frequency: "0-1-0", duration: "5" },
        { drug_name: "Cough syrup", frequency: "SOS", duration: "5" },
        { drug_name: "Old course", frequency: "1-1-1", duration: "0" }])], true);
  }
  await remind(8, 5); await settle();
  assert.equal(sent.length, 0, "Autopilot is off for reminders");

  await setAutopilot("medicine_reminder", true, "live");
  await remind(10, 0); await settle();
  assert.equal(sent.length, 0, "10 o'clock is not a reminder time");
  await remind(8, 5); await remind(8, 20); await settle();
  assert.equal(sent.length, 1, "morning: one message, once, and only for the patient who agreed to WhatsApp");
  const [name, hospitalName, slot, meds, nextVisit] = texts()[0];
  assert.deepEqual([name, hospitalName, slot], ["yes", "Mr Clinic", "morning"]);
  assert.equal(meds, "Paracetamol 500mg (after food)", "only what is taken in the morning; SOS and finished courses are left out");
  assert.match(nextVisit, /^Your next visit is on /);

  await remind(13, 5); await settle();
  assert.equal(texts()[1][3], "Vitamin D", "lunch time medicine");

  await stop("9000000611"); await remind(20, 5); await settle();
  assert.equal(sent.length, 2, "after STOP the night reminder is not sent");
});

test("MR-04 medicine names are found in scanned text, even with a one-letter slip", async () => {
  const { namesIn } = await import("../../services/ocr.js");
  assert.deepEqual(namesIn("PARACETAMOL TABLETS IP 500 mg\nCetirizlne 10mg", ["Paracetamol 500", "Cetirizine 10", "Amoxicillin 250"]), ["paracetamol", "cetirizine"]);
  assert.deepEqual(namesIn("Take after food", ["Paracetamol 500"]), []);
});
