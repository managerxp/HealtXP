// One price for the whole team: the first doctor, then each further doctor costs less the bigger the team is.
// [up to this many doctors, rupees a month for each], including GST.
const STEPS = {
  monthly: [[5, 675], [20, 360], [40, 180], [Infinity, 200]],
  yearly: [[5, 500], [20, 300], [40, 175], [Infinity, 150]],
};
export const isTeamPlan = (plan) => String(plan?.plan_code || "").startsWith("TEAM_");
// what doctors 2 to n add to the plan's price (the first doctor), for one billing period
export function teamExtra(plan, doctors) {
  const yearly = Number(plan.duration_days) >= 365;
  let from = 1, sum = 0;
  for (const [upTo, each] of STEPS[yearly ? "yearly" : "monthly"]) {
    sum += Math.max(0, Math.min(doctors, upTo) - from) * each;
    from = upTo;
  }
  return yearly ? sum * 12 : sum;
}

// Outside India: US dollars a month, the same shape. No online payment there, so the server does not charge these.
const WORLD = {
  monthly: { first: 39, steps: [[5, 15], [20, 16], [40, 8], [Infinity, 9]] },
  yearly: { first: 31, steps: [[5, 12], [20, 12], [40, 7], [Infinity, 7]] },
};
export function worldMonthly(doctors, yearly) {
  const { first, steps } = WORLD[yearly ? "yearly" : "monthly"];
  let from = 1, sum = first;
  for (const [upTo, each] of steps) {
    sum += Math.max(0, Math.min(doctors, upTo) - from) * each;
    from = upTo;
  }
  return sum;
}

// Prices by country: the dollar price in local money. The dirham and riyal are fixed to the dollar; the pound is the
// rate of 1 January 2027. To change a country's price, change its rate, or the one-time and branch prices beside it.
// setup: one-time price up to 5 and up to 40 doctors. branch: clinic and hospital, a year.
const US_ZONES = /^(US|America\/(New_York|Detroit|Chicago|Denver|Boise|Phoenix|Los_Angeles|Anchorage|Juneau|Adak|Indiana|Kentucky|North_Dakota|Menominee))\b|^Pacific\/Honolulu$/;
export const COUNTRIES = [
  { id: "india", name: "India", zone: /^Asia\/(Kolkata|Calcutta)$/ },
  { id: "uae", name: "United Arab Emirates", sign: "AED\u00a0", money: "UAE dirhams", rate: 3.6725, setup: [1099, 5500], branch: [1099, 3299], zone: /^Asia\/Dubai$/ },
  { id: "uk", name: "United Kingdom", sign: "\u00a3", money: "pounds", rate: 0.79, setup: [239, 1190], branch: [239, 709], zone: /^Europe\/(London|Belfast)$/ },
  { id: "us", name: "United States", sign: "$", money: "US dollars", rate: 1, setup: [299, 1500], branch: [299, 899], zone: US_ZONES },
  { id: "saudi", name: "Saudi Arabia", sign: "SAR\u00a0", money: "Saudi riyals", rate: 3.75, setup: [1119, 5600], branch: [1119, 3369], zone: /^Asia\/Riyadh$/ },
  { id: "other", name: "Other countries", sign: "$", money: "US dollars", rate: 1, setup: [299, 1500], branch: [299, 899], zone: /./ },
];
// the visitor's likely country, from the computer's time zone; the list on the page changes it
export const countryFor = (zone) => COUNTRIES.find((c) => c.zone.test(zone || "-"));
export const countryMonthly = (country, doctors, yearly) => Math.round(worldMonthly(doctors, yearly) * country.rate);
export const localMoney = (country, n) => country.sign + Math.round(n).toLocaleString("en-US");
