const express = require('express');
const { db, CATEGORIES, sanitizeUser, createNotification } = require('../db');
const { proofUpload, avatarUpload, enforceProofFileSize, safeRemoveFile, isValidHttpUrl } = require('../upload');

const ALLOWED_LEVELS = ['Beginner', 'Intermediate', 'Advanced', 'Expert'];
const ALLOWED_AVAILABILITY = ['available', 'busy', 'open_to_collab'];

function hydrateUserSummary(user) {
  const skills = db.prepare(
    'SELECT id, name, level, verification_status FROM skills WHERE user_id = ? ORDER BY (verification_status = \'verified\') DESC, id ASC'
  ).all(user.id);
  const reviewStats = db.prepare(
    'SELECT COUNT(*) AS count, ROUND(AVG(rating), 1) AS avg_rating FROM reviews WHERE reviewee_id = ?'
  ).get(user.id);
  const postCount = db.prepare('SELECT COUNT(*) AS cnt FROM posts WHERE user_id = ?').get(user.id).cnt;
  const completedCollabs = db.prepare(
    "SELECT COUNT(*) AS cnt FROM collaborations WHERE (requester_id = ? OR recipient_id = ?) AND status = 'completed'"
  ).get(user.id, user.id).cnt;

  return {
    ...user,
    skills,
    verified_skills_count: skills.filter((s) => s.verification_status === 'verified').length,
    is_verified: skills.some((s) => s.verification_status === 'verified'),
    rating_count: reviewStats.count || 0,
    avg_rating: reviewStats.avg_rating || null,
    post_count: postCount,
    completed_collabs: completedCollabs,
  };
}

