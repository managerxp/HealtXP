import { useCallback, useEffect, useState } from "react";
import { api } from "../utils/api";

// Hospital admin: switch automatic jobs on or off, choose preview or live, and see what they did.
const LABELS = {
  all: ["Autopilot for this hospital", "The master switch. Nothing runs by itself while this is off."],
  appointment_reminder: ["Appointment reminder", "A WhatsApp message to the patient about a day before their appointment."],
  appointment_reminder_1h: ["Appointment reminder, 1 hour before", "A second WhatsApp message to the patient about an hour before their appointment."],
  followup_reminder: ["Follow-up reminder", "A WhatsApp message the day before the follow-up date set when the patient was discharged."],
  prescription_ready: ["Prescription ready", "A WhatsApp note with the patient portal link shortly after the doctor saves a prescription."],
  bill_receipt: ["Bill receipt", "A WhatsApp receipt with the amount and bill number after a payment."],
  missed_appointment: ["Missed appointment note", "A WhatsApp note to a patient who did not come to a booked appointment, asking them to book a new time."],
  discharge_ready: ["Discharge summary ready", "A WhatsApp note with the patient portal link after a discharge summary is saved."],
  refill_reminder: ["Refill reminder", "A WhatsApp note a few days before a long course of medicine runs out."],
  medicine_reminder: ["Tablet reminders", "WhatsApp messages at 8 am, 1 pm and 8 pm listing the medicines to take at that time, with the next visit date. Taken from the doctor's prescription. Each message is a charged WhatsApp message, so a patient on three-times-a-day medicine costs three a day. A patient can reply STOP."],
  medicine_reply: ["Medicine question replies", "When a patient writes \"do you have paracetamol?\", the reply says if your pharmacy has it and the price. A photo of a strip, box or printed prescription is read on your server and answered the same way (handwriting needs the optional AI server). Stock and price only, no medical advice."],
};
const RESULT = {
  sent: "Sent",
  would_send: "Would have sent (preview only)",
  skipped: "Skipped: no WhatsApp consent or no number",
  failed: "Failed, will try again",
  confirmed: "Patient confirmed the appointment (reply)",
  reschedule: "Patient asked to reschedule: please contact them",
  opt_out: "Patient asked to stop tablet reminders",
};
const when = (d) => new Date(d).toLocaleString("en-IN", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
const th = { textAlign: "left", fontSize: 12, color: "var(--hx-ink-2)", fontWeight: 600, padding: "8px 10px", borderBottom: "1px solid #E4E4E8" };
const td = { fontSize: 13, padding: "9px 10px", borderBottom: "1px solid #F0F0F3" };
const card = { border: "1px solid #E4E4E8", borderRadius: 10, padding: "14px 16px", marginBottom: 12, background: "var(--hx-surface, #fff)" };

function Setting({ item, onSave }) {
  const [form, setForm] = useState(item);
  const [saved, setSaved] = useState(false);
  const set = (patch) => { setForm({ ...form, ...patch }); setSaved(false); };
  const isAll = item.job === "all";
  const [title, hint] = LABELS[item.job] ?? [item.job, ""];
  return (
    <div style={card}>
      <div style={{ display: "flex", justifyContent: "space-between", gap: 12, flexWrap: "wrap" }}>
        <div>
          <strong style={{ fontSize: 15 }}>{title}</strong>
          <div style={{ fontSize: 13, color: "var(--hx-ink-2)", marginTop: 2 }}>{hint}</div>
        </div>
        <label style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 14 }}>
          <input type="checkbox" checked={form.enabled} onChange={(e) => set({ enabled: e.target.checked })} style={{ width: 20, height: 20 }} />
          {form.enabled ? "On" : "Off"}
        </label>
      </div>
      <div style={{ display: "flex", gap: 16, flexWrap: "wrap", marginTop: 12, alignItems: "end" }}>
        <label style={{ fontSize: 13 }}>Mode<br />
          <select value={form.mode} onChange={(e) => set({ mode: e.target.value })} style={{ padding: 6 }}>
            <option value="preview">Preview: only note what would be sent</option>
            <option value="live">Live: send real messages</option>
          </select>
        </label>
        {!isAll && (
          <>
            <label style={{ fontSize: 13 }}>No messages from<br />
              <input type="time" value={form.quiet_from} onChange={(e) => set({ quiet_from: e.target.value })} style={{ padding: 6 }} />
            </label>
            <label style={{ fontSize: 13 }}>until<br />
              <input type="time" value={form.quiet_to} onChange={(e) => set({ quiet_to: e.target.value })} style={{ padding: 6 }} />
            </label>
          </>
        )}
        <button type="button" onClick={async () => { await onSave(form); setSaved(true); }} style={{ padding: "8px 16px", fontWeight: 600 }}>Save</button>
        {saved && <span role="status" style={{ fontSize: 13 }}>Saved</span>}
      </div>
      {form.enabled && form.mode === "live" && <p style={{ fontSize: 12, margin: "10px 0 0", color: "#8A4B00" }}>Live: patients who agreed to WhatsApp will get real messages.</p>}
    </div>
  );
}

