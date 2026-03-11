const CACHE_NAME = 'opencode-starfield-v1'
const urlsToCache: string[] = [
  '/',
  '/index.html',
  '/manifest.json'
]

self.addEventListener('install', ((event: unknown) => {
  ;(event as InstallEvent).waitUntil(
    caches.open(CACHE_NAME).then((cache) => {
      return cache.addAll(urlsToCache)
    })
  )
}) as EventListener)

self.addEventListener('fetch', ((event: unknown) => {
  const fetchEvent = event as FetchEvent
  fetchEvent.respondWith(
    caches.match(fetchEvent.request).then((response) => {
      if (response) {
        return response
      }
      return fetch(fetchEvent.request)
    })
  )
}) as EventListener)

self.addEventListener('activate', ((event: unknown) => {
  const extendableEvent = event as ExtendableEvent
  const cacheWhitelist: string[] = [CACHE_NAME]
  extendableEvent.waitUntil(
    caches.keys().then((cacheNames) => {
      return Promise.all(
        cacheNames.map((cacheName) => {
          if (!cacheWhitelist.includes(cacheName)) {
            return caches.delete(cacheName)
          }
          return null
        })
      )
    })
  )
}) as EventListener)

export {}
