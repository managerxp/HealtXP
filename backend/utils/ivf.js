// IVF: cycle, stimulation monitoring, retrieval counts, embryo status flow, cryobank location, two-person check, outcome. Pure.
export const CYCLE_TYPES = ["IUI", "IVF", "ICSI", "FET", "Oocyte freezing"];
export const FATES = ["culture", "frozen", "thawed", "transferred", "discarded"];
const MOVES = { culture: ["frozen", "transferred", "discarded"], frozen: ["thawed", "discarded"], thawed: ["transferred", "discarded"], transferred: [], discarded: [] };
export const canMove = (from, to) => (MOVES[from] || []).includes(to);
export const MAX_TRANSFER = 3;
const n = (v) => (v === "" || v === null || v === undefined ? null : Number(v));

export function validateCycle(b) {
  if (!CYCLE_TYPES.includes(b?.cycle_type)) return { error: "Choose the cycle type." };
  const d = new Date(b?.started_on); if (isNaN(d)) return { error: "Give the start date." };
  return { value: { cycle_type: b.cycle_type, started_on: d.toISOString().slice(0, 10), partner_name: String(b.partner_name ?? "").trim().slice(0, 120) || null, protocol: String(b.protocol ?? "").trim().slice(0, 120) || null } };
}
// follicle sizes are lists of mm per ovary
export function validateMonitor(b) {
  const day = n(b?.day), e2 = n(b?.e2), endo = n(b?.endometrium);
  if (!(day >= 1 && day <= 40)) return { error: "Cycle day must be between 1 and 40." };
  const side = (v) => (Array.isArray(v) ? v : String(v ?? "").split(/[,\s]+/)).filter((x) => x !== "" && x !== null).map(Number);
  const right = side(b.right), left = side(b.left);
  if ([...right, ...left].some((x) => !(x >= 3 && x <= 40))) return { error: "Follicle sizes must be between 3 and 40 mm." };
  if (e2 !== null && !(e2 >= 0 && e2 <= 20000)) return { error: "Oestradiol must be between 0 and 20000 pg/mL." };
  if (endo !== null && !(endo >= 0 && endo <= 30)) return { error: "Endometrium must be between 0 and 30 mm." };
  if (!right.length && !left.length && e2 === null && endo === null) return { error: "Record at least a scan or an oestradiol value." };
  return { value: { day, right, left, e2, endometrium: endo, drugs: String(b.drugs ?? "").trim().slice(0, 300) || null } };
}
// prompts for the doctor, not decisions
export function monitorHints(m) {
  const all = [...m.right, ...m.left], hints = [];
  const lead = all.filter((x) => x >= 17).length, medium = all.filter((x) => x >= 11).length;
  if (lead >= 3) hints.push(`${lead} follicles of 17 mm or more: trigger may be due.`);
  if (medium > 15 || (m.e2 ?? 0) > 4000) hints.push("Many follicles or a high oestradiol: watch for ovarian hyperstimulation.");
  return { lead, medium, hints };
}
export function validateRetrieval(b) {
  const r = n(b?.retrieved), mii = n(b?.mii), f = n(b?.fertilised);
  if (![r, mii, f].every((x) => Number.isInteger(x) && x >= 0)) return { error: "Enter whole numbers for retrieved, mature (MII) and fertilised." };
  if (mii > r) return { error: "Mature eggs cannot be more than eggs retrieved." };
  if (f > r) return { error: "Fertilised cannot be more than eggs retrieved." };
  return { value: { retrieved: r, mii, fertilised: f, note: String(b.note ?? "").trim().slice(0, 300) || null } };
}
export function validateEmbryo(b) {
  const label = String(b?.label ?? "").trim().slice(0, 30), day = n(b?.day), grade = String(b?.grade ?? "").trim().toUpperCase();
  if (!label) return { error: "Give the embryo a label." };
  if (!(day >= 1 && day <= 7)) return { error: "Embryo day must be 1 to 7." };
  if (grade && !/^([1-6][ABC]{2}|\d{1,2}[ABCD])$/.test(grade)) return { error: "Grade looks like 4AA (blastocyst) or 8A (cleavage)." };
  return { value: { label, day, grade: grade || null } };
}
export function validateLocation(b) {
  const loc = Object.fromEntries(["tank", "canister", "straw", "position"].map((k) => [k, String(b?.[k] ?? "").trim().slice(0, 20)]));
  return Object.values(loc).some((v) => !v) ? { error: "Give the tank, canister, straw and position." } : { value: loc };
}
// the two-person check: someone other than the person doing it
export function checkWitness(actorId, witnessId) {
  if (!Number(witnessId)) return { error: "Choose the staff member who witnessed this." };
  if (Number(witnessId) === Number(actorId)) return { error: "The witness must be a different person." };
  return { value: Number(witnessId) };
}
export function validateTransfer(b) {
  const ids = [...new Set((Array.isArray(b?.embryo_ids) ? b.embryo_ids : []).map(Number).filter(Boolean))];
  if (!ids.length) return { error: "Choose the embryo to transfer." };
  if (ids.length > MAX_TRANSFER) return { error: `At most ${MAX_TRANSFER} embryos can go in one transfer.` };
  return { value: { ids, note: String(b.note ?? "").trim().slice(0, 300) || null } };
}
export function validateOutcome(b) {
  const hcg = n(b?.beta_hcg), d = new Date(b?.on);
  if (hcg === null || !(hcg >= 0 && hcg <= 100000)) return { error: "Enter the beta hCG value in mIU/mL." };
  if (isNaN(d)) return { error: "Give the date of the test." };
  const result = hcg >= 25 ? "positive" : hcg < 5 ? "negative" : "repeat";
  return { value: { beta_hcg: hcg, on: d.toISOString().slice(0, 10), result, clinical: b.clinical === true } };
}
