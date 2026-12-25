// Form builder: checks a form design and the answers filled into it. Pure, no database.
export const TYPES = ["heading", "text", "longtext", "number", "date", "yesno", "select", "multiselect"];
const MAX_FIELDS = 60;
const slug = (s) => String(s).toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/^_+|_+$/g, "").slice(0, 30) || "field";

export function validateDesign(b) {
  const name = String(b.name ?? "").trim().slice(0, 100), description = String(b.description ?? "").trim().slice(0, 300) || null;
  if (!name) return { error: "Give the form a name." };
  const raw = Array.isArray(b.fields) ? b.fields : [];
  if (raw.length > MAX_FIELDS) return { error: `A form can have at most ${MAX_FIELDS} fields.` };
  const used = new Set(), fields = [];
  for (const [i, f] of raw.entries()) {
    const n = i + 1, label = String(f.label ?? "").trim().slice(0, 100);
    if (!TYPES.includes(f.type)) return { error: `Field ${n}: choose a type.` };
    if (!label) return { error: `Field ${n}: write the label.` };
    let id = /^[a-z0-9_]{1,40}$/.test(f.id || "") ? f.id : slug(label);
    for (let k = 2; used.has(id); k++) id = `${slug(label)}_${k}`;
    used.add(id);
    const out = { id, label, type: f.type, required: f.type !== "heading" && !!f.required };
    if (["select", "multiselect"].includes(f.type)) {
      const options = [...new Set((Array.isArray(f.options) ? f.options : String(f.options ?? "").split(",")).map((o) => String(o).trim().slice(0, 60)).filter(Boolean))];
      if (options.length < 2 || options.length > 20) return { error: `Field ${n} (${label}): give 2 to 20 options.` };
      out.options = options;
    }
    if (f.type === "number") {
      out.unit = String(f.unit ?? "").trim().slice(0, 20) || null;
      for (const k of ["min", "max"]) { if (f[k] === "" || f[k] == null) { out[k] = null; continue; } const v = Number(f[k]); if (!Number.isFinite(v)) return { error: `Field ${n} (${label}): ${k} must be a number.` }; out[k] = v; }
      if (out.min !== null && out.max !== null && out.min > out.max) return { error: `Field ${n} (${label}): minimum is above the maximum.` };
    }
    fields.push(out);
  }
  return { value: { name, description, fields } };
}
export const canPublish = (fields) => fields.some((f) => f.type !== "heading");

// answers = { fieldId: value }. Returns the cleaned answers or the first problem found.
export function validateAnswers(fields, answers) {
  const a = answers && typeof answers === "object" ? answers : {}, known = new Set(fields.map((f) => f.id)), out = {};
  for (const k of Object.keys(a)) if (!known.has(k)) return { error: "The form has changed. Reload and fill it again." };
  for (const f of fields) {
    if (f.type === "heading") continue;
    let v = a[f.id]; const empty = v === undefined || v === null || v === "" || (Array.isArray(v) && !v.length);
    if (empty) { if (f.required) return { error: `“${f.label}” is required.` }; out[f.id] = null; continue; }
    if (f.type === "text" || f.type === "longtext") { v = String(v).trim().slice(0, f.type === "text" ? 500 : 5000); }
    else if (f.type === "number") { const x = Number(v); if (!Number.isFinite(x)) return { error: `“${f.label}” must be a number.` }; if ((f.min != null && x < f.min) || (f.max != null && x > f.max)) return { error: `“${f.label}” must be between ${f.min ?? "any"} and ${f.max ?? "any"}${f.unit ? ` ${f.unit}` : ""}.` }; v = x; }
    else if (f.type === "date") { if (!/^\d{4}-\d{2}-\d{2}$/.test(v) || isNaN(new Date(v))) return { error: `“${f.label}” must be a date.` }; }
    else if (f.type === "yesno") { if (!["yes", "no"].includes(v)) return { error: `“${f.label}”: choose yes or no.` }; }
    else if (f.type === "select") { if (!f.options.includes(v)) return { error: `“${f.label}”: choose one of the options.` }; }
    else if (f.type === "multiselect") { if (!Array.isArray(v) || v.some((x) => !f.options.includes(x))) return { error: `“${f.label}”: choose from the options.` }; v = [...new Set(v)]; }
    out[f.id] = v;
  }
  return { value: out };
}
