// Income tax deducted from salary (TDS, section 192), new tax regime only. Pure maths so it can be checked without a database.
// CHECK EACH APRIL against the Finance Act: slabs, standard deduction and rebate change from year to year.
export const FY_RULES = {
  standardDeduction: 75000,
  rebateLimit: 1200000, // no tax when taxable income is up to this (section 87A rebate, up to 60,000)
  cess: 0.04,
  slabs: [[400000, 0], [800000, 0.05], [1200000, 0.10], [1600000, 0.15], [2000000, 0.20], [2400000, 0.25], [Infinity, 0.30]],
};

const rupee = (n) => Math.round(n);
export const fyStartYear = (month, year) => (month >= 4 ? year : year - 1);
export const monthsLeft = (month) => (month >= 4 ? 16 - month : 4 - month); // counting the month itself, up to March

// Tax for one year on this taxable income, step by step
export function annualTax(taxable, r = FY_RULES) {
  let slab = 0, from = 0;
  for (const [to, rate] of r.slabs) { if (taxable > from) slab += (Math.min(taxable, to) - from) * rate; from = to; }
  // up to the limit the rebate wipes the tax; just above it, tax cannot exceed the income over the limit
  const afterRebate = taxable <= r.rebateLimit ? 0 : Math.min(slab, taxable - r.rebateLimit);
  const rebate = slab - afterRebate, cess = afterRebate * r.cess;
  return { slab: rupee(slab), rebate: rupee(rebate), cess: rupee(cess), total: rupee(afterRebate + cess) };
}
export const taxableFromGross = (gross, r = FY_RULES) => Math.max(0, gross - r.standardDeduction);

// This month's TDS: the year's tax on projected pay, less what was already deducted, spread over the months left.
export function monthTds({ priorGross, priorTds, gross, month }) {
  const left = monthsLeft(month);
  const projected = priorGross + gross * left;
  const remaining = Math.max(0, annualTax(taxableFromGross(projected)).total - priorTds);
  return left === 1 ? rupee(remaining) : rupee(remaining / left);
}
