// CI: node scripts/build.mjs && node scripts/smoke.mjs (Node 20+).
// Read the actual deployment directory. No browser, network or credentials needed.
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync, readdirSync } from 'node:fs';
import { Script } from 'node:vm';
import { extname } from 'node:path';

const dist = new URL('../dist/', import.meta.url);
const files = readdirSync(dist);
const read = file => readFileSync(new URL(file, dist), 'utf8');
const html = read('index.html');
const match = (text, pattern) => {
  const found = text.match(pattern);
  assert(found?.[1], 'Missing ' + pattern);
  return found[1];
};
const meta = key => match(html, new RegExp('<meta (?:name|property)="' + key + '" content="([^"]+)"'));
const site = match(html, /<link rel="canonical" href="([^"]+)"/);
assert.match(site, /^https:\/\/[^?#]+\/$/);
const url = path => new URL(path, site).href;

function checkPNG(file, width, height) {
  const bytes = readFileSync(new URL(file, dist));
  assert.equal(bytes.subarray(0, 8).toString('hex'), '89504e470d0a1a0a', file);
  assert.equal(bytes.readUInt32BE(16), width, file + ' width');
  assert.equal(bytes.readUInt32BE(20), height, file + ' height');
}

const schema = JSON.parse(match(html, /<script type="application\/ld\+json">([\s\S]+?)<\/script>/));
assert.equal(schema['@type'], 'WebApplication');
assert.equal(schema.name, 'SortFlow');
assert.equal(schema.url, site);
assert.equal(meta('og:url'), site);
assert.equal(meta('robots'), 'index,follow');
assert.equal(meta('description'), schema.description);
assert.equal(meta('og:title'), match(html, /<title>([^<]+)<\/title>/));
for (const image of [schema.image, meta('og:image'), meta('twitter:image')]) {
  assert.equal(image, url('social-preview.png'));
}
checkPNG('social-preview.png', Number(meta('og:image:width')), Number(meta('og:image:height')));
assert.equal(match(read('robots.txt'), /^Sitemap: (\S+)/m), url('sitemap.xml'));
assert.doesNotMatch(read('robots.txt'), /^Disallow:\s*\/$/mi);
assert.equal(match(read('sitemap.xml'), /<loc>([^<]+)<\/loc>/), site);
const google = files.find(file => /^google[a-f0-9]+\.html$/.test(file));
assert(google, 'Missing Google verification file');
assert.equal(read(google).trim(), 'google-site-verification: ' + google);
console.log('PASS canonical URL, structured data, social image, sitemap and verification file');

const headers = read('_headers');
assert.match(headers, /^\/\*\s*$/m);
const policy = match(headers, /Content-Security-Policy: (.+)/);
const directives = new Map(policy.split(';').map(part => {
  const [name, ...values] = part.trim().split(/\s+/);
  return [name, values];
}));
for (const name of ['frame-ancestors', 'base-uri', 'object-src']) {
  assert.deepEqual(directives.get(name), ["'none'"], name);
}
for (const name of ['default-src', 'worker-src', 'manifest-src']) {
  assert.deepEqual(directives.get(name), ["'self'"], name);
}
const supabase = match(read('config.js'), /"url":\s*"(https:\/\/[^"]+)"/);
assert(directives.get('connect-src')?.includes(new URL(supabase).origin), 'CSP blocks the cloud backend');
const scripts = ["'self'"];
for (const filename of files.filter(f => f.endsWith('.html'))) {
  for (const [, attrs, body] of read(filename).matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi)) {
    if (attrs.includes('application/ld+json')) continue;
    if (/\bsrc=/.test(attrs)) {
      const src = match(attrs, /src="([^"]+)"/);
      assert(url(src).startsWith(site) && files.includes(url(src).slice(site.length)), 'Missing script ' + src);
    } else {
      new Script(body, {filename});
      scripts.push("'sha256-" + createHash('sha256').update(body.replace(/\r\n?/g, '\n')).digest('base64') + "'");
    }
  }
}
assert.deepEqual(new Set(directives.get('script-src')), new Set(scripts), 'CSP must match executable inline scripts');
for (const filename of files.filter(f => f.endsWith('.js'))) new Script(read(filename), {filename});
console.log('PASS JavaScript syntax, CSP script hashes and cloud connection policy');

