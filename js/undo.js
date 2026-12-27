// Panel del coach: guardado automático + Deshacer / Rehacer (como Ctrl+Z en Excel).
// Cada editor (plan de alimentación, rutina) se registra como "fuente" con:
//   ctx()        → el objeto en edición (MW, RE) o null si no hay nada abierto
//   key(ctx)     → qué se está editando (cliente + etapa / rutina)
//   snap(ctx)    → los datos que importan (sin estado de pantalla)
//   apply(ctx,s) → vuelve a poner esos datos (deshacer)
//   save(ctx)    → guarda en Firestore sin re-dibujar la pantalla
// Después de cada acción del panel se compara con la foto anterior: si cambió, se apila para deshacer y se guarda solo
// a los 1,2 s. Si se cambia de rutina/etapa/cliente o se cierra la pestaña antes, se guarda en ese momento.
import { toast, beforeActs, afterActs } from "./ui.js";
import { db } from "./db.js";
import { S, refresh } from "./state.js";
const SRC = {}, BASE = {}, UNDO = [], REDO = [], PEND = new Map();
let timer = null, saving = 0, lastErr = false;
// Foto comparable: claves ordenadas (Firestore devuelve los mapas en otro orden) y sin la marca interna "changed" que pone el guardado
const canon = (v) => Array.isArray(v) ? v.map(canon) : v && typeof v === "object" ? Object.fromEntries(Object.keys(v).sort().filter((k) => k !== "changed" && v[k] !== undefined).map((k) => [k, canon(v[k])])) : v;
const J = (x) => JSON.stringify(canon(x));

export function undoSource(name, def) { SRC[name] = def; }
// Olvidar lo pendiente de una fuente (ej. se eliminó la rutina: que no se vuelva a crear al guardar)
export function forget(name) { PEND.delete(name); BASE[name] = null; for (const L of [UNDO, REDO]) for (let i = L.length - 1; i >= 0; i--) if (L[i].name === name) L.splice(i, 1); bar(); }

