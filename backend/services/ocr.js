// Reads the printed text in a photo (medicine strip, box, typed prescription) on this server; the photo never leaves it.
// Handwriting is mostly not readable by OCR. First use downloads the English language data (~10 MB) unless OCR_LANG_PATH points to a local copy.
import { createWorker } from "tesseract.js";

let worker;
export const readText = async (dataUrl) => {
  worker ??= createWorker("eng", 1, { cachePath: "ocr-data", ...(process.env.OCR_LANG_PATH && { langPath: process.env.OCR_LANG_PATH }) });
  const w = await worker;
  const { data } = await w.recognize(Buffer.from(dataUrl.split(",")[1], "base64"));
  return data.text;
};
export const stopOcr = async () => { if (worker) await (await worker).terminate(); worker = undefined; };

// one-letter slips are normal in a scan: "cetirizlne" is still cetirizine
const near = (a, b) => {
  if (a === b) return true;
  if (a.length < 6 || Math.abs(a.length - b.length) > 1) return false;
  const [s, l] = a.length <= b.length ? [a, b] : [b, a];
  let i = 0; while (i < s.length && s[i] === l[i]) i++;
  return s.slice(i + (s.length === l.length ? 1 : 0)) === l.slice(i + 1);
};

// which of this clinic's medicines are named in the text: the first word of each item name, e.g. "Paracetamol 500" -> "paracetamol"
export const namesIn = (text, itemNames) => {
  const words = new Set(String(text).toLowerCase().split(/[^a-z]+/).filter((w) => w.length >= 4));
  const keys = new Set(itemNames.map((n) => String(n).toLowerCase().split(/[^a-z]+/).find((w) => w.length >= 4)).filter(Boolean));
  return [...keys].filter((k) => [...words].some((w) => near(w, k))).slice(0, 5);
};
