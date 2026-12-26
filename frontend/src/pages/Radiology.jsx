import { lazy, Suspense, useCallback, useEffect, useState } from "react";
import { useAuth } from "../context/AuthContext";

const DicomViewer = lazy(() => import("./DicomViewer.jsx"));

// Radiology desk: scans and X-rays doctors have ordered -> add pictures -> write the report -> sign it -> print.
const API = import.meta.env.VITE_API_URL;
const FILES = API.replace(/\/api\/?$/, "");
const STATUS = { ordered: "Waiting", in_progress: "In progress", completed: "Signed" };
const TABS = [["", "All"], ["ordered", "Waiting"], ["in_progress", "In progress"], ["completed", "Signed"]];
const MODALITY = { xray: "X-Ray", "x-ray": "X-Ray", ct_scan: "CT scan", mri: "MRI", ultrasound: "Ultrasound", ecg: "ECG" };
const kind = (t) => MODALITY[String(t).toLowerCase()] ?? t;
const FLAG = { normal: ["Normal", "#15803d"], abnormal: ["Abnormal", "#b45309"], critical: ["CRITICAL", "#b91c1c"] };
const Flag = ({ v }) => (v && FLAG[v] ? <span style={{ background: FLAG[v][1], color: "#fff", borderRadius: 6, padding: "2px 8px", fontSize: 12, fontWeight: 700 }}>{FLAG[v][0]}</span> : null);
const isPdf = (u) => /\.pdf$/i.test(u);
const isDicom = (u) => /\.dcm$/i.test(u);
const btn = { padding: "8px 14px", borderRadius: 8, fontWeight: 600, fontSize: 14, border: "1px solid var(--hx-line, #d4d4d8)", background: "var(--hx-surface, #fff)", color: "inherit", cursor: "pointer" };
const primary = { ...btn, background: "#111", color: "#fff", border: "1px solid #111" };
const field = { width: "100%", padding: 10, borderRadius: 8, border: "1px solid var(--hx-line, #d4d4d8)", font: "inherit", background: "var(--hx-surface, #fff)", color: "inherit" };

function Viewer({ url, onClose }) {
  const [zoom, setZoom] = useState(1), [turn, setTurn] = useState(0), [invert, setInvert] = useState(false), [bright, setBright] = useState(100);
  useEffect(() => { const k = (e) => e.key === "Escape" && onClose(); window.addEventListener("keydown", k); return () => window.removeEventListener("keydown", k); }, [onClose]);
  return (
    <div role="dialog" aria-label="Image viewer" style={{ position: "fixed", inset: 0, background: "#000", zIndex: 2000, display: "flex", flexDirection: "column" }}>
      <div style={{ display: "flex", gap: 10, alignItems: "center", padding: 10, background: "#18181b", color: "#fff", flexWrap: "wrap" }}>
        <label style={{ fontSize: 13 }}>Zoom <input type="range" min="0.5" max="4" step="0.1" value={zoom} onChange={(e) => setZoom(+e.target.value)} /></label>
        <label style={{ fontSize: 13 }}>Brightness <input type="range" min="40" max="200" value={bright} onChange={(e) => setBright(+e.target.value)} /></label>
        <button style={btn} onClick={() => setTurn((turn + 90) % 360)}>Rotate</button>
        <button style={btn} onClick={() => setInvert(!invert)}>{invert ? "Normal" : "Invert (negative)"}</button>
        <button style={btn} onClick={() => { setZoom(1); setTurn(0); setInvert(false); setBright(100); }}>Reset</button>
        <button style={{ ...primary, marginLeft: "auto", background: "#fff", color: "#111" }} onClick={onClose}>Close (Esc)</button>
      </div>
      <div style={{ flex: 1, overflow: "auto", display: "grid", placeItems: "center" }}>
        <img src={FILES + url} alt="Scan" style={{ maxWidth: "95%", maxHeight: "85vh", transform: `scale(${zoom}) rotate(${turn}deg)`, filter: `${invert ? "invert(1) " : ""}brightness(${bright}%)`, transition: "transform .15s" }} />
      </div>
    </div>
  );
}

