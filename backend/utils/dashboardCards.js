// Which dashboard cards a role sees. Rows in dashboard_access: "card:set" marks a role the admin has
// chosen cards for, and "card:<key>" is each card given. A role never chosen gets the cards without money.
export const DEFAULT_CARDS = ['waiting', 'seen', 'appointments_today', 'new_today', 'today_list', 'attention'];

export const cardsFor = (names) => new Set(names.includes('card:set')
  ? names.filter((n) => n.startsWith('card:') && n !== 'card:set').map((n) => n.slice(5))
  : DEFAULT_CARDS);

// keeps only the numbers behind the given cards, so a hidden card's figures never leave the server
export function trimSummary(data, cards) {
  if (!cards) return data; // admin: everything
  const has = (...k) => k.some((x) => cards.has(x));
  const only = (ok, value, empty = 0) => (ok ? value : empty);
  const { bi } = data;
  const money = has('income', 'income_per_visit');
  const t = bi.totals, p = bi.previous;
  return {
    ...data,
    cards: [...cards],
    waitingNurse: only(has('waiting', 'attention'), data.waitingNurse),
    waitingDoctor: only(has('waiting', 'attention'), data.waitingDoctor),
    seenToday: only(has('seen'), data.seenToday),
    visitsToday: only(has('seen'), data.visitsToday),
    appointmentsToday: only(has('appointments_today'), data.appointmentsToday),
    registeredToday: only(has('new_today'), data.registeredToday),
    collectedToday: only(has('collected_today'), data.collectedToday),
    paymentsToday: only(has('collected_today'), data.paymentsToday),
    unpaidInvoices: only(has('attention'), data.unpaidInvoices),
    unpaidAmount: only(money || has('collected_today'), data.unpaidAmount),
    todayList: only(has('today_list'), data.todayList, []),
    attention: only(has('attention'), data.attention, { lab_pending: 0, low_stock: 0, expiring: 0 }),
    weekTrend: only(has('visits', 'income_by_day'), data.weekTrend, []),
    bi: {
      ...bi,
      totals: { income: only(money, t.income), billed: only(money, t.billed), invoices: only(money, t.invoices), visits: only(has('visits', 'income_per_visit'), t.visits), patients_seen: only(has('visits'), t.patients_seen), new_patients: only(has('new_patients'), t.new_patients), appointments: only(has('appointments_period'), t.appointments) },
      previous: { income: only(money, p.income), visits: only(has('visits'), p.visits), new_patients: only(has('new_patients'), p.new_patients), appointments: only(has('appointments_period'), p.appointments) },
      returning: only(has('new_patients'), bi.returning, { returning: 0, total: 0 }),
      byDay: only(has('income_by_day'), bi.byDay, []),
      incomeByService: only(has('income_by_service'), bi.incomeByService, []),
      incomeByMode: only(has('paid_by'), bi.incomeByMode, []),
      byDoctor: only(has('by_doctor'), bi.byDoctor, []),
      topDiagnoses: only(has('diagnoses'), bi.topDiagnoses, []),
      byAge: only(has('by_age'), bi.byAge, []),
      byGender: only(has('by_gender'), bi.byGender, []),
      byHour: only(has('busy_hours'), bi.byHour, []),
      appointmentsByStatus: only(has('appt_status'), bi.appointmentsByStatus, []),
    },
  };
}
