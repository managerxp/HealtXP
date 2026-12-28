// Specialty consultation rules. A specialization name (free text in the master list) maps to a screen key;
// anything unknown is "general", which shows the normal consultation screen with no extra tab.
import { validateEntry as validateGrowth } from "./paeds.js";
import { validateEntry as validateDiabetes } from "./diabetes.js";
import { validateEntry as validatePsych } from "./psychiatry.js";
import { validateEntry as validateEye, EXAM as EYE_EXAM } from "./eye.js";
import { validateEntry as validateOb } from "./ob.js";
import { validateTooth, validateItem, validateVisit, PROCEDURES as DENTAL_PROCEDURES } from "./dental.js";

// teeth first (paediatric dentist, orthodontist); \b so "Orthopaedic" is not read as a children's speciality
const KEYS = [[/\bdent|dont|oral surg/i, "dental"], [/\bpaed|\bpedi|child|neonat/i, "paediatrics"], [/diabet|endocrin/i, "diabetology"], [/psychiat|mental/i, "psychiatry"],
  [/ophthal|eye/i, "ophthalmology"], [/obstet|gyn|^ob/i, "obgyn"], [/cardio/i, "cardiology"], [/neuro/i, "neurology"],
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
  // acuity and slit lamp are optional, but each needs both eyes once started; a follow-up needs a date and a reason
  ophthalmology(d = {}) {
    const eyes = ["right", "left"], pick = (o, keys) => Object.fromEntries(keys.map((k) => [k, String((o || {})[k] ?? "").trim().slice(0, 30)]));
    const touched = (o) => eyes.some((e) => Object.values(o?.[e] || {}).some((x) => x !== "" && x != null));
    const out = { acuity: null, slitlamp: null, followup: null, notes: String(d.notes || "").trim().slice(0, 1000) };
    if (touched(d.acuity)) {
      out.acuity = Object.fromEntries(eyes.map((e) => [e, pick(d.acuity[e], ["unaided", "glasses", "pinhole", "near", "iop", "sph", "cyl", "axis"])]));
      const v = validateEye("acuity", { details: out.acuity }); if (v.error) return v;
    }
    if (touched(d.slitlamp)) {
      out.slitlamp = Object.fromEntries(eyes.map((e) => [e, pick(d.slitlamp[e], [...Object.keys(EYE_EXAM), "cdr"])]));
      const v = validateEye("slitlamp", { details: out.slitlamp }); if (v.error) return v;
    }
    const f = d.followup || {};
    if (f.due_date || f.reason) {
      out.followup = { eye: ["right", "left", "both"].includes(f.eye) ? f.eye : "both", due_date: String(f.due_date || ""), reason: String(f.reason || "").trim().slice(0, 200) };
      const v = validateEye("followup", { details: out.followup }); if (v.error) return v;
    }
    return { data: out };
  },
  // an antenatal visit is optional, but once started it needs blood pressure; the route checks that a pregnancy is active
  obgyn(d = {}) {
    const keys = ["bp_sys", "bp_dia", "weight", "fundal_height", "fhr", "hb", "presentation", "urine_protein", "movements"], v = d.visit || {};
    const out = { visit: null, notes: String(d.notes || "").trim().slice(0, 1000) };
    if (keys.some((k) => v[k] !== "" && v[k] != null && v[k] !== "not assessed") || v.oedema) {
      out.visit = { ...Object.fromEntries(keys.map((k) => [k, String(v[k] ?? "").trim().slice(0, 20)])), oedema: !!v.oedema };
      const r = validateOb("visit", { details: out.visit }); if (r.error) return r;
    }
    return { data: out };
  },
  // dental: tooth chart changes, treatment advised and today's visit note. The route checks them against the patient's chart before saving.
  dental(d = {}) {
    const txt = (v, n) => String(v ?? "").trim().slice(0, n);
    const out = { complaint: txt(d.complaint, 300), findings: txt(d.findings, 1000), procedure_notes: txt(d.procedure_notes, 1000), next_visit_on: txt(d.next_visit_on, 10), teeth: [], plan: [], done_item_ids: [] };
    const empty = (x) => x === "" || x == null; // a row added but left untouched (its dropdown still shows a default) is ignored
    for (const r of (d.teeth || []).filter((r) => !empty(r?.tooth))) { const v = validateTooth(r); if (v.error) return v; out.teeth.push(v.value); }
    for (const r of (d.plan || []).filter((r) => !(empty(r?.tooth) && empty(r?.cost) && !DENTAL_PROCEDURES[r?.procedure]?.wholeMouth))) { const v = validateItem(r); if (v.error) return v; out.plan.push(v.value); }
    out.done_item_ids = [...new Set((d.done_item_ids || []).map(Number).filter(Boolean))];
    if (out.complaint || out.findings || out.procedure_notes || out.done_item_ids.length || out.next_visit_on) {
      const v = validateVisit({ complaint: out.complaint, findings: out.findings, procedure_notes: out.procedure_notes, done_item_ids: out.done_item_ids, next_visit_on: out.next_visit_on || null }); if (v.error) return v;
    }
    return { data: out };
  },
};
// specialties whose records only some roles may open (the same rule as the specialty's own page)
const ROLE_RULE = { psychiatry: /^(admin|doctor|psychiatrist|consultant)/ };
export const canAccess = (key, user) => !ROLE_RULE[key] || String(user?.role).toLowerCase().split(",").some((r) => ROLE_RULE[key].test(r.trim()));
export const hasPanel = (key) => key in VALIDATORS;
export const validateSpecialty = (key, data) => (VALIDATORS[key] ? VALIDATORS[key](data) : { error: "No consultation panel for this specialization yet." });

