// Keeps the player's files on the device, so opening the page does not wait for the network.
const STORE = 'qobuz-wide-1', HOST = 'https://play.qobuz.com';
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
  } else if (u.origin === location.origin && /\/(icons\.svg|fonts\/.*)$/.test(u.pathname)) e.respondWith(refresh(e, r));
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
