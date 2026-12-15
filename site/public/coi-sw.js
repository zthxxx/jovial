// Adapted from zshireki@3edccd8 (MIT), https://github.com/zthxxx/zshireki/tree/3edccd8/site/src/runtime
// Injects Cross-Origin-Opener-Policy and Cross-Origin-Embedder-Policy on static hosts
// that cannot send custom response headers (e.g. GitHub Pages).
// Isolation unlocks SharedArrayBuffer so unkernel can boot 4-CPU SMP in a Web Worker.
// Only document navigations and dedicated worker scripts require these headers.

self.addEventListener('install', (event) => {
  if (event.addRoutes) {
    event.waitUntil(
      event
        .addRoutes(
          ['cors', 'no-cors'].map(requestMode => ({
            condition: { requestMode },
            source: 'network',
          })),
        )
        .catch(() => {}),
    )
  }
  self.skipWaiting()
})

self.addEventListener('activate', (event) => {
  event.waitUntil(self.clients.claim())
})

self.addEventListener('fetch', (event) => {
  const { mode, destination } = event.request
  if (mode !== 'navigate' && destination !== 'worker')
    return

  event.respondWith(
    fetch(event.request).then((response) => {
      if (response.status === 0 || !response.ok)
        return response
      const headers = new Headers(response.headers)
      headers.set('Cross-Origin-Opener-Policy', 'same-origin')
      headers.set('Cross-Origin-Embedder-Policy', 'require-corp')
      return new Response(response.body, {
        status: response.status,
        statusText: response.statusText,
        headers,
      })
    }),
  )
})
