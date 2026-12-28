// The GST invoice for what a clinic paid ManagerXP online. Everything printed is saved at the moment of payment,
// so an old invoice never changes when a name, address or rate changes later.
import { numberToWords } from "./numberToWords.js";

export const GST_STATES = Object.entries({
  "01": "Jammu and Kashmir", "02": "Himachal Pradesh", "03": "Punjab", "04": "Chandigarh", "05": "Uttarakhand", "06": "Haryana", "07": "Delhi",
  "08": "Rajasthan", "09": "Uttar Pradesh", 10: "Bihar", 11: "Sikkim", 12: "Arunachal Pradesh", 13: "Nagaland", 14: "Manipur", 15: "Mizoram",
  16: "Tripura", 17: "Meghalaya", 18: "Assam", 19: "West Bengal", 20: "Jharkhand", 21: "Odisha", 22: "Chhattisgarh", 23: "Madhya Pradesh",
  24: "Gujarat", 26: "Dadra and Nagar Haveli and Daman and Diu", 27: "Maharashtra", 29: "Karnataka", 30: "Goa", 31: "Lakshadweep", 32: "Kerala",
  33: "Tamil Nadu", 34: "Puducherry", 35: "Andaman and Nicobar Islands", 36: "Telangana", 37: "Andhra Pradesh", 38: "Ladakh",
}).sort((a, b) => a[1].localeCompare(b[1]));
const STATE = Object.fromEntries(GST_STATES);
export const stateName = (code) => STATE[code] || "";
export const isGstin = (s) => /^\d{2}[A-Z]{5}\d{4}[A-Z][A-Z0-9]Z[A-Z0-9]$/.test(s) && !!STATE[s.slice(0, 2)];

// same state: half central and half state tax; another state: integrated tax
export function splitTax(amount, total, sellerState, buyerState) {
  const paise = Math.round(total * 100) - Math.round(amount * 100);
  if (sellerState !== buyerState) return { igst: paise / 100 };
  const half = Math.floor(paise / 2);
  return { cgst: half / 100, sgst: (paise - half) / 100 };
}

// Indian financial year (April to March), by the date in India: "26-27"
export function financialYear(date = new Date()) {
  const [y, m] = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata", year: "numeric", month: "2-digit" }).format(date).split("-").map(Number);
  const start = m >= 4 ? y : y - 1;
  return `${String(start).slice(2)}-${String(start + 1).slice(2)}`;
}

const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const money = (n) => Number(n).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const words = (total) => {
  const paise = Math.round(total * 100), rupees = Math.floor(paise / 100), rest = paise % 100;
  const say = (n) => numberToWords(n).replace(/ Only$/, "");
  return `Rupees ${say(rupees)}${rest ? ` and ${say(rest)} Paise` : ""} Only`;
};

export function invoiceHtml(number, d) {
  const tax = d.taxes.igst !== undefined ? [["IGST", d.gstPercent, d.taxes.igst]] : d.taxes.cgst !== undefined ? [["CGST", d.gstPercent / 2, d.taxes.cgst], ["SGST", d.gstPercent / 2, d.taxes.sgst]] : [];
  const taxed = d.gstPercent > 0;
  const party = (label, p) => `<td><b>${label}</b><br>${esc(p.name)}<br>${esc(p.address).replace(/\n/g, "<br>")}${p.gstin ? `<br>GSTIN: ${esc(p.gstin)}` : ""}${p.state ? `<br>State: ${esc(stateName(p.state))} (${esc(p.state)})` : ""}</td>`;
  return `<!doctype html><html><head><meta charset="utf-8"><title>${esc(number)}</title><style>
body{font:14px/1.5 Arial,sans-serif;color:#111;max-width:760px;margin:24px auto;padding:0 16px}h1{font-size:20px}table{width:100%;border-collapse:collapse;margin:12px 0}
td,th{border:1px solid #999;padding:8px;text-align:left;vertical-align:top}.n{text-align:right;white-space:nowrap}</style></head><body>
<h1>${taxed ? "Tax Invoice" : "Invoice"}</h1>
<p>Invoice no: <b>${esc(number)}</b><br>Date: ${esc(d.date)}${taxed ? `<br>Place of supply: ${esc(stateName(d.buyer.state))} (${esc(d.buyer.state)})<br>Tax payable on reverse charge: No` : ""}</p>
<table><tr>${party("From", d.seller)}${party("Billed to", d.buyer)}</tr></table>
<table><tr><th>Description</th>${d.sac ? "<th>SAC</th>" : ""}<th class="n">Amount (₹)</th></tr>
<tr><td>${esc(d.description)}</td>${d.sac ? `<td>${esc(d.sac)}</td>` : ""}<td class="n">${money(d.amount)}</td></tr>
${tax.map(([n, rate, value]) => `<tr><td class="n"${d.sac ? ' colspan="2"' : ""}>${n} ${rate}%</td><td class="n">${money(value)}</td></tr>`).join("")}
<tr><th class="n"${d.sac ? ' colspan="2"' : ""}>Total</th><th class="n">${money(d.total)}</th></tr></table>
<p>${esc(words(d.total))}<br>Paid online, reference ${esc(d.paymentId)}</p>
<p style="margin-top:56px;text-align:right">For ${esc(d.seller.name)}<br><br><br>Authorised signatory</p></body></html>`;
}
