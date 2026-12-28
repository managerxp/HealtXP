// Drug warnings for the prescription screen: medicines that should not be given together, the same medicine twice,
// and medicines the patient is allergic to.
//
// This is a STARTER list of well-known, high-risk pairs written into the code, not a licensed drug database.
// It works on generic names (the "generic name" box on the prescription), so a brand-only entry is not checked.
// It never blocks: it only warns. A pharmacist or doctor should review and extend RULES before relying on it.

const CLASSES = {
  nsaid: ["ibuprofen", "diclofenac", "naproxen", "ketorolac", "aceclofenac", "etoricoxib", "piroxicam", "indomethacin", "mefenamic", "nimesulide", "aspirin"],
  ssri: ["fluoxetine", "sertraline", "paroxetine", "citalopram", "escitalopram", "fluvoxamine"],
  maoi: ["phenelzine", "tranylcypromine", "selegiline", "moclobemide", "linezolid"],
  nitrate: ["isosorbide", "nitroglycerin", "glyceryl trinitrate", "nicorandil"],
  pde5: ["sildenafil", "tadalafil", "vardenafil"],
  ace: ["enalapril", "ramipril", "lisinopril", "perindopril", "captopril", "telmisartan", "losartan", "valsartan", "olmesartan", "candesartan"],
  acei: ["enalapril", "ramipril", "lisinopril", "perindopril", "captopril"],
  arb: ["telmisartan", "losartan", "valsartan", "olmesartan", "candesartan"],
  kretain: ["spironolactone", "eplerenone", "amiloride", "triamterene", "potassium chloride"],
  statin: ["simvastatin", "atorvastatin", "lovastatin"],
  macrolide: ["clarithromycin", "erythromycin"],
  azole: ["itraconazole", "ketoconazole", "fluconazole", "voriconazole"],
  ppi: ["omeprazole", "esomeprazole"],
  sulfonylurea: ["glibenclamide", "glimepiride", "gliclazide", "glipizide"],
  betablocker: ["propranolol", "metoprolol", "atenolol", "bisoprolol", "carvedilol", "nebivolol"],
  ccb_rate: ["verapamil", "diltiazem"],
  thiazide: ["hydrochlorothiazide", "chlorthalidone", "indapamide"],
  penicillin: ["amoxicillin", "ampicillin", "piperacillin", "cloxacillin", "flucloxacillin", "penicillin", "benzathine", "amoxycillin"],
  cephalosporin: ["cefixime", "cefuroxime", "ceftriaxone", "cefpodoxime", "cefadroxil", "cephalexin", "cefotaxime", "cefazolin"],
  sulfa: ["sulfamethoxazole", "cotrimoxazole", "co-trimoxazole", "sulfasalazine", "sulfadiazine"],
  fluoroquinolone: ["ciprofloxacin", "levofloxacin", "ofloxacin", "moxifloxacin", "norfloxacin"],
  opioid: ["morphine", "codeine", "tramadol", "fentanyl", "pethidine"],
};

