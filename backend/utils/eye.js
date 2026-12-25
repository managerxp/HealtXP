// Ophthalmology: vision, slit lamp and fundus findings, IOL power, surgery plans, follow-ups. Pure, no database.
export const VA = ["6/6", "6/9", "6/12", "6/18", "6/24", "6/36", "6/60", "3/60", "2/60", "1/60", "CF", "HM", "PL", "NPL"]; // best to worst
export const NEAR = ["N5", "N6", "N8", "N10", "N12", "N18", "N24", "N36", "N48"];
export const EXAM = {
  lids: ["normal", "blepharitis", "chalazion", "stye", "ptosis", "other"], conjunctiva: ["normal", "congested", "pterygium", "follicles", "papillae", "other"],
  cornea: ["clear", "ulcer", "scar", "oedema", "opacity", "other"], anterior_chamber: ["deep and quiet", "shallow", "cells and flare", "hypopyon", "other"],
  iris: ["normal", "synechiae", "atrophy", "neovascularisation", "other"], lens: ["clear", "nuclear sclerosis", "cortical cataract", "posterior subcapsular cataract", "mature cataract", "pseudophakia", "aphakia", "other"],
  disc: ["normal", "pale", "cupped", "oedema", "other"], macula: ["normal", "oedema", "drusen", "scar", "other"], retina: ["normal", "diabetic retinopathy", "haemorrhage", "detachment", "other"],
};
export const PROCEDURES = ["Phacoemulsification with IOL", "SICS with IOL", "Pterygium excision", "Trabeculectomy", "Vitrectomy", "Corneal graft", "Squint surgery", "Dacryocystorhinostomy", "Other"];
export const ANAESTHESIA = ["Topical", "Local (peribulbar)", "General"];
export const IMAGE_TYPES = ["fundus", "OCT", "slit lamp", "external", "other"];
export const KINDS = ["acuity", "slitlamp", "iol", "plan", "followup"];
const EYES = ["right", "left"];
const num = (v) => (v === "" || v === null || v === undefined ? NaN : Number(v));
const rank = (v) => VA.indexOf(v);

// SRK II: A-constant is adjusted for axial length, then P = A1 - 2.5 AL - 0.9 K. A starter formula: modern ones (SRK/T, Haigis, Barrett) do better in very short or long eyes.
export function srk2({ a, al, k1, k2, target = 0 }) {
  const A = num(a), L = num(al), K1 = num(k1), K2 = Number.isNaN(num(k2)) ? K1 : num(k2), T = Number.isNaN(num(target)) ? 0 : num(target);
  if (!(A >= 110 && A <= 125)) return { error: "A-constant must be between 110 and 125 (it is printed on the lens box)." };
  if (!(L >= 15 && L <= 40)) return { error: "Axial length must be between 15 and 40 mm." };
  if (!(K1 >= 30 && K1 <= 60 && K2 >= 30 && K2 <= 60)) return { error: "Keratometry (K) must be between 30 and 60 D." };
  if (!(T >= -6 && T <= 2)) return { error: "Target refraction must be between -6 and +2 D." };
  const adj = L < 20 ? 3 : L < 21 ? 2 : L < 22 ? 1 : L <= 24.5 ? 0 : -0.5, K = (K1 + K2) / 2, r1 = (x) => Math.round(x * 10) / 10;
  const emm = A + adj - 2.5 * L - 0.9 * K, power = emm - 1.5 * T; // about 1.5 D of lens power for each 1 D of refraction
  const start = Math.round(power * 2) / 2, options = [-1, -0.5, 0, 0.5, 1].map((s) => ({ power: start + s, refraction: r1((emm - (start + s)) / 1.5) }));
  return { formula: "SRK II", k: r1(K), emmetropia: r1(emm), power: r1(power), options };
}

