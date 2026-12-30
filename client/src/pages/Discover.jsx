import React, { useCallback, useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Compass, MapPin, Search, X } from 'lucide-react';
import { apiFetch, CATEGORIES } from '../api';
import Avatar from '../components/Avatar';
import { AvailabilityBadge, VerifiedBadge } from '../components/Badge';
import { RatingDisplay } from '../components/RatingStars';
import { EmptyState, ErrorState, LoadingState } from '../components/StateViews';

export default function Discover() {
  const [searchParams, setSearchParams] = useSearchParams();
  const [filters, setFilters] = useState({
    q: searchParams.get('q') || '',
    category: searchParams.get('category') || 'All',
    location: searchParams.get('location') || '',
    availability: searchParams.get('availability') || '',
    verified: searchParams.get('verified') === 'true',
  });
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const fetchUsers = useCallback(async (activeFilters) => {
    setLoading(true);
    setError('');
    try {
      const params = new URLSearchParams();
      if (activeFilters.q.trim()) params.set('q', activeFilters.q.trim());
      if (activeFilters.category && activeFilters.category !== 'All') params.set('category', activeFilters.category);
      if (activeFilters.location.trim()) params.set('location', activeFilters.location.trim());
      if (activeFilters.availability) params.set('availability', activeFilters.availability);
      if (activeFilters.verified) params.set('verified', 'true');
      const data = await apiFetch(`/api/users?${params.toString()}`);
      setUsers(data.users || []);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      fetchUsers(filters);
      const next = new URLSearchParams();
      if (filters.q) next.set('q', filters.q);
      if (filters.category && filters.category !== 'All') next.set('category', filters.category);
      if (filters.location) next.set('location', filters.location);
      if (filters.availability) next.set('availability', filters.availability);
      if (filters.verified) next.set('verified', 'true');
      setSearchParams(next, { replace: true });
    }, 180);
    return () => window.clearTimeout(timer);
  }, [filters, fetchUsers, setSearchParams]);

  const clearFilters = () => {
    setFilters({ q: '', category: 'All', location: '', availability: '', verified: false });
  };

  return (
    <div>
      <div className="page-head">
        <div>
          <h1>Discover Talent</h1>
          <p>Find verified artists, chefs, musicians, makers, athletes, and builders to collaborate with.</p>
        </div>
        <span className="badge badge-purple">{users.length} creator{users.length === 1 ? '' : 's'}</span>
      </div>

      <div className="filter-bar">
        <div style={{ position: 'relative' }}>
          <Search size={16} color="#9388b2" style={{ position: 'absolute', left: 12, top: '50%', transform: 'translateY(-50%)' }} />
          <input
            className="input"
            style={{ paddingLeft: 36 }}
            type="text"
            placeholder="Search name, skill, or bio…"
            aria-label="Search creators"
            value={filters.q}
            onChange={(e) => setFilters((f) => ({ ...f, q: e.target.value }))}
          />
        </div>

        <select
          className="select"
          aria-label="Filter by category"
          value={filters.category}
          onChange={(e) => setFilters((f) => ({ ...f, category: e.target.value }))}
        >
          <option value="All">All Categories</option>
          {CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
        </select>

        <input
          className="input"
          type="text"
          placeholder="City or location"
          aria-label="Filter by location"
          value={filters.location}
          onChange={(e) => setFilters((f) => ({ ...f, location: e.target.value }))}
        />

        <select
          className="select"
          aria-label="Filter by availability"
          value={filters.availability}
          onChange={(e) => setFilters((f) => ({ ...f, availability: e.target.value }))}
        >
          <option value="">Any Availability</option>
          <option value="open_to_collab">Open to Collab</option>
          <option value="available">Available</option>
          <option value="busy">Busy</option>
        </select>

        <div className="flex items-center gap-2">
          <label className="flex items-center gap-1 text-sm text-secondary" style={{ cursor: 'pointer', whiteSpace: 'nowrap' }}>
            <input
              type="checkbox"
              checked={filters.verified}
              onChange={(e) => setFilters((f) => ({ ...f, verified: e.target.checked }))}
              style={{ accentColor: '#a855f7' }}
            />
            Verified
          </label>
          <button type="button" className="btn btn-ghost btn-sm" onClick={clearFilters} title="Clear filters">
            <X size={15} />
          </button>
        </div>
      </div>

      {loading ? (
        <LoadingState message="Finding creators…" />
      ) : error ? (
        <ErrorState message={error} onRetry={() => fetchUsers(filters)} />
      ) : users.length === 0 ? (
        <EmptyState
          icon={Compass}
          title="No matching creators found"
          description="Try broadening your search terms or clearing one of the filters."
          action={<button type="button" className="btn btn-secondary btn-sm" onClick={clearFilters}>Clear Filters</button>}
        />
      ) : (
        <div className="grid-3">
          {users.map((person) => (
            <Link
              key={person.id}
              to={`/profile/${person.id}`}
              className="card card-interactive flex-col gap-3"
              style={{ color: 'inherit' }}
            >
              <div className="flex items-center gap-3">
                <Avatar src={person.avatar_url} name={person.name} size="lg" />
                <div style={{ minWidth: 0 }}>
                  <h3 style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{person.name}</h3>
                  <p className="text-xs text-muted clamp-2">{person.headline || person.category}</p>
                </div>
              </div>

              <div className="flex flex-wrap gap-1">
                {person.is_verified && <VerifiedBadge label={`${person.verified_skills_count} Verified`} />}
                <AvailabilityBadge status={person.availability} />
              </div>

              {person.bio && <p className="text-sm text-secondary clamp-2">{person.bio}</p>}

              <div className="flex flex-wrap gap-1">
                {(person.skills || []).slice(0, 4).map((s) => (
                  <span key={s.id} className={`badge ${s.verification_status === 'verified' ? 'badge-purple' : 'badge-neutral'}`}>
                    {s.name}
                  </span>
                ))}
                {person.skills && person.skills.length > 4 && (
                  <span className="badge badge-neutral">+{person.skills.length - 4}</span>
                )}
              </div>

              <div className="flex items-center justify-between" style={{ marginTop: 'auto', paddingTop: '0.4rem', borderTop: '1px solid var(--border)' }}>
                <span className="text-xs text-muted flex items-center gap-1">
                  <MapPin size={13} /> {person.location || person.category}
                </span>
                <RatingDisplay value={person.avg_rating} count={person.rating_count} />
              </div>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
