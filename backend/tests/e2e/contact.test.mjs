// The website's contact form, against a pretend mail server: nothing real is sent.
import test, { after } from "node:test";
import assert from "node:assert/strict";
import net from "node:net";
import { resetDb, startServer, api } from "./harness.mjs";

const mails = [];
const smtp = net.createServer((socket) => {
  let data = null;
  socket.write("220 test\r\n");
  socket.on("data", (chunk) => {
    for (const line of chunk.toString().split("\r\n")) {
      if (data !== null) {
        if (line === ".") { mails.push(data); data = null; socket.write("250 ok\r\n"); } else data += line + "\n";
      } else if (/^DATA/i.test(line)) { data = ""; socket.write("354 go\r\n"); }
      else if (/^QUIT/i.test(line)) socket.end("221 bye\r\n");
      else if (line) socket.write("250 ok\r\n");
    }
  });
});
await new Promise((done) => smtp.listen(0, "127.0.0.1", done));
await resetDb();
const server = await startServer({ extraEnv: { SMTP_HOST: "127.0.0.1", SMTP_PORT: String(smtp.address().port), SMTP_USER: "", SMTP_PASSWORD: "" } });
after(() => { server.stop(); smtp.close(); });

const good = { topic: "white-label", name: "Asha Rao", phone: "98765 04321", email: "asha@example.test", hospital: "Rao Hospital", whitelabel: "Yes", doctors: "12", message: "Tell me more" };
const send = (body) => api("POST", "/api/contact", { body });

test("CONTACT-01 a full enquiry reaches ManagerXP, with replies going to the sender", async () => {
  const r = await send(good);
  assert.equal(r.status, 200, JSON.stringify(r.data));
  assert.equal(mails.length, 1);
  for (const part of ["To: hello@managerxp.com", "Reply-To: asha@example.test", "White label from Asha Rao", "Hospital or clinic: Rao Hospital", "Doctors: 12", "Wants white label: Yes"]) assert.ok(mails[0].includes(part), part);
});

test("CONTACT-02 incomplete or automatic messages send nothing", async () => {
  for (const body of [{ ...good, topic: "x" }, { ...good, name: " " }, { ...good, email: "a@b" }, { ...good, phone: "12" }, { ...good, message: "x".repeat(2001) }])
    assert.equal((await send(body)).status, 400, JSON.stringify(body).slice(0, 80));
  assert.equal((await send({ ...good, website: "http://spam" })).status, 200);
  assert.equal(mails.length, 1);
  assert.equal((await send({ ...good, topic: "support" })).status, 200);
  assert.ok(mails[1].includes("To: support@managerxp.com"));
});

test("CONTACT-03 one visitor cannot flood the inbox", async () => {
  const codes = [];
  for (let i = 0; i < 6; i++) codes.push((await send(good)).status);
  assert.deepEqual(codes, [200, 200, 200, 429, 429, 429]);
});
