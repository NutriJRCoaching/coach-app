// Ayudas de interfaz: acciones, toasts, hojas modales y gráficos
import { esc } from "./util.js";

const actions = {};
// v1.127.0: acciones que leen el día y lo vuelven a guardar. Van en fila: dos toques rápidos (ej. +200 +200) ya no se pisan entre sí
export const SERIAL = new Set(); let SQ = Promise.resolve(), SN = 0;
const inLine = (name, run) => { if (!SERIAL.has(name)) return run(); const p = SN ? SQ.then(run) : Promise.resolve(run()); SN++; SQ = p.catch(() => {}).finally(() => SN--); return p; };
// v1.124.0: dos módulos con la misma acción se pisaban sin aviso (la ✕ de recurrentes no hacía nada): ahora queda en la consola
export const act = (name, fn) => { if (actions[name] && actions[name] !== fn) console.warn("IMA: acción repetida", name); return (actions[name] = fn); };
export const beforeActs = []; // v1.92.0: antes de cada acción (historial de Deshacer del panel)
export const afterActs = [];
// v1.116.3 (15-dic, fichas mezcladas): acciones que aún están guardando. Antes de cambiar de pantalla/cliente se espera a que
// terminen, así ninguna escribe en el cliente que se abre después (muchas guardan en "el cliente abierto" tras una lectura).
export const ACTS_PENDING = new Set();
export const actsSettled = (ms = 4000) => (ACTS_PENDING.size ? Promise.race([Promise.allSettled([...ACTS_PENDING]), new Promise((r) => setTimeout(r, ms))]) : Promise.resolve()); // funciones que corren después de cada acción (ej. guardado automático y deshacer del panel)
export const $ = (s, r = document) => r.querySelector(s);
export const $$ = (s, r = document) => [...r.querySelectorAll(s)];

// Cualquier elemento con data-a="nombre" ejecuta la acción registrada (también en otra ventana, ej. la flotante del grabador)
export function bindActions(doc) { for (const type of ["click", "change", "input"]) {
  doc.addEventListener(type, (e) => {
    const el = e.target.closest(`[data-a${type === "click" ? "" : "-" + type}]`);
    if (!el) return;
    const name = el.dataset[type === "click" ? "a" : "a" + type[0].toUpperCase() + type.slice(1)];
    if (actions[name]) { if (type === "click" && el.tagName === "A" && !el.href) e.preventDefault(); if (SERIAL.has(name)) { e.preventDefault(); e.stopPropagation(); } beforeActs.forEach((f) => f(name)); let r; try { r = inLine(name, () => actions[name](el, e)); } finally { const p = Promise.resolve(r); if (r && typeof r.then === "function") { ACTS_PENDING.add(p); p.catch(() => {}).finally(() => ACTS_PENDING.delete(p)); } p.finally(() => afterActs.forEach((f) => f(name))); } }
  });
} }
bindActions(document);

let BLK = 0; addEventListener("ima-blocked", () => (BLK = Date.now()));
export function toast(msg, ms = 2200) {
  if (Date.now() - BLK < 1500 && /guardad|✓/i.test(msg)) return; // el guardado se bloqueó para no borrar datos: no decir "Guardado ✓"
  const t = document.createElement("div"); t.className = "toast"; t.textContent = msg;
  document.body.appendChild(t); setTimeout(() => t.classList.add("show"), 10);
  setTimeout(() => { t.classList.remove("show"); setTimeout(() => t.remove(), 300); }, ms);
}

