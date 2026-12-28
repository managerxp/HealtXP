// Ambulance desk and canteen counter.
import test, { after } from "node:test";
import assert from "node:assert/strict";
import jwt from "jsonwebtoken";
import pg from "pg";
import { env, resetDb, startServer, api, adminToken } from "./harness.mjs";

await resetDb();
const server = await startServer();
after(() => server.stop());
const pw = "E2e-Passw0rd!";
const clinic = async (name) => {
  const email = `${name}@example.test`;
  const made = await api("POST", "/api/hospital-info", { token: await adminToken(), body: { country_id: 1, hospital_name: name, email, password: pw, admin_first_name: "A", admin_last_name: "Admin" } });
  assert.equal(made.status, 201, JSON.stringify(made.data));
  return { h: made.data.data.hospital.id, token: (await api("POST", "/api/auth/login", { body: { email, password: pw } })).data.token };
};
const A = await clinic("wheels"), B = await clinic("other");
const dbUrl = Object.assign(new URL(env.DATABASE_URL), { pathname: "/xp1_test" }).href;
const sql = async (t, v) => { const c = new pg.Client({ connectionString: dbUrl }); await c.connect(); try { await c.query("set session_replication_role = replica"); return (await c.query(t, v)).rows; } finally { await c.end(); } };
// what one clinic's books hold for one kind of source: ledger code -> debits less credits
const books = async (module) => Object.fromEntries((await sql(`SELECT l.ledger_code, SUM(CASE WHEN e.entry_type='DEBIT' THEN e.amount ELSE -e.amount END)::float AS net
  FROM accounting_voucher_entries e JOIN accounting_vouchers v USING (voucher_id) JOIN accounting_ledgers l USING (ledger_id)
  WHERE v.hospital_id=$1 AND (v.source_module=$2 OR v.narration ILIKE $3) GROUP BY 1`, [A.h, module, `%${module}%`])).map((r) => [r.ledger_code, r.net]));
const as = (role) => jwt.sign({ id: 60, hospital_id: A.h, role }, env.JWT_SECRET, { expiresIn: "1h" });
const call = (m, p, body, token = A.token) => api(m, `/api${p}`, { token, body });

test("AMB-01 one open trip per ambulance, from dispatch to payment, private to the clinic", async () => {
  assert.equal((await api("GET", "/api/ambulance/vehicles")).status, 401);
  assert.equal((await call("GET", "/ambulance/vehicles", undefined, as("cleaner"))).status, 403);
  assert.equal((await call("POST", "/ambulance/vehicles", { vehicle_no: "ts09 ab 1234" }, as("receptionist"))).status, 403, "only admin changes the list");
  const v = await call("POST", "/ambulance/vehicles", { vehicle_no: "ts09 ab 1234", driver_name: "Raju" });
  assert.equal(v.status, 201, JSON.stringify(v.data));
  assert.equal((await call("POST", "/ambulance/vehicles", { vehicle_no: "TS09 AB 1234" })).status, 409);
  const go = (body, token) => call("POST", "/ambulance/trips", { vehicle_id: v.data.vehicle_id, ...body }, token);
  assert.equal((await go({})).status, 400, "no pickup place");
  assert.equal((await go({ pickup: "Main road" }, B.token)).status, 404, "another clinic cannot send it");
  const trip = await go({ pickup: "Main road", patient_name: "Asha" }, as("receptionist"));
  assert.equal(trip.status, 201, JSON.stringify(trip.data));
  assert.equal((await go({ pickup: "Elsewhere" })).status, 409, "already out");
  const out = (await call("GET", "/ambulance/vehicles")).data.data[0];
  assert.deepEqual([out.trip_id, out.driver_name, out.pickup], [trip.data.trip_id, "Raju", "Main road"]);
  assert.equal((await call("GET", "/ambulance/vehicles", undefined, B.token)).data.data.length, 0);
  const t = `/ambulance/trips/${trip.data.trip_id}`;
  assert.equal((await call("POST", `${t}/picked`)).status, 200);
  assert.equal((await call("POST", `${t}/complete`, { charge: -1 })).status, 400);
  assert.equal((await call("POST", `${t}/complete`, { charge: 800 }, B.token)).status, 409);
  assert.equal((await call("POST", `${t}/complete`, { charge: 800 })).status, 200);
  assert.equal((await call("POST", `${t}/cancel`)).status, 409, "a finished trip stays");
  assert.equal((await call("POST", `${t}/paid`, { payment_mode: "upi" })).status, 200);
  assert.equal((await call("GET", "/ambulance/trips")).data.data[0].payment_mode, "upi");
  assert.equal((await go({ pickup: "Next call" })).status, 201, "free again");
});

