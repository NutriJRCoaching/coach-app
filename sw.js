// Service worker: guarda la app en el celular para que abra sin conexión.
// Cada vez que publiques cambios, sube el número de versión.
const VERSION = "v14410";
const MEDIA = "ima-media"; // videos guardados en el celular (js/offline.js): no se borra al actualizar la app
const SHELL = ["./", "index.html", "manifest.webmanifest", "css/app.css", "icons/icon-192.png?v=ima2", "icons/icon-512.png?v=ima2", "icons/logo.png?v=ima2", "icons/badge-96.png?v=ima2", "js/seed-jr.js", "js/seed-plan.js",
  "js/app.js", "js/config.js", "js/db.js", "js/util.js", "js/ui.js", "js/state.js", "js/data.js", "js/foods.js", "js/realfoods.js", "js/icons.js", "js/duo.js",
  "js/client.js", "js/label-ai.js", "js/train.js", "js/coach.js", "js/board.js", "js/blockreport.js", "js/demo.js", "js/voice.js", "js/push.js", "js/offchile.js", "js/offporc.js", "js/menus.js", "js/alerts.js", "js/features.js", "js/onboarding.js", "js/intercambio.js", "js/recorder.js", "js/goalcheck.js", "js/player.js", "js/audiostore.js", "js/undo.js", "js/vendor/morphdom.js", "js/vendor/fix-webm-duration.js", "js/vendor/lame.min.js", "js/mp3.js", "js/backup.js", "js/transcribe.js", "js/templates.js", "js/silhouettes.js", "js/sil-paths.js", "js/ownroutine.js", "js/sessinfo.js", "js/label-ocr.js", "js/exnames.js", "js/manual.js", "js/micros.js", "js/exvideos.js", "js/fatloss.js", "js/journal.js", "js/offline.js"];

// cache: "reload" = baja cada archivo del servidor (no del caché del navegador, que GitHub guarda hasta 10 min)
self.addEventListener("install", (e) => { e.waitUntil(caches.open(VERSION).then((c) => c.addAll(SHELL.map((u) => new Request(u, { cache: "reload" }))))); });
// La versión nueva espera hasta que el usuario toque "Actualizar"
self.addEventListener("message", (e) => { if (e.data === "skip") self.skipWaiting(); });
self.addEventListener("activate", (e) => {
  e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== VERSION && k !== MEDIA).map((k) => caches.delete(k)))));
  self.clients.claim();
});
self.addEventListener("fetch", (e) => {
  const u = new URL(e.request.url);
  if (e.request.method !== "GET") return;
  const own = u.origin === location.origin, sdk = ["www.gstatic.com", "fonts.googleapis.com", "fonts.gstatic.com"].includes(u.hostname);
  if (!own && !sdk) return; // Firestore, Open Food Facts, etc. van directo a la red
  // v1.99.4: la app abre desde lo GUARDADO en el celular (caché primero). Antes pedía sus ~45 archivos a internet en cada apertura
  // y con señal mala se quedaba cargando ("se pone lento", "no carga"). No se pierden actualizaciones: el navegador
  // revisa sw.js aparte; si cambió, la versión nueva baja TODO de nuevo al instalarse y aparece "Nueva versión disponible".
  // Lo que no está en SHELL (o si algo faltara en el caché): red con plazo de 4 s y, si no responde, lo guardado.
  // Videos de ejecución (videos/): si js/offline.js ya lo guardó completo, sale del celular; si no, de internet (aquí no se guarda
  // nada: el navegador los pide por partes (Range → 206) y guardar respuestas parciales falla).
  if (own && u.pathname.includes("/videos/")) { e.respondWith(media(e.request)); return; }
  if (own) {
    const isShell = SHELL.some((f) => new URL(f, self.registration.scope).pathname === u.pathname) || e.request.mode === "navigate";
    const net = () => fetch(new Request(e.request, { cache: "no-cache" })).then((r) => { if (r.ok) { const copy = r.clone(); caches.open(VERSION).then((c) => c.put(e.request, copy)); } return r; });
    const saved = () => caches.match(e.request, { ignoreSearch: true }).then((r) => r || (e.request.mode === "navigate" ? caches.match("index.html") : null));
    if (isShell) { e.respondWith(saved().then((r) => r || net())); return; }
    e.respondWith(new Promise((res, rej) => {
      let done = false; const t = setTimeout(() => saved().then((r) => { if (r && !done) { done = true; res(r); } }), 4000);
      net().then((r) => { clearTimeout(t); if (!done) { done = true; res(r); } }).catch(() => saved().then((r) => { if (done) return; done = true; r ? res(r) : rej(new Error("sin conexión")); }));
    }));
    return;
  }
  // Firebase (versión fija 10.12.2 en gstatic) y fuentes: no cambian, así que también salen de lo guardado; la primera vez, de internet
  e.respondWith(caches.match(e.request).then((r) => r || fetch(e.request).then((n) => { if (n.ok || n.type === "opaque") { const copy = n.clone(); caches.open(VERSION).then((c) => c.put(e.request, copy)); } return n; })));
});
// Entrega un video guardado, también "por partes" (sin eso el reproductor del iPhone no lo abre)
async function media(req) {
  const hit = await caches.open(MEDIA).then((c) => c.match(req.url)).catch(() => null);
  if (!hit) return fetch(req);
  const m = /bytes=(\d*)-(\d*)/.exec(req.headers.get("range") || "");
  if (!m || (!m[1] && !m[2])) return hit;
  const b = await hit.blob(), start = m[1] ? +m[1] : Math.max(0, b.size - +m[2]), end = m[1] && m[2] ? Math.min(+m[2], b.size - 1) : b.size - 1;
  if (start > end) return new Response(null, { status: 416, headers: { "content-range": `bytes */${b.size}` } });
  return new Response(b.slice(start, end + 1), { status: 206, headers: { "content-type": hit.headers.get("content-type") || "video/mp4", "content-range": `bytes ${start}-${end}/${b.size}`, "content-length": String(end - start + 1), "accept-ranges": "bytes" } });
}
// Avisos que llegan con la app cerrada (Firebase Cloud Messaging)
self.addEventListener("push", (e) => {
  let d = {}; try { d = e.data.json(); } catch {}
  const x = d.data || d.notification || d;
  e.waitUntil(self.registration.showNotification(x.title || "IMA", { body: x.body || "", icon: "icons/icon-192.png?v=ima2", badge: "icons/badge-96.png?v=ima2", tag: x.tag || undefined, data: { url: x.url || "./" }, vibrate: [200, 100, 200] }));
});
self.addEventListener("notificationclick", (e) => {
  e.notification.close();
  const url = new URL(e.notification.data?.url || "./", self.registration.scope).href;
  e.waitUntil(self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((cs) => {
    const c = cs[0]; if (c) { c.focus(); return c.navigate ? c.navigate(url) : null; } return self.clients.openWindow(url);
  }));
});