function createUsersRouter({ requireAuth }) {
  const router = express.Router();

  // Discover people with search & filters
  router.get('/', (req, res) => {
    const q = String(req.query.q || '').trim().toLowerCase();
    const category = String(req.query.category || '').trim();
    const location = String(req.query.location || '').trim().toLowerCase();
    const availability = String(req.query.availability || '').trim();
    const skill = String(req.query.skill || '').trim().toLowerCase();
    const verifiedOnly = req.query.verified === 'true' || req.query.verified === '1';
    const includeAdmin = req.query.includeAdmin === 'true';

    const where = ['u.is_suspended = 0'];
    const params = [];

    if (!includeAdmin) {
      where.push("u.role = 'user'");
    }
    if (category && category !== 'All') {
      where.push('u.category = ?');
      params.push(category);
    }
    if (availability && ALLOWED_AVAILABILITY.includes(availability)) {
      where.push('u.availability = ?');
      params.push(availability);
    }
    if (location) {
      where.push('LOWER(u.location) LIKE ?');
      params.push(`%${location}%`);
    }
    if (q) {
      where.push(`(
        LOWER(u.name) LIKE ?
        OR LOWER(u.headline) LIKE ?
        OR LOWER(u.bio) LIKE ?
        OR LOWER(u.location) LIKE ?
        OR LOWER(u.category) LIKE ?
        OR EXISTS (SELECT 1 FROM skills s WHERE s.user_id = u.id AND LOWER(s.name) LIKE ?)
      )`);
      const like = `%${q}%`;
      params.push(like, like, like, like, like, like);
    }
    if (skill) {
      where.push('EXISTS (SELECT 1 FROM skills s WHERE s.user_id = u.id AND LOWER(s.name) LIKE ?)');
      params.push(`%${skill}%`);
    }
    if (verifiedOnly) {
      where.push("EXISTS (SELECT 1 FROM skills s WHERE s.user_id = u.id AND s.verification_status = 'verified')");
    }

    const sql = `SELECT u.* FROM users u WHERE ${where.join(' AND ')} ORDER BY u.created_at DESC`;
    const rows = db.prepare(sql).all(...params);
    const users = rows.map((r) => hydrateUserSummary(sanitizeUser(r)));
    res.json({ users });
  });

  // Public overview stats for Landing page
  router.get('/meta/overview', (_req, res) => {
    const creators = db.prepare("SELECT COUNT(*) AS cnt FROM users WHERE role = 'user' AND is_suspended = 0").get().cnt;
    const posts = db.prepare('SELECT COUNT(*) AS cnt FROM posts').get().cnt;
    const collabs = db.prepare("SELECT COUNT(*) AS cnt FROM collaborations WHERE status IN ('accepted', 'completed')").get().cnt;
    const verifiedSkills = db.prepare("SELECT COUNT(*) AS cnt FROM skills WHERE verification_status = 'verified'").get().cnt;
    res.json({ categories: CATEGORIES, stats: { creators, posts, collabs, verifiedSkills } });
  });

  // Get full profile
  router.get('/:id', (req, res) => {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      return res.status(400).json({ error: 'Invalid user ID.' });
    }
    const row = db.prepare('SELECT * FROM users WHERE id = ?').get(id);
    if (!row) {
      return res.status(404).json({ error: 'Profile not found.' });
    }
    const user = sanitizeUser(row);
    const skills = db.prepare(
      'SELECT id, user_id, name, level, proof_url, proof_type, verification_status, verification_note, verified_at, created_at FROM skills WHERE user_id = ? ORDER BY (verification_status = \'verified\') DESC, id DESC'
    ).all(id);
    const portfolio = db.prepare(
      'SELECT * FROM portfolio_items WHERE user_id = ? ORDER BY id DESC'
    ).all(id);
    const posts = db.prepare(
      'SELECT * FROM posts WHERE user_id = ? ORDER BY id DESC'
    ).all(id);
    const reviews = db.prepare(`
      SELECT r.*, u.name AS reviewer_name, u.avatar_url AS reviewer_avatar, u.category AS reviewer_category, c.title AS collaboration_title
      FROM reviews r
      JOIN users u ON u.id = r.reviewer_id
      JOIN collaborations c ON c.id = r.collaboration_id
      WHERE r.reviewee_id = ?
      ORDER BY r.id DESC
    `).all(id);
    const reviewStats = db.prepare(
      'SELECT COUNT(*) AS count, ROUND(AVG(rating), 1) AS avg_rating FROM reviews WHERE reviewee_id = ?'
    ).get(id);
    const completedCollabs = db.prepare(
      "SELECT COUNT(*) AS cnt FROM collaborations WHERE (requester_id = ? OR recipient_id = ?) AND status = 'completed'"
    ).get(id, id).cnt;

    res.json({
      user: {
        ...user,
        is_verified: skills.some((s) => s.verification_status === 'verified'),
        verified_skills_count: skills.filter((s) => s.verification_status === 'verified').length,
        rating_count: reviewStats.count || 0,
        avg_rating: reviewStats.avg_rating || null,
        completed_collabs: completedCollabs,
      },
      skills,
      portfolio,
      posts,
      reviews,
    });
  });

  // Update own profile
  router.put('/me/profile', requireAuth, (req, res) => {
    const name = String(req.body.name || '').trim();
    const headline = String(req.body.headline || '').trim().slice(0, 140);
    const bio = String(req.body.bio || '').trim().slice(0, 1200);
    const location = String(req.body.location || '').trim().slice(0, 100);
    const category = CATEGORIES.includes(req.body.category) ? req.body.category : req.user.category;
    const availability = ALLOWED_AVAILABILITY.includes(req.body.availability) ? req.body.availability : req.user.availability;

    if (name.length < 2 || name.length > 80) {
      return res.status(400).json({ error: 'Name must be between 2 and 80 characters.' });
    }

    db.prepare(`
      UPDATE users SET name = ?, headline = ?, bio = ?, location = ?, category = ?, availability = ?
      WHERE id = ?
    `).run(name, headline, bio, location, category, availability, req.user.id);

    const updated = sanitizeUser(db.prepare('SELECT * FROM users WHERE id = ?').get(req.user.id));
    res.json({ user: updated });
  });

  // Upload own avatar photo
  router.post('/me/avatar', requireAuth, (req, res) => {
    avatarUpload.single('avatar')(req, res, (err) => {
      if (err) {
        return res.status(400).json({ error: err.message || 'Invalid image upload.' });
      }
      if (!req.file) {
        return res.status(400).json({ error: 'Please select an image file.' });
      }
      const oldAvatar = req.user.avatar_url;
      const newUrl = `/uploads/${req.file.filename}`;
      db.prepare('UPDATE users SET avatar_url = ? WHERE id = ?').run(newUrl, req.user.id);
      if (oldAvatar && oldAvatar !== newUrl) {
        safeRemoveFile(oldAvatar);
      }
      const updated = sanitizeUser(db.prepare('SELECT * FROM users WHERE id = ?').get(req.user.id));
      res.json({ user: updated });
    });
  });

  // Add skill (with optional proof file or link)
  router.post('/me/skills', requireAuth, (req, res) => {
    proofUpload.single('proof')(req, res, (err) => {
      if (err) {
        return res.status(400).json({ error: err.message || 'Invalid proof file.' });
      }
      const sizeCheck = enforceProofFileSize(req.file);
      if (!sizeCheck.ok) {
        return res.status(400).json({ error: sizeCheck.error });
      }

      const name = String(req.body.name || '').trim().slice(0, 60);
      const level = ALLOWED_LEVELS.includes(req.body.level) ? req.body.level : 'Intermediate';
      const requestVerification = req.body.requestVerification === 'true' || req.body.requestVerification === true;
      const proofLink = String(req.body.proof_link || '').trim();

      if (name.length < 2) {
        if (req.file) safeRemoveFile(req.file.path);
        return res.status(400).json({ error: 'Skill name must be at least 2 characters.' });
      }
      if (proofLink && !isValidHttpUrl(proofLink)) {
        if (req.file) safeRemoveFile(req.file.path);
        return res.status(400).json({ error: 'Proof link must start with http:// or https://.' });
      }

      const dup = db.prepare('SELECT id FROM skills WHERE user_id = ? AND LOWER(name) = LOWER(?)').get(req.user.id, name);
      if (dup) {
        if (req.file) safeRemoveFile(req.file.path);
        return res.status(409).json({ error: 'You already added this skill.' });
      }

      let proofUrl = '';
      let proofType = '';
      if (req.file) {
        proofUrl = `/uploads/${req.file.filename}`;
        proofType = sizeCheck.proofType;
      } else if (proofLink) {
        proofUrl = proofLink;
        proofType = 'link';
      }

      const status = requestVerification ? 'pending' : 'unverified';
      const result = db.prepare(`
        INSERT INTO skills (user_id, name, level, proof_url, proof_type, verification_status)
        VALUES (?, ?, ?, ?, ?, ?)
      `).run(req.user.id, name, level, proofUrl, proofType, status);

      if (status === 'pending') {
        const admins = db.prepare("SELECT id FROM users WHERE role = 'admin'").all();
        for (const a of admins) {
          createNotification(a.id, 'verification', 'Skill verification requested', `${req.user.name} requested verification for "${name}".`, '/admin');
        }
      }

      const skill = db.prepare('SELECT * FROM skills WHERE id = ?').get(Number(result.lastInsertRowid));
      res.status(201).json({ skill });
    });
  });

  // Request verification for an existing skill (with optional proof update)
  router.post('/me/skills/:skillId/request-verification', requireAuth, (req, res) => {
    proofUpload.single('proof')(req, res, (err) => {
      if (err) {
        return res.status(400).json({ error: err.message || 'Invalid proof file.' });
      }
      const sizeCheck = enforceProofFileSize(req.file);
      if (!sizeCheck.ok) {
        return res.status(400).json({ error: sizeCheck.error });
      }

      const skillId = Number(req.params.skillId);
      const skill = db.prepare('SELECT * FROM skills WHERE id = ?').get(skillId);
      if (!skill) {
        if (req.file) safeRemoveFile(req.file.path);
        return res.status(404).json({ error: 'Skill not found.' });
      }
      if (skill.user_id !== req.user.id) {
        if (req.file) safeRemoveFile(req.file.path);
        return res.status(403).json({ error: 'You can only update your own skills.' });
      }

      const proofLink = String(req.body.proof_link || '').trim();
      if (proofLink && !isValidHttpUrl(proofLink)) {
        if (req.file) safeRemoveFile(req.file.path);
        return res.status(400).json({ error: 'Proof link must start with http:// or https://.' });
      }

      let proofUrl = skill.proof_url;
      let proofType = skill.proof_type;
      if (req.file) {
        if (skill.proof_url && skill.proof_url.startsWith('/uploads/')) safeRemoveFile(skill.proof_url);
        proofUrl = `/uploads/${req.file.filename}`;
        proofType = sizeCheck.proofType;
      } else if (proofLink) {
        proofUrl = proofLink;
        proofType = 'link';
      }

      db.prepare(`
        UPDATE skills SET proof_url = ?, proof_type = ?, verification_status = 'pending', verification_note = ''
        WHERE id = ?
      `).run(proofUrl, proofType, skillId);

      const admins = db.prepare("SELECT id FROM users WHERE role = 'admin'").all();
      for (const a of admins) {
        createNotification(a.id, 'verification', 'Skill verification requested', `${req.user.name} requested verification for "${skill.name}".`, '/admin');
      }

      const updated = db.prepare('SELECT * FROM skills WHERE id = ?').get(skillId);
      res.json({ skill: updated });
    });
  });

  // Delete own skill
  router.delete('/me/skills/:skillId', requireAuth, (req, res) => {
    const skillId = Number(req.params.skillId);
    const skill = db.prepare('SELECT * FROM skills WHERE id = ?').get(skillId);
    if (!skill) {
      return res.status(404).json({ error: 'Skill not found.' });
    }
    if (skill.user_id !== req.user.id) {
      return res.status(403).json({ error: 'You can only delete your own skills.' });
    }
    if (skill.proof_url && skill.proof_url.startsWith('/uploads/')) {
      safeRemoveFile(skill.proof_url);
    }
    db.prepare('DELETE FROM skills WHERE id = ?').run(skillId);
    res.json({ message: 'Skill removed.' });
  });

  // Add portfolio item with proof upload or link
  router.post('/me/portfolio', requireAuth, (req, res) => {
    proofUpload.single('proof')(req, res, (err) => {
      if (err) {
        return res.status(400).json({ error: err.message || 'Invalid proof file.' });
      }
      const sizeCheck = enforceProofFileSize(req.file);
      if (!sizeCheck.ok) {
        return res.status(400).json({ error: sizeCheck.error });
      }

      const title = String(req.body.title || '').trim().slice(0, 120);
      const description = String(req.body.description || '').trim().slice(0, 1000);
      const category = CATEGORIES.includes(req.body.category) ? req.body.category : req.user.category;
      const externalLink = String(req.body.external_link || '').trim();

      if (title.length < 3) {
        if (req.file) safeRemoveFile(req.file.path);
        return res.status(400).json({ error: 'Title must be at least 3 characters.' });
      }
      if (externalLink && !isValidHttpUrl(externalLink)) {
        if (req.file) safeRemoveFile(req.file.path);
        return res.status(400).json({ error: 'Link must start with http:// or https://.' });
      }
      if (!req.file && !externalLink) {
        return res.status(400).json({ error: 'Please attach a proof file (image, PDF, or video) or provide a valid proof link.' });
      }

      const proofUrl = req.file ? `/uploads/${req.file.filename}` : '';
      const proofType = req.file ? sizeCheck.proofType : 'link';

      const result = db.prepare(`
        INSERT INTO portfolio_items (user_id, title, description, category, proof_url, proof_type, external_link)
        VALUES (?, ?, ?, ?, ?, ?, ?)
      `).run(req.user.id, title, description, category, proofUrl, proofType, externalLink);

      const item = db.prepare('SELECT * FROM portfolio_items WHERE id = ?').get(Number(result.lastInsertRowid));
      res.status(201).json({ item });
    });
  });

  // Delete own portfolio item
  router.delete('/me/portfolio/:itemId', requireAuth, (req, res) => {
    const itemId = Number(req.params.itemId);
    const item = db.prepare('SELECT * FROM portfolio_items WHERE id = ?').get(itemId);
    if (!item) {
      return res.status(404).json({ error: 'Portfolio item not found.' });
    }
    if (item.user_id !== req.user.id) {
      return res.status(403).json({ error: 'You can only delete your own portfolio items.' });
    }
    if (item.proof_url) safeRemoveFile(item.proof_url);
    db.prepare('DELETE FROM portfolio_items WHERE id = ?').run(itemId);
    res.json({ message: 'Portfolio item removed.' });
  });

  return router;
}

module.exports = { createUsersRouter };
