// node tests/unit_dashboardCards.mjs
import assert from 'node:assert';
import { cardsFor, trimSummary } from '../utils/dashboardCards.js';

const n = { income: 9, billed: 9, invoices: 9, visits: 9, patients_seen: 9, new_patients: 9, appointments: 9 };
const data = { collectedToday: 500, unpaidAmount: 70, waitingNurse: 2, todayList: [1], attention: { lab_pending: 1 }, bi: { totals: n, previous: n, incomeByMode: [1], byDay: [1] } };
const plain = trimSummary(data, cardsFor([]));
assert.equal(plain.waitingNurse, 2);
assert.equal(plain.collectedToday + plain.unpaidAmount + plain.bi.totals.income + plain.bi.previous.income, 0, 'no money by default');
assert.deepEqual([plain.bi.incomeByMode, plain.bi.byDay], [[], []]);
assert.equal(trimSummary(data, cardsFor(['card:set', 'card:collected_today'])).collectedToday, 500);
assert.equal(trimSummary(data, cardsFor(['card:set'])).waitingNurse, 0, 'chosen and nothing given');
assert.equal(trimSummary(data, null), data);
console.log('dashboard cards ok');
