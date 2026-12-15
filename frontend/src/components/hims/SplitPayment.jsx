// Split payment: take one bill in several methods (ported from FlowXP's pharmacy till).
// value: null for a single payment, or [{ mode, amount, reference }] when split.
import React from "react";
import { Plus, X } from "lucide-react";
import "./SplitPayment.css";

export const PAYMENT_MODES = [
  { value: "cash", label: "Cash" },
  { value: "upi", label: "UPI" },
  { value: "card", label: "Card" },
  { value: "netbanking", label: "Net banking" },
  { value: "cheque", label: "Cheque" },
  { value: "insurance", label: "Insurance" },
  { value: "credit", label: "Credit" },
  { value: "other", label: "Other" },
];

const round = (n) => Math.round(Number(n || 0) * 100) / 100;
export const splitTotal = (rows) => round((rows || []).reduce((s, r) => s + Number(r.amount || 0), 0));
// Rows left at zero are ignored: an empty second row should not block the payment.
export const splitPayload = (rows) => rows.filter((r) => Number(r.amount) > 0).map((r) => ({ mode: r.mode, amount: round(r.amount), reference: r.reference || undefined }));
export const splitIsValid = (rows, total) =>
  !rows || (splitPayload(rows).length > 0 && rows.every((r) => !(Number(r.amount) < 0)) && Math.abs(splitTotal(rows) - round(total)) <= 0.01);

export default function SplitPayment({ total, mode, value, onChange }) {
  const due = round(total);
  if (!value) {
    return (
      <button
        type="button"
        className="hx-split-toggle"
        onClick={() => onChange([{ mode: String(mode || "cash").toLowerCase(), amount: due, reference: "" }, { mode: "upi", amount: 0, reference: "" }])}
      >
        <Plus size={14} aria-hidden="true" /> Split across methods
      </button>
    );
  }

  const left = round(due - splitTotal(value));
  const set = (i, patch) => onChange(value.map((r, j) => (j === i ? { ...r, ...patch } : r)));
  const remove = (i) => {
    const next = value.filter((_, j) => j !== i);
    onChange(next.length ? next : null);
  };

  return (
    <fieldset className="hx-split">
      <legend>Split payment</legend>
      {value.map((row, i) => (
        <div className="hx-split-row" key={i}>
          <select aria-label={`Method ${i + 1}`} value={row.mode} onChange={(e) => set(i, { mode: e.target.value })}>
            {PAYMENT_MODES.map((m) => (
              <option key={m.value} value={m.value}>{m.label}</option>
            ))}
          </select>
          <input
            aria-label={`Amount ${i + 1}`}
            type="number"
            inputMode="decimal"
            min="0"
            step="0.01"
            value={row.amount || ""}
            placeholder="0.00"
            onChange={(e) => set(i, { amount: e.target.value })}
          />
          {row.mode !== "cash" ? (
            <input
              aria-label={`Reference ${i + 1}`}
              value={row.reference || ""}
              placeholder="Reference"
              onChange={(e) => set(i, { reference: e.target.value })}
            />
          ) : <span />}
          <button type="button" className="hx-split-remove" aria-label={`Remove method ${i + 1}`} onClick={() => remove(i)}>
            <X size={14} aria-hidden="true" />
          </button>
        </div>
      ))}
      <div className="hx-split-foot">
        <button
          type="button"
          className="hx-split-toggle"
          onClick={() => onChange([...value, { mode: "card", amount: left > 0 ? left : 0, reference: "" }])}
        >
          <Plus size={14} aria-hidden="true" /> Add method
        </button>
        <span className={left === 0 ? "hx-split-ok" : "hx-split-left"} role="status">
          {left === 0 ? "Fully paid" : left > 0 ? `₹${left.toFixed(2)} left to collect` : `₹${Math.abs(left).toFixed(2)} too much`}
        </span>
      </div>
    </fieldset>
  );
}
