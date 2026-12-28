// One employee's pay for one month. Pure maths, so it can be checked without a database.
// Statutory rates come from the clinic's payroll_settings (defaults below), never from this code:
// the rules change, and the PF wage ceiling is reported as 15,000 by EPFO's rate sheet and 25,000 by some later sources.
export const DEFAULTS = {
  pf_enabled: false, pf_employee_pct: 12, pf_employer_pct: 12, pf_wage_ceiling: 15000,
  esi_enabled: false, esi_employee_pct: 0.75, esi_employer_pct: 3.25, esi_wage_ceiling: 21000,
  pt_slabs: [], // [{ from: monthly gross, amount }], set per state
};

const money = (n) => Math.round(n * 100) / 100;
const up = (n) => Math.ceil(n - 1e-9); // ESI is rounded up to the next rupee
const near = (n) => Math.round(n); // PF is rounded to the nearest rupee

export function professionalTax(slabs, gross) {
  let amount = 0;
  for (const s of [...(slabs ?? [])].sort((a, b) => a.from - b.from)) if (gross >= Number(s.from)) amount = Number(s.amount);
  return amount;
}

// structure: { basic, hra, allowances, deductions, pf_applicable, esi_applicable, fee_share_pct }
// paidDays counts days present, half days as half, approved leave and holidays; workingDays excludes Sundays.
export function calcPay({ structure: s, settings: cfg, paidDays, workingDays, feeBase = 0 }) {
  const set = { ...DEFAULTS, ...cfg };
  const ratio = workingDays > 0 ? Math.min(1, paidDays / workingDays) : 0;
  const basic = money(Number(s.basic) * ratio), hra = money(Number(s.hra ?? 0) * ratio), allowances = money(Number(s.allowances ?? 0) * ratio);
  const other = money(Number(s.deductions ?? 0) * ratio);
  const feeShare = money(Number(feeBase) * Number(s.fee_share_pct ?? 0) / 100);
  const fixedGross = money(basic + hra + allowances);
  const gross = money(fixedGross + feeShare);

  const pfOn = set.pf_enabled && s.pf_applicable !== false;
  const pfWage = pfOn ? Math.min(basic, Number(set.pf_wage_ceiling)) : 0;
  const pfEmployee = pfOn ? near(pfWage * Number(set.pf_employee_pct) / 100) : 0;
  const pfEmployer = pfOn ? near(pfWage * Number(set.pf_employer_pct) / 100) : 0;

  // ESI applies when the full-month pay is within the ceiling; it is then charged on what was earned
  const monthly = Number(s.basic) + Number(s.hra ?? 0) + Number(s.allowances ?? 0);
  const esiOn = set.esi_enabled && s.esi_applicable !== false && monthly <= Number(set.esi_wage_ceiling);
  const esiEmployee = esiOn ? up(gross * Number(set.esi_employee_pct) / 100) : 0;
  const esiEmployer = esiOn ? up(gross * Number(set.esi_employer_pct) / 100) : 0;

  const professional = professionalTax(set.pt_slabs, gross);
  const totalDeductions = money(other + pfEmployee + esiEmployee + professional);
  return {
    basic, hra, allowances, deductions: other, fee_share_base: money(feeBase), fee_share_amount: feeShare, gross_salary: gross,
    pf_wage: pfWage, pf_employee: pfEmployee, pf_employer: pfEmployer, esi_employee: esiEmployee, esi_employer: esiEmployer,
    professional_tax: professional, net_salary: money(Math.max(0, gross - totalDeductions)),
  };
}
