import React from "react";
import { Search, X } from "lucide-react";

export default function SearchField({
  value,
  onChange,
  placeholder = "Search...",
  ariaLabel,
  width = "100%",
  style,
}) {
  return (
    <label className="hxp-search-box" style={{ width, ...style }}>
      <Search size={17} color="#6B6B75" strokeWidth={2} style={{ flexShrink: 0 }} />
      <input
        type="search"
        className="hxp-search-bare"
        aria-label={ariaLabel || placeholder}
        placeholder={placeholder}
        value={value}
        onChange={(e) => onChange(e.target.value)}
      />
      {value && (
        <button
          type="button"
          className="hxp-unstyled"
          aria-label="Clear search"
          onClick={() => onChange("")}
          style={{
            border: 0,
            background: "#F1F1F1",
            color: "#5C5C66",
            width: "22px",
            height: "22px",
            borderRadius: "50%",
            display: "grid",
            placeItems: "center",
            cursor: "pointer",
            flexShrink: 0,
          }}
        >
          <X size={13} />
        </button>
      )}
    </label>
  );
}