export default function Autopilot() {
  const [settings, setSettings] = useState(null);
  const [log, setLog] = useState([]);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    try {
      const [s, l] = await Promise.all([api.get("/autopilot"), api.get("/autopilot/log")]);
      setSettings(s.data);
      setLog(l.data);
    } catch {
      setError("Only a hospital admin can open this page.");
    }
  }, []);
  useEffect(() => { load(); }, [load]);

  const save = async (form) => {
    try {
      await api.put(`/autopilot/${form.job}`, { enabled: form.enabled, mode: form.mode, quiet_from: form.quiet_from, quiet_to: form.quiet_to });
      setError("");
      load();
    } catch {
      setError("Could not save. Check the times and try again.");
    }
  };

  const [busy, setBusy] = useState(false);
  const allOn = settings?.every((s) => s.enabled && s.mode === "live");
  // every job first and the master switch last, so nothing starts if one of them cannot be saved
  const turnOn = async () => {
    if (!window.confirm("Turn everything on?\n\nPatients who agreed to WhatsApp will start getting real messages, including tablet reminders up to three times a day. Each reminder or notice uses a WhatsApp credit.")) return;
    setBusy(true);
    try {
      for (const s of [...settings.filter((x) => x.job !== "all"), ...settings.filter((x) => x.job === "all")]) {
        await api.put(`/autopilot/${s.job}`, { enabled: true, mode: "live", quiet_from: s.quiet_from, quiet_to: s.quiet_to });
      }
      setError("");
    } catch {
      setError("Not everything could be switched on. Check the list below.");
    }
    await load();
    setBusy(false);
  };

  return (
    <div style={{ padding: "8px 4px 40px", maxWidth: 900 }}>
      <h1 style={{ fontSize: 24, fontWeight: 800, margin: "0 0 4px" }}>Autopilot</h1>
      <p style={{ margin: "0 0 20px", fontSize: 14, color: "var(--hx-ink-2)" }}>
        Routine messages that go out by themselves. Start in Preview to see what would be sent, then switch to Live. Only patients who agreed to WhatsApp are messaged.
      </p>
      {settings && (allOn
        ? <p role="status" style={{ fontWeight: 700, color: "#0F766E" }}>Everything is on. Messages go out by themselves.</p>
        : <button type="button" disabled={busy} onClick={turnOn} style={{ margin: "0 0 16px", padding: "10px 20px", fontWeight: 700, background: "#0F766E", color: "#fff", borderRadius: 999 }}>{busy ? "Turning on…" : "Turn everything on"}</button>)}
      {error && <p role="alert" style={{ color: "#B00020" }}>{error}</p>}
      {settings?.map((item) => <Setting key={`${item.job}-${item.enabled}-${item.mode}-${item.quiet_from}-${item.quiet_to}`} item={item} onSave={save} />)}

      <h2 style={{ fontSize: 18, fontWeight: 700, margin: "28px 0 8px" }}>What Autopilot did</h2>
      {log.length === 0 ? <p style={{ fontSize: 14 }}>Nothing yet.</p> : (
        <div style={{ overflowX: "auto" }}>
          <table style={{ width: "100%", borderCollapse: "collapse", minWidth: 520 }}>
            <thead><tr><th style={th}>When</th><th style={th}>Job</th><th style={th}>Record</th><th style={th}>Result</th></tr></thead>
            <tbody>
              {log.map((l, i) => (
                <tr key={i}>
                  <td style={td}>{when(l.created_at)}</td>
                  <td style={td}>{LABELS[l.job]?.[0] ?? l.job}</td>
                  <td style={td}>{l.entity} #{l.entity_id}</td>
                  <td style={td}>{RESULT[l.action] ?? l.action}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
