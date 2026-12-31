import React, { useRef, useState } from "react";
import { Check } from "lucide-react";
import "./motion.css";

// Joined steps: done steps are ticked and the line between them fills.
export function Steps({ labels, current }) {
  return (
    <ol className="hx-steps">
      {labels.map((label, i) => (
        <li key={label} data-state={i < current ? "done" : i === current ? "now" : "next"} aria-current={i === current ? "step" : undefined}>
          <span>{i < current ? <Check size={14} aria-hidden="true" /> : i + 1}</span>
          {label}
        </li>
      ))}
    </ol>
  );
}

// For actions that cannot be undone: keep it pressed until the bar fills. Works with mouse, finger, Space and Enter.
export function HoldButton({ onConfirm, children, disabled, ms = 1200, confirmText }) {
  const [holding, setHolding] = useState(false);
  const timer = useRef(null);
  const pressed = useRef(false);
  const stop = () => { clearTimeout(timer.current); setHolding(false); };
  const start = () => {
    if (disabled || timer.current === "held") return;
    pressed.current = true;
    setHolding(true);
    timer.current = setTimeout(() => { setHolding(false); onConfirm(); }, ms);
  };
  return (
    <button
      type="button" className="hx-hold" disabled={disabled} data-holding={holding || undefined} style={{ "--hold": `${ms}ms` }}
      onPointerDown={(e) => e.button === 0 && start()} onPointerUp={stop} onPointerLeave={stop} onPointerCancel={stop} onBlur={stop}
      onKeyDown={(e) => { if ((e.key === " " || e.key === "Enter") && !e.repeat) { e.preventDefault(); start(); } }}
      onKeyUp={stop} onContextMenu={(e) => e.preventDefault()}
      // screen readers click without pressing: ask them in words instead
      onClick={() => { if (!pressed.current && window.confirm(confirmText)) onConfirm(); pressed.current = false; }}
    >
      <span>{children}</span>
    </button>
  );
}
