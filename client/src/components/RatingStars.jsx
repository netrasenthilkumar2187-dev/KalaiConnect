import React from 'react';
import { Star } from 'lucide-react';

export function RatingDisplay({ value, count, size = 15 }) {
  const num = Number(value || 0);
  if (!num && !count) {
    return <span className="text-xs text-muted">No ratings yet</span>;
  }
  return (
    <span className="inline-flex items-center gap-1" style={{ display: 'inline-flex', alignItems: 'center', gap: '0.28rem' }}>
      <Star size={size} className="star-filled" />
      <strong style={{ color: '#f7f4ff', fontSize: '0.88rem' }}>{num.toFixed(1)}</strong>
      {typeof count === 'number' && (
        <span className="text-xs text-muted">({count})</span>
      )}
    </span>
  );
}

export function RatingInput({ value, onChange, size = 26 }) {
  return (
    <div className="flex items-center gap-1" role="radiogroup" aria-label="Rating out of 5 stars">
      {[1, 2, 3, 4, 5].map((star) => (
        <button
          key={star}
          type="button"
          className={`star-btn ${star <= value ? 'filled' : ''}`}
          onClick={() => onChange(star)}
          aria-label={`${star} star${star > 1 ? 's' : ''}`}
          aria-checked={value === star}
          role="radio"
        >
          <Star size={size} className={star <= value ? 'star-filled' : ''} />
        </button>
      ))}
      <span className="text-sm text-secondary" style={{ marginLeft: '0.4rem' }}>
        {value ? `${value} / 5` : 'Select rating'}
      </span>
    </div>
  );
}
