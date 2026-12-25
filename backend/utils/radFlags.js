// Radiology flags: suggest normal/abnormal/critical from the report text, check the sign-off flag, check who was told. Pure.
export const FLAGS = ["normal", "abnormal", "critical"];
export const METHODS = ["phone", "in_person", "message", "other"];
export const INFORM_WITHIN_MINUTES = 60;
export const COMMON_CRITICAL = ["Pneumothorax", "Tension pneumothorax", "Free air under the diaphragm", "Intracranial haemorrhage", "Midline shift", "Aortic dissection or aneurysm leak", "Pulmonary embolism", "Large pleural effusion", "Displaced or open fracture", "Bowel obstruction or perforation", "Ectopic pregnancy", "Suspected malignant mass"];

const CRITICAL = /pneumothorax|pneumoperitoneum|free (intraperitoneal )?air|intracranial (haemorrhage|hemorrhage|bleed)|(sub|extra|intra)dural (haemorrhage|hemorrhage|collection)|midline shift|aortic (dissection|aneurysm)|pulmonary (embol)|large (pleural )?effusion|displaced fracture|open fracture|bowel (obstruction|perforation)|ectopic|malignan|suspicious mass/i;
const ABNORMAL = /fracture|opacity|opacities|consolidation|effusion|mass\b|lesion|nodule|cardiomegaly|calcif|collapse|atelectasis|cyst|stone|calculus|hernia|fibrosis|infarct|oedema|edema|stenosis|thickening|enlarged|dilat|tumou?r|abnormal/i;
const NEGATED = /\b(no|without|negative for|absence of|absent|not seen|ruled out|free of|nil)\b/i;

// a word counts only when its sentence part does not say "no ...", "without ..." and so on
function hits(text, re) {
  const found = [];
  for (const part of String(text ?? "").split(/[.;\n]|,|\bbut\b|\bhowever\b/i)) { const m = re.exec(part); if (m && !NEGATED.test(part.slice(0, m.index + m[0].length))) found.push(m[0].toLowerCase()); }
  return [...new Set(found)];
}
export function suggestFlag(impression, findings = "") {
  const text = `${impression ?? ""}.\n${findings ?? ""}`, crit = hits(text, CRITICAL);
  if (crit.length) return { flag: "critical", matched: crit };
  const abn = hits(text, ABNORMAL); if (abn.length) return { flag: "abnormal", matched: abn };
  return { flag: "normal", matched: [] };
}
// flag chosen at sign-off; with none chosen the server records the suggestion but never "critical" by itself
export function validateFlag(b, impression, findings) {
  const flag = b?.flag ?? null;
  if (flag !== null && !FLAGS.includes(flag)) return { error: "Choose normal, abnormal or critical." };
  if (flag === "critical") {
    const finding = String(b.critical_finding ?? "").trim().slice(0, 200);
    if (finding.length < 3) return { error: "Name the critical finding, for example pneumothorax." };
    return { value: { flag, finding } };
  }
  if (flag) return { value: { flag, finding: null } };
  const s = suggestFlag(impression, findings).flag; return { value: { flag: s === "critical" ? "abnormal" : s, finding: null, assumed: true } };
}
export function validateInform(b) {
  const to = String(b?.informed_to ?? "").trim().slice(0, 150);
  if (!to) return { error: "Write who was told (name and role)." };
  if (!METHODS.includes(b.method)) return { error: "Choose how they were told: phone, in person, message or other." };
  return { value: { informed_to: to, method: b.method, note: String(b.note ?? "").trim().slice(0, 500) || null } };
}
export const overdue = (a, now = new Date()) => !a.informed_at && now.getTime() - new Date(a.flagged_at).getTime() > INFORM_WITHIN_MINUTES * 60000;
