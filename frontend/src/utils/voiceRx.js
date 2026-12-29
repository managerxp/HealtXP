// Turns what a doctor says into medicine rows. It only fills what it clearly hears and leaves the rest blank:
// the doctor checks every row, and saving already refuses a medicine without "how often" and "how many days".
// ponytail: English phrases only. Hindi or other languages need their own patterns, or a language model.
const WORDS = { one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, fourteen: 14, fifteen: 15, thirty: 30 };
const TYPES = { tablet: "Tablet", tab: "Tablet", capsule: "Capsule", cap: "Capsule", syrup: "Syrup", injection: "Injection", drops: "Drops", inhaler: "Inhaler", ointment: "Ointment" };
const FREQUENCY = [
  [/\b([01])[- ]([01])[- ]([01])(?:[- ]([01]))?\b/, (m) => m.slice(1).filter((x) => x !== undefined).join("-")],
  [/\b(?:if needed|when needed|as needed|sos)\b/, "SOS"],
  [/\b(?:single dose|one time only|stat)\b/, "Once"],
  [/\b(?:four times|4 times)(?: (?:a|per) day| daily)\b/, "1-1-1-1"],
  [/\b(?:three times|3 times|thrice)(?: (?:a|per) day| daily)\b/, "1-1-1"],
  [/\b(?:twice|two times|2 times)(?: (?:a|per) day| daily)\b/, "1-0-1"],
  [/\b(?:in the )?morning (?:and|&) (?:at )?(?:night|evening)\b/, "1-0-1"],
  [/\b(?:(?:once )?(?:in the |every )morning|once daily morning)\b/, "1-0-0"],
  [/\b(?:(?:in the |every )afternoon)\b/, "0-1-0"],
  [/\b(?:at night|every night|at bedtime|night only)\b/, "0-0-1"],
];
const FOOD = [[/\bafter (?:food|meals?)\b/, "After food"], [/\bbefore (?:food|meals?)\b/, "Before food"], [/\bwith (?:food|meals?)\b/, "With food"], [/\b(?:on )?(?:an )?empty stomach\b/, "Empty stomach"]];
const DURATION = /\b(?:for )?(\d+) (day|week|month)s?\b/;
const DOSE = /\b(\d+(?:\.\d+)?) ?(mg|milligrams?|mcg|micrograms?|ml|g|gm|grams?|units?|iu)\b/;
const UNIT = { milligram: "mg", milligrams: "mg", microgram: "mcg", micrograms: "mcg", gram: "g", grams: "g", gm: "g", unit: "units", iu: "IU" };

const row = (said) => {
  const med = { drug_name: "", type: "Tablet", dosage: "", quantity: "", frequency: "", duration: "", food_timing: "" };
  let text = said.toLowerCase().replace(/\b(one|two|three|four|five|six|seven|eight|nine|ten|fourteen|fifteen|thirty)\b(?= (?:day|week|month)s?\b)/g, (w) => WORDS[w]);
  const take = (re) => { const m = text.match(re); if (m) text = text.replace(m[0], " | "); return m; };
  for (const [re, value] of FREQUENCY) { const m = take(re); if (m) { med.frequency = typeof value === "function" ? value(m) : value; break; } }
  for (const [re, value] of FOOD) if (take(re)) { med.food_timing = value; break; }
  const days = take(DURATION);
  if (days) med.duration = String(Number(days[1]) * { day: 1, week: 7, month: 30 }[days[2]]);
  const type = take(/\b(tablet|tab|capsule|cap|syrup|injection|drops|inhaler|ointment)s?\b/);
  if (type) med.type = TYPES[type[1]];
  const dose = take(DOSE);
  if (dose) med.dosage = `${dose[1]} ${UNIT[dose[2]] || dose[2]}`;
  // the name is what comes before the first thing recognised
  let name = text.replace(/^[\s|]*(?:(?:please )?(?:give|add|take|prescribe) )?[\s|]*/, "").split(/\||\b(?:once|twice|daily|every|weekly|for)\b/)[0];
  const bare = name.match(/\b\d+(?:\.\d+)?\b/);
  if (bare && !dose) med.dosage = bare[0]; // "paracetamol 650": no unit was said, so none is added
  if (bare) name = name.slice(0, bare.index);
  med.drug_name = name.replace(/[,;:]/g, " ").replace(/\s+/g, " ").trim().replace(/\b\w/g, (c) => c.toUpperCase());
  return med;
};

// words that mean "do not give this": such a line is never turned into a medicine
const NOT_THIS = /\b(?:not|don't|no|stop|avoid|allergic|discontinue)\b/i;

// "Paracetamol 650 twice a day for five days next Cetirizine 10 mg at night" -> two rows.
// A line with no medicine name ("for five days", after a pause) completes the row before it.
export const parseMedicines = (said) => String(said || "")
  .split(/\b(?:next medicine|next|then|also add|new medicine)\b|\.(?!\d)|\n/i)
  .reduce((rows, line) => {
    if (NOT_THIS.test(line)) return rows;
    const med = row(line), last = rows[rows.length - 1];
    if (med.drug_name) rows.push(med);
    else if (last) for (const key of ["dosage", "frequency", "duration", "food_timing"]) last[key] ||= med[key];
    return rows;
  }, []);
