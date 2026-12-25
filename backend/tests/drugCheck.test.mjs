import test from "node:test";
import assert from "node:assert/strict";
import { checkDrugs } from "../utils/drugCheck.js";

const kinds = (r) => r.map((w) => `${w.severity}:${w.type}`);
test("known dangerous pairs are caught, in either order, with brand-style text around the name", () => {
  let r = checkDrugs({ medicines: ["Ibuprofen 400 mg", "Warfarin 5mg"] });
  assert.deepEqual(kinds(r), ["major:interaction"]); assert.match(r[0].risk, /bleeding/);
  assert.equal(checkDrugs({ medicines: ["Sildenafil", "Isosorbide mononitrate"] })[0].severity, "major");
  assert.equal(checkDrugs({ medicines: ["Sertraline", "Tramadol"] })[0].severity, "major");
  assert.equal(checkDrugs({ medicines: ["Ramipril", "Spironolactone"] })[0].severity, "major");
});
test("safe combinations and empty lists give no warnings", () => {
  assert.deepEqual(checkDrugs({ medicines: ["Paracetamol 650", "Amoxicillin 500", "Pantoprazole"] }), []);
  assert.deepEqual(checkDrugs({}), []);
});
test("the same medicine twice is flagged; medicines already being taken are checked", () => {
  assert.deepEqual(kinds(checkDrugs({ medicines: ["Metformin", "Metformin 500"] })).includes("moderate:duplicate"), true);
  const r = checkDrugs({ medicines: ["Diclofenac"], current: "Warfarin 3 mg daily, amlodipine" });
  assert.equal(r[0].severity, "major"); assert.match(r[0].drugs.join(" "), /already taking/);
});
test("allergy: direct class, cross-reaction, and no false alarm", () => {
  assert.deepEqual(kinds(checkDrugs({ medicines: ["Amoxicillin + Clavulanic acid"], allergies: "Penicillin - rash" })), ["major:allergy"]);
  assert.deepEqual(kinds(checkDrugs({ medicines: ["Cefixime 200"], allergies: "penicillin" })), ["moderate:allergy"]);
  assert.deepEqual(checkDrugs({ medicines: ["Paracetamol"], allergies: "Penicillin" }), []);
  assert.deepEqual(kinds(checkDrugs({ medicines: ["Diclofenac"], allergies: "NSAIDs" })), ["major:allergy"]);
  assert.deepEqual(checkDrugs({ medicines: ["Amoxicillin"], allergies: "none" }), []);
});
test("major warnings come first", () => {
  const r = checkDrugs({ medicines: ["Aspirin", "Ibuprofen", "Warfarin"] });
  assert.equal(r[0].severity, "major");
});
