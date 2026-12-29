// Doctors with photo, today's timings and whether they are in now. Used at reception, in the patient login and on the clinic's page.
import { API_ORIGIN } from "../utils/apiOrigin";

const clock = (t) => { const [h, m] = t.split(":").map(Number); return `${h % 12 || 12}:${String(m).padStart(2, "0")} ${h < 12 ? "AM" : "PM"}`; };
const day = (d) => new Date(`${d}T00:00`).toLocaleDateString("en-IN", { weekday: "short", day: "numeric", month: "short" });
const range = (s) => `${clock(s.from)} to ${clock(s.to)}`;
// "Online" is worked out from today's timings in Doctor Shifts
const STATE = { in: ["Online", "#1e7a46", "#e6f4ec", "#22c55e"], later: ["Later today", "#8a5a00", "#fdf1d6", "#f59e0b"], out: ["Offline", "#5f6368", "#eeeeee", "#9ca3af"] };
const when = (d) => (d.today.length ? `Today ${d.today.map(range).join(", ")}` : d.next ? `Next: ${day(d.next.date)}, ${range(d.next)}` : "Timings not set");

// row: one line that scrolls sideways, for a desk where the list below matters more
export default function DoctorCards({ doctors, onPick, pickLabel = "See times", row }) {
  if (!doctors?.length) return null;
  return (
    <ul style={{ display: "grid", ...(row ? { gridAutoFlow: "column", gridAutoColumns: 250, overflowX: "auto" } : { gridTemplateColumns: "repeat(auto-fill, minmax(230px, 1fr))" }), gap: 10, listStyle: "none", margin: 0, padding: 0 }}>
      {doctors.map((d) => {
        const [label, color, bg, dot] = STATE[d.status] || STATE.out;
        return (
          <li key={d.id} style={{ display: "flex", gap: 10, padding: 10, border: "1px solid rgba(128,128,128,0.25)", borderRadius: 12, alignItems: "flex-start" }}>
            <div style={{ position: "relative", flexShrink: 0, width: 56, height: 56 }}>
            {d.photo
              ? <img src={API_ORIGIN + d.photo} alt={`Dr ${d.name}`} width="56" height="56" style={{ borderRadius: "50%", objectFit: "cover", flexShrink: 0 }} />
              : <span aria-hidden="true" style={{ width: 56, height: 56, borderRadius: "50%", background: "#e8eef0", color: "#33545c", display: "grid", placeItems: "center", fontWeight: 700, flexShrink: 0 }}>{d.name.split(" ").map((w) => w[0]).slice(0, 2).join("")}</span>}
            <span aria-hidden="true" style={{ position: "absolute", right: 1, bottom: 1, width: 14, height: 14, borderRadius: "50%", background: dot, border: "2px solid #fff" }} />
            </div>
            <div style={{ display: "grid", gap: 2, fontSize: 13, minWidth: 0 }}>
              <strong style={{ fontSize: 14 }}>Dr {d.name}</strong>
              {d.specialization && <span style={{ opacity: 0.75 }}>{d.specialization}</span>}
              <span style={{ justifySelf: "start", padding: "0 8px", borderRadius: 999, color, background: bg, fontWeight: 600, fontSize: 12 }}>{label}</span>
              <span>{when(d)}</span>
              {d.fee != null && <span>Consultation ₹{d.fee}</span>}
              {onPick && <button type="button" onClick={() => onPick(d.id)} style={{ justifySelf: "start", textDecoration: "underline", fontWeight: 600 }}>{pickLabel}</button>}
            </div>
          </li>
        );
      })}
    </ul>
  );
}
