'use strict';
// Cache the canonical directory URL. Cloudflare redirects index.html to the
// directory, and WebKit rejects redirected cached navigation responses.
const scope = new URL(self.registration.scope);
const prefix = 'sf-shell-' + scope.href + '-';
const cache = prefix + '4.2.0';
const assets = ['./','./portal.css','./boot.js','./session.js','./workspace.js','./cloud.js','./config.js','./manifest.webmanifest','./icon-192.png','./icon-512.png','./mountains.jpg'].map(p => new URL(p,scope).href);
const valid = r => r && r.ok && !r.redirected && r.type !== 'opaqueredirect';
self.addEventListener('install', e => e.waitUntil((async () => {
  const c = await caches.open(cache);
  await c.addAll(assets.map(url => new Request(url, {cache:'reload',redirect:'error'})));
  // A failed precache must not replace a working offline shell.
  for (const url of assets) if (!valid(await c.match(url))) throw new Error('Invalid offline resource');
  await self.skipWaiting();
})()));
self.addEventListener('activate', e => e.waitUntil((async () => {
  for (const k of await caches.keys()) if (k.startsWith(prefix) && k !== cache) await caches.delete(k);
  await self.clients.claim();
})()));
self.addEventListener('fetch', e => {
  const r = e.request;
  if (r.method !== 'GET' || r.headers.has('authorization')) return;
  const url = new URL(r.url);
  if (url.origin !== scope.origin) return;
  // Leave index.html redirects, recovery pages and verification files to the server.
  const path = r.mode === 'navigate' && url.pathname === scope.pathname ? scope.href : r.url;
  if (!assets.includes(path)) return;
  e.respondWith((async () => {
    const c = await caches.open(cache);
    const cached = await c.match(path);
    if (valid(cached)) return cached;
    // Do not return old redirected cache objects to Safari. Fetch the
    // requested resource from the origin if the safe cache is unavailable.
    return fetch(r);
  })());
});

self.addEventListener('message', e => {
  if (e.data === 'sortflow-shell-status' && e.ports[0]) e.ports[0].postMessage({canonicalNavigation:true,cache});
});