const manifest = JSON.parse(read('manifest.webmanifest'));
assert.equal(manifest.name, 'SortFlow');
assert.equal(manifest.display, 'standalone');
assert.equal(meta('theme-color'), manifest.theme_color);
for (const key of ['scope', 'id', 'start_url']) assert.equal(url(manifest[key]), site, key);
for (const size of [192, 512]) {
  const icon = manifest.icons.find(i => i.sizes === size + 'x' + size);
  assert.equal(icon?.type, 'image/png');
  assert.equal(url(icon.src), url('icon-' + size + '.png'));
  checkPNG('icon-' + size + '.png', size, size);
}
assert.match(html, /<link rel="manifest" href="\.\/manifest\.webmanifest"/);
assert.match(read('boot.js'), /serviceWorker\.register\(['"]\.\/sw\.js['"]/);

// Execute the shipped worker with in-memory browser APIs. Check actual install
// requests, including lazy-loaded scripts, rather than parsing its source list.
const listeners = {};
const cache = new Map();
const types = {'.js':'text/javascript', '.css':'text/css', '.png':'image/png', '.jpg':'image/jpeg',
  '.html':'text/html', '.webmanifest':'application/manifest+json'};
const store = {
  async addAll(requests) {
    for (const request of requests) {
      assert.equal(request.redirect, 'error');
      const path = request.url;
      assert(path.startsWith(site), 'External asset in offline cache');
      assert.notEqual(path, url('index.html'), 'Use the canonical directory to avoid WebKit redirects');
      const file = path === site ? 'index.html' : path.slice(site.length);
      assert(files.includes(file), 'Missing offline asset ' + file);
      cache.set(path, new Response(readFileSync(new URL(file, dist)), {headers:{'Content-Type':types[extname(file)]}}));
    }
  },
  async match(path) { return cache.get(path); }
};
const self = {registration:{scope:site}, addEventListener(name, fn) { listeners[name] = fn; }, async skipWaiting() {}};
new Script(read('sw.js'), {filename:'sw.js'}).runInNewContext({
  self, URL, Request, caches:{async open() { return store; }, async delete() { cache.clear(); }}
});
let install;
listeners.install({waitUntil(promise) { install = promise; }});
await install;
for (const file of files.filter(f => /\.(js|css|webmanifest)$/.test(f) && f !== 'sw.js')) {
  assert(cache.has(url(file)), file + ' missing from offline shell');
}
for (const icon of manifest.icons) assert(cache.has(url(icon.src)), icon.src);
assert(cache.has(site), 'Offline homepage missing');
function intercept(path, options = {}) {
  let response;
  listeners.fetch({request:{method:'GET', mode:'navigate', headers:new Headers(), url:url(path), ...options},
    respondWith(result) { response = result; }});
  return response;
}
assert.equal(await (await intercept('?billing=sandbox')).text(), html);
for (const path of ['recover.html', 'index.html', google, 'https://example.invalid/']) {
  assert.equal(intercept(path), undefined, 'Worker must bypass ' + path);
}
assert.equal(intercept('./', {headers:new Headers({authorization:'Bearer fixture'})}), undefined);
assert.equal(intercept('./', {method:'POST'}), undefined);
console.log('PASS manifest, icon sizes, ' + cache.size + ' offline assets, navigation and private request bypass');

const originalAdd = store.addAll.bind(store);
store.addAll = async requests => {
  await originalAdd(requests);
  cache.set(url('session.js'), new Response('/* previous policy */',{headers:{'Content-Type':'text/javascript'}}));
};
listeners.install({waitUntil(promise){install=promise;}});
await assert.rejects(install,/Invalid offline resource/);
assert.equal(cache.size,0);
console.log('PASS mixed policy versions rejected during offline install');
