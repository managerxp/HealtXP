// Small interaction effects. All of them stand still when the device asks for reduced motion.
import { useEffect } from "react";

export const still = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

// The new light/dark theme spreads out in a circle from where it was pressed.
export function themeSwitch(event, apply) {
  if (!document.startViewTransition || still()) return apply();
  const box = event.currentTarget.getBoundingClientRect();
  const x = event.clientX || box.left + box.width / 2, y = event.clientY || box.top + box.height / 2;
  const r = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y));
  document.startViewTransition(apply).ready.then(() =>
    document.documentElement.animate(
      { clipPath: [`circle(0 at ${x}px ${y}px)`, `circle(${r}px at ${x}px ${y}px)`] },
      { duration: 550, easing: "ease-in-out", pseudoElement: "::view-transition-new(root)" },
    ));
}

// A short burst of dots when something is completed (payment taken, visit booked).
export function burst(x = innerWidth / 2, y = innerHeight / 3) {
  if (still()) return;
  for (let i = 0; i < 24; i++) {
    const dot = document.createElement("i");
    dot.className = "hx-dot";
    dot.style.cssText = `left:${x}px;top:${y}px;background:${["#A6E89B", "#A39AF5", "#111111"][i % 3]}`;
    document.body.appendChild(dot);
    const angle = (i / 24) * Math.PI * 2, far = 60 + Math.random() * 70;
    dot.animate(
      [{ transform: "translate(-50%,-50%)", opacity: 1 }, { transform: `translate(${Math.cos(angle) * far}px, ${Math.sin(angle) * far + 30}px) scale(0.2)`, opacity: 0 }],
      { duration: 700 + Math.random() * 300, easing: "cubic-bezier(.2,.7,.3,1)" },
    ).onfinish = () => dot.remove();
  }
}

// Props for a row that can be swiped sideways on a touch screen. The same actions stay in the row's buttons.
export function swipe({ onRight, onLeft }) {
  let x0, y0, dx = 0;
  const reset = (el) => { el.style.transform = ""; delete el.dataset.swipe; };
  return {
    onTouchStart: (e) => { ({ clientX: x0, clientY: y0 } = e.touches[0]); dx = 0; },
    onTouchMove: (e) => {
      const t = e.touches[0];
      if (Math.abs(t.clientY - y0) > Math.abs(t.clientX - x0)) return; // scrolling, not swiping
      dx = t.clientX - x0;
      e.currentTarget.style.transform = `translateX(${Math.max(-110, Math.min(110, dx))}px)`;
      e.currentTarget.dataset.swipe = dx > 80 ? "right" : dx < -80 ? "left" : "";
    },
    onTouchEnd: (e) => {
      reset(e.currentTarget);
      if (dx > 80) onRight?.(); else if (dx < -80) onLeft?.();
      dx = 0;
    },
    onTouchCancel: (e) => { reset(e.currentTarget); dx = 0; },
  };
}

// Drag a sideways list with the mouse; past either end it stretches and springs back.
// ponytail: mouse only, since phones and Mac trackpads already bounce on their own.
export function useElastic(ref, ready) {
  useEffect(() => {
    const el = ref.current?.firstElementChild;
    if (!el) return;
    let from = null;
    const down = (e) => { if (e.pointerType === "mouse" && e.button === 0) { from = { x: e.clientX, left: el.scrollLeft }; el.style.transition = ""; } };
    const move = (e) => {
      if (!from) return;
      const want = from.left - (e.clientX - from.x), max = el.scrollWidth - el.clientWidth;
      el.scrollLeft = want;
      const over = want < 0 ? -want : want > max ? max - want : 0;
      el.style.transform = over && !still() ? `translateX(${over * 0.25}px)` : "";
    };
    const up = () => { if (!from) return; from = null; el.style.transition = "transform .45s cubic-bezier(.2,1.6,.4,1)"; el.style.transform = ""; };
    el.addEventListener("pointerdown", down);
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up);
    return () => { el.removeEventListener("pointerdown", down); window.removeEventListener("pointermove", move); window.removeEventListener("pointerup", up); };
  }, [ref, ready]);
}
