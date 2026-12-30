import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Check, Handshake, MessageSquare, X } from 'lucide-react';
import { apiFetch, formatRelativeDate } from '../api';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import Avatar from '../components/Avatar';
import { CollabStatusBadge } from '../components/Badge';
import { EmptyState, ErrorState, LoadingState } from '../components/StateViews';

const FILTERS = ['all', 'pending', 'accepted', 'completed', 'rejected'];

export default function Collaborations() {
  const { user } = useAuth();
  const toast = useToast();
  const [status, setStatus] = useState('all');
  const [collabs, setCollabs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const qs = status === 'all' ? '' : `?status=${status}`;
      const data = await apiFetch(`/api/collaborations${qs}`);
      setCollabs(data.collaborations || []);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [status]);

  useEffect(() => {
    load();
  }, [load]);

  const handleRespond = async (id, action) => {
    try {
      await apiFetch(`/api/collaborations/${id}/respond`, { method: 'PUT', body: { action } });
      toast.success(action === 'accept' ? 'Collaboration accepted! Team chat is now open.' : 'Request declined.');
      load();
    } catch (err) {
      toast.error(err.message);
    }
  };

  return (
    <div>
      <div className="page-head">
        <div>
          <h1>Collaborations</h1>
          <p>Track sent and received requests, jump into accepted team chats, and rate completed work.</p>
        </div>
        <Link to="/discover" className="btn btn-primary">Find Collaborators</Link>
      </div>

      <div className="tabs mb-3">
        {FILTERS.map((f) => (
          <button key={f} type="button" className={`tab-btn ${status === f ? 'active' : ''}`} onClick={() => setStatus(f)}>
            {f[0].toUpperCase() + f.slice(1)}
          </button>
        ))}
      </div>

      {loading ? (
        <LoadingState message="Loading collaborations…" />
      ) : error ? (
        <ErrorState message={error} onRetry={load} />
      ) : collabs.length === 0 ? (
        <EmptyState
          icon={Handshake}
          title="No collaborations in this view"
          description="Send a collaboration request from any creator's profile or post to get started."
          action={<Link to="/discover" className="btn btn-secondary btn-sm">Discover People</Link>}
        />
      ) : (
        <div className="flex-col gap-3">
          {collabs.map((c) => {
            const isRecipient = c.recipient_id === user.id;
            const partner = isRecipient
              ? { id: c.requester_id, name: c.requester_name, avatar: c.requester_avatar, category: c.requester_category }
              : { id: c.recipient_id, name: c.recipient_name, avatar: c.recipient_avatar, category: c.recipient_category };

            return (
              <div key={c.id} className="card card-interactive flex-col gap-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-3" style={{ minWidth: 0 }}>
                    <Avatar src={partner.avatar} name={partner.name} />
                    <div style={{ minWidth: 0 }}>
                      <Link to={`/collaborations/${c.id}`} style={{ color: '#f7f4ff' }}>
                        <h3 style={{ fontSize: '1.1rem' }}>{c.title}</h3>
                      </Link>
                      <div className="text-xs text-muted">
                        {isRecipient ? 'From' : 'To'} <Link to={`/profile/${partner.id}`}>{partner.name}</Link> · {formatRelativeDate(c.updated_at)}
                      </div>
                    </div>
                  </div>
                  <CollabStatusBadge status={c.status} />
                </div>

                <p className="text-sm text-secondary clamp-2">{c.last_message ? `Latest: ${c.last_message.body}` : c.message}</p>

                <div className="flex flex-wrap items-center justify-between gap-2 mt-1">
                  <div className="flex flex-wrap gap-2">
                    {c.status === 'pending' && isRecipient && (
                      <>
                        <button type="button" className="btn btn-success btn-sm" onClick={() => handleRespond(c.id, 'accept')}>
                          <Check size={14} /> Accept
                        </button>
                        <button type="button" className="btn btn-danger btn-sm" onClick={() => handleRespond(c.id, 'reject')}>
                          <X size={14} /> Reject
                        </button>
                      </>
                    )}
                    <Link to={`/collaborations/${c.id}`} className="btn btn-secondary btn-sm">
                      <MessageSquare size={14} />
                      {c.status === 'accepted' || c.status === 'completed' ? `Open Workspace (${c.message_count})` : 'View Details'}
                    </Link>
                  </div>
                  {c.status === 'completed' && !c.my_review && (
                    <span className="badge badge-pending">Pending your review</span>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
