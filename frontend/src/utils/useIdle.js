import { useEffect } from "react";

// Calls onIdle once the person has not touched the screen for `minutes`. The last-seen time is kept in localStorage,
// so a second tab that is still in use keeps every tab signed in. Checks every 20 seconds, so it can be up to that late.
const KEY = "hx_last_active";
export default function useIdle(onIdle, minutes, active = true) {
  useEffect(() => {
    if (!active || !minutes) return undefined;
    const limit = minutes * 60 * 1000;
    const touch = () => { const n = Date.now(); if (n - Number(localStorage.getItem(KEY) || 0) > 5000) localStorage.setItem(KEY, String(n)); };
    localStorage.setItem(KEY, String(Date.now()));
    const events = ["mousemove", "keydown", "click", "scroll", "touchstart"];
    events.forEach((e) => window.addEventListener(e, touch, { passive: true }));
    const timer = setInterval(() => { if (Date.now() - Number(localStorage.getItem(KEY) || Date.now()) > limit) onIdle(); }, 20000);
    return () => { events.forEach((e) => window.removeEventListener(e, touch)); clearInterval(timer); };
  }, [onIdle, minutes, active]);
}