// Hoja inferior (móvil) / modal (escritorio)
export function sheet(title, html, { wide = false, full = false, onClose } = {}) {
  closeSheet();
  const w = document.createElement("div"); w.className = "sheet-bg" + (full ? " full" : ""); w.id = "sheet";
  w.innerHTML = `<div class="sheet ${wide ? "wide" : ""} ${full ? "full" : ""}"><div class="sheet-h"><b>${esc(title)}</b><button class="icon-btn" data-a="closeSheet" aria-label="Cerrar">✕</button></div><div class="sheet-b">${html}</div></div>`;
  // v1.127.0: tocar fuera de la ventana con algo escrito la cerraba y se perdía (un guion, un comentario, una preparación…)
  w.addEventListener("click", (e) => { if (e.target !== w) return; if (sheetDirty(w)) return toast("Tienes algo escrito: guárdalo, o cierra con la ✕", 3000); closeSheet(); });
  w._onClose = onClose;
  document.body.appendChild(w); requestAnimationFrame(() => w.classList.add("open"));
  if (document.getElementById("app")?.classList.contains("client") && !history.state?.imaSheet) history.pushState({ imaSheet: 1 }, "");
  return w.querySelector(".sheet-b");
}
const sheetDirty = (w) => $$("textarea, input", w).some((i) => !/^(checkbox|radio|file|range|search|hidden|button)$/.test(i.type) && !/buscar/i.test(i.placeholder || "") && i.value.trim() && i.value !== i.defaultValue && i.offsetParent);
if (history.state?.imaSheet) history.replaceState(null, ""); // marca que quedó de antes de recargar
// v1.134: en el celular, el gesto "atrás" con una ventana abierta (ej. agregando un alimento) cambiaba de pantalla y te dejaba en el
// inicio. Ahora la ventana deja una marca en el historial: "atrás" solo la cierra.
export function closeSheet() {
  const s = $("#sheet"); if (!s) return; s._onClose?.(); s.remove();
  if (history.state?.imaSheet) setTimeout(() => { if (!$("#sheet") && history.state?.imaSheet) history.back(); }, 60); // quita la marca si se cerró con ✕ o al guardar
}
addEventListener("popstate", () => { const s = $("#sheet"); if (s && !history.state?.imaSheet) { s._onClose?.(); s.remove(); } });
act("closeSheet", closeSheet);

// Confirmación y texto dentro de la app (no usa ventanas del navegador)
export function confirmBox(msg, ok = "Sí", no = "Cancelar") {
  return new Promise((res) => {
    let done = false; const fin = (v) => { if (!done) { done = true; res(v); } };
    const b = sheet("Confirmar", `<p>${esc(msg)}</p><div class="row gap"><button class="btn grow" id="cbNo">${esc(no)}</button><button class="btn primary grow" id="cbOk">${esc(ok)}</button></div>`, { onClose: () => fin(false) });
    b.querySelector("#cbNo").onclick = () => { closeSheet(); };
    b.querySelector("#cbOk").onclick = () => { fin(true); closeSheet(); };
  });
}
export function promptBox(msg, val = "") {
  return new Promise((res) => {
    let done = false; const fin = (v) => { if (!done) { done = true; res(v); } };
    const b = sheet(msg, `<input id="pbI" value="${esc(val)}"><button class="btn primary big" id="pbOk">Aceptar</button>`, { onClose: () => fin(null) });
    const i = b.querySelector("#pbI"); i.focus();
    const ok = () => { fin(i.value.trim() || null); closeSheet(); };
    b.querySelector("#pbOk").onclick = ok; i.onkeydown = (e) => { if (e.key === "Enter") ok(); };
  });
}

// Barra de progreso "llevas X de Y"
// Barra "llevas X de Y": cada macro con su color (cls) y un ✓ cuando llegas al 95 % de la meta
const rnd = (v) => (Math.abs(v) >= 20 ? Math.round(v) : Math.round(v * 10) / 10);
export function bar(label, val, goal, unit = "", cls = "") {
  const p = goal ? Math.min(100, (val / goal) * 100) : 0, full = goal && val >= goal * 0.95;
  return `<div class="bar ${cls} ${full ? "full" : ""}"><div class="bar-t"><span>${label}${full ? ' <i class="bchk">✓</i>' : ""}</span><span><b>${rnd(val)}</b>${goal ? ` / ${rnd(goal)}` : ""} ${unit}</span></div><div class="bar-o"><div class="bar-i" style="width:${p}%"></div></div></div>`;
}

