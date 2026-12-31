import { useEffect, useRef, useState } from "react";
import { api } from "../utils/api";
import { useAuth } from "../context/AuthContext";

const input = { border: "1px solid #D0D0D8", borderRadius: 8, padding: "10px 12px", background: "transparent", color: "inherit", width: "100%", fontWeight: 400 };
const label = { display: "grid", gap: 4, fontSize: 13, fontWeight: 600 };

// Settings, Address: printed on bills, prescriptions and reports.
export default function PracticeAddress() {
  const { user, refreshUser } = useAuth();
  const [form, setForm] = useState(null), [note, setNote] = useState(null), [busy, setBusy] = useState(false), [hits, setHits] = useState([]);
  const typed = useRef(false); // look up places only while the street is being typed
  useEffect(() => { api.get("/practice-address").then((r) => setForm(r.data.data)).catch(() => setNote({ bad: true, text: "Could not load the address. Refresh the page to try again." })); }, []);

  const street = form?.address_line1 || "";
  useEffect(() => {
    if (!typed.current || street.trim().length < 4) { setHits([]); return; }
    let live = true;
    const t = setTimeout(() => api.get("/address-search", { params: { q: street.trim(), country: user?.country_code || "" } })
      .then((r) => live && typed.current && setHits(Array.isArray(r.data) ? r.data : [])).catch(() => {}), 500);
    return () => { live = false; clearTimeout(t); };
  }, [street, user?.country_code]);

  if (!form) return <p role="status" style={{ padding: 24 }}>{note?.text || "Loading..."}</p>;
  const set = (k) => (e) => { typed.current = k === "address_line1"; setNote(null); setForm({ ...form, [k]: e.target.value }); };
  const pick = (a) => {
    typed.current = false; setHits([]);
    setForm((f) => ({ address_line1: a.line1 || f.address_line1, city: a.city || f.city, state: a.state || f.state, postal_code: a.postcode || f.postal_code }));
  };
  const save = async (e) => {
    e.preventDefault(); setBusy(true); setNote(null); typed.current = false; setHits([]);
    try {
      await api.put("/practice-address", form);
      setNote({ text: "Saved. New printouts will show this address." });
      refreshUser?.();
    } catch (err) {
      setNote({ bad: true, text: err.response?.status === 403 ? "Only the administrator can change this." : err.response?.data?.message || "Could not save. Try again." });
    }
    setBusy(false);
  };
  return (
    <div style={{ maxWidth: 560, padding: "8px 4px" }}>
      <h1 style={{ fontSize: 24, fontWeight: 700 }}>Address</h1>
      <p style={{ margin: "4px 0 16px", fontSize: 14, color: "var(--hx-ink-2)" }}>Printed on your bills, prescriptions and reports.</p>
      <form onSubmit={save} style={{ border: "1px solid #E4E4E8", borderRadius: 10, padding: 20, background: "var(--hx-surface, #fff)", display: "grid", gap: 14 }}>
        <div style={{ position: "relative" }} onBlur={(e) => { if (!e.currentTarget.contains(e.relatedTarget)) { typed.current = false; setHits([]); } }}>
          <label style={label}>Street address<input style={input} value={form.address_line1} onChange={set("address_line1")} placeholder="Building, road, area" maxLength={255} autoComplete="off" required /></label>
          {hits.length > 0 && (
            <ul aria-label="Matching places" style={{ position: "absolute", zIndex: 5, left: 0, right: 0, top: "100%", margin: "4px 0 0", padding: 4, listStyle: "none", background: "var(--hx-surface, #fff)", border: "1px solid #D0D0D8", borderRadius: 10, maxHeight: 240, overflow: "auto" }}>
              {hits.map((a, i) => <li key={i}><button type="button" onMouseDown={(e) => e.preventDefault()} onClick={() => pick(a)} style={{ width: "100%", textAlign: "left", padding: "9px 10px", fontSize: 14 }}>{a.label}</button></li>)}
            </ul>
          )}
        </div>
        <div style={{ display: "grid", gap: 14, gridTemplateColumns: "repeat(auto-fit, minmax(150px, 1fr))" }}>
          <label style={label}>City<input style={input} value={form.city} onChange={set("city")} maxLength={100} required /></label>
          <label style={label}>State<input style={input} value={form.state} onChange={set("state")} maxLength={100} required /></label>
          <label style={label}>PIN or postal code<input style={input} value={form.postal_code} onChange={set("postal_code")} maxLength={20} /></label>
        </div>
        <button type="submit" disabled={busy} style={{ justifySelf: "start", padding: "10px 22px", borderRadius: 999, background: "#111", color: "#fff", fontWeight: 600, opacity: busy ? 0.6 : 1 }}>{busy ? "Saving..." : "Save address"}</button>
        {note && <p role={note.bad ? "alert" : "status"} style={{ fontSize: 14, color: note.bad ? "#B3261E" : "#166534" }}>{note.text}</p>}
      </form>
    </div>
  );
}
