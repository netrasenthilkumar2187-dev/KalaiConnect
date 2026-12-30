const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const multer = require('multer');

const UPLOAD_DIR = path.join(__dirname, 'uploads');
fs.mkdirSync(UPLOAD_DIR, { recursive: true });

const IMAGE_TYPES = {
  'image/jpeg': '.jpg',
  'image/png': '.png',
  'image/webp': '.webp',
  'image/gif': '.gif',
};

const PDF_TYPES = {
  'application/pdf': '.pdf',
};

const VIDEO_TYPES = {
  'video/mp4': '.mp4',
  'video/webm': '.webm',
  'video/quicktime': '.mov',
};

const ALLOWED_PROOF_TYPES = {
  ...IMAGE_TYPES,
  ...PDF_TYPES,
  ...VIDEO_TYPES,
};

const SIZE_LIMITS = {
  image: 5 * 1024 * 1024,  // 5 MB
  pdf: 10 * 1024 * 1024,   // 10 MB
  video: 25 * 1024 * 1024, // 25 MB
};

function classifyMime(mime) {
  if (IMAGE_TYPES[mime]) return 'image';
  if (PDF_TYPES[mime]) return 'pdf';
  if (VIDEO_TYPES[mime]) return 'video';
  return null;
}

const storage = multer.diskStorage({
  destination: (_req, _file, cb) => {
    fs.mkdirSync(UPLOAD_DIR, { recursive: true });
    cb(null, UPLOAD_DIR);
  },
  filename: (_req, file, cb) => {
    const extFromMime = ALLOWED_PROOF_TYPES[file.mimetype];
    const safeExt = extFromMime || path.extname(file.originalname || '').toLowerCase().replace(/[^.a-z0-9]/g, '');
    const id = crypto.randomBytes(12).toString('hex');
    cb(null, `${Date.now()}-${id}${safeExt}`);
  },
});

const proofUpload = multer({
  storage,
  limits: { fileSize: SIZE_LIMITS.video },
  fileFilter: (_req, file, cb) => {
    const kind = classifyMime(file.mimetype);
    if (!kind) {
      return cb(new Error('Unsupported file type. Upload an image (JPG, PNG, WebP, GIF), PDF, or video (MP4, WebM, MOV).'));
    }
    const ext = path.extname(file.originalname || '').toLowerCase();
    const allowedExts = ['.jpg', '.jpeg', '.png', '.webp', '.gif', '.pdf', '.mp4', '.webm', '.mov'];
    if (ext && !allowedExts.includes(ext)) {
      return cb(new Error('File extension does not match an allowed format.'));
    }
    cb(null, true);
  },
});

const avatarUpload = multer({
  storage,
  limits: { fileSize: SIZE_LIMITS.image },
  fileFilter: (_req, file, cb) => {
    if (!IMAGE_TYPES[file.mimetype]) {
      return cb(new Error('Profile photo must be a JPG, PNG, WebP, or GIF image (max 5 MB).'));
    }
    cb(null, true);
  },
});

function enforceProofFileSize(file) {
  if (!file) return { ok: true, proofType: null };
  const kind = classifyMime(file.mimetype);
  if (!kind) {
    safeRemoveFile(file.path);
    return { ok: false, error: 'Unsupported proof file type.' };
  }
  const limit = SIZE_LIMITS[kind];
  if (file.size > limit) {
    safeRemoveFile(file.path);
    const mb = Math.round(limit / (1024 * 1024));
    return { ok: false, error: `${kind.toUpperCase()} proof files must be ${mb} MB or smaller.` };
  }
  return { ok: true, proofType: kind };
}

function safeRemoveFile(filePathOrUrl) {
  if (!filePathOrUrl) return;
  try {
    let target = filePathOrUrl;
    if (target.startsWith('/uploads/')) {
      const name = path.basename(target);
      // Do not delete built-in seed SVGs so demo reset/re-seed stays clean
      if (name.startsWith('seed-')) return;
      target = path.join(UPLOAD_DIR, name);
    }
    const resolved = path.resolve(target);
    if (resolved.startsWith(path.resolve(UPLOAD_DIR)) && fs.existsSync(resolved)) {
      fs.unlinkSync(resolved);
    }
  } catch {
    // Ignore cleanup errors
  }
}

function isValidHttpUrl(value) {
  if (!value) return true;
  try {
    const parsed = new URL(value);
    return parsed.protocol === 'http:' || parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

module.exports = {
  UPLOAD_DIR,
  SIZE_LIMITS,
  proofUpload,
  avatarUpload,
  enforceProofFileSize,
  safeRemoveFile,
  isValidHttpUrl,
};
