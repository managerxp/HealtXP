// The super admin opens "WhatsApp usage" from the side menu and sees every clinic. Needs backend 6100 + built frontend 5174.
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { chromium } from "playwright-core";
import { env } from "../../backend/tests/e2e/harness.mjs";

const APP = process.env.APP_URL || "http://localhost:5174";
let browser, page;
const errors = [];

before(async () => {
  browser = await chromium.launch({ channel: "msedge", headless: true });
  page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto(`${APP}/login`);
  await page.fill('input[type="email"] >> nth=0', env.ADMIN_EMAIL.trim());
  await page.fill('input[type="password"] >> nth=0', env.ADMIN_PASSWORD.trim());
  await page.keyboard.press("Enter");
  await page.waitForURL(/admin-dashboard/, { timeout: 30000 });
});
after(() => browser?.close());

test("WhatsApp usage lists the clinics with a price estimate", async () => {
  await page.getByText("Usage", { exact: true }).first().click(); // open the menu group
  await page.getByText("WhatsApp usage", { exact: true }).first().click();
  await page.waitForURL(/admin-usage/);
  await page.getByText("Per clinic and hospital").waitFor();
  await page.getByText("Test Clinic E2E").first().waitFor({ timeout: 15000 });
  assert.ok(await page.getByLabel("Price per message").inputValue());
  const [file] = await Promise.all([page.waitForEvent("download"), page.getByRole("button", { name: "Download CSV" }).click()]);
  assert.match(file.suggestedFilename(), /^whatsapp-usage-\d{4}-\d{2}\.csv$/);
  const csv = readFileSync(await file.path(), "utf8");
  assert.ok(csv.includes("Estimated charge") && csv.includes("Test Clinic E2E"), "the file lists the clinics");
  await page.screenshot({ path: "admin-usage.tmp.png" });
  assert.deepEqual(errors, []);
});
