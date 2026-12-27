// Which picture opens: the eye from the newest slit lamp record, the baby from the week.
import test from "node:test";
import assert from "node:assert/strict";
import { eyeCondition, babyStage, ivfStep, EYE } from "../../../frontend/src/utils/explain.js";

test("EX-01 eye picture follows the newest record, baby model follows the week", () => {
  const eye = (lens, retina = "normal", disc = "normal") => ({ lens, retina, disc });
  const rec = (at, right, left = eye("clear")) => ({ kind: "slitlamp", recorded_at: at, details: { right, left } });
  assert.equal(eyeCondition([]), "normal");
  assert.equal(eyeCondition([rec("2026-01-01", eye("mature cataract")), rec("2026-03-01", eye("pseudophakia"))]), "iol");
  assert.equal(eyeCondition([rec("2026-01-01", eye("clear"), eye("nuclear sclerosis"))]), "cataract");
  assert.equal(eyeCondition([rec("2026-01-01", eye("clear", "detachment", "cupped"))]), "detachment");
  assert.ok(EYE[eyeCondition([rec("2026-01-01", eye("clear", "diabetic retinopathy"))])]);
  assert.deepEqual([2, 8, 15, 33, 41].map((w) => babyStage(w)[1]), ["w8", "w8", "w14", "w34", "w34"]);
});

test("EX-02 the IVF picture opens at the step the cycle has reached", () => {
  const ev = (...kinds) => kinds.map((kind) => ({ kind }));
  assert.deepEqual([null, { events: ev("monitor"), embryos: [] }, { events: ev("retrieval"), embryos: [] }, { events: ev("retrieval"), embryos: [{}] },
    { events: ev("transfer"), embryos: [{}] }, { events: ev("outcome"), embryos: [] }].map(ivfStep), [0, 0, 2, 3, 4, 5]);
});
