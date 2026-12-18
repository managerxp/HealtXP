// Plain-words draft of one lab result for staff. The prompt carries no name, UMR or contact details.
import { askAI } from "./ai.js";

const SYSTEM = "You help hospital staff explain lab results in plain, kind words a patient can follow. "
  + "Say which values are inside or outside the reference range. Do not name a disease, do not suggest treatment or medicine, "
  + "and end by saying the doctor will explain what it means. Keep it under 120 words.";

export const labPrompt = ({ test_name, age, gender, result_data, ranges_data }) => {
  const cut = (v) => JSON.stringify(v ?? {}).slice(0, 4000);
  return `Test: ${test_name}\nPatient: ${[age != null && `${age} years`, gender].filter(Boolean).join(", ") || "not given"}\n`
    + `Results (parameter, value, unit): ${cut(result_data)}\nReference ranges: ${cut(ranges_data)}\n\nExplain these results to the patient.`;
};

export const explainLabResult = (row) => askAI({ system: SYSTEM, prompt: labPrompt(row), maxTokens: 300 });
