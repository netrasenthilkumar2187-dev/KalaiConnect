import React from 'react';
import { initialsOf } from '../api';

export default function Avatar({ src, name, size = '' }) {
  const cls = `avatar ${size ? `avatar-${size}` : ''}`.trim();
  if (src) {
    return <img className={cls} src={src} alt={name || 'Avatar'} />;
  }
  return <div className={cls} aria-label={name || 'Avatar'}>{initialsOf(name)}</div>;
}
