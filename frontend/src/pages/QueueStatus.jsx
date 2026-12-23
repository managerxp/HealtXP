import { useEffect, useState } from "react";
import { useParams, useSearchParams } from "react-router-dom";

// Public, no login. /queue/<visit id> (QR on the slip) shows that visit's token; /queue?h=<clinic> (QR at the counter) asks for the phone number.
const API = import.meta.env.VITE_API_URL;
const tokenOf = (v) => (v.doctor_queue_no ? { label: "Doctor token", no: v.doctor_queue_no } : { label: "Nurse token", no: v.nurse_queue_no });
const stageOf = (v) => (v.queue_stage === "nurse_queue" ? "Please wait for the nurse to call you for vitals." : "Please wait for the doctor to call you.");

export default function QueueStatus() {
  const { visitId } = useParams();
  const [params] = useSearchParams();
  const hospital = Number(params.get("h"));
  const [phone, setPhone] = useState("");
  const [visits, setVisits] = useState(null);
  const [error, setError] = useState("");

  const load = async (path, body) => {
    setError("");
    try {
      const r = await fetch(`${API}${path}`, body ? { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) } : undefined);
      const d = await r.json();
      if (!r.ok) throw new Error(d.message || "Please try again.");
      setVisits(d.visits);
    } catch (e) { setError(e.message); }
  };
  useEffect(() => { if (visitId) load(`/public-queue/${encodeURIComponent(visitId)}`); }, [visitId]);

  return (
    <main style={{ maxWidth: 440, margin: "0 auto", padding: "28px 18px", fontFamily: "system-ui, sans-serif" }}>
      <h1 style={{ fontSize: 24, margin: "0 0 6px" }}>Your token</h1>
      {!visitId && (
        <form onSubmit={(e) => { e.preventDefault(); load("/public-queue/lookup", { hospital_id: hospital, phone }); }} style={{ display: "grid", gap: 10, margin: "14px 0" }}>
          <label htmlFor="phone">Phone number you gave at the counter</label>
          <input id="phone" inputMode="tel" autoComplete="tel" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="10 digit mobile number" style={{ padding: 12, fontSize: 18, borderRadius: 8, border: "1px solid #bbb" }} />
          <button type="submit" disabled={!hospital || phone.replace(/\D/g, "").length < 10} style={{ padding: 12, fontSize: 16, fontWeight: 700, borderRadius: 8, border: 0, background: "#111", color: "#fff" }}>Show my token</button>
          {!hospital && <div role="alert">This code is not set up correctly. Please ask the front desk.</div>}
        </form>
      )}
      {error && <div role="alert" style={{ color: "#B42318", margin: "10px 0" }}>{error}</div>}
      {visits?.length === 0 && <p>No visit found for today. If you have just checked in, wait a minute and try again, or ask the front desk.</p>}
      {visits?.map((v, i) => {
        const t = tokenOf(v);
        return (
          <section key={i} style={{ border: "1px solid #ddd", borderRadius: 12, padding: 16, margin: "12px 0" }}>
            <div style={{ color: "#555" }}>{v.hospital_name}</div>
            <div style={{ fontSize: 14, marginTop: 8 }}>{t.label}</div>
            <div style={{ fontSize: 56, fontWeight: 800, lineHeight: 1.1 }}>{String(t.no).padStart(2, "0")}</div>
            {v.doctor && <div style={{ marginTop: 6 }}>{v.doctor}{v.department ? `, ${v.department}` : ""}</div>}
            <p style={{ margin: "10px 0 0" }}>{stageOf(v)}</p>
          </section>
        );
      })}
      {visits && <button onClick={() => (visitId ? load(`/public-queue/${encodeURIComponent(visitId)}`) : load("/public-queue/lookup", { hospital_id: hospital, phone }))} style={{ padding: "10px 16px", borderRadius: 8, border: "1px solid #bbb", background: "#fff" }}>Refresh</button>}
    </main>
  );
}
