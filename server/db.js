const fs = require('fs');
const path = require('path');
const { DatabaseSync } = require('node:sqlite');
const { hashPassword } = require('./auth');
const { ensureSeedAssets } = require('./seedAssets');

const DATA_DIR = path.join(__dirname, 'data');
const DB_PATH = path.join(DATA_DIR, 'kalaiconnect.db');

fs.mkdirSync(DATA_DIR, { recursive: true });
const db = new DatabaseSync(DB_PATH);

db.exec('PRAGMA foreign_keys = ON;');
db.exec('PRAGMA journal_mode = WAL;');

const CATEGORIES = [
  'Art & Design',
  'Music & Audio',
  'Culinary',
  'Craft & DIY',
  'Sports & Fitness',
  'Tech & Digital',
  'Film & Photo',
  'Writing & Storytelling',
  'Dance & Performing',
  'Other',
];

function initSchema() {
  db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      email TEXT NOT NULL UNIQUE COLLATE NOCASE,
      password_hash TEXT NOT NULL,
      role TEXT NOT NULL DEFAULT 'user' CHECK (role IN ('user', 'admin')),
      headline TEXT NOT NULL DEFAULT '',
      bio TEXT NOT NULL DEFAULT '',
      location TEXT NOT NULL DEFAULT '',
      category TEXT NOT NULL DEFAULT 'Art & Design',
      avatar_url TEXT NOT NULL DEFAULT '',
      availability TEXT NOT NULL DEFAULT 'available' CHECK (availability IN ('available', 'busy', 'open_to_collab')),
      is_suspended INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS skills (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL,
      name TEXT NOT NULL,
      level TEXT NOT NULL DEFAULT 'Intermediate' CHECK (level IN ('Beginner', 'Intermediate', 'Advanced', 'Expert')),
      proof_url TEXT NOT NULL DEFAULT '',
      proof_type TEXT NOT NULL DEFAULT '',
      verification_status TEXT NOT NULL DEFAULT 'unverified' CHECK (verification_status IN ('unverified', 'pending', 'verified', 'rejected')),
      verification_note TEXT NOT NULL DEFAULT '',
      verified_by INTEGER,
      verified_at TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
      FOREIGN KEY (verified_by) REFERENCES users(id) ON DELETE SET NULL
    );

    CREATE TABLE IF NOT EXISTS portfolio_items (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL,
      title TEXT NOT NULL,
      description TEXT NOT NULL DEFAULT '',
      category TEXT NOT NULL DEFAULT 'Art & Design',
      proof_url TEXT NOT NULL DEFAULT '',
      proof_type TEXT NOT NULL DEFAULT '',
      external_link TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS posts (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL,
      type TEXT NOT NULL CHECK (type IN ('idea', 'opportunity', 'wanted')),
      title TEXT NOT NULL,
      description TEXT NOT NULL,
      category TEXT NOT NULL DEFAULT 'Art & Design',
      skills_needed TEXT NOT NULL DEFAULT '',
      location TEXT NOT NULL DEFAULT '',
      compensation TEXT NOT NULL DEFAULT '',
      deadline TEXT NOT NULL DEFAULT '',
      proof_url TEXT NOT NULL DEFAULT '',
      proof_type TEXT NOT NULL DEFAULT '',
      external_link TEXT NOT NULL DEFAULT '',
      status TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'closed')),
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS applications (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      post_id INTEGER NOT NULL,
      applicant_id INTEGER NOT NULL,
      message TEXT NOT NULL,
      portfolio_link TEXT NOT NULL DEFAULT '',
      status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'shortlisted', 'accepted', 'declined')),
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      UNIQUE (post_id, applicant_id),
      FOREIGN KEY (post_id) REFERENCES posts(id) ON DELETE CASCADE,
      FOREIGN KEY (applicant_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS collaborations (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      requester_id INTEGER NOT NULL,
      recipient_id INTEGER NOT NULL,
      post_id INTEGER,
      title TEXT NOT NULL,
      message TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'accepted', 'rejected', 'completed')),
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now')),
      completed_at TEXT,
      FOREIGN KEY (requester_id) REFERENCES users(id) ON DELETE CASCADE,
      FOREIGN KEY (recipient_id) REFERENCES users(id) ON DELETE CASCADE,
      FOREIGN KEY (post_id) REFERENCES posts(id) ON DELETE SET NULL
    );

    CREATE TABLE IF NOT EXISTS messages (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      collaboration_id INTEGER NOT NULL,
      sender_id INTEGER NOT NULL,
      body TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (collaboration_id) REFERENCES collaborations(id) ON DELETE CASCADE,
      FOREIGN KEY (sender_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS reviews (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      collaboration_id INTEGER NOT NULL,
      reviewer_id INTEGER NOT NULL,
      reviewee_id INTEGER NOT NULL,
      rating INTEGER NOT NULL CHECK (rating BETWEEN 1 AND 5),
      comment TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      UNIQUE (collaboration_id, reviewer_id, reviewee_id),
      FOREIGN KEY (collaboration_id) REFERENCES collaborations(id) ON DELETE CASCADE,
      FOREIGN KEY (reviewer_id) REFERENCES users(id) ON DELETE CASCADE,
      FOREIGN KEY (reviewee_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS notifications (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL,
      kind TEXT NOT NULL,
      title TEXT NOT NULL,
      body TEXT NOT NULL,
      link TEXT NOT NULL DEFAULT '',
      is_read INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE INDEX IF NOT EXISTS idx_skills_user ON skills(user_id);
    CREATE INDEX IF NOT EXISTS idx_portfolio_user ON portfolio_items(user_id);
    CREATE INDEX IF NOT EXISTS idx_posts_type ON posts(type);
    CREATE INDEX IF NOT EXISTS idx_posts_user ON posts(user_id);
    CREATE INDEX IF NOT EXISTS idx_collabs_users ON collaborations(requester_id, recipient_id);
    CREATE INDEX IF NOT EXISTS idx_messages_collab ON messages(collaboration_id);
    CREATE INDEX IF NOT EXISTS idx_notifications_user ON notifications(user_id, is_read);
  `);
}

function createNotification(userId, kind, title, body, link = '') {
  db.prepare(
    'INSERT INTO notifications (user_id, kind, title, body, link) VALUES (?, ?, ?, ?, ?)'
  ).run(userId, kind, title, body, link);
}

function sanitizeUser(row) {
  if (!row) return null;
  const { password_hash, ...safe } = row;
  return {
    ...safe,
    is_suspended: Boolean(safe.is_suspended),
  };
}

function getUserById(id) {
  const row = db.prepare('SELECT * FROM users WHERE id = ?').get(id);
  return sanitizeUser(row);
}

function getRawUserByEmail(email) {
  return db.prepare('SELECT * FROM users WHERE email = ?').get(email);
}

function seedDemoData({ force = false } = {}) {
  ensureSeedAssets();
  const count = db.prepare('SELECT COUNT(*) AS cnt FROM users').get().cnt;
  if (count > 0 && !force) return false;

  db.exec('PRAGMA foreign_keys = OFF;');
  db.exec(`
    DELETE FROM notifications;
    DELETE FROM reviews;
    DELETE FROM messages;
    DELETE FROM collaborations;
    DELETE FROM applications;
    DELETE FROM posts;
    DELETE FROM portfolio_items;
    DELETE FROM skills;
    DELETE FROM users;
    DELETE FROM sqlite_sequence;
  `);
  db.exec('PRAGMA foreign_keys = ON;');

  const insertUser = db.prepare(`
    INSERT INTO users (name, email, password_hash, role, headline, bio, location, category, avatar_url, availability)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  const adminId = Number(insertUser.run(
    'Arjun Nair',
    'admin@kalaiconnect.local',
    hashPassword('Admin@123'),
    'admin',
    'Platform Curator & Talent Verifier',
    'Curating KalaiConnect so authentic creators across art, music, culinary, craft, sports, and tech can collaborate safely.',
    'Kochi, India',
    'Tech & Digital',
    '/uploads/seed-avatar-admin.svg',
    'available'
  ).lastInsertRowid);

  const mayaId = Number(insertUser.run(
    'Maya Raman',
    'maya@kalaiconnect.local',
    hashPassword('Demo@123'),
    'user',
    'Visual Artist, Muralist & Brand Illustrator',
    'I paint bold public murals, album art, and neon-inspired storyboards. Love teaming up with musicians, chefs, and creative coders for pop-up experiences.',
    'Chennai, India',
    'Art & Design',
    '/uploads/seed-avatar-maya.svg',
    'open_to_collab'
  ).lastInsertRowid);

  const karthikId = Number(insertUser.run(
    'Karthik Subramanian',
    'karthik@kalaiconnect.local',
    hashPassword('Demo@123'),
    'user',
    'Fusion Chef & Food Storyteller',
    'Combining classic South Indian flavors with modern plating and dark-mood food photography. Currently designing a 6-course cultural pop-up night.',
    'Bengaluru, India',
    'Culinary',
    '/uploads/seed-avatar-karthik.svg',
    'available'
  ).lastInsertRowid);

  const ananyaId = Number(insertUser.run(
    'Ananya Iyer',
    'ananya@kalaiconnect.local',
    hashPassword('Demo@123'),
    'user',
    'Music Producer & Carnatic Fusion Composer',
    'Producing warm lo-fi soundscapes, indie scores, and live electronic sets blending flute, vocals, and analog synths.',
    'Mumbai, India',
    'Music & Audio',
    '/uploads/seed-avatar-ananya.svg',
    'open_to_collab'
  ).lastInsertRowid);

  const rohanId = Number(insertUser.run(
    'Rohan Deshmukh',
    'rohan@kalaiconnect.local',
    hashPassword('Demo@123'),
    'user',
    'Ceramicist & Handcrafted Tableware Maker',
    'Crafting obsidian stoneware plates, espresso tumblers, and sculptural lamps inspired by basalt geology.',
    'Pune, India',
    'Craft & DIY',
    '/uploads/seed-avatar-rohan.svg',
    'available'
  ).lastInsertRowid);

  const zoyaId = Number(insertUser.run(
    'Zoya Khan',
    'zoya@kalaiconnect.local',
    hashPassword('Demo@123'),
    'user',
    'Movement Coach & Urban Athletics Creator',
    'Coaching parkour fundamentals, mobility workshops, and filming high-energy outdoor fitness reels.',
    'Hyderabad, India',
    'Sports & Fitness',
    '/uploads/seed-avatar-zoya.svg',
    'busy'
  ).lastInsertRowid);

  const vikramId = Number(insertUser.run(
    'Vikram Patel',
    'vikram@kalaiconnect.local',
    hashPassword('Demo@123'),
    'user',
    'Creative Technologist & WebGL Builder',
    'Building interactive web experiences, projection-mapping visuals, and sound-reactive installations for artists and live venues.',
    'Ahmedabad, India',
    'Tech & Digital',
    '/uploads/seed-avatar-vikram.svg',
    'open_to_collab'
  ).lastInsertRowid);

  const insertSkill = db.prepare(`
    INSERT INTO skills (user_id, name, level, proof_url, proof_type, verification_status, verification_note, verified_by, verified_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);
  const now = new Date().toISOString().replace('T', ' ').slice(0, 19);

  insertSkill.run(mayaId, 'Mural Painting', 'Expert', '/uploads/seed-mural.svg', 'image', 'verified', 'Reviewed completed 18ft public mural proof.', adminId, now);
  insertSkill.run(mayaId, 'Digital Illustration', 'Advanced', 'https://behance.net', 'link', 'verified', 'Portfolio matches submitted work.', adminId, now);
  insertSkill.run(mayaId, 'Poster Typography', 'Intermediate', '', '', 'pending', '', null, null);

  insertSkill.run(karthikId, 'Fusion Plating', 'Expert', '/uploads/seed-plating.svg', 'image', 'verified', 'Verified pop-up tasting course photography.', adminId, now);
  insertSkill.run(karthikId, 'Food Photography', 'Advanced', 'https://unsplash.com', 'link', 'verified', 'Strong composition and lighting evidence.', adminId, now);
  insertSkill.run(karthikId, 'Menu Curation', 'Advanced', '', '', 'pending', '', null, null);

  insertSkill.run(ananyaId, 'Music Production', 'Expert', '/uploads/seed-synth.svg', 'image', 'verified', 'Audio portfolio verified.', adminId, now);
  insertSkill.run(ananyaId, 'Carnatic Flute', 'Expert', '', '', 'unverified', '', null, null);

  insertSkill.run(rohanId, 'Wheel Pottery', 'Expert', '/uploads/seed-ceramics.svg', 'image', 'verified', 'Studio stoneware series verified.', adminId, now);
  insertSkill.run(rohanId, 'Glaze Chemistry', 'Advanced', '', '', 'pending', '', null, null);

  insertSkill.run(zoyaId, 'Parkour Coaching', 'Advanced', '/uploads/seed-athletics.svg', 'image', 'verified', 'Workshop proof confirmed.', adminId, now);
  insertSkill.run(vikramId, 'Creative Coding (WebGL)', 'Expert', '/uploads/seed-tech.svg', 'image', 'verified', 'Live interactive stage demo verified.', adminId, now);
  insertSkill.run(vikramId, 'Projection Mapping', 'Advanced', '', '', 'unverified', '', null, null);

  const insertPortfolio = db.prepare(`
    INSERT INTO portfolio_items (user_id, title, description, category, proof_url, proof_type, external_link)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `);
  insertPortfolio.run(mayaId, 'Neon Banyan Street Mural', '18ft UV-reactive mural painted for a neighborhood art festival in Mylapore.', 'Art & Design', '/uploads/seed-mural.svg', 'image', 'https://instagram.com');
  insertPortfolio.run(karthikId, 'Filter Coffee Tiramisu Tasting', 'Signature dessert course photographed under moody tungsten studio lighting.', 'Culinary', '/uploads/seed-plating.svg', 'image', 'https://unsplash.com');
  insertPortfolio.run(ananyaId, 'Monsoon Lo-Fi EP Artwork & Mix', '4-track ambient EP fusing live flute stems with vintage tape saturation.', 'Music & Audio', '/uploads/seed-synth.svg', 'image', 'https://soundcloud.com');
  insertPortfolio.run(rohanId, 'Obsidian Stoneware Collection', 'Small-batch matte black dinnerware engineered for dark-aesthetic restaurants.', 'Craft & DIY', '/uploads/seed-ceramics.svg', 'image', '');
  insertPortfolio.run(zoyaId, 'Urban Movement Weekend Lab', 'Outdoor mobility and vaulting clinic with 40+ participants.', 'Sports & Fitness', '/uploads/seed-athletics.svg', 'image', '');
  insertPortfolio.run(vikramId, 'Audio-Reactive Concert Canvas', 'Real-time WebGL shader visuals responding to live drum and bass transients.', 'Tech & Digital', '/uploads/seed-tech.svg', 'image', 'https://github.com');

  const insertPost = db.prepare(`
    INSERT INTO posts (user_id, type, title, description, category, skills_needed, location, compensation, deadline, proof_url, proof_type, external_link, status)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'open')
  `);

  const ideaMural = Number(insertPost.run(
    mayaId, 'idea',
    'Midnight Art & Supper Club',
    'Imagine an intimate rooftop evening where live UV wall painting meets a 4-course South Indian fusion tasting menu, ambient flute beats, and handcrafted stoneware plates.',
    'Art & Design', 'Chef, Ceramicist, Music Producer', 'Chennai / Bengaluru', '', '',
    '/uploads/seed-mural.svg', 'image', 'https://behance.net'
  ).lastInsertRowid);

  insertPost.run(
    ananyaId, 'idea',
    'City Sounds Sample Pack',
    'Recording everyday sounds across Indian cities — temple bells, filter coffee pour, metro chimes — and turning them into a free open-licensed loop library for indie artists.',
    'Music & Audio', 'Field Recording, Audio Mixing', 'Remote / India', '', '',
    '/uploads/seed-synth.svg', 'image', ''
  );

  insertPost.run(
    vikramId, 'idea',
    'Projection-Mapped Pottery Showcase',
    'Let us project subtle flowing violet light patterns directly onto matte-black ceramic sculptures during a gallery opening night.',
    'Tech & Digital', 'Ceramic Artist, Event Photographer', 'Ahmedabad / Pune', '', '',
    '/uploads/seed-tech.svg', 'image', ''
  );

  const oppPopUp = Number(insertPost.run(
    karthikId, 'opportunity',
    'Pop-Up Dinner Visual Designer & Menu Artist',
    'Hosting a 35-seat underground tasting night in Bengaluru next month. Looking for an illustrator to design custom menus, table cards, and one hero canvas backdrop.',
    'Culinary', 'Illustration, Typography, Menu Design', 'Bengaluru (Hybrid)', '₹18,000 + full tasting experience & credits', '2027-01-25',
    '/uploads/seed-plating.svg', 'image', ''
  ).lastInsertRowid);

  const oppConcert = Number(insertPost.run(
    ananyaId, 'opportunity',
    'Live Audio-Reactive Visuals for Indie Launch',
    'Launching my Monsoon Lo-Fi EP at a 200-seat black-box venue. Seeking a creative coder or motion artist to run live purple-toned visuals synced to the setlist.',
    'Music & Audio', 'WebGL, TouchDesigner, Motion Graphics', 'Mumbai / Remote', '₹25,000 + revenue share on merch', '2027-02-10',
    '/uploads/seed-synth.svg', 'image', ''
  ).lastInsertRowid);

  const wantedCeramic = Number(insertPost.run(
    karthikId, 'wanted',
    'Wanted: Ceramicist for 12 Custom Matte-Black Plates',
    'Need handcrafted stoneware plates with a subtle violet-charcoal rim for an editorial food shoot and recurring tasting menus.',
    'Craft & DIY', 'Wheel Pottery, Matte Glazing, Food-Safe Finish', 'Bengaluru / Ship from anywhere', 'Paid commission', '2027-01-30',
    '/uploads/seed-ceramics.svg', 'image', ''
  ).lastInsertRowid);

  insertPost.run(
    zoyaId, 'wanted',
    'Wanted: Short-Form Video Editor for Movement Reels',
    'I have raw 4K parkour and mobility workshop clips. Looking for a sharp rhythm-driven editor to cut 5 energetic 45-second vertical reels.',
    'Film & Photo', 'Video Editing, Color Grading, Sound Sync', 'Remote', '₹12,000 for batch of 5', '2027-01-20',
    '/uploads/seed-athletics.svg', 'image', ''
  );

  // Sample opportunity application
  db.prepare(`
    INSERT INTO applications (post_id, applicant_id, message, portfolio_link, status)
    VALUES (?, ?, ?, ?, 'shortlisted')
  `).run(oppConcert, vikramId, 'I already have a live WebGL audio-reactive shader rig that runs smoothly on stage projectors and maps cleanly to MIDI clocks.', 'https://github.com');

  db.prepare(`
    INSERT INTO applications (post_id, applicant_id, message, portfolio_link, status)
    VALUES (?, ?, ?, ?, 'pending')
  `).run(oppPopUp, mayaId, 'Would love to hand-letter the tasting menus and paint a neon violet botanical backdrop inspired by filter coffee.', 'https://behance.net');

  // Sample collaborations: 1 active (accepted) with chat, 1 completed with reviews, 1 pending
  const collabActive = Number(db.prepare(`
    INSERT INTO collaborations (requester_id, recipient_id, post_id, title, message, status)
    VALUES (?, ?, ?, ?, ?, 'accepted')
  `).run(
    mayaId, karthikId, ideaMural,
    'Midnight Art & Supper Club Pilot',
    'Hey Karthik! Your Filter Coffee Tiramisu shot is incredible. Want to co-host a pilot evening pairing my UV mural series with your 4-course menu?'
  ).lastInsertRowid);

  db.prepare('INSERT INTO messages (collaboration_id, sender_id, body) VALUES (?, ?, ?)').run(
    collabActive, karthikId, 'Count me in, Maya! I have 3 dishes finalized and can bring moody table lighting too.'
  );
  db.prepare('INSERT INTO messages (collaboration_id, sender_id, body) VALUES (?, ?, ?)').run(
    collabActive, mayaId, 'Amazing! I will sketch a 6ft backdrop concept in purple and obsidian tones by Friday.'
  );
  db.prepare('INSERT INTO messages (collaboration_id, sender_id, body) VALUES (?, ?, ?)').run(
    collabActive, karthikId, 'Perfect — should we ask Rohan about matte-black plates for the tasting course?'
  );

  const collabCompleted = Number(db.prepare(`
    INSERT INTO collaborations (requester_id, recipient_id, post_id, title, message, status, completed_at)
    VALUES (?, ?, ?, ?, ?, 'completed', datetime('now', '-2 days'))
  `).run(
    ananyaId, vikramId, oppConcert,
    'EP Teaser Interactive Microsite',
    'Looking to launch a glowing purple audio visualizer teaser before the live show.'
  ).lastInsertRowid);

  db.prepare('INSERT INTO messages (collaboration_id, sender_id, body) VALUES (?, ?, ?)').run(
    collabCompleted, vikramId, 'Uploaded the WebGL prototype — the bass ring pulses in sync with your flute stem!'
  );
  db.prepare('INSERT INTO messages (collaboration_id, sender_id, body) VALUES (?, ?, ?)').run(
    collabCompleted, ananyaId, 'It looks unreal. Shipped live and shared with our fans. Thank you!'
  );

  db.prepare(`
    INSERT INTO reviews (collaboration_id, reviewer_id, reviewee_id, rating, comment)
    VALUES (?, ?, ?, ?, ?)
  `).run(collabCompleted, ananyaId, vikramId, 5, 'Vikram turned my EP stem into a mesmerizing visual experience ahead of schedule. Easy communication!');
  db.prepare(`
    INSERT INTO reviews (collaboration_id, reviewer_id, reviewee_id, rating, comment)
    VALUES (?, ?, ?, ?, ?)
  `).run(collabCompleted, vikramId, ananyaId, 5, 'Super clear creative direction, clean audio stems, and a joy to collaborate with.');

  db.prepare(`
    INSERT INTO collaborations (requester_id, recipient_id, post_id, title, message, status)
    VALUES (?, ?, ?, ?, ?, 'pending')
  `).run(
    rohanId, karthikId, wantedCeramic,
    'Custom Obsidian Stoneware Batch (12 Plates)',
    'Saw your Wanted post — I have food-safe matte obsidian glaze ready in the kiln and can share glaze test photos.'
  );

  // Sample notifications
  createNotification(mayaId, 'collab', 'Collaboration accepted', 'Karthik Subramanian accepted "Midnight Art & Supper Club Pilot".', `/collaborations/${collabActive}`);
  createNotification(mayaId, 'skill', 'Skill verified', 'Your skill "Mural Painting" was verified by an admin.', `/profile/${mayaId}`);
  createNotification(karthikId, 'collab', 'New collaboration request', 'Rohan Deshmukh sent a request for "Custom Obsidian Stoneware Batch (12 Plates)".', '/collaborations');
  createNotification(karthikId, 'application', 'New opportunity application', 'Maya Raman applied to "Pop-Up Dinner Visual Designer & Menu Artist".', `/posts/${oppPopUp}`);
  createNotification(adminId, 'verification', 'Pending skill verifications', '3 skills are waiting in your verification queue.', '/admin');

  return true;
}

initSchema();
seedDemoData({ force: false });

module.exports = {
  db,
  CATEGORIES,
  createNotification,
  sanitizeUser,
  getUserById,
  getRawUserByEmail,
  seedDemoData,
};
