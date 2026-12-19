// Retire the old development worker when an existing browser checks for updates.
const legacyCaches = ["vesthub-cache-v1", "vesthub-cache-v2"];

self.addEventListener("install", (event) => {
   event.waitUntil(self.skipWaiting());
});

self.addEventListener("activate", (event) => {
   event.waitUntil(
      Promise.all(legacyCaches.map((name) => caches.delete(name))).then(() =>
         self.registration.unregister(),
      ),
   );
});
