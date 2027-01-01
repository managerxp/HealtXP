import { useEffect, useState } from "react";
import { Moon, Sun } from "lucide-react";
import { themeSwitch } from "../motion/effects";

// Staff screens only. index.html applies the saved choice before first paint; this flips it.
export default function ThemeToggle({ className = "hx-theme-toggle", showLabel = false, size = 18 }) {
  const [dark, setDark] = useState(() => document.documentElement.dataset.hxTheme === "dark");
  useEffect(() => {
    const sync = () => setDark(document.documentElement.dataset.hxTheme === "dark");
    sync();
    window.addEventListener("hx-theme", sync);
    return () => window.removeEventListener("hx-theme", sync);
  }, []);
  const flip = (event) => themeSwitch(event, () => {
    const next = dark ? "light" : "dark";
    document.documentElement.dataset.hxTheme = next;
    try { localStorage.setItem("hx_theme", next); } catch { /* private mode */ }
    window.dispatchEvent(new Event("hx-theme"));
  });
  const label = dark ? "Light mode" : "Dark mode";
  return (
    <button type="button" className={className} onClick={flip} aria-label={label} title={label}>
      {dark ? <Sun size={size} aria-hidden="true" /> : <Moon size={size} aria-hidden="true" />}
      {showLabel && <span className="ws-rail-tooltip">{label}</span>}
    </button>
  );
}