export function validateEntry(kind, b) {
  const d = b.details || {}, notes = String(b.notes || "").trim().slice(0, 1000) || null;
  if (!KINDS.includes(kind)) return { error: "Unknown entry type." };
  if (kind === "acuity") {
    const out = {};
    for (const e of EYES) {
      const x = d[e] || {};
      for (const k of ["unaided", "glasses", "pinhole"]) if (x[k] && rank(x[k]) < 0) return { error: `Vision ${k}, ${e} eye: not a valid value.` };
      if (x.near && !NEAR.includes(x.near)) return { error: `Near vision, ${e} eye: not a valid value.` };
      if (!x.unaided && !x.glasses && !x.pinhole) return { error: `Enter at least one vision reading for the ${e} eye.` };
      const iop = num(x.iop); if (x.iop !== undefined && x.iop !== "" && !(iop >= 0 && iop <= 80)) return { error: `Eye pressure, ${e} eye: 0 to 80 mmHg.` };
      const ref = {}; for (const [k, lo, hi] of [["sph", -30, 30], ["cyl", -10, 10], ["axis", 0, 180]]) { if (x[k] !== undefined && x[k] !== "") { const v = num(x[k]); if (!(v >= lo && v <= hi)) return { error: `Refraction ${k}, ${e} eye: ${lo} to ${hi}.` }; ref[k] = v; } }
      out[e] = { unaided: x.unaided || null, glasses: x.glasses || null, pinhole: x.pinhole || null, near: x.near || null, iop: Number.isNaN(iop) ? null : iop, refraction: ref };
    }
    return { details: out, notes };
  }
  if (kind === "slitlamp") {
    const out = {}; const cdr = {};
    for (const e of EYES) { out[e] = {}; for (const [k, o] of Object.entries(EXAM)) { if (!o.includes((d[e] || {})[k])) return { error: `Exam, ${e} eye: choose ${k.replaceAll("_", " ")}.` }; out[e][k] = d[e][k]; }
      const c = num((d[e] || {}).cdr); if ((d[e] || {}).cdr !== undefined && d[e].cdr !== "") { if (!(c >= 0 && c <= 1)) return { error: `Cup to disc ratio, ${e} eye: 0 to 1.` }; cdr[e] = c; } }
    for (const e of EYES) out[e].cdr = cdr[e] ?? null;
    return { details: out, notes };
  }
  if (kind === "iol") {
    if (!EYES.includes(d.eye)) return { error: "Choose which eye." };
    const r = srk2({ a: d.a, al: d.al, k1: d.k1, k2: d.k2, target: d.target }); if (r.error) return r;
    return { details: { eye: d.eye, lens: String(d.lens || "").slice(0, 80), a: num(d.a), al: num(d.al), k1: num(d.k1), k2: Number.isNaN(num(d.k2)) ? num(d.k1) : num(d.k2), target: Number.isNaN(num(d.target)) ? 0 : num(d.target), result: r }, notes };
  }
  if (kind === "plan") {
    if (![...EYES, "both"].includes(d.eye)) return { error: "Choose which eye." };
    if (!PROCEDURES.includes(d.procedure)) return { error: "Choose the procedure." };
    if (!ANAESTHESIA.includes(d.anaesthesia)) return { error: "Choose the anaesthesia." };
    if (!/^\d{4}-\d{2}-\d{2}$/.test(d.planned_date || "") || isNaN(new Date(d.planned_date))) return { error: "Choose the planned date." };
    const st = d.status || "planned"; if (!["planned", "done", "cancelled"].includes(st)) return { error: "Status must be planned, done or cancelled." };
    return { details: { eye: d.eye, procedure: d.procedure, other: String(d.other || "").slice(0, 100), anaesthesia: d.anaesthesia, planned_date: d.planned_date, iol_power: d.iol_power === "" || d.iol_power === undefined ? null : num(d.iol_power), iol_model: String(d.iol_model || "").slice(0, 80), status: st }, notes };
  }
  if (!/^\d{4}-\d{2}-\d{2}$/.test(d.due_date || "") || isNaN(new Date(d.due_date))) return { error: "Choose the follow-up date." };
  if (!String(d.reason || "").trim()) return { error: "Say what the follow-up is for." };
  return { details: { eye: [...EYES, "both"].includes(d.eye) ? d.eye : "both", due_date: d.due_date, reason: String(d.reason).trim().slice(0, 200), status: d.status === "done" ? "done" : "open" }, notes };
}

const best = (x) => [x.glasses, x.pinhole].filter(Boolean).sort((a, b) => rank(a) - rank(b))[0] || null;
export function summarize(records, today = new Date()) {
  const asc = [...records].map((r) => ({ ...r, at: new Date(r.recorded_at) })).sort((a, b) => a.at - b.at);
  const of = (k) => asc.filter((r) => r.kind === k), ac = of("acuity").at(-1), sl = of("slitlamp").at(-1);
  const day = today.toISOString().slice(0, 10);
  const plans = of("plan").filter((r) => r.details.status === "planned").sort((a, b) => a.details.planned_date.localeCompare(b.details.planned_date));
  const fups = of("followup").filter((r) => r.details.status === "open").sort((a, b) => a.details.due_date.localeCompare(b.details.due_date)).map((r) => ({ record_id: r.record_id, ...r.details, overdue: r.details.due_date < day }));
  const eyeView = (e) => ac ? { unaided: ac.details[e].unaided, best: best(ac.details[e]), near: ac.details[e].near, iop: ac.details[e].iop, at: ac.at } : null;
  const flags = [];
  for (const e of ["right", "left"]) {
    if (ac && ac.details[e].iop > 21) flags.push(`Eye pressure above 21 mmHg in the ${e} eye (${ac.details[e].iop}).`);
    if (ac && rank(best(ac.details[e]) || ac.details[e].unaided) >= rank("6/60")) flags.push(`Vision in the ${e} eye is 6/60 or worse.`);
    if (sl && sl.details[e].cdr >= 0.7) flags.push(`Cup to disc ratio ${sl.details[e].cdr} in the ${e} eye: check for glaucoma.`);
  }
  return { right: eyeView("right"), left: eyeView("left"), exam: sl ? { right: sl.details.right, left: sl.details.left, at: sl.at } : null, nextSurgery: plans[0] ? { ...plans[0].details, record_id: plans[0].record_id } : null, followups: fups, flags };
}
