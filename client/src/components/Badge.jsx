import React from 'react';
import { BadgeCheck, Clock, ShieldAlert, Sparkles } from 'lucide-react';

export function VerifiedBadge({ label = 'Verified' }) {
  return (
    <span className="badge badge-verified" title="Skill verified by KalaiConnect admin">
      <BadgeCheck size={13} /> {label}
    </span>
  );
}

export function SkillStatusBadge({ status }) {
  if (status === 'verified') return <VerifiedBadge />;
  if (status === 'pending') {
    return <span className="badge badge-pending"><Clock size={12} /> Pending Review</span>;
  }
  if (status === 'rejected') {
    return <span className="badge badge-danger"><ShieldAlert size={12} /> Needs Proof</span>;
  }
  return <span className="badge badge-neutral">Unverified</span>;
}

export function AvailabilityBadge({ status }) {
  if (status === 'open_to_collab') {
    return <span className="badge badge-purple"><Sparkles size={12} /> Open to Collab</span>;
  }
  if (status === 'available') {
    return <span className="badge badge-verified">Available</span>;
  }
  return <span className="badge badge-pending">Busy</span>;
}

export function CollabStatusBadge({ status }) {
  if (status === 'completed') return <span className="badge badge-verified">Completed</span>;
  if (status === 'accepted') return <span className="badge badge-info">Accepted · Active</span>;
  if (status === 'rejected') return <span className="badge badge-danger">Declined</span>;
  return <span className="badge badge-pending">Pending</span>;
}

export function PostTypeBadge({ type }) {
  if (type === 'opportunity') return <span className="badge badge-verified">Opportunity</span>;
  if (type === 'wanted') return <span className="badge badge-pending">Wanted</span>;
  return <span className="badge badge-purple">Idea</span>;
}
