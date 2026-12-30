import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { KeyRound, User } from 'lucide-react';
import { apiFetch } from '../api';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';

export default function Settings() {
  const { user } = useAuth();
  const toast = useToast();
  const [form, setForm] = useState({ currentPassword: '', newPassword: '', confirmPassword: '' });
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [busy, setBusy] = useState(false);

  const handleChangePassword = async (e) => {
    e.preventDefault();
    setError('');
    setSuccess('');
    if (form.newPassword.length < 6) {
      return setError('New password must be at least 6 characters long.');
    }
    if (form.newPassword !== form.confirmPassword) {
      return setError('New password and confirmation do not match.');
    }
    setBusy(true);
    try {
      const res = await apiFetch('/api/auth/change-password', {
        method: 'PUT',
        body: { currentPassword: form.currentPassword, newPassword: form.newPassword },
      });
      setSuccess(res.message || 'Password updated successfully.');
      setForm({ currentPassword: '', newPassword: '', confirmPassword: '' });
      toast.success('Password updated!');
    } catch (err) {
      setError(err.message);
      toast.error(err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div style={{ maxWidth: 680, margin: '0 auto' }} className="flex-col gap-4">
      <div className="page-head" style={{ marginBottom: 0 }}>
        <div>
          <h1>Account Settings</h1>
          <p>Manage your password and account details.</p>
        </div>
        <Link to={`/profile/${user.id}`} className="btn btn-secondary btn-sm">
          <User size={15} /> Edit Public Profile
        </Link>
      </div>

      <section className="card flex-col gap-2">
        <h3>Account Summary</h3>
        <div className="text-sm text-secondary">Name: <strong style={{ color: '#f7f4ff' }}>{user.name}</strong></div>
        <div className="text-sm text-secondary">Email: <strong style={{ color: '#f7f4ff' }}>{user.email}</strong></div>
        <div className="text-sm text-secondary">Role: <span className="badge badge-purple">{user.role}</span></div>
      </section>

      <section className="card">
        <h3 className="flex items-center gap-2 mb-3"><KeyRound size={18} color="#c084fc" /> Change Password</h3>
        {error && <div className="alert-error mb-3">{error}</div>}
        {success && <div className="alert-success mb-3">{success}</div>}
        <form className="form-stack" onSubmit={handleChangePassword}>
          <div className="field">
            <label htmlFor="pw-current">Current Password</label>
            <input id="pw-current" className="input" type="password" value={form.currentPassword} onChange={(e) => setForm((f) => ({ ...f, currentPassword: e.target.value }))} required />
          </div>
          <div className="form-row">
            <div className="field">
              <label htmlFor="pw-new">New Password</label>
              <input id="pw-new" className="input" type="password" placeholder="At least 6 characters" value={form.newPassword} onChange={(e) => setForm((f) => ({ ...f, newPassword: e.target.value }))} required />
            </div>
            <div className="field">
              <label htmlFor="pw-confirm">Confirm New Password</label>
              <input id="pw-confirm" className="input" type="password" value={form.confirmPassword} onChange={(e) => setForm((f) => ({ ...f, confirmPassword: e.target.value }))} required />
            </div>
          </div>
          <div>
            <button type="submit" className="btn btn-primary" disabled={busy}>
              {busy ? 'Updating…' : 'Update Password'}
            </button>
          </div>
        </form>
      </section>
    </div>
  );
}