test("CAN-01 bills use the menu's prices, are not made twice, and cancelled ones leave the takings", async () => {
  assert.equal((await call("GET", "/canteen/items", undefined, as("nurse"))).status, 403);
  assert.equal((await call("POST", "/canteen/items", { name: "Tea", price: 0 })).status, 400);
  const tea = (await call("POST", "/canteen/items", { name: "Tea", price: 15 })).data.item_id;
  const idli = (await call("POST", "/canteen/items", { name: "Idli", price: 40 })).data.item_id;
  assert.equal((await call("POST", "/canteen/items", { name: "tea", price: 20 })).status, 409);
  const sale = { ref: "r1", payment_mode: "cash", items: [{ item_id: tea, qty: 2, price: 1 }, { item_id: idli, qty: 1 }] };
  const first = await call("POST", "/canteen/sales", sale, as("cashier"));
  assert.equal(first.status, 201, JSON.stringify(first.data));
  assert.deepEqual([first.data.data.bill_no, first.data.data.total], [1, 70], "the screen's price is ignored");
  const again = await call("POST", "/canteen/sales", sale);
  assert.equal(again.data.data.sale_id, first.data.data.sale_id, "one press, one bill");
  assert.equal((await call("POST", "/canteen/sales", { ...sale, ref: "r2", payment_mode: "upi" })).data.data.bill_no, 2);
  assert.equal((await call("POST", "/canteen/sales", { ...sale, ref: "r3" }, B.token)).status, 409, "not on their menu");
  assert.equal((await call("POST", "/canteen/sales", { ...sale, ref: "r4", items: [{ item_id: tea, qty: 0 }] })).status, 400);
  assert.equal((await call("POST", `/canteen/sales/${first.data.data.sale_id}/cancel`, {}, as("cashier"))).status, 403);
  assert.equal((await call("POST", `/canteen/sales/${first.data.data.sale_id}/cancel`)).status, 200);
  const day = (await call("GET", "/canteen/sales")).data;
  assert.deepEqual([day.data.length, day.totals], [2, { cash: 0, upi: 70, card: 0 }]);
});

test("AMB-02 location, a charge on the patient's bill, and the books", async () => {
  const v = (await call("GET", "/ambulance/vehicles")).data.data[0];
  const t = `/ambulance/trips/${v.trip_id}`;
  assert.equal((await call("POST", `${t}/location`, { lat: 200, lng: 0 })).status, 400);
  assert.equal((await call("POST", `${t}/location`, { lat: 17.4, lng: 78.5 }, B.token)).status, 409);
  assert.equal((await call("POST", `${t}/location`, { lat: 17.4, lng: 78.5 }, as("driver"))).status, 200);
  const at = (await call("GET", "/ambulance/vehicles")).data.data[0];
  assert.deepEqual([at.lat, at.lng, at.located_minutes], [17.4, 78.5, 0]);
  const [c] = await sql("INSERT INTO communication (hospital_id, phone_number) VALUES ($1,'9000000555') RETURNING contact_id", [A.h]);
  const [p] = await sql("INSERT INTO patients (hospital_id, umr_no, first_name, last_name, contact_id, address_id) SELECT $1,'UMR-AMB-1','Asha','K',$2, address_id FROM employees WHERE hospital_id=$1 LIMIT 1 RETURNING patient_id", [A.h, c.contact_id]);
  assert.equal((await call("GET", "/ambulance/patients?q=9000000555")).data.data[0].patient_id, p.patient_id);
  assert.equal((await call("GET", "/ambulance/patients?q=9000000555", undefined, B.token)).data.data.length, 0);
  assert.equal((await call("POST", `${t}/complete`, { charge: 500, payment_mode: "bill" })).status, 400, "whose bill");
  const done = await call("POST", `${t}/complete`, { charge: 500, payment_mode: "bill", patient_id: p.patient_id });
  assert.equal(done.status, 200, JSON.stringify(done.data));
  const [inv] = await sql("SELECT invoice_number, final_amount::float AS amount, is_paid FROM billing_invoice WHERE hospital_id=$1", [A.h]);
  assert.deepEqual([inv.invoice_number, inv.amount, inv.is_paid], [done.data.invoice_number, 500, false]);
  // the first trip was paid by UPI (800), this one is owed on the bill (500)
  const paid = await books("AMBULANCE"), billed = await books("INV-");
  assert.equal(paid.INCOME_AMBULANCE, -800);
  assert.deepEqual([billed.PATIENT_RECEIVABLES, billed.INCOME_AMBULANCE], [500, -500]);
});

test("CAN-02 GST inside the price, in the books, and taken back when a bill is cancelled", async () => {
  assert.equal((await call("PUT", "/canteen/settings", { gst_rate: 5 })).status, 400, "needs the GST number");
  assert.equal((await call("PUT", "/canteen/settings", { gst_rate: 7, gstin: "36ABCDE1234F1Z5" })).status, 400);
  assert.equal((await call("PUT", "/canteen/settings", { gst_rate: 5, gstin: "36ABCDE1234F1Z5" }, as("kitchen"))).status, 403);
  assert.equal((await call("PUT", "/canteen/settings", { gst_rate: 5, gstin: "36ABCDE1234F1Z5" })).status, 200);
  const juice = (await call("POST", "/canteen/items", { name: "Juice", price: 105 })).data.item_id;
  const before = await books("CANTEEN");
  const sale = (await call("POST", "/canteen/sales", { ref: "g1", payment_mode: "cash", items: [{ item_id: juice, qty: 1 }] })).data.data;
  assert.deepEqual([sale.total, sale.gst_rate, sale.gstin], [105, 5, "36ABCDE1234F1Z5"]);
  const after1 = await books("CANTEEN");
  assert.equal(after1.GST_OUTPUT, -5);
  assert.equal(after1.INCOME_CANTEEN - before.INCOME_CANTEEN, -100);
  assert.equal((await call("POST", `/canteen/sales/${sale.sale_id}/cancel`)).status, 200);
  const after2 = await books("CANTEEN");
  assert.deepEqual([after2.GST_OUTPUT, after2.INCOME_CANTEEN, after2.CASH_IN_HAND], [0, before.INCOME_CANTEEN, before.CASH_IN_HAND]);
});
