const express = require('express');
const { db, createNotification } = require('../db');

function createReviewsRouter({ requireAuth }) {
  const router = express.Router();

  // Create review (only after collaboration completion, once per person per collab)
  router.post('/', requireAuth, (req, res) => {
    const collaborationId = Number(req.body.collaboration_id);
    const rating = Number(req.body.rating);
    const comment = String(req.body.comment || '').trim().slice(0, 1000);

    if (!Number.isInteger(collaborationId) || collaborationId <= 0) {
      return res.status(400).json({ error: 'Invalid collaboration ID.' });
    }
    if (!Number.isInteger(rating) || rating < 1 || rating > 5) {
      return res.status(400).json({ error: 'Rating must be an integer between 1 and 5.' });
    }
    if (comment.length < 4) {
      return res.status(400).json({ error: 'Please add a short review comment (at least 4 characters).' });
    }

    const collab = db.prepare('SELECT * FROM collaborations WHERE id = ?').get(collaborationId);
    if (!collab) {
      return res.status(404).json({ error: 'Collaboration not found.' });
    }
    if (collab.requester_id !== req.user.id && collab.recipient_id !== req.user.id) {
      return res.status(403).json({ error: 'Only collaboration participants can submit a review.' });
    }
    if (collab.status !== 'completed') {
      return res.status(400).json({ error: 'Ratings and reviews are only allowed after the collaboration is completed.' });
    }

    const revieweeId = collab.requester_id === req.user.id ? collab.recipient_id : collab.requester_id;
    const dup = db.prepare(
      'SELECT id FROM reviews WHERE collaboration_id = ? AND reviewer_id = ? AND reviewee_id = ?'
    ).get(collaborationId, req.user.id, revieweeId);
    if (dup) {
      return res.status(409).json({ error: 'You have already rated your collaborator for this project.' });
    }

    const result = db.prepare(`
      INSERT INTO reviews (collaboration_id, reviewer_id, reviewee_id, rating, comment)
      VALUES (?, ?, ?, ?, ?)
    `).run(collaborationId, req.user.id, revieweeId, rating, comment);

    createNotification(
      revieweeId,
      'review',
      `New ${rating}-star review`,
      `${req.user.name} rated you ${rating}/5 for "${collab.title}".`,
      `/profile/${revieweeId}`
    );

    const review = db.prepare(`
      SELECT r.*, u.name AS reviewer_name, u.avatar_url AS reviewer_avatar
      FROM reviews r JOIN users u ON u.id = r.reviewer_id
      WHERE r.id = ?
    `).get(Number(result.lastInsertRowid));

    res.status(201).json({ review });
  });

  // Get reviews received by a user
  router.get('/user/:userId', (req, res) => {
    const userId = Number(req.params.userId);
    if (!Number.isInteger(userId) || userId <= 0) {
      return res.status(400).json({ error: 'Invalid user ID.' });
    }
    const reviews = db.prepare(`
      SELECT r.*, u.name AS reviewer_name, u.avatar_url AS reviewer_avatar, c.title AS collaboration_title
      FROM reviews r
      JOIN users u ON u.id = r.reviewer_id
      JOIN collaborations c ON c.id = r.collaboration_id
      WHERE r.reviewee_id = ?
      ORDER BY r.id DESC
    `).all(userId);
    const stats = db.prepare(
      'SELECT COUNT(*) AS count, ROUND(AVG(rating), 1) AS avg_rating FROM reviews WHERE reviewee_id = ?'
    ).get(userId);

    res.json({ reviews, count: stats.count || 0, avg_rating: stats.avg_rating || null });
  });

  return router;
}

module.exports = { createReviewsRouter };
