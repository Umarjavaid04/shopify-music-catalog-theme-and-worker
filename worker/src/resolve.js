/**
 * ADM metadata resolver — platform adapters (no secrets; oEmbed / iTunes Lookup only).
 */
import { isAllowedMusicUrl, normalizeSourceUrl, handleKeyFromUrl } from './allowlist.js';

const MANUAL_PLATFORMS = new Set(['amazon_music', 'tidal', 'iheartradio']);

export function detectPlatform(urlObj) {
  const host = urlObj.hostname.toLowerCase();
  const path = urlObj.pathname.toLowerCase();

  if (host === 'open.spotify.com' || host === 'spotify.link') return 'spotify';
  if (host === 'music.apple.com' || host === 'itunes.apple.com') return 'apple_music';
  if (host === 'music.youtube.com') return 'youtube_music';
  if (host === 'www.youtube.com' || host === 'youtube.com' || host === 'youtu.be' || host === 'm.youtube.com') {
    return 'youtube';
  }
  if (host === 'music.amazon.com' || (host.endsWith('amazon.com') && path.includes('/music'))) return 'amazon_music';
  if (host === 'tidal.com' || host === 'www.tidal.com' || host === 'listen.tidal.com') return 'tidal';
  if (host === 'www.iheart.com' || host === 'iheart.com') return 'iheartradio';
  return 'other';
}

function emptyResult(partial = {}) {
  return {
    ok: false,
    platform: null,
    fetch_status: 'failed',
    title: null,
    artist_name: null,
    release_type: null,
    release_date: null,
    track_count: null,
    artwork_fetched_url: null,
    artwork_is_video_thumb: false,
    preview_audio_url: null,
    messages: [],
    warnings: [],
    normalized_url: null,
    handle_key: null,
    platform_urls: {},
    ...partial,
  };
}

async function fetchJson(url, { timeoutMs = 12000 } = {}) {
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    const res = await fetch(url, {
      signal: ctrl.signal,
      headers: {
        Accept: 'application/json',
        'User-Agent': 'ADM-Music-Library/1.0',
      },
      redirect: 'follow',
    });
    const text = await res.text();
    let data = null;
    try {
      data = JSON.parse(text);
    } catch {
      data = null;
    }
    return { res, data, text };
  } finally {
    clearTimeout(t);
  }
}

async function resolveSpotify(urlObj, normalized) {
  const oembed = 'https://open.spotify.com/oembed?url=' + encodeURIComponent(normalized);
  const { res, data } = await fetchJson(oembed);
  if (!res.ok || !data) {
    return emptyResult({
      platform: 'spotify',
      normalized_url: normalized,
      messages: ['Spotify oEmbed request failed (' + res.status + ').'],
      platform_urls: { url_spotify: normalized },
    });
  }

  const path = urlObj.pathname.toLowerCase();
  let release_type = 'album';
  if (path.includes('/track/')) release_type = 'single';
  else if (path.includes('/playlist/')) release_type = 'playlist';
  else if (path.includes('/episode/') || path.includes('/show/')) release_type = 'other';

  const title = data.title || null;
  const artwork = data.thumbnail_url || null;
  const status = title || artwork ? (title && artwork ? 'ok' : 'partial') : 'failed';

  return {
    ok: status !== 'failed',
    platform: 'spotify',
    fetch_status: status,
    title,
    artist_name: null,
    release_type,
    release_date: null,
    track_count: null,
    artwork_fetched_url: artwork,
    artwork_is_video_thumb: false,
    preview_audio_url: null,
    messages: status === 'ok' ? ['Fetched title and artwork via Spotify oEmbed.'] : ['Partial Spotify oEmbed data.'],
    warnings: ['Artist, release date, and track count are unavailable without Spotify Web API (not enabled in v1).'],
    normalized_url: normalized,
    handle_key: handleKeyFromUrl(normalized),
    platform_urls: { url_spotify: normalized },
  };
}

function appleAlbumId(urlObj) {
  // …/album/slug/1524801260 or …/album/1524801260 or i=?…&i=
  const parts = urlObj.pathname.split('/').filter(Boolean);
  const albumIdx = parts.indexOf('album');
  if (albumIdx >= 0) {
    for (let i = parts.length - 1; i > albumIdx; i--) {
      if (/^\d{5,}$/.test(parts[i])) return parts[i];
    }
  }
  const idParam = urlObj.searchParams.get('i') || urlObj.searchParams.get('id');
  if (idParam && /^\d{5,}$/.test(idParam)) return idParam;
  return null;
}

function upscaleItunesArt(url100) {
  if (!url100) return null;
  return url100.replace(/\/\d+x\d+bb/, '/600x600bb').replace('100x100bb', '600x600bb');
}

