const express = require('express');
const { db, CATEGORIES, createNotification } = require('../db');
const { proofUpload, enforceProofFileSize, safeRemoveFile, isValidHttpUrl } = require('../upload');

const ALLOWED_TYPES = ['idea', 'opportunity', 'wanted'];
const ALLOWED_APP_STATUSES = ['pending', 'shortlisted', 'accepted', 'declined'];

function hydratePost(row, currentUserId = null) {
  const appCount = db.prepare('SELECT COUNT(*) AS cnt FROM applications WHERE post_id = ?').get(row.id).cnt;
  let userApplied = null;
  if (currentUserId) {
    userApplied = db.prepare(
      'SELECT id, status FROM applications WHERE post_id = ? AND applicant_id = ?'
    ).get(row.id, currentUserId) || null;
  }
  const authorVerified = Boolean(
    db.prepare("SELECT 1 FROM skills WHERE user_id = ? AND verification_status = 'verified' LIMIT 1").get(row.user_id)
  );
  return {
    ...row,
    author_verified: authorVerified,
    application_count: appCount,
    my_application: userApplied,
  };
}

function createPostsRouter({ requireAuth, attachOptionalUser }) {
  const router = express.Router();

  // List & filter posts
  router.get('/', attachOptionalUser, (req, res) => {
    const type = String(req.query.type || '').trim();
    const category = String(req.query.category || '').trim();
    const status = String(req.query.status || '').trim();
    const q = String(req.query.q || '').trim().toLowerCase();
    const userId = req.query.userId ? Number(req.query.userId) : null;

    const where = ['u.is_suspended = 0'];
    const params = [];

    if (type && ALLOWED_TYPES.includes(type)) {
      where.push('p.type = ?');
      params.push(type);
    }
    if (category && category !== 'All') {
      where.push('p.category = ?');
      params.push(category);
    }
    if (status === 'open' || status === 'closed') {
      where.push('p.status = ?');
      params.push(status);
    }
    if (userId && Number.isInteger(userId)) {
      where.push('p.user_id = ?');
      params.push(userId);
    }
    if (q) {
      where.push('(LOWER(p.title) LIKE ? OR LOWER(p.description) LIKE ? OR LOWER(p.skills_needed) LIKE ? OR LOWER(u.name) LIKE ?)');
      const like = `%${q}%`;
      params.push(like, like, like, like);
    }

    const rows = db.prepare(`
      SELECT p.*, u.name AS author_name, u.avatar_url AS author_avatar, u.headline AS author_headline, u.location AS author_location
      FROM posts p
      JOIN users u ON u.id = p.user_id
      WHERE ${where.join(' AND ')}
      ORDER BY p.id DESC
    `).all(...params);

    const posts = rows.map((r) => hydratePost(r, req.user ? req.user.id : null));
    res.json({ posts });
  });

  // Get single post
  router.get('/:id', attachOptionalUser, (req, res) => {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      return res.status(400).json({ error: 'Invalid post ID.' });
    }
    const row = db.prepare(`
      SELECT p.*, u.name AS author_name, u.avatar_url AS author_avatar, u.headline AS author_headline, u.location AS author_location, u.category AS author_category
      FROM posts p
      JOIN users u ON u.id = p.user_id
      WHERE p.id = ?
    `).get(id);
    if (!row) {
      return res.status(404).json({ error: 'Post not found.' });
    }

    const post = hydratePost(row, req.user ? req.user.id : null);
    let applications = [];
    if (req.user && (req.user.id === row.user_id || req.user.role === 'admin')) {
      applications = db.prepare(`
        SELECT a.*, u.name AS applicant_name, u.avatar_url AS applicant_avatar, u.headline AS applicant_headline, u.location AS applicant_location, u.category AS applicant_category,
          EXISTS (SELECT 1 FROM skills s WHERE s.user_id = u.id AND s.verification_status = 'verified') AS applicant_verified
        FROM applications a
        JOIN users u ON u.id = a.applicant_id
        WHERE a.post_id = ?
        ORDER BY a.id DESC
      `).all(id).map((a) => ({ ...a, applicant_verified: Boolean(a.applicant_verified) }));
    }

    res.json({ post, applications });
  });

  // Create post (idea / opportunity / wanted) with optional proof upload or link
  router.post('/', requireAuth, (req, res) => {
    proofUpload.single('proof')(req, res, (err) => {
      if (err) {
        return res.status(400).json({ error: err.message || 'Invalid proof file.' });
      }
      const sizeCheck = enforceProofFileSize(req.file);
      if (!sizeCheck.ok) {
        return res.status(400).json({ error: sizeCheck.error });
      }

      const type = String(req.body.type || 'idea').trim();
      const title = String(req.body.title || '').trim().slice(0, 140);
      const description = String(req.body.description || '').trim().slice(0, 2500);
      const category = CATEGORIES.includes(req.body.category) ? req.body.category : req.user.category;
      const skillsNeeded = String(req.body.skills_needed || '').trim().slice(0, 300);
      const location = String(req.body.location || '').trim().slice(0, 120);
      const compensation = String(req.body.compensation || '').trim().slice(0, 120);
      const deadline = String(req.body.deadline || '').trim().slice(0, 40);
      const externalLink = String(req.body.external_link || '').trim();

      if (!ALLOWED_TYPES.includes(type)) {
        if (req.file) safeRemoveFile(req.file.path);
        return res.status(400).json({ error: 'Post type must be idea, opportunity, or wanted.' });
      }
      if (title.length < 4) {
        if (req.file) safeRemoveFile(req.file.path);
        return res.status(400).json({ error: 'Title must be at least 4 characters.' });
      }
      if (description.length < 10) {
        if (req.file) safeRemoveFile(req.file.path);
        return res.status(400).json({ error: 'Description must be at least 10 characters.' });
      }
      if (externalLink && !isValidHttpUrl(externalLink)) {
        if (req.file) safeRemoveFile(req.file.path);
        return res.status(400).json({ error: 'Link must start with http:// or https://.' });
      }

      let proofUrl = '';
      let proofType = '';
      if (req.file) {
        proofUrl = `/uploads/${req.file.filename}`;
        proofType = sizeCheck.proofType;
      } else if (externalLink) {
        proofType = 'link';
      }

      const result = db.prepare(`
        INSERT INTO posts (user_id, type, title, description, category, skills_needed, location, compensation, deadline, proof_url, proof_type, external_link, status)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'open')
      `).run(
        req.user.id, type, title, description, category, skillsNeeded, location,
        compensation, deadline, proofUrl, proofType, externalLink
      );

      const created = db.prepare(`
        SELECT p.*, u.name AS author_name, u.avatar_url AS author_avatar, u.headline AS author_headline, u.location AS author_location
        FROM posts p JOIN users u ON u.id = p.user_id WHERE p.id = ?
      `).get(Number(result.lastInsertRowid));

      res.status(201).json({ post: hydratePost(created, req.user.id) });
    });
  });

  // Update own post (or admin)
  router.put('/:id', requireAuth, (req, res) => {
    const id = Number(req.params.id);
    const existing = db.prepare('SELECT * FROM posts WHERE id = ?').get(id);
    if (!existing) {
      return res.status(404).json({ error: 'Post not found.' });
    }
    if (existing.user_id !== req.user.id && req.user.role !== 'admin') {
      return res.status(403).json({ error: 'You can only edit your own posts.' });
    }

    const title = String(req.body.title ?? existing.title).trim().slice(0, 140);
    const description = String(req.body.description ?? existing.description).trim().slice(0, 2500);
    const category = CATEGORIES.includes(req.body.category) ? req.body.category : existing.category;
    const skillsNeeded = String(req.body.skills_needed ?? existing.skills_needed).trim().slice(0, 300);
    const location = String(req.body.location ?? existing.location).trim().slice(0, 120);
    const compensation = String(req.body.compensation ?? existing.compensation).trim().slice(0, 120);
    const deadline = String(req.body.deadline ?? existing.deadline).trim().slice(0, 40);
    const externalLink = String(req.body.external_link ?? existing.external_link).trim();
    const status = req.body.status === 'closed' || req.body.status === 'open' ? req.body.status : existing.status;

    if (title.length < 4 || description.length < 10) {
      return res.status(400).json({ error: 'Title (4+ chars) and description (10+ chars) are required.' });
    }
    if (externalLink && !isValidHttpUrl(externalLink)) {
      return res.status(400).json({ error: 'Link must start with http:// or https://.' });
    }

    db.prepare(`
      UPDATE posts
      SET title = ?, description = ?, category = ?, skills_needed = ?, location = ?, compensation = ?, deadline = ?, external_link = ?, status = ?
      WHERE id = ?
    `).run(title, description, category, skillsNeeded, location, compensation, deadline, externalLink, status, id);

    const updated = db.prepare(`
      SELECT p.*, u.name AS author_name, u.avatar_url AS author_avatar, u.headline AS author_headline, u.location AS author_location
      FROM posts p JOIN users u ON u.id = p.user_id WHERE p.id = ?
    `).get(id);
    res.json({ post: hydratePost(updated, req.user.id) });
  });

  // Delete own post (or admin)
  router.delete('/:id', requireAuth, (req, res) => {
    const id = Number(req.params.id);
    const existing = db.prepare('SELECT * FROM posts WHERE id = ?').get(id);
    if (!existing) {
      return res.status(404).json({ error: 'Post not found.' });
    }
    if (existing.user_id !== req.user.id && req.user.role !== 'admin') {
      return res.status(403).json({ error: 'You can only delete your own posts.' });
    }
    if (existing.proof_url) safeRemoveFile(existing.proof_url);
    db.prepare('DELETE FROM posts WHERE id = ?').run(id);
    res.json({ message: 'Post deleted.' });
  });

  // Apply to an opportunity post
  router.post('/:id/apply', requireAuth, (req, res) => {
    const postId = Number(req.params.id);
    const post = db.prepare('SELECT * FROM posts WHERE id = ?').get(postId);
    if (!post) {
      return res.status(404).json({ error: 'Opportunity not found.' });
    }
    if (post.type !== 'opportunity') {
      return res.status(400).json({ error: 'Applications are only for opportunity posts. Use collaboration requests for other posts.' });
    }
    if (post.status !== 'open') {
      return res.status(400).json({ error: 'This opportunity is closed.' });
    }
    if (post.user_id === req.user.id) {
      return res.status(400).json({ error: 'You cannot apply to your own opportunity.' });
    }

    const message = String(req.body.message || '').trim().slice(0, 1200);
    const portfolioLink = String(req.body.portfolio_link || '').trim();
    if (message.length < 10) {
      return res.status(400).json({ error: 'Please write a short cover note (at least 10 characters).' });
    }
    if (portfolioLink && !isValidHttpUrl(portfolioLink)) {
      return res.status(400).json({ error: 'Portfolio link must start with http:// or https://.' });
    }

    const dup = db.prepare('SELECT id FROM applications WHERE post_id = ? AND applicant_id = ?').get(postId, req.user.id);
    if (dup) {
      return res.status(409).json({ error: 'You have already applied to this opportunity.' });
    }

    const result = db.prepare(`
      INSERT INTO applications (post_id, applicant_id, message, portfolio_link, status)
      VALUES (?, ?, ?, ?, 'pending')
    `).run(postId, req.user.id, message, portfolioLink);

    createNotification(
      post.user_id,
      'application',
      'New opportunity application',
      `${req.user.name} applied to "${post.title}".`,
      `/posts/${postId}`
    );

    const application = db.prepare('SELECT * FROM applications WHERE id = ?').get(Number(result.lastInsertRowid));
    res.status(201).json({ application });
  });

  // Update application status (post owner only)
  router.put('/:id/applications/:appId', requireAuth, (req, res) => {
    const postId = Number(req.params.id);
    const appId = Number(req.params.appId);
    const status = String(req.body.status || '').trim();

    if (!ALLOWED_APP_STATUSES.includes(status)) {
      return res.status(400).json({ error: 'Invalid application status.' });
    }
    const post = db.prepare('SELECT * FROM posts WHERE id = ?').get(postId);
    if (!post) {
      return res.status(404).json({ error: 'Post not found.' });
    }
    if (post.user_id !== req.user.id && req.user.role !== 'admin') {
      return res.status(403).json({ error: 'Only the opportunity owner can update application statuses.' });
    }

    const application = db.prepare('SELECT * FROM applications WHERE id = ? AND post_id = ?').get(appId, postId);
    if (!application) {
      return res.status(404).json({ error: 'Application not found.' });
    }

    db.prepare('UPDATE applications SET status = ? WHERE id = ?').run(status, appId);
    createNotification(
      application.applicant_id,
      'application',
      `Application ${status}`,
      `Your application for "${post.title}" was marked as ${status}.`,
      `/posts/${postId}`
    );

    res.json({ application: db.prepare('SELECT * FROM applications WHERE id = ?').get(appId) });
  });

  return router;
}

module.exports = { createPostsRouter };
