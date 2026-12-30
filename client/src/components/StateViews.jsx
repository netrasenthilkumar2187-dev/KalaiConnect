import React from 'react';
import { AlertTriangle, Inbox } from 'lucide-react';

export function LoadingState({ message = 'Loading…' }) {
  return (
    <div className="state-view" role="status">
      <div className="spinner" />
      <p>{message}</p>
    </div>
  );
}

export function EmptyState({ icon: Icon = Inbox, title = 'Nothing here yet', description, action }) {
  return (
    <div className="state-view">
      <Icon size={34} color="#a855f7" />
      <h3>{title}</h3>
      {description && <p className="text-sm text-muted" style={{ maxWidth: 420 }}>{description}</p>}
      {action && <div className="mt-2">{action}</div>}
    </div>
  );
}

export function ErrorState({ message = 'Something went wrong.', onRetry }) {
  return (
    <div className="state-view">
      <AlertTriangle size={34} color="#fb7185" />
      <h3>Could not load data</h3>
      <p className="text-sm text-muted">{message}</p>
      {onRetry && (
        <button type="button" className="btn btn-secondary btn-sm mt-2" onClick={onRetry}>
          Try Again
        </button>
      )}
    </div>
  );
}