// Gráfico de líneas simple en SVG: series = [{vals:[...], color, dots, dash}]
export function lineChart(labels, series, { h = 180, unit = "", w: Wd = 600 } = {}) {
  const all = series.flatMap((s) => s.vals).filter((v) => v != null);
  if (!all.length) return `<div class="muted small center pad">Aún no hay datos</div>`;
  let mn = Math.min(...all), mx = Math.max(...all); if (mn === mx) { mn -= 1; mx += 1; }
  const padv = (mx - mn) * 0.15; mn -= padv; mx += padv;
  const W = Wd, H = h, L = 40, B = 22, n = labels.length;
  const x = (i) => L + (n <= 1 ? 0 : (i / (n - 1)) * (W - L - 10));
  const y = (v) => 8 + (1 - (v - mn) / (mx - mn)) * (H - B - 8);
  let g = "";
  for (let k = 0; k <= 3; k++) { const v = mn + ((mx - mn) * k) / 3; g += `<line x1="${L}" x2="${W}" y1="${y(v)}" y2="${y(v)}" class="grid"/><text x="${L - 6}" y="${y(v) + 4}" class="ax" text-anchor="end">${Math.round(v * 10) / 10}</text>`; }
  const step = Math.max(1, Math.ceil(n / 6));
  labels.forEach((l, i) => { if (i % step === 0 || i === n - 1) g += `<text x="${x(i)}" y="${H - 4}" class="ax" text-anchor="middle">${esc(l)}</text>`; });
  let gid = 0;
  for (const s of series) {
    // v1.70: área con degradado bajo la línea (estilo tracked.gg)
    if (s.area) { const pts = s.vals.map((v, i) => (v == null ? null : [x(i), y(v)])).filter(Boolean); if (pts.length > 1) { const id = "ag" + Math.random().toString(36).slice(2, 7) + gid++;
      g += `<defs><linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${s.color}" stop-opacity=".35"/><stop offset="1" stop-color="${s.color}" stop-opacity="0"/></linearGradient></defs><path d="M${pts[0][0]},${H - B}L${pts.map((q) => q.join(",")).join("L")}L${pts[pts.length - 1][0]},${H - B}Z" fill="url(#${id})"/>`; } }
    let d = "", pen = false;
    s.vals.forEach((v, i) => { if (v == null) { pen = false; return; } d += `${pen ? "L" : "M"}${x(i)},${y(v)}`; pen = true; });
    if (!s.noLine) g += `<path d="${d}" fill="none" stroke="${s.color}" stroke-width="${s.w || 2.5}" ${s.dash ? 'stroke-dasharray="5 4"' : ""} stroke-linejoin="round" stroke-linecap="round"/>`;
    if (s.dots) s.vals.forEach((v, i) => { if (v != null) g += `<circle cx="${x(i)}" cy="${y(v)}" r="${s.r || 3}" fill="${s.color}" ${s.op ? `opacity="${s.op}"` : ""}><title>${esc(labels[i])}: ${v}${unit}</title></circle>`; });
  }
  return `<svg viewBox="0 0 ${W} ${H}" class="chart">${g}</svg>`;
}

