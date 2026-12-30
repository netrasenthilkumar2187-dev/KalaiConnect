import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { BadgeCheck, RotateCcw, ShieldCheck, Trash2, Users, FileText } from 'lucide-react';
import { apiFetch, formatRelativeDate } from '../api';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { PostTypeBadge, SkillStatusBadge } from '../components/Badge';
import { ErrorState, LoadingState } from '../components/StateViews';

export default function AdminDashboard() {
  const { user: currentUser, refreshMe } = useAuth();
  const toast = useToast();
  const [tab, setTab] = useState('skills');
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [resetting, setResetting] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await apiFetch('/api/admin/overview');
      setData(res);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const handleVerify = async (skillId, status) => {
    try {
      await apiFetch(`/api/admin/skills/${skillId}/verify`, {
        method: 'PUT',
        body: { status, note: status === 'verified' ? 'Verified by admin review.' : status === 'rejected' ? 'Please attach clearer proof of this skill.' : '' },
      });
      toast.success(`Skill marked ${status}.`);
      load();
    } catch (err) {
      toast.error(err.message);
    }
  };

  const handleSuspend = async (userId, suspend) => {
    try {
      await apiFetch(`/api/admin/users/${userId}/suspend`, { method: 'PUT', body: { is_suspended: suspend } });
      toast.success(suspend ? 'User suspended.' : 'User restored.');
      load();
    } catch (err) {
      toast.error(err.message);
    }
  };

  const handleDeleteUser = async (userId, name) => {
    if (!window.confirm(`Permanently delete user "${name}" and their content?`)) return;
    try {
      await apiFetch(`/api/admin/users/${userId}`, { method: 'DELETE' });
      toast.success('User deleted.');
      load();
    } catch (err) {
      toast.error(err.message);
    }
  };

  const handleDeletePost = async (postId, title) => {
    if (!window.confirm(`Delete post "${title}"?`)) return;
    try {
      await apiFetch(`/api/admin/posts/${postId}`, { method: 'DELETE' });
      toast.success('Post deleted.');
      load();
    } catch (err) {
      toast.error(err.message);
    }
  };

  const handleResetDemo = async () => {
    if (!window.confirm('Reset ALL data back to the clean seeded demo state? Any newly created users/posts will be replaced.')) return;
    setResetting(true);
    try {
      await apiFetch('/api/admin/reset-demo', { method: 'POST' });
      toast.success('Demo data reset!');
      await refreshMe();
      await load();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setResetting(false);
    }
  };

  if (loading) return <LoadingState message="Loading admin console…" />;
  if (error || !data) return <ErrorState message={error || 'Unable to load admin console.'} onRetry={load} />;

  const { stats, skills, users, posts } = data;

  return (
    <div className="flex-col gap-4">
      <div className="page-head" style={{ marginBottom: 0 }}>
        <div>
          <h1 className="flex items-center gap-2"><ShieldCheck size={28} color="#c084fc" /> Admin Dashboard</h1>
          <p>Verify creator skills, manage users & posts, or reset demo data.</p>
        </div>
        <button type="button" className="btn btn-danger btn-sm" onClick={handleResetDemo} disabled={resetting}>
          <RotateCcw size={15} /> {resetting ? 'Resetting…' : 'Reset Demo Data'}
        </button>
      </div>

      <div className="grid-4">
        <div className="stat-card"><span className="stat-value">{stats.pending_skills}</span><span className="stat-label">Pending Skill Reviews</span></div>
        <div className="stat-card"><span className="stat-value">{stats.verified_skills}</span><span className="stat-label">Verified Skills</span></div>
        <div className="stat-card"><span className="stat-value">{stats.users}</span><span className="stat-label">Total Users ({stats.suspended_users} suspended)</span></div>
        <div className="stat-card"><span className="stat-value">{stats.posts}</span><span className="stat-label">Posts · {stats.completed_collaborations}/{stats.collaborations} Collabs Done</span></div>
      </div>

      <div className="tabs">
        <button type="button" className={`tab-btn ${tab === 'skills' ? 'active' : ''}`} onClick={() => setTab('skills')}>
          <BadgeCheck size={15} /> Skills ({skills.length})
        </button>
        <button type="button" className={`tab-btn ${tab === 'users' ? 'active' : ''}`} onClick={() => setTab('users')}>
          <Users size={15} /> Users ({users.length})
        </button>
        <button type="button" className={`tab-btn ${tab === 'posts' ? 'active' : ''}`} onClick={() => setTab('posts')}>
          <FileText size={15} /> Posts ({posts.length})
        </button>
      </div>

      {tab === 'skills' && (
        <div className="table-wrap card" style={{ padding: 0 }}>
          <table>
            <thead>
              <tr>
                <th>Creator</th>
                <th>Skill</th>
                <th>Level</th>
                <th>Proof</th>
                <th>Status</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {skills.map((s) => (
                <tr key={s.id}>
                  <td>
                    <Link to={`/profile/${s.user_id}`} className="font-semibold">{s.user_name}</Link>
                    <div className="text-xs text-muted">{s.user_category}</div>
                  </td>
                  <td><strong>{s.name}</strong></td>
                  <td>{s.level}</td>
                  <td>
                    {s.proof_url ? (
                      <a href={s.proof_url} target="_blank" rel="noreferrer" className="text-xs">View ({s.proof_type || 'link'})</a>
                    ) : (
                      <span className="text-xs text-muted">None</span>
                    )}
                  </td>
                  <td><SkillStatusBadge status={s.verification_status} /></td>
                  <td>
                    <div className="flex flex-wrap gap-1">
                      {s.verification_status !== 'verified' && (
                        <button type="button" className="btn btn-success btn-sm" onClick={() => handleVerify(s.id, 'verified')}>Verify</button>
                      )}
                      {s.verification_status !== 'rejected' && (
                        <button type="button" className="btn btn-danger btn-sm" onClick={() => handleVerify(s.id, 'rejected')}>Reject</button>
                      )}
                      {s.verification_status === 'verified' && (
                        <button type="button" className="btn btn-ghost btn-sm" onClick={() => handleVerify(s.id, 'unverified')}>Revoke</button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {tab === 'users' && (
        <div className="table-wrap card" style={{ padding: 0 }}>
          <table>
            <thead>
              <tr>
                <th>User</th>
                <th>Role</th>
                <th>Skills</th>
                <th>Posts</th>
                <th>Status</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {users.map((u) => (
                <tr key={u.id}>
                  <td>
                    <Link to={`/profile/${u.id}`} className="font-semibold">{u.name}</Link>
                    <div className="text-xs text-muted">{u.email}</div>
                  </td>
                  <td><span className="badge badge-purple">{u.role}</span></td>
                  <td>{u.verified_count}/{u.skill_count} verified</td>
                  <td>{u.post_count}</td>
                  <td>{u.is_suspended ? <span className="badge badge-danger">Suspended</span> : <span className="badge badge-verified">Active</span>}</td>
                  <td>
                    {u.id === currentUser.id ? (
                      <span className="text-xs text-muted">You</span>
                    ) : (
                      <div className="flex gap-1">
                        <button type="button" className={`btn btn-sm ${u.is_suspended ? 'btn-success' : 'btn-ghost'}`} onClick={() => handleSuspend(u.id, !u.is_suspended)}>
                          {u.is_suspended ? 'Restore' : 'Suspend'}
                        </button>
                        <button type="button" className="btn btn-danger btn-sm" onClick={() => handleDeleteUser(u.id, u.name)}>
                          <Trash2 size={13} />
                        </button>
                      </div>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {tab === 'posts' && (
        <div className="table-wrap card" style={{ padding: 0 }}>
          <table>
            <thead>
              <tr>
                <th>Title</th>
                <th>Type</th>
                <th>Author</th>
                <th>Category</th>
                <th>Created</th>
                <th>Action</th>
              </tr>
            </thead>
            <tbody>
              {posts.map((p) => (
                <tr key={p.id}>
                  <td><Link to={`/posts/${p.id}`} className="font-semibold">{p.title}</Link></td>
                  <td><PostTypeBadge type={p.type} /></td>
                  <td>{p.author_name}</td>
                  <td>{p.category}</td>
                  <td className="text-xs text-muted">{formatRelativeDate(p.created_at)}</td>
                  <td>
                    <button type="button" className="btn btn-danger btn-sm" onClick={() => handleDeletePost(p.id, p.title)}>
                      <Trash2 size={13} /> Delete
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
