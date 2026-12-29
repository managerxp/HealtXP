// node src/utils/voiceRx.test.mjs
import assert from "node:assert/strict";
import { parseMedicines } from "./voiceRx.js";

const short = (said) => parseMedicines(said).map((m) => [m.drug_name, m.type, m.dosage, m.frequency, m.duration, m.food_timing]);
assert.deepEqual(short("Paracetamol 650 twice a day for five days after food next tablet cetirizine 10 mg at night for 1 week"), [
  ["Paracetamol", "Tablet", "650", "1-0-1", "5", "After food"],
  ["Cetirizine", "Tablet", "10 mg", "0-0-1", "7", ""],
]);
assert.deepEqual(short("give syrup ambroxol 5 ml three times a day for 3 days."), [["Ambroxol", "Syrup", "5 ml", "1-1-1", "3", ""]]);
assert.deepEqual(short("pantoprazole 40 milligrams 1-0-0 before food for 10 days"), [["Pantoprazole", "Tablet", "40 mg", "1-0-0", "10", "Before food"]]);
assert.deepEqual(short("levothyroxine 0.5 mg in the morning on empty stomach for 1 month"), [["Levothyroxine", "Tablet", "0.5 mg", "1-0-0", "30", "Empty stomach"]]);
// what is not clearly said stays blank for the doctor to choose
assert.deepEqual(short("ibuprofen 400 once a day"), [["Ibuprofen", "Tablet", "400", "", "", ""]]);
assert.deepEqual(short("methotrexate 10 mg twice a week for 4 weeks"), [["Methotrexate", "Tablet", "10 mg", "", "28", ""]]);
assert.deepEqual(parseMedicines(""), []);
assert.deepEqual(short("azithromycin 500\nonce daily morning for three days\nafter food"), [["Azithromycin", "Tablet", "500", "1-0-0", "3", "After food"]]);
assert.deepEqual(short("ibuprofen once a day"), [["Ibuprofen", "Tablet", "", "", "", ""]]);
assert.deepEqual(parseMedicines("do not give aspirin next stop metformin"), []);
console.log("voice prescription ok");
