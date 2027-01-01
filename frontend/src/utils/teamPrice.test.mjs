// node src/utils/teamPrice.test.mjs
import assert from "node:assert/strict";
import { COUNTRIES, countryFor, countryMonthly, localMoney, teamExtra, worldMonthly } from "./teamPrice.js";
import { teamExtra as server } from "../../../backend/utils/teamPrice.js";

const month = { price: 1299, duration_days: 30 }, year = { price: 11988, duration_days: 365 };
const monthly = (n) => month.price + teamExtra(month, n);
const yearly = (n) => (year.price + teamExtra(year, n)) / 12;
assert.deepEqual([1, 5, 20, 40].map(monthly), [1299, 3999, 9399, 12999]);
assert.deepEqual([1, 5, 20, 40].map(yearly), [999, 2999, 7499, 10999]);
for (let n = 1; n <= 500; n++) {
  assert.ok(yearly(n) < monthly(n), `yearly is cheaper at ${n}`);
  if (n > 1) assert.ok(monthly(n) > monthly(n - 1) && yearly(n) > yearly(n - 1), `one more doctor costs more at ${n}`);
  for (const p of [month, year]) assert.equal(server(p, n), teamExtra(p, n));
}
assert.deepEqual([1, 5, 40].map((n) => worldMonthly(n, false)), [39, 99, 499]);
assert.deepEqual([1, 5, 40].map((n) => worldMonthly(n, true)), [31, 79, 399]);
for (let n = 1; n <= 500; n++) {
  assert.ok(worldMonthly(n, true) < worldMonthly(n, false), `dollar yearly is cheaper at ${n}`);
  if (n > 1) assert.ok(worldMonthly(n, false) > worldMonthly(n - 1, false), `one more doctor costs more in dollars at ${n}`);
}
console.log("teamPrice: ok");

// prices by country
const by = (id) => COUNTRIES.find((c) => c.id === id);
assert.deepEqual(["uae", "uk", "us", "saudi", "other"].map((id) => localMoney(by(id), countryMonthly(by(id), 5, true))), ["AED\u00a0290", "\u00a362", "$79", "SAR\u00a0296", "$79"]);
for (const c of COUNTRIES.slice(1)) for (let n = 1; n <= 100; n++) assert.ok(countryMonthly(c, n, true) < countryMonthly(c, n, false), `${c.id}: yearly is cheaper at ${n}`);
assert.deepEqual(["Asia/Kolkata", "Asia/Calcutta", "Asia/Dubai", "Europe/London", "America/New_York", "America/Indiana/Knox", "America/Toronto", "America/Sao_Paulo", "Asia/Riyadh", "Europe/Paris", undefined].map((z) => countryFor(z).id),
  ["india", "india", "uae", "uk", "us", "us", "other", "other", "saudi", "other", "other"]);
