// node src/utils/reportLayout.test.mjs
import assert from "node:assert/strict";
import { BLOCKS, layoutOf, move, pageBreaks, withLayout, withLook } from "./reportLayout.js";

const all = BLOCKS.map(([id]) => id);
assert.deepEqual(layoutOf({}).order, all);
assert.equal(layoutOf({}).barcode, true);
// an old or damaged saved order still shows every block once
const saved = { table_format_config: { layout: { order: ["results", "gone", "results", "header"] } } };
assert.deepEqual(layoutOf(saved).order.slice(0, 2), ["results", "header"]);
assert.equal(layoutOf(saved).order.length, all.length);

const look = withLook(withLayout({ table_format_config: { show_unit: false } }, { hidden: ["notes"] }), "modern");
assert.equal(look.table_format_config.show_unit, false); // other choices are kept
assert.deepEqual(layoutOf(look).hidden, ["notes"]);
assert.equal(layoutOf(look).look, "modern");

assert.deepEqual(move(["a", "b", "c"], 0, 2), ["b", "c", "a"]);
assert.deepEqual(move(["a", "b"], 0, -1), ["a", "b"]);

assert.deepEqual(pageBreaks(900, 1000, []), [[0, 900]]);
assert.deepEqual(pageBreaks(2300, 1000, [500, 980, 1500, 1960]), [[0, 980], [980, 1960], [1960, 2300]]);
assert.deepEqual(pageBreaks(1500, 1000, [100]), [[0, 1000], [1000, 1500]]); // no usable row edge
console.log("report layout ok");
