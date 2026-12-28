import React, { useEffect, useRef, useState } from "react";
import { DIAL } from "../utils/dialCodes";

// Small flag picture for a country (a real image: Windows does not draw flag emoji).
const Flag = ({ iso }) => (
  <img className="hxp-cc-flag" src={`https://flagcdn.com/w40/${iso.toLowerCase()}.png`} alt="" width="22" height="16" loading="lazy" />
);

// Country list with flag, name and dialling code. `value` is a country_id; picking one calls onChange(country_id).
export default function CountryCodePicker({ countries, value, onChange, disabled }) {
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState("");
  const box = useRef(null);
  const list = countries.filter((c) => DIAL[c.country_code]);
  const cur = list.find((c) => String(c.country_id) === String(value));
  const shown = list.filter((c) => (c.country_name + " +" + DIAL[c.country_code]).toLowerCase().includes(q.trim().toLowerCase().replace(/^\+?/, (m) => (q.trim().startsWith("+") ? "+" : ""))));

  useEffect(() => {
    const close = (e) => { if (box.current && !box.current.contains(e.target)) setOpen(false); };
    document.addEventListener("mousedown", close);
    return () => document.removeEventListener("mousedown", close);
  }, []);

  return (
    <div className="hxp-cc" ref={box}>
      <button type="button" className="hxp-auth-input hxp-cc-btn" aria-label="Country code" aria-haspopup="listbox" aria-expanded={open} disabled={disabled} onClick={() => setOpen((o) => !o)}>
        {cur && <Flag iso={cur.country_code} />}
        <span>+{cur ? DIAL[cur.country_code] : ""}</span>
        <span className="hxp-cc-caret" aria-hidden="true">▾</span>
      </button>
      {open && (
        <div className="hxp-cc-menu">
          <input autoFocus className="hxp-cc-search" placeholder="Search country or code" value={q} onChange={(e) => setQ(e.target.value)} />
          <ul role="listbox">
            {shown.map((c) => (
              <li key={c.country_id} role="option" aria-selected={String(c.country_id) === String(value)} className="hxp-cc-item"
                onClick={() => { onChange(String(c.country_id)); setOpen(false); setQ(""); }}>
                <Flag iso={c.country_code} />
                <span className="hxp-cc-name">{c.country_name}</span>
                <span className="hxp-cc-dial">+{DIAL[c.country_code]}</span>
              </li>
            ))}
            {shown.length === 0 && <li className="hxp-cc-none">No match</li>}
          </ul>
        </div>
      )}
    </div>
  );
}
