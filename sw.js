const CACHE = "rsl-v6";
const CORE = ["./", "./index.html", "./styles.css", "./data.js", "./wagner-data.js", "./online-config.js", "./online.js", "./app.js", "./manifest.webmanifest", "./assets/qrcode.min.js", "./assets/liga-logo.jpeg", "./assets/liga-plakat.jpeg", "./assets/rsl-180.png", "./assets/rsl-192.png", "./assets/rsl-512.png", "./assets/svarog.png", "./assets/gsk-rijeka.png", "./assets/protector.png", "./assets/sk-rijeka.png", "./assets/rjecina.png", "./docs/2. Wagner kup stari.xlsm"];

self.addEventListener("install", event => {
  event.waitUntil(caches.open(CACHE).then(cache => cache.addAll(CORE)).then(() => self.skipWaiting()));
});

self.addEventListener("activate", event => {
  event.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(key => key !== CACHE).map(key => caches.delete(key)))).then(() => self.clients.claim()));
});

self.addEventListener("fetch", event => {
  if (event.request.method !== "GET" || new URL(event.request.url).origin !== self.location.origin) return;
  event.respondWith(
    fetch(event.request).then(response => {
      const copy = response.clone();
      caches.open(CACHE).then(cache => cache.put(event.request, copy));
      return response;
    }).catch(() => caches.match(event.request).then(response => response || (event.request.mode === "navigate" ? caches.match("./index.html") : Response.error())))
  );
});
