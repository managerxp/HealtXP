// node src/utils/calendar.test.mjs
import assert from "node:assert/strict";
import { byPartOfDay, monthGrid } from "./calendar.js";

const dec = monthGrid("2026-12"); // 1 December 2026 is a Tuesday
assert.deepEqual(dec.slice(0, 2), [null, "2026-12-01"]);
assert.equal(dec.at(-1), "2026-12-31");
assert.equal(monthGrid("2028-02").filter(Boolean).length, 29);
assert.equal(monthGrid("2027-03")[0], "2027-03-01"); // starts on a Monday, so no blanks

const at = (...times) => times.map((time) => ({ time }));
assert.deepEqual(byPartOfDay(at("09:00", "11:59", "12:00", "17:00")).map(([n, l]) => [n, l.length]), [["Morning", 2], ["Afternoon", 1], ["Evening", 1]]);
assert.deepEqual(byPartOfDay(at("18:30")).map(([n]) => n), ["Evening"]);
console.log("calendar ok");
