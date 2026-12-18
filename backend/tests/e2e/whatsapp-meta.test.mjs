// Sending through Meta's WhatsApp Cloud API with WHATSAPP_TOKEN + WHATSAPP_PHONE_ID. A fake Meta server stands in.
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { createServer } from "node:http";

const seen = [];
let fake;
const keep = { ...process.env };
before(async () => {
  fake = createServer((req, res) => {
    let body = "";
    req.on("data", (d) => (body += d));
    req.on("end", () => { seen.push({ url: req.url, auth: req.headers.authorization, body: JSON.parse(body) }); res.end('{"messages":[{"id":"wamid.1"}]}'); });
  });
  await new Promise((r) => fake.listen(6190, r));
});
after(() => { fake.close(); process.env = keep; });

test("Meta keys alone make WhatsApp ready, and a template goes to the right place in Meta's format", async () => {
  for (const k of Object.keys(process.env)) if (k.startsWith("WHATSAPP_")) delete process.env[k];
  const { whatsappReady, sendTemplateText } = await import("../../services/whatsappService.js");
  assert.equal(whatsappReady(), false);
  Object.assign(process.env, { WHATSAPP_TOKEN: "tok", WHATSAPP_PHONE_ID: "555", WHATSAPP_API_VERSION: "v26.0", WHATSAPP_TEMPLATE_LANG: "en", WHATSAPP_GRAPH_URL: "http://localhost:6190" });
  assert.equal(whatsappReady(), true);
  await sendTemplateText({ to: "98765 43210", template: "healthxp_bill_receipt", params: ["Asha", "Rs 1,250", "City Hospital", "INV-1"], buttons: ["12"] });
  assert.equal(seen.length, 1);
  assert.equal(seen[0].url, "/v26.0/555/messages");
  assert.equal(seen[0].auth, "Bearer tok");
  assert.equal(seen[0].body.to, "919876543210");
  assert.equal(seen[0].body.template.name, "healthxp_bill_receipt");
  assert.equal(seen[0].body.template.language.code, "en");
  assert.deepEqual(seen[0].body.template.components[0].parameters.map((p) => p.text), ["Asha", "Rs 1,250", "City Hospital", "INV-1"]);
  const button = seen[0].body.template.components[1]; // the dynamic end of a button link
  assert.deepEqual([button.type, button.sub_type, button.index, button.parameters[0].text], ["button", "url", "0", "12"]);
});

test("the older gateway still wins when both are set", async () => {
  const { sendTemplateText } = await import("../../services/whatsappService.js");
  Object.assign(process.env, { WHATSAPP_API_URL: "http://localhost:6190/gateway", WHATSAPP_PRODUCT_TOKEN: "p", WHATSAPP_FROM_NUMBER: "910000000000" });
  await sendTemplateText({ to: "9876543210", template: "t", params: ["x"] });
  assert.equal(seen.at(-1).url, "/gateway");
  assert.ok(seen.at(-1).body.messages, "gateway format, not Meta format");
});
