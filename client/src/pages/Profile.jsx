import React, { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  BadgeCheck, Camera, Edit3, Handshake, MapPin, Plus, Send, Star, Trash2, Upload,
} from 'lucide-react';
import { apiFetch, CATEGORIES, formatRelativeDate } from '../api';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import Avatar from '../components/Avatar';
import { AvailabilityBadge, PostTypeBadge, SkillStatusBadge, VerifiedBadge } from '../components/Badge';
import { ProofViewer } from '../components/ProofViewer';
import { RatingDisplay } from '../components/RatingStars';
import Modal from '../components/Modal';
import { ErrorState, LoadingState } from '../components/StateViews';

export default function Profile() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user: currentUser, refreshMe } = useAuth();
  const toast = useToast();

  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [editOpen, setEditOpen] = useState(false);
  const [skillOpen, setSkillOpen] = useState(false);
  const [portfolioOpen, setPortfolioOpen] = useState(false);
  const [collabOpen, setCollabOpen] = useState(false);

  const [editForm, setEditForm] = useState({ name: '', headline: '', bio: '', location: '', category: CATEGORIES[0], availability: 'open_to_collab' });
  const [skillForm, setSkillForm] = useState({ name: '', level: 'Intermediate', proof_link: '', requestVerification: true });
  const [skillFile, setSkillFile] = useState(null);
  const [portForm, setPortForm] = useState({ title: '', description: '', category: CATEGORIES[0], external_link: '' });
  const [portFile, setPortFile] = useState(null);
  const [collabForm, setCollabForm] = useState({ title: '', message: '' });
  const [busy, setBusy] = useState(false);

  const loadProfile = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await apiFetch(`/api/users/${id}`);
      setData(res);
      setEditForm({
        name: res.user.name,
        headline: res.user.headline || '',
        bio: res.user.bio || '',
        location: res.user.location || '',
        category: res.user.category || CATEGORIES[0],
        availability: res.user.availability || 'available',
      });
      setPortForm((prev) => ({ ...prev, category: res.user.category || CATEGORIES[0] }));
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    loadProfile();
  }, [loadProfile]);

  const isOwner = currentUser && data && currentUser.id === data.user.id;

  const handleAvatarChange = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const fd = new FormData();
    fd.append('avatar', file);
    try {
      await apiFetch('/api/users/me/avatar', { method: 'POST', body: fd });
      toast.success('Profile photo updated!');
      await Promise.all([loadProfile(), refreshMe()]);
    } catch (err) {
      toast.error(err.message);
    }
  };

  const handleSaveProfile = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      await apiFetch('/api/users/me/profile', { method: 'PUT', body: editForm });
      toast.success('Profile saved.');
      setEditOpen(false);
      await Promise.all([loadProfile(), refreshMe()]);
    } catch (err) {
      toast.error(err.message);
    } finally {
      setBusy(false);
    }
  };

  const handleAddSkill = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      const fd = new FormData();
      fd.append('name', skillForm.name.trim());
      fd.append('level', skillForm.level);
      fd.append('proof_link', skillForm.proof_link.trim());
      fd.append('requestVerification', String(skillForm.requestVerification));
      if (skillFile) fd.append('proof', skillFile);
      await apiFetch('/api/users/me/skills', { method: 'POST', body: fd });
      toast.success(skillForm.requestVerification ? 'Skill added & sent for admin verification!' : 'Skill added!');
      setSkillForm({ name: '', level: 'Intermediate', proof_link: '', requestVerification: true });
      setSkillFile(null);
      setSkillOpen(false);
      loadProfile();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setBusy(false);
    }
  };

  const handleRequestVerify = async (skillId) => {
    try {
      await apiFetch(`/api/users/me/skills/${skillId}/request-verification`, { method: 'POST', body: new FormData() });
      toast.success('Verification request sent to admins!');
      loadProfile();
    } catch (err) {
      toast.error(err.message);
    }
  };

  const handleDeleteSkill = async (skillId) => {
    try {
      await apiFetch(`/api/users/me/skills/${skillId}`, { method: 'DELETE' });
      toast.success('Skill removed.');
      loadProfile();
    } catch (err) {
      toast.error(err.message);
    }
  };

  const handleAddPortfolio = async (e) => {
    e.preventDefault();
    if (!portFile && !portForm.external_link.trim()) {
      return toast.error('Attach an image/PDF/video proof file or enter a valid link.');
    }
    setBusy(true);
    try {
      const fd = new FormData();
      fd.append('title', portForm.title.trim());
      fd.append('description', portForm.description.trim());
      fd.append('category', portForm.category);
      fd.append('external_link', portForm.external_link.trim());
      if (portFile) fd.append('proof', portFile);
      await apiFetch('/api/users/me/portfolio', { method: 'POST', body: fd });
      toast.success('Portfolio proof added!');
      setPortForm({ title: '', description: '', category: data.user.category, external_link: '' });
      setPortFile(null);
      setPortfolioOpen(false);
      loadProfile();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setBusy(false);
    }
  };

  const handleDeletePortfolio = async (itemId) => {
    try {
      await apiFetch(`/api/users/me/portfolio/${itemId}`, { method: 'DELETE' });
      toast.success('Portfolio item removed.');
      loadProfile();
    } catch (err) {
      toast.error(err.message);
    }
  };

  const handleSendCollab = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      const res = await apiFetch('/api/collaborations', {
        method: 'POST',
        body: {
          recipient_id: data.user.id,
          title: collabForm.title.trim(),
          message: collabForm.message.trim(),
        },
      });
      toast.success('Collaboration request sent!');
      setCollabOpen(false);
      setCollabForm({ title: '', message: '' });
      navigate(`/collaborations/${res.collaboration.id}`);
    } catch (err) {
      toast.error(err.message);
    } finally {
      setBusy(false);
    }
  };

  if (loading) return <LoadingState message="Loading profile…" />;
  if (error || !data) return <ErrorState message={error || 'Profile not found.'} onRetry={loadProfile} />;

  const { user: profile, skills, portfolio, posts, reviews } = data;

  return (
    <div className="profile-layout">
      {/* Sidebar */}
      <aside className="card flex-col gap-3">
        <div className="flex-col items-center gap-2" style={{ textAlign: 'center' }}>
          <div style={{ position: 'relative' }}>
            <Avatar src={profile.avatar_url} name={profile.name} size="xl" />
            {isOwner && (
              <label
                htmlFor="avatar-upload-input"
                title="Change profile photo"
                style={{
                  position: 'absolute', bottom: 2, right: 2, width: 32, height: 32, borderRadius: '50%',
                  background: '#7c3aed', color: '#fff', display: 'grid', placeItems: 'center',
                  cursor: 'pointer', border: '2px solid #0b0814',
                }}
              >
                <Camera size={15} />
                <input id="avatar-upload-input" type="file" accept="image/*" hidden onChange={handleAvatarChange} />
              </label>
            )}
          </div>
          <div>
            <h1 style={{ fontSize: '1.45rem' }}>{profile.name}</h1>
            <p className="text-sm text-secondary mt-1">{profile.headline || profile.category}</p>
          </div>
          <div className="flex flex-wrap gap-1" style={{ justifyContent: 'center' }}>
            {profile.is_verified && <VerifiedBadge label={`${profile.verified_skills_count} Verified`} />}
            <AvailabilityBadge status={profile.availability} />
            <span className="badge badge-neutral">{profile.category}</span>
          </div>
        </div>

        <div className="divider" style={{ margin: '0.25rem 0' }} />

        <div className="flex-col gap-2 text-sm">
          {profile.location && (
            <div className="flex items-center gap-2 text-secondary">
              <MapPin size={15} color="#c084fc" /> {profile.location}
            </div>
          )}
          <div className="flex items-center justify-between">
            <span className="text-muted">Rating</span>
            <RatingDisplay value={profile.avg_rating} count={profile.rating_count} />
          </div>
          <div className="flex items-center justify-between">
            <span className="text-muted">Completed Collabs</span>
            <strong>{profile.completed_collabs || 0}</strong>
          </div>
        </div>

        {profile.bio && (
          <>
            <div className="divider" style={{ margin: '0.25rem 0' }} />
            <p className="text-sm text-secondary" style={{ whiteSpace: 'pre-wrap' }}>{profile.bio}</p>
          </>
        )}

        <div className="flex-col gap-2 mt-1">
          {isOwner ? (
            <button type="button" className="btn btn-secondary w-full" onClick={() => setEditOpen(true)}>
              <Edit3 size={16} /> Edit Profile
            </button>
          ) : currentUser ? (
            <button type="button" className="btn btn-primary w-full" onClick={() => setCollabOpen(true)}>
              <Handshake size={16} /> Request Collaboration
            </button>
          ) : (
            <Link to="/login" className="btn btn-primary w-full">
              <Handshake size={16} /> Sign in to Collaborate
            </Link>
          )}
        </div>
      </aside>

      {/* Main Content */}
      <div className="flex-col gap-4">
        {/* Skills */}
        <section className="card">
          <div className="card-header">
            <h2 style={{ fontSize: '1.2rem' }} className="flex items-center gap-2">
              <BadgeCheck size={19} color="#c084fc" /> Skills & Verification
            </h2>
            {isOwner && (
              <button type="button" className="btn btn-secondary btn-sm" onClick={() => setSkillOpen(true)}>
                <Plus size={15} /> Add Skill
              </button>
            )}
          </div>
          {skills.length === 0 ? (
            <p className="text-sm text-muted">No skills added yet.</p>
          ) : (
            <div className="flex-col gap-2">
              {skills.map((s) => (
                <div key={s.id} className="notif-item" style={{ alignItems: 'center' }}>
                  <div className="flex-col gap-1" style={{ minWidth: 0 }}>
                    <div className="flex flex-wrap items-center gap-2">
                      <strong>{s.name}</strong>
                      <span className="badge badge-neutral">{s.level}</span>
                      <SkillStatusBadge status={s.verification_status} />
                    </div>
                    {s.proof_url && (
                      <div className="text-xs text-muted">
                        Proof:{' '}
                        <a href={s.proof_url} target="_blank" rel="noreferrer">View attached proof ({s.proof_type || 'link'})</a>
                      </div>
                    )}
                    {s.verification_note && (
                      <div className="text-xs text-secondary">Admin note: {s.verification_note}</div>
                    )}
                  </div>
                  {isOwner && (
                    <div className="flex items-center gap-2">
                      {(s.verification_status === 'unverified' || s.verification_status === 'rejected') && (
                        <button type="button" className="btn btn-ghost btn-sm" onClick={() => handleRequestVerify(s.id)}>
                          Request Verification
                        </button>
                      )}
                      <button type="button" className="icon-btn" onClick={() => handleDeleteSkill(s.id)} aria-label={`Delete ${s.name}`}>
                        <Trash2 size={15} />
                      </button>
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </section>

        {/* Portfolio & Proof */}
        <section className="card">
          <div className="card-header">
            <h2 style={{ fontSize: '1.2rem' }} className="flex items-center gap-2">
              <Upload size={19} color="#c084fc" /> Portfolio & Proof
            </h2>
            {isOwner && (
              <button type="button" className="btn btn-secondary btn-sm" onClick={() => setPortfolioOpen(true)}>
                <Plus size={15} /> Add Proof
              </button>
            )}
          </div>
          {portfolio.length === 0 ? (
            <p className="text-sm text-muted">No portfolio proof uploaded yet.</p>
          ) : (
            <div className="grid-2">
              {portfolio.map((item) => (
                <div key={item.id} className="card flex-col gap-2" style={{ padding: '1rem', background: 'rgba(12, 8, 22, 0.72)' }}>
                  <ProofViewer proofUrl={item.proof_url} proofType={item.proof_type} externalLink={item.external_link} title={item.title} />
                  <div className="flex items-start justify-between gap-2 mt-1">
                    <div>
                      <h4>{item.title}</h4>
                      <span className="badge badge-neutral mt-1">{item.category}</span>
                    </div>
                    {isOwner && (
                      <button type="button" className="icon-btn" onClick={() => handleDeletePortfolio(item.id)} aria-label={`Delete ${item.title}`}>
                        <Trash2 size={15} />
                      </button>
                    )}
                  </div>
                  {item.description && <p className="text-sm text-secondary">{item.description}</p>}
                </div>
              ))}
            </div>
          )}
        </section>

        {/* Posts by user */}
        {posts.length > 0 && (
          <section className="card">
            <div className="card-header">
              <h2 style={{ fontSize: '1.2rem' }}>Posts by {profile.name.split(' ')[0]}</h2>
            </div>
            <div className="grid-2">
              {posts.map((p) => (
                <Link key={p.id} to={`/posts/${p.id}`} className="card card-interactive flex-col gap-2" style={{ padding: '1rem', color: 'inherit' }}>
                  <div className="flex items-center justify-between gap-2">
                    <PostTypeBadge type={p.type} />
                    <span className="text-xs text-muted">{formatRelativeDate(p.created_at)}</span>
                  </div>
                  <h4>{p.title}</h4>
                  <p className="text-xs text-secondary clamp-2">{p.description}</p>
                </Link>
              ))}
            </div>
          </section>
        )}

        {/* Ratings & Reviews */}
        <section className="card">
          <div className="card-header">
            <h2 style={{ fontSize: '1.2rem' }} className="flex items-center gap-2">
              <Star size={19} className="star-filled" /> Ratings & Reviews
            </h2>
            <RatingDisplay value={profile.avg_rating} count={profile.rating_count} />
          </div>
          {reviews.length === 0 ? (
            <p className="text-sm text-muted">Reviews appear here after collaborations are marked complete.</p>
          ) : (
            <div className="flex-col gap-2">
              {reviews.map((r) => (
                <div key={r.id} className="notif-item" style={{ flexDirection: 'column', gap: '0.5rem' }}>
                  <div className="flex items-center justify-between w-full flex-wrap gap-2">
                    <Link to={`/profile/${r.reviewer_id}`} className="flex items-center gap-2" style={{ color: 'inherit' }}>
                      <Avatar src={r.reviewer_avatar} name={r.reviewer_name} size="sm" />
                      <div>
                        <div className="font-semibold text-sm">{r.reviewer_name}</div>
                        <div className="text-xs text-muted">Project: {r.collaboration_title}</div>
                      </div>
                    </Link>
                    <RatingDisplay value={r.rating} />
                  </div>
                  <p className="text-sm text-secondary">{r.comment}</p>
                  <span className="text-xs text-muted">{formatRelativeDate(r.created_at)}</span>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>

      {/* Edit Profile Modal */}
      <Modal open={editOpen} onClose={() => setEditOpen(false)} title="Edit Your Profile">
        <form className="form-stack" onSubmit={handleSaveProfile}>
          <div className="field">
            <label htmlFor="ep-name">Full Name</label>
            <input id="ep-name" className="input" value={editForm.name} onChange={(e) => setEditForm((f) => ({ ...f, name: e.target.value }))} required />
          </div>
          <div className="field">
            <label htmlFor="ep-headline">Headline</label>
            <input id="ep-headline" className="input" value={editForm.headline} onChange={(e) => setEditForm((f) => ({ ...f, headline: e.target.value }))} placeholder="Short tagline describing your talent" />
          </div>
          <div className="form-row">
            <div className="field">
              <label htmlFor="ep-cat">Category</label>
              <select id="ep-cat" className="select" value={editForm.category} onChange={(e) => setEditForm((f) => ({ ...f, category: e.target.value }))}>
                {CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
              </select>
            </div>
            <div className="field">
              <label htmlFor="ep-avail">Availability</label>
              <select id="ep-avail" className="select" value={editForm.availability} onChange={(e) => setEditForm((f) => ({ ...f, availability: e.target.value }))}>
                <option value="open_to_collab">Open to Collab</option>
                <option value="available">Available</option>
                <option value="busy">Busy</option>
              </select>
            </div>
          </div>
          <div className="field">
            <label htmlFor="ep-loc">Location</label>
            <input id="ep-loc" className="input" value={editForm.location} onChange={(e) => setEditForm((f) => ({ ...f, location: e.target.value }))} placeholder="City, Country" />
          </div>
          <div className="field">
            <label htmlFor="ep-bio">Bio</label>
            <textarea id="ep-bio" className="textarea" value={editForm.bio} onChange={(e) => setEditForm((f) => ({ ...f, bio: e.target.value }))} placeholder="Tell creators what you love making and who you want to team up with." />
          </div>
          <div className="flex gap-2" style={{ justifyContent: 'flex-end' }}>
            <button type="button" className="btn btn-ghost" onClick={() => setEditOpen(false)}>Cancel</button>
            <button type="submit" className="btn btn-primary" disabled={busy}>{busy ? 'Saving…' : 'Save Changes'}</button>
          </div>
        </form>
      </Modal>

      {/* Add Skill Modal */}
      <Modal open={skillOpen} onClose={() => setSkillOpen(false)} title="Add a Skill">
        <form className="form-stack" onSubmit={handleAddSkill}>
          <div className="form-row">
            <div className="field">
              <label htmlFor="sk-name">Skill Name</label>
              <input id="sk-name" className="input" placeholder="e.g. Acoustic Guitar" value={skillForm.name} onChange={(e) => setSkillForm((f) => ({ ...f, name: e.target.value }))} required />
            </div>
            <div className="field">
              <label htmlFor="sk-level">Level</label>
              <select id="sk-level" className="select" value={skillForm.level} onChange={(e) => setSkillForm((f) => ({ ...f, level: e.target.value }))}>
                <option>Beginner</option>
                <option>Intermediate</option>
                <option>Advanced</option>
                <option>Expert</option>
              </select>
            </div>
          </div>
          <div className="field">
            <label htmlFor="sk-file">Proof File (optional — Image 5MB, PDF 10MB, Video 25MB)</label>
            <input id="sk-file" className="input" type="file" accept="image/*,application/pdf,video/mp4,video/webm,video/quicktime" onChange={(e) => setSkillFile(e.target.files?.[0] || null)} />
          </div>
          <div className="field">
            <label htmlFor="sk-link">Or Proof Link (https://...)</label>
            <input id="sk-link" className="input" type="url" placeholder="https://..." value={skillForm.proof_link} onChange={(e) => setSkillForm((f) => ({ ...f, proof_link: e.target.value }))} />
          </div>
          <label className="flex items-center gap-2 text-sm text-secondary" style={{ cursor: 'pointer' }}>
            <input
              type="checkbox"
              checked={skillForm.requestVerification}
              onChange={(e) => setSkillForm((f) => ({ ...f, requestVerification: e.target.checked }))}
              style={{ accentColor: '#a855f7' }}
            />
            Request admin verification badge
          </label>
          <div className="flex gap-2" style={{ justifyContent: 'flex-end' }}>
            <button type="button" className="btn btn-ghost" onClick={() => setSkillOpen(false)}>Cancel</button>
            <button type="submit" className="btn btn-primary" disabled={busy}>{busy ? 'Adding…' : 'Add Skill'}</button>
          </div>
        </form>
      </Modal>

      {/* Add Portfolio Proof Modal */}
      <Modal open={portfolioOpen} onClose={() => setPortfolioOpen(false)} title="Upload Portfolio Proof">
        <form className="form-stack" onSubmit={handleAddPortfolio}>
          <div className="field">
            <label htmlFor="pf-title">Project Title</label>
            <input id="pf-title" className="input" placeholder="e.g. Handmade Clay Lamp Series" value={portForm.title} onChange={(e) => setPortForm((f) => ({ ...f, title: e.target.value }))} required />
          </div>
          <div className="field">
            <label htmlFor="pf-cat">Category</label>
            <select id="pf-cat" className="select" value={portForm.category} onChange={(e) => setPortForm((f) => ({ ...f, category: e.target.value }))}>
              {CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
            </select>
          </div>
          <div className="field">
            <label htmlFor="pf-desc">Description</label>
            <textarea id="pf-desc" className="textarea" placeholder="What did you create and what role did you play?" value={portForm.description} onChange={(e) => setPortForm((f) => ({ ...f, description: e.target.value }))} />
          </div>
          <div className="field">
            <label htmlFor="pf-file">Upload File (Image 5MB, PDF 10MB, Video 25MB)</label>
            <input id="pf-file" className="input" type="file" accept="image/*,application/pdf,video/mp4,video/webm,video/quicktime" onChange={(e) => setPortFile(e.target.files?.[0] || null)} />
          </div>
          <div className="field">
            <label htmlFor="pf-link">External Link (required if no file uploaded)</label>
            <input id="pf-link" className="input" type="url" placeholder="https://..." value={portForm.external_link} onChange={(e) => setPortForm((f) => ({ ...f, external_link: e.target.value }))} />
          </div>
          <div className="flex gap-2" style={{ justifyContent: 'flex-end' }}>
            <button type="button" className="btn btn-ghost" onClick={() => setPortfolioOpen(false)}>Cancel</button>
            <button type="submit" className="btn btn-primary" disabled={busy}>{busy ? 'Uploading…' : 'Save Portfolio Proof'}</button>
          </div>
        </form>
      </Modal>

      {/* Request Collaboration Modal */}
      <Modal open={collabOpen} onClose={() => setCollabOpen(false)} title={`Collaborate with ${profile.name}`}>
        <form className="form-stack" onSubmit={handleSendCollab}>
          <div className="field">
            <label htmlFor="cb-title">Project / Collaboration Title</label>
            <input id="cb-title" className="input" placeholder="e.g. Weekend Pop-up Art & Music Jam" value={collabForm.title} onChange={(e) => setCollabForm((f) => ({ ...f, title: e.target.value }))} required />
          </div>
          <div className="field">
            <label htmlFor="cb-msg">Pitch & Message</label>
            <textarea id="cb-msg" className="textarea" placeholder="Share what you want to build together and timeline…" value={collabForm.message} onChange={(e) => setCollabForm((f) => ({ ...f, message: e.target.value }))} required />
          </div>
          <div className="flex gap-2" style={{ justifyContent: 'flex-end' }}>
            <button type="button" className="btn btn-ghost" onClick={() => setCollabOpen(false)}>Cancel</button>
            <button type="submit" className="btn btn-primary" disabled={busy}><Send size={15} /> {busy ? 'Sending…' : 'Send Request'}</button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