function current(name) {
  const s = SRC[name], ctx = location.hash.startsWith("#coach") ? s.ctx() : null;
  return ctx ? { ctx, key: s.key(ctx), json: J(s.snap(ctx)) } : null;
}
export function track() {
  for (const name of Object.keys(SRC)) {
    const b = BASE[name], c = current(name);
    // Se fue de esa rutina/etapa/cliente (o se recargó desde el servidor): guardar ya lo pendiente
    if (b && PEND.has(name) && (!c || c.key !== b.key || c.ctx !== b.ctx)) doSave(name, PEND.get(name));
    // Solo cuenta como cambio si es el MISMO objeto en edición (una recarga desde el servidor no es un cambio tuyo)
    if (b && c && c.key === b.key && c.ctx === b.ctx && c.json !== b.json) { UNDO.push({ name, key: b.key, json: b.json, at: Date.now() }); REDO.length = 0; if (UNDO.length > 80) UNDO.shift(); PEND.set(name, c.ctx); schedule(); }
    BASE[name] = c;
  }
  bar();
}
// Después de guardar, lo guardado es la nueva foto (el guardado puede agregar datos, ej. el peso de las metas)
export function rebase(name) { const c = current(name); if (c && BASE[name]?.key === c.key) BASE[name] = c; }
function schedule() { clearTimeout(timer); timer = setTimeout(flush, 1200); bar(); }
export function flush() { clearTimeout(timer); for (const [name, ctx] of PEND) doSave(name, ctx); }
async function doSave(name, ctx) {
  PEND.delete(name); saving++; bar();
  try { await SRC[name].save(ctx); lastErr = false; rebase(name); }
  // v1.127.0: si falla, vuelve a la fila y se reintenta solo (antes quedaba "Sin guardar" y se perdía al salir de la pantalla)
  catch (e) { lastErr = true; console.error(e); if (!PEND.has(name)) PEND.set(name, ctx); clearTimeout(timer); timer = setTimeout(flush, 8000); toast("No se pudo guardar: lo reintento en unos segundos", 4000); }
  finally { saving--; bar(); }
}
// Deshacer / rehacer solo lo que está abierto en pantalla
function step(from, to) {
  for (let i = from.length - 1; i >= 0; i--) {
    const e = from[i], c = current(e.name); if (!c || c.key !== e.key) continue;
    from.splice(i, 1); to.push({ name: e.name, key: e.key, json: c.json, at: e.at });
    SRC[e.name].apply(c.ctx, JSON.parse(e.json));
    BASE[e.name] = { ...c, json: e.json }; PEND.set(e.name, c.ctx); schedule(); return true;
  }
  return false;
}
// ---------- v1.92.0: historial general del panel (Joaquín: "un botón de reversa a cualquier acción que haga")
// Cada acción del panel (botones, cambios de campos, eliminar…) guarda cómo estaban los documentos que tocó, ANTES de
// cambiarlos. Deshacer los deja exactamente como estaban (o los vuelve a crear si se borraron); Rehacer vuelve a aplicar.
// Se graban solo las escrituras hechas durante una acción en #coach (no el guardado automático de los editores, que ya
// tiene su propio Deshacer arriba, ni lo que escribe la app del cliente).
const HIST = [], HREDO = [];
let grp = null, depth = 0, raw = null;
const LBL = { libExDel: "eliminar ejercicio", libExAdd: "agregar ejercicio", libEx: "cambio en la biblioteca", stAdd: "agregar etapa", stDate: "cambio de fechas de etapa", stDel: "quitar etapa", rDel: "eliminar rutina", rDup: "duplicar rutina", renBack: "volver al nombre anterior" };
const onCoach = () => location.hash.startsWith("#coach") && S.role === "coach";
const PW = new Map(); // escrituras esperando su "foto": las lecturas de ese documento (o su colección) esperan a que quede escrito
const par = (p) => p.split("/").slice(0, -1).join("/");
function hook() {
  if (raw) return; raw = { set: db.set.bind(db), del: db.del.bind(db), get: db.get.bind(db), list: db.list.bind(db) };
  // v1.118.0: se anota QUÉ campos tocó cada acción (o si reemplazó/borró el documento entero). Deshacer devuelve solo esos campos,
  // así no borra lo que el cliente u otra acción hayan cambiado en otras partes del mismo documento entretanto.
  const touch = (path, data, merge, del) => { const g = grp; if (!g) return; g.keys ||= new Map(); const k = g.keys.get(path) || new Set();
    if (del || merge === false) k.add("*"); else Object.keys(data || {}).forEach((x) => k.add(x)); g.keys.set(path, k); };
  const keep = (path, write) => {
    const g = grp; g.docs.set(path, null);
    const p = raw.get(path).catch(() => null).then((v) => { g.docs.set(path, v ? JSON.parse(JSON.stringify(v)) : null); return write(); }).finally(() => { if (PW.get(path) === p) PW.delete(path); });
    PW.set(path, p); return p;
  };
  const wait = (path) => PW.has(path) ? PW.get(path).catch(() => {}) : null;
  db.set = (path, data, merge = true) => { touch(path, data, merge); const w = wait(path); if (grp && !grp.docs.has(path)) return keep(path, () => raw.set(path, data, merge)); return w ? w.then(() => raw.set(path, data, merge)) : raw.set(path, data, merge); };
  db.del = (path) => { touch(path, null, false, true); const w = wait(path); if (grp && !grp.docs.has(path)) return keep(path, () => raw.del(path)); return w ? w.then(() => raw.del(path)) : raw.del(path); };
  db.get = (path) => { const w = wait(path); return w ? w.then(() => raw.get(path)) : raw.get(path); };
  db.list = (col) => { const ws = [...PW.keys()].filter((k) => par(k) === col).map(wait); return ws.length ? Promise.all(ws).then(() => raw.list(col)) : raw.list(col); };
}
beforeActs.push((name) => { if (!onCoach()) return; hook(); if (!depth++ || !grp) grp = { name, at: Date.now(), docs: new Map() }; });
afterActs.unshift(() => {
  if (!grp || depth <= 0) return; if (--depth) return;
  const g = grp; grp = null; if (!g.docs.size) return;
  HIST.push(g); if (HIST.length > 60) HIST.shift(); HREDO.length = 0; bar();
});
async function swap(from, to, verb) {
  const g = from.pop(); if (!g) return false;
  const back = { name: g.name, at: g.at, docs: new Map(), keys: g.keys };
  for (const path of g.docs.keys()) { let v = null; try { v = await db.get(path); } catch {} back.docs.set(path, v ? JSON.parse(JSON.stringify(v)) : null); }
  for (const [path, v] of g.docs) {
    const K = g.keys?.get(path), now = back.docs.get(path);
    if (v == null) await raw.del(path); // no existía antes de la acción
    else if (!K || K.has("*") || now == null) await raw.set(path, v, false); // se reemplazó o borró entero
    else await raw.set(path, Object.fromEntries([...K].map((k) => [k, v[k] === undefined ? null : v[k]])), true); // solo lo que tocó
  }
  to.push(back); toast(`${verb}: ${LBL[g.name] || "último cambio"}`); refresh(); bar(); return true;
}
// El botón deshace lo más reciente: el cambio del editor abierto (rutina / plan) o la última acción del panel
const lastEd = (list) => { for (let i = list.length - 1; i >= 0; i--) if (current(list[i].name)?.key === list[i].key) return list[i]; return null; };
export async function undo() {
  const e = lastEd(UNDO), h = HIST[HIST.length - 1];
  if (e && (!h || (e.at || 0) >= h.at)) { step(UNDO, REDO); return; }
  if (!(await swap(HIST, HREDO, "Deshecho"))) toast("No hay nada que deshacer");
}
export async function redo() {
  const e = lastEd(REDO), h = HREDO[HREDO.length - 1];
  if (e && (!h || (e.at || 0) >= h.at)) { step(REDO, UNDO); return; }
  if (!(await swap(HREDO, HIST, "Rehecho"))) toast("No hay nada que rehacer");
}
const canStep = (list) => list.some((e) => current(e.name)?.key === e.key);

