// Reproductor de la retroalimentación del coach: velocidad, subtítulos, capítulos, % visto
// y, al terminar, una mini encuesta (calificación, dudas, qué faltó) que le llega al coach.
import { db } from "./db.js";
import { S } from "./state.js";
import { act, toast, sheet, closeSheet, $, $$ } from "./ui.js";
import { esc, embedUrl, LS } from "./util.js";
import { CONFIG } from "./config.js";
import { savedRetro, removeRetro, retroSize, retroProgress, downloadRetro } from "./offline.js";

const SPEEDS = [1, 1.25, 1.5, 2];
const mmss = (x) => `${Math.floor(x / 60)}:${String(Math.floor(x % 60)).padStart(2, "0")}`;
const vttTime = (x) => { const h = Math.floor(x / 3600), m = Math.floor((x % 3600) / 60), s = (x % 60).toFixed(3).padStart(6, "0"); return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}:${s}`; };
function vtt(cues) {
  return "WEBVTT\n\n" + cues.map((c, i) => {
    const e = Math.max(c.e, c.s + 1.2), nx = cues[i + 1]?.s;
    return `${vttTime(c.s)} --> ${vttTime(nx ? Math.min(e, nx) : e)}\n${c.t}`;
  }).join("\n\n");
}
// Archivo de video directo (Firebase Storage u otro) → reproductor propio. Drive/YouTube → su reproductor.
const isFile = (u) => /firebasestorage|googleapis\.com\/drive|\.webm|\.mp4|^blob:/i.test(u || "");
// Videos de Drive con el reproductor propio (velocidad 1x–2x): si hay CONFIG.driveKey (clave de API solo para Google Drive,
// restringida a nutrijrcoaching.github.io) se leen directo; el archivo debe estar compartido "cualquiera con el enlace" (las subidas de la app lo están).
export const driveFileId = (u) => (String(u || "").match(/drive\.google\.com\/(?:file\/d\/|open\?id=|uc\?(?:export=\w+&)?id=)([\w-]{20,})/) || [])[1] || null;
export const directSrc = (u) => { const id = CONFIG.driveKey && driveFileId(u); return id ? `https://www.googleapis.com/drive/v3/files/${id}?alt=media&key=${CONFIG.driveKey}` : u; };
// Mini reproductor con velocidad (para los videos que manda el coach fuera de la retro)
export function speedPlayer(u) {
  const src = directSrc(u), sp = +LS.get("fbSpeed") || 1;
  if (!isFile(src)) { const e = embedUrl(u); return e ? `<div class="video"><iframe src="${e}" allow="autoplay; fullscreen" allowfullscreen></iframe></div>` : ""; }
  return `<div class="fbplayer"><video id="fbVid" src="${esc(src)}" controls playsinline preload="metadata" onloadedmetadata="this.playbackRate=${sp}"></video>
    <div class="fbctl"><span class="muted small">Velocidad</span>${SPEEDS.map((x) => `<button class="chip ${x === sp ? "on" : ""}" data-a="fbSpeed" data-v="${x}">${String(x).replace(".", ",")}x</button>`).join("")}</div></div>`;
}
let P = null; // { fb, path, max, saved }

