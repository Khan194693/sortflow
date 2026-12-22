'use strict';
// Cache the canonical directory URL. Cloudflare redirects index.html to the
// directory, and WebKit rejects redirected cached navigation responses.
const scope = new URL(self.registration.scope);
const prefix = 'sf-shell-' + scope.href + '-';
const cache = prefix + '4.5.1';
const assets = ['./','./portal.css','./boot.js','./session.js','./workspace.js','./cloud.js','./config.js','./manifest.webmanifest','./icon-192.png','./icon-512.png','./mountains.jpg'].map(p => new URL(p,scope).href);
// A host may serve an HTML fallback with status 200 for a missing script.
// Accept only complete, unredirected shell assets of the expected type.
const valid = (r, path) => {
  if (!r || r.status !== 200 || r.redirected || r.type === 'opaqueredirect') return false;
  const mime = (r.headers.get('content-type') || '').split(';')[0].trim().toLowerCase();
  if (path === scope.href) return mime === 'text/html';
  if (path.endsWith('.js')) return /^(text|application)\/(javascript|ecmascript|x-javascript)$/.test(mime);
  if (path.endsWith('.css')) return mime === 'text/css';
  if (path.endsWith('.webmanifest')) return /^(application\/(manifest\+json|json|octet-stream))$/.test(mime);
  return mime.startsWith('image/');
};
// A rolling release may return older scripts with a valid MIME type.
const required = new Map([
  [new URL('./session.js',scope).href, 'Seven-day refund'],
  [new URL('./workspace.js',scope).href, 'Request first-payment refund'],
  [new URL('./boot.js',scope).href, 'Repair offline app']
]);
async function compatible(r,path){
  return valid(r,path) && (!required.has(path) || (await r.clone().text()).includes(required.get(path)));
}
const fresh = path => new Request(path,{cache:'reload',redirect:'error'});
self.addEventListener('install', e => e.waitUntil((async () => {
  const c = await caches.open(cache);
  try {
    await c.addAll(assets.map(fresh));
    for (const path of assets) {
      if (!await compatible(await c.match(path),path)) throw new Error('Invalid offline resource: ' + path);
    }
  } catch (error) {
    // Drop this failed release only. The previous working shell remains active.
    await caches.delete(cache);
    throw error;
  }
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
    let c;
    try {
      c = await caches.open(cache);
      const cached = await c.match(path);
      if (valid(cached,path)) return cached;
    } catch { /* Storage restrictions should not block online use. */ }
    // Repair an evicted entry from its canonical path, never a URL containing
    // account recovery or billing parameters. Never persist arbitrary responses.
    const response = await fetch(fresh(path));
    if (c && await compatible(response,path)) {
      try { await c.put(path,response.clone()); } catch { /* Quota is optional online. */ }
    }
    return response;
  })());
});

self.addEventListener('message', e => {
  if (e.data === 'sortflow-shell-status' && e.ports[0]) e.ports[0].postMessage({canonicalNavigation:true,cache});
});
