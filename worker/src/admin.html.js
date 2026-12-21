/** ADM Music Library admin UI (served by Worker). */
export function adminHtml() {
  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<title>ADM Music Library</title>
<style>
  :root { --bg:#F7EEE5; --ink:#211E1B; --accent:#A65B47; --line:#d9cbbd; --card:#fff; --muted:#6b635c; }
  * { box-sizing: border-box; }
  body { margin:0; font:15px/1.45 system-ui, sans-serif; color:var(--ink); background:var(--bg); }
  header { padding:20px 24px; border-bottom:1px solid var(--line); background:color-mix(in srgb, var(--bg) 85%, #fff); }
  h1 { margin:0; font-size:22px; letter-spacing:.04em; text-transform:uppercase; }
  p.lead { margin:6px 0 0; color:var(--muted); font-size:13px; }
  main { display:grid; grid-template-columns: 280px 1fr; min-height: calc(100vh - 88px); }
  aside { border-right:1px solid var(--line); padding:16px; overflow:auto; }
  section.panel { padding:20px 24px 40px; overflow:auto; }
  .btn { appearance:none; border:1px solid var(--ink); background:var(--ink); color:#fff; padding:10px 14px; cursor:pointer; font:inherit; }
  .btn.secondary { background:transparent; color:var(--ink); }
  .btn.accent { background:var(--accent); border-color:var(--accent); }
  .btn:disabled { opacity:.45; cursor:default; }
  .stack { display:flex; flex-direction:column; gap:10px; }
  .row { display:flex; gap:10px; flex-wrap:wrap; align-items:center; }
  label { display:flex; flex-direction:column; gap:4px; font-size:12px; letter-spacing:.06em; text-transform:uppercase; color:var(--muted); }
  input, textarea, select { font:inherit; padding:10px 12px; border:1px solid var(--line); background:#fff; color:var(--ink); text-transform:none; letter-spacing:0; }
  textarea { min-height:80px; resize:vertical; }
  .list button.item { width:100%; text-align:left; background:#fff; border:1px solid var(--line); padding:10px 12px; cursor:pointer; }
  .list button.item.active { border-color:var(--accent); box-shadow: inset 3px 0 0 var(--accent); }
  .list .meta { display:block; color:var(--muted); font-size:12px; margin-top:2px; text-transform:none; letter-spacing:0; }
  .preview { width:180px; height:180px; object-fit:cover; border:1px solid var(--line); background:#efe6dc; }
  .preview.ph { display:flex; align-items:center; justify-content:center; color:var(--muted); font-size:12px; text-align:center; padding:12px; }
  .banner { padding:10px 12px; border:1px solid var(--line); background:#fff; font-size:13px; }
  .banner.err { border-color:#a65b47; color:#7a3b2c; }
  .banner.warn { border-color:#c4a574; }
  .banner.ok { border-color:#6a8f6a; }
  .grid2 { display:grid; grid-template-columns: 1fr 1fr; gap:12px; }
  .auth { max-width:420px; margin:10vh auto; padding:24px; background:#fff; border:1px solid var(--line); }
  @media (max-width:900px){ main{grid-template-columns:1fr;} aside{border-right:0;border-bottom:1px solid var(--line);} .grid2{grid-template-columns:1fr;} }
</style>
</head>
<body>
<div id="authGate" class="auth stack" hidden>
  <h1>ADM Music Library</h1>
  <p class="lead">Enter the session key from your Worker secret <code>ADM_SESSION_SECRET</code> to continue. Store this only for staff.</p>
  <label>Session key<input id="sessionKey" type="password" autocomplete="current-password" /></label>
  <button class="btn accent" id="authBtn" type="button">Unlock</button>
  <div id="authErr" class="banner err" hidden></div>
</div>

<div id="app" hidden>
  <header>
    <h1>ADM Music Library</h1>
    <p class="lead">Paste a Spotify, Apple Music, YouTube, or YouTube Music URL → review metadata → save to the centralized library. Amazon / Tidal / iHeart are manual-entry only.</p>
  </header>
  <main>
    <aside class="stack">
      <button class="btn accent" id="newBtn" type="button">New release</button>
      <button class="btn secondary" id="refreshListBtn" type="button">Refresh list</button>
      <div class="list stack" id="list"></div>
    </aside>
    <section class="panel stack" id="editor">
      <div id="status" class="banner" hidden></div>
      <div class="row">
        <label style="flex:1">Source URL
          <input id="source_url" type="url" placeholder="https://open.spotify.com/album/…" />
        </label>
        <button class="btn" id="fetchBtn" type="button">Fetch metadata</button>
      </div>
      <div class="row">
        <div id="artWrap" class="preview ph">No artwork yet</div>
        <div class="stack" style="flex:1">
          <div id="fetchNotes" class="banner" hidden></div>
          <label>Fetch status<input id="fetch_status" readonly /></label>
          <label>Platform<input id="source_platform" readonly /></label>
        </div>
      </div>
      <div class="grid2">
        <label>Title<input id="title" required /></label>
        <label>Artist<input id="artist_name" /></label>
        <label>Release type
          <select id="release_type">
            <option value="album">album</option>
            <option value="single">single</option>
            <option value="ep">ep</option>
            <option value="playlist">playlist</option>
            <option value="video">video</option>
            <option value="other">other</option>
          </select>
        </label>
        <label>Release date<input id="release_date" type="date" /></label>
        <label>Track count<input id="track_count" type="number" min="0" step="1" /></label>
        <label>Fetched artwork URL<input id="artwork_fetched_url" type="url" /></label>
      </div>
      <label>Description<textarea id="description"></textarea></label>
      <label>Audio preview URL<input id="preview_audio_url" type="url" /></label>
      <div class="grid2">
        <label>Spotify<input id="url_spotify" type="url" /></label>
        <label>Apple Music<input id="url_apple_music" type="url" /></label>
        <label>Amazon Music<input id="url_amazon_music" type="url" /></label>
        <label>YouTube<input id="url_youtube" type="url" /></label>
        <label>YouTube Music<input id="url_youtube_music" type="url" /></label>
        <label>Tidal<input id="url_tidal" type="url" /></label>
        <label>iHeartRadio<input id="url_iheartradio" type="url" /></label>
        <label>Purchase URL<input id="url_purchase" type="url" /></label>
      </div>
      <p class="lead">Manual artwork override: after saving, open the release in Shopify Admin → Content → Metaobjects → ADM Music Release → upload <strong>Manual artwork override</strong>. The storefront always prefers that file over the fetched URL.</p>
      <div class="row">
        <button class="btn accent" id="saveBtn" type="button">Save as draft (review)</button>
        <button class="btn secondary" id="saveActiveBtn" type="button">Save &amp; set Active</button>
        <button class="btn secondary" id="refetchBtn" type="button">Refresh metadata</button>
      </div>
      <input type="hidden" id="id" />
      <input type="hidden" id="handle_key" />
      <input type="hidden" id="artwork_is_video_thumb" />
    </section>
  </main>
</div>
<script>
const $ = (id) => document.getElementById(id);
const fields = ['source_url','source_platform','title','artist_name','release_type','release_date','track_count','description','artwork_fetched_url','preview_audio_url','url_spotify','url_apple_music','url_amazon_music','url_youtube','url_youtube_music','url_tidal','url_iheartradio','url_purchase','fetch_status','handle_key','artwork_is_video_thumb'];
let session = sessionStorage.getItem('adm_session') || '';

function showStatus(msg, kind) {
  const el = $('status');
  el.hidden = !msg;
  el.className = 'banner' + (kind ? ' ' + kind : '');
  el.textContent = msg || '';
}

async function api(path, opts = {}) {
  const headers = Object.assign({ 'Content-Type': 'application/json', 'X-ADM-Session': session }, opts.headers || {});
  const res = await fetch(path, Object.assign({}, opts, { headers }));
  const data = await res.json().catch(() => ({}));
  if (res.status === 401) {
    sessionStorage.removeItem('adm_session');
    session = '';
    gate(true);
    throw new Error(data.error || 'Unauthorized');
  }
  if (!res.ok) throw new Error(data.error || ('HTTP ' + res.status));
  return data;
}

function gate(needAuth) {
  $('authGate').hidden = !needAuth;
  $('app').hidden = needAuth;
}

function formData() {
  const o = {};
  fields.forEach((k) => { o[k] = $(k).value; });
  if (o.artwork_is_video_thumb === 'true') o.artwork_is_video_thumb = true;
  else if (o.artwork_is_video_thumb === 'false') o.artwork_is_video_thumb = false;
  return o;
}

function fillForm(data) {
  fields.forEach((k) => {
    if (!$(k)) return;
    let v = data[k];
    if (v == null && data.fields && data.fields[k] != null) v = data.fields[k];
    if (k === 'artwork_is_video_thumb') v = v === true || v === 'true' ? 'true' : 'false';
    $(k).value = v == null ? '' : v;
  });
  if (data.id) $('id').value = data.id;
  updateArtPreview($('artwork_fetched_url').value);
}

function updateArtPreview(art) {
  const wrap = $('artWrap');
  if (!wrap) return;
  if (art) {
    wrap.className = 'preview';
    wrap.innerHTML = '<img class="preview" alt="Fetched artwork preview" src="' + String(art).replace(/"/g, '&quot;') + '" />';
  } else {
    wrap.className = 'preview ph';
    wrap.textContent = 'No artwork yet — upload manual override in Shopify after save if needed';
  }
}

function clearForm() {
  fillForm({ release_type: 'album', fetch_status: 'idle', artwork_is_video_thumb: 'false' });
  $('id').value = '';
  showStatus('');
  $('fetchNotes').hidden = true;
}

async function loadList() {
  const data = await api('/api/releases');
  const list = $('list');
  list.innerHTML = '';
  (data.releases || []).forEach((r) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'item' + ($('id').value === r.id ? ' active' : '');
    b.innerHTML = '<strong>' + (r.displayName || r.fields.title || r.handle || 'Untitled') + '</strong>' +
      '<span class="meta">' + (r.fields.source_platform || '') + ' · ' + (r.status || '—') + '</span>';
    b.onclick = () => openRelease(r.id);
    list.appendChild(b);
  });
}

async function openRelease(id) {
  const data = await api('/api/releases/' + encodeURIComponent(id));
  fillForm(Object.assign({ id: data.release.id }, data.release.fields));
  $('id').value = data.release.id;
  showStatus('Loaded existing release (edit then save).', 'ok');
  await loadList();
}

$('authBtn').onclick = async () => {
  session = $('sessionKey').value.trim();
  try {
    await api('/api/health');
    sessionStorage.setItem('adm_session', session);
    gate(false);
    clearForm();
    await loadList();
  } catch (e) {
    $('authErr').hidden = false;
    $('authErr').textContent = e.message || 'Auth failed';
  }
};

$('newBtn').onclick = () => { clearForm(); };
$('refreshListBtn').onclick = () => loadList().catch((e) => showStatus(e.message, 'err'));

async function runFetch() {
  showStatus('Fetching…');
  const data = await api('/api/resolve', { method: 'POST', body: JSON.stringify({ url: $('source_url').value }) });
  const d = data.draft || {};
  const notes = [] .concat(d.messages || [], d.warnings || []);
  $('fetchNotes').hidden = !notes.length;
  $('fetchNotes').className = 'banner ' + (d.fetch_status === 'failed' ? 'err' : d.fetch_status === 'manual_only' ? 'warn' : 'ok');
  $('fetchNotes').textContent = notes.join(' ');
  fillForm({
    source_url: d.normalized_url || $('source_url').value,
    source_platform: d.platform,
    title: d.title || $('title').value,
    artist_name: d.artist_name || '',
    release_type: d.release_type || 'album',
    release_date: d.release_date || '',
    track_count: d.track_count != null ? d.track_count : '',
    artwork_fetched_url: d.artwork_fetched_url || '',
    preview_audio_url: d.preview_audio_url || '',
    fetch_status: d.fetch_status,
    handle_key: d.handle_key,
    artwork_is_video_thumb: d.artwork_is_video_thumb ? 'true' : 'false',
    url_spotify: (d.platform_urls && d.platform_urls.url_spotify) || '',
    url_apple_music: (d.platform_urls && d.platform_urls.url_apple_music) || '',
    url_amazon_music: (d.platform_urls && d.platform_urls.url_amazon_music) || '',
    url_youtube: (d.platform_urls && d.platform_urls.url_youtube) || '',
    url_youtube_music: (d.platform_urls && d.platform_urls.url_youtube_music) || '',
    url_tidal: (d.platform_urls && d.platform_urls.url_tidal) || '',
    url_iheartradio: (d.platform_urls && d.platform_urls.url_iheartradio) || '',
  });
  if (data.duplicate) {
    showStatus('A library entry with this source already exists. Loaded fields for review — saving will update that entry if you open it, or create only if handle differs.', 'warn');
  } else {
    showStatus('Review all fields before saving. Nothing was written yet.', 'ok');
  }
}

$('fetchBtn').onclick = () => runFetch().catch((e) => showStatus(e.message, 'err'));
$('refetchBtn').onclick = () => runFetch().catch((e) => showStatus(e.message, 'err'));

async function save(status) {
  const body = formData();
  if (!body.title || !String(body.title).trim()) {
    showStatus('Title is required before save.', 'err');
    return;
  }
  body.publish_status = status;
  body.id = $('id').value || null;
  showStatus('Saving…');
  const data = await api('/api/releases', { method: 'POST', body: JSON.stringify(body) });
  $('id').value = data.release.id;
  showStatus('Saved: ' + (data.release.handle || data.release.id) + ' (' + status + '). Upload manual artwork in Metaobjects if needed.', 'ok');
  await loadList();
}

$('saveBtn').onclick = () => save('DRAFT').catch((e) => showStatus(e.message, 'err'));
$('saveActiveBtn').onclick = () => save('ACTIVE').catch((e) => showStatus(e.message, 'err'));

if (session) {
  api('/api/health').then(() => { gate(false); clearForm(); return loadList(); }).catch(() => gate(true));
} else {
  gate(true);
}
</script>
</body>
</html>`;
}