async function resolveApple(urlObj, normalized) {
  const id = appleAlbumId(urlObj);
  if (!id) {
    return emptyResult({
      platform: 'apple_music',
      normalized_url: normalized,
      messages: ['Could not parse an Apple Music / iTunes album ID from the URL.'],
      platform_urls: { url_apple_music: normalized },
      fetch_status: 'failed',
    });
  }

  const country = (urlObj.pathname.split('/')[1] || 'us').length === 2 ? urlObj.pathname.split('/')[1] : 'us';
  const lookup =
    'https://itunes.apple.com/lookup?id=' +
    encodeURIComponent(id) +
    '&country=' +
    encodeURIComponent(country) +
    '&entity=album';

  const { res, data } = await fetchJson(lookup);
  if (!res.ok || !data || !data.resultCount) {
    return emptyResult({
      platform: 'apple_music',
      normalized_url: normalized,
      messages: ['iTunes Lookup returned no album for this ID.'],
      platform_urls: { url_apple_music: normalized },
    });
  }

  const album = data.results.find((r) => r.wrapperType === 'collection' || r.collectionType === 'Album') || data.results[0];
  const artwork = upscaleItunesArt(album.artworkUrl100 || album.artworkUrl60);
  const releaseDate = album.releaseDate ? String(album.releaseDate).slice(0, 10) : null;

  return {
    ok: true,
    platform: 'apple_music',
    fetch_status: 'ok',
    title: album.collectionName || album.trackName || null,
    artist_name: album.artistName || null,
    release_type: 'album',
    release_date: releaseDate,
    track_count: album.trackCount != null ? Number(album.trackCount) : null,
    artwork_fetched_url: artwork,
    artwork_is_video_thumb: false,
    preview_audio_url: album.previewUrl || null,
    messages: ['Fetched album metadata via iTunes Lookup.'],
    warnings: [],
    normalized_url: normalized,
    handle_key: handleKeyFromUrl(normalized),
    platform_urls: { url_apple_music: album.collectionViewUrl || normalized },
  };
}

async function resolveYouTube(urlObj, normalized, platform) {
  const oembed = 'https://www.youtube.com/oembed?format=json&url=' + encodeURIComponent(normalized);
  const { res, data } = await fetchJson(oembed);
  if (!res.ok || !data) {
    return emptyResult({
      platform,
      normalized_url: normalized,
      messages: ['YouTube oEmbed failed (' + (res && res.status) + ').'],
      platform_urls: platform === 'youtube_music' ? { url_youtube_music: normalized } : { url_youtube: normalized },
    });
  }

  return {
    ok: true,
    platform,
    fetch_status: 'ok',
    title: data.title || null,
    artist_name: data.author_name || null,
    release_type: 'video',
    release_date: null,
    track_count: null,
    artwork_fetched_url: data.thumbnail_url || null,
    artwork_is_video_thumb: true,
    preview_audio_url: null,
    messages: ['Fetched video title and thumbnail via YouTube oEmbed.'],
    warnings: [
      'This image is a video thumbnail, not album cover artwork. Upload a manual album cover if you need a square release cover.',
    ],
    normalized_url: normalized,
    handle_key: handleKeyFromUrl(normalized),
    platform_urls:
      platform === 'youtube_music'
        ? { url_youtube_music: normalized, url_youtube: normalized.replace('music.youtube.com', 'www.youtube.com') }
        : { url_youtube: normalized },
  };
}

function manualOnly(platform, normalized) {
  const urls = {};
  if (platform === 'amazon_music') urls.url_amazon_music = normalized;
  if (platform === 'tidal') urls.url_tidal = normalized;
  if (platform === 'iheartradio') urls.url_iheartradio = normalized;

  return {
    ok: true,
    platform,
    fetch_status: 'manual_only',
    title: null,
    artist_name: null,
    release_type: 'album',
    release_date: null,
    track_count: null,
    artwork_fetched_url: null,
    artwork_is_video_thumb: false,
    preview_audio_url: null,
    messages: [
      'Automatic metadata is not available for this platform in v1. Enter title, artist, and artwork manually, then save.',
    ],
    warnings: [],
    normalized_url: normalized,
    handle_key: handleKeyFromUrl(normalized),
    platform_urls: urls,
  };
}

/**
 * Resolve metadata draft from a source URL. Does not write to Shopify.
 */
export async function resolveMusicUrl(rawUrl) {
  const allowed = isAllowedMusicUrl(rawUrl);
  if (!allowed.ok) {
    return emptyResult({ messages: [allowed.error], fetch_status: 'failed' });
  }

  const normalized = normalizeSourceUrl(allowed.url);
  const platform = detectPlatform(allowed.url);

  try {
    if (platform === 'spotify') return await resolveSpotify(allowed.url, normalized);
    if (platform === 'apple_music') return await resolveApple(allowed.url, normalized);
    if (platform === 'youtube' || platform === 'youtube_music') {
      return await resolveYouTube(allowed.url, normalized, platform);
    }
    if (MANUAL_PLATFORMS.has(platform)) return manualOnly(platform, normalized);

    return emptyResult({
      platform,
      normalized_url: normalized,
      handle_key: handleKeyFromUrl(normalized),
      messages: ['Unsupported platform for automatic fetch. Use manual entry.'],
      fetch_status: 'manual_only',
      ok: true,
    });
  } catch (err) {
    const msg = err && err.name === 'AbortError' ? 'Network timeout while fetching metadata.' : 'Network failure while fetching metadata.';
    return emptyResult({
      platform,
      normalized_url: normalized,
      handle_key: handleKeyFromUrl(normalized),
      messages: [msg],
      fetch_status: 'failed',
      warnings: [String(err && err.message ? err.message : err)],
    });
  }
}
