const CACHE = 'tinyzoo-v2'

self.addEventListener('install', (event) => {
  event.waitUntil(self.skipWaiting())
})

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((key) => key !== CACHE).map((key) => caches.delete(key))))
      .then(() => self.clients.claim()),
  )
})

self.addEventListener('fetch', (event) => {
  const request = event.request
  if (request.method !== 'GET') return
  const url = new URL(request.url)
  if (url.origin !== self.location.origin) return

  // Files under /assets/ are content-hashed and never change. A page opened before a new deploy can still
  // ask for its old files, which the new deploy no longer has (404): serve the cached copy then.
  const hashed = url.pathname.startsWith('/assets/')
  event.respondWith(
    fetch(request)
      .then((response) => {
        if (response.ok && response.type === 'basic') {
          const copy = response.clone()
          void caches.open(CACHE).then((cache) => cache.put(request, copy))
          return response
        }
        if (hashed && response.status === 404) return caches.open(CACHE).then((cache) => cache.match(request).then((cached) => cached || response))
        return response
      })
      .catch(() => caches.open(CACHE).then((cache) => cache.match(request).then((cached) => cached || Promise.reject(new Error('offline'))))),
  )
})