export async function openFeedbackPlayer(fb) {
  const path = `clients/${S.cid}/fbreplies/${fb.week}`;
  const prev = (await db.get(path)) || {};
  P = { fb, path, max: prev.viewed || 0, saved: prev.viewed || 0, prev };
  const src = directSrc(fb.videoUrl), local = isFile(src) ? await savedRetro(src) : null; // guardado en el celular: se ve sin internet
  const u = local || src, emb = !isFile(u) && embedUrl(fb.videoUrl);
  const sp = +LS.get("fbSpeed") || 1;
  let video = "";
  if (isFile(u)) {
    // v1.67.6 (Joaquín): subtítulos apagados de partida; el cliente los prende con "CC" (y queda recordado en su celular)
    const track = fb.cues?.length ? `<track kind="subtitles" srclang="es" label="Español" src="${URL.createObjectURL(new Blob([vtt(fb.cues)], { type: "text/vtt" }))}" ${LS.get("fbCC") === "1" ? "default" : ""}>` : "";
    video = `<div class="fbplayer"><video id="fbVid" src="${esc(u)}" controls playsinline preload="metadata" crossorigin="anonymous">${track}</video>
    <div id="fbOff" class="fbctl" data-src="${esc(src)}"></div>
    <div class="fbctl"><span class="muted small">Velocidad</span>${SPEEDS.map((x) => `<button class="chip ${x === sp ? "on" : ""}" data-a="fbSpeed" data-v="${x}">${String(x).replace(".", ",")}x</button>`).join("")}
    ${fb.cues?.length ? `<button class="chip ${LS.get("fbCC") === "1" ? "on" : ""}" data-a="fbCC">CC Subtítulos</button>` : ""}</div>
    ${fb.chapters?.length ? `<div class="fbch">${fb.chapters.map((c) => `<button data-a="fbJump" data-s="${c.s}"><b>${mmss(c.s)}</b> ${esc(c.t)}</button>`).join("")}</div>` : ""}</div>`;
  } else if (emb) {
    video = `<div class="video"><iframe src="${emb}" allowfullscreen allow="autoplay; fullscreen"></iframe></div>
    ${fb.chapters?.length ? `<div class="fbch static">${fb.chapters.map((c) => `<span><b>${mmss(c.s)}</b> ${esc(c.t)}</span>`).join("")}</div>` : ""}`;
  } else if (u) video = `<a class="btn primary" target="_blank" href="${esc(u)}">Abrir video</a>`;
  const done = prev.rating || prev.duda || prev.falto;
  sheet(`Tu retroalimentación${fb.forN ? " · semana " + fb.forN : ""}`, `${video}
    ${fb.questions?.length ? qBlock(fb.questions, prev.answers) : ""}
    ${(fb.points || []).length ? `<div class="goals-t">Resumen del video</div><ul class="fbpts">${fb.points.map((p) => `<li>${esc(p)}</li>`).join("")}</ul>` : ""}
    <div id="fbSurvey">${done ? thanks() : isFile(u) && P.max < 90 ? `<p class="muted small center">Al terminar el video te haré 3 preguntas cortas 🙌</p>` : survey()}</div>`, { wide: true, onClose: () => { saveViewed(); if (local) setTimeout(() => URL.revokeObjectURL(local), 1000); } });
  if (isFile(src)) offBox(src, !!local);
  const v = $("#fbVid");
  // v1.107.0: si el video no se puede medir (YouTube, link externo) o no hay video, abrirlo cuenta como visto (para que no quede pendiente)
  if (!v && !S.preview) { P.max = 100; saveViewed(); }
  if (v) {
    v.playbackRate = sp;
    resumeSetup(v, fb, prev);
    v.addEventListener("timeupdate", () => { if (v.duration) P.max = Math.max(P.max, (v.currentTime / v.duration) * 100); if (P.max - P.saved >= 20) saveViewed(); });
    v.addEventListener("ended", () => { P.max = 100; saveViewed(); const box = $("#fbSurvey"); if (box && !box.querySelector(".fbsv, .fbthanks")) { box.innerHTML = survey(); box.scrollIntoView({ behavior: "smooth" }); } });
  }
}
// v1.139.0 (Joaquín): guardar la retro en el celular para verla sin internet
async function offBox(src, saved) {
  const box = () => { const b = $("#fbOff"); return b?.dataset.src === src ? b : null; };
  const show = (h) => { const b = box(); if (b) b.innerHTML = h; };
  if (!("caches" in window) || /^blob:/.test(src) || S.preview) return;
  if (saved) return show(`<span class="muted small">✓ Guardado en tu celular: lo puedes ver sin internet</span><button class="chip" data-a="fbOffDel">Quitar</button>`);
  if (retroProgress(src)) return offGet(src);
  if (!navigator.onLine) return show(`<span class="muted small">Estás sin internet y este video no está guardado en tu celular.</span>`);
  const btn = (mb) => `<button class="chip" data-a="fbOffGet">⬇ Guardar para ver sin internet${mb ? ` (${mb} MB)` : ""}</button>`;
  show(btn(0));
  const mb = await retroSize(src);
  if (mb && box()?.querySelector("[data-a=fbOffGet]") && !retroProgress(src)) show(btn(mb));
}
async function offGet(src) {
  const paint = (p) => { const b = $("#fbOff"); if (b?.dataset.src === src) b.innerHTML = `<span class="muted small">Guardando${p ? ` ${p} %` : ""}… deja la app abierta</span>`; };
  paint(retroProgress(src)?.pct || 0);
  try {
    await downloadRetro(src, paint); toast("Video guardado: ya lo puedes ver sin internet ✓", 3000);
    if ($("#fbOff")?.dataset.src === src) offBox(src, true);
  } catch (e) {
    console.warn("retro sin conexión", e);
    toast(e?.name === "QuotaExceededError" ? "No hay espacio suficiente en el celular para guardar el video" : "No se pudo guardar el video. Revisa tu conexión e intenta de nuevo", 4000);
    if ($("#fbOff")?.dataset.src === src) offBox(src, false);
  }
}
act("fbOffGet", () => offGet($("#fbOff").dataset.src));
act("fbOffDel", async () => { const src = $("#fbOff").dataset.src; await removeRetro(src); toast("Video quitado del celular"); if (navigator.onLine) offBox(src, false); else $("#fbOff").innerHTML = ""; });
// v1.133.0 (Joaquín): las preguntas que hizo en el video se responden ahí mismo
function qBlock(Q, A = []) {
  return `<div class="fbq"><div class="goals-t">Tu coach te pregunta</div>${Q.map((q, i) => `<label>${esc(q)}<textarea class="fbqa" rows="2" data-q="${esc(q)}">${esc(A.find((a) => a.q === q)?.a || "")}</textarea></label>`).join("")}
  <button class="btn primary block" data-a="fbAnswer">Enviar respuestas</button></div>`;
}
act("fbAnswer", async () => {
  const answers = $$(".fbqa").map((t) => ({ q: t.dataset.q, a: t.value.trim() })).filter((x) => x.a);
  if (!answers.length) return toast("Escribe al menos una respuesta");
  if (S.preview) return toast("Vista del cliente: no se envía");
  await db.set(P.path, { answers, at: Date.now(), seen: false }); P.prev = { ...P.prev, answers };
  toast("Enviado a tu coach ✓");
});
// v1.68 (pedido de Joaquín): si sale a la mitad del video, al volver sigue desde donde quedó.
// Se guarda en el celular (LS, al instante) y en su respuesta (fbreplies.pos, por si cambia de celular).
const posKey = (fb) => `fbPos-${S.cid}-${fb.week}`;
function resumeSetup(v, fb, prev) {
  const saved = Math.max(+LS.get(posKey(fb)) || 0, +prev.pos || 0);
  let last = 0, lastDb = 0;
  const keep = (force) => {
    const t = v.currentTime || 0; if (!t || v.ended) return;
    if (force || Math.abs(t - last) >= 2) { last = t; LS.set(posKey(fb), String(Math.floor(t))); }
    if ((force && Math.abs(t - lastDb) >= 5) || Math.abs(t - lastDb) >= 30) { lastDb = t; if (!S.preview) db.set(P.path, { pos: Math.floor(t) }); }
  };
  v.addEventListener("timeupdate", () => keep(false));
  v.addEventListener("pause", () => keep(true));
  v.addEventListener("ended", () => { LS.set(posKey(fb), "0"); if (!S.preview) db.set(P.path, { pos: 0 }); });
  const hide = () => { if (document.visibilityState === "hidden") { keep(true); v.pause(); } };
  document.addEventListener("visibilitychange", hide);
  window.addEventListener("pagehide", () => keep(true), { once: true });
  P.keep = () => { keep(true); document.removeEventListener("visibilitychange", hide); };
  if (saved < 5) return;
  const go = () => {
    const d = v.duration; if (isFinite(d) && d > 0 && saved > d - 5) return; // ya lo había terminado: parte de nuevo
    v.currentTime = saved;
    const box = document.createElement("div"); box.className = "fbresume";
    box.innerHTML = `Sigues desde <b>${mmss(saved)}</b>, donde quedaste. <button class="chip" type="button">↺ Ver desde el inicio</button>`;
    box.querySelector("button").onclick = () => { v.currentTime = 0; LS.set(posKey(fb), "0"); box.remove(); };
    v.closest(".fbplayer")?.insertBefore(box, v.nextSibling);
  };
  if (v.readyState >= 1) go(); else v.addEventListener("loadedmetadata", go, { once: true });
}
function survey(r = P?.prev || {}) {
  return `<div class="fbsv"><h3>¿Qué te pareció?</h3>
  <label>Califica esta retroalimentación</label><div class="stars-in">${[1, 2, 3, 4, 5].map((n) => `<button data-a="fbStar" data-n="${n}" class="${n <= (r.rating || 0) ? "on" : ""}">★</button>`).join("")}</div>
  ${yn("duda", "¿Tienes alguna duda o consulta?", "Escríbeme tu duda aquí", r)}
  ${yn("falto", "¿Sientes que me faltó mencionar algo?", "Cuéntame qué faltó", r)}
  <button class="btn primary block" data-a="fbSend">Enviar a mi coach</button></div>`;
}
// v1.68.1 (Joaquín): Sí / No; el cuadro de texto aparece solo con "Sí" (antes escribían "ninguna duda" y le llegaba como duda)
const ynVal = (k, r) => r[k + "YN"] || (r[k] ? "si" : "");
const yn = (k, q, ph, r) => { const v = ynVal(k, r); return `<div class="fbyn" data-k="${k}"><label>${q}</label><div class="row gap">${[["si", "Sí"], ["no", "No"]].map(([x, l]) => `<button type="button" class="chip ${v === x ? "on" : ""}" data-a="fbYN" data-k="${k}" data-v="${x}">${l}</button>`).join("")}</div>
  <textarea id="sv_${k}" rows="2" placeholder="${ph}" ${v === "si" ? "" : "hidden"}>${esc(r[k] || "")}</textarea></div>`; };
