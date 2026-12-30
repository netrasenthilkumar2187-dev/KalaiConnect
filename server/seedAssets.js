const fs = require('fs');
const path = require('path');
const { UPLOAD_DIR } = require('./upload');

function svgCard({ title, subtitle, badge, accent1, accent2, pattern }) {
  const safe = (s) => String(s).replace(/[&<>"']/g, (c) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
  }[c]));

  let deco = '';
  if (pattern === 'waves') {
    deco = `
      <path d="M0 320 Q200 240 400 320 T800 320 V500 H0Z" fill="${accent1}" opacity="0.22"/>
      <path d="M0 365 Q220 290 440 365 T800 350 V500 H0Z" fill="${accent2}" opacity="0.26"/>
      <circle cx="650" cy="120" r="95" fill="${accent1}" opacity="0.18"/>
      <circle cx="650" cy="120" r="52" fill="${accent2}" opacity="0.25"/>`;
  } else if (pattern === 'bars') {
    deco = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9].map((i) => {
      const h = 70 + ((i * 53) % 180);
      const x = 90 + i * 64;
      return `<rect x="${x}" y="${390 - h}" width="32" height="${h}" rx="12" fill="url(#g)" opacity="${0.3 + (i % 3) * 0.16}"/>`;
    }).join('');
  } else if (pattern === 'grid') {
    deco = `
      <circle cx="190" cy="240" r="140" fill="${accent1}" opacity="0.2"/>
      <circle cx="610" cy="150" r="110" fill="${accent2}" opacity="0.2"/>
      <rect x="460" y="250" width="220" height="160" rx="26" fill="none" stroke="${accent2}" stroke-width="3" opacity="0.35"/>
      <path d="M490 360 L540 310 L590 340 L650 280" fill="none" stroke="#f5f3ff" stroke-width="5" stroke-linecap="round" opacity="0.65"/>`;
  } else {
    deco = `
      <polygon points="620,60 760,240 520,280" fill="${accent1}" opacity="0.22"/>
      <circle cx="180" cy="140" r="130" fill="${accent2}" opacity="0.18"/>
      <circle cx="630" cy="340" r="90" fill="${accent2}" opacity="0.24"/>`;
  }

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 500" width="800" height="500">
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="#090714"/>
      <stop offset="55%" stop-color="#191033"/>
      <stop offset="100%" stop-color="#0d091c"/>
    </linearGradient>
    <linearGradient id="g" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="${accent1}"/>
      <stop offset="100%" stop-color="${accent2}"/>
    </linearGradient>
  </defs>
  <rect width="800" height="500" fill="url(#bg)"/>
  ${deco}
  <rect x="52" y="48" width="${Math.max(120, badge.length * 10 + 38)}" height="36" rx="18" fill="${accent1}" opacity="0.28" stroke="${accent2}" stroke-opacity="0.6"/>
  <text x="72" y="71" fill="#f5f3ff" font-family="system-ui, -apple-system, sans-serif" font-size="14" font-weight="700" letter-spacing="1.2">${safe(badge.toUpperCase())}</text>
  <text x="52" y="220" fill="#f5f3ff" font-family="system-ui, -apple-system, sans-serif" font-size="44" font-weight="800">${safe(title)}</text>
  <text x="52" y="264" fill="#c4b5fd" font-family="system-ui, -apple-system, sans-serif" font-size="22" font-weight="500">${safe(subtitle)}</text>
  <line x1="52" y1="438" x2="210" y2="438" stroke="url(#g)" stroke-width="4" stroke-linecap="round"/>
  <text x="748" y="444" text-anchor="end" fill="#a78bfa" font-family="system-ui, -apple-system, sans-serif" font-size="15" font-weight="700">KalaiConnect Proof</text>
</svg>`;
}

function svgAvatar(initials, c1, c2) {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 240 240" width="240" height="240">
  <defs>
    <linearGradient id="av" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="${c1}"/>
      <stop offset="100%" stop-color="${c2}"/>
    </linearGradient>
  </defs>
  <rect width="240" height="240" rx="120" fill="url(#av)"/>
  <circle cx="185" cy="58" r="46" fill="#ffffff" opacity="0.1"/>
  <circle cx="55" cy="190" r="36" fill="#000000" opacity="0.16"/>
  <text x="120" y="140" text-anchor="middle" fill="#ffffff" font-family="system-ui, -apple-system, sans-serif" font-size="78" font-weight="800">${initials}</text>
</svg>`;
}

function ensureSeedAssets() {
  fs.mkdirSync(UPLOAD_DIR, { recursive: true });
  const files = {
    'seed-avatar-admin.svg': svgAvatar('AN', '#4c1d95', '#9333ea'),
    'seed-avatar-maya.svg': svgAvatar('MR', '#7c3aed', '#ec4899'),
    'seed-avatar-karthik.svg': svgAvatar('KS', '#6d28d9', '#f59e0b'),
    'seed-avatar-ananya.svg': svgAvatar('AI', '#5b21b6', '#06b6d4'),
    'seed-avatar-rohan.svg': svgAvatar('RD', '#7e22ce', '#f97316'),
    'seed-avatar-zoya.svg': svgAvatar('ZK', '#9333ea', '#10b981'),
    'seed-avatar-vikram.svg': svgAvatar('VP', '#4338ca', '#a855f7'),

    'seed-mural.svg': svgCard({
      title: 'Neon Banyan Mural',
      subtitle: '18ft acrylic & UV pigment street art in Mylapore',
      badge: 'Art & Design',
      accent1: '#9333ea',
      accent2: '#ec4899',
      pattern: 'waves',
    }),
    'seed-plating.svg': svgCard({
      title: 'Filter Coffee Tiramisu',
      subtitle: 'South Indian fusion tasting menu & food shoot',
      badge: 'Culinary',
      accent1: '#7c3aed',
      accent2: '#f59e0b',
      pattern: 'grid',
    }),
    'seed-synth.svg': svgCard({
      title: 'Monsoon Lo-Fi EP',
      subtitle: 'Carnatic flute fused with analog synth beats',
      badge: 'Music',
      accent1: '#6d28d9',
      accent2: '#06b6d4',
      pattern: 'bars',
    }),
    'seed-ceramics.svg': svgCard({
      title: 'Obsidian Stoneware',
      subtitle: 'Hand-thrown matte black & violet glaze vessels',
      badge: 'Craft',
      accent1: '#a855f7',
      accent2: '#f97316',
      pattern: 'geo',
    }),
    'seed-athletics.svg': svgCard({
      title: 'Urban Movement Lab',
      subtitle: 'Parkour mobility drills & outdoor sprint series',
      badge: 'Sports',
      accent1: '#7c3aed',
      accent2: '#10b981',
      pattern: 'waves',
    }),
    'seed-tech.svg': svgCard({
      title: 'Interactive Stage Visuals',
      subtitle: 'WebGL audio-reactive canvas for indie concerts',
      badge: 'Tech',
      accent1: '#4f46e5',
      accent2: '#c084fc',
      pattern: 'grid',
    }),
  };

  for (const [name, content] of Object.entries(files)) {
    const filePath = path.join(UPLOAD_DIR, name);
    fs.writeFileSync(filePath, content, 'utf8');
  }
}

module.exports = { ensureSeedAssets };
