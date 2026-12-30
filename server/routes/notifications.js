const express = require('express');
const { db } = require('../db');

function createNotificationsRouter({ requireAuth }) {
  const router = express.Router();

  router.get('/', requireAuth, (req, res) => {
    const unreadOnly = req.query.unread === 'true';
    const sql = unreadOnly
      ? 'SELECT * FROM notifications WHERE user_id = ? AND is_read = 0 ORDER BY id DESC LIMIT 100'
      : 'SELECT * FROM notifications WHERE user_id = ? ORDER BY id DESC LIMIT 100';
    const notifications = db.prepare(sql).all(req.user.id).map((n) => ({
      ...n,
      is_read: Boolean(n.is_read),
    }));
    const unreadCount = db.prepare(
      'SELECT COUNT(*) AS cnt FROM notifications WHERE user_id = ? AND is_read = 0'
    ).get(req.user.id).cnt;

    res.json({ notifications, unread_count: unreadCount });
  });

  router.put('/:id/read', requireAuth, (req, res) => {
    const id = Number(req.params.id);
    const existing = db.prepare('SELECT id, user_id FROM notifications WHERE id = ?').get(id);
    if (!existing) {
      return res.status(404).json({ error: 'Notification not found.' });
    }
    if (existing.user_id !== req.user.id) {
      return res.status(403).json({ error: 'Cannot modify another user notification.' });
    }
    db.prepare('UPDATE notifications SET is_read = 1 WHERE id = ?').run(id);
    const unreadCount = db.prepare(
      'SELECT COUNT(*) AS cnt FROM notifications WHERE user_id = ? AND is_read = 0'
    ).get(req.user.id).cnt;
    res.json({ ok: true, unread_count: unreadCount });
  });

  router.put('/read-all', requireAuth, (req, res) => {
    db.prepare('UPDATE notifications SET is_read = 1 WHERE user_id = ?').run(req.user.id);
    res.json({ ok: true, unread_count: 0 });
  });

  return router;
}

module.exports = { createNotificationsRouter };