// [a, b, severity, what can happen, what to do]. a and b are a medicine name or a class above.
const RULES = [
  ["warfarin", "nsaid", "major", "much higher risk of serious bleeding", "Avoid; use paracetamol for pain and monitor INR if unavoidable."],
  ["warfarin", "metronidazole", "major", "warfarin effect rises sharply (bleeding)", "Avoid or reduce warfarin and check INR in 3 to 5 days."],
  ["warfarin", "azole", "major", "warfarin effect rises (bleeding)", "Check INR closely and adjust the warfarin dose."],
  ["warfarin", "macrolide", "major", "warfarin effect rises (bleeding)", "Check INR closely or choose another antibiotic."],
  ["pde5", "nitrate", "major", "blood pressure can fall dangerously", "Never give together."],
  ["ssri", "maoi", "major", "serotonin syndrome (agitation, fever, fits)", "Never give together; leave a gap of at least 2 weeks."],
  ["tramadol", "ssri", "major", "serotonin syndrome and fits", "Avoid; choose another painkiller."],
  ["tramadol", "maoi", "major", "serotonin syndrome and fits", "Never give together."],
  ["acei", "kretain", "major", "blood potassium can rise to a dangerous level", "Avoid or check potassium within a week."],
  ["arb", "kretain", "major", "blood potassium can rise to a dangerous level", "Avoid or check potassium within a week."],
  ["acei", "arb", "moderate", "double blocking can harm the kidneys and raise potassium", "Usually avoid the combination."],
  ["methotrexate", "nsaid", "major", "methotrexate poisoning (bone marrow, kidneys)", "Avoid; if essential use the lowest dose and monitor blood counts."],
  ["methotrexate", "cotrimoxazole", "major", "severe bone marrow suppression", "Never give together."],
  ["methotrexate", "trimethoprim", "major", "severe bone marrow suppression", "Never give together."],
  ["statin", "macrolide", "major", "muscle breakdown (rhabdomyolysis)", "Pause the statin during the antibiotic course."],
  ["simvastatin", "azole", "major", "muscle breakdown (rhabdomyolysis)", "Avoid with itraconazole/ketoconazole; pause the statin."],
  ["clopidogrel", "ppi", "moderate", "clopidogrel may work less well (omeprazole, esomeprazole)", "Use pantoprazole instead."],
  ["clopidogrel", "nsaid", "moderate", "higher risk of bleeding", "Avoid unless clearly needed; protect the stomach."],
  ["digoxin", "amiodarone", "major", "digoxin level rises (toxicity, slow heart)", "Halve the digoxin dose and monitor."],
  ["digoxin", "ccb_rate", "major", "digoxin level rises and the heart can slow too much", "Monitor level and pulse closely."],
  ["digoxin", "macrolide", "moderate", "digoxin level can rise", "Monitor level and pulse."],
  ["ciprofloxacin", "theophylline", "major", "theophylline toxicity (fits, fast heartbeat)", "Avoid or reduce theophylline and check level."],
  ["lithium", "nsaid", "major", "lithium level rises (toxicity)", "Avoid; check lithium level if unavoidable."],
  ["lithium", "ace", "major", "lithium level rises (toxicity)", "Monitor lithium level closely."],
  ["lithium", "thiazide", "major", "lithium level rises (toxicity)", "Avoid or monitor lithium level closely."],
  ["betablocker", "ccb_rate", "major", "heart can slow dangerously or fail", "Avoid; if needed, monitor pulse and ECG."],
  ["allopurinol", "azathioprine", "major", "azathioprine toxicity (bone marrow)", "Reduce azathioprine to a quarter and monitor blood counts."],
  ["sulfonylurea", "azole", "moderate", "blood sugar can fall too low", "Watch for low sugar; adjust the diabetes dose."],
  ["sulfonylurea", "cotrimoxazole", "moderate", "blood sugar can fall too low", "Watch for low sugar."],
  ["aspirin", "nsaid", "moderate", "higher risk of stomach bleeding; the NSAID may block aspirin's heart protection", "Avoid taking two together."],
  ["nsaid", "ace", "moderate", "kidney injury risk and weaker blood pressure control", "Monitor kidney function, keep the patient hydrated."],
];

const norm = (s) => String(s || "").toLowerCase().replace(/[^a-z0-9+\- ]/g, " ").replace(/\s+/g, " ").trim();
const ALIASES = { "co-trimoxazole": "cotrimoxazole", "sulfamethoxazole": "cotrimoxazole", amoxycillin: "amoxicillin", "glyceryl trinitrate": "nitroglycerin", "isosorbide dinitrate": "isosorbide", "isosorbide mononitrate": "isosorbide" };
const ALL = [...new Set([...Object.values(CLASSES).flat(), ...RULES.flatMap((r) => [r[0], r[1]]).filter((x) => !CLASSES[x]), ...Object.keys(ALIASES)])];
const isClass = (x) => !!CLASSES[x];
const alias = (w) => ALIASES[w] || w;

