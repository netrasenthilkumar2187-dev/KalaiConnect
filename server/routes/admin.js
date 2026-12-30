const express = require('express');
const { db, createNotification, seedDemoData, sanitizeUser } = require('../db');
const { safeRemoveFile } = require('../upload');

function createAdminRouter({ requireAdmin }) {
  const router = express.Router();

  router.use(requireAdmin);

  // Dashboard summary & queues
  router.get('/overview', (_req, res) => {
    const stats = {
      users: db.prepare('SELECT COUNT(*) AS cnt FROM users').get().cnt,
      suspended_users: db.prepare('SELECT COUNT(*) AS cnt FROM users WHERE is_suspended = 1').get().cnt,
      posts: db.prepare('SELECT COUNT(*) AS cnt FROM posts').get().cnt,
      pending_skills: db.prepare("SELECT COUNT(*) AS cnt FROM skills WHERE verification_status = 'pending'").get().cnt,
      verified_skills: db.prepare("SELECT COUNT(*) AS cnt FROM skills WHERE verification_status = 'verified'").get().cnt,
      collaborations: db.prepare('SELECT COUNT(*) AS cnt FROM collaborations').get().cnt,
      completed_collaborations: db.prepare("SELECT COUNT(*) AS cnt FROM collaborations WHERE status = 'completed'").get().cnt,
      reviews: db.prepare('SELECT COUNT(*) AS cnt FROM reviews').get().cnt,
    };

    const skills = db.prepare(`
      SELECT s.*, u.name AS user_name, u.email AS user_email, u.category AS user_category, u.avatar_url AS user_avatar
      FROM skills s
      JOIN users u ON u.id = s.user_id
      ORDER BY CASE s.verification_status WHEN 'pending' THEN 0 WHEN 'unverified' THEN 1 WHEN 'verified' THEN 2 ELSE 3 END, s.id DESC
    `).all();

    const users = db.prepare(`
      SELECT u.*,
        (SELECT COUNT(*) FROM skills s WHERE s.user_id = u.id) AS skill_count,
        (SELECT COUNT(*) FROM skills s WHERE s.user_id = u.id AND s.verification_status = 'verified') AS verified_count,
        (SELECT COUNT(*) FROM posts p WHERE p.user_id = u.id) AS post_count
      FROM users u
      ORDER BY u.id ASC
    `).all().map((u) => sanitizeUser(u));

    const posts = db.prepare(`
      SELECT p.*, u.name AS author_name, u.email AS author_email
      FROM posts p
      JOIN users u ON u.id = p.user_id
      ORDER BY p.id DESC
    `).all();

    res.json({ stats, skills, users, posts });
  });

  // Verify / reject / revoke a skill
  router.put('/skills/:id/verify', (req, res) => {
    const skillId = Number(req.params.id);
    const status = String(req.body.status || '').trim();
    const note = String(req.body.note || '').trim().slice(0, 300);

    if (!['verified', 'rejected', 'unverified'].includes(status)) {
      return res.status(400).json({ error: 'Status must be verified, rejected, or unverified.' });
    }

    const skill = db.prepare('SELECT * FROM skills WHERE id = ?').get(skillId);
    if (!skill) {
      return res.status(404).json({ error: 'Skill not found.' });
    }

    const verifiedAt = status === 'verified' ? new Date().toISOString().replace('T', ' ').slice(0, 19) : null;
    const verifiedBy = status === 'verified' ? req.user.id : null;

    db.prepare(`
      UPDATE skills
      SET verification_status = ?, verification_note = ?, verified_by = ?, verified_at = ?
      WHERE id = ?
    `).run(status, note, verifiedBy, verifiedAt, skillId);

    const statusLabel = status === 'verified' ? 'verified with a badge' : status === 'rejected' ? 'needs more proof' : 'set to unverified';
    createNotification(
      skill.user_id,
      'skill',
      `Skill ${status}: ${skill.name}`,
      note ? `Admin marked "${skill.name}" as ${statusLabel}. Note: ${note}` : `Admin marked "${skill.name}" as ${statusLabel}.`,
      `/profile/${skill.user_id}`
    );

    const updated = db.prepare(`
      SELECT s.*, u.name AS user_name, u.email AS user_email, u.category AS user_category, u.avatar_url AS user_avatar
      FROM skills s JOIN users u ON u.id = s.user_id WHERE s.id = ?
    `).get(skillId);

    res.json({ skill: updated });
  });

  // Suspend or restore user
  router.put('/users/:id/suspend', (req, res) => {
    const userId = Number(req.params.id);
    if (userId === req.user.id) {
      return res.status(400).json({ error: 'You cannot suspend your own admin account.' });
    }
    const user = db.prepare('SELECT * FROM users WHERE id = ?').get(userId);
    if (!user) {
      return res.status(404).json({ error: 'User not found.' });
    }
    const suspend = req.body.is_suspended ? 1 : 0;
    db.prepare('UPDATE users SET is_suspended = ? WHERE id = ?').run(suspend, userId);
    res.json({ user: sanitizeUser(db.prepare('SELECT * FROM users WHERE id = ?').get(userId)) });
  });

  // Delete user
  router.delete('/users/:id', (req, res) => {
    const userId = Number(req.params.id);
    if (userId === req.user.id) {
      return res.status(400).json({ error: 'You cannot delete your own admin account.' });
    }
    const user = db.prepare('SELECT * FROM users WHERE id = ?').get(userId);
    if (!user) {
      return res.status(404).json({ error: 'User not found.' });
    }
    if (user.avatar_url) safeRemoveFile(user.avatar_url);
    const skills = db.prepare('SELECT proof_url FROM skills WHERE user_id = ?').all(userId);
    for (const s of skills) if (s.proof_url) safeRemoveFile(s.proof_url);
    const posts = db.prepare('SELECT proof_url FROM posts WHERE user_id = ?').all(userId);
    for (const p of posts) if (p.proof_url) safeRemoveFile(p.proof_url);
    const items = db.prepare('SELECT proof_url FROM portfolio_items WHERE user_id = ?').all(userId);
    for (const it of items) if (it.proof_url) safeRemoveFile(it.proof_url);

    db.prepare('DELETE FROM users WHERE id = ?').run(userId);
    res.json({ message: 'User deleted.' });
  });

  // Delete post
  router.delete('/posts/:id', (req, res) => {
    const postId = Number(req.params.id);
    const post = db.prepare('SELECT * FROM posts WHERE id = ?').get(postId);
    if (!post) {
      return res.status(404).json({ error: 'Post not found.' });
    }
    if (post.proof_url) safeRemoveFile(post.proof_url);
    db.prepare('DELETE FROM posts WHERE id = ?').run(postId);
    res.json({ message: 'Post deleted.' });
  });

  // Reset demo data
  router.post('/reset-demo', (_req, res) => {
    seedDemoData({ force: true });
    res.json({ message: 'Demo data has been reset to its fresh initial state.' });
  });

  return router;
}

module.exports = { createAdminRouter };