// Dos variables en paralelo: a = eje izquierdo (ej. peso), b = eje derecho (ej. calorías)
export function dualChart(labels, a, b, { h = 220 } = {}) {
  const W = 640, H = h, L = 42, R = 50, B = 22, n = labels.length;
  const rng = (vals) => { const v = vals.filter((x) => x != null); if (!v.length) return null; let mn = Math.min(...v), mx = Math.max(...v); if (mn === mx) { mn -= 1; mx += 1; } const p = (mx - mn) * 0.15; return [mn - p, mx + p]; };
  const ra = rng(a.vals.concat(a.trend || [])), rb = rng(b.vals.concat(b.trend || []));
  if (!ra && !rb) return `<div class="muted small center pad">Aún no hay datos</div>`;
  const x = (i) => L + (n <= 1 ? 0 : (i / (n - 1)) * (W - L - R));
  const y = (v, r) => 8 + (1 - (v - r[0]) / (r[1] - r[0])) * (H - B - 8);
  let g = "";
  for (let k = 0; k <= 3; k++) {
    const yy = 8 + (k / 3) * (H - B - 8);
    g += `<line x1="${L}" x2="${W - R}" y1="${yy}" y2="${yy}" class="grid"/>`;
    if (ra) g += `<text x="${L - 6}" y="${yy + 4}" class="ax" text-anchor="end" fill="${a.color}">${Math.round((ra[1] - (k / 3) * (ra[1] - ra[0])) * 10) / 10}</text>`;
    if (rb) g += `<text x="${W - R + 6}" y="${yy + 4}" class="ax" fill="${b.color}">${Math.round(rb[1] - (k / 3) * (rb[1] - rb[0])).toLocaleString("es-CL")}</text>`;
  }
  const step = Math.max(1, Math.ceil(n / 7));
  labels.forEach((l, i) => { if (i % step === 0 || i === n - 1) g += `<text x="${x(i)}" y="${H - 4}" class="ax" text-anchor="middle">${esc(l)}</text>`; });
  const path = (vals, r) => { let d = "", pen = false; vals.forEach((v, i) => { if (v == null) { pen = false; return; } d += `${pen ? "L" : "M"}${x(i)},${y(v, r)}`; pen = true; }); return d; };
  for (const [s, r] of [[b, rb], [a, ra]]) {
    if (!r) continue;
    s.vals.forEach((v, i) => { if (v != null) g += `<circle cx="${x(i)}" cy="${y(v, r)}" r="2.6" fill="${s.color}" opacity=".45"><title>${esc(labels[i])}: ${Math.round(v * 10) / 10} ${s.unit || ""}</title></circle>`; });
    if (s.trend) g += `<path d="${path(s.trend, r)}" fill="none" stroke="${s.color}" stroke-width="2.6" stroke-linejoin="round"/>`;
    if (s.goal != null) g += `<line x1="${L}" x2="${W - R}" y1="${y(s.goal, r)}" y2="${y(s.goal, r)}" stroke="${s.color}" stroke-dasharray="5 4" opacity=".6"/>`;
  }
  return `<svg viewBox="0 0 ${W} ${H}" class="chart">${g}</svg>`;
}

// Selector de opciones tipo "chips"
export function chips(name, options, value, act) {
  return `<div class="chips">${options.map(([v, l, cls]) => `<button type="button" class="chip ${cls || ""} ${String(v) === String(value) ? "on" : ""}" data-a="${act}" data-name="${name}" data-v="${esc(v)}">${esc(l)}</button>`).join("")}</div>`;
}

// Sonido corto (fin del descanso)
export function beep(ctx) {
  try {
    const c = ctx || new (window.AudioContext || window.webkitAudioContext)(); c.resume?.();
    [0, 0.35, 0.7].forEach((t) => { const o = c.createOscillator(), g = c.createGain(); o.frequency.value = 880; o.connect(g); g.connect(c.destination); g.gain.setValueAtTime(0.25, c.currentTime + t); g.gain.exponentialRampToValueAtTime(0.001, c.currentTime + t + 0.25); o.start(c.currentTime + t); o.stop(c.currentTime + t + 0.3); });
  } catch {}
  navigator.vibrate?.([300, 150, 300]);
}
export async function notify(title, body) {
  try {
    if (Notification.permission !== "granted") return;
    const reg = await navigator.serviceWorker?.getRegistration();
    if (reg) reg.showNotification(title, { body, icon: "icons/icon-192.png?v=ima2", badge: "icons/badge-96.png?v=ima2", vibrate: [300, 150, 300] });
    else new Notification(title, { body, icon: "icons/icon-192.png?v=ima2", badge: "icons/badge-96.png?v=ima2" });
  } catch {}
}
// v1.66: los videos grabados en el navegador (webm) no traen su duración: Chrome la va "descubriendo" mientras se reproduce y la barra
// no deja saltar a cualquier minuto. Al cargar se adelanta al final un instante para que Chrome calcule la duración total y se vuelve a 0.
document.addEventListener("loadedmetadata", (e) => {
  const v = e.target; if (!(v instanceof HTMLMediaElement) || isFinite(v.duration) || v._durFix) return;
  if (!/^blob:/.test(v.currentSrc || v.src)) return; // v1.67.7: solo videos locales; en uno remoto grande (Drive) el salto al final demoraba o trababa el inicio
  v._durFix = true; const t0 = v.currentTime || 0, rate = v.playbackRate;
  const back = () => { if (!isFinite(v.duration)) return; v.removeEventListener("durationchange", back); v.removeEventListener("timeupdate", back); v.currentTime = t0; v.playbackRate = rate; };
  v.addEventListener("durationchange", back); v.addEventListener("timeupdate", back);
  try { v.currentTime = 1e101; } catch {}
}, true);

