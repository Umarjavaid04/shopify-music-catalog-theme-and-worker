# Shopify Music Catalog Theme Modules & Cloudflare Worker Resolver

A custom Shopify storefront architecture and **Cloudflare Worker backend** built for music artists and record labels. Combines a secure cross-platform music metadata resolver (Spotify, Apple Music, YouTube, Amazon Music, Tidal, iHeartRadio) with a complete suite of modular `adm-*` Shopify Liquid sections, snippets, and responsive CSS/JS components.

## Components

### 1. Cloudflare Worker — Music Library Resolver (`worker/`)
- `src/worker.js` — Edge HTTP router and authenticated admin endpoints for resolving and syncing releases to Shopify Metaobjects (`adm_music_release`).
- `src/allowlist.js` — Strict HTTPS host allowlist and SSRF protection blocking loopback, RFC1918 private networks, and cloud metadata IPs.
- `src/resolve.js` — Multi-platform metadata extraction and link normalization across major streaming platforms.
- `src/shopify.js` — Shopify Admin GraphQL helpers for mapping resolved release drafts into Metaobject fields.
- `src/admin.html.js` — Lightweight self-hosted merchant utility UI.
- `scripts/test-resolve.mjs` — Resolver verification script.

### 2. Custom Shopify Theme Modules (`theme-modules/`)
- **16 Custom Sections** (`sections/adm-*.liquid`): Editorial hero, sticky header with solid/transparent transitions, artist bio & feature, discography catalogue, featured & latest releases, multi-platform listen hub, playlists, merchandise showcase, purchase view, contact, and custom footer.
- **7 Custom Snippets** (`snippets/adm-*.liquid`): Design tokens, music cover renderer, metaobject release data parser, platform & social SVG icons, header logo lockup.
- **20 Modular Assets** (`assets/adm-*.css`, `assets/adm-*.js`): Scoped component stylesheets, scroll/reveal behaviors, and client-side music resolver helpers.

## Deployment (Worker)

Configure merchant secrets via Wrangler (never commit secrets):
```bash
cd worker
npx wrangler secret put SHOPIFY_SHOP
npx wrangler secret put SHOPIFY_ADMIN_TOKEN
npx wrangler secret put SHOPIFY_API_SECRET
npx wrangler secret put ADM_SESSION_SECRET
npx wrangler deploy
```

## Scope & Licensing

Contains only original custom Liquid, CSS, JavaScript, and Cloudflare Worker code. Stock Dawn theme files, third-party libraries (e.g., GSAP ScrollTrigger), and brand artwork/media assets are excluded. Licensed under the [MIT License](LICENSE).
