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
