// Cache only this app and its two shared dependencies.
const prefix = "WaterDiary-shell-";
const name = prefix + "1";
const urls = [
  "./",
  "./index.html",
  "./mark.svg",
  "./app.js",
  "./timeline.js",
  "../shared/css/ledger.css",
  "../shared/js/ledger.js",
].map((path) => new URL(path, self.location.href).href);
self.addEventListener("install", (e) =>
  e.waitUntil(caches.open(name).then((cache) => cache.addAll(urls))),
);
self.addEventListener("activate", (e) =>
  e.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((k) => k.startsWith(prefix) && k !== name)
            .map((k) => caches.delete(k)),
        ),
      )
      .then(() => self.clients.claim()),
  ),
);
self.addEventListener("fetch", (e) => {
  if (e.request.method === "GET" && urls.includes(e.request.url))
    e.respondWith(
      fetch(e.request).catch(() =>
        caches.open(name).then((cache) => cache.match(e.request)),
      ),
    );
});