function Study({ id, onBack, onChanged }) {
  const { user } = useAuth();
  const [o, setO] = useState(null), [findings, setFindings] = useState(""), [impression, setImpression] = useState("");
  const [msg, setMsg] = useState(""), [view, setView] = useState(null), [busy, setBusy] = useState(false);
  const [flag, setFlag] = useState(""), [crit, setCrit] = useState(""), [sug, setSug] = useState(null);
  const load = useCallback(async () => {
    const d = (await (await fetch(`${API}/radiology/${id}`)).json()).data;
    setO(d); setFindings(d.findings ?? ""); setImpression(d.impression ?? ""); setFlag(d.rad_flag ?? ""); setCrit(d.rad_flag_finding ?? "");
  }, [id]);
  useEffect(() => { load(); }, [load]);
  useEffect(() => {
    if (!impression.trim() || o?.status === "completed") return setSug(null);
    const t = setTimeout(async () => { try { setSug((await (await fetch(`${API}/radiology-flags/suggest`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ impression, findings }) })).json()).data); } catch { setSug(null); } }, 500);
    return () => clearTimeout(t);
  }, [impression, findings, o?.status]);
  if (!o) return <p style={{ padding: 24 }}>Loading...</p>;
  const signed = o.status === "completed";
  const send = async (url, opts, ok) => {
    setBusy(true); setMsg("");
    const r = await fetch(API + url, opts);
    const d = await r.json().catch(() => ({}));
    setBusy(false);
    if (!r.ok) return setMsg(d.message || "Something went wrong");
    setMsg(ok); await load(); onChanged();
  };
  const addFiles = (e) => {
    const form = new FormData();
    [...e.target.files].forEach((f) => form.append("images", f));
    e.target.value = "";
    if ([...form.keys()].length) send(`/radiology/${id}/images`, { method: "POST", body: form }, "Pictures added");
  };
  const save = (final) => send(`/radiology/${id}/report`, { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ findings, impression, final, flag: flag || undefined, critical_finding: flag === "critical" ? crit : undefined }) }, final ? "Report signed" : "Draft saved");
  const sign = () => window.confirm("Sign this report? It cannot be changed after signing.") && save(true);

  return (
    <div style={{ maxWidth: 980, margin: "0 auto", padding: "20px 16px" }}>
      {view && (isDicom(view)
        ? <Suspense fallback={null}><DicomViewer url={view} patientName={o.patient_name} onClose={() => setView(null)} /></Suspense>
        : <Viewer url={view} onClose={() => setView(null)} />)}
      <div className="no-print">
        <button style={btn} onClick={onBack}>Back to list</button>
        <h1 style={{ fontSize: 24, fontWeight: 800, margin: "14px 0 2px" }}>{kind(o.test_type)}: {o.test_name}</h1>
        <p style={{ margin: 0, color: "var(--hx-ink-2)" }}>{o.patient_name}, {o.age ?? "?"} y, {o.gender ?? ""} - UMR {o.umr_no || o.patient_id} - ordered by {o.ordered_by_name || "doctor"} - {STATUS[o.status]}{o.priority !== "routine" ? ` - ${o.priority.toUpperCase()}` : ""}</p>

        <h2 style={{ fontSize: 16, margin: "20px 0 8px" }}>Pictures</h2>
        <div style={{ display: "flex", gap: 10, flexWrap: "wrap", alignItems: "flex-start" }}>
          {o.images.map((im) => (
            <div key={im.file_url} style={{ width: 130 }}>
              {isDicom(im.file_url)
                ? <button style={{ ...btn, display: "grid", placeItems: "center", width: 130, height: 100, background: "#000", color: "#fff" }} onClick={() => setView(im.file_url)} aria-label="Open DICOM viewer">DICOM scan</button>
                : isPdf(im.file_url)
                ? <a href={FILES + im.file_url} target="_blank" rel="noreferrer" style={{ ...btn, display: "grid", placeItems: "center", height: 100, textDecoration: "none" }}>PDF file</a>
                : <button style={{ padding: 0, border: "1px solid var(--hx-line, #d4d4d8)", borderRadius: 8, overflow: "hidden", background: "#000", cursor: "zoom-in", width: 130, height: 100 }} onClick={() => setView(im.file_url)} aria-label="Open image viewer"><img src={FILES + im.file_url} alt="Scan" style={{ width: "100%", height: "100%", objectFit: "cover" }} /></button>}
              {!signed && im.image_id && <button style={{ ...btn, width: "100%", marginTop: 4, padding: 4, fontSize: 12 }} onClick={() => send(`/radiology/images/${im.image_id}`, { method: "DELETE" }, "Picture removed")}>Remove</button>}
            </div>
          ))}
          {!signed && <label style={{ ...btn, display: "grid", placeItems: "center", width: 130, height: 100, borderStyle: "dashed", textAlign: "center" }}>+ Add pictures<input type="file" accept="image/*,application/pdf,.dcm" multiple hidden onChange={addFiles} /></label>}
        </div>
        {!o.images.length && <p style={{ color: "var(--hx-ink-2)", fontSize: 14 }}>No pictures yet. Add the scan pictures (JPG, PNG, DICOM .dcm) or a PDF from the machine.</p>}

        <h2 style={{ fontSize: 16, margin: "20px 0 6px" }}>Findings</h2>
        <textarea rows={7} style={field} value={findings} disabled={signed} onChange={(e) => setFindings(e.target.value)} placeholder="What the pictures show" />
        <h2 style={{ fontSize: 16, margin: "14px 0 6px" }}>Impression</h2>
        <textarea rows={3} style={field} value={impression} disabled={signed} onChange={(e) => setImpression(e.target.value)} placeholder="The short conclusion the doctor will read first" />
        <h2 style={{ fontSize: 16, margin: "14px 0 6px" }}>Result flag {signed && <Flag v={o.rad_flag} />}</h2>
        {!signed && <>
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>{Object.entries(FLAG).map(([k, [l, c]]) => <button key={k} type="button" aria-pressed={flag === k} style={flag === k ? { ...btn, background: c, color: "#fff", border: `1px solid ${c}` } : btn} onClick={() => setFlag(k)}>{l}</button>)}</div>
          {sug && sug.flag !== "normal" && sug.flag !== flag && <p style={{ fontSize: 13, margin: "6px 0 0", color: "#b45309" }}>The report mentions {sug.matched.join(", ")}. Consider marking it <b>{FLAG[sug.flag][0].toLowerCase()}</b>. <button type="button" style={{ ...btn, padding: "2px 8px", fontSize: 12 }} onClick={() => { setFlag(sug.flag); if (sug.flag === "critical" && !crit) setCrit(sug.matched[0][0].toUpperCase() + sug.matched[0].slice(1)); }}>Use it</button></p>}
          {flag === "critical" && <><input style={{ ...field, marginTop: 8 }} value={crit} onChange={(e) => setCrit(e.target.value)} placeholder="Name the critical finding, for example pneumothorax" aria-label="Critical finding" /><p style={{ fontSize: 13, margin: "4px 0 0" }}>A critical report opens an alert until someone records which doctor was told. See Radiology alerts.</p></>}
        </>}
        {signed && o.rad_flag === "critical" && <p style={{ margin: 0 }}><b>Critical finding:</b> {o.rad_flag_finding}</p>}
        <div style={{ display: "flex", gap: 10, marginTop: 14, alignItems: "center", flexWrap: "wrap" }}>
          {!signed && <button style={btn} disabled={busy} onClick={() => save(false)}>Save draft</button>}
          {!signed && <button style={primary} disabled={busy || !impression.trim() || !flag || (flag === "critical" && crit.trim().length < 3)} onClick={sign}>Sign and finish</button>}
          {signed && <button style={primary} onClick={() => window.print()}>Print report</button>}
          {signed && !o.verified_at && /doctor|consultant|radiolog/i.test(user?.role || "") && <button style={btn} disabled={busy} onClick={() => { const note = window.prompt("You agree with this report. Add a note if you like:", ""); if (note !== null) send(`/radiology/${id}/verify`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ note }) }, "Report verified"); }}>Verify as second doctor</button>}
          {o.verified_at && <span style={{ fontSize: 14 }}>Verified by {o.verified_by_name || "a doctor"}{o.verify_note ? `: ${o.verify_note}` : ""}</span>}
          <span role="status" style={{ fontSize: 14 }}>{msg}</span>
        </div>
      </div>

      {/* what is printed */}
      <div id="receipt-print-area" style={{ display: "none" }} className="radiology-print">
        <h2 style={{ margin: 0 }}>{user?.hospital_name}</h2>
        <h3 style={{ margin: "4px 0 12px" }}>Radiology report: {kind(o.test_type)} - {o.test_name}</h3>
        <p>Patient: <b>{o.patient_name}</b>, {o.age ?? "?"} y, {o.gender ?? ""} - UMR {o.umr_no || o.patient_id}<br />Ordered by: {o.ordered_by_name} - Date: {new Date(o.created_at).toLocaleDateString()}</p>
        <h4>Findings</h4><p style={{ whiteSpace: "pre-wrap" }}>{o.findings}</p>
        <h4>Impression</h4><p style={{ whiteSpace: "pre-wrap" }}><b>{o.impression}</b></p>
        {o.rad_flag && o.rad_flag !== "normal" && <p><b>Flag: {FLAG[o.rad_flag][0]}</b>{o.rad_flag_finding ? ` - ${o.rad_flag_finding}` : ""}</p>}
        <p style={{ marginTop: 30 }}>Reported by: {o.reported_by_name}{o.reported_at ? `, ${new Date(o.reported_at).toLocaleString()}` : ""}</p>
        {o.verified_at && <p>Verified by: {o.verified_by_name}, {new Date(o.verified_at).toLocaleString()}</p>}
      </div>
      <style>{`@media print { .radiology-print { display: block !important; position: static !important; width: auto !important; color: #111; font-size: 14px; } }`}</style>
    </div>
  );
}

