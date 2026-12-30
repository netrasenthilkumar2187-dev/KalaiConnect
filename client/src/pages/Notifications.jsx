import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Bell, CheckCheck } from 'lucide-react';
import { apiFetch, formatRelativeDate } from '../api';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { EmptyState, ErrorState, LoadingState } from '../components/StateViews';

export default function Notifications() {
  const { setUnreadCount } = useAuth();
  const toast = useToast();
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const data = await apiFetch('/api/notifications');
      setItems(data.notifications || []);
      setUnreadCount(data.unread_count || 0);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [setUnreadCount]);

  useEffect(() => {
    load();
  }, [load]);

  const markRead = async (id) => {
    try {
      const data = await apiFetch(`/api/notifications/${id}/read`, { method: 'PUT' });
      setItems((prev) => prev.map((n) => (n.id === id ? { ...n, is_read: true } : n)));
      setUnreadCount(data.unread_count || 0);
    } catch (err) {
      toast.error(err.message);
    }
  };

  const markAllRead = async () => {
    try {
      await apiFetch('/api/notifications/read-all', { method: 'PUT' });
      setItems((prev) => prev.map((n) => ({ ...n, is_read: true })));
      setUnreadCount(0);
      toast.success('All notifications marked read.');
    } catch (err) {
      toast.error(err.message);
    }
  };

  return (
    <div style={{ maxWidth: 820, margin: '0 auto' }}>
      <div className="page-head">
        <div>
          <h1>Notifications</h1>
          <p>Stay up to date with skill verifications, applications, collaboration requests, chat, and reviews.</p>
        </div>
        {items.some((n) => !n.is_read) && (
          <button type="button" className="btn btn-secondary btn-sm" onClick={markAllRead}>
            <CheckCheck size={15} /> Mark all read
          </button>
        )}
      </div>

      {loading ? (
        <LoadingState message="Loading notifications…" />
      ) : error ? (
        <ErrorState message={error} onRetry={load} />
      ) : items.length === 0 ? (
        <EmptyState icon={Bell} title="You're all caught up" description="New collaboration updates and verifications will appear here." />
      ) : (
        <div className="flex-col gap-2">
          {items.map((n) => (
            <div key={n.id} className={`notif-item ${n.is_read ? '' : 'unread'}`}>
              <div style={{ minWidth: 0, flex: 1 }}>
                <div className="flex items-center gap-2">
                  <strong>{n.title}</strong>
                  {!n.is_read && <span className="badge badge-purple">New</span>}
                </div>
                <p className="text-sm text-secondary mt-1">{n.body}</p>
                <div className="flex items-center gap-3 mt-2 text-xs text-muted">
                  <span>{formatRelativeDate(n.created_at)}</span>
                  {n.link && <Link to={n.link} onClick={() => !n.is_read && markRead(n.id)}>Open</Link>}
                </div>
              </div>
              {!n.is_read && (
                <button type="button" className="btn btn-ghost btn-sm" onClick={() => markRead(n.id)}>
                  Mark read
                </button>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
