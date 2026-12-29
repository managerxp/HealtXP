// Every card on the dashboard that the admin can give to a role. Keys match backend/utils/dashboardCards.js.
export const CARD_GROUPS = [
  ["Today", [["waiting", "Waiting now"], ["seen", "Seen today"], ["appointments_today", "Appointments today"], ["new_today", "New patients today"], ["collected_today", "Money collected today", true], ["today_list", "Today's appointment list"], ["attention", "Needs attention"]]],
  ["Business report", [["income", "Income collected", true], ["visits", "Doctor visits"], ["new_patients", "New patients"], ["appointments_period", "Appointments booked"], ["income_per_visit", "Income per visit", true]]],
  ["Graphs", [["income_by_day", "Income and visits, day by day", true], ["income_by_service", "Income by service", true], ["paid_by", "How patients paid", true], ["by_doctor", "Visits by doctor"], ["diagnoses", "Common diagnoses"], ["by_age", "Patients by age"], ["by_gender", "Patients by gender"], ["busy_hours", "Busiest hours"], ["appt_status", "Appointments by status"]]],
];
// the cards a role has before the admin chooses (no money)
export const DEFAULT_CARDS = ["waiting", "seen", "appointments_today", "new_today", "today_list", "attention"];