// v1.70: anillo de progreso (estilo tracked.gg). p = 0–1 (se corta en 1), inner = HTML al centro
export function ring(p, inner, { size = 92, stroke = 9, color = "var(--acc)", over = false } = {}) {
  const r = (size - stroke) / 2, C = 2 * Math.PI * r, v = Math.max(0, Math.min(1, p || 0));
  return `<div class="ringv" style="width:${size}px;height:${size}px"><svg viewBox="0 0 ${size} ${size}"><circle cx="${size / 2}" cy="${size / 2}" r="${r}" fill="none" stroke="var(--ring-track)" stroke-width="${stroke}"/>
  <circle cx="${size / 2}" cy="${size / 2}" r="${r}" fill="none" stroke="${over ? "var(--y)" : color}" stroke-width="${stroke}" stroke-linecap="round" stroke-dasharray="${C}" stroke-dashoffset="${C * (1 - v)}" transform="rotate(-90 ${size / 2} ${size / 2})" class="ringarc"/></svg><div class="ringin">${inner}</div></div>`;
}
// Cápsula de cambio: +0,4 kg / −1 rep (verde/rojo según si subir es bueno)
export const dpill = (v, unit = "", { good = 1, dec = 1 } = {}) => { if (v == null || isNaN(v)) return ""; const r = Math.round(v * 10 ** dec) / 10 ** dec; const cls = !r || !good ? "z" : (r > 0) === (good > 0) ? "up" : "down"; return `<span class="dpill ${cls}">${r > 0 ? "▲" : r < 0 ? "▼" : "="} ${String(Math.abs(r)).replace(".", ",")}${unit}</span>`; };

// v1.72: gráfico de progreso de un ejercicio (1RM estimado por sesión, con área y línea del mejor)
export function exTrendHtml(T, name) {
  if (T.length < 2) return `<p class="muted small">${T.length ? "Hay una sola sesión con datos: el gráfico aparece desde la segunda." : "Aún no hay series que sirvan para estimar (máx. 12 reps contando el RIR)."}</p>`;
  const vals = T.map((x) => Math.round(x.v * 10) / 10), peak = Math.max(...vals), first = vals[0], last = vals[vals.length - 1], d = last - first;
  const lbl = T.map((x) => x.date.slice(8) + "/" + x.date.slice(5, 7));
  return `<div class="row between"><div><small class="muted">1RM estimado hoy</small><div class="big">${String(last).replace(".", ",")} <small>kg</small></div></div><div class="center">${dpill(d, " kg", { good: 1 })}<div class="muted small">desde la 1ª vez</div></div><div class="center"><b>${String(peak).replace(".", ",")} kg</b><div class="muted small">mejor</div></div></div>
  ${lineChart(lbl, [{ vals, color: "var(--g)", area: true, noLine: true }, { vals: vals.map(() => peak), color: "var(--muted)", w: 1, dash: true }, { vals, color: "var(--g)", w: 2.5, dots: true, r: 3.5 }], { h: 170, unit: " kg" })}
  <div class="small muted">${T.slice(-6).reverse().map((x) => `${x.date.slice(8)}/${x.date.slice(5, 7)}: <b>${x.w}×${x.r}</b>${x.rir !== "" && x.rir != null ? (x.rir === "F" ? " al fallo" : " RIR " + x.rir) : ""} → ${String(Math.round(x.v * 10) / 10).replace(".", ",")} kg`).join(" · ")}</div>
  <p class="muted small">Estimación con la fórmula de Brzycki contando las reps en reserva, con la mejor serie de cada sesión de esta rutina. No es un máximo probado: sirve para ver la tendencia.</p>`;
}

