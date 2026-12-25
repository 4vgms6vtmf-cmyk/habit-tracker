/* Minimal service worker: it makes the app installable and does nothing else.
   It caches no files and never takes over or reloads a page that is already
   open — a new version simply applies the next time the app is opened, which
   is what keeps a long session from reloading under the user. */
self.addEventListener('fetch', () => {
  /* no caching: every request goes straight to the network */
})
