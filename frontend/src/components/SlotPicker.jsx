// A month calendar of the days with open times; pick a day, then one tap picks a time.
import { useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { byPartOfDay, monthGrid } from "../utils/calendar";
import "./SlotPicker.css";

const show = (d, options) => new Date(`${d}T00:00:00`).toLocaleDateString("en-IN", options);
const label = (d) => show(d, { weekday: "short", day: "numeric", month: "short" });

export default function SlotPicker({ slots, onPick, busy }) {
  const [picked, setPicked] = useState(""), [shown, setShown] = useState("");
  if (slots === null) return <p className="pp-empty">Loading…</p>;
  if (!slots.length) return <p className="pp-empty">No open times in the next 30 days. Please call the clinic.</p>;
  const days = slots.reduce((m, s) => ((m[s.date] ||= []).push(s), m), {});
  const dates = Object.keys(days).sort();
  const day = days[picked] ? picked : dates[0];
  const months = [...new Set(dates.map((d) => d.slice(0, 7)))];
  const month = months.includes(shown) ? shown : day.slice(0, 7);
  const at = months.indexOf(month);
  const turn = (step) => { const next = months[at + step]; setShown(next); setPicked(dates.find((d) => d.startsWith(next))); };
  return (
    <div className="sp">
      <div className="sp-cal">
        <div className="sp-head">
          <strong>{show(`${month}-01`, { month: "long", year: "numeric" })}</strong>
          <button type="button" aria-label="Earlier month" disabled={at === 0} onClick={() => turn(-1)}><ChevronLeft size={18} aria-hidden="true" /></button>
          <button type="button" aria-label="Later month" disabled={at === months.length - 1} onClick={() => turn(1)}><ChevronRight size={18} aria-hidden="true" /></button>
        </div>
        <div className="sp-grid">
          {["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map((w) => <span key={w}>{w}</span>)}
          {monthGrid(month).map((d, i) => d === null ? <i key={i} /> : (
            <button key={d} type="button" disabled={!days[d]} aria-pressed={d === day} aria-label={`${label(d)}${days[d] ? `, ${days[d].length} open times` : ", no open times"}`} onClick={() => setPicked(d)}>{Number(d.slice(8))}</button>
          ))}
        </div>
      </div>
      <div className="sp-times">
        <strong>{show(day, { weekday: "long", day: "numeric", month: "long" })}</strong>
        {byPartOfDay(days[day]).map(([part, list]) => (
          <div key={part}>
            <span>{part}</span>
            <div>{list.map((s) => <button key={s.slot_id} type="button" disabled={busy} onClick={() => onPick(s)} aria-label={`${label(day)} at ${s.time}`}>{s.time}</button>)}</div>
          </div>
        ))}
      </div>
    </div>
  );
}
