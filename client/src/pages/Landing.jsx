import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight, BadgeCheck, Brush, ChefHat, Code2, Dumbbell, Film,
  Handshake, MessageSquare, Music, Sparkles, Star, Wrench,
} from 'lucide-react';
import { apiFetch } from '../api';
import Avatar from '../components/Avatar';
import { AvailabilityBadge, VerifiedBadge } from '../components/Badge';
import { RatingDisplay } from '../components/RatingStars';

const CATEGORY_CARDS = [
  { name: 'Art & Design', icon: Brush, desc: 'Murals, illustration, branding & UI' },
  { name: 'Music & Audio', icon: Music, desc: 'Producers, vocalists, composers & mixing' },
  { name: 'Culinary', icon: ChefHat, desc: 'Chefs, bakers, plating & food styling' },
  { name: 'Craft & DIY', icon: Wrench, desc: 'Ceramics, woodwork, textiles & jewelry' },
  { name: 'Sports & Fitness', icon: Dumbbell, desc: 'Coaches, parkour, yoga & training' },
  { name: 'Tech & Digital', icon: Code2, desc: 'Builders, WebGL, AI tools & creative code' },
  { name: 'Film & Photo', icon: Film, desc: 'Editors, photographers & directors' },
  { name: 'Other', icon: Sparkles, desc: 'Any unique skill worth sharing' },
];

