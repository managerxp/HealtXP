// Open times grouped by day; one tap picks a time.
const label = (d) => new Date(`${d}T00:00:00`).toLocaleDateString("en-IN", { weekday: "short", day: "numeric", month: "short" });

export default function SlotPicker({ slots, onPick, busy }) {
  if (slots === null) return <p className="pp-empty">Loading…</p>;
  if (!slots.length) return <p className="pp-empty">No open times in the next 30 days. Please call the clinic.</p>;
  const days = Object.entries(slots.reduce((m, s) => ((m[s.date] ||= []).push(s), m), {}));
  return (
    <div style={{ display: "grid", gap: 14, maxHeight: 360, overflowY: "auto" }}>
      {days.map(([date, list]) => (
        <div key={date}>
          <strong style={{ fontSize: 14 }}>{label(date)}</strong>
          <div style={{ display: "flex", flexWrap: "wrap", gap: 8, marginTop: 6 }}>
            {list.map((s) => <button key={s.slot_id} type="button" className="pp-open" disabled={busy} onClick={() => onPick(s)} aria-label={`${label(date)} at ${s.time}`}>{s.time}</button>)}
          </div>
        </div>
      ))}
    </div>
  );
}
