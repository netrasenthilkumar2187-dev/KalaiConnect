const express = require('express');
const { db, createNotification } = require('../db');

function hydrateCollaboration(row, currentUserId) {
  const messageCount = db.prepare(
    'SELECT COUNT(*) AS cnt FROM messages WHERE collaboration_id = ?'
  ).get(row.id).cnt;
  const lastMessage = db.prepare(
    'SELECT body, sender_id, created_at FROM messages WHERE collaboration_id = ? ORDER BY id DESC LIMIT 1'
  ).get(row.id) || null;
  const myReview = db.prepare(
    'SELECT id, rating, comment, created_at FROM reviews WHERE collaboration_id = ? AND reviewer_id = ?'
  ).get(row.id, currentUserId) || null;
  const partnerReview = db.prepare(
    'SELECT id, rating, comment, created_at FROM reviews WHERE collaboration_id = ? AND reviewee_id = ?'
  ).get(row.id, currentUserId) || null;

  return {
    ...row,
    message_count: messageCount,
    last_message: lastMessage,
    my_review: myReview,
    partner_review: partnerReview,
  };
}

function selectCollabSql(extraWhere) {
  return `
    SELECT c.*,
      req_u.name AS requester_name, req_u.avatar_url AS requester_avatar, req_u.category AS requester_category, req_u.headline AS requester_headline,
      rec_u.name AS recipient_name, rec_u.avatar_url AS recipient_avatar, rec_u.category AS recipient_category, rec_u.headline AS recipient_headline,
      p.title AS post_title, p.type AS post_type
    FROM collaborations c
    JOIN users req_u ON req_u.id = c.requester_id
    JOIN users rec_u ON rec_u.id = c.recipient_id
    LEFT JOIN posts p ON p.id = c.post_id
    WHERE ${extraWhere}
  `;
}

