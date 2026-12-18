// The AI connector against a fake OpenAI-style server. No database, no real model.
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { createServer } from "node:http";
import { askAI, aiReady, AI_DRAFT_LABEL } from "../../services/ai.js";

let fake, port, mode = "ok";
const seen = [];
before(async () => {
  fake = createServer((req, res) => {
    let body = "";
    req.on("data", (d) => (body += d));
    req.on("end", () => {
      seen.push({ url: req.url, auth: req.headers.authorization, body: JSON.parse(body) });
      if (mode === "error") { res.statusCode = 503; return res.end("{}"); }
      if (mode === "slow") return; // never answers
      res.setHeader("Content-Type", "application/json");
      res.end(JSON.stringify({ choices: [{ message: { content: mode === "empty" ? " " : " Hemoglobin is low. " } }] }));
    });
  });
  await new Promise((r) => fake.listen(0, r));
  port = fake.address().port;
});
after(() => fake.close());
const setup = (extra = {}) => Object.assign(process.env, { AI_BASE_URL: `http://localhost:${port}/v1/`, AI_MODEL: "medgemma", AI_API_KEY: "", AI_TIMEOUT_MS: "", ...extra });

test("it is off until a server and model are set", async () => {
  delete process.env.AI_BASE_URL; delete process.env.AI_MODEL;
  assert.equal(aiReady(), false);
  await assert.rejects(askAI({ prompt: "hi" }), /not set up/);
});

test("it sends the text and an image, and returns a labelled draft", async () => {
  setup({ AI_API_KEY: "secret-token" });
  const r = await askAI({ system: "Be brief.", prompt: "Explain this report.", images: ["data:image/png;base64,AAAA"] });
  assert.deepEqual(r, { text: "Hemoglobin is low.", label: AI_DRAFT_LABEL });
  const { url, auth, body } = seen.at(-1);
  assert.equal(url, "/v1/chat/completions");
  assert.equal(auth, "Bearer secret-token");
  assert.equal(body.model, "medgemma");
  assert.equal(body.messages[0].role, "system");
  assert.deepEqual(body.messages[1].content.map((c) => c.type), ["image_url", "text"]);
});

test("a server error, an empty answer and a timeout all fail cleanly", async () => {
  setup();
  mode = "error";
  await assert.rejects(askAI({ prompt: "x" }), /503/);
  mode = "empty";
  await assert.rejects(askAI({ prompt: "x" }), /empty/);
  mode = "slow";
  setup({ AI_TIMEOUT_MS: "300" });
  await assert.rejects(askAI({ prompt: "x" }));
  mode = "ok";
});
