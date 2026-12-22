// Cache only this app and its local dependencies.
const prefix = "WaterDiary-shell-";
const name = prefix + "3";
const urls = [
  "./",
  "./index.html",
  "./mark.svg",
  "./app.js",
  "./timeline.js",
  "./water.css",
  "../assets/fonts/plus-jakarta-sans.woff2",
  "../assets/fonts/instrument.woff2",
  "../shared/js/ledger.js",
].map((path) => new URL(path, self.location.href).href);
self.addEventListener("install", (e) =>
  e.waitUntil(
    caches
      .open(name)
      .then((cache) => cache.addAll(urls))
      .then(() => self.skipWaiting()),
  ),
);
self.addEventListener("activate", (e) =>
  e.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys.filter((k) => k.startsWith(prefix) && k !== name).map((k) => caches.delete(k)),
        ),
      )
      .then(() => self.clients.claim()),
  ),
);
self.addEventListener("fetch", (e) => {
  if (e.request.method === "GET" && urls.includes(e.request.url))
    e.respondWith(
      fetch(e.request).catch(() => caches.open(name).then((cache) => cache.match(e.request))),
    );
});
