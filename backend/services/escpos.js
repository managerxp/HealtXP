/*
 * ESC/POS receipts for thermal printers (ported from FlowXP's escpos module, cut down to a hospital bill).
 * The browser fetches these bytes and hands them to the print agent on the counter computer
 * (print-agent/agent.js); the server never talks to a printer itself.
 */
const ESC = 0x1b; const GS = 0x1d; const LF = 0x0a;
export const COLS = { 58: 32, 80: 48 };

/** Plain ASCII only: printers differ in code pages. The rupee sign prints as a small picture. */
export const ascii = (value) => String(value ?? '')
  .normalize('NFD').replace(/[̀-ͯ]/g, '')
  .replace(/[‘’]/g, "'").replace(/[“”]/g, '"').replace(/[–—‑−]/g, '-')
  .replace(/[^\x20-\x7e\n₹]/g, '?');

const RUPEE_ART = ['', '', '', '', '.##########.', '.##########.', '.....##.....', '......##....', '.##########.', '.##########.', '......##....', '.....##.....', '.######.....', '.#####......', '...##.......', '....##......', '.....##.....', '......##....', '.......##...', '........##..'];
const RUPEE = [ESC, 0x2a, 33, 12, 0, ...Array.from({ length: 12 }, (_, x) => [0, 8, 16].map((top) => Array.from({ length: 8 }, (_, bit) => (RUPEE_ART[top + bit]?.[x] === '#' ? 0x80 >> bit : 0)).reduce((a, b) => a | b, 0))).flat()];

class Job {
  constructor(cols) { this.cols = cols; this.out = [ESC, 0x40]; }
  raw(...b) { this.out.push(...b); return this; }
  align(w) { return this.raw(ESC, 0x61, { left: 0, center: 1, right: 2 }[w] ?? 0); }
  bold(on) { return this.raw(ESC, 0x45, on ? 1 : 0); }
  big(on) { return this.raw(GS, 0x21, on ? 0x11 : 0); }
  text(s = '') { for (const ch of ascii(s)) { if (ch === '₹') this.out.push(...RUPEE); else this.out.push(ch.charCodeAt(0)); } return this; }
  line(s = '') { return this.text(s).raw(LF); }
  wrapLines(s, width) {
    const rows = []; let row = '';
    for (const word of ascii(s).split(/\s+/).filter(Boolean)) {
      if (word.length > width) { if (row) { rows.push(row); row = ''; } for (let i = 0; i < word.length; i += width) rows.push(word.slice(i, i + width)); continue; }
      if ((row + ' ' + word).trim().length > width) { rows.push(row); row = word; } else row = (row + ' ' + word).trim();
    }
    if (row) rows.push(row);
    return rows;
  }
  wrap(s) { for (const l of this.wrapLines(s, this.cols)) this.line(l); return this; }
  pair(left, right) { const r = ascii(right); const l = ascii(left); const room = this.cols - r.length - 1; return this.line((l.length > room ? l.slice(0, Math.max(0, room)) : l).padEnd(this.cols - r.length) + r); }
  item(name, qty, rate, amount) {
    const w = this.cols >= 48 ? [6, 10, 11] : [3, 7, 8];
    const leftW = this.cols - w[0] - w[1] - w[2];
    const fit = (s, n) => ascii(s).slice(0, n).padStart(n);
    const [first = '', ...rest] = this.wrapLines(name, leftW);
    this.line(first.padEnd(leftW) + fit(qty, w[0]) + fit(rate, w[1]) + fit(amount, w[2]));
    for (const r of rest) this.line(r);
    return this;
  }
  head() { const w = this.cols >= 48 ? [6, 10, 11] : [3, 7, 8]; const leftW = this.cols - w[0] - w[1] - w[2]; return this.line('Item'.padEnd(leftW) + 'Qty'.padStart(w[0]) + 'Rate'.padStart(w[1]) + 'Amount'.padStart(w[2])); }
  rule(ch = '-') { return this.line(ch.repeat(this.cols)); }
  feed(n = 1) { return this.raw(ESC, 0x64, n); }
  cut(feed = 3) { return this.feed(feed).raw(GS, 0x56, 0x42, 0x03); }
  drawer() { return this.raw(ESC, 0x70, 0x00, 0x19, 0xfa); }
  bytes() { return Buffer.from(this.out); }
}

