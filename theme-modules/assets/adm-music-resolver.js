/**
 * ADM app-free music metadata resolver (theme-only).
 * Spotify oEmbed · Apple iTunes Lookup · YouTube/YT Music (oEmbed + thumb URL fallback).
 * Amazon / Tidal / iHeart → manual only. No backends, proxies, or secrets.
 */
(function () {
  'use strict';

  var TIMEOUT_MS = 10000;
  var cache = Object.create(null);
  var inflight = Object.create(null);
  var ALLOWED = {
    'open.spotify.com': 'spotify',
    'spotify.link': 'spotify',
    'music.apple.com': 'apple_music',
    'itunes.apple.com': 'apple_music',
    'www.youtube.com': 'youtube',
    'youtube.com': 'youtube',
    'm.youtube.com': 'youtube',
    'youtu.be': 'youtube',
    'music.youtube.com': 'youtube_music',
    'music.amazon.com': 'amazon_music',
    'tidal.com': 'tidal',
    'www.tidal.com': 'tidal',
    'listen.tidal.com': 'tidal',
    'www.iheart.com': 'iheartradio',
    'iheart.com': 'iheartradio',
  };

  function empty(partial) {
    return Object.assign(
      {
        ok: false,
        platform: null,
        fetch_status: 'failed',
        title: null,
        artist_name: null,
        release_type: null,
        release_date: null,
        track_count: null,
        artwork_url: null,
        artwork_is_video_thumb: false,
        messages: [],
        warnings: [],
      },
      partial || {}
    );
  }

  function normalizeUrl(raw) {
    var u;
    try {
      u = new URL(String(raw || '').trim());
    } catch (e) {
      return null;
    }
    if (u.protocol !== 'https:') return null;
    u.hash = '';
    ['si', 'utm_source', 'utm_medium', 'utm_campaign', 'feature', 'app'].forEach(function (k) {
      u.searchParams.delete(k);
    });
    return u;
  }

  function detectPlatform(u) {
    return ALLOWED[u.hostname.toLowerCase()] || null;
  }

  function fetchJson(url) {
    var ctrl = typeof AbortController !== 'undefined' ? new AbortController() : null;
    var timer = setTimeout(function () {
      if (ctrl) ctrl.abort();
    }, TIMEOUT_MS);
    return fetch(url, {
      method: 'GET',
      mode: 'cors',
      credentials: 'omit',
      signal: ctrl ? ctrl.signal : undefined,
      headers: { Accept: 'application/json' },
    })
      .then(function (res) {
        return res.text().then(function (text) {
          var data = null;
          try {
            data = JSON.parse(text);
          } catch (e) {}
          return { ok: res.ok, status: res.status, data: data };
        });
      })
      .finally(function () {
        clearTimeout(timer);
      });
  }

  function upscaleItunes(url) {
    if (!url) return null;
    return String(url).replace(/\/\d+x\d+bb/, '/600x600bb').replace('100x100bb', '600x600bb');
  }

  function appleId(u) {
    var parts = u.pathname.split('/').filter(Boolean);
    var idx = parts.indexOf('album');
    if (idx >= 0) {
      for (var i = parts.length - 1; i > idx; i--) {
        if (/^\d{5,}$/.test(parts[i])) return parts[i];
      }
    }
    var p = u.searchParams.get('i') || u.searchParams.get('id');
    return p && /^\d{5,}$/.test(p) ? p : null;
  }

  function appleCountry(u) {
    var seg = u.pathname.split('/').filter(Boolean)[0];
    return seg && /^[a-z]{2}$/i.test(seg) ? seg.toLowerCase() : 'us';
  }

  function youtubeId(u) {
    var host = u.hostname.toLowerCase();
    if (host === 'youtu.be') {
      return u.pathname.replace(/^\//, '').split('/')[0] || null;
    }
    var v = u.searchParams.get('v');
    if (v) return v;
    var parts = u.pathname.split('/').filter(Boolean);
    var shorts = parts.indexOf('shorts');
    if (shorts >= 0 && parts[shorts + 1]) return parts[shorts + 1];
    var embed = parts.indexOf('embed');
    if (embed >= 0 && parts[embed + 1]) return parts[embed + 1];
    return null;
  }

  function youtubeThumb(id) {
    return 'https://i.ytimg.com/vi/' + id + '/hqdefault.jpg';
  }

  function resolveSpotify(u) {
    var normalized = u.toString();
    return fetchJson('https://open.spotify.com/oembed?url=' + encodeURIComponent(normalized)).then(function (r) {
      if (!r.ok || !r.data) {
        return empty({ platform: 'spotify', messages: ['Spotify oEmbed failed.'] });
      }
      var path = u.pathname.toLowerCase();
      var type = 'album';
      if (path.indexOf('/track/') !== -1) type = 'single';
      else if (path.indexOf('/playlist/') !== -1) type = 'playlist';
      return {
        ok: true,
        platform: 'spotify',
        fetch_status: r.data.thumbnail_url || r.data.title ? 'ok' : 'partial',
        title: r.data.title || null,
        artist_name: null,
        release_type: type,
        release_date: null,
        track_count: null,
        artwork_url: r.data.thumbnail_url || null,
        artwork_is_video_thumb: false,
        messages: ['Fetched via Spotify oEmbed.'],
        warnings: ['Artist/date/tracks unavailable without Spotify Web API.'],
      };
    });
  }

  function resolveApple(u) {
    var id = appleId(u);
    if (!id) {
      return Promise.resolve(empty({ platform: 'apple_music', messages: ['Could not parse Apple Music album ID.'] }));
    }
    var country = appleCountry(u);
    var lookup =
      'https://itunes.apple.com/lookup?id=' +
      encodeURIComponent(id) +
      '&country=' +
      encodeURIComponent(country) +
      '&entity=album';
    return fetchJson(lookup).then(function (r) {
      if (!r.ok || !r.data || !r.data.resultCount) {
        return empty({ platform: 'apple_music', messages: ['iTunes Lookup returned no album.'] });
      }
      var album =
        (r.data.results || []).find(function (x) {
          return x.wrapperType === 'collection' || x.collectionType === 'Album';
        }) || r.data.results[0];
      return {
        ok: true,
        platform: 'apple_music',
        fetch_status: 'ok',
        title: album.collectionName || album.trackName || null,
        artist_name: album.artistName || null,
        release_type: 'album',
        release_date: album.releaseDate ? String(album.releaseDate).slice(0, 10) : null,
        track_count: album.trackCount != null ? Number(album.trackCount) : null,
        artwork_url: upscaleItunes(album.artworkUrl100 || album.artworkUrl60),
        artwork_is_video_thumb: false,
        messages: ['Fetched via iTunes Lookup.'],
        warnings: [],
      };
    });
  }

  function resolveYouTube(u, platform) {
    var id = youtubeId(u);
    var thumb = id ? youtubeThumb(id) : null;
    var normalized = u.toString();
    return fetchJson('https://www.youtube.com/oembed?format=json&url=' + encodeURIComponent(normalized))
      .then(function (r) {
        if (r.ok && r.data) {
          return {
            ok: true,
            platform: platform,
            fetch_status: 'ok',
            title: r.data.title || null,
            artist_name: r.data.author_name || null,
            release_type: 'video',
            release_date: null,
            track_count: null,
            artwork_url: r.data.thumbnail_url || thumb,
            artwork_is_video_thumb: true,
            messages: ['Fetched via YouTube oEmbed.'],
            warnings: ['Thumbnail is a video frame, not album cover art.'],
          };
        }
        if (thumb) {
          return {
            ok: true,
            platform: platform,
            fetch_status: 'partial',
            title: null,
            artist_name: null,
            release_type: 'video',
            release_date: null,
            track_count: null,
            artwork_url: thumb,
            artwork_is_video_thumb: true,
            messages: ['oEmbed unavailable; using public YouTube thumbnail URL.'],
            warnings: ['Title unavailable. Thumbnail is a video frame, not album cover art.'],
          };
        }
        return empty({ platform: platform, messages: ['YouTube metadata unavailable.'] });
      })
      .catch(function () {
        if (thumb) {
          return {
            ok: true,
            platform: platform,
            fetch_status: 'partial',
            title: null,
            artist_name: null,
            release_type: 'video',
            release_date: null,
            track_count: null,
            artwork_url: thumb,
            artwork_is_video_thumb: true,
            messages: ['Network/CORS issue on oEmbed; using thumbnail URL.'],
            warnings: ['Title unavailable.'],
          };
        }
        return empty({ platform: platform, messages: ['YouTube resolve failed.'] });
      });
  }

  function resolveManual(platform) {
    return Promise.resolve({
      ok: true,
      platform: platform,
      fetch_status: 'manual_only',
      title: null,
      artist_name: null,
      release_type: 'album',
      release_date: null,
      track_count: null,
      artwork_url: null,
      artwork_is_video_thumb: false,
      messages: ['Automatic fetch is not available for this platform. Use manual artwork/title.'],
      warnings: [],
    });
  }

  function resolveUrl(rawUrl) {
    var u = normalizeUrl(rawUrl);
    if (!u) return Promise.resolve(empty({ messages: ['Invalid or non-HTTPS URL.'] }));
    var platform = detectPlatform(u);
    if (!platform) {
      return Promise.resolve(empty({ messages: ['Unsupported platform host.'] }));
    }
    var key = u.toString();
    if (cache[key]) return Promise.resolve(cache[key]);
    if (inflight[key]) return inflight[key];

    var job;
    if (platform === 'spotify') job = resolveSpotify(u);
    else if (platform === 'apple_music') job = resolveApple(u);
    else if (platform === 'youtube' || platform === 'youtube_music') job = resolveYouTube(u, platform);
    else job = resolveManual(platform);

    inflight[key] = job
      .catch(function (err) {
        return empty({
          platform: platform,
          messages: ['Network failure while fetching metadata.'],
          warnings: [String(err && err.message ? err.message : err)],
        });
      })
      .then(function (result) {
        cache[key] = result;
        delete inflight[key];
        return result;
      });

    return inflight[key];
  }

  function sanitizeText(value) {
    if (value == null) return '';
    return String(value).replace(/[<>]/g, '');
  }

  function hasManualArtwork(root) {
    if (!root) return false;
    if (root.getAttribute('data-has-manual-image') === 'true') return true;
    // Native Theme Editor / Shopify CDN image already in the cover
    return !!root.querySelector('img:not([data-adm-music-remote-img])');
  }

  function setRemoteImage(root, url, alt, isVideo) {
    if (!root || !url) return;
    var existing = root.querySelector('[data-adm-music-remote-img]');
    var placeholder = root.querySelector('[data-adm-music-placeholder]');
    if (hasManualArtwork(root)) return;

    function onError() {
      if (placeholder) placeholder.hidden = false;
      if (existing && existing.parentNode) existing.parentNode.removeChild(existing);
      root.classList.remove('has-remote-art');
    }

    if (existing) {
      existing.onerror = onError;
      existing.alt = alt || existing.alt || 'Album artwork';
      if (existing.getAttribute('src') !== url) existing.setAttribute('src', url);
      if (placeholder) placeholder.hidden = true;
      root.classList.add('has-remote-art');
      return;
    }

    var img = document.createElement('img');
    img.setAttribute('data-adm-music-remote-img', 'true');
    img.className = root.getAttribute('data-img-class') || 'adm-music-cover__img';
    img.alt = alt || 'Album artwork';
    img.setAttribute('width', '600');
    img.setAttribute('height', '600');
    img.decoding = 'async';
    img.loading = root.getAttribute('data-loading') || 'lazy';
    img.style.cssText = 'width:100%;height:100%;object-fit:cover;aspect-ratio:1/1;display:block;';
    img.onerror = onError;
    img.onload = function () {
      if (placeholder) placeholder.hidden = true;
      root.classList.add('has-remote-art');
    };
    img.setAttribute('src', url);
    root.insertBefore(img, root.firstChild);
    if (isVideo) {
      var sr = document.createElement('span');
      sr.className = 'visually-hidden';
      sr.textContent = 'Video thumbnail (not album cover art)';
      root.appendChild(sr);
    }
  }

  function applyMeta(scope, coverHost, meta) {
    if (!scope || !meta) return;
    var manualTitle = scope.getAttribute('data-manual-title') || (coverHost && coverHost.getAttribute('data-manual-title'));
    var manualArtist = scope.getAttribute('data-manual-artist') || (coverHost && coverHost.getAttribute('data-manual-artist'));
    var titleEl = scope.querySelector('[data-adm-music-title]');
    var artistEl = scope.querySelector('[data-adm-music-artist]');
    var typeEl = scope.querySelector('[data-adm-music-type]');

    if ((!manualTitle || !String(manualTitle).trim()) && meta.title && titleEl) {
      if (titleEl.hasAttribute('data-adm-music-title-line')) {
        titleEl.textContent = '';
        var span = document.createElement('span');
        span.className = 'adm-featured-release__release-title-line';
        span.textContent = sanitizeText(meta.title);
        titleEl.appendChild(span);
      } else {
        titleEl.textContent = sanitizeText(meta.title);
      }
      titleEl.hidden = false;
      titleEl.removeAttribute('hidden');
    }
    if ((!manualArtist || !String(manualArtist).trim()) && meta.artist_name && artistEl) {
      artistEl.textContent = sanitizeText(meta.artist_name);
      artistEl.hidden = false;
      artistEl.removeAttribute('hidden');
      if (artistEl.style) artistEl.style.display = '';
    }
    if (meta.release_type && typeEl && typeEl.getAttribute('data-manual-type') !== 'true') {
      typeEl.textContent = sanitizeText(meta.release_type);
    }

    var host = coverHost || scope;
    var hasMetaArt = host.getAttribute('data-has-meta-artwork') === 'true';
    if (!hasManualArtwork(host) && !hasMetaArt && meta.artwork_url) {
      setRemoteImage(host, meta.artwork_url, sanitizeText(meta.title) || 'Album artwork', !!meta.artwork_is_video_thumb);
    }
  }

  function hydrateRoot(root) {
    if (!root || root.getAttribute('data-adm-music-hydrated') === '1') return;

    var isUnit = root.hasAttribute('data-adm-music-unit');
    var coverHost = isUnit ? root.querySelector('[data-adm-music-cover]') : root;
    var scope = isUnit ? root : root.closest('[data-adm-music-unit]') || root;
    if (!isUnit && root.closest('[data-adm-music-unit]')) {
      // Cover inside a unit is hydrated by the unit
      return;
    }

    var auto =
      (scope.getAttribute('data-auto-fetch') || (coverHost && coverHost.getAttribute('data-auto-fetch')) || 'true');
    if (auto === 'false') return;

    var source =
      scope.getAttribute('data-source-url') ||
      (coverHost && coverHost.getAttribute('data-source-url')) ||
      '';
    if (!source || !String(source).trim()) return;

    var hasManual = hasManualArtwork(coverHost);
    var hasMetaArt = coverHost && coverHost.getAttribute('data-has-meta-artwork') === 'true';
    var needArt = !hasManual && !hasMetaArt;
    var manualTitleVal =
      scope.getAttribute('data-manual-title') ||
      (coverHost ? coverHost.getAttribute('data-manual-title') : '') ||
      '';
    var needTitle = !String(manualTitleVal).trim() && !!scope.querySelector('[data-adm-music-title]');
    if (!needArt && !needTitle) {
      root.setAttribute('data-adm-music-hydrated', '1');
      return;
    }

    root.setAttribute('data-adm-music-hydrated', '1');
    resolveUrl(source)
      .then(function (meta) {
        try {
          applyMeta(scope, coverHost, meta);
        } catch (err) {
          if (typeof console !== 'undefined' && console.warn) {
            console.warn('[ADM music]', err);
          }
        }
      })
      .catch(function () {});
  }

  function scan(scope) {
    var base = scope || document;
    base.querySelectorAll('[data-adm-music-unit]').forEach(hydrateRoot);
    base.querySelectorAll('[data-adm-music-cover]').forEach(hydrateRoot);
  }

  function boot() {
    scan(document);
  }

  window.ADM = window.ADM || {};
  window.ADM.musicResolver = {
    resolve: resolveUrl,
    scan: scan,
    hydrate: hydrateRoot,
    _cache: cache,
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot, { once: true });
  } else {
    boot();
  }

  document.addEventListener('shopify:section:load', function (event) {
    if (event && event.target) scan(event.target);
  });
  document.addEventListener('shopify:block:select', function (event) {
    if (event && event.target) {
      var cover = event.target.closest ? event.target.closest('[data-adm-music-cover]') : null;
      if (cover) {
        cover.removeAttribute('data-adm-music-hydrated');
        hydrateRoot(cover);
      } else {
        scan(event.target);
      }
    }
  });
})();