act("fbYN", (el) => { const box = el.closest(".fbyn"); box.dataset.v = el.dataset.v; box.querySelectorAll("[data-a=fbYN]").forEach((b) => b.classList.toggle("on", b === el)); const t = box.querySelector("textarea"); t.hidden = el.dataset.v !== "si"; if (!t.hidden) t.focus(); });
const thanks = () => `<div class="fbthanks">✅ Le enviaste tu respuesta a tu coach. <button class="btn ghost small" data-a="fbEdit">Editar</button></div>`;
async function saveViewed() {
  P?.keep?.();
  if (!P || P.max <= P.saved) return;
  P.saved = Math.round(P.max);
  try { await db.set(P.path, { viewed: P.saved, viewedAt: Date.now() }); } catch {}
}
act("fbSpeed", (el) => { const v = $("#fbVid"); if (!v) return; v.playbackRate = +el.dataset.v; LS.set("fbSpeed", el.dataset.v); $$(".fbctl [data-a=fbSpeed]").forEach((b) => b.classList.toggle("on", b === el)); });
act("fbCC", (el) => { const t = $("#fbVid")?.textTracks?.[0]; if (!t) return; const on = t.mode !== "showing"; t.mode = on ? "showing" : "hidden"; LS.set("fbCC", on ? "1" : "0"); el.classList.toggle("on", on); });
act("fbJump", (el) => { const v = $("#fbVid"); if (!v) return; v.currentTime = +el.dataset.s; v.play().catch(() => {}); });
act("fbStar", (el) => { const n = +el.dataset.n; P.rating = n; $$(".stars-in button").forEach((b) => b.classList.toggle("on", +b.dataset.n <= n)); });
act("fbEdit", () => { $("#fbSurvey").innerHTML = survey(); });
act("fbSend", async () => {
  const rating = P.rating || P.prev.rating || 0, ans = (k) => { const box = $(`.fbyn[data-k="${k}"]`), v = box?.dataset.v || ynVal(k, P.prev); return { v, t: v === "si" ? $(`#sv_${k}`).value.trim() : "" }; };
  const D = ans("duda"), F = ans("falto"), duda = D.t, falto = F.t;
  if (!D.v || !F.v) return toast("Responde Sí o No en las dos preguntas");
  if ((D.v === "si" && !duda) || (F.v === "si" && !falto)) return toast("Escribe tu respuesta en el cuadro (o marca No)");
  if (!rating && !duda && !falto) return toast("Pon al menos una calificación");
  const r = { rating, duda, falto, dudaYN: D.v, faltoYN: F.v, at: Date.now(), seen: false, viewed: Math.round(Math.max(P.max, P.saved)) };
  await db.set(P.path, r); P.prev = { ...P.prev, ...r };
  $("#fbSurvey").innerHTML = thanks(); toast("Enviado a tu coach ✓");
});
