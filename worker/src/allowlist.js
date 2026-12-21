/** Allowlisted music hosts + SSRF guards */

const ALLOWED_HOSTS = new Set([
  'open.spotify.com',
  'spotify.link',
  'music.apple.com',
  'itunes.apple.com',
  'www.youtube.com',
  'youtube.com',
  'youtu.be',
  'm.youtube.com',
  'music.youtube.com',
  'music.amazon.com',
  'www.amazon.com',
  'tidal.com',
  'www.tidal.com',
  'listen.tidal.com',
  'www.iheart.com',
  'iheart.com',
]);

const BLOCKED_HOST_PATTERNS = [
  /^localhost$/i,
  /\.local$/i,
  /^127\./,
  /^10\./,
  /^192\.168\./,
  /^172\.(1[6-9]|2\d|3[0-1])\./,
  /^0\./,
  /^169\.254\./,
  /^\[::1\]$/,
  /^metadata\.google/i,
];

export function isAllowedMusicUrl(raw) {
  let u;
  try {
    u = new URL(String(raw || '').trim());
  } catch {
    return { ok: false, error: 'Invalid URL.' };
  }
  if (u.protocol !== 'https:') {
    return { ok: false, error: 'Only HTTPS URLs are allowed.' };
  }
  const host = u.hostname.toLowerCase();
  for (const re of BLOCKED_HOST_PATTERNS) {
    if (re.test(host)) {
      return { ok: false, error: 'URL host is not allowed.' };
    }
  }
  if (!ALLOWED_HOSTS.has(host)) {
    return { ok: false, error: 'Platform host is not on the allowlist.' };
  }
  return { ok: true, url: u };
}

export function normalizeSourceUrl(u) {
  const clean = new URL(u.href);
  clean.hash = '';
  // Drop tracking params commonly appended by share sheets
  ['si', 'utm_source', 'utm_medium', 'utm_campaign', 'feature', 'app'].forEach((k) => {
    clean.searchParams.delete(k);
  });
  return clean.toString().replace(/\/$/, '') || clean.toString();
}

export function handleKeyFromUrl(normalizedUrl) {
  return String(normalizedUrl)
    .toLowerCase()
    .replace(/^https?:\/\//, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 120);
}

export { ALLOWED_HOSTS };
