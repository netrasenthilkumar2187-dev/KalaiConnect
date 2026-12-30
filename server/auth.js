const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const jwt = require('jsonwebtoken');
const bcrypt = require('bcryptjs');

const DATA_DIR = path.join(__dirname, 'data');
const SECRET_FILE = path.join(DATA_DIR, '.jwt_secret');

function getJwtSecret() {
  if (process.env.JWT_SECRET && process.env.JWT_SECRET.trim().length >= 16) {
    return process.env.JWT_SECRET.trim();
  }
  fs.mkdirSync(DATA_DIR, { recursive: true });
  if (fs.existsSync(SECRET_FILE)) {
    const existing = fs.readFileSync(SECRET_FILE, 'utf8').trim();
    if (existing.length >= 32) {
      return existing;
    }
  }
  const secret = crypto.randomBytes(64).toString('hex');
  fs.writeFileSync(SECRET_FILE, secret, { mode: 0o600 });
  return secret;
}

const JWT_SECRET = getJwtSecret();

function signToken(user) {
  return jwt.sign(
    { sub: user.id, role: user.role, email: user.email },
    JWT_SECRET,
    { expiresIn: '7d' }
  );
}

function hashPassword(password) {
  return bcrypt.hashSync(password, 10);
}

function verifyPassword(password, hash) {
  return bcrypt.compareSync(password, hash);
}

function extractToken(req) {
  const header = req.headers.authorization || '';
  if (header.startsWith('Bearer ')) {
    return header.slice(7).trim();
  }
  return null;
}

function createAuthMiddleware(getUserById) {
  function attachOptionalUser(req, _res, next) {
    const token = extractToken(req);
    if (!token) {
      req.user = null;
      return next();
    }
    try {
      const payload = jwt.verify(token, JWT_SECRET);
      const user = getUserById(Number(payload.sub));
      if (user && !user.is_suspended) {
        req.user = user;
      } else {
        req.user = null;
      }
    } catch {
      req.user = null;
    }
    next();
  }

  function requireAuth(req, res, next) {
    const token = extractToken(req);
    if (!token) {
      return res.status(401).json({ error: 'Authentication required. Please log in.' });
    }
    try {
      const payload = jwt.verify(token, JWT_SECRET);
      const user = getUserById(Number(payload.sub));
      if (!user) {
        return res.status(401).json({ error: 'Account no longer exists. Please sign in again.' });
      }
      if (user.is_suspended) {
        return res.status(403).json({ error: 'Your account has been suspended by an administrator.' });
      }
      req.user = user;
      next();
    } catch {
      return res.status(401).json({ error: 'Session expired or invalid. Please log in again.' });
    }
  }

  function requireAdmin(req, res, next) {
    requireAuth(req, res, () => {
      if (req.user.role !== 'admin') {
        return res.status(403).json({ error: 'Admin privileges required.' });
      }
      next();
    });
  }

  return { attachOptionalUser, requireAuth, requireAdmin };
}

module.exports = {
  signToken,
  hashPassword,
  verifyPassword,
  createAuthMiddleware,
};
