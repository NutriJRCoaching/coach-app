// v1.135.1 (Joaquín: "registro mi sueño y mi agua y se borran"): copia en este celular de lo que se anota en el día. Si al volver a la app
// el servidor no tiene algo que sí se anotó aquí, se repone. Además avisa cuando lo anotado no se está subiendo.
import { db } from "./db.js";
import { LS, ymd, addDays } from "./util.js";

const toast = (msg) => { try { window.dispatchEvent(new CustomEvent("ima-toast", { detail: msg })); } catch {} }; // sin ui.js: data.js también lo usa el envío de avisos
const KEY = "dayJournal", KEYS = ["water", "cardio", "sleep", "cafPM", "weight", "weightFast", "weightBath", "weightT", "weightTm", "steps"];
const read = () => { try { return JSON.parse(LS.get(KEY) || "{}"); } catch { return {}; } };
let waiting = false;
export function journal(path, data) {
  const ks = KEYS.filter((k) => data[k] !== undefined); if (!ks.length) return;
  const J = read(), min = addDays(ymd(), -3);
  for (const p of Object.keys(J)) if (p.split("/").pop() < min) delete J[p];
  J[path] = J[path] || {}; for (const k of ks) J[path][k] = data[k];
  LS.set(KEY, JSON.stringify(J));
}
// Si en 20 s el servidor no confirma y hay internet, se le dice (antes quedaba solo en el celular sin ningún aviso)
export function watchSync() {
  if (waiting || !db.whenSynced) return; waiting = true;
  const t = setTimeout(() => { if (navigator.onLine) toast("⚠ Lo que anotaste todavía no se sube. Deja la app abierta un momento y avísale a tu coach si se repite"); }, 20000);
  db.whenSynced().catch(() => {}).finally(() => { clearTimeout(t); waiting = false; });
}
const id = (x) => JSON.stringify([x.t, x.ml, x.type, x.min]);
let busy = false, last = 0;
export async function recoverDays(cid) {
  if (busy || !cid || !navigator.onLine || Date.now() - last < 60000) return 0;
  busy = true; let n = 0;
  try {
    const min = addDays(ymd(), -3);
    for (const [path, saved] of Object.entries(read())) {
      if (!path.startsWith(`clients/${cid}/days/`) || path.split("/").pop() < min) continue;
      const srv = (await (db.getServer ? db.getServer(path) : db.get(path))) || {}, fix = {};
      for (const [k, v] of Object.entries(saved)) {
        if (Array.isArray(v)) { const have = new Set((srv[k] || []).map(id)), miss = v.filter((x) => !have.has(id(x))); if (miss.length) fix[k] = [...(srv[k] || []), ...miss]; }
        else if (v != null && srv[k] == null) fix[k] = v;
      }
      if (Object.keys(fix).length) { db.forget?.(path); await db.set(path, fix); n++; }
    }
    last = Date.now();
  } catch (e) { console.warn("recoverDays", e); }
  busy = false;
  if (n) toast("Repuse datos que no se habían guardado ✓ Revísalos");
  return n;
}
