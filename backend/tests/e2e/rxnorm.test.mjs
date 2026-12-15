// RxNorm suggestions, with the network faked: fills generic/strength/form, and never fails when RxNav is down.
import test from "node:test";
import assert from "node:assert/strict";
import { setFetch, suggest } from "../../services/rxnorm.js";

const reply = (body) => ({ ok: true, json: async () => body });
const group = (tty, name) => ({ tty, conceptProperties: [{ name }] });

test("a product match gives generic name, strength and form", async () => {
  setFetch(async (url) => {
    if (url.includes("approximateTerm")) return reply({ approximateGroup: { candidate: [{ rxcui: "198440" }] } });
    if (url.includes("properties")) return reply({ properties: { name: "acetaminophen 500 MG Oral Tablet", tty: "SCD" } });
    return reply({ relatedGroup: { conceptGroup: [group("IN", "acetaminophen"), group("DF", "Oral Tablet"), group("SCDC", "acetaminophen 500 MG")] } });
  });
  assert.deepEqual(await suggest("paracetamol 500"), [{ rxcui: "198440", name: "Paracetamol 500 mg Oral Tablet", generic: "Paracetamol", strength: "500 mg", form: "Oral Tablet" }]);
});

test("too short, or RxNav down, gives an empty list", async () => {
  setFetch(async () => { throw new Error("offline"); });
  assert.deepEqual(await suggest("pa"), []);
  assert.deepEqual(await suggest("paracetamol"), []);
});
