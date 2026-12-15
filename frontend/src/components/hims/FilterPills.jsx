import React from "react";

export default function FilterPills({ options = [], value, onChange, darkActive = false, subtle = false }) {
  return (
    <div
      className={`hxp-filter-group ${darkActive ? "is-dark" : ""} ${subtle ? "is-subtle" : ""}`}
      role="tablist"
    >
      {options.map((opt) => {
        const optValue = typeof opt === "string" ? opt : opt.value;
        const optLabel = typeof opt === "string" ? opt : opt.label;
        const optCount = typeof opt === "object" ? opt.count : undefined;
        const active = value === optValue;

        return (
          <button
            key={optValue}
            type="button"
            role="tab"
            aria-selected={active}
            className={`hxp-filter-pill ${active ? "is-active" : ""}`}
            onClick={() => onChange(optValue)}
          >
            {optLabel}
            {optCount !== undefined && (
              <span
                style={{
                  marginLeft: "6px",
                  fontSize: "13px",
                  opacity: active ? 0.85 : 0.65,
                }}
              >
                {optCount}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}
