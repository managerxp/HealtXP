// Specialty consultation rules. A specialization name (free text in the master list) maps to a screen key;
// anything unknown is "general", which shows the normal consultation screen with no extra tab.
import { validateEntry as validateGrowth } from "./paeds.js";
import { validateEntry as validateDiabetes } from "./diabetes.js";
import { validateEntry as validatePsych } from "./psychiatry.js";

const KEYS = [[/paed|pedi|child|neonat/i, "paediatrics"], [/diabet|endocrin/i, "diabetology"], [/psychiat|mental/i, "psychiatry"],
  [/ophthal|eye/i, "ophthalmology"], [/obstet|gyn|^ob/i, "obgyn"], [/dent/i, "dental"], [/cardio/i, "cardiology"], [/neuro/i, "neurology"],
  [/onco/i, "oncology"], [/ortho/i, "orthopedics"]];
export const keyFor = (name) => (KEYS.find(([re]) => re.test(String(name || "")))?.[1]) || "general";

const STAGE = ["not assessed", "on track", "concern"];
export const PAEDS_AREAS = ["gross_motor", "fine_motor", "language", "social"];

// one validator per specialty with a panel; each returns { data } or { error }
const VALIDATORS = {
  paediatrics(d = {}) {
    const g = d.growth || {}, anyGrowth = ["weight", "height", "head"].some((k) => g[k] !== "" && g[k] != null);
    const out = { growth: null, development: {}, feeding: String(d.feeding || "").trim().slice(0, 300), notes: String(d.notes || "").trim().slice(0, 1000) };
    if (anyGrowth) { const v = validateGrowth("growth", { details: g }); if (v.error) return v; out.growth = v.details; }
    for (const a of PAEDS_AREAS) { const s = (d.development || {})[a] || "not assessed"; if (!STAGE.includes(s)) return { error: "Choose a development status from the list." }; out.development[a] = s; }
    return { data: out };
  },
  diabetology(d = {}) {
    const out = { glucose: null, hba1c: null, notes: String(d.notes || "").trim().slice(0, 1000) }, g = d.glucose || {};
    if (g.value !== "" && g.value != null) { const v = validateDiabetes("glucose", { value: g.value, context: g.context }); if (v.error) return v; out.glucose = { value: v.value, context: v.context }; }
    if (d.hba1c !== "" && d.hba1c != null) { const v = validateDiabetes("hba1c", { value: d.hba1c }); if (v.error) return v; out.hba1c = v.value; }
    return { data: out };
  },
  // each part is optional; one that is started must be complete. Raw answers are kept and the derived score and level are stored with them.
  psychiatry(d = {}) {
    const out = { phq9: null, gad7: null, mse: null, risk: null, notes: String(d.notes || "").trim().slice(0, 1000) };
    for (const k of ["phq9", "gad7"]) {
      const a = Array.isArray(d[k]) ? d[k] : d[k]?.answers; if (!Array.isArray(a) || a.every((x) => x === null || x === "" || x === undefined)) continue;
      const v = validatePsych(k, { answers: a.map((x) => (x === "" || x === null ? NaN : Number(x))) }); if (v.error) return v;
      out[k] = { answers: a.map(Number), score: v.score, severity: v.details.severity };
    }
    for (const k of ["mse", "risk"]) {
      const x = d[k]; if (!x || !Object.values(x).some((y) => y)) continue;
      const v = validatePsych(k, { details: x }); if (v.error) return v;
      out[k] = v.details;
    }
    return { data: out };
  },
};
// specialties whose records only some roles may open (the same rule as the specialty's own page)
const ROLE_RULE = { psychiatry: /^(admin|doctor|psychiatrist|consultant)/ };
export const canAccess = (key, user) => !ROLE_RULE[key] || String(user?.role).toLowerCase().split(",").some((r) => ROLE_RULE[key].test(r.trim()));
export const hasPanel = (key) => key in VALIDATORS;
export const validateSpecialty = (key, data) => (VALIDATORS[key] ? VALIDATORS[key](data) : { error: "No consultation panel for this specialization yet." });
