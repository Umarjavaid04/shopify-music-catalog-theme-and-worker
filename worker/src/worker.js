/**
 * ADM Music Library — Cloudflare Worker
 * Secrets: SHOPIFY_SHOP, SHOPIFY_ADMIN_TOKEN, ADM_SESSION_SECRET
 * Optional: SHOPIFY_API_SECRET (unused in v1 session-key auth)
 */
import { resolveMusicUrl } from './resolve.js';
import { createShopifyClient, fieldsFromDraft } from './shopify.js';
import { adminHtml } from './admin.html.js';
import { handleKeyFromUrl } from './allowlist.js';

const rateMap = new Map();

function json(data, status = 200, extraHeaders = {}) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
      ...extraHeaders,
    },
  });
}

function unauthorized() {
  return json({ error: 'Unauthorized' }, 401);
}

function timingSafeEqual(a, b) {
  const enc = new TextEncoder();
  const aa = enc.encode(String(a || ''));
  const bb = enc.encode(String(b || ''));
  if (aa.length !== bb.length) return false;
  let out = 0;
  for (let i = 0; i < aa.length; i++) out |= aa[i] ^ bb[i];
  return out === 0;
}

function requireSession(request, env) {
  const key = request.headers.get('X-ADM-Session') || '';
  const secret = env.ADM_SESSION_SECRET || '';
  if (!secret || !key || !timingSafeEqual(key, secret)) return false;
  return true;
}

function rateLimit(ip, limit = 30, windowMs = 60000) {
  const now = Date.now();
  const row = rateMap.get(ip) || { n: 0, t: now };
  if (now - row.t > windowMs) {
    row.n = 0;
    row.t = now;
  }
  row.n += 1;
  rateMap.set(ip, row);
  return row.n <= limit;
}

function slugHandle(title, handleKey, { draft = true } = {}) {
  const base = String(title || handleKey || 'release')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 50);
  const suffix = String(handleKey || '')
    .slice(-10)
    .replace(/[^a-z0-9]+/g, '');
  const core = (base + (suffix ? '-' + suffix : '')).replace(/--+/g, '-').slice(0, 60);
  // Draft / probe entries stay clearly temporary; Active entries use clean handles.
  return (draft ? 'zzz-test-' + core : core).slice(0, 70);
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const path = url.pathname;
    const ip = request.headers.get('CF-Connecting-IP') || 'local';

    if (request.method === 'OPTIONS') {
      return new Response(null, {
        headers: {
          'Access-Control-Allow-Origin': url.origin,
          'Access-Control-Allow-Methods': 'GET,POST,OPTIONS',
          'Access-Control-Allow-Headers': 'Content-Type, X-ADM-Session',
        },
      });
    }

    try {
      if (path === '/' || path === '/index.html') {
        return new Response(adminHtml(), {
          headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' },
        });
      }

      if (path === '/api/health') {
        if (!requireSession(request, env)) return unauthorized();
        return json({ ok: true, metaobject_type: env.METAOBJECT_TYPE || 'adm_music_release' });
      }

      if (path === '/api/resolve' && request.method === 'POST') {
        if (!requireSession(request, env)) return unauthorized();
        if (!rateLimit(ip + ':resolve')) return json({ error: 'Rate limit exceeded. Try again shortly.' }, 429);
        const body = await request.json().catch(() => ({}));
        const draft = await resolveMusicUrl(body.url);
        let duplicate = null;
        if (draft.handle_key && env.SHOPIFY_ADMIN_TOKEN) {
          try {
            const shopify = createShopifyClient(env);
            duplicate = await shopify.findByHandleKey(draft.handle_key);
          } catch {
            /* list may fail before secrets set — resolve still works */
          }
        }
        return json({ draft, duplicate: duplicate ? { id: duplicate.id, handle: duplicate.handle, title: duplicate.fields.title } : null });
      }

      if (path === '/api/releases' && request.method === 'GET') {
        if (!requireSession(request, env)) return unauthorized();
        const shopify = createShopifyClient(env);
        const releases = await shopify.listReleases({ first: 100 });
        return json({ releases });
      }

      if (path.startsWith('/api/releases/') && request.method === 'GET') {
        if (!requireSession(request, env)) return unauthorized();
        const id = decodeURIComponent(path.slice('/api/releases/'.length));
        const shopify = createShopifyClient(env);
        const release = await shopify.getRelease(id);
        if (!release) return json({ error: 'Not found' }, 404);
        return json({ release });
      }

      if (path === '/api/releases' && request.method === 'POST') {
        if (!requireSession(request, env)) return unauthorized();
        if (!rateLimit(ip + ':write', 20)) return json({ error: 'Rate limit exceeded.' }, 429);
        const body = await request.json();
        if (!body.title || !String(body.title).trim()) {
          return json({ error: 'Title is required.' }, 400);
        }

        const shopify = createShopifyClient(env);
        const handleKey = body.handle_key || (body.source_url ? handleKeyFromUrl(body.source_url) : '');
        const existing = body.id
          ? await shopify.getRelease(body.id)
          : handleKey
            ? await shopify.findByHandleKey(handleKey)
            : null;

        const fetchedAt =
          body.fetch_status === 'ok' || body.fetch_status === 'partial'
            ? new Date().toISOString()
            : body.fetched_at || null;

        const fieldList = fieldsFromDraft(
          {
            ...body,
            platform: body.source_platform,
            normalized_url: body.source_url,
            handle_key: handleKey,
            fetched_at: fetchedAt,
          },
          { merchant: body }
        );

        const publishStatus = body.publish_status === 'ACTIVE' ? 'ACTIVE' : 'DRAFT';
        const capabilities = { publishable: { status: publishStatus } };

        let release;
        if (existing && existing.id) {
          release = await shopify.updateRelease(existing.id, { fields: fieldList, capabilities });
        } else {
          const handle = slugHandle(body.title, handleKey, { draft: publishStatus !== 'ACTIVE' });
          release = await shopify.createRelease({ handle, fields: fieldList, capabilities });
        }
        return json({ release });
      }

      return json({ error: 'Not found' }, 404);
    } catch (err) {
      return json({ error: err && err.message ? err.message : 'Server error' }, 500);
    }
  },
};