// What a finished specialty record adds to the printed prescription: short lines, never anything that is not for the patient's copy
// (psychiatry prints the scale scores only: no risk checklist, mental status exam or private notes).
export const TITLES = { paediatrics: "Paediatric findings", diabetology: "Diabetes findings", psychiatry: "Mental health scores", ophthalmology: "Eye findings", obgyn: "Obstetric / gynaecology findings", dental: "Dental findings" };
const j = (...p) => p.filter((x) => x !== "" && x != null && x !== false).join(", ");
const line = (label, v) => (v ? `${label}: ${v}` : null);
const SUMMARY = {
  paediatrics: (d) => [line("Growth", j(d.growth?.weight != null && `weight ${d.growth.weight} kg`, d.growth?.height != null && `height ${d.growth.height} cm`, d.growth?.head != null && `head ${d.growth.head} cm`)),
    line("Development concerns", PAEDS_AREAS.filter((a) => d.development?.[a] === "concern").map((a) => a.replace("_", " ")).join(", ")), line("Feeding", d.feeding), line("Notes", d.notes)],
  diabetology: (d) => [d.glucose && `Blood sugar: ${d.glucose.value} mg/dL (${String(d.glucose.context).replace("_", " ")})`, d.hba1c != null && `HbA1c: ${d.hba1c}%`, line("Notes", d.notes)],
  psychiatry: (d) => [d.phq9 && `PHQ-9: ${d.phq9.score} (${d.phq9.severity})`, d.gad7 && `GAD-7: ${d.gad7.score} (${d.gad7.severity})`],
  ophthalmology: (d) => {
    const eye = (e) => { const x = d.acuity?.[e]; return x && j(x.glasses || x.pinhole || x.unaided, x.iop && `pressure ${x.iop}`); };
    const abnormal = (e) => Object.entries(d.slitlamp?.[e] || {}).filter(([k, v]) => EYE_EXAM[k] && v && v !== EYE_EXAM[k][0]).map(([k, v]) => `${k.replace("_", " ")} ${v}`).join(", ");
    return [d.acuity && `Vision: right ${eye("right")}; left ${eye("left")}`, line("Exam, right", abnormal("right")), line("Exam, left", abnormal("left")),
      d.followup && `Eye follow-up: ${d.followup.due_date}, ${d.followup.reason}`, line("Notes", d.notes)];
  },
  obgyn: (d) => { const v = d.visit; return [v && `Antenatal visit: ${j(`BP ${v.bp_sys}/${v.bp_dia}`, v.weight && `weight ${v.weight} kg`, v.fundal_height && `fundal height ${v.fundal_height} cm`, v.fhr && `baby's heart rate ${v.fhr}`, v.hb && `Hb ${v.hb}`,
    v.presentation && v.presentation !== "not assessed" && `position ${v.presentation}`, v.urine_protein && v.urine_protein !== "nil" && `urine protein ${v.urine_protein}`, v.movements === "reduced" && "movements reduced", v.oedema && "swelling")}`, line("Notes", d.notes)]; },
  dental: (d) => [line("Complaint", d.complaint), line("Findings", d.findings), d.teeth?.length && `Teeth: ${d.teeth.map((t) => `${t.tooth} ${t.condition.replace("_", " ")}`).join(", ")}`,
    d.plan?.length && `Treatment advised: ${d.plan.map((x) => `${x.procedure}${x.tooth ? ` (tooth ${x.tooth})` : ""}`).join(", ")}`, line("Procedure notes", d.procedure_notes), line("Next visit", d.next_visit_on)],
};
export const summaryLines = (key, data) => (SUMMARY[key]?.(data || {}) || []).filter(Boolean);
