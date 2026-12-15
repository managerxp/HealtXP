import { test } from "node:test";
import assert from "node:assert/strict";
import express from "express";
import { noDuplicateSave } from "../../middleware/noDuplicateSave.js";

test("an identical save is stored once; a failed one can be retried", async () => {
  let made = 0, fail = true;
  const app = express();
  app.use(express.json(), noDuplicateSave());
  app.post("/api/patients", (req, res) => res.status(201).json({ id: ++made }));
  app.post("/api/payments", (req, res) => (fail ? ((fail = false), res.status(500).json({})) : res.status(201).json({ ok: 1 })));
  const server = app.listen(0);
  const post = async (path, body) => {
    const r = await fetch(`http://localhost:${server.address().port}${path}`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
    return [r.status, await r.json()];
  };
  assert.deepEqual(await post("/api/patients", { n: "a" }), [201, { id: 1 }]);
  assert.deepEqual(await post("/api/patients", { n: "a" }), [201, { id: 1 }]);
  assert.deepEqual(await post("/api/patients", { n: "b" }), [201, { id: 2 }]);
  assert.equal((await post("/api/payments", { x: 1 }))[0], 500);
  assert.equal((await post("/api/payments", { x: 1 }))[0], 201);
  server.close();
});
