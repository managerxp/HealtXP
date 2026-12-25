// Shared bits for the surgery and OT pages: styles, one fetch helper, a small message line.
import { useState } from "react";
export const API = import.meta.env.VITE_API_URL;
export const line = "var(--hx-line, #d4d4d8)";
export const btn = { padding: "8px 14px", borderRadius: 8, fontWeight: 600, fontSize: 14, border: `1px solid ${line}`, background: "var(--hx-surface, #fff)", color: "inherit", cursor: "pointer" };
export const primary = { ...btn, background: "#111", color: "#fff", border: "1px solid #111" };
export const field = { width: "100%", padding: 9, borderRadius: 8, border: `1px solid ${line}`, font: "inherit", background: "var(--hx-surface, #fff)", color: "inherit" };
export const h2 = { fontSize: 16, fontWeight: 700, margin: "22px 0 8px" };
export const th = { textAlign: "left", padding: "8px 10px", fontSize: 13, borderBottom: `1px solid ${line}`, whiteSpace: "nowrap" };
export const td = { padding: "8px 10px", fontSize: 14, borderBottom: `1px solid ${line}`, verticalAlign: "top" };
export const tableWrap = { overflowX: "auto" };
export const fmt = (d) => (d ? new Date(d).toLocaleString([], { dateStyle: "medium", timeStyle: "short" }) : "");
export const inr = (n) => (n == null ? "" : `₹${Number(n).toLocaleString("en-IN", { maximumFractionDigits: 2 })}`);
export const local = (d) => { const x = new Date(d.getTime() - d.getTimezoneOffset() * 60000); return x.toISOString().slice(0, 16); };
export const call = async (url, method = "GET", body) => {
  const r = await fetch(API + url, { method, headers: body ? { "Content-Type": "application/json" } : undefined, body: body && JSON.stringify(body) });
  const d = await r.json().catch(() => ({}));
  return { ok: r.ok, ...d };
};
export const Label = ({ children, ...p }) => <label style={{ display: "block", fontSize: 13, fontWeight: 600, margin: "10px 0 4px" }} {...p}>{children}</label>;
export const Msg = ({ m }) => (m ? <p role={m.bad ? "alert" : "status"} style={{ color: m.bad ? "#b91c1c" : "#15803d", fontWeight: 600, margin: "8px 0" }}>{m.text}</p> : null);
export const Empty = ({ children }) => <p style={{ color: "var(--hx-ink-2, #52525b)", padding: "18px 0" }}>{children}</p>;
export const Chip = ({ children, tone }) => {
  const c = { good: ["#dcfce7", "#166534"], warn: ["#fef3c7", "#92400e"], bad: ["#fee2e2", "#991b1b"], info: ["#e0f2fe", "#075985"] }[tone] || ["#f4f4f5", "#3f3f46"];
  return <span style={{ background: c[0], color: c[1], padding: "2px 9px", borderRadius: 999, fontSize: 12, fontWeight: 700, whiteSpace: "nowrap" }}>{children}</span>;
};
// runs an action, shows its message, then refreshes
export function useDo(reload) {
  const [m, setM] = useState(null);
  const run = async (fn, ok) => { setM(null); const r = await fn(); setM({ bad: !r.ok, text: r.ok ? ok || r.message || "Done" : r.message || "Something went wrong" }); if (r.ok) await reload?.(); return r; };
  return [m, run, setM];
}
