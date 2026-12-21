/** Shopify Admin GraphQL helpers for adm_music_release */

const FIELD_KEYS = [
  'source_url',
  'source_platform',
  'title',
  'artist_name',
  'release_type',
  'release_date',
  'track_count',
  'description',
  'artwork_fetched_url',
  'preview_audio_url',
  'url_spotify',
  'url_apple_music',
  'url_amazon_music',
  'url_youtube',
  'url_youtube_music',
  'url_tidal',
  'url_iheartradio',
  'url_purchase',
  'fetch_status',
  'fetched_at',
  'artwork_is_video_thumb',
  'handle_key',
];

export function fieldsFromDraft(draft, { merchant = {} } = {}) {
  const merged = { ...draft, ...merchant };
  const fields = [];

  const set = (key, value) => {
    if (value === undefined || value === null || value === '') return;
    fields.push({ key, value: String(value) });
  };

  set('source_url', merged.source_url || merged.normalized_url);
  set('source_platform', merged.source_platform || merged.platform);
  set('title', merged.title);
  set('artist_name', merged.artist_name);
  set('release_type', merged.release_type);
  set('release_date', merged.release_date);
  if (merged.track_count != null && merged.track_count !== '') set('track_count', String(merged.track_count));
  set('description', merged.description);
  set('artwork_fetched_url', merged.artwork_fetched_url);
  set('preview_audio_url', merged.preview_audio_url);
  set('url_spotify', merged.url_spotify || (merged.platform_urls && merged.platform_urls.url_spotify));
  set('url_apple_music', merged.url_apple_music || (merged.platform_urls && merged.platform_urls.url_apple_music));
  set('url_amazon_music', merged.url_amazon_music || (merged.platform_urls && merged.platform_urls.url_amazon_music));
  set('url_youtube', merged.url_youtube || (merged.platform_urls && merged.platform_urls.url_youtube));
  set('url_youtube_music', merged.url_youtube_music || (merged.platform_urls && merged.platform_urls.url_youtube_music));
  set('url_tidal', merged.url_tidal || (merged.platform_urls && merged.platform_urls.url_tidal));
  set('url_iheartradio', merged.url_iheartradio || (merged.platform_urls && merged.platform_urls.url_iheartradio));
  set('url_purchase', merged.url_purchase);
  set('fetch_status', merged.fetch_status || 'idle');
  set('fetched_at', merged.fetched_at);
  if (merged.artwork_is_video_thumb != null) {
    set('artwork_is_video_thumb', merged.artwork_is_video_thumb ? 'true' : 'false');
  }
  set('handle_key', merged.handle_key);

  return fields;
}

export function createShopifyClient(env) {
  const shop = env.SHOPIFY_SHOP;
  const token = env.SHOPIFY_ADMIN_TOKEN;
  const version = env.SHOPIFY_API_VERSION || '2025-01';
  const type = env.METAOBJECT_TYPE || 'adm_music_release';

  if (!shop || !token) {
    throw new Error('SHOPIFY_SHOP and SHOPIFY_ADMIN_TOKEN secrets are required.');
  }

  async function graphql(query, variables) {
    const res = await fetch(`https://${shop}/admin/api/${version}/graphql.json`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Shopify-Access-Token': token,
      },
      body: JSON.stringify({ query, variables }),
    });
    const json = await res.json();
    if (!res.ok) {
      throw new Error('Shopify Admin API HTTP ' + res.status);
    }
    if (json.errors && json.errors.length) {
      throw new Error(json.errors.map((e) => e.message).join('; '));
    }
    return json.data;
  }

  function mapNode(node) {
    if (!node) return null;
    const fields = {};
    (node.fields || []).forEach((f) => {
      fields[f.key] = f.value;
      if (f.reference && f.reference.image) {
        fields[f.key + '__image'] = f.reference.image;
      }
    });
    return {
      id: node.id,
      handle: node.handle,
      displayName: node.displayName,
      updatedAt: node.updatedAt,
      status: node.capabilities && node.capabilities.publishable ? node.capabilities.publishable.status : null,
      fields,
    };
  }

  return {
    type,
    async listReleases({ first = 50, query = null } = {}) {
      const data = await graphql(
        `query ListReleases($type: String!, $first: Int!, $query: String) {
          metaobjects(type: $type, first: $first, query: $query) {
            nodes {
              id handle displayName updatedAt
              capabilities { publishable { status } }
              fields { key value reference { ... on MediaImage { image { url altText } } } }
            }
          }
        }`,
        { type, first, query }
      );
      return (data.metaobjects.nodes || []).map(mapNode);
    },

    async findByHandleKey(handleKey) {
      if (!handleKey) return null;
      const q = `handle_key:${JSON.stringify(String(handleKey))}`;
      // Metaobject query syntax may not support field search everywhere — fall back to scan
      const all = await this.listReleases({ first: 100 });
      return all.find((r) => r.fields.handle_key === handleKey) || null;
    },

    async getRelease(id) {
      const data = await graphql(
        `query GetRelease($id: ID!) {
          metaobject(id: $id) {
            id handle displayName updatedAt
            capabilities { publishable { status } }
            fields { key value reference { ... on MediaImage { image { url altText width height } } } }
          }
        }`,
        { id }
      );
      return mapNode(data.metaobject);
    },

    async createRelease({ handle, fields, capabilities }) {
      const data = await graphql(
        `mutation CreateRelease($metaobject: MetaobjectCreateInput!) {
          metaobjectCreate(metaobject: $metaobject) {
            metaobject { id handle displayName }
            userErrors { field message code }
          }
        }`,
        {
          metaobject: {
            type,
            handle,
            fields,
            capabilities: capabilities || { publishable: { status: 'DRAFT' } },
          },
        }
      );
      const payload = data.metaobjectCreate;
      if (payload.userErrors && payload.userErrors.length) {
        const err = new Error(payload.userErrors.map((e) => e.message).join('; '));
        err.userErrors = payload.userErrors;
        throw err;
      }
      return payload.metaobject;
    },

    async updateRelease(id, { fields, capabilities, handle }) {
      const metaobject = { fields };
      if (capabilities) metaobject.capabilities = capabilities;
      if (handle) metaobject.handle = handle;
      const data = await graphql(
        `mutation UpdateRelease($id: ID!, $metaobject: MetaobjectUpdateInput!) {
          metaobjectUpdate(id: $id, metaobject: $metaobject) {
            metaobject { id handle displayName }
            userErrors { field message code }
          }
        }`,
        { id, metaobject }
      );
      const payload = data.metaobjectUpdate;
      if (payload.userErrors && payload.userErrors.length) {
        const err = new Error(payload.userErrors.map((e) => e.message).join('; '));
        err.userErrors = payload.userErrors;
        throw err;
      }
      return payload.metaobject;
    },
  };
}

export { FIELD_KEYS };
