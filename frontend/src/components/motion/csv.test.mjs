import assert from "node:assert/strict";
import { csv } from "./csv.js";
assert.equal(csv([["a", 'b "c", d']]), '"a","b ""c"", d"');
assert.equal(csv([["=HYPERLINK(1)", "+91 98", null]]), '"\'=HYPERLINK(1)","\'+91 98",""');
console.log("csv ok");