// the known ingredients named in a free-text medicine name, e.g. "Amoxicillin + Clavulanic acid 625" → ["amoxicillin"]
export const ingredientsOf = (text) => {
  const t = norm(text);
  return [...new Set(ALL.filter((w) => new RegExp(`(^|[^a-z])${w.replace(/[-+]/g, "\\$&")}`).test(t)).map(alias))];
};
const is = (ing, x) => (isClass(x) ? CLASSES[x].map(alias).includes(ing) : alias(x) === ing);

const ALLERGY_WORDS = {
  penicillin: ["penicillin", "amoxicillin", "ampicillin", "penicillins"], sulfa: ["sulfa", "sulpha", "sulfonamide", "cotrimoxazole", "co-trimoxazole", "bactrim"],
  nsaid: ["nsaid", "nsaids", "ibuprofen", "diclofenac", "aspirin", "brufen", "disprin"], macrolide: ["macrolide", "azithromycin", "erythromycin", "clarithromycin"],
  fluoroquinolone: ["quinolone", "ciprofloxacin", "levofloxacin", "floxacin"], opioid: ["codeine", "morphine", "tramadol", "opioid"], cephalosporin: ["cephalosporin", "cefixime", "ceftriaxone"],
};
const ALLERGY_FOR = { penicillin: ["penicillin"], sulfa: ["sulfa"], nsaid: ["nsaid"], macrolide: ["macrolide"], fluoroquinolone: ["fluoroquinolone"], opioid: ["opioid"], cephalosporin: ["cephalosporin"] };

// medicines: [name, ...]; allergies: free text from the case sheet; current: free text of what the patient already takes
export function checkDrugs({ medicines = [], allergies = "", current = "" } = {}) {
  const items = medicines.map((m) => ({ name: String(m || "").trim(), ing: ingredientsOf(m) })).filter((x) => x.name);
  const out = [];
  const add = (w) => { if (!out.some((o) => o.key === w.key)) out.push(w); };
  const cur = ingredientsOf(current).map((ing) => ({ name: `${ing} (already taking)`, ing: [ing], already: true }));
  const all = [...items, ...cur];
  for (let i = 0; i < all.length; i++) for (let j = i + 1; j < all.length; j++) {
    if (all[i].already && all[j].already) continue;
    for (const [a, b, severity, risk, advice] of RULES) for (const [x, y] of [[all[i], all[j]], [all[j], all[i]]])
      if (x.ing.some((g) => is(g, a)) && y.ing.some((g) => is(g, b)))
        add({ key: `i:${a}:${b}:${x.name}:${y.name}`, type: "interaction", severity, drugs: [x.name, y.name], risk, advice });
  }
  items.forEach((x, i) => items.slice(i + 1).forEach((y) => {
    const key = (m) => (m.ing.length ? m.ing : [norm(m.name).split(" ")[0]]); // unknown medicines: compare the first word
    const same = key(x).find((g) => key(y).includes(g));
    if (same) add({ key: `d:${same}:${x.name}:${y.name}`, type: "duplicate", severity: "moderate", drugs: [x.name, y.name], risk: `${same} is listed twice`, advice: "Check that the same medicine is not given twice." });
  }));
  const a = norm(allergies);
  if (a) for (const x of items) for (const [cls, words] of Object.entries(ALLERGY_WORDS)) {
    if (!words.some((w) => a.includes(w))) continue;
    const hit = x.ing.some((g) => ALLERGY_FOR[cls].some((c) => is(g, c))) || x.ing.some((g) => a.includes(g));
    if (hit) add({ key: `a:${cls}:${x.name}`, type: "allergy", severity: "major", drugs: [x.name], risk: `the patient has a recorded ${cls} allergy ("${String(allergies).trim().slice(0, 60)}")`, advice: "Do not give unless the allergy has been checked and ruled out." });
    else if (cls === "penicillin" && x.ing.some((g) => is(g, "cephalosporin"))) add({ key: `a:x:${x.name}`, type: "allergy", severity: "moderate", drugs: [x.name], risk: "recorded penicillin allergy; cephalosporins sometimes cross-react (about 1 in 100)", advice: "Use with care or choose another antibiotic." });
  }
  const rank = { major: 0, moderate: 1 };
  return out.sort((p, q) => rank[p.severity] - rank[q.severity]).map(({ key, ...w }) => w);
}