export default function Landing() {
  const [stats, setStats] = useState({ creators: 6, posts: 7, collabs: 2, verifiedSkills: 7 });
  const [featured, setFeatured] = useState([]);

  useEffect(() => {
    apiFetch('/api/users/meta/overview')
      .then((d) => setStats(d.stats))
      .catch(() => {});
    apiFetch('/api/users')
      .then((d) => setFeatured((d.users || []).slice(0, 3)))
      .catch(() => {});
  }, []);

  return (
    <div>
      <section className="hero">
        <div>
          <span className="hero-badge"><Sparkles size={14} /> Built for every talent on Earth</span>
          <h1>
            Your Talent,<br />
            <span className="gradient-text">Your Opportunity.</span>
          </h1>
          <p className="hero-sub">
            Upload your skills and bold ideas with real proof — images, PDFs, videos, or links.
            Get verified, find collaborators across disciplines, chat inside active projects, and
            earn trusted ratings.
          </p>
          <div className="hero-actions">
            <Link to="/register" className="btn btn-primary btn-lg">
              Create Your Profile <ArrowRight size={18} />
            </Link>
            <Link to="/discover" className="btn btn-secondary btn-lg">
              Explore Talent
            </Link>
          </div>
          <div className="hero-stats">
            <div className="hero-stat">
              <strong>{stats.creators}+</strong>
              <span>Creators & Makers</span>
            </div>
            <div className="hero-stat">
              <strong>{stats.verifiedSkills}+</strong>
              <span>Verified Skills</span>
            </div>
            <div className="hero-stat">
              <strong>{stats.posts}+</strong>
              <span>Ideas & Opportunities</span>
            </div>
            <div className="hero-stat">
              <strong>{stats.collabs}+</strong>
              <span>Active Collabs</span>
            </div>
          </div>
        </div>

        <div className="showcase-grid">
          <div className="showcase-tile">
            <img src="/uploads/seed-mural.svg" alt="Neon Banyan Mural proof" />
          </div>
          <div className="showcase-tile" style={{ transform: 'translateY(18px)' }}>
            <img src="/uploads/seed-synth.svg" alt="Monsoon Lo-Fi EP proof" />
          </div>
          <div className="showcase-tile">
            <img src="/uploads/seed-plating.svg" alt="Filter Coffee Tiramisu proof" />
          </div>
          <div className="showcase-tile" style={{ transform: 'translateY(18px)' }}>
            <img src="/uploads/seed-tech.svg" alt="Interactive Stage Visuals proof" />
          </div>
        </div>
      </section>

      <section className="landing-section">
        <div className="section-heading">
          <h2>Every Craft Belongs Here</h2>
          <p>Cross-disciplinary magic happens when a muralist meets a chef, a ceramicist, and a creative coder.</p>
        </div>
        <div className="grid-4">
          {CATEGORY_CARDS.map(({ name, icon: Icon, desc }) => (
            <Link
              key={name}
              to={`/discover?category=${encodeURIComponent(name)}`}
              className="card card-interactive flex-col gap-2"
              style={{ color: 'inherit' }}
            >
              <div className="brand-mark" style={{ width: 42, height: 42, borderRadius: 12 }}>
                <Icon size={20} />
              </div>
              <h3>{name}</h3>
              <p className="text-sm text-muted">{desc}</p>
            </Link>
          ))}
        </div>
      </section>

      <section className="landing-section">
        <div className="section-heading">
          <h2>How KalaiConnect Works</h2>
          <p>Proof first. Collaboration next. Reputation earned through real finished work.</p>
        </div>
        <div className="grid-4">
          {[
            { icon: BadgeCheck, step: '01', title: 'Prove Your Skill', desc: 'Upload images, PDFs, videos, or links and request admin verification badges.' },
            { icon: Handshake, step: '02', title: 'Match & Request', desc: 'Browse Ideas, Opportunities, and Wanted posts or send direct collab requests.' },
            { icon: MessageSquare, step: '03', title: 'Build Together', desc: 'Once accepted, unlock your private team chat workspace to coordinate and deliver.' },
            { icon: Star, step: '04', title: 'Complete & Rate', desc: 'Mark collaborations done and leave honest 1–5 star reviews once per person.' },
          ].map(({ icon: Icon, step, title, desc }) => (
            <div key={step} className="glass-panel flex-col gap-2">
              <div className="flex items-center justify-between">
                <Icon size={24} color="#c084fc" />
                <span className="badge badge-purple">{step}</span>
              </div>
              <h3 className="mt-1">{title}</h3>
              <p className="text-sm text-secondary">{desc}</p>
            </div>
          ))}
        </div>
      </section>

      {featured.length > 0 && (
        <section className="landing-section">
          <div className="section-heading">
            <h2>Featured Creators</h2>
            <p>Verified talent ready to team up on something unforgettable.</p>
          </div>
          <div className="grid-3">
            {featured.map((person) => (
              <Link
                key={person.id}
                to={`/profile/${person.id}`}
                className="card card-interactive flex-col gap-3"
                style={{ color: 'inherit' }}
              >
                <div className="flex items-center gap-3">
                  <Avatar src={person.avatar_url} name={person.name} size="lg" />
                  <div style={{ minWidth: 0 }}>
                    <h3 style={{ whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{person.name}</h3>
                    <p className="text-sm text-muted clamp-2">{person.headline || person.category}</p>
                  </div>
                </div>
                <div className="flex flex-wrap gap-1">
                  {person.is_verified && <VerifiedBadge />}
                  <AvailabilityBadge status={person.availability} />
                </div>
                <div className="flex items-center justify-between mt-1">
                  <span className="text-xs text-muted">{person.location || person.category}</span>
                  <RatingDisplay value={person.avg_rating} count={person.rating_count} />
                </div>
              </Link>
            ))}
          </div>
        </section>
      )}

      <section className="landing-section" style={{ paddingBottom: '4.5rem' }}>
        <div className="glass-panel" style={{ textAlign: 'center', padding: '3rem 1.5rem' }}>
          <h2 style={{ fontSize: 'clamp(1.7rem, 3vw, 2.4rem)' }}>Ready to turn your talent into opportunity?</h2>
          <p className="text-secondary mt-2" style={{ maxWidth: 520, marginInline: 'auto' }}>
            Sign up in under 30 seconds or test drive KalaiConnect with our pre-seeded demo accounts.
          </p>
          <div className="hero-actions" style={{ justifyContent: 'center' }}>
            <Link to="/register" className="btn btn-primary btn-lg">Get Started Free</Link>
            <Link to="/login" className="btn btn-ghost btn-lg">Sign In</Link>
          </div>
        </div>
      </section>
    </div>
  );
}
