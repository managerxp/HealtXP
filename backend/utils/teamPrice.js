// Same rule as frontend/src/utils/teamPrice.js (teamPrice.test.mjs checks they agree).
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

// Up to 5 doctors and nobody stays overnight: the short menu ("clinic"). Everything else: the full menu ("hospital").
// Same rule as frontend/src/utils/specialities.js. The words are internal; no screen shows them.
export const SHORT_MENU_DOCTORS = 5;
export const viewFor = (doctors, overnight) => (!overnight && doctors <= SHORT_MENU_DOCTORS ? "clinic" : "hospital");
