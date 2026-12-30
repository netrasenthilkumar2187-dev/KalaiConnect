import React, { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { Briefcase, Calendar, Lightbulb, MapPin, Plus, Search, Users } from 'lucide-react';
import { apiFetch, CATEGORIES, formatRelativeDate } from '../api';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import Avatar from '../components/Avatar';
import { PostTypeBadge, VerifiedBadge } from '../components/Badge';
import { ProofViewer } from '../components/ProofViewer';
import Modal from '../components/Modal';
import { EmptyState, ErrorState, LoadingState } from '../components/StateViews';

const TYPE_TABS = [
  { key: 'all', label: 'All', icon: Lightbulb },
  { key: 'idea', label: 'Idea Posts', icon: Lightbulb },
  { key: 'opportunity', label: 'Opportunities', icon: Briefcase },
  { key: 'wanted', label: 'Wanted', icon: Users },
];

export default function PostsFeed() {
  const { user } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();

  const initialType = searchParams.get('type') || 'all';
  const [type, setType] = useState(TYPE_TABS.some((t) => t.key === initialType) ? initialType : 'all');
  const [category, setCategory] = useState('All');
  const [q, setQ] = useState('');
  const [posts, setPosts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [createOpen, setCreateOpen] = useState(Boolean(searchParams.get('new')));
  const [form, setForm] = useState({
    type: ['idea', 'opportunity', 'wanted'].includes(searchParams.get('new')) ? searchParams.get('new') : 'idea',
    title: '',
    description: '',
    category: user?.category || CATEGORIES[0],
    skills_needed: '',
    location: '',
    compensation: '',
    deadline: '',
    external_link: '',
  });
  const [proofFile, setProofFile] = useState(null);
  const [submitting, setSubmitting] = useState(false);

  const loadPosts = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const params = new URLSearchParams();
      if (type !== 'all') params.set('type', type);
      if (category !== 'All') params.set('category', category);
      if (q.trim()) params.set('q', q.trim());
      const data = await apiFetch(`/api/posts?${params.toString()}`);
      setPosts(data.posts || []);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [type, category, q]);

  useEffect(() => {
    const timer = window.setTimeout(loadPosts, 150);
    return () => window.clearTimeout(timer);
  }, [loadPosts]);

  const switchType = (nextType) => {
    setType(nextType);
    const next = new URLSearchParams();
    if (nextType !== 'all') next.set('type', nextType);
    setSearchParams(next, { replace: true });
  };

  const openCreate = (defaultType = type === 'all' ? 'idea' : type) => {
    if (!user) {
      toast.info('Please sign in to create a post.');
      return navigate('/login');
    }
    setForm((prev) => ({ ...prev, type: defaultType, category: user.category || CATEGORIES[0] }));
    setCreateOpen(true);
  };

  const handleCreate = async (e) => {
    e.preventDefault();
    if (form.title.trim().length < 4) return toast.error('Title must be at least 4 characters.');
    if (form.description.trim().length < 10) return toast.error('Description must be at least 10 characters.');

    setSubmitting(true);
    try {
      const fd = new FormData();
      Object.entries(form).forEach(([k, v]) => fd.append(k, String(v).trim()));
      if (proofFile) fd.append('proof', proofFile);

      const res = await apiFetch('/api/posts', { method: 'POST', body: fd });
      toast.success('Post published!');
      setCreateOpen(false);
      setProofFile(null);
      setForm({
        type: 'idea', title: '', description: '', category: user?.category || CATEGORIES[0],
        skills_needed: '', location: '', compensation: '', deadline: '', external_link: '',
      });
      navigate(`/posts/${res.post.id}`);
    } catch (err) {
      toast.error(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div>
      <div className="page-head">
        <div>
          <h1>Explore Feed</h1>
          <p>Pitch ideas with proof, apply to open opportunities, or answer Wanted skill posts.</p>
        </div>
        <button type="button" className="btn btn-primary" onClick={() => openCreate()}>
          <Plus size={16} /> New Post
        </button>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 mb-3">
        <div className="tabs" role="tablist">
          {TYPE_TABS.map(({ key, label, icon: Icon }) => (
            <button
              key={key}
              type="button"
              role="tab"
              aria-selected={type === key}
              className={`tab-btn ${type === key ? 'active' : ''}`}
              onClick={() => switchType(key)}
            >
              <Icon size={15} /> {label}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap gap-2" style={{ flex: '1 1 320px', maxWidth: 480 }}>
          <div style={{ position: 'relative', flex: 1 }}>
            <Search size={15} color="#9388b2" style={{ position: 'absolute', left: 11, top: '50%', transform: 'translateY(-50%)' }} />
            <input
              className="input"
              style={{ paddingLeft: 34 }}
              placeholder="Search title, skill, creator…"
              value={q}
              onChange={(e) => setQ(e.target.value)}
            />
          </div>
          <select className="select" style={{ width: 'auto', minWidth: 150 }} value={category} onChange={(e) => setCategory(e.target.value)}>
            <option value="All">All Categories</option>
            {CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
          </select>
        </div>
      </div>

      {loading ? (
        <LoadingState message="Loading posts…" />
      ) : error ? (
        <ErrorState message={error} onRetry={loadPosts} />
      ) : posts.length === 0 ? (
        <EmptyState
          title="No posts match your filter"
          description="Be the first to share an idea, open opportunity, or Wanted skill request!"
          action={<button type="button" className="btn btn-primary btn-sm" onClick={() => openCreate()}>Create Post</button>}
        />
      ) : (
        <div className="grid-3">
          {posts.map((post) => (
            <Link key={post.id} to={`/posts/${post.id}`} className="card card-interactive flex-col gap-2" style={{ color: 'inherit' }}>
              {(post.proof_url || post.external_link) && (
                <ProofViewer proofUrl={post.proof_url} proofType={post.proof_type} externalLink="" title={post.title} compact />
              )}
              <div className="flex items-center justify-between gap-2 mt-1">
                <PostTypeBadge type={post.type} />
                <span className="badge badge-neutral">{post.category}</span>
              </div>
              <h3 className="clamp-2">{post.title}</h3>
              <p className="text-sm text-secondary clamp-3">{post.description}</p>

              {(post.location || post.compensation || post.deadline) && (
                <div className="flex flex-wrap gap-2 text-xs text-muted">
                  {post.location && <span className="flex items-center gap-1"><MapPin size={12} /> {post.location}</span>}
                  {post.deadline && <span className="flex items-center gap-1"><Calendar size={12} /> Due {post.deadline}</span>}
                  {post.compensation && <span className="badge badge-purple">{post.compensation}</span>}
                </div>
              )}

              <div className="flex items-center justify-between" style={{ marginTop: 'auto', paddingTop: '0.6rem', borderTop: '1px solid var(--border)' }}>
                <div className="flex items-center gap-2" style={{ minWidth: 0 }}>
                  <Avatar src={post.author_avatar} name={post.author_name} size="sm" />
                  <div style={{ minWidth: 0 }}>
                    <div className="text-xs font-semibold flex items-center gap-1" style={{ whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                      {post.author_name}
                      {post.author_verified && <VerifiedBadge label="" />}
                    </div>
                    <div className="text-xs text-muted">{formatRelativeDate(post.created_at)}</div>
                  </div>
                </div>
                {post.type === 'opportunity' && (
                  <span className="text-xs text-muted">{post.application_count} applied</span>
                )}
              </div>
            </Link>
          ))}
        </div>
      )}

      <Modal open={createOpen} onClose={() => setCreateOpen(false)} title="Create a New Post" maxWidth={620}>
        <form className="form-stack" onSubmit={handleCreate}>
          <div className="form-row">
            <div className="field">
              <label htmlFor="np-type">Post Type</label>
              <select id="np-type" className="select" value={form.type} onChange={(e) => setForm((f) => ({ ...f, type: e.target.value }))}>
                <option value="idea">Idea Post (with proof)</option>
                <option value="opportunity">Opportunity (accepts applications)</option>
                <option value="wanted">Wanted (looking for specific skill)</option>
              </select>
            </div>
            <div className="field">
              <label htmlFor="np-cat">Category</label>
              <select id="np-cat" className="select" value={form.category} onChange={(e) => setForm((f) => ({ ...f, category: e.target.value }))}>
                {CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
              </select>
            </div>
          </div>

          <div className="field">
            <label htmlFor="np-title">Title</label>
            <input id="np-title" className="input" placeholder="Give your post a clear, exciting title" value={form.title} onChange={(e) => setForm((f) => ({ ...f, title: e.target.value }))} required />
          </div>

          <div className="field">
            <label htmlFor="np-desc">Description</label>
            <textarea id="np-desc" className="textarea" style={{ minHeight: 115 }} placeholder="Share context, vision, scope, and what kind of talent you hope to connect with…" value={form.description} onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))} required />
          </div>

          <div className="form-row">
            <div className="field">
              <label htmlFor="np-skills">Skills Needed / Involved</label>
              <input id="np-skills" className="input" placeholder="e.g. Mixing, Illustration, Pottery" value={form.skills_needed} onChange={(e) => setForm((f) => ({ ...f, skills_needed: e.target.value }))} />
            </div>
            <div className="field">
              <label htmlFor="np-loc">Location / Remote</label>
              <input id="np-loc" className="input" placeholder="e.g. Remote or Chennai" value={form.location} onChange={(e) => setForm((f) => ({ ...f, location: e.target.value }))} />
            </div>
          </div>

          {(form.type === 'opportunity' || form.type === 'wanted') && (
            <div className="form-row">
              <div className="field">
                <label htmlFor="np-comp">Compensation / Exchange</label>
                <input id="np-comp" className="input" placeholder="e.g. ₹15,000, Equity, Collab credit" value={form.compensation} onChange={(e) => setForm((f) => ({ ...f, compensation: e.target.value }))} />
              </div>
              <div className="field">
                <label htmlFor="np-dl">Target Date / Deadline</label>
                <input id="np-dl" className="input" type="date" value={form.deadline} onChange={(e) => setForm((f) => ({ ...f, deadline: e.target.value }))} />
              </div>
            </div>
          )}

          <div className="field">
            <label htmlFor="np-file">Attach Proof (Image 5MB, PDF 10MB, Video 25MB)</label>
            <input id="np-file" className="input" type="file" accept="image/*,application/pdf,video/mp4,video/webm,video/quicktime" onChange={(e) => setProofFile(e.target.files?.[0] || null)} />
          </div>

          <div className="field">
            <label htmlFor="np-link">Or Proof / Reference Link (https://...)</label>
            <input id="np-link" className="input" type="url" placeholder="https://..." value={form.external_link} onChange={(e) => setForm((f) => ({ ...f, external_link: e.target.value }))} />
          </div>

          <div className="flex gap-2" style={{ justifyContent: 'flex-end' }}>
            <button type="button" className="btn btn-ghost" onClick={() => setCreateOpen(false)}>Cancel</button>
            <button type="submit" className="btn btn-primary" disabled={submitting}>{submitting ? 'Publishing…' : 'Publish Post'}</button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
