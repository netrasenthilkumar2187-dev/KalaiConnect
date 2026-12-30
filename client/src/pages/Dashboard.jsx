import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight, Bell, Compass, Handshake, Lightbulb, Plus, ShieldCheck, Star, User,
} from 'lucide-react';
import { apiFetch, formatRelativeDate } from '../api';
import { useAuth } from '../context/AuthContext';
import { CollabStatusBadge, PostTypeBadge } from '../components/Badge';
import { LoadingState } from '../components/StateViews';

export default function Dashboard() {
  const { user, unreadCount } = useAuth();
  const [collabs, setCollabs] = useState([]);
  const [posts, setPosts] = useState([]);
  const [profileStats, setProfileStats] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    Promise.all([
      apiFetch('/api/collaborations'),
      apiFetch('/api/posts'),
      apiFetch(`/api/users/${user.id}`),
    ])
      .then(([cData, pData, uData]) => {
        if (!active) return;
        setCollabs(cData.collaborations || []);
        setPosts((pData.posts || []).slice(0, 6));
        setProfileStats(uData.user);
      })
      .catch(() => {})
      .finally(() => active && setLoading(false));
    return () => { active = false; };
  }, [user.id]);

  if (loading) return <LoadingState message="Loading your dashboard…" />;

  const activeCollabs = collabs.filter((c) => c.status === 'accepted').length;
  const pendingIncoming = collabs.filter((c) => c.status === 'pending' && c.recipient_id === user.id).length;

  return (
    <div className="flex-col gap-4">
      <div className="glass-panel flex flex-wrap items-center justify-between gap-3">
        <div>
          <span className="badge badge-purple mb-2">Your Talent, Your Opportunity</span>
          <h1 style={{ fontSize: 'clamp(1.5rem, 3vw, 2rem)' }}>Welcome back, {user.name.split(' ')[0]}!</h1>
          <p className="text-secondary mt-1">
            {pendingIncoming > 0
              ? `You have ${pendingIncoming} incoming collaboration request${pendingIncoming > 1 ? 's' : ''} waiting for your reply.`
              : 'Share a new idea with proof, discover creators, or continue your active collaborations.'}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link to="/posts?new=idea" className="btn btn-primary"><Plus size={16} /> Share Idea</Link>
          <Link to={`/profile/${user.id}`} className="btn btn-secondary"><User size={16} /> My Profile</Link>
          {user.role === 'admin' && (
            <Link to="/admin" className="btn btn-ghost"><ShieldCheck size={16} /> Admin Panel</Link>
          )}
        </div>
      </div>

      <div className="grid-4">
        <div className="stat-card">
          <span className="stat-value">{profileStats?.verified_skills_count ?? 0}</span>
          <span className="stat-label">Verified Skills</span>
        </div>
        <div className="stat-card">
          <span className="stat-value">{activeCollabs}</span>
          <span className="stat-label">Active Collaborations</span>
        </div>
        <div className="stat-card">
          <span className="stat-value" style={{ display: 'flex', alignItems: 'center', gap: '0.3rem' }}>
            {profileStats?.avg_rating ? profileStats.avg_rating.toFixed(1) : '—'}
            {profileStats?.avg_rating && <Star size={20} className="star-filled" />}
          </span>
          <span className="stat-label">Average Rating ({profileStats?.rating_count || 0})</span>
        </div>
        <div className="stat-card">
          <span className="stat-value">{unreadCount}</span>
          <span className="stat-label">Unread Notifications</span>
        </div>
      </div>

      <div className="grid-2">
        <div className="card">
          <div className="card-header">
            <h3 className="flex items-center gap-2"><Handshake size={18} color="#c084fc" /> Recent Collaborations</h3>
            <Link to="/collaborations" className="text-sm flex items-center gap-1">View all <ArrowRight size={14} /></Link>
          </div>
          {collabs.length === 0 ? (
            <div className="flex-col gap-2 text-sm text-muted">
              <p>No collaborations yet. Discover talented people or browse Wanted posts to team up!</p>
              <Link to="/discover" className="btn btn-secondary btn-sm mt-1" style={{ alignSelf: 'flex-start' }}>
                <Compass size={15} /> Discover People
              </Link>
            </div>
          ) : (
            <div className="flex-col gap-2">
              {collabs.slice(0, 4).map((c) => {
                const partnerName = c.requester_id === user.id ? c.recipient_name : c.requester_name;
                return (
                  <Link
                    key={c.id}
                    to={`/collaborations/${c.id}`}
                    className="notif-item"
                    style={{ color: 'inherit', alignItems: 'center' }}
                  >
                    <div style={{ minWidth: 0 }}>
                      <div className="font-semibold" style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{c.title}</div>
                      <div className="text-xs text-muted">With {partnerName} · {formatRelativeDate(c.updated_at)}</div>
                    </div>
                    <CollabStatusBadge status={c.status} />
                  </Link>
                );
              })}
            </div>
          )}
        </div>

        <div className="card">
          <div className="card-header">
            <h3 className="flex items-center gap-2"><Lightbulb size={18} color="#c084fc" /> Quick Actions</h3>
          </div>
          <div className="grid-2">
            <Link to="/discover" className="card card-interactive flex-col gap-1" style={{ color: 'inherit', padding: '1rem' }}>
              <Compass size={20} color="#c084fc" />
              <strong className="mt-1">Discover Talent</strong>
              <span className="text-xs text-muted">Search by skill, city, or badge</span>
            </Link>
            <Link to="/posts?type=opportunity" className="card card-interactive flex-col gap-1" style={{ color: 'inherit', padding: '1rem' }}>
              <Lightbulb size={20} color="#34d399" />
              <strong className="mt-1">Opportunities</strong>
              <span className="text-xs text-muted">Apply to gigs & projects</span>
            </Link>
            <Link to="/posts?type=wanted" className="card card-interactive flex-col gap-1" style={{ color: 'inherit', padding: '1rem' }}>
              <Handshake size={20} color="#fbbf24" />
              <strong className="mt-1">Wanted Board</strong>
              <span className="text-xs text-muted">Find teams seeking your skill</span>
            </Link>
            <Link to="/notifications" className="card card-interactive flex-col gap-1" style={{ color: 'inherit', padding: '1rem' }}>
              <Bell size={20} color="#ec4899" />
              <strong className="mt-1">Notifications</strong>
              <span className="text-xs text-muted">{unreadCount} unread updates</span>
            </Link>
          </div>
        </div>
      </div>

      <div className="card">
        <div className="card-header">
          <h3>Latest Ideas, Opportunities & Wanted Posts</h3>
          <Link to="/posts" className="text-sm flex items-center gap-1">Explore feed <ArrowRight size={14} /></Link>
        </div>
        <div className="grid-3">
          {posts.map((p) => (
            <Link key={p.id} to={`/posts/${p.id}`} className="card card-interactive flex-col gap-2" style={{ color: 'inherit', padding: '1rem' }}>
              <div className="flex items-center justify-between gap-2">
                <PostTypeBadge type={p.type} />
                <span className="text-xs text-muted">{p.category}</span>
              </div>
              <h4 className="clamp-2">{p.title}</h4>
              <p className="text-xs text-secondary clamp-2">{p.description}</p>
              <span className="text-xs text-muted mt-1">by {p.author_name} · {formatRelativeDate(p.created_at)}</span>
            </Link>
          ))}
        </div>
      </div>
    </div>
  );
}