function createCollaborationsRouter({ requireAuth }) {
  const router = express.Router();

  // List my collaborations
  router.get('/', requireAuth, (req, res) => {
    const status = String(req.query.status || '').trim();
    const params = [req.user.id, req.user.id];
    let where = '(c.requester_id = ? OR c.recipient_id = ?)';
    if (['pending', 'accepted', 'rejected', 'completed'].includes(status)) {
      where += ' AND c.status = ?';
      params.push(status);
    }

    const rows = db.prepare(`${selectCollabSql(where)} ORDER BY c.updated_at DESC, c.id DESC`).all(...params);
    const collaborations = rows.map((r) => hydrateCollaboration(r, req.user.id));
    res.json({ collaborations });
  });

  // Get single collaboration (participants only, or admin read)
  router.get('/:id', requireAuth, (req, res) => {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      return res.status(400).json({ error: 'Invalid collaboration ID.' });
    }
    const row = db.prepare(selectCollabSql('c.id = ?')).get(id);
    if (!row) {
      return res.status(404).json({ error: 'Collaboration not found.' });
    }
    const isParticipant = row.requester_id === req.user.id || row.recipient_id === req.user.id;
    if (!isParticipant && req.user.role !== 'admin') {
      return res.status(403).json({ error: 'You are not a participant in this collaboration.' });
    }

    const collaboration = hydrateCollaboration(row, req.user.id);
    const messages = (row.status === 'accepted' || row.status === 'completed')
      ? db.prepare(`
          SELECT m.*, u.name AS sender_name, u.avatar_url AS sender_avatar
          FROM messages m
          JOIN users u ON u.id = m.sender_id
          WHERE m.collaboration_id = ?
          ORDER BY m.id ASC
        `).all(id)
      : [];

    res.json({ collaboration, messages, is_participant: isParticipant });
  });

  // Send collaboration request
  router.post('/', requireAuth, (req, res) => {
    const recipientId = Number(req.body.recipient_id);
    const postId = req.body.post_id ? Number(req.body.post_id) : null;
    const title = String(req.body.title || '').trim().slice(0, 140);
    const message = String(req.body.message || '').trim().slice(0, 1200);

    if (!Number.isInteger(recipientId) || recipientId <= 0) {
      return res.status(400).json({ error: 'Please select a valid collaborator.' });
    }
    if (recipientId === req.user.id) {
      return res.status(400).json({ error: 'You cannot send a collaboration request to yourself.' });
    }
    if (title.length < 3) {
      return res.status(400).json({ error: 'Project title must be at least 3 characters.' });
    }
    if (message.length < 8) {
      return res.status(400).json({ error: 'Please include a brief collaboration message (at least 8 characters).' });
    }

    const recipient = db.prepare('SELECT id, name, is_suspended FROM users WHERE id = ?').get(recipientId);
    if (!recipient || recipient.is_suspended) {
      return res.status(404).json({ error: 'Collaborator not found or unavailable.' });
    }

    if (postId) {
      const post = db.prepare('SELECT id FROM posts WHERE id = ?').get(postId);
      if (!post) {
        return res.status(404).json({ error: 'Referenced post not found.' });
      }
    }

    const duplicate = db.prepare(`
      SELECT id FROM collaborations
      WHERE requester_id = ? AND recipient_id = ? AND LOWER(title) = LOWER(?) AND status IN ('pending', 'accepted')
    `).get(req.user.id, recipientId, title);
    if (duplicate) {
      return res.status(409).json({ error: 'An active or pending collaboration request with this title already exists.' });
    }

    const result = db.prepare(`
      INSERT INTO collaborations (requester_id, recipient_id, post_id, title, message, status)
      VALUES (?, ?, ?, ?, ?, 'pending')
    `).run(req.user.id, recipientId, postId, title, message);

    const newId = Number(result.lastInsertRowid);
    createNotification(
      recipientId,
      'collab',
      'New collaboration request',
      `${req.user.name} invited you to collaborate on "${title}".`,
      `/collaborations/${newId}`
    );

    const row = db.prepare(selectCollabSql('c.id = ?')).get(newId);
    res.status(201).json({ collaboration: hydrateCollaboration(row, req.user.id) });
  });

  // Accept or reject (recipient only)
  router.put('/:id/respond', requireAuth, (req, res) => {
    const id = Number(req.params.id);
    const action = String(req.body.action || '').trim();
    if (!['accept', 'reject'].includes(action)) {
      return res.status(400).json({ error: 'Action must be "accept" or "reject".' });
    }

    const collab = db.prepare('SELECT * FROM collaborations WHERE id = ?').get(id);
    if (!collab) {
      return res.status(404).json({ error: 'Collaboration not found.' });
    }
    if (collab.recipient_id !== req.user.id) {
      return res.status(403).json({ error: 'Only the recipient can accept or reject this request.' });
    }
    if (collab.status !== 'pending') {
      return res.status(400).json({ error: `This request has already been ${collab.status}.` });
    }

    const newStatus = action === 'accept' ? 'accepted' : 'rejected';
    db.prepare(
      "UPDATE collaborations SET status = ?, updated_at = datetime('now') WHERE id = ?"
    ).run(newStatus, id);

    createNotification(
      collab.requester_id,
      'collab',
      `Collaboration ${newStatus}`,
      `${req.user.name} ${newStatus === 'accepted' ? 'accepted' : 'declined'} "${collab.title}".`,
      `/collaborations/${id}`
    );

    const row = db.prepare(selectCollabSql('c.id = ?')).get(id);
    res.json({ collaboration: hydrateCollaboration(row, req.user.id) });
  });

  // Mark collaboration complete (either participant, only when accepted)
  router.put('/:id/complete', requireAuth, (req, res) => {
    const id = Number(req.params.id);
    const collab = db.prepare('SELECT * FROM collaborations WHERE id = ?').get(id);
    if (!collab) {
      return res.status(404).json({ error: 'Collaboration not found.' });
    }
    if (collab.requester_id !== req.user.id && collab.recipient_id !== req.user.id) {
      return res.status(403).json({ error: 'Only participants can mark this collaboration complete.' });
    }
    if (collab.status !== 'accepted') {
      return res.status(400).json({ error: 'Only accepted collaborations can be marked complete.' });
    }

    db.prepare(
      "UPDATE collaborations SET status = 'completed', completed_at = datetime('now'), updated_at = datetime('now') WHERE id = ?"
    ).run(id);

    const otherId = collab.requester_id === req.user.id ? collab.recipient_id : collab.requester_id;
    createNotification(
      otherId,
      'collab',
      'Collaboration completed!',
      `${req.user.name} marked "${collab.title}" as completed. Leave a rating and review!`,
      `/collaborations/${id}`
    );

    const row = db.prepare(selectCollabSql('c.id = ?')).get(id);
    res.json({ collaboration: hydrateCollaboration(row, req.user.id) });
  });

  // List chat messages (accepted/completed & participants only)
  router.get('/:id/messages', requireAuth, (req, res) => {
    const id = Number(req.params.id);
    const collab = db.prepare('SELECT * FROM collaborations WHERE id = ?').get(id);
    if (!collab) {
      return res.status(404).json({ error: 'Collaboration not found.' });
    }
    if (collab.requester_id !== req.user.id && collab.recipient_id !== req.user.id) {
      return res.status(403).json({ error: 'You are not a participant in this team chat.' });
    }
    if (collab.status !== 'accepted' && collab.status !== 'completed') {
      return res.status(400).json({ error: 'Team chat unlocks after the collaboration is accepted.' });
    }

    const messages = db.prepare(`
      SELECT m.*, u.name AS sender_name, u.avatar_url AS sender_avatar
      FROM messages m
      JOIN users u ON u.id = m.sender_id
      WHERE m.collaboration_id = ?
      ORDER BY m.id ASC
    `).all(id);

    res.json({ messages });
  });

  // Send chat message (accepted/completed & participants only)
  router.post('/:id/messages', requireAuth, (req, res) => {
    const id = Number(req.params.id);
    const body = String(req.body.body || '').trim().slice(0, 1500);
    if (!body) {
      return res.status(400).json({ error: 'Message cannot be empty.' });
    }

    const collab = db.prepare('SELECT * FROM collaborations WHERE id = ?').get(id);
    if (!collab) {
      return res.status(404).json({ error: 'Collaboration not found.' });
    }
    if (collab.requester_id !== req.user.id && collab.recipient_id !== req.user.id) {
      return res.status(403).json({ error: 'You are not a participant in this team chat.' });
    }
    if (collab.status !== 'accepted' && collab.status !== 'completed') {
      return res.status(400).json({ error: 'Team chat unlocks after the collaboration is accepted.' });
    }

    const result = db.prepare(
      'INSERT INTO messages (collaboration_id, sender_id, body) VALUES (?, ?, ?)'
    ).run(id, req.user.id, body);
    db.prepare("UPDATE collaborations SET updated_at = datetime('now') WHERE id = ?").run(id);

    const otherId = collab.requester_id === req.user.id ? collab.recipient_id : collab.requester_id;
    createNotification(
      otherId,
      'chat',
      `New message in "${collab.title}"`,
      `${req.user.name}: ${body.slice(0, 80)}${body.length > 80 ? '…' : ''}`,
      `/collaborations/${id}`
    );

    const message = db.prepare(`
      SELECT m.*, u.name AS sender_name, u.avatar_url AS sender_avatar
      FROM messages m
      JOIN users u ON u.id = m.sender_id
      WHERE m.id = ?
    `).get(Number(result.lastInsertRowid));

    res.status(201).json({ message });
  });

  return router;
}

module.exports = { createCollaborationsRouter };
