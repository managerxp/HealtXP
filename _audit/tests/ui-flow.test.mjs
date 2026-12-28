// Browser check: sign in, open each step of the patient journey, sign out.
// Read only: every save request is blocked. Needs the backend (6100) and a built frontend (5174) running.
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { chromium } from "playwright-core";
import { code128Svg } from "../../frontend/src/utils/code128.js";

const APP = process.env.APP_URL || "http://localhost:5174";
const [email, password] = readFileSync(new URL("../../backend/tests/e2e/results/dev-login.txt", import.meta.url), "utf8").trim().split(/\r?\n/);
let browser, page;
const errors = [];

before(async () => {
  browser = await chromium.launch({ channel: "msedge", headless: true });
  page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  page.on("pageerror", (e) => errors.push(e.message));
  await page.route(/:6100\/api\//, (r) => (["GET", "OPTIONS"].includes(r.request().method()) || r.request().url().endsWith("/auth/login") ? r.continue() : r.abort()));
});
after(() => browser?.close());

test("sign in", async () => {
  await page.goto(`${APP}/login`);
  await page.fill('input[type="email"] >> nth=0', email);
  await page.fill('input[type="password"] >> nth=0', password);
  await page.keyboard.press("Enter");
  await page.waitForURL("**/dashboard", { timeout: 20000 });
});

for (const [name, path, text] of [
  ["register patient", "/add-patient/basic", /first name/i],
  ["book appointment", "/appointments", /appointments/i],
  ["consultation and prescription", "/opd-consultation", /consult/i],
  ["billing", "/billing", /invoice/i],
]) {
  test(`${name} screen opens`, async () => {
    await page.goto(APP + path);
    await page.getByText(text).first().waitFor({ timeout: 15000 });
    assert.equal(new URL(page.url()).pathname, path);
  });
}

test("charging a bill sends the patient, service and payment (not saved)", async () => {
  let sent;
  await page.route(/create-invoice-with-payment/, (r) => { sent = r.request().postDataJSON(); r.fulfill({ json: { success: true, data: { id: 0, invoice_number: "TEST-BILL" } }, headers: { "access-control-allow-origin": APP, "access-control-allow-credentials": "true", "access-control-allow-headers": "authorization,content-type", "access-control-allow-methods": "POST" } }); });
  await page.route(/receipt|print/i, (r) => (r.request().url().includes(":6100") ? r.abort() : r.continue()));
  await page.goto(`${APP}/billing`);
  await page.getByRole("button", { name: "Create Invoice" }).first().click();
  const dialog = page.getByRole("dialog");
  await dialog.locator('button:has-text("UMR")').first().click();
  await dialog.getByLabel("Find service").waitFor();
  await dialog.locator('button:has-text("₹")').first().click();
  await dialog.getByRole("button", { name: "One more" }).click();
  await dialog.getByRole("button", { name: "UPI", exact: true }).click();
  await dialog.getByRole("button", { name: /^Charge/ }).click();
  await dialog.getByText("TEST-BILL").waitFor({ timeout: 10000 }).catch(async (e) => { console.log("SENT", !!sent, "SCREEN", (await page.locator("body").innerText()).replace(/\s+/g, " ").slice(-700), "ERRORS", errors); throw e; });
  assert.ok(sent.patient_id > 0 && sent.hospital_id > 0);
  assert.equal(sent.payment_mode, "upi");
  assert.equal(sent.items.length, 1);
  assert.equal(sent.items[0].quantity, 2);
  assert.ok(sent.items[0].service_id && sent.items[0].unit_price >= 0);
});

test("a tube label is picked by scanning a photo of its barcode", async () => {
  const id = "EDT000123";
  await page.route(/lab-labels\/available/, (r) => r.fulfill({ json: { success: true, data: [{ label_id: id, container_type: "EDTA" }] }, headers: { "access-control-allow-origin": APP, "access-control-allow-credentials": "true" } }));
  const art = await browser.newPage({ viewport: { width: 600, height: 300 } });
  const images = [code128Svg(id, 60).replace("<svg ", '<svg width="500" height="120" ')]; // the barcode: read reliably, unlike some QR patterns
  for (const svg of images) {
    await art.setContent(`<body style="margin:30px;background:#fff">${svg}</body>`);
    const photo = await art.screenshot();
    await page.goto(`${APP}/sample-collection`);
    await page.getByRole("button", { name: "Collect" }).first().click();
    await page.getByRole("button", { name: "Scan", exact: true }).click();
    await page.getByLabel("Photo of the code").setInputFiles({ name: "code.png", mimeType: "image/png", buffer: photo });
    await page.getByText("Label Selected").first().waitFor({ timeout: 15000 }).catch(async (e) => { console.log("SCREEN", svg.slice(0, 40), (await page.locator("body").innerText()).replace(/\s+/g, " ").slice(-500)); throw e; });
  }
  await art.close();
});

test("an RxNorm pick fills generic name, strength and form on the drug form (not saved)", async () => {
  // the test hospital may have no drug category yet, so the two dropdowns are filled with stand-ins
  const headers = { "access-control-allow-origin": APP, "access-control-allow-credentials": "true" };
  await page.route(/items-subCategory-master\/drugs/, (r) => r.fulfill({ json: { success: true, data: [{ subcategory_id: 1, subcategory_name: "Medicines" }] }, headers }));
  await page.route(/items-master\?subcategory_id/, (r) => r.fulfill({ json: { success: true, data: [{ item_id: 1, item_name: "Paracetamol", item_code: "MED-PCM" }] }, headers }));
  await page.goto(`${APP}/drug-master`);
  await page.locator("select").nth(0).selectOption({ index: 1 });
  await page.locator("select").nth(1).selectOption({ index: 1 });
  await page.getByRole("button", { name: /add.*drug/i }).first().click();
  const dialog = page.getByRole("dialog");
  await dialog.getByPlaceholder("Type a generic name, e.g. paracetamol 500").fill("paracetamol 500");
  await dialog.getByRole("button", { name: "Paracetamol, 500 mg, Oral Tablet" }).click({ timeout: 30000 });
  assert.equal(await dialog.locator('input[name="generic_name"]').inputValue(), "Paracetamol");
  assert.equal(await dialog.locator('input[name="strength"]').inputValue(), "500 mg");
  assert.equal(await dialog.locator('select[name="form"]').inputValue(), "Tablet");
});

test("the side bar shows the signed-in hospital's name", async () => {
  await page.goto(`${APP}/dashboard`);
  const name = await page.evaluate(() => JSON.parse(atob(localStorage.getItem("token").split(".")[1])).hospital_name);
  assert.ok(name);
  await page.locator(`.ws-rail-brand[title="${name}"]`).waitFor({ timeout: 15000 });
});

// Autopilot, the user manual, the portal link and sign out live in the account menu (top right)
const accountItem = async (name) => {
  await page.getByRole("button", { name: /Account menu/ }).click();
  return page.getByRole("menuitem", { name });
};

test("the user manual opens from the account menu", async () => {
  await page.goto(`${APP}/dashboard`);
  const link = await accountItem("User manual");
  const href = await link.getAttribute("href"); // the menu closes after the click
  assert.match(href, /\/uploads\/manual\/index\.html$/);
  const [tab] = await Promise.all([page.context().waitForEvent("page"), link.click()]);
  await tab.waitForLoadState();
  assert.match(await tab.title(), /user manual/i);
  assert.ok(await tab.locator("img").count() > 40);
  assert.equal((await fetch(href)).status, 401); // no login, no manual
  await tab.close();
});

test("Autopilot opens from the account menu and shows its switches and log", async () => {
  await page.goto(`${APP}/dashboard`);
  await (await accountItem("Autopilot")).click();
  await page.getByRole("heading", { name: "Autopilot", exact: true }).waitFor({ timeout: 15000 });
  await page.getByText("Autopilot for this hospital").waitFor();
  await page.getByText("Appointment reminder").first().waitFor();
  await page.getByRole("heading", { name: "What Autopilot did" }).waitFor();
  assert.equal(new URL(page.url()).pathname, "/autopilot");
  await page.screenshot({ path: "autopilot.tmp.png" });
});

test("sign out returns to sign-in and locks the app", async () => {
  await page.goto(`${APP}/dashboard`);
  await (await accountItem(/log ?out|sign ?out/i)).click();
  await page.waitForURL(/\/(login)?$/, { timeout: 15000 });
  await page.goto(`${APP}/dashboard`);
  await page.waitForURL((u) => ["/", "/login"].includes(u.pathname), { timeout: 15000 });
  assert.equal(await page.evaluate(() => localStorage.getItem("token")), null);
  assert.deepEqual(errors, []);
});