const money = (n) => Number(n || 0).toFixed(2);
const MODE_NAMES = { upi: 'UPI', card: 'Card', cash: 'Cash', bank_transfer: 'Bank transfer', netbanking: 'Net banking', cheque: 'Cheque', insurance: 'Insurance', credit: 'Credit', other: 'Other' };
export const modeName = (m) => MODE_NAMES[String(m || '').toLowerCase()] || String(m || '');
const stamp = (d) => (d ? new Date(d).toLocaleString('en-IN', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit', timeZone: 'Asia/Kolkata' }) : '');

/** One hospital bill: { hospital, invoice, patient, items, payments } as read in routes/print.js */
export const receiptBytes = ({ hospital, invoice, patient, items, payments }, { cols = 48, drawer = false, title = 'Bill' } = {}) => {
  const j = new Job(cols);
  if (drawer) j.drawer();
  j.align('center').bold(true).wrap(hospital.hospital_name || 'Hospital').bold(false);
  if (hospital.address) j.wrap(hospital.address);
  if (hospital.contact_number) j.line(`Phone ${hospital.contact_number}`);
  j.align('left').rule();
  j.pair(`${title} ${invoice.invoice_number || invoice.id}`, stamp(invoice.invoice_date || invoice.created_at));
  if (patient) j.wrap(`${[patient.first_name, patient.last_name].filter(Boolean).join(' ')}${patient.umr_no ? `  UMR ${patient.umr_no}` : ''}`);
  j.rule().head().rule();
  for (const it of items) j.item(it.service_name, it.quantity, money(it.unit_price), money(it.total_price ?? it.quantity * it.unit_price));
  j.rule();
  const total = Number(invoice.total_amount || 0);
  const final = invoice.final_amount != null ? Number(invoice.final_amount) : total;
  if (final !== total) { j.pair('Subtotal', `₹${money(total)}`); j.pair('Discount', `-₹${money(total - final)}`); }
  j.bold(true).pair('Total', `₹${money(final)}`).bold(false);
  if (payments.length) {
    j.rule();
    for (const p of payments) j.pair(`Paid by ${modeName(p.payment_mode)}${p.payment_reference && !/^DISP-/.test(p.payment_reference) ? ` (${p.payment_reference})` : ''}`, `₹${money(p.amount)}`);
    const paid = payments.reduce((s, p) => s + Number(p.amount || 0), 0);
    if (final - paid > 0.009) j.bold(true).pair('Balance due', `₹${money(final - paid)}`).bold(false);
  } else {
    j.bold(true).pair('Balance due', `₹${money(final)}`).bold(false);
  }
  j.rule().align('center').line('Get well soon').line('Powered by HealthXP');
  return j.cut().bytes();
};

export const testPage = ({ hospitalName = 'HealthXP', cols = 48, drawer = false } = {}) => {
  const j = new Job(cols);
  if (drawer) j.drawer();
  j.align('center').bold(true).line('Test page').bold(false).wrap(hospitalName).rule();
  j.align('left').pair('Paper width', `${cols} characters`).pair('Rupee sign', '₹100.00').rule();
  return j.align('center').line('If you can read this, the printer works.').cut().bytes();
};

export const drawerBytes = () => new Job(32).drawer().bytes();

if (process.argv[1] && process.argv[1].replace(/\\/g, '/').endsWith('services/escpos.js')) {
  const b = receiptBytes({ hospital: { hospital_name: 'Dev Test Hospital', address: 'MG Road' }, invoice: { id: 1, invoice_number: 'INV-1', total_amount: 530, final_amount: 530 }, patient: { first_name: 'Meera', last_name: 'Nair', umr_no: '26000001' }, items: [{ service_name: 'Consultation', quantity: 1, unit_price: 500, total_price: 500 }, { service_name: 'Paracetamol 500mg strip', quantity: 2, unit_price: 15, total_price: 30 }], payments: [{ payment_mode: 'cash', amount: 300 }, { payment_mode: 'upi', amount: 230, payment_reference: 'UTR123' }] }, { cols: 32, drawer: true });
  const text = b.toString('latin1');
  if (!text.includes('Paid by UPI (UTR123)') || !text.includes('Consultation') || text.includes('Balance due') || b[2] !== ESC || b[3] !== 0x70) throw new Error('receipt self-check failed');
  console.log('escpos ok', b.length, 'bytes');
}