// Barra flotante: Deshacer · Rehacer · estado del guardado
function bar() {
  let el = document.getElementById("undobar");
  const active = Object.keys(SRC).some((n) => current(n)) || (onCoach() && (HIST.length || HREDO.length));
  if (!active) { if (el) el.hidden = true; return; }
  if (!el) {
    el = document.createElement("div"); el.id = "undobar";
    el.innerHTML = `<button type="button" data-u="undo" title="Deshacer (Ctrl+Z)">↶ Deshacer</button><button type="button" data-u="redo" title="Rehacer (Ctrl+Y)">↷</button><span class="ust"></span>`;
    el.addEventListener("click", (e) => { const b = e.target.closest("[data-u]"); if (b) b.dataset.u === "undo" ? undo() : redo(); });
    document.body.appendChild(el);
  }
  el.hidden = false;
  el.querySelector('[data-u="undo"]').disabled = !canStep(UNDO) && !HIST.length;
  el.querySelector('[data-u="redo"]').disabled = !canStep(REDO) && !HREDO.length;
  el.querySelector(".ust").textContent = saving || PEND.size ? "Guardando…" : lastErr ? "⚠ Sin guardar" : "Guardado ✓";
  el.querySelector(".ust").className = "ust " + (saving || PEND.size ? "busy" : lastErr ? "err" : "ok");
}

// Ctrl+Z / Ctrl+Y (Cmd en Mac). Dentro de un campo de texto, Ctrl+Z sigue siendo el deshacer normal del campo.
document.addEventListener("keydown", (e) => {
  if (!(e.ctrlKey || e.metaKey) || !location.hash.startsWith("#coach")) return;
  const t = e.target, typing = t?.matches?.("input:not([type=checkbox]):not([type=radio]), textarea, select, [contenteditable]");
  const k = e.key.toLowerCase(); if (typing) return;
  if (k === "z" && !e.shiftKey) { e.preventDefault(); undo(); } else if (k === "y" || (k === "z" && e.shiftKey)) { e.preventDefault(); redo(); }
});
window.addEventListener("hashchange", () => setTimeout(track, 50));
document.addEventListener("rendered", () => track()); // después de dibujar (ahí se cargan el plan o la rutina en edición)
window.addEventListener("pagehide", flush);
document.addEventListener("visibilitychange", () => { if (document.visibilityState === "hidden") flush(); });
window.addEventListener("beforeunload", (e) => { if (PEND.size || saving) { flush(); e.preventDefault(); e.returnValue = ""; } });
