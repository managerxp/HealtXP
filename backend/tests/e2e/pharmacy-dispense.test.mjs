// A clinic's pharmacy hands out medicine: stock goes down, a bill is made, too much or expired stock is refused,
// and another clinic's stock cannot be touched.
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import pg from "pg";
import { env, resetDb, startServer, api } from "./harness.mjs";

let server, token, other, hospital, patient, stock, expired;
const url = Object.assign(new URL(env.DATABASE_URL), { pathname: "/xp1_test" }).href;
const db = async (sql, args) => {
  const c = new pg.Client({ connectionString: url });
  await c.connect();
  await c.query("set session_replication_role = replica"); // only the rows this test needs, no lookup tables
  const r = await c.query(sql, args);
  await c.end();
  return r.rows;
};
const signUp = async (name, email) => {
  const r = await api("POST", "/api/hospital-info", { body: { country_id: 1, hospital_name: name, email, password: "E2e-Passw0rd!", contact_number: "9000000" + Math.floor(Math.random() * 900 + 100), admin_first_name: "P", admin_last_name: "Q", address: "1 Road", facility_type: "clinic" } });
  assert.equal(r.status, 201, JSON.stringify(r.data).slice(0, 200));
  return { id: r.data.data.hospital.id, token: (await api("POST", "/api/auth/login", { body: { email, password: "E2e-Passw0rd!" } })).data.token };
};
const dispense = (t, body) => api("POST", "/api/pharmacy/dispense", { token: t, body });
const qty = async (id) => Number((await db("select quantity from stock where id = $1", [id]))[0].quantity);

before(async () => {
  await resetDb();
  server = await startServer();
  const a = await signUp("Pharm Clinic", "pharm.a@example.test");
  const b = await signUp("Other Clinic", "pharm.b@example.test");
  token = a.token; hospital = a.id; other = b.token;
  const p = await api("POST", "/api/patients", { token, body: { hospital_id: hospital, FirstName: "Ravi", LastName: "Kumar", Gender: "Male", DateOfBirth: "1990-01-01", PhoneNumber: "9876509911", PrivacyConsent: "true" } });
  patient = p.data.patient?.patient_id ?? p.data.data?.patient_id;
  await db("insert into store_master (store_id, hospital_id, store_name, store_code, store_type) values (901,$1,'Clinic Pharmacy','CP1','Pharmacy')", [hospital]);
  await db("insert into item_master (item_id, hospital_id, item_code, item_name, category_id, uom_id, hsn_code, is_issueable) values (901,$1,'PCM','Paracetamol 500',1,1,'3004',true)", [hospital]);
  await db("insert into item_varient (id, item_id, varient_name, varient_code, pack_size, sku_code) values (901,901,'Strip of 10','PCM10',10,'PCM-SKU')");
  stock = (await db("insert into stock (hospital_id, item_id, item_varient_id, store_id, batch_no, quantity, expiry_date, selling_price) values ($1,901,901,901,'B1',20,'2099-01-01',3) returning id", [hospital]))[0].id;
  expired = (await db("insert into stock (hospital_id, item_id, item_varient_id, store_id, batch_no, quantity, expiry_date, selling_price) values ($1,901,901,901,'OLD',20,'2020-01-01',3) returning id", [hospital]))[0].id;
}, { timeout: 600000 });
after(() => server?.stop());

test("PH-01 dispensing takes the medicine off the shelf and makes a paid bill", async () => {
  const r = await dispense(token, { hospital_id: hospital, store_id: 901, patient_id: patient, is_paid: true, payment_method: "Cash", items: [{ stock_id: stock, item_id: 901, quantity: 5 }] });
  assert.equal(r.status, 201, JSON.stringify(r.data).slice(0, 300));
  assert.equal(await qty(stock), 15);
  const inv = (await db("select final_amount::float f, is_paid from billing_invoice where hospital_id = $1 and patient_id = $2", [hospital, patient]))[0];
  assert.deepEqual([inv.f, inv.is_paid], [15, true]);
});

test("PH-02 asking for more than is on the shelf, or expired stock, is refused and nothing changes", async () => {
  assert.equal((await dispense(token, { hospital_id: hospital, store_id: 901, patient_id: patient, items: [{ stock_id: stock, item_id: 901, quantity: 999 }] })).status, 400);
  assert.equal((await dispense(token, { hospital_id: hospital, store_id: 901, patient_id: patient, items: [{ stock_id: expired, item_id: 901, quantity: 1 }] })).status, 400);
  assert.equal(await qty(stock), 15);
  assert.equal(await qty(expired), 20);
});

test("PH-03 another clinic cannot hand out this clinic's stock", async () => {
  const r = await dispense(other, { store_id: 901, items: [{ stock_id: stock, item_id: 901, quantity: 1 }] });
  assert.notEqual(r.status, 201, JSON.stringify(r.data).slice(0, 200));
  assert.equal(await qty(stock), 15);
});
