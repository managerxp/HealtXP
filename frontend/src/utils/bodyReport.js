// Puts each lab value on a part of the body and says in plain words what it measures. No diagnosis: the doctor gives that.
export const ORGANS = {
  blood: { title: "Blood", parts: ["vessels", "heart"], about: "Blood carries oxygen, food and defence cells to every part of the body." },
  heart: { title: "Heart and blood vessels", parts: ["heart", "vessels"], about: "The heart pumps blood through the vessels. Fats in the blood affect how clear those vessels stay." },
  pancreas: { title: "Blood sugar", parts: ["pancreas"], about: "The pancreas, behind the stomach, makes insulin, which moves sugar from the blood into the body's cells." },
  liver: { title: "Liver", parts: ["liver"], about: "The liver processes food and medicines, makes important proteins and clears waste." },
  kidneys: { title: "Kidneys", parts: ["kidneyL", "kidneyR"], about: "The two kidneys filter the blood and pass waste and extra water out as urine." },
  thyroid: { title: "Thyroid", parts: ["thyroid"], about: "The thyroid, in the neck, sets how fast the body uses energy." },
  bladder: { title: "Urine", parts: ["bladder", "kidneyL", "kidneyR"], about: "A urine test looks at what the kidneys pass out and at the urine passages." },
};

// [name pattern, organ, what it measures]. The first match wins.
const MEASURES = [
  [/ha?emoglobin\b|^hb$/i, "blood", "The protein in red blood cells that carries oxygen."],
  [/wbc|leu[ck]ocyte/i, "blood", "White blood cells, which fight infection."],
  [/rbc count/i, "blood", "The number of red blood cells."],
  [/platelet/i, "blood", "Small cells that help blood to clot."],
  [/ha?ematocrit|pcv/i, "blood", "The share of blood made up of red cells."],
  [/^(mcv|mch|mchc)$|rdw/i, "blood", "The size of red blood cells and how much haemoglobin they hold."],
  [/neutrophil|lymphocyte|monocyte|eosinophil|basophil/i, "blood", "One type of white blood cell."],
  [/\besr\b|\bcrp\b/i, "blood", "A general sign of inflammation somewhere in the body."],
  [/hba1c/i, "pancreas", "Average blood sugar over the last two to three months."],
  [/glucose|sugar/i, "pancreas", "The sugar in the blood when the sample was taken."],
  [/hdl/i, "heart", "Often called good cholesterol. It carries cholesterol away from the vessels."],
  [/ldl/i, "heart", "Often called bad cholesterol. It can build up inside blood vessels."],
  [/cholesterol|triglyceride/i, "heart", "A fat carried in the blood."],
  [/bilirubin/i, "liver", "A yellow pigment from old red cells, which the liver clears."],
  [/sgpt|sgot|\balt\b|\bast\b|phosphatase/i, "liver", "An enzyme that is read as a sign of how the liver is coping."],
  [/protein|albumin|globulin/i, "liver", "Proteins in the blood, many of them made by the liver."],
  [/urea|creatinine/i, "kidneys", "Waste that the kidneys filter out of the blood."],
  [/uric acid/i, "kidneys", "Waste from the breakdown of certain foods, passed out by the kidneys."],
  [/sodium|potassium|chloride/i, "kidneys", "A salt in the blood that the kidneys keep in balance."],
  [/\btsh\b/i, "thyroid", "The signal that tells the thyroid how hard to work."],
  [/\bt[34]\b/i, "thyroid", "A hormone made by the thyroid."],
];

export function describe(r) {
  if (/urine/i.test(r.test)) return { organ: "bladder", what: "A measurement on the urine sample." };
  const m = MEASURES.find(([pattern]) => pattern.test(r.name));
  return m ? { organ: m[1], what: m[2] } : { organ: null, what: "Ask your doctor what this measures." };
}

export const STATUS = { high: "Above the usual range", low: "Below the usual range", normal: "Within the usual range", no_range: "No usual range given" };
export const outside = (r) => r.status === "high" || r.status === "low";

// organs that have results, the ones needing attention first
export function bodyReport(results) {
  const groups = new Map();
  for (const r of results) {
    const { organ, what } = describe(r), key = organ || "other";
    if (!groups.has(key)) groups.set(key, { key, ...(ORGANS[key] || { title: "Other results", parts: [], about: "These are not linked to one part of the body." }), items: [] });
    groups.get(key).items.push({ ...r, what });
  }
  for (const g of groups.values()) { g.items.sort((a, b) => outside(b) - outside(a)); g.flagged = g.items.filter(outside).length; }
  return [...groups.values()].sort((a, b) => (a.key === "other") - (b.key === "other") || b.flagged - a.flagged);
}
