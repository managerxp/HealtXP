// node render.mjs  ->  HealthXP-brochure.pdf and page previews
import { chromium } from "../../_audit/tests/node_modules/playwright-core/index.mjs";
import { fileURLToPath } from "node:url";
const here = (f) => fileURLToPath(new URL(f, import.meta.url));
const b = await chromium.launch({ channel: "msedge", headless: true });
const p = await b.newPage({ viewport: { width: 794, height: 1123 } });
await p.goto(new URL("brochure.html", import.meta.url).href, { waitUntil: "networkidle" });
const pages = p.locator(".page");
for (let i = 0; i < (await pages.count()); i++) {
  await pages.nth(i).screenshot({ path: here(`page-${i + 1}.png`) });
  console.log(`page ${i + 1} overflow px:`, await pages.nth(i).evaluate((e) => e.scrollHeight - e.clientHeight));
}
await p.pdf({ path: here("HealthXP-brochure.pdf"), preferCSSPageSize: true, printBackground: true });
await b.close();
