const express = require('express');
const { db, CATEGORIES, sanitizeUser, getRawUserByEmail, createNotification } = require('../db');
const { signToken, hashPassword, verifyPassword } = require('../auth');

function isValidEmail(email) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

function createAuthRouter({ requireAuth }) {
  const router = express.Router();

  router.post('/register', (req, res) => {
    const name = String(req.body.name || '').trim();
    const email = String(req.body.email || '').trim().toLowerCase();
    const password = String(req.body.password || '');
    const category = CATEGORIES.includes(req.body.category) ? req.body.category : 'Art & Design';
    const location = String(req.body.location || '').trim().slice(0, 100);
    const headline = String(req.body.headline || '').trim().slice(0, 140);

    if (name.length < 2 || name.length > 80) {
      return res.status(400).json({ error: 'Name must be between 2 and 80 characters.' });
    }
    if (!isValidEmail(email)) {
      return res.status(400).json({ error: 'Please provide a valid email address.' });
    }
    if (password.length < 6 || password.length > 100) {
      return res.status(400).json({ error: 'Password must be at least 6 characters long.' });
    }

    const existing = getRawUserByEmail(email);
    if (existing) {
      return res.status(409).json({ error: 'An account with this email already exists.' });
    }

    const hash = hashPassword(password);
    const result = db.prepare(`
      INSERT INTO users (name, email, password_hash, role, headline, location, category, availability)
      VALUES (?, ?, ?, 'user', ?, ?, ?, 'open_to_collab')
    `).run(name, email, hash, headline, location, category);

    const userId = Number(result.lastInsertRowid);
    createNotification(
      userId,
      'welcome',
      'Welcome to KalaiConnect!',
      'Complete your profile, add your skills with proof, and start collaborating.',
      `/profile/${userId}`
    );

    const user = sanitizeUser(db.prepare('SELECT * FROM users WHERE id = ?').get(userId));
    const token = signToken(user);
    res.status(201).json({ token, user });
  });

  router.post('/login', (req, res) => {
    const email = String(req.body.email || '').trim().toLowerCase();
    const password = String(req.body.password || '');

    if (!email || !password) {
      return res.status(400).json({ error: 'Email and password are required.' });
    }

    const row = getRawUserByEmail(email);
    if (!row || !verifyPassword(password, row.password_hash)) {
      return res.status(401).json({ error: 'Invalid email or password.' });
    }
    if (row.is_suspended) {
      return res.status(403).json({ error: 'This account has been suspended. Please contact an administrator.' });
    }

    const user = sanitizeUser(row);
    const token = signToken(user);
    res.json({ token, user });
  });

  router.get('/me', requireAuth, (req, res) => {
    const unread = db.prepare(
      'SELECT COUNT(*) AS cnt FROM notifications WHERE user_id = ? AND is_read = 0'
    ).get(req.user.id).cnt;
    res.json({ user: req.user, unread_notifications: unread });
  });

  router.put('/change-password', requireAuth, (req, res) => {
    const currentPassword = String(req.body.currentPassword || '');
    const newPassword = String(req.body.newPassword || '');

    if (!currentPassword || !newPassword) {
      return res.status(400).json({ error: 'Current password and new password are required.' });
    }
    if (newPassword.length < 6 || newPassword.length > 100) {
      return res.status(400).json({ error: 'New password must be at least 6 characters long.' });
    }
    if (currentPassword === newPassword) {
      return res.status(400).json({ error: 'New password must be different from the current password.' });
    }

    const row = db.prepare('SELECT id, password_hash FROM users WHERE id = ?').get(req.user.id);
    if (!row || !verifyPassword(currentPassword, row.password_hash)) {
      return res.status(400).json({ error: 'Current password is incorrect.' });
    }

    const newHash = hashPassword(newPassword);
    db.prepare('UPDATE users SET password_hash = ? WHERE id = ?').run(newHash, req.user.id);
    createNotification(
      req.user.id,
      'security',
      'Password updated',
      'Your account password was changed successfully.',
      '/settings'
    );
    res.json({ message: 'Password updated successfully.' });
  });

  return router;
}

module.exports = { createAuthRouter };
