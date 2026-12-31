// A spreadsheet would run a cell that starts with = + - or @, so those are written as plain text.
const cell = (v) => `"${String(v ?? "").replace(/^[=+\-@\t\r]/, "'$&").replace(/"/g, '""')}"`;
export const csv = (rows) => rows.map((r) => r.map(cell).join(",")).join("\r\n");
