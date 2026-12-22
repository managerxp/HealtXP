// Browser check of Clinic mode: short menu, the 9 steps open, switching back gives the full menu.
// Read only: every save request is blocked. Needs the backend (6100) and a built frontend (5174) running.
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { chromium } from "playwright-core";

const APP = process.env.APP_URL || "http://localhost:5174";
const [email, password] = readFileSync(new URL("../../backend/tests/e2e/results/dev-login.txt", import.meta.url), "utf8").trim().split(/\r?\n/);
let browser, page;
const errors = [];
const modules = () => page.locator('nav[aria-label="Modules"] [aria-label]').evaluateAll((els) => els.map((e) => e.getAttribute("aria-label").replace(/^Open | menu$/g, "")));

before(async () => {
  browser = await chromium.launch({ channel: "msedge", headless: true });
  page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  page.on("pageerror", (e) => errors.push(e.message));
  await page.route(/:6100\/api\//, (r) => (["GET", "OPTIONS"].includes(r.request().method()) || r.request().url().endsWith("/auth/login") ? r.continue() : r.abort()));
});
after(() => browser?.close());

test("sign in; hospital mode is the default and shows every module", async () => {
  await page.goto(`${APP}/login`);
  await page.fill('input[type="email"] >> nth=0', email);
  await page.fill('input[type="password"] >> nth=0', password);
  await page.keyboard.press("Enter");
  await page.waitForURL("**/dashboard", { timeout: 20000 });
  await page.getByRole("button", { name: "Open IPD menu" }).waitFor();
  assert.ok((await modules()).includes("HR"));
});

test("Clinic mode hides hospital-only modules and shows the 9-step home", async () => {
  await page.getByRole("button", { name: "Clinic", exact: true }).click();
  await page.getByRole("heading", { name: /^Welcome/ }).waitFor();
  const m = await modules();
  for (const keep of ["Patients", "Patient Registration", "OPD", "Billing", "Pharmacy"]) assert.ok(m.includes(keep), `${keep} missing`);
  for (const gone of ["IPD", "HR", "Finance & Accounting", "Inventory", "Hospital"]) assert.ok(!m.includes(gone), `${gone} still shown`);
  assert.equal(await page.locator(".hx-clinic-step").count(), 9);
});

test("the choice is remembered after a reload", async () => {
  await page.reload();
  await page.getByRole("heading", { name: /^Welcome/ }).waitFor();
});

for (const [title, path] of [
  ["1. New patient", "/add-patient/basic"], ["2. Book appointment", "/appointments"], ["3. Check-in and token", "/opd-checkin"],
  ["4. Waiting list", "/active-visits"], ["5. Vitals", "/opd-casesheets"], ["6. Doctor sees patient", "/opd-consultation"],
  ["7. Prescription", "/opd-prescriptions"], ["8. Bill and payment", "/billing"], ["9. Medicines", "/pharmacy/dispense"],
]) {
  test(`step "${title}" opens its screen`, async () => {
    await page.goto(`${APP}/dashboard`);
    await page.locator(".hx-clinic-step", { hasText: title }).click();
    await page.waitForURL("**" + path);
    await page.waitForLoadState("networkidle").catch(() => {});
    assert.equal(await page.getByText("This page could not be shown").count(), 0);
    assert.equal(await page.locator("main").innerText().then((t) => t.trim().length > 20), true);
    assert.ok(await page.locator("nav[aria-label='Modules']").isVisible(), "menu still there");
  });
}

test("every page in the Clinic menu opens without an error screen", async () => {
  const links = await page.evaluate(async () => {
    const out = new Set();
    for (const b of document.querySelectorAll("nav[aria-label='Modules'] button[aria-expanded]")) { b.click(); await new Promise((r) => setTimeout(r, 150)); document.querySelectorAll(".ws-module-links a").forEach((a) => out.add(a.getAttribute("href"))); b.click(); }
    return [...out];
  });
  assert.ok(links.length > 10, "found " + links.length);
  const bad = [];
  for (const href of links) {
    await page.goto(APP + href);
    await page.waitForLoadState("networkidle").catch(() => {});
    if (await page.getByText("This page could not be shown").count()) bad.push(href);
  }
  assert.deepEqual(bad, []);
});

test("My clinics opens from the account menu and asks for the password", async () => {
  await page.goto(`${APP}/dashboard`);
  await page.getByRole("button", { name: /^Account menu for/ }).click();
  await page.getByRole("menuitem", { name: "My clinics" }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByText("Enter your password to see every clinic you work at.").waitFor();
  await dialog.getByPlaceholder("Your password").waitFor();
  await page.keyboard.press("Escape");
});

test("Hospital button brings the full menu back", async () => {
  await page.goto(`${APP}/dashboard`);
  await page.getByRole("button", { name: "Hospital", exact: true }).click();
  await page.getByRole("button", { name: "Open IPD menu" }).waitFor();
  assert.deepEqual(errors, []);
});
