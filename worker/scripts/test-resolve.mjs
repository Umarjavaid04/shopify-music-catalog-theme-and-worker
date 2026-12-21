import { resolveMusicUrl } from '../src/resolve.js';

const cases = [
  ['spotify', 'https://open.spotify.com/album/0ETFjACtuP2ADo6LFhL6HN'],
  ['apple', 'https://music.apple.com/us/album/folklore/1524801260'],
  ['youtube', 'https://www.youtube.com/watch?v=dQw4w9WgXcQ'],
  ['youtube_music', 'https://music.youtube.com/watch?v=dQw4w9WgXcQ'],
  ['amazon_manual', 'https://music.amazon.com/albums/B08KHHJ38C'],
  ['tidal_manual', 'https://tidal.com/browse/album/79034735'],
  ['invalid', 'https://open.spotify.com/album/notarealid000'],
  ['unsupported', 'https://example.com/album/1'],
];

for (const [name, url] of cases) {
  const r = await resolveMusicUrl(url);
  console.log(
    JSON.stringify(
      {
        name,
        ok: r.ok,
        platform: r.platform,
        fetch_status: r.fetch_status,
        title: r.title,
        artist_name: r.artist_name,
        artwork: r.artwork_fetched_url ? 'yes' : 'no',
        video_thumb: r.artwork_is_video_thumb,
        messages: r.messages,
      },
      null,
      0
    )
  );
}
