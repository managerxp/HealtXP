// Saves made of several queries (BEGIN ... COMMIT through pool.query) must really be stored, and specialities must open the right screen.
import test, { after } from "node:test";
import assert from "node:assert/strict";
import pg from "pg";
import { keyFor } from "../../utils/specialty.js";
import { env, resetDb, startServer, api, adminToken } from "./harness.mjs";

test("TX-01 each speciality opens its own screen", () => {
  for (const [name, key] of [["Orthopedic Surgeon", "orthopedics"], ["Orthopaedics", "orthopedics"], ["Orthodontist", "dental"], ["Pediatric Dentist", "dental"], ["Oral Surgeon", "dental"],
    ["Pediatric Surgeon", "paediatrics"], ["Paediatrics", "paediatrics"], ["Neonatologist", "paediatrics"], ["Resident Doctor", "general"]]) assert.equal(keyFor(name), key, name);
});

await resetDb();
const server = await startServer();
after(() => server.stop());

test("TX-02 a meal template is really saved, changed and removed, with no transaction left open", async () => {
  const email = "tx1@example.test";
  const made = await api("POST", "/api/hospital-info", { token: await adminToken(), body: { country_id: 1, hospital_name: "Tx Clinic", email, password: "E2e-Passw0rd!", admin_first_name: "Ad", admin_last_name: "Min" } });
  assert.equal(made.status, 201, JSON.stringify(made.data));
  const H = made.data.data.hospital.id;
  const token = (await api("POST", "/api/auth/login", { body: { email, password: "E2e-Passw0rd!" } })).data.token;
  const db = new pg.Client({ connectionString: Object.assign(new URL(env.DATABASE_URL), { pathname: "/xp1_test" }).href });
  await db.connect();
  const stored = async () => (await db.query("select meal_name from meal_template_master")).rows.map((r) => r.meal_name);
  const open = async () => (await db.query("select count(*)::int c from pg_stat_activity where datname='xp1_test' and state like 'idle in transaction%'")).rows[0].c;

  const diet = (await api("POST", "/api/diet-type-master/diet-types", { token, body: { hospital_id: H, diet_name: "Soft diet" } })).data.dietType.diet_type_id;
  const food = (await api("POST", "/api/food-items-master/food-items", { token, body: { hospital_id: H, item_name: "Rice", category: "Grain" } })).data.foodItem.food_item_id;
  const body = { hospital_id: H, diet_type_id: diet, meal_type: "Lunch", meal_name: "Soft lunch", meal_template_items: [{ food_item_id: food, quantity: 1, unit: "cup" }] };
  const url = `/api/meal-template-master`;

  const add = await api("POST", url, { token, body });
  assert.equal(add.status, 201, JSON.stringify(add.data));
  assert.deepEqual(await stored(), ["Soft lunch"]);
  const id = add.data.data.meal_template_id;
  const edit = await api("PUT", `${url}/${id}?hospital_id=${H}`, { token, body: { ...body, meal_name: "Soft lunch 2" } });
  assert.equal(edit.status, 200, JSON.stringify(edit.data));
  assert.deepEqual(await stored(), ["Soft lunch 2"]);
  // refused half-way (unknown food): nothing kept
  assert.notEqual((await api("POST", url, { token, body: { ...body, meal_name: "Bad", meal_template_items: [{ food_item_id: 999999, quantity: 1, unit: "cup" }] } })).status, 201);
  assert.deepEqual(await stored(), ["Soft lunch 2"]);
  const gone = await api("DELETE", `${url}/${id}?hospital_id=${H}`, { token });
  assert.equal(gone.status, 200, JSON.stringify(gone.data));
  assert.deepEqual(await stored(), []);
  assert.equal(await open(), 0);
  await db.end();
});
