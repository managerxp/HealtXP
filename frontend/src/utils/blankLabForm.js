// Printable blank lab report: every parameter with its unit and limits, patient details and results left empty.
// Built from the clinic's own test list, so the limits are whatever that lab has set.
const esc = (v) => String(v ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);

const options = (p) => [p.qualitativeOptions, p.categoricalOptions, p.semiQuantitativeOptions].find((o) => o?.length)?.join(" / ") || "";

const row = (p) => {
  const male = p.ranges?.adultMale || {}, female = p.ranges?.adultFemale || {};
  const limits = p.type === "quantitative"
    ? [male.min, male.max, female.min, female.max].map((v) => `<td class="n">${esc(v)}</td>`).join("")
    : `<td colspan="4">${esc(options(p))}</td>`;
  return `<tr><td>${esc(p.name)}</td><td class="result"></td><td>${esc(p.unit)}</td>${limits}</tr>`;
};

const page = (clinic, test) => `<section>
  <header><h1>${esc(clinic.hospital_name)}</h1><p>${esc([clinic.address, clinic.contact_number, clinic.email].filter(Boolean).join(" | "))}</p></header>
  <h2>${esc(test.test_name)}</h2>
  <div class="patient">${["Patient name", "Patient ID", "Age", "Sex", "Referred by", "Sample collected on", "Report date"].map((f) => `<div>${f}: <span></span></div>`).join("")}</div>
  <table>
    <thead>
      <tr><th rowspan="2">Test</th><th rowspan="2">Result</th><th rowspan="2">Unit</th><th colspan="2">Male</th><th colspan="2">Female</th></tr>
      <tr><th>Lower limit</th><th>Upper limit</th><th>Lower limit</th><th>Upper limit</th></tr>
    </thead>
    <tbody>${(test.parameters || []).map(row).join("")}</tbody>
  </table>
  <p class="remarks">Remarks:</p>
  <footer><div>Lab technician</div><div>Pathologist / Doctor</div></footer>
</section>`;

export const blankLabFormHtml = (clinic, tests) => `<!doctype html><html><head><meta charset="utf-8"><title>Lab report form</title><style>
  body{font:12px Arial,sans-serif;color:#111;margin:0} section{padding:12mm;page-break-after:always} section:last-child{page-break-after:auto}
  header{text-align:center;border-bottom:2px solid #111;padding-bottom:6px} h1{font-size:18px;margin:0} header p{margin:2px 0} h2{font-size:14px;text-align:center}
  .patient{display:grid;grid-template-columns:1fr 1fr;gap:10px 24px;margin-bottom:14px} .patient div{display:flex;gap:6px;white-space:nowrap} .patient span{flex:1;border-bottom:1px solid #888}
  table{width:100%;border-collapse:collapse} th,td{border:1px solid #999;padding:5px 6px;text-align:left} th{background:#f0f0f0} .result{width:22%} .n{text-align:right;width:9%}
  .remarks{margin:16px 0 48px} footer{display:flex;justify-content:space-between} footer div{border-top:1px solid #111;padding-top:4px;width:38%;text-align:center}
</style></head><body>${tests.map((t) => page(clinic, t)).join("")}<script>window.onload=()=>window.print()</script></body></html>`;

// false when the browser blocked the new window
export const printBlankLabForms = (clinic, tests) => {
  const w = window.open("", "_blank");
  if (!w) return false;
  w.document.write(blankLabFormHtml(clinic, tests));
  w.document.close();
  return true;
};
