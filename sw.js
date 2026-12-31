// Keeps the player's files on the device, so opening the page does not wait for the network.
const STORE = 'qobuz-wide-1', DATA = 'qobuz-wide-data-1', HOST = 'https://play.qobuz.com';
// Public catalogue answers only: nothing from the account (sign-in, favorites, own playlists, play addresses).
const CATALOGUE = /^\/api\.json\/0\.2\/(discover\/\w+|genre\/list|album\/(get|story|suggest)|artist\/\w+|label\/\w+|award\/\w+|playlist\/getTags)$/;
const FRESH = 6 * 3600e3, KEEP = 400;
addEventListener('install', () => skipWaiting());
addEventListener('activate', e => e.waitUntil(clients.claim()));
addEventListener('fetch', e => {
  const r = e.request, u = new URL(r.url);
  if (r.method !== 'GET') return;
  if (r.mode === 'navigate' && u.origin === location.origin) return e.respondWith(newest(r, u));
  if (u.origin === HOST) {
    // These fonts are never readable from another site: answer at once instead of waiting for the refusal.
    if (u.pathname.startsWith('/assets/fonts/')) return e.respondWith(new Response(null, { status: 404 }));
    // The script address contains its version, so a stored copy never goes stale.
    if (u.pathname.startsWith('/resources/')) return e.respondWith(stored(r).then(s => s || fetch(r)));
    if (u.pathname.endsWith('.css')) return e.respondWith(refresh(e, r));
  } else if (u.origin === 'https://www.qobuz.com' && CATALOGUE.test(u.pathname)) e.respondWith(catalogue(e, r, u));
  else if (u.origin === location.origin && /\/(icons\.svg|fonts\/.*)$/.test(u.pathname)) e.respondWith(refresh(e, r));
});
// These pages: always ask the server for the newest one, and use the copy only when the network is slow or down.
async function newest(r, u) {
  const c = await caches.open(STORE), key = u.origin + u.pathname;
  const live = fetch(r.url, { cache: 'no-cache' }).then(async n => { if (n.ok) await c.put(key, n.clone()); return n; });
  live.catch(() => {});
  const late = new Promise(d => setTimeout(d, 3000)).then(() => c.match(key));
  return await Promise.race([live.catch(() => null), late]) || await c.match(key) || live;
}
async function stored(r) { return (await caches.open(STORE)).match(r.url); }
// Answer from the device and update the copy for the next visit.
async function refresh(e, r) {
  const old = await stored(r), update = fetch(r).then(async n => {
    if (n.ok || n.type === 'opaque') await (await caches.open(STORE)).put(r.url, n.clone());
    return n;
  });
  if (!old) return update;
  e.waitUntil(update.catch(() => {}));
  return old;
}
// Show the stored answer at once and update it behind the scenes. After six hours, ask the server first.
async function catalogue(e, r, u) {
  u.searchParams.delete('request_ts'); u.searchParams.delete('request_sig');
  const c = await caches.open(DATA), old = await c.match(u.href);
  const live = fetch(r).then(async n => {
    if (n.ok) e.waitUntil(save(c, u.href, n.clone()).catch(() => {}));
    return n;
  });
  if (!old) return live;
  e.waitUntil(live.catch(() => {}));
  if (Date.now() - old.headers.get('x-stored') < FRESH) return old;
  const late = new Promise(d => setTimeout(d, 1500));
  const n = await Promise.race([live.catch(() => null), late]);
  return n && n.ok ? n : old;
}
async function save(c, key, n) {
  const body = await n.blob();
  await c.delete(key);
  await c.put(key, new Response(body, { headers: { 'content-type': 'application/json', 'x-stored': Date.now() } }));
  const keys = await c.keys();
  for (const k of keys.slice(0, Math.max(0, keys.length - KEEP))) await c.delete(k);
}
