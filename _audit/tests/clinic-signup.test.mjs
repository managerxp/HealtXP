// A new clinic, start to finish in the browser: sign up as a clinic, start the free trial, see the short menu,
// open every step, sign out, sign in again. The first run creates the test clinic and saves its login in
// backend/tests/e2e/results/clinic-login.txt (ignored by git); later runs sign in with it.
// Needs the backend (6100) and a built frontend (5174) running.
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { randomBytes } from "node:crypto";
import { chromium } from "playwright-core";

const APP = process.env.APP_URL || "http://localhost:5174";
const file = new URL("../../backend/tests/e2e/results/clinic-login.txt", import.meta.url);
const fresh = !existsSync(file);
if (fresh) writeFileSync(file, `testclinic.${Date.now()}@example.test\nCl1n!c-${randomBytes(6).toString("hex")}\n`);
const [email, password] = readFileSync(file, "utf8").trim().split(/\r?\n/);
let browser, page;
const errors = [];
const modules = () => page.locator('nav[aria-label="Modules"] [aria-label]').evaluateAll((els) => els.map((e) => e.getAttribute("aria-label").replace(/^Open | menu$/g, "")));
const signIn = async () => {
  await page.goto(`${APP}/login`);
  await page.fill('input[type="email"] >> nth=0', email);
  await page.fill('input[type="password"] >> nth=0', password);
  await page.keyboard.press("Enter");
  const pick = page.locator("select").filter({ hasText: "Choose your clinic or branch" }); // the clinic now has branches: same email, so choose the main clinic
  if (await pick.waitFor({ timeout: 4000 }).then(() => true, () => false)) { await pick.selectOption({ label: "Test Clinic E2E" }); await page.keyboard.press("Enter"); }
  await page.waitForURL(/\/(dashboard|select-plan)/, { timeout: 30000 });
  if (page.url().includes("select-plan")) await page.getByRole("button", { name: /Start 14-Day Free Trial/ }).click(); // a clinic that has not picked a plan yet
  await page.waitForURL("**/dashboard", { timeout: 30000 });
};

before(async () => {
  browser = await chromium.launch({ channel: "msedge", headless: true });
  page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  page.on("pageerror", (e) => errors.push(e.message));
});
after(() => browser?.close());

test("sign up as a clinic and start the free trial", { skip: !fresh && "test clinic already exists" }, async () => {
  await page.goto(`${APP}/login?mode=signup`);
  await page.getByText("We are a *").waitFor();
  await page.locator('input[name="facility_type"][value="clinic"]').check();
  await page.fill("#reg-hosp-name", "Test Clinic E2E");
  await page.fill("#reg-phone", "9000011111");
  await page.selectOption("#reg-country", { index: 1 });
  await page.fill("#reg-address", "12 Test Road");
  await page.fill("#reg-city", "Pune");
  await page.fill("#reg-state", "Maharashtra");
  await page.fill("#reg-postal", "411001");
  await page.getByRole("button", { name: /Continue to Login Credentials/ }).click();
  await page.fill("#reg-admin-first", "Test");
  await page.fill("#reg-admin-last", "Clinician");
  await page.fill("#reg-admin-email", email);
  await page.fill("#reg-pass", password);
  await page.fill("#reg-confirm-pass", password);
  await page.getByRole("button", { name: /Complete Registration/ }).click();
  await page.waitForURL("**/select-plan**", { timeout: 40000 });
  await page.getByRole("button", { name: /Start 14-Day Free Trial/ }).click();
  await page.waitForURL("**/dashboard", { timeout: 30000 });
});

test("a clinic sees the short menu, the 9-step home and no Clinic/Hospital switch", async () => {
  if (!fresh) await signIn();
  await page.getByRole("heading", { name: /^Welcome/ }).waitFor();
  assert.equal(await page.locator(".hx-clinic-step").count(), 9);
  assert.equal(await page.getByRole("group", { name: "Screen mode" }).count(), 0);
  const m = await modules();
  for (const keep of ["Patients", "Patient Registration", "OPD", "Billing", "Pharmacy", "Lab"]) assert.ok(m.includes(keep), `${keep} missing`);
  for (const gone of ["IPD", "HR", "Finance & Accounting", "Inventory", "Hospital"]) assert.ok(!m.includes(gone), `${gone} still shown`);
  assert.equal(await page.getByRole("link", { name: /WhatsApp inbox/ }).count(), 0); // off until a tech partner is in place
});

for (const [title, path] of [
  ["1. New patient", "/add-patient/basic"], ["2. Book appointment", "/appointments"], ["3. Check-in and token", "/opd-checkin"],
  ["4. Waiting list", "/active-visits"], ["5. Vitals", "/opd-casesheets"], ["6. Doctor sees patient", "/opd-consultation"],
  ["7. Prescription", "/opd-prescriptions"], ["8. Bill and payment", "/billing"], ["9. Medicines", "/pharmacy/dispense"],
]) {
  test(`new clinic: step "${title}" opens its screen`, async () => {
    await page.goto(`${APP}/dashboard`);
    await page.locator(".hx-clinic-step", { hasText: title }).click();
    await page.waitForURL(`**${path}**`, { timeout: 15000 });
    assert.equal(await page.getByText(/something went wrong|cannot read|not found/i).count(), 0);
  });
}

test("sign out, sign in again: still a clinic, still signed in after a reload", async () => {
  await page.goto(`${APP}/dashboard`);
  await page.getByRole("button", { name: /Account menu/ }).click();
  await page.getByRole("menuitem", { name: /sign ?out/i }).click();
  await page.waitForURL((u) => ["/", "/login"].includes(u.pathname), { timeout: 15000 });
  await signIn();
  await page.reload();
  await page.getByRole("heading", { name: /^Welcome/ }).waitFor();
  assert.equal(await page.locator(".hx-clinic-step").count(), 9);
  assert.deepEqual(errors, []);
});
