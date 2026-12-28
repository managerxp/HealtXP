// Ambulance desk and canteen counter.
import test, { after } from "node:test";
import assert from "node:assert/strict";
import jwt from "jsonwebtoken";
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
