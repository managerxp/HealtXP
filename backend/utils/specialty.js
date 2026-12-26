// Specialty consultation rules. A specialization name (free text in the master list) maps to a screen key;
// anything unknown is "general", which shows the normal consultation screen with no extra tab.
import { validateEntry as validateGrowth } from "./paeds.js";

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
};
export const hasPanel = (key) => key in VALIDATORS;
export const validateSpecialty = (key, data) => (VALIDATORS[key] ? VALIDATORS[key](data) : { error: "No consultation panel for this specialization yet." });
