import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { LogIn, Sparkles, UserPlus } from 'lucide-react';
import { CATEGORIES } from '../api';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';

export default function AuthPage({ mode = 'login' }) {
  const isLogin = mode === 'login';
  const navigate = useNavigate();
  const { login, register } = useAuth();
  const toast = useToast();

  const [form, setForm] = useState({
    name: '',
    email: '',
    password: '',
    category: CATEGORIES[0],
    location: '',
    headline: '',
  });
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const update = (field) => (e) => {
    setForm((prev) => ({ ...prev, [field]: e.target.value }));
    if (error) setError('');
  };

  const quickFill = (email, password) => {
    setForm((prev) => ({ ...prev, email, password }));
    setError('');
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    if (!isLogin && form.name.trim().length < 2) {
      return setError('Please enter your full name (at least 2 characters).');
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.trim())) {
      return setError('Please enter a valid email address.');
    }
    if (form.password.length < 6) {
      return setError('Password must be at least 6 characters long.');
    }

    setSubmitting(true);
    try {
      if (isLogin) {
        const u = await login(form.email.trim(), form.password);
        toast.success(`Welcome back, ${u.name.split(' ')[0]}!`);
        navigate(u.role === 'admin' ? '/admin' : '/dashboard');
      } else {
        const u = await register({
          name: form.name.trim(),
          email: form.email.trim(),
          password: form.password,
          category: form.category,
          location: form.location.trim(),
          headline: form.headline.trim(),
        });
        toast.success('Account created! Welcome to KalaiConnect.');
        navigate(`/profile/${u.id}`);
      }
    } catch (err) {
      setError(err.message);
      toast.error(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div style={{ maxWidth: 480, margin: '2rem auto 1rem' }}>
      <div className="glass-panel">
        <div className="flex-col items-center gap-2" style={{ textAlign: 'center', marginBottom: '1.4rem' }}>
          <div className="brand-mark" style={{ width: 46, height: 46, borderRadius: 14 }}>
            <Sparkles size={22} />
          </div>
          <h1 style={{ fontSize: '1.65rem' }}>{isLogin ? 'Welcome back' : 'Join KalaiConnect'}</h1>
          <p className="text-sm text-secondary">
            {isLogin
              ? 'Sign in to manage your talent profile, collaborations, and chat.'
              : 'Showcase your skills with proof and unlock opportunities.'}
          </p>
        </div>

        {error && <div className="alert-error mb-3" role="alert">{error}</div>}

        <form className="form-stack" onSubmit={handleSubmit} noValidate>
          {!isLogin && (
            <div className="field">
              <label htmlFor="auth-name">Full Name</label>
              <input
                id="auth-name"
                className="input"
                type="text"
                placeholder="e.g. Priya Sundaram"
                value={form.name}
                onChange={update('name')}
                required
              />
            </div>
          )}

          <div className="field">
            <label htmlFor="auth-email">Email Address</label>
            <input
              id="auth-email"
              className="input"
              type="email"
              placeholder="you@example.com"
              value={form.email}
              onChange={update('email')}
              required
            />
          </div>

          <div className="field">
            <label htmlFor="auth-password">Password</label>
            <input
              id="auth-password"
              className="input"
              type="password"
              placeholder={isLogin ? 'Enter your password' : 'Minimum 6 characters'}
              value={form.password}
              onChange={update('password')}
              required
            />
          </div>

          {!isLogin && (
            <>
              <div className="form-row">
                <div className="field">
                  <label htmlFor="auth-category">Primary Talent</label>
                  <select id="auth-category" className="select" value={form.category} onChange={update('category')}>
                    {CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
                  </select>
                </div>
                <div className="field">
                  <label htmlFor="auth-location">Location</label>
                  <input
                    id="auth-location"
                    className="input"
                    type="text"
                    placeholder="City, Country"
                    value={form.location}
                    onChange={update('location')}
                  />
                </div>
              </div>
              <div className="field">
                <label htmlFor="auth-headline">Short Headline (optional)</label>
                <input
                  id="auth-headline"
                  className="input"
                  type="text"
                  placeholder="e.g. Indie Vocalist & Songwriter"
                  value={form.headline}
                  onChange={update('headline')}
                />
              </div>
            </>
          )}

          <button type="submit" className="btn btn-primary w-full mt-1" disabled={submitting}>
            {isLogin ? <LogIn size={17} /> : <UserPlus size={17} />}
            {submitting ? (isLogin ? 'Signing in…' : 'Creating account…') : (isLogin ? 'Sign In' : 'Create Account')}
          </button>
        </form>

        <p className="text-sm text-secondary mt-3" style={{ textAlign: 'center' }}>
          {isLogin ? (
            <>New to KalaiConnect? <Link to="/register">Create a free account</Link></>
          ) : (
            <>Already have an account? <Link to="/login">Log in</Link></>
          )}
        </p>

        {isLogin && (
          <div className="mt-4" style={{ paddingTop: '1rem', borderTop: '1px solid var(--border)' }}>
            <p className="text-xs text-muted mb-2" style={{ textAlign: 'center' }}>Quick-fill demo accounts (click to populate):</p>
            <div className="flex flex-wrap gap-2" style={{ justifyContent: 'center' }}>
              <button type="button" className="btn btn-ghost btn-sm" onClick={() => quickFill('maya@kalaiconnect.local', 'Demo@123')}>
                Maya (Creator)
              </button>
              <button type="button" className="btn btn-ghost btn-sm" onClick={() => quickFill('karthik@kalaiconnect.local', 'Demo@123')}>
                Karthik (Creator)
              </button>
              <button type="button" className="btn btn-secondary btn-sm" onClick={() => quickFill('admin@kalaiconnect.local', 'Admin@123')}>
                Admin
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
