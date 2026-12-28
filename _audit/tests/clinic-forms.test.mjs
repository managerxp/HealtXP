// A clinic receptionist types into the real forms, on a computer screen and on a phone-size screen.
// Uses the test clinic made by clinic-signup.test.mjs (login in backend/tests/e2e/results/clinic-login.txt).
// Needs the backend (6100) and a built frontend (5174) running.
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { chromium } from "playwright-core";

const APP = process.env.APP_URL || "http://localhost:5174";
const [email, password] = readFileSync(new URL("../../backend/tests/e2e/results/clinic-login.txt", import.meta.url), "utf8").trim().split(/\r?\n/);
const first = `Asha${Date.now().toString().slice(-6)}`; // a new name every run
let browser, page;
const errors = [];
const signIn = async () => {
  await page.goto(`${APP}/login`);
  await page.fill('input[type="email"] >> nth=0', email);
  await page.fill('input[type="password"] >> nth=0', password);
  await page.keyboard.press("Enter");
  const pick = page.locator("select").filter({ hasText: "Choose your clinic or branch" }); // the clinic now has branches: same email, so choose the main clinic
  if (await pick.waitFor({ timeout: 4000 }).then(() => true, () => false)) { await pick.selectOption({ label: "Test Clinic E2E" }); await page.keyboard.press("Enter"); }
  await page.waitForURL(/\/(dashboard|select-plan)/, { timeout: 30000 });
  if (page.url().includes("select-plan")) await page.getByRole("button", { name: /Start 14-Day Free Trial/ }).click();
  await page.waitForURL("**/dashboard", { timeout: 30000 });
};
const sideways = () => page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth); // pixels the page sticks out to the right

before(async () => {
  browser = await chromium.launch({ channel: "msedge", headless: true });
  page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  page.on("pageerror", (e) => errors.push(e.message));
  await signIn();
});
after(() => browser?.close());

test("type a new patient into the registration form, all five steps, and register", async () => {
  await page.goto(`${APP}/add-patient/basic`);
  await page.fill("[name=FirstName]", first);
  await page.fill("[name=LastName]", "Verma");
  await page.fill("[name=DateOfBirth]", "1991-04-05");
  await page.selectOption("[name=Gender]", "Female");
  await page.getByRole("button", { name: /^Continue to Contact/ }).click();
  await page.fill("[name=PhoneNumber]", "9876" + Date.now().toString().slice(-6));
  for (const c of await page.locator("main input[type=checkbox]").all()) await c.check({ force: true }); // privacy notice and WhatsApp
  await page.getByRole("button", { name: /^Continue to Address/ }).click();
  await page.selectOption("[name=Country]", { index: 1 });
  await page.fill("[name=PostalCode]", "411001");
  await page.fill("[name=AddressLine1]", "5 Lake Road");
  await page.fill("[name=City]", "Pune");
  await page.fill("[name=State]", "Maharashtra");
  await page.getByRole("button", { name: /^Continue to Identification/ }).click();
  await page.getByRole("button", { name: /^Continue to Medical Info/ }).click();
  await page.fill("[name=Allergies]", "None known");
  const saved = page.waitForResponse((r) => r.request().method() === "POST" && /\/api\/patients/.test(r.url()), { timeout: 20000 }).catch(() => null);
  await page.getByRole("button", { name: /Complete Registration/ }).click();
  const r = await saved;
  assert.ok(r, "nothing was sent: " + (await page.locator('[role=alert],[role=status],.chakra-form__error-message').allInnerTexts()).join(" | "));
  assert.equal(r.status(), 201, r.url());
});

test("the new patient can be found in the patient list", async () => {
  await page.goto(`${APP}/patients`);
  await page.getByPlaceholder(/search/i).first().fill(first);
  await page.getByText(first).first().waitFor({ timeout: 15000 });
});

for (const [name, path] of [["home", "/dashboard"], ["new patient", "/add-patient/basic"], ["check-in", "/opd-checkin"], ["billing", "/billing"], ["pharmacy", "/pharmacy/dispense"], ["WhatsApp inbox", "/whatsapp-inbox"]]) {
  test(`phone screen (390 wide): ${name} fits without sideways scrolling`, async () => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto(`${APP}${path}`);
    await page.waitForTimeout(2500);
    assert.ok((await sideways()) <= 4, `${name} sticks out ${await sideways()}px`);
    assert.equal(await page.getByText(/something went wrong/i).count(), 0);
  });
}

test("branch overview shows every branch side by side with a total", async () => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto(`${APP}/dashboard`);
  await page.getByRole("button", { name: /^Account menu for/ }).click();
  await page.getByRole("menuitem", { name: "Branch overview" }).click();
  await page.waitForURL("**/branch-overview");
  await page.getByLabel(/Enter your password/).fill(password);
  await page.getByRole("button", { name: "Show branches" }).click();
  await page.getByText("All together").waitFor();
  assert.ok(await page.getByText("Test Clinic E2E").first().isVisible());
  assert.ok(await page.getByText("(branch)").count() >= 1, "branches are listed");
});

test("add a branch with a different name from My clinics, then open it with the same login", async () => {
  await page.setViewportSize({ width: 1440, height: 900 });
  const branch = `Test Clinic - Branch ${Date.now().toString().slice(-6)}`;
  await page.goto(`${APP}/dashboard`);
  await page.getByRole("button", { name: /^Account menu for/ }).click();
  await page.getByRole("menuitem", { name: "My clinics" }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByPlaceholder("Your password").fill(password);
  await dialog.getByRole("button", { name: "Show my clinics" }).click();
  await dialog.getByRole("button", { name: "+ Add a branch" }).click();
  await dialog.getByPlaceholder(/^Branch name/).fill("Test Clinic E2E"); // same as the clinic: refused
  await dialog.getByRole("button", { name: "Add branch" }).click();
  await dialog.getByText(/different name/).waitFor();
  await dialog.getByPlaceholder(/^Branch name/).fill(branch);
  await dialog.getByPlaceholder("City (optional)").fill("Hyderabad");
  await dialog.getByRole("button", { name: "Add branch" }).click();
  const row = dialog.locator("div", { has: page.locator("strong", { hasText: branch }) }).filter({ has: page.getByRole("button", { name: "Open" }) }).last(); // the row itself
  await row.getByText("(branch)").waitFor();
  await row.getByRole("button", { name: "Open" }).click();
  await page.waitForURL(/\/(dashboard|select-plan)/, { timeout: 30000 });
  if (page.url().includes("select-plan")) await page.getByRole("button", { name: /Start 14-Day Free Trial/ }).click();
  await page.waitForURL("**/dashboard", { timeout: 30000 });
  await page.getByText(branch).first().waitFor();
});

test("no page errors during the whole run", () => assert.deepEqual(errors, []));
