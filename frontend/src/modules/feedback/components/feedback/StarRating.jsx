import React, { useState } from 'react';

const LABELS = { 1: 'Poor', 2: 'Fair', 3: 'Good', 4: 'Very Good', 5: 'Excellent' };

export default function StarRating({ value, onChange, label, required = false }) {
  const [hovered, setHovered] = useState(0);

  const display = hovered || value;

  return (
    <div style={{ marginBottom: 20 }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 8 }}>
        <label style={{ fontWeight: 500, fontSize: '0.92rem', color: 'var(--text-primary)' }}>
          {label}
          {required && <span style={{ color: 'var(--danger)', marginLeft: 3 }}>*</span>}
        </label>
        <span style={{
          fontSize: '0.78rem', fontWeight: 600,
          color: display ? ratingColor(display) : 'var(--text-muted)',
          transition: 'color 0.15s',
          minWidth: 70, textAlign: 'right',
        }}>
          {display ? LABELS[display] : 'Tap to rate'}
        </span>
      </div>

      <div style={{ display: 'flex', gap: 6 }}>
        {[1, 2, 3, 4, 5].map((star) => (
          <button
            key={star}
            type="button"
            aria-label={`Rate ${star} stars`}
            onClick={() => onChange(star)}
            onMouseEnter={() => setHovered(star)}
            onMouseLeave={() => setHovered(0)}
            style={{
              background: 'none',
              border: 'none',
              cursor: 'pointer',
              padding: '2px',
              fontSize: '2rem',
              lineHeight: 1,
              transform: display >= star ? 'scale(1.1)' : 'scale(1)',
              transition: 'transform 0.15s, filter 0.15s',
              filter: display >= star ? 'none' : 'grayscale(1) opacity(0.3)',
            }}
          >
            ★
          </button>
        ))}
      </div>

      {/* Progress bar */}
      <div style={{
        marginTop: 8, height: 4, borderRadius: 99,
        background: 'var(--border)', overflow: 'hidden',
      }}>
        <div style={{
          height: '100%',
          width: `${(display / 5) * 100}%`,
          background: ratingColor(display),
          transition: 'width 0.25s, background 0.25s',
          borderRadius: 99,
        }} />
      </div>
    </div>
  );
}

function ratingColor(rating) {
  if (rating >= 4) return 'var(--success)';
  if (rating === 3) return 'var(--warning)';
  return 'var(--danger)';
}
