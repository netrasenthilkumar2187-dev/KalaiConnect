const fs = require('fs');
const path = require('path');
const express = require('express');
const cors = require('cors');

const { getUserById } = require('./db');
const { createAuthMiddleware } = require('./auth');
const { UPLOAD_DIR } = require('./upload');
const { createAuthRouter } = require('./routes/auth');
const { createUsersRouter } = require('./routes/users');
const { createPostsRouter } = require('./routes/posts');
const { createCollaborationsRouter } = require('./routes/collaborations');
const { createReviewsRouter } = require('./routes/reviews');
const { createNotificationsRouter } = require('./routes/notifications');
const { createAdminRouter } = require('./routes/admin');

const app = express();
const PORT = Number(process.env.PORT || 4000);

app.use(cors({ origin: true, credentials: true }));
app.use(express.json({ limit: '2mb' }));
app.use(express.urlencoded({ extended: true }));

// Static uploaded files with safe headers
app.use('/uploads', express.static(UPLOAD_DIR, {
  dotfiles: 'deny',
  setHeaders: (res, filePath) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    if (filePath.endsWith('.svg')) {
      res.setHeader('Content-Type', 'image/svg+xml');
    }
  },
}));

const authMiddleware = createAuthMiddleware(getUserById);

app.get('/api/health', (_req, res) => {
  res.json({ ok: true, app: 'KalaiConnect', tagline: 'Your Talent, Your Opportunity' });
});

app.use('/api/auth', createAuthRouter(authMiddleware));
app.use('/api/users', createUsersRouter(authMiddleware));
app.use('/api/posts', createPostsRouter(authMiddleware));
app.use('/api/collaborations', createCollaborationsRouter(authMiddleware));
app.use('/api/reviews', createReviewsRouter(authMiddleware));
app.use('/api/notifications', createNotificationsRouter(authMiddleware));
app.use('/api/admin', createAdminRouter(authMiddleware));

// Unknown API route handler
app.use('/api/*', (_req, res) => {
  res.status(404).json({ error: 'API endpoint not found.' });
});

// Serve built frontend in production mode
const clientDist = path.join(__dirname, '..', 'client', 'dist');
if (fs.existsSync(clientDist)) {
  app.use(express.static(clientDist));
  app.get('*', (_req, res) => {
    res.sendFile(path.join(clientDist, 'index.html'));
  });
}

// Global error handler
app.use((err, _req, res, _next) => {
  console.error('[KalaiConnect API Error]', err.message);
  if (err.code === 'LIMIT_FILE_SIZE') {
    return res.status(400).json({ error: 'File exceeds the maximum allowed size (5 MB image, 10 MB PDF, 25 MB video).' });
  }
  res.status(err.status || 500).json({ error: err.message || 'Internal server error.' });
});

app.listen(PORT, () => {
  console.log(`KalaiConnect API running at http://localhost:${PORT}`);
});
