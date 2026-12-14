// Mon Menu Service Worker — offline shell + push notifications
const CACHE_NAME = 'monmenu-sw-v1'

self.addEventListener('install', () => self.skipWaiting())

self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys().then(keys =>
      Promise.all(keys.filter(k => k !== CACHE_NAME).map(k => caches.delete(k)))
    )
  )
  self.clients.claim()
})

// Network-first para navegação; sem cache agressivo para evitar dados stale
self.addEventListener('fetch', event => {
  if (event.request.mode === 'navigate') {
    event.respondWith(
      fetch(event.request).catch(() => caches.match('/') || Response.error())
    )
  }
})

// Push Notifications
self.addEventListener('push', event => {
  const data = event.data ? event.data.json() : {}
  event.waitUntil(
    self.registration.showNotification(data.title || 'Mon Menu', {
      body: data.body || 'Novo pedido no painel.',
      icon: '/api/icons/192',
      badge: '/api/icons/192',
      tag: data.tag || 'monmenu',
      data: { url: data.url || '/painel/pedidos' },
    })
  )
})

self.addEventListener('notificationclick', event => {
  event.notification.close()
  event.waitUntil(
    clients
      .matchAll({ type: 'window', includeUncontrolled: true })
      .then(clientList => {
        const targetUrl = event.notification.data?.url || '/painel/pedidos'
        for (const client of clientList) {
          if (client.url.includes(targetUrl) && 'focus' in client) return client.focus()
        }
        if (clients.openWindow) return clients.openWindow(targetUrl)
      })
  )
})
