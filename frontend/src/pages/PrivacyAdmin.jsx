import { useCallback, useEffect, useState } from "react";
import { api } from "../utils/api";

// Hospital admin: answer patients' correction/erasure requests and see who opened which record (DPDP).
const when = (d) => new Date(d).toLocaleString("en-IN", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
const th = { textAlign: "left", fontSize: 12, color: "var(--hx-ink-2)", fontWeight: 600, padding: "8px 10px", borderBottom: "1px solid #E4E4E8" };
const td = { fontSize: 13, padding: "9px 10px", borderBottom: "1px solid #F0F0F3", verticalAlign: "top" };

export default function PrivacyAdmin() {
  const [requests, setRequests] = useState(null);
  const [log, setLog] = useState(null);
  const [patient, setPatient] = useState("");
  const [actor, setActor] = useState(""), [from, setFrom] = useState(""), [to, setTo] = useState("");
  const [error, setError] = useState("");

  const loadRequests = useCallback(() => api.get("/privacy/admin/requests").then((r) => setRequests(r.data.requests)).catch(() => setError("Only a hospital admin can open this page.")), []);
  const params = useCallback((extra = {}) => ({ ...(patient && { patient_id: patient }), ...(actor && { actor_id: actor }), ...(from && { from }), ...(to && { to }), ...extra }), [patient, actor, from, to]);
  const loadLog = useCallback(() => api.get("/privacy/admin/access-log", { params: params() }).then((r) => setLog(r.data.log)).catch(() => setLog([])), [params]);
  // download a file the server builds (needs the login header, so a plain link will not do)
  const save = async (url, name, p = {}) => {
    try { const r = await api.get(url, { params: p, responseType: "blob" }); const a = document.createElement("a"); a.href = URL.createObjectURL(r.data); a.download = name; a.click(); URL.revokeObjectURL(a.href); }
    catch { setError("Could not download that file."); }
  };
  useEffect(() => { loadRequests(); }, [loadRequests]);
  useEffect(() => { loadLog(); }, [loadLog]);

  const answer = async (id, status) => {
    const note = status === "open" ? "" : window.prompt(status === "rejected" ? "Why can this not be done?" : "Note for the patient (optional)") ?? null;
    if (note === null) return;
    await api.put(`/privacy/admin/requests/${id}`, { status, note });
    loadRequests();
  };

  return (
    <div style={{ padding: "8px 4px 40px", maxWidth: 1100 }}>
      <h1 style={{ fontSize: 24, fontWeight: 800, margin: "0 0 4px" }}>Patient data requests</h1>
      <p style={{ margin: "0 0 20px", fontSize: 14, color: "var(--hx-ink-2)" }}>Reply to each request within the time your policy sets. An erasure may be refused where the law requires the record to be kept; say why.</p>
      {error && <p role="alert">{error}</p>}
      {requests && (requests.length === 0 ? <p style={{ fontSize: 14 }}>No requests yet.</p> : (
        <div style={{ overflowX: "auto" }}>
          <table style={{ width: "100%", borderCollapse: "collapse", minWidth: 640 }}>
            <thead><tr><th style={th}>When</th><th style={th}>Patient</th><th style={th}>Request</th><th style={th}>Status</th><th style={th} /></tr></thead>
            <tbody>
              {requests.map((r) => (
                <tr key={r.request_id}>
                  <td style={td}>{when(r.created_at)}</td>
                  <td style={td}>{r.patient_name}<br /><span style={{ color: "var(--hx-ink-2)" }}>{r.umr_no}</span></td>
                  <td style={td}><strong>{r.request_type === "erasure" ? "Erase details" : "Correct details"}</strong><br />{r.details}{r.resolution_note && <><br /><em>Reply: {r.resolution_note}</em></>}</td>
                  <td style={td}>{r.status.replace("_", " ")}</td>
                  <td style={td}>
                    {(r.status === "open" || r.status === "in_progress") && (
                      <span style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                        {r.status === "open" && <button onClick={() => answer(r.request_id, "in_progress")}>Start</button>}
                        <button onClick={() => answer(r.request_id, "done")}>Mark done</button>
                        <button onClick={() => answer(r.request_id, "rejected")}>Refuse</button>
                      </span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ))}

      <h2 style={{ fontSize: 18, fontWeight: 700, margin: "32px 0 8px" }}>Who opened patient records</h2>
      <label style={{ fontSize: 13 }}>Patient id{" "}
        <input value={patient} onChange={(e) => setPatient(e.target.value.replace(/\D/g, ""))} placeholder="all patients" style={{ border: "1px solid var(--hx-line)", borderRadius: 8, padding: "6px 10px", marginLeft: 6 }} />
      </label>
      <label style={{ fontSize: 13, marginLeft: 14 }}>Staff id{" "}
        <input value={actor} onChange={(e) => setActor(e.target.value.replace(/\D/g, ""))} placeholder="everyone" style={{ border: "1px solid var(--hx-line)", borderRadius: 8, padding: "6px 10px", marginLeft: 6, width: 100 }} />
      </label>
      <label style={{ fontSize: 13, marginLeft: 14 }}>From <input type="date" value={from} onChange={(e) => setFrom(e.target.value)} style={{ border: "1px solid var(--hx-line)", borderRadius: 8, padding: "5px 8px", marginLeft: 4 }} /></label>
      <label style={{ fontSize: 13, marginLeft: 10 }}>To <input type="date" value={to} onChange={(e) => setTo(e.target.value)} style={{ border: "1px solid var(--hx-line)", borderRadius: 8, padding: "5px 8px", marginLeft: 4 }} /></label>
      <div style={{ marginTop: 10, display: "flex", gap: 10, flexWrap: "wrap" }}>
        <button type="button" onClick={() => save("/privacy/admin/access-log", "access-log.csv", params({ format: "csv" }))} style={{ border: "1px solid var(--hx-line)", borderRadius: 8, padding: "6px 12px", fontSize: 13 }}>Download this list (CSV)</button>
        {patient && <button type="button" onClick={() => save(`/privacy/admin/patients/${patient}/export`, `patient-${patient}-data.json`)} style={{ border: "1px solid var(--hx-line)", borderRadius: 8, padding: "6px 12px", fontSize: 13 }}>Download patient {patient}'s data</button>}
      </div>
      {log && (log.length === 0 ? <p style={{ fontSize: 14 }}>Nothing logged yet.</p> : (
        <div style={{ overflowX: "auto", marginTop: 10 }}>
          <table style={{ width: "100%", borderCollapse: "collapse", minWidth: 640 }}>
            <thead><tr><th style={th}>When</th><th style={th}>Who</th><th style={th}>Action</th><th style={th}>Record</th></tr></thead>
            <tbody>
              {log.map((l) => (
                <tr key={l.log_id}>
                  <td style={td}>{when(l.created_at)}</td>
                  <td style={td}>{l.actor_role === "patient" ? "The patient" : l.actor_role?.startsWith("fhir:") ? `Other system (key ${l.actor_role.slice(5)})` : (l.actor_name?.trim() || `Staff #${l.actor_id}`)}<br /><span style={{ color: "var(--hx-ink-2)" }}>{l.actor_role?.startsWith("fhir:") ? "FHIR API" : l.actor_role}</span></td>
                  <td style={td}>{l.action} {l.path}</td>
                  <td style={td}>{l.entity_id ? `Patient ${l.entity_id}` : l.entity}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ))}
    </div>
  );
}
