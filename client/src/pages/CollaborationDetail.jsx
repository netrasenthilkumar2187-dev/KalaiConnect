import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, Check, CheckCircle2, Lock, Send, Star, X } from 'lucide-react';
import { apiFetch, formatRelativeDate } from '../api';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import Avatar from '../components/Avatar';
import { CollabStatusBadge } from '../components/Badge';
import { RatingDisplay, RatingInput } from '../components/RatingStars';
import { ErrorState, LoadingState } from '../components/StateViews';

export default function CollaborationDetail() {
  const { id } = useParams();
  const { user } = useAuth();
  const toast = useToast();

  const [collab, setCollab] = useState(null);
  const [messages, setMessages] = useState([]);
  const [isParticipant, setIsParticipant] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [chatText, setChatText] = useState('');
  const [sending, setSending] = useState(false);
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState('');
  const [reviewing, setReviewing] = useState(false);
  const endRef = useRef(null);

  const load = useCallback(async ({ silent = false } = {}) => {
    if (!silent) setLoading(true);
    try {
      const data = await apiFetch(`/api/collaborations/${id}`);
      setCollab(data.collaboration);
      setMessages(data.messages || []);
      setIsParticipant(data.is_participant);
      setError('');
    } catch (err) {
      if (!silent) setError(err.message);
    } finally {
      if (!silent) setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    load();
  }, [load]);

  // Poll chat messages every 4 seconds inside accepted collaboration
  useEffect(() => {
    if (!collab || !isParticipant || (collab.status !== 'accepted' && collab.status !== 'completed')) {
      return undefined;
    }
    const timer = window.setInterval(async () => {
      try {
        const data = await apiFetch(`/api/collaborations/${id}/messages`);
        setMessages((prev) => (prev.length !== data.messages.length ? data.messages : prev));
      } catch {
        // ignore transient errors
      }
    }, 4000);
    return () => window.clearInterval(timer);
  }, [id, collab?.status, isParticipant]);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }, [messages.length]);

  const handleRespond = async (action) => {
    try {
      await apiFetch(`/api/collaborations/${id}/respond`, { method: 'PUT', body: { action } });
      toast.success(action === 'accept' ? 'Accepted! Team chat is unlocked.' : 'Collaboration declined.');
      load({ silent: true });
    } catch (err) {
      toast.error(err.message);
    }
  };

  const handleComplete = async () => {
    if (!window.confirm('Mark this collaboration as completed? Both collaborators will be able to leave a rating and review.')) return;
    try {
      await apiFetch(`/api/collaborations/${id}/complete`, { method: 'PUT' });
      toast.success('Marked as completed! You can now rate each other.');
      load({ silent: true });
    } catch (err) {
      toast.error(err.message);
    }
  };

  const handleSend = async (e) => {
    e.preventDefault();
    if (!chatText.trim()) return;
    setSending(true);
    try {
      const data = await apiFetch(`/api/collaborations/${id}/messages`, {
        method: 'POST',
        body: { body: chatText.trim() },
      });
      setMessages((prev) => [...prev, data.message]);
      setChatText('');
    } catch (err) {
      toast.error(err.message);
    } finally {
      setSending(false);
    }
  };

  const handleReview = async (e) => {
    e.preventDefault();
    if (rating < 1 || rating > 5) return toast.error('Please pick a star rating (1-5).');
    if (comment.trim().length < 4) return toast.error('Please write a brief review (4+ characters).');
    setReviewing(true);
    try {
      await apiFetch('/api/reviews', {
        method: 'POST',
        body: { collaboration_id: Number(id), rating, comment: comment.trim() },
      });
      toast.success('Rating & review submitted! Thank you.');
      setComment('');
      load({ silent: true });
    } catch (err) {
      toast.error(err.message);
    } finally {
      setReviewing(false);
    }
  };

  if (loading) return <LoadingState message="Loading collaboration workspace…" />;
  if (error || !collab) return <ErrorState message={error || 'Collaboration not found.'} onRetry={() => load()} />;

  const isRecipient = collab.recipient_id === user.id;
  const partner = isRecipient
    ? { id: collab.requester_id, name: collab.requester_name, avatar: collab.requester_avatar, category: collab.requester_category }
    : { id: collab.recipient_id, name: collab.recipient_name, avatar: collab.recipient_avatar, category: collab.recipient_category };

  const chatUnlocked = collab.status === 'accepted' || collab.status === 'completed';

  return (
    <div className="flex-col gap-3">
      <Link to="/collaborations" className="inline-flex items-center gap-1 text-sm text-secondary" style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem', alignSelf: 'flex-start' }}>
        <ArrowLeft size={16} /> Back to collaborations
      </Link>

      <div className="collab-layout">
        {/* Info Column */}
        <aside className="flex-col gap-3">
          <div className="card flex-col gap-3">
            <div className="flex items-center justify-between gap-2">
              <CollabStatusBadge status={collab.status} />
              <span className="text-xs text-muted">{formatRelativeDate(collab.created_at)}</span>
            </div>
            <h1 style={{ fontSize: '1.35rem' }}>{collab.title}</h1>
            <p className="text-sm text-secondary" style={{ whiteSpace: 'pre-wrap' }}>{collab.message}</p>
            {collab.post_id && (
              <Link to={`/posts/${collab.post_id}`} className="text-xs">
                Linked post: {collab.post_title}
              </Link>
            )}
            <div className="divider" style={{ margin: '0.25rem 0' }} />
            <Link to={`/profile/${partner.id}`} className="flex items-center gap-2" style={{ color: 'inherit' }}>
              <Avatar src={partner.avatar} name={partner.name} />
              <div>
                <div className="font-semibold text-sm">{partner.name}</div>
                <div className="text-xs text-muted">{partner.category}</div>
              </div>
            </Link>

            {isParticipant && collab.status === 'pending' && isRecipient && (
              <div className="flex gap-2 mt-1">
                <button type="button" className="btn btn-success w-full" onClick={() => handleRespond('accept')}>
                  <Check size={16} /> Accept
                </button>
                <button type="button" className="btn btn-danger w-full" onClick={() => handleRespond('reject')}>
                  <X size={16} /> Reject
                </button>
              </div>
            )}

            {isParticipant && collab.status === 'accepted' && (
              <button type="button" className="btn btn-success w-full mt-1" onClick={handleComplete}>
                <CheckCircle2 size={16} /> Mark Completed
              </button>
            )}
          </div>

          {/* Ratings & Reviews Box */}
          <div className="card flex-col gap-3">
            <h3 className="flex items-center gap-2"><Star size={18} className="star-filled" /> Ratings & Reviews</h3>
            {collab.status !== 'completed' ? (
              <p className="text-sm text-muted flex items-center gap-2">
                <Lock size={15} /> Ratings unlock only after this collaboration is marked completed.
              </p>
            ) : (
              <>
                {collab.my_review ? (
                  <div className="notif-item" style={{ flexDirection: 'column', gap: '0.35rem' }}>
                    <div className="text-xs font-semibold text-secondary">Your rating for {partner.name}</div>
                    <RatingDisplay value={collab.my_review.rating} />
                    <p className="text-sm text-secondary">{collab.my_review.comment}</p>
                  </div>
                ) : isParticipant ? (
                  <form className="form-stack" onSubmit={handleReview}>
                    <div className="field">
                      <label>Rate {partner.name} (1–5)</label>
                      <RatingInput value={rating} onChange={setRating} />
                    </div>
                    <div className="field">
                      <label htmlFor="rv-comment">Review Comment</label>
                      <textarea id="rv-comment" className="textarea" style={{ minHeight: 80 }} placeholder="Share how the collaboration went…" value={comment} onChange={(e) => setComment(e.target.value)} required />
                    </div>
                    <button type="submit" className="btn btn-primary btn-sm" disabled={reviewing}>
                      {reviewing ? 'Submitting…' : 'Submit Review'}
                    </button>
                  </form>
                ) : null}

                {collab.partner_review && (
                  <div className="notif-item" style={{ flexDirection: 'column', gap: '0.35rem' }}>
                    <div className="text-xs font-semibold text-secondary">{partner.name} rated you</div>
                    <RatingDisplay value={collab.partner_review.rating} />
                    <p className="text-sm text-secondary">{collab.partner_review.comment}</p>
                  </div>
                )}
              </>
            )}
          </div>
        </aside>

        {/* Team Chat Column */}
        <section className="card" style={{ padding: '1rem' }}>
          <div className="card-header" style={{ padding: '0 0.25rem' }}>
            <h3>Team Chat</h3>
            {chatUnlocked ? (
              <span className="badge badge-verified">Live · Syncs automatically</span>
            ) : (
              <span className="badge badge-pending">Locked</span>
            )}
          </div>

          {!chatUnlocked ? (
            <div className="state-view" style={{ height: 340, justifyContent: 'center' }}>
              <Lock size={30} color="#a855f7" />
              <h3>Team chat unlocks on acceptance</h3>
              <p className="text-sm text-muted">
                {collab.status === 'rejected'
                  ? 'This collaboration request was declined.'
                  : 'Once the recipient accepts the request, both teammates can chat privately here.'}
              </p>
            </div>
          ) : (
            <div className="chat-box">
              <div className="chat-messages">
                {messages.length === 0 ? (
                  <div className="text-sm text-muted" style={{ margin: 'auto', textAlign: 'center' }}>
                    Say hello and kick off your project!
                  </div>
                ) : (
                  messages.map((m) => {
                    const mine = m.sender_id === user.id;
                    return (
                      <div key={m.id} className={`chat-bubble ${mine ? 'mine' : 'theirs'}`}>
                        {!mine && <div className="text-xs font-semibold" style={{ color: '#d8b4fe', marginBottom: 2 }}>{m.sender_name}</div>}
                        <div>{m.body}</div>
                        <div className="chat-meta">{formatRelativeDate(m.created_at)}</div>
                      </div>
                    );
                  })
                )}
                <div ref={endRef} />
              </div>
              {isParticipant && (
                <form className="chat-input-row" onSubmit={handleSend}>
                  <input
                    className="input"
                    type="text"
                    placeholder="Write a message to your teammate…"
                    value={chatText}
                    onChange={(e) => setChatText(e.target.value)}
                    maxLength={1500}
                  />
                  <button type="submit" className="btn btn-primary" disabled={sending || !chatText.trim()}>
                    <Send size={16} /> Send
                  </button>
                </form>
              )}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
