const prefix='sf-shell-'+self.registration.scope+'-',cache=prefix+'4.0.2';
const assets=['./index.html','./portal.css','./boot.js','./session.js','./workspace.js','./cloud.js','./config.js','./manifest.webmanifest','./icon-192.png','./icon-512.png','./mountains.jpg'].map(p=>new URL(p,self.registration.scope).href);
self.addEventListener('install',e=>e.waitUntil(caches.open(cache).then(c=>c.addAll(assets.map(url=>new Request(url,{cache:'reload'}))))));
self.addEventListener('activate',e=>e.waitUntil((async()=>{for(const k of await caches.keys())if(k.startsWith(prefix)&&k!==cache)await caches.delete(k);await self.clients.claim()})()));
self.addEventListener('fetch',e=>{
 const r=e.request;if(r.method!=='GET'||r.headers.has('authorization'))return;
 const url=new URL(r.url);if(url.origin!==location.origin)return;
 const path=r.mode==='navigate'&&[self.registration.scope,assets[0]].includes(url.origin+url.pathname)?assets[0]:r.url;
 if(assets.includes(path))e.respondWith(caches.open(cache).then(async c=>await c.match(path)||fetch(r)))
});