export default function Radiology() {
  const [status, setStatus] = useState(""), [rows, setRows] = useState(null), [open, setOpen] = useState(null), [q, setQ] = useState("");
  const load = useCallback(async () => {
    setRows((await (await fetch(`${API}/radiology/worklist${status ? `?status=${status}` : ""}`)).json()).data ?? []);
  }, [status]);
  useEffect(() => { load(); }, [load]);
  if (open) return <Study id={open} onBack={() => setOpen(null)} onChanged={load} />;
  const shown = (rows ?? []).filter((r) => `${r.patient_name} ${r.test_name} ${r.umr_no}`.toLowerCase().includes(q.toLowerCase()));
  return (
    <div style={{ maxWidth: 1100, margin: "0 auto", padding: "20px 16px" }}>
      <h1 style={{ fontSize: 24, fontWeight: 800, margin: "0 0 4px" }}>Radiology</h1>
      <p style={{ margin: "0 0 16px", color: "var(--hx-ink-2)" }}>X-rays, scans and ultrasounds the doctors have ordered. Open one to add pictures and write the report.</p>
      <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginBottom: 12 }}>
        {TABS.map(([v, label]) => <button key={v} style={status === v ? primary : btn} onClick={() => setStatus(v)}>{label}</button>)}
        <input style={{ ...field, width: 240, marginLeft: "auto" }} placeholder="Search patient or study" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search" />
      </div>
      {rows === null ? <p>Loading...</p> : !shown.length ? <p style={{ color: "var(--hx-ink-2)" }}>No studies here. When a doctor orders an X-ray or scan, it appears in this list.</p> : (
        <div style={{ overflowX: "auto" }}>
          <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 14 }}>
            <thead><tr style={{ textAlign: "left", borderBottom: "2px solid var(--hx-line, #d4d4d8)" }}>{["Patient", "Study", "Ordered", "Priority", "Pictures", "Status", ""].map((h) => <th key={h} style={{ padding: 8 }}>{h}</th>)}</tr></thead>
            <tbody>{shown.map((r) => (
              <tr key={r.order_id} style={{ borderBottom: "1px solid var(--hx-line, #e4e4e7)" }}>
                <td style={{ padding: 8 }}><b>{r.patient_name}</b><br /><span style={{ color: "var(--hx-ink-2)", fontSize: 12 }}>{r.age ?? "?"} y - {r.umr_no || r.patient_id}</span></td>
                <td style={{ padding: 8 }}>{kind(r.test_type)}: {r.test_name}</td>
                <td style={{ padding: 8 }}>{new Date(r.created_at).toLocaleDateString()}</td>
                <td style={{ padding: 8, fontWeight: r.priority === "routine" ? 400 : 700, color: r.priority === "stat" ? "#b91c1c" : "inherit" }}>{r.priority}</td>
                <td style={{ padding: 8 }}>{r.image_count}</td>
                <td style={{ padding: 8 }}>{STATUS[r.status] ?? r.status} <Flag v={r.rad_flag} /></td>
                <td style={{ padding: 8 }}><button style={r.status === "completed" ? btn : primary} onClick={() => setOpen(r.order_id)}>{r.status === "completed" ? "View" : "Report"}</button></td>
              </tr>))}</tbody>
          </table>
        </div>)}
    </div>
  );
}
