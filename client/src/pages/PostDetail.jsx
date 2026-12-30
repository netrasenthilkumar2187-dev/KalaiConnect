import React, { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, Calendar, CheckCircle2, Edit3, Handshake, MapPin, Send, Trash2 } from 'lucide-react';
import { apiFetch, CATEGORIES, formatRelativeDate } from '../api';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import Avatar from '../components/Avatar';
import { PostTypeBadge, VerifiedBadge } from '../components/Badge';
import { ProofViewer } from '../components/ProofViewer';
import Modal from '../components/Modal';
import { ErrorState, LoadingState } from '../components/StateViews';

export default function PostDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  const toast = useToast();

  const [post, setPost] = useState(null);
  const [applications, setApplications] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [applyOpen, setApplyOpen] = useState(false);
  const [collabOpen, setCollabOpen] = useState(false);
  const [editOpen, setEditOpen] = useState(false);

  const [applyForm, setApplyForm] = useState({ message: '', portfolio_link: '' });
  const [collabForm, setCollabForm] = useState({ title: '', message: '' });
  const [editForm, setEditForm] = useState({ title: '', description: '', category: CATEGORIES[0], skills_needed: '', location: '', compensation: '', deadline: '', status: 'open', external_link: '' });
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const data = await apiFetch(`/api/posts/${id}`);
      setPost(data.post);
      setApplications(data.applications || []);
      setCollabForm({ title: `Collab: ${data.post.title}`.slice(0, 120), message: '' });
      setEditForm({
        title: data.post.title,
        description: data.post.description,
        category: data.post.category,
        skills_needed: data.post.skills_needed || '',
        location: data.post.location || '',
        compensation: data.post.compensation || '',
        deadline: data.post.deadline || '',
        status: data.post.status,
        external_link: data.post.external_link || '',
      });
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    load();
  }, [load]);

  const isOwner = user && post && user.id === post.user_id;
  const canManage = isOwner || user?.role === 'admin';

  const handleApply = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      await apiFetch(`/api/posts/${id}/apply`, { method: 'POST', body: applyForm });
      toast.success('Application submitted!');
      setApplyOpen(false);
      setApplyForm({ message: '', portfolio_link: '' });
      load();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setBusy(false);
    }
  };

  const handleAppStatus = async (appId, status) => {
    try {
      await apiFetch(`/api/posts/${id}/applications/${appId}`, { method: 'PUT', body: { status } });
      toast.success(`Application marked ${status}.`);
      load();
    } catch (err) {
      toast.error(err.message);
    }
  };

  const handleCollab = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      const res = await apiFetch('/api/collaborations', {
        method: 'POST',
        body: {
          recipient_id: post.user_id,
          post_id: post.id,
          title: collabForm.title.trim(),
          message: collabForm.message.trim(),
        },
      });
      toast.success('Collaboration request sent!');
      setCollabOpen(false);
      navigate(`/collaborations/${res.collaboration.id}`);
    } catch (err) {
      toast.error(err.message);
    } finally {
      setBusy(false);
    }
  };

  const handleUpdate = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      await apiFetch(`/api/posts/${id}`, { method: 'PUT', body: editForm });
      toast.success('Post updated!');
      setEditOpen(false);
      load();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setBusy(false);
    }
  };

  const handleDelete = async () => {
    if (!window.confirm('Delete this post permanently?')) return;
    try {
      await apiFetch(`/api/posts/${id}`, { method: 'DELETE' });
      toast.success('Post deleted.');
      navigate('/posts');
    } catch (err) {
      toast.error(err.message);
    }
  };

  if (loading) return <LoadingState message="Loading post…" />;
  if (error || !post) return <ErrorState message={error || 'Post not found.'} onRetry={load} />;

  return (
    <div className="flex-col gap-4" style={{ maxWidth: 920, margin: '0 auto' }}>
      <Link to={`/posts?type=${post.type}`} className="inline-flex items-center gap-1 text-sm text-secondary" style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem', alignSelf: 'flex-start' }}>
        <ArrowLeft size={16} /> Back to feed
      </Link>

      <article className="card flex-col gap-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <PostTypeBadge type={post.type} />
            <span className="badge badge-neutral">{post.category}</span>
            <span className={`badge ${post.status === 'open' ? 'badge-verified' : 'badge-danger'}`}>
              {post.status === 'open' ? 'Open' : 'Closed'}
            </span>
          </div>
          {canManage && (
            <div className="flex gap-2">
              <button type="button" className="btn btn-ghost btn-sm" onClick={() => setEditOpen(true)}>
                <Edit3 size={14} /> Edit
              </button>
              <button type="button" className="btn btn-danger btn-sm" onClick={handleDelete}>
                <Trash2 size={14} /> Delete
              </button>
            </div>
          )}
        </div>

        <h1 style={{ fontSize: 'clamp(1.6rem, 3vw, 2.2rem)' }}>{post.title}</h1>

        <Link to={`/profile/${post.user_id}`} className="flex items-center gap-2" style={{ color: 'inherit', alignSelf: 'flex-start' }}>
          <Avatar src={post.author_avatar} name={post.author_name} />
          <div>
            <div className="font-semibold flex items-center gap-1">
              {post.author_name}
              {post.author_verified && <VerifiedBadge />}
            </div>
            <div className="text-xs text-muted">{post.author_headline || post.author_category} · {formatRelativeDate(post.created_at)}</div>
          </div>
        </Link>

        {(post.proof_url || post.external_link) && (
          <div className="mt-1">
            <ProofViewer proofUrl={post.proof_url} proofType={post.proof_type} externalLink={post.external_link} title={post.title} />
          </div>
        )}

        <p className="text-secondary" style={{ whiteSpace: 'pre-wrap', fontSize: '1rem' }}>{post.description}</p>

        <div className="flex flex-wrap gap-2">
          {post.location && <span className="badge badge-neutral"><MapPin size={12} /> {post.location}</span>}
          {post.deadline && <span className="badge badge-neutral"><Calendar size={12} /> Target: {post.deadline}</span>}
          {post.compensation && <span className="badge badge-purple">{post.compensation}</span>}
        </div>

        {post.skills_needed && (
          <div>
            <div className="text-xs text-muted mb-2 font-semibold">SKILLS INVOLVED / NEEDED</div>
            <div className="flex flex-wrap gap-1">
              {post.skills_needed.split(',').map((s) => s.trim()).filter(Boolean).map((s) => (
                <span key={s} className="badge badge-purple">{s}</span>
              ))}
            </div>
          </div>
        )}

        {!isOwner && (
          <>
            <div className="divider" style={{ margin: '0.4rem 0' }} />
            <div className="flex flex-wrap items-center gap-2">
              {post.type === 'opportunity' && (
                post.my_application ? (
                  <span className="badge badge-verified" style={{ padding: '0.45rem 0.9rem', fontSize: '0.85rem' }}>
                    <CheckCircle2 size={15} /> Applied · Status: {post.my_application.status}
                  </span>
                ) : post.status === 'open' ? (
                  <button
                    type="button"
                    className="btn btn-primary"
                    onClick={() => (user ? setApplyOpen(true) : navigate('/login'))}
                  >
                    <Send size={15} /> Apply to Opportunity
                  </button>
                ) : null
              )}
              <button
                type="button"
                className={post.type === 'opportunity' ? 'btn btn-secondary' : 'btn btn-primary'}
                onClick={() => (user ? setCollabOpen(true) : navigate('/login'))}
              >
                <Handshake size={16} /> Request Collaboration
              </button>
            </div>
          </>
        )}
      </article>

      {/* Applicants list for owner/admin on Opportunity posts */}
      {canManage && post.type === 'opportunity' && (
        <section className="card">
          <div className="card-header">
            <h2 style={{ fontSize: '1.2rem' }}>Applications ({applications.length})</h2>
          </div>
          {applications.length === 0 ? (
            <p className="text-sm text-muted">No applications yet.</p>
          ) : (
            <div className="flex-col gap-3">
              {applications.map((app) => (
                <div key={app.id} className="notif-item" style={{ flexDirection: 'column', gap: '0.6rem' }}>
                  <div className="flex flex-wrap items-center justify-between w-full gap-2">
                    <Link to={`/profile/${app.applicant_id}`} className="flex items-center gap-2" style={{ color: 'inherit' }}>
                      <Avatar src={app.applicant_avatar} name={app.applicant_name} size="sm" />
                      <div>
                        <div className="font-semibold flex items-center gap-1">
                          {app.applicant_name}
                          {app.applicant_verified && <VerifiedBadge />}
                        </div>
                        <div className="text-xs text-muted">{app.applicant_headline || app.applicant_category} · {formatRelativeDate(app.created_at)}</div>
                      </div>
                    </Link>
                    <span className={`badge ${app.status === 'accepted' ? 'badge-verified' : app.status === 'shortlisted' ? 'badge-info' : app.status === 'declined' ? 'badge-danger' : 'badge-pending'}`}>
                      {app.status}
                    </span>
                  </div>
                  <p className="text-sm text-secondary">{app.message}</p>
                  {app.portfolio_link && (
                    <a href={app.portfolio_link} target="_blank" rel="noreferrer" className="text-xs">{app.portfolio_link}</a>
                  )}
                  <div className="flex flex-wrap gap-2">
                    {['shortlisted', 'accepted', 'declined'].map((st) => (
                      <button
                        key={st}
                        type="button"
                        disabled={app.status === st}
                        className={`btn btn-sm ${st === 'accepted' ? 'btn-success' : st === 'declined' ? 'btn-danger' : 'btn-secondary'}`}
                        onClick={() => handleAppStatus(app.id, st)}
                      >
                        Mark {st}
                      </button>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      )}

      {/* Apply Modal */}
      <Modal open={applyOpen} onClose={() => setApplyOpen(false)} title="Apply to Opportunity">
        <form className="form-stack" onSubmit={handleApply}>
          <div className="field">
            <label htmlFor="ap-msg">Cover Note</label>
            <textarea id="ap-msg" className="textarea" placeholder="Why are you a great fit for this opportunity?" value={applyForm.message} onChange={(e) => setApplyForm((f) => ({ ...f, message: e.target.value }))} required />
          </div>
          <div className="field">
            <label htmlFor="ap-link">Relevant Proof / Portfolio Link (optional)</label>
            <input id="ap-link" className="input" type="url" placeholder="https://..." value={applyForm.portfolio_link} onChange={(e) => setApplyForm((f) => ({ ...f, portfolio_link: e.target.value }))} />
          </div>
          <div className="flex gap-2" style={{ justifyContent: 'flex-end' }}>
            <button type="button" className="btn btn-ghost" onClick={() => setApplyOpen(false)}>Cancel</button>
            <button type="submit" className="btn btn-primary" disabled={busy}>{busy ? 'Submitting…' : 'Submit Application'}</button>
          </div>
        </form>
      </Modal>

      {/* Collab Request Modal */}
      <Modal open={collabOpen} onClose={() => setCollabOpen(false)} title={`Collaborate with ${post.author_name}`}>
        <form className="form-stack" onSubmit={handleCollab}>
          <div className="field">
            <label htmlFor="pc-title">Collaboration Title</label>
            <input id="pc-title" className="input" value={collabForm.title} onChange={(e) => setCollabForm((f) => ({ ...f, title: e.target.value }))} required />
          </div>
          <div className="field">
            <label htmlFor="pc-msg">Message</label>
            <textarea id="pc-msg" className="textarea" placeholder="Introduce your skill and how you want to contribute…" value={collabForm.message} onChange={(e) => setCollabForm((f) => ({ ...f, message: e.target.value }))} required />
          </div>
          <div className="flex gap-2" style={{ justifyContent: 'flex-end' }}>
            <button type="button" className="btn btn-ghost" onClick={() => setCollabOpen(false)}>Cancel</button>
            <button type="submit" className="btn btn-primary" disabled={busy}>{busy ? 'Sending…' : 'Send Request'}</button>
          </div>
        </form>
      </Modal>

      {/* Edit Post Modal */}
      <Modal open={editOpen} onClose={() => setEditOpen(false)} title="Edit Post">
        <form className="form-stack" onSubmit={handleUpdate}>
          <div className="field">
            <label htmlFor="ep-title">Title</label>
            <input id="ep-title" className="input" value={editForm.title} onChange={(e) => setEditForm((f) => ({ ...f, title: e.target.value }))} required />
          </div>
          <div className="field">
            <label htmlFor="ep-desc">Description</label>
            <textarea id="ep-desc" className="textarea" value={editForm.description} onChange={(e) => setEditForm((f) => ({ ...f, description: e.target.value }))} required />
          </div>
          <div className="form-row">
            <div className="field">
              <label htmlFor="ep-cat">Category</label>
              <select id="ep-cat" className="select" value={editForm.category} onChange={(e) => setEditForm((f) => ({ ...f, category: e.target.value }))}>
                {CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
              </select>
            </div>
            <div className="field">
              <label htmlFor="ep-status">Status</label>
              <select id="ep-status" className="select" value={editForm.status} onChange={(e) => setEditForm((f) => ({ ...f, status: e.target.value }))}>
                <option value="open">Open</option>
                <option value="closed">Closed</option>
              </select>
            </div>
          </div>
          <div className="form-row">
            <div className="field">
              <label htmlFor="ep-skills">Skills Needed</label>
              <input id="ep-skills" className="input" value={editForm.skills_needed} onChange={(e) => setEditForm((f) => ({ ...f, skills_needed: e.target.value }))} />
            </div>
            <div className="field">
              <label htmlFor="ep-loc">Location</label>
              <input id="ep-loc" className="input" value={editForm.location} onChange={(e) => setEditForm((f) => ({ ...f, location: e.target.value }))} />
            </div>
          </div>
          <div className="flex gap-2" style={{ justifyContent: 'flex-end' }}>
            <button type="button" className="btn btn-ghost" onClick={() => setEditOpen(false)}>Cancel</button>
            <button type="submit" className="btn btn-primary" disabled={busy}>{busy ? 'Saving…' : 'Save Changes'}</button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
