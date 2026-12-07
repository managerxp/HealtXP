import React from 'react';

/* ── Spinner ─────────────────────────────────────────────────────────────── */
export const Spinner = ({ size = 24, color = 'var(--brand-accent)' }) => (
  <svg
    width={size} height={size} viewBox="0 0 24 24" fill="none"
    style={{ animation: 'spin 0.8s linear infinite' }}
    aria-label="Loading"
  >
    <style>{`@keyframes spin { to { transform: rotate(360deg); } }`}</style>
    <circle cx="12" cy="12" r="10" stroke={color} strokeWidth="2.5" strokeOpacity=".2" />
    <path d="M12 2a10 10 0 0 1 10 10" stroke={color} strokeWidth="2.5" strokeLinecap="round" />
  </svg>
);

/* ── Alert ───────────────────────────────────────────────────────────────── */
export const Alert = ({ type = 'info', children }) => {
  const styles = {
    info:    { bg: 'var(--brand-light)', border: 'var(--brand-accent)', color: 'var(--brand-mid)' },
    success: { bg: '#ecfdf5', border: 'var(--success)', color: '#065f46' },
    error:   { bg: 'var(--danger-light)', border: 'var(--danger)', color: '#991b1b' },
    warning: { bg: '#fffbeb', border: 'var(--warning)', color: '#92400e' },
  };
  const s = styles[type];
  return (
    <div style={{
      background: s.bg,
      border: `1.5px solid ${s.border}`,
      borderRadius: 'var(--radius-md)',
      padding: '14px 18px',
      color: s.color,
      fontSize: '0.9rem',
      lineHeight: 1.5,
    }}>
      {children}
    </div>
  );
};

/* ── Badge ───────────────────────────────────────────────────────────────── */
export const Badge = ({ children, variant = 'default' }) => {
  const variants = {
    default: { bg: 'var(--border)', color: 'var(--text-secondary)' },
    opd:     { bg: '#dbeafe', color: '#1d4ed8' },
    ipd:     { bg: '#ede9fe', color: '#7c3aed' },
    success: { bg: '#d1fae5', color: '#059669' },
    danger:  { bg: '#fee2e2', color: '#dc2626' },
    warning: { bg: '#fef3c7', color: '#d97706' },
  };
  const v = variants[variant] || variants.default;
  return (
    <span style={{
      display: 'inline-flex', alignItems: 'center',
      padding: '2px 10px',
      borderRadius: '99px',
      fontSize: '0.78rem',
      fontWeight: 600,
      letterSpacing: '0.03em',
      background: v.bg,
      color: v.color,
    }}>
      {children}
    </span>
  );
};

/* ── Button ──────────────────────────────────────────────────────────────── */
export const Button = ({
  children, onClick, type = 'button',
  variant = 'primary', size = 'md',
  disabled = false, loading = false,
  style = {},
}) => {
  const base = {
    display: 'inline-flex', alignItems: 'center', justifyContent: 'center',
    gap: 8, fontWeight: 600, borderRadius: 'var(--radius-md)',
    transition: 'all var(--transition)',
    cursor: disabled || loading ? 'not-allowed' : 'pointer',
    opacity: disabled ? 0.55 : 1,
    border: 'none',
  };

  const sizes = {
    sm: { padding: '6px 14px', fontSize: '0.82rem' },
    md: { padding: '10px 22px', fontSize: '0.92rem' },
    lg: { padding: '13px 28px', fontSize: '1rem' },
  };

  const variants = {
    primary:   { background: 'var(--brand-accent)', color: '#fff' },
    secondary: { background: 'var(--surface)', color: 'var(--text-primary)', border: '1.5px solid var(--border)' },
    danger:    { background: 'var(--danger)', color: '#fff' },
    ghost:     { background: 'transparent', color: 'var(--brand-accent)' },
  };

  return (
    <button
      type={type}
      onClick={onClick}
      disabled={disabled || loading}
      style={{ ...base, ...sizes[size], ...variants[variant], ...style }}
    >
      {loading && <Spinner size={16} color="currentColor" />}
      {children}
    </button>
  );
};

/* ── Card ────────────────────────────────────────────────────────────────── */
export const Card = ({ children, style = {}, className }) => (
  <div
    className={className}
    style={{
      background: 'var(--surface)',
      borderRadius: 'var(--radius-lg)',
      boxShadow: 'var(--shadow-sm)',
      border: '1px solid var(--border)',
      ...style,
    }}
  >
    {children}
  </div>
);

/* ── StatCard ────────────────────────────────────────────────────────────── */
export const StatCard = ({ label, value, sub, icon, accent = 'var(--brand-accent)' }) => (
  <Card style={{ padding: '20px 24px' }}>
    <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between' }}>
      <div>
        <p style={{ fontSize: '0.8rem', color: 'var(--text-muted)', fontWeight: 500, textTransform: 'uppercase', letterSpacing: '0.06em', marginBottom: 4 }}>
          {label}
        </p>
        <p style={{ fontSize: '2rem', fontWeight: 700, color: accent, lineHeight: 1 }}>{value}</p>
        {sub && <p style={{ fontSize: '0.8rem', color: 'var(--text-secondary)', marginTop: 4 }}>{sub}</p>}
      </div>
      {icon && (
        <div style={{
          width: 44, height: 44, borderRadius: 'var(--radius-md)',
          background: accent + '18', display: 'flex', alignItems: 'center', justifyContent: 'center',
          fontSize: '1.4rem',
        }}>
          {icon}
        </div>
      )}
    </div>
  </Card>
);

/* ── Section Header ──────────────────────────────────────────────────────── */
export const SectionHeader = ({ title, subtitle, right }) => (
  <div style={{ display: 'flex', alignItems: 'flex-end', justifyContent: 'space-between', marginBottom: 20, flexWrap: 'wrap', gap: 12 }}>
    <div>
      <h2 style={{ fontFamily: 'var(--font-serif)', fontSize: '1.5rem', fontWeight: 400, color: 'var(--text-primary)' }}>{title}</h2>
      {subtitle && <p style={{ color: 'var(--text-secondary)', fontSize: '0.88rem', marginTop: 2 }}>{subtitle}</p>}
    </div>
    {right}
  </div>
);
