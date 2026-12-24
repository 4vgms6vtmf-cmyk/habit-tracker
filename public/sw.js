/* Minimal service worker: makes the app installable and keeps navigations
   network-first so a new deploy shows up immediately. */
self.addEventListener('install', () => self.skipWaiting())
self.addEventListener('activate', (event) => event.waitUntil(self.clients.claim()))
self.addEventListener('fetch', () => {
  /* no caching: let every request go straight to the network */
})
