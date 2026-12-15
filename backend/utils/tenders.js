// Split payments: one bill paid by several methods (ported from FlowXP's pharmacy till).
// Accepts body.payments = [{ mode, amount, reference }] or the old single payment_mode.
export const PAYMENT_MODES = ['cash', 'upi', 'card', 'bank_transfer', 'netbanking', 'cheque', 'insurance', 'credit', 'other'];

const ALIASES = { credit_card: 'card', debit_card: 'card', check: 'cheque', online_transfer: 'bank_transfer', neft: 'bank_transfer', imps: 'bank_transfer', rtgs: 'bank_transfer' };
const tidy = (m) => { const k = String(m || '').trim().toLowerCase().replace(/[\s/-]+/g, '_'); return ALIASES[k] || k; };

const fail = (message) => Object.assign(new Error(message), { statusCode: 400 });

export function normalizeTenders(body, total, { modeKey = 'payment_mode', refKey = 'payment_reference' } = {}) {
  const due = Math.round(Number(total || 0) * 100) / 100;
  const list = Array.isArray(body.payments) && body.payments.length
    ? body.payments
    : body[modeKey]
      ? [{ mode: body[modeKey], amount: due, reference: body[refKey] }]
      : [];
  if (!list.length) return [];

  const tenders = list.map((p) => ({
    mode: tidy(p.mode || p.method),
    amount: Math.round(Number(p.amount) * 100) / 100,
    reference: p.reference ? String(p.reference).trim().slice(0, 100) : null,
  }));
  for (const t of tenders) {
    if (!t.mode || t.mode.length > 40) throw fail('Each payment needs a method');
    if (!(t.amount > 0)) throw fail('Each payment needs an amount above zero');
  }
  const sum = Math.round(tenders.reduce((s, t) => s + t.amount, 0) * 100) / 100;
  if (Math.abs(sum - due) > 0.01) throw fail(`Payments add up to ${sum}, but the bill is ${due}`);
  return tenders;
}

if (import.meta.url === `file://${process.argv[1].replace(/\\/g, '/').replace(/^([A-Z]):/, '/$1:')}`) {
  const assert = (await import('node:assert')).default;
  assert.deepEqual(normalizeTenders({ payment_mode: 'Cash' }, 530), [{ mode: 'cash', amount: 530, reference: null }]);
  assert.equal(normalizeTenders({ payments: [{ mode: 'cash', amount: 300 }, { mode: 'UPI', amount: 230, reference: 'r1' }] }, 530).length, 2);
  assert.throws(() => normalizeTenders({ payments: [{ mode: 'cash', amount: 100 }] }, 530), /add up/);
  assert.equal(normalizeTenders({ payment_mode: 'Credit Card' }, 10)[0].mode, 'card');
  assert.throws(() => normalizeTenders({ payments: [{ mode: '', amount: 530 }] }, 530), /method/);
  assert.deepEqual(normalizeTenders({}, 530), []);
  console.log('tenders ok');
}
