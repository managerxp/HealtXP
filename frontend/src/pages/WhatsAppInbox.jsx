import { useCallback, useEffect, useRef, useState } from "react";
import { api } from "../utils/api";
import { useAuth } from "../context/AuthContext";

// Reception: read what patients wrote on WhatsApp and answer. Plain replies work for 24 hours after the patient's last message.
const when = (d) => new Date(d).toLocaleString("en-IN", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
const line = "1px solid #E4E4E8";
const TICK = { sent: "Sent", delivered: "Delivered", read: "Read", failed: "Not delivered" };

export default function WhatsAppInbox() {
  const [chats, setChats] = useState(null);
  const [phone, setPhone] = useState(null);
  const [thread, setThread] = useState({ messages: [], can_reply: false });
  const [text, setText] = useState("");
  const [error, setError] = useState("");
  const [staff, setStaff] = useState([]);
  const [quick, setQuick] = useState([]);
  const [mine, setMine] = useState(false);
  const [check, setCheck] = useState(null);
  const [note, setNote] = useState("");
  const { user } = useAuth();
  const end = useRef(null);

  const loadChats = useCallback(() => api.get("/whatsapp-inbox").then((r) => setChats(r.data)).catch(() => setError("Could not load the inbox.")), []);
  const loadThread = useCallback((p) => api.get(`/whatsapp-inbox/${p}`).then((r) => setThread(r.data)).catch(() => setError("Could not open this chat.")), []);

  const loadQuick = useCallback(() => api.get("/whatsapp-inbox/quick-replies").then((r) => setQuick(r.data)).catch(() => {}), []);
  useEffect(() => { api.get("/whatsapp-inbox/staff").then((r) => setStaff(r.data)).catch(() => {}); loadQuick(); }, [loadQuick]);

  useEffect(() => {
    loadChats();
    const t = setInterval(() => { loadChats(); if (phone) loadThread(phone); }, 15000);
    return () => clearInterval(t);
  }, [loadChats, loadThread, phone]);
  useEffect(() => { end.current?.scrollIntoView({ block: "end" }); }, [thread.messages.length]);

  const open = (p) => { setPhone(p); setError(""); loadThread(p).then(loadChats); };
  const send = async (e) => {
    e.preventDefault();
    if (!text.trim()) return;
    try {
      await api.post(`/whatsapp-inbox/${phone}`, { text });
      setText(""); setError("");
      loadThread(phone); loadChats();
    } catch (err) {
      setError(err.response?.data?.message || "Could not send. Try again.");
    }
  };
  const assign = async (value) => {
    try { await api.put(`/whatsapp-inbox/${phone}/assign`, { employee_id: value ? Number(value) : null }); loadChats(); } catch { setError("Could not assign this chat."); }
  };
  const saveQuick = async () => {
    const title = window.prompt("Short name for this saved reply (for example: Clinic timings)");
    if (!title?.trim()) return;
    try { await api.post("/whatsapp-inbox/quick-replies", { title, body: text }); loadQuick(); } catch { setError("Could not save the reply."); }
  };
  const dropQuick = (q) => api.delete(`/whatsapp-inbox/quick-replies/${q.reply_id}`).then(loadQuick).catch(() => setError("Could not remove it."));
  const shown = mine ? chats?.filter((c) => c.assigned_to === user?.id) : chats;
  const runCheck = () => { setCheck({ wait: true }); api.get("/whatsapp-inbox/health").then((r) => setCheck(r.data)).catch(() => setCheck({ connected: false, problems: ["Could not run the check. Try again."] })); };
  const addNote = async (e) => {
    e.preventDefault();
    if (!note.trim()) return;
    try { await api.post(`/whatsapp-inbox/${phone}/notes`, { body: note }); setNote(""); loadThread(phone); } catch { setError("Could not save the note."); }
  };
  const current = chats?.find((c) => c.phone === phone);

  return (
    <div style={{ padding: "8px 4px 24px" }}>
      <h1 style={{ fontSize: 24, fontWeight: 800, margin: "0 0 4px" }}>WhatsApp inbox</h1>
      <p style={{ margin: "0 0 16px", fontSize: 14, color: "var(--hx-ink-2)" }}>What patients write to the clinic on WhatsApp. You can reply for 24 hours after their last message.{" "}
        <button type="button" onClick={runCheck} style={{ fontSize: 13, background: "transparent", border: 0, textDecoration: "underline", cursor: "pointer", color: "inherit" }}>Check my WhatsApp connection</button></p>
      {check && (
        <div role="status" style={{ border: line, borderRadius: 10, padding: "10px 14px", margin: "0 0 12px", fontSize: 14, borderColor: check.wait ? "#E4E4E8" : check.connected ? "#0F766E" : "#B00020" }}>
          {check.wait ? "Checking..." : check.connected ? (
            <>
              <strong>Working.</strong> Messages go out from +{String(check.number).replace(/\D/g, "")}{check.name ? ` (${check.name})` : ""}. Quality: {check.quality}
            </>
          ) : (
            <>
              <strong>Needs attention.</strong>
              <ul style={{ margin: "6px 0 0 18px" }}>{check.problems.map((p) => <li key={p}>{p}</li>)}</ul>
            </>
          )}
        </div>
      )}
      {error && <p role="alert" style={{ color: "#B00020", margin: "0 0 8px" }}>{error}</p>}
      <div style={{ display: "flex", flexWrap: "wrap", border: line, borderRadius: 10, minHeight: 440, background: "var(--hx-surface, #fff)" }}>
        <div style={{ flex: "1 1 280px", maxWidth: 360, borderRight: line, overflowY: "auto", maxHeight: 560 }}>
          <label style={{ display: "flex", gap: 8, alignItems: "center", padding: "10px 14px", borderBottom: line, fontSize: 13 }}>
            <input type="checkbox" checked={mine} onChange={(e) => setMine(e.target.checked)} /> Only chats assigned to me
          </label>
          {chats === null ? <p style={{ padding: 16 }}>Loading...</p> : shown.length === 0 ? <p style={{ padding: 16, fontSize: 14 }}>{mine ? "No chats are assigned to you." : "No messages yet. When a patient writes to your WhatsApp number, the chat appears here."}</p> : shown.map((c) => (
            <button key={c.phone} type="button" onClick={() => open(c.phone)} aria-current={c.phone === phone}
              style={{ display: "block", width: "100%", textAlign: "left", padding: "12px 14px", border: 0, borderBottom: line, cursor: "pointer", background: c.phone === phone ? "var(--hx-hover, #F3F3F6)" : "transparent", color: "inherit" }}>
              <span style={{ display: "flex", justifyContent: "space-between", gap: 8 }}>
                <strong style={{ fontSize: 14 }}>{c.patient_name || `+${c.phone}`}</strong>
                {c.unread > 0 && <span style={{ background: "#0F766E", color: "#fff", borderRadius: 10, padding: "0 8px", fontSize: 12, fontWeight: 700 }}>{c.unread}</span>}
              </span>
              <span style={{ display: "block", fontSize: 13, color: "var(--hx-ink-2)", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{c.last_direction === "out" ? "You: " : ""}{c.last_message}</span>
              <span style={{ fontSize: 12, color: "var(--hx-ink-2)" }}>{when(c.last_at)}{c.assigned_name ? ` \u2022 ${c.assigned_name}` : ""}</span>
            </button>
          ))}
        </div>
        <div style={{ flex: "2 1 320px", display: "flex", flexDirection: "column", minWidth: 0 }}>
          {!phone ? <p style={{ padding: 16, fontSize: 14 }}>Choose a chat on the left.</p> : (
            <>
              <div style={{ padding: "12px 16px", borderBottom: line, display: "flex", justifyContent: "space-between", gap: 12, flexWrap: "wrap", alignItems: "center" }}>
                <div>
                <strong>{current?.patient_name || `+${phone}`}</strong>
                {current?.patient_name && <div style={{ fontSize: 13, color: "var(--hx-ink-2)" }}>+{phone}</div>}
                </div>
                <label style={{ fontSize: 13 }}>Looked after by{" "}
                  <select value={current?.assigned_to ?? ""} onChange={(e) => assign(e.target.value)} style={{ padding: 4 }}>
                    <option value="">Nobody</option>
                    {staff.map((x) => <option key={x.employee_id} value={x.employee_id}>{x.name}</option>)}
                  </select>
                </label>
              </div>
              <div style={{ flex: 1, overflowY: "auto", maxHeight: 400, padding: 16, display: "flex", flexDirection: "column", gap: 8 }}>
                {thread.messages.map((m) => (
                  <div key={m.message_id} style={{ alignSelf: m.direction === "out" ? "flex-end" : "flex-start", maxWidth: "80%", padding: "8px 12px", borderRadius: 10, background: m.direction === "out" ? "#DDF3EF" : "#F0F0F3", color: "#1B1B1F" }}>
                    <div style={{ fontSize: 14, whiteSpace: "pre-wrap", overflowWrap: "anywhere" }}>{m.body}</div>
                    <div style={{ fontSize: 11, color: m.status === "failed" ? "#B00020" : "#5C5C66", textAlign: "right" }}>{when(m.created_at)}{m.direction === "out" ? ` \u2022 ${TICK[m.status] ?? "Sent"}` : ""}</div>
                  </div>
                ))}
                <div ref={end} />
              </div>
              <div style={{ padding: "8px 16px", borderTop: line, background: "var(--hx-hover, #FAFAF5)" }}>
                <div style={{ fontSize: 12, fontWeight: 600, color: "var(--hx-ink-2)" }}>Notes for staff (the patient never sees these)</div>
                {thread.notes?.map((n) => <div key={n.note_id} style={{ fontSize: 13, margin: "4px 0" }}>{n.body} <span style={{ fontSize: 11, color: "var(--hx-ink-2)" }}>{n.author ? `- ${n.author}, ` : "- "}{when(n.created_at)}</span></div>)}
                <form onSubmit={addNote} style={{ display: "flex", gap: 6, marginTop: 4 }}>
                  <input value={note} onChange={(e) => setNote(e.target.value)} maxLength={1000} aria-label="Add a note" placeholder="Add a note" style={{ flex: 1, padding: 6, fontSize: 13, border: line, borderRadius: 6 }} />
                  <button type="submit" disabled={!note.trim()} style={{ padding: "4px 12px", fontSize: 13 }}>Add note</button>
                </form>
              </div>
              {thread.can_reply ? (
                <form onSubmit={send} style={{ display: "flex", gap: 8, padding: 12, borderTop: line, flexWrap: "wrap" }}>
                  <div style={{ flexBasis: "100%", display: "flex", gap: 6, flexWrap: "wrap", alignItems: "center" }}>
                    {quick.map((q) => (
                      <span key={q.reply_id} style={{ border: line, borderRadius: 14, fontSize: 12, display: "inline-flex" }}>
                        <button type="button" onClick={() => setText(q.body)} title={q.body} style={{ padding: "3px 10px", border: 0, background: "transparent", cursor: "pointer", color: "inherit" }}>{q.title}</button>
                        <button type="button" onClick={() => dropQuick(q)} aria-label={`Remove ${q.title}`} style={{ padding: "3px 8px 3px 0", border: 0, background: "transparent", cursor: "pointer", color: "inherit" }}>x</button>
                      </span>
                    ))}
                    {text.trim() && <button type="button" onClick={saveQuick} style={{ fontSize: 12, background: "transparent", border: 0, textDecoration: "underline", cursor: "pointer", color: "inherit" }}>Save this text as a quick reply</button>}
                  </div>
                  <textarea value={text} onChange={(e) => setText(e.target.value)} rows={2} maxLength={1000} aria-label="Your reply" placeholder="Type a reply"
                    onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) send(e); }} style={{ flex: 1, padding: 8, fontSize: 14, border: line, borderRadius: 8, resize: "none" }} />
                  <button type="submit" disabled={!text.trim()} style={{ padding: "8px 18px", fontWeight: 600 }}>Send</button>
                </form>
              ) : (
                <p style={{ padding: 12, margin: 0, borderTop: line, fontSize: 13, color: "#8A4B00" }}>More than 24 hours since the patient wrote, so WhatsApp only allows an approved template message now.</p>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}