// v1.76.4: iPhone en español muestra "," en el teclado decimal; los campos decimales son type="text" inputmode="decimal"
// y aquí se cambia la coma por punto antes de que lo lea cualquier acción (captura → corre primero)
document.addEventListener("input", (e) => {
  const t = e.target; if (!(t instanceof HTMLInputElement) || t.inputMode !== "decimal" || !t.value.includes(",")) return;
  const p = t.selectionStart; t.value = t.value.replace(/,/g, "."); try { t.setSelectionRange(p, p); } catch {}
}, true);

// v1.80 (Joaquín): tocar una foto con data-zoom la abre a pantalla completa. Un toque acerca (2,5x) donde tocaste; otro vuelve; ✕ o Esc cierra.
export function zoomImg(src) {
  document.getElementById("zoomov")?.remove();
  const o = document.createElement("div"); o.id = "zoomov"; o.className = "zoomov";
  o.innerHTML = `<button class="zx" aria-label="Cerrar">✕</button><div class="zwrap"><img src="${src}" alt=""></div><small class="zh">Toca la foto para acercar</small>`;
  const img = o.querySelector("img"), wrap = o.querySelector(".zwrap");
  const close = () => { o.remove(); document.removeEventListener("keydown", esc); };
  const esc = (e) => { if (e.key === "Escape") close(); };
  o.querySelector(".zx").onclick = close;
  img.onclick = (e) => {
    e.stopPropagation();
    if (o.classList.toggle("zin")) {
      const r = img.getBoundingClientRect(), fx = (e.clientX - r.left) / r.width, fy = (e.clientY - r.top) / r.height;
      requestAnimationFrame(() => { wrap.scrollLeft = fx * wrap.scrollWidth - wrap.clientWidth / 2; wrap.scrollTop = fy * wrap.scrollHeight - wrap.clientHeight / 2; });
    }
  };
  wrap.onclick = (e) => { if (e.target === wrap && !o.classList.contains("zin")) close(); };
  document.addEventListener("keydown", esc);
  document.body.appendChild(o);
}
document.addEventListener("click", (e) => { const im = e.target.closest?.("img[data-zoom]"); if (im) { e.preventDefault(); e.stopPropagation(); zoomImg(im.src); } }, true);
// v1.106 (Joaquín: "con solo pasar el mouse pueda verlo, ahora hay que esperar"): globo de ayuda INSTANTÁNEO para todo lo que
// tenga data-tip (el title del navegador tarda ~1 s). Se dibuja fijo sobre la página para que no lo corte el scroll de la tabla.
let TIP = null;
document.addEventListener("mouseover", (e) => {
  const el = e.target.closest?.("[data-tip]");
  if (!el) { if (TIP) TIP.hidden = true; return; }
  const t = el.dataset.tip; if (!t) return;
  if (!TIP) { TIP = document.createElement("div"); TIP.className = "tipbox"; document.body.appendChild(TIP); }
  TIP.textContent = t; TIP.hidden = false;
  const r = el.getBoundingClientRect(), w = Math.min(320, window.innerWidth - 16);
  TIP.style.maxWidth = w + "px";
  const tw = TIP.offsetWidth, th = TIP.offsetHeight;
  let x = Math.max(8, Math.min(r.left + r.width / 2 - tw / 2, window.innerWidth - tw - 8)), y = r.top - th - 8;
  if (y < 8) y = r.bottom + 8;
  TIP.style.left = x + "px"; TIP.style.top = y + "px";
});
document.addEventListener("scroll", () => { if (TIP) TIP.hidden = true; }, true);
