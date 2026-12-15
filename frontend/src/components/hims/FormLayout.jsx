import React from "react";
import ReactSelect from "react-select";

export function FormSection({ icon: Icon, title, subtitle, badge, right, children, style }) {
  return (
    <section className="hxp-form-section" style={style}>
      <header className="hxp-form-section-header" style={{ justifyContent: "space-between", flexWrap: "wrap" }}>
        <div style={{ display: "flex", alignItems: "center", gap: "10px", minWidth: 0 }}>
          {Icon && (
            <span
              style={{
                width: "34px",
                height: "34px",
                borderRadius: "8px",
                background: "#F0EEFE",
                color: "#4A3FD1",
                display: "grid",
                placeItems: "center",
                flexShrink: 0,
              }}
            >
              <Icon size={17} />
            </span>
          )}
          <div style={{ minWidth: 0 }}>
            <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
              <h3 style={{ margin: 0, fontSize: "15px", fontWeight: 700, color: "#161616" }}>{title}</h3>
              {badge}
            </div>
            {subtitle && (
              <p style={{ margin: "2px 0 0", fontSize: "13px", color: "var(--hx-muted)" }}>{subtitle}</p>
            )}
          </div>
        </div>
        {right}
      </header>
      {children}
    </section>
  );
}

export function FormGrid({ columns = 2, children, style }) {
  const cls = columns === 3 ? "hxp-form-grid-3" : "hxp-form-grid-2";
  return (
    <div className={cls} style={style}>
      {children}
    </div>
  );
}

export function FormField({ label, required, error, helper, children, fullWidth = false }) {
  return (
    <div style={{ gridColumn: fullWidth ? "1 / -1" : undefined, minWidth: 0 }}>
      {label && (
        <label
          style={{
            display: "block",
            marginBottom: "6px",
            fontSize: "13px",
            fontWeight: 600,
            color: "#4B4B55",
          }}
        >
          {label}
          {required && <span style={{ color: "#B91C1C", marginLeft: "3px" }}>*</span>}
        </label>
      )}
      {children}
      {error && (
        <p style={{ margin: "4px 0 0", fontSize: "13px", fontWeight: 500, color: "var(--hx-danger)" }}>
          {error}
        </p>
      )}
      {!error && helper && (
        <p style={{ margin: "4px 0 0", fontSize: "13px", color: "var(--hx-muted)" }}>{helper}</p>
      )}
    </div>
  );
}

const selectStyles = {
  control: (base, state) => ({
    ...base,
    minHeight: "38px",
    borderRadius: "12px",
    borderColor: state.isFocused ? "#A39AF5" : "#E5E5E5",
    boxShadow: state.isFocused ? "0 0 0 3px rgba(163, 154, 245, 0.18)" : "none",
    backgroundColor: "#FFFFFF",
    fontSize: "13px",
    "&:hover": { borderColor: state.isFocused ? "#A39AF5" : "#CFCFD6" },
  }),
  menu: (base) => ({
    ...base,
    borderRadius: "12px",
    border: "1px solid #E5E5E5",
    boxShadow: "0 14px 36px rgba(13, 11, 22, 0.12)",
    overflow: "hidden",
    zIndex: 40,
  }),
  option: (base, state) => ({
    ...base,
    fontSize: "13px",
    backgroundColor: state.isSelected
      ? "#111111"
      : state.isFocused
      ? "#F0EEFE"
      : "#FFFFFF",
    color: state.isSelected ? "#FFFFFF" : "#161616",
    cursor: "pointer",
  }),
  placeholder: (base) => ({ ...base, color: "#6B6B75" }),
};

export function SearchableSelect({
  options = [],
  value,
  onChange,
  placeholder = "Select an option...",
  isClearable = true,
  isDisabled = false,
  isMulti = false,
  isLoading = false,
}) {
  const selected = isMulti
    ? options.filter((o) => Array.isArray(value) && value.includes(o.value))
    : options.find((o) => String(o.value) === String(value ?? "")) || null;

  return (
    <ReactSelect
      styles={selectStyles}
      options={options}
      value={selected}
      onChange={(opt) => {
        if (isMulti) {
          onChange((opt || []).map((item) => item.value));
        } else {
          onChange(opt ? opt.value : "", opt);
        }
      }}
      placeholder={placeholder}
      isClearable={isClearable}
      isDisabled={isDisabled}
      isMulti={isMulti}
      isLoading={isLoading}
      menuPortalTarget={typeof document !== "undefined" ? document.body : null}
    />
  );
}

export function FormActionBar({
  onCancel,
  cancelLabel = "Cancel",
  onSave,
  saveLabel = "Save",
  onSubmit,
  submitLabel = "Submit",
  isSubmitting = false,
  extra,
}) {
  return (
    <div className="hxp-action-bar">
      {extra}
      {onCancel && (
        <button
          type="button"
          className="hxp-pill-btn is-secondary is-sm"
          onClick={onCancel}
          disabled={isSubmitting}
        >
          {cancelLabel}
        </button>
      )}
      {onSave && (
        <button
          type="button"
          className="hxp-pill-btn is-secondary is-sm"
          onClick={onSave}
          disabled={isSubmitting}
        >
          {saveLabel}
        </button>
      )}
      {onSubmit && (
        <button
          type="submit"
          className="hxp-pill-btn is-sm"
          onClick={onSubmit}
          disabled={isSubmitting}
        >
          {isSubmitting ? "Saving..." : submitLabel}
        </button>
      )}
    </div>
  );
}
