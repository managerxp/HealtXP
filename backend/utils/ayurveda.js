// Ayurveda pharmacy: scale a classical formulation, check herb stock, QC result. Pure.
export const KINDS = ["churna", "vati", "kashayam", "asava-arishta", "taila", "ghrita", "lehyam", "bhasma", "other"];
export const QC_CHECKS = ["Colour and appearance as expected", "Smell as expected", "Moisture or water content within limit", "No foreign matter or mould", "Label and batch number printed"];
export function validateFormulation(b) {
  const name = String(b?.name ?? "").trim().slice(0, 120);
  if (name.length < 2) return { error: "Write the formulation name." };
  const kind = KINDS.includes(b?.kind) ? b.kind : "other";
  const ing = (Array.isArray(b?.ingredients) ? b.ingredients : []).map((i) => ({ herb: String(i?.herb ?? "").trim().slice(0, 80), qty: Number(i?.qty) })).filter((i) => i.herb);
  if (!ing.length) return { error: "Add at least one ingredient." };
  if (ing.some((i) => !(i.qty > 0))) return { error: "Every ingredient needs a quantity above zero." };
  if (new Set(ing.map((i) => i.herb.toLowerCase())).size !== ing.length) return { error: "An ingredient is listed twice." };
  return { value: { name, kind, source: String(b.source ?? "").trim().slice(0, 120) || null, ingredients: ing, base_output: Number(b.base_output) > 0 ? Number(b.base_output) : null, output_unit: String(b.output_unit ?? "").trim().slice(0, 12) || null, instructions: String(b.instructions ?? "").trim().slice(0, 1000) || null } };
}
// ingredients for `times` the recipe, matched to stock (case-insensitive); herbs not in stock count as short
export function plan(formulation, times, herbs) {
  const stock = new Map(herbs.map((h) => [h.name.toLowerCase(), h]));
  const used = formulation.ingredients.map((i) => ({ herb: i.herb, need: +(i.qty * times).toFixed(3), have: Number(stock.get(i.herb.toLowerCase())?.qty ?? 0), id: stock.get(i.herb.toLowerCase())?.herb_id ?? null }));
  return { used, short: used.filter((u) => u.have < u.need) };
}
export function qcResult(qc) {
  const answers = QC_CHECKS.map((c) => qc?.[c]);
  if (answers.some((a) => a !== true && a !== false)) return { error: "Answer every quality check yes or no." };
  return { value: { passed: answers.every(Boolean), answers: Object.fromEntries(QC_CHECKS.map((c, i) => [c, answers[i]])) } };
}
