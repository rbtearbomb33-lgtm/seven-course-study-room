const cachePrefix = 'seven-course-study-room-';
const revision = '14';
const cacheName = cachePrefix + revision;
const home = new URL('./', self.registration.scope);
const assets = new Set([
  'style.css?v=14',
  'bank.js?v=4',
  'app.js?v=14',
  'manifest.webmanifest?v=4',
  'icon-192.png?v=4',
  'icon-512.png?v=4'
].map(path => new URL(path, home).href));

self.addEventListener('install', event => {
  event.waitUntil(cacheApp());
});

async function cacheApp() {
  const requestOptions = { cache: 'reload', redirect: 'error' };
  const page = await fetch(home, requestOptions);
  const shellMarker = `name="study-room-shell" content="${revision}"`;
  if (!page.ok || !(await page.clone().text()).includes(shellMarker)) {
    throw new Error('The study room was unavailable for offline setup.');
  }

  const cache = await caches.open(cacheName);
  await cache.addAll([...assets].map(url => new Request(url, requestOptions)));
  await cache.put(home, page);
  await self.skipWaiting();
}

self.addEventListener('activate', event => {
  event.waitUntil(activateCache());
});

async function activateCache() {
  const names = await caches.keys();
  await Promise.all(names
    .filter(name => name.startsWith(cachePrefix) && name !== cacheName)
    .map(name => caches.delete(name)));
  await self.clients.claim();
}

self.addEventListener('fetch', event => {
  const { request } = event;
  if (request.method !== 'GET') return;

  const url = new URL(request.url);
  if (url.origin !== home.origin) return;
  if (request.mode === 'navigate' &&
      (url.pathname === home.pathname || url.pathname === home.pathname + 'index.html')) {
    event.respondWith(navigate(request));
  } else if (assets.has(url.href)) {
    event.respondWith(readAsset(request));
  }
});

async function navigate(request) {
  try {
    return await fetch(request);
  } catch (error) {
    const page = await caches.match(home, { cacheName });
    if (page) return page;
    throw error;
  }
}

async function readAsset(request) {
  return (await caches.match(request, { cacheName })) || fetch(request);
}
