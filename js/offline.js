// Videos para ver sin internet (v1.139). Viven en el caché "ima-media" del celular, aparte del de la app:
// sw.js NO lo borra al publicar una versión nueva.
//  - Ejecución (videos/): se guardan solos los de los ejercicios de SUS rutinas (70–500 KB cada uno); sw.js los entrega desde ahí.
//  - Retro semanal: pesa mucho (≈22 MB por minuto), así que la guarda el cliente con un botón. Se conservan las 2 últimas.
import { CONFIG } from "./config.js";
import { exVideoUrl, EX_VIDEOS } from "./exvideos.js";
import { LS } from "./util.js";

const MEDIA = "ima-media", KEEP = 2;
const has = () => "caches" in window;
const abs = (u) => new URL(u, document.baseURI).href;

// ---------- Videos de ejecución
const tried = new Set();
export async function saveExVideos(routines) {
  if (!has() || !navigator.onLine || navigator.connection?.saveData) return; // con "ahorro de datos" no se baja nada solo
  const files = [];
  for (const r of routines) for (const e of r.exercises || []) {
    const v = EX_VIDEOS.find((x) => x.file === exVideoUrl(e.name, e.video));
    if (v) files.push(v.file, v.poster);
  }
  const todo = [...new Set(files)].filter((f) => f && !tried.has(f)); if (!todo.length) return;
  todo.forEach((f) => tried.add(f));
  const c = await caches.open(MEDIA);
  for (const f of todo) { // de a uno, para no estorbar al resto de la app
    try {
      if (await c.match(abs(f))) continue;
      const r = await fetch(abs(f)); if (r.status === 200) await c.put(abs(f), r);
    } catch { tried.delete(f); } // sin señal: se intenta de nuevo más tarde
  }
}

// ---------- Retro semanal
const driveId = (src) => (String(src).match(/googleapis\.com\/drive\/v3\/files\/([\w-]+)/) || [])[1];
const idOf = (src) => driveId(src) || encodeURIComponent(src);
const keyOf = (id) => abs("offline/retro/" + id);
const list = () => { try { return JSON.parse(LS.get("offRetros")) || []; } catch { return []; } };
const busy = new Map(); // id -> { pct, p }

export async function savedRetro(src) { // URL local del video guardado, o null
  if (!has()) return null;
  try { const r = await (await caches.open(MEDIA)).match(keyOf(idOf(src))); return r ? URL.createObjectURL(await r.blob()) : null; } catch { return null; }
}
export async function removeRetro(src) {
  const id = idOf(src); LS.set("offRetros", JSON.stringify(list().filter((x) => x !== id)));
  await (await caches.open(MEDIA)).delete(keyOf(id));
}
export async function retroSize(src) { // MB, o 0 si no se sabe
  const id = driveId(src); if (!id) return 0;
  try { const r = await fetch(`https://www.googleapis.com/drive/v3/files/${id}?fields=size&key=${CONFIG.driveKey}`); return r.ok ? Math.ceil((+(await r.json()).size || 0) / 1048576) : 0; } catch { return 0; }
}
export const retroProgress = (src) => busy.get(idOf(src)); // descarga en curso (sigue aunque cierre la ventana)
export function downloadRetro(src, onPct = () => {}) {
  const id = idOf(src);
  let job = busy.get(id);
  if (job) { job.on = onPct; return job.p; }
  job = { pct: 0, on: onPct }; busy.set(id, job);
  job.p = (async () => {
    const c = await caches.open(MEDIA), r = await fetch(src);
    if (r.status !== 200 || !r.body) throw new Error("descarga " + r.status);
    const total = +r.headers.get("content-length") || 0; let got = 0;
    const count = new TransformStream({ transform(chunk, ctl) { got += chunk.byteLength; const p = total ? Math.floor((got / total) * 100) : 0; if (p !== job.pct) { job.pct = p; job.on(p); } ctl.enqueue(chunk); } });
    await c.put(keyOf(id), new Response(r.body.pipeThrough(count), { headers: { "content-type": r.headers.get("content-type") || "video/webm" } }));
    if (total && got < total) { await c.delete(keyOf(id)); throw new Error("incompleto"); }
    const L = [id, ...list().filter((x) => x !== id)];
    for (const old of L.slice(KEEP)) await c.delete(keyOf(old));
    LS.set("offRetros", JSON.stringify(L.slice(0, KEEP)));
  })().finally(() => busy.delete(id));
  return job.p;
}
