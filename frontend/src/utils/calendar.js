// Month grid and part-of-day grouping for the booking calendar. Dates are "YYYY-MM-DD", times "HH:MM".
const pad = (n) => String(n).padStart(2, "0");

// the cells of one month ("YYYY-MM"), weeks starting on Monday; null = blank cell before the 1st
export function monthGrid(month) {
  const [y, m] = month.split("-").map(Number);
  const blanks = (new Date(Date.UTC(y, m - 1, 1)).getUTCDay() + 6) % 7;
  const length = new Date(Date.UTC(y, m, 0)).getUTCDate();
  return [...Array(blanks).fill(null), ...Array.from({ length }, (_, i) => `${month}-${pad(i + 1)}`)];
}

export const PARTS = [["Morning", "00:00"], ["Afternoon", "12:00"], ["Evening", "17:00"]];
export const byPartOfDay = (slots) => PARTS.map(([name, from], i) => [name, slots.filter((s) => s.time >= from && s.time < (PARTS[i + 1]?.[1] ?? "99"))]).filter(([, list]) => list.length);
