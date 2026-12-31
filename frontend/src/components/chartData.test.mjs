import assert from "node:assert/strict";
import { axisRange, num } from "./chartData.js";

assert.equal(num(null), null); // a missing reading is a gap, not zero
assert.equal(num(""), null);
assert.equal(num("37.5"), 37.5);
assert.deepEqual(axisRange([43, 36], [34, 42]), [34, 43]); // a high fever is never cut off
assert.deepEqual(axisRange([100, 250, 70, 180], [40, "dataMax + 20"]), [40, 270]);
assert.deepEqual(axisRange([10, 20], null), [0, 22]);
const [lo, hi] = axisRange([60, 100], ["auto", "auto"]);
assert.ok(lo < 60 && hi > 100 && lo > 0);
assert.deepEqual(axisRange([], null), [0, 1]);
console.log("chart data ok");
