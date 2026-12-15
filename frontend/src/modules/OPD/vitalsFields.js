// One list of vitals for the nurse form, the hospital's on/off setting and the doctor's summary.
// `id` matches the setting stored per hospital; `keys` are the fields saved on the visit.
export const VITALS = [
  { id: "bp", label: "Blood pressure", unit: "mmHg", keys: ["blood_pressure_systolic", "blood_pressure_diastolic"], min: 40, max: 260 },
  { id: "heart_rate", label: "Pulse", unit: "per min", keys: ["heart_rate"], min: 20, max: 250 },
  { id: "respiratory_rate", label: "Breathing rate", unit: "per min", keys: ["respiratory_rate"], min: 4, max: 60 },
  { id: "spo2", label: "SpO2", unit: "%", keys: ["spO2"], min: 50, max: 100, low: 95 },
  { id: "temperature", label: "Temperature", unit: "°F", keys: ["temperature"], min: 90, max: 110 },
  { id: "weight", label: "Weight", unit: "kg", keys: ["weight"], min: 0.5, max: 300 },
  { id: "height", label: "Height", unit: "cm", keys: ["height"], min: 30, max: 250 },
  { id: "blood_glucose", label: "Blood sugar", unit: "mg/dL", keys: ["blood_glucose"], min: 20, max: 600 },
  { id: "pain_score", label: "Pain score", unit: "of 10", keys: ["pain_score"], min: 0, max: 10 },
];
export const DEFAULT_VITALS = VITALS.slice(0, 7).map((v) => v.id);

const has = (x) => x !== null && x !== undefined && x !== "";
export const outOfRange = (vital, value) => has(value) && (Number(value) < vital.min || Number(value) > vital.max);

/** Only what the nurse actually recorded, ready to show: [{ id, label, value, unit, alert }]. */
export const recordedVitals = (row) => {
  if (!row) return [];
  return VITALS.flatMap((v) => {
    const vals = v.keys.map((k) => row[k]);
    if (!vals.some(has)) return [];
    const value = vals.map((x) => (has(x) ? Number(x) : "?")).join("/");
    return [{ id: v.id, label: v.label, value, unit: v.unit, alert: v.low != null && Number(vals[0]) < v.low }];
  });
};
