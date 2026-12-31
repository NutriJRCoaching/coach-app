import { LS } from "./util.js";
// Panel del coach (escritorio)
import { CONFIG } from "./config.js";
import { db, DEMO } from "./db.js";
import { S, refresh, go } from "./state.js";
import { I } from "./icons.js";
import { act, toast, sheet, closeSheet, confirmBox, promptBox, bar, lineChart, dualChart, dpill, exTrendHtml, $, $$ } from "./ui.js";
import { e1rm } from "./util.js";
import { keyPhrases } from "./transcribe.js";
import { esc, ymd, addDays, fmtDate, weekInfo, dayTotals, itemMacros, sleepHours, sleepColor, r0, r1, num, avg, sum, uid, trend, DAYS, embedUrl, pad, lastOpenTxt, lastOpenCls, mediaUrl } from "./util.js";
import { PAY_FIELDS } from "./data.js";
import { nkEx, sameEx, dupGroups } from "./exnames.js";
import { checkGoal } from "./goalcheck.js";
import { ownVideo, EX_VIDEOS } from "./exvideos.js";
let PAYD = null; // datos para transferir (library/payment), para la vista previa en Datos
import { DEFAULT_RANGES, adjTxt, payMsg, reviewWindow, monthCal, judge, weightCorr, STOOL_KG, waterAuto, routineBlock, blockSummary, blockRoutines, blockNow, sugFor, goalItems, exTrend, weightPace, paceTxt, PHASE_RATE, MUSCLES, MUSCLE_COLORS, guessMuscle, limitsFor, LIMIT_MODE, LIMIT_ST, planStr, setStr, blockSetK, repsDelta, setFlags, isRotation, nextInRotation, appStart, payState, regSoFar, trainSoFar, hasFood, ratioCls, maintEstimate, KCAL_KG } from "./data.js";
import "./onboarding.js";
import { fatLossView, fiberFor } from "./fatloss.js";
import { loadBackupInfo, backupNote } from "./backup.js";
import { startRecording, uploadToDrive, driveReady, recSupported, deleteFromDrive } from "./recorder.js";
import { driveFileId } from "./player.js";
import { FEATURES, SVC_COLS, loadMatrix, has, defaultOf } from "./features.js";
import { REV_GROUP, renameLift, addAka, sessionProgress, revNo, revOk, foodCounts, SLEEP_Q, routineMods, mealList, getDays, getRoutines, getSessions, getClient, weekPlan, prevSession, prevFor, refSet, refInfo, modsBetween, targetWeek, routineReview, changesWeek, routinesInOrder, routineColor, RCOLORS, skippedList, isUniName, exCounts, setProgress, exProgress, MEASURE_ZONES, PHOTO_TYPES, progPhotos, resetFoodCache, applyStage, stagesBar, phaseColor, PHASES, PHASE_PCT, phaseAt, hasPlans, CHECKIN, CHECKIN_OLD, W1_LABELS, goalGroups, goalLines, themeIcon, GOAL_THEMES, isNutCi, ciFormFor, ciGoalsFor, scOpts, VECES, GOAL_TYPES, goalColor, goalTarget, wkPrev, goalPrev, goalShort, goalValTxt, goalCmpHtml, goalTrend, goalLabel, goalWithTarget } from "./data.js";
import { weeksTable } from "./client.js";
import { orderHtml, orderInfo, readiness, readyHtml, surveyPills } from "./sessinfo.js";
// v1.80.3: tocar "Preparación N %" abre el detalle y los criterios del %; otro toque lo cierra
act("readyOpen", (el) => { const d = document.getElementById("rdet-" + el.dataset.s); if (!d) return; const open = !(d.open && d.querySelector(".rcrit")?.open); d.open = open; const c = d.querySelector(".rcrit"); if (c) c.open = open; if (open) d.scrollIntoView({ block: "nearest", behavior: "smooth" }); });
import { GROUPS } from "./foods.js";
import { REAL_FOODS } from "./realfoods.js";
import { menusEditor } from "./menus.js";
import { undoSource, track, forget } from "./undo.js";
import { boardOpen, boardView, closeBoard } from "./board.js";
import { afterActs } from "./ui.js";
import { duo } from "./duo.js";
import { BUILTIN_TEMPLATES } from "./templates.js";
import { loadCtx, alertsFor, levelOf, SERVICES, SERVICE_GROUPS, emailKey, checkinDayTxt, recoveryFlags } from "./alerts.js";

// Pendientes de todos los clientes.
// v1.105 (Joaquín: "se demora en actualizar, a veces hay que refrescar"): al resolver algo se recalcula SOLO ese cliente, al tiro
// (antes se recalculaban todos y, si había un cálculo viejo en curso, ese terminaba después y volvía a mostrar lo ya resuelto).
// También se recalcula un cliente cuando el servidor trae algo nuevo suyo o cuando vuelve a usar la app (ver watchPresence).
let AL = { at: 0, map: {}, dirty: true, ids: new Set(), gen: 0, busy: null };
const curCid = () => (S.route?.[1] === "c" ? S.route[2] : null);
export const resetAlerts = (cid) => { AL.gen++; const id = cid === undefined ? curCid() : cid; if (id) AL.ids.add(id); else AL.dirty = true; };
window.addEventListener("ima-alerts", (e) => { resetAlerts(e.detail || undefined); if (e.detail) liveRender(); });
// Rutina en edición: muestra "Cambios sin guardar" apenas se toca algo de la tabla o del detalle
document.addEventListener("change", (e) => { if (e.target.closest?.("[data-rdirty]")) { const b = document.getElementById("rDirty"); if (b) b.hidden = false; } }); // otros módulos (ej. el editor del plan) piden recalcular los avisos
async function computeAlerts(clients, only = null) {
  const gen = AL.gen, list = only ? clients.filter((c) => only.has(c.id)) : clients, out = {};
  await Promise.all(list.map(async (c) => { const x = await loadCtx(c); out[c.id] = { x, A: alertsFor(c, x) }; }));
  AL.map = only ? { ...AL.map, ...out } : { ...out };
  if (gen === AL.gen) { if (only) for (const id of only) AL.ids.delete(id); else { AL.at = Date.now(); AL.dirty = false; AL.ids.clear(); } } // si algo cambió mientras calculaba, queda marcado para la próxima
  return AL.map;
}
// Cambiar de pestaña no espera a recalcular los pendientes de todos: usa lo último y lo actualiza por detrás (cada 10 min; lo de cada
// cliente ya se actualiza solo cuando cambia algo suyo)
async function allAlerts(clients) {
  if (AL.dirty || clients.filter((c) => !AL.map[c.id]).length > 1) return computeAlerts(clients);
  for (const id of AL.ids) if (!clients.some((c) => c.id === id)) AL.ids.delete(id); // tu propio registro o archivados: no tienen pendientes aquí
  const ids = new Set([...AL.ids, ...clients.filter((c) => !AL.map[c.id]).map((c) => c.id)].filter((id) => clients.some((c) => c.id === id)));
  if (ids.size) await computeAlerts(clients, ids);
  if (Date.now() - AL.at > 10 * 60000 && !AL.busy && !document.body.classList.contains("rec-on")) AL.busy = computeAlerts(clients).catch(() => {}).finally(() => { AL.busy = null; liveRender(); });
  return AL.map;
}
// v1.105: "última vez en la app" en vivo. Un oyente liviano por cliente (1 lectura por cambio): cuando el cliente usa la app,
// se actualiza su hora y se recalculan sus pendientes. La pantalla se redibuja sola solo si no estás escribiendo ni con una ventana abierta.
const PW = new Map();
function watchPresence(clients) {
  for (const c of clients) {
    if (PW.has(c.id) || c.example) continue;
    PW.set(c.id, db.watch(`clients/${c.id}/settings/presence`, (p) => {
      const cur = AL.map[c.id]?.x; if (!cur || !p?.at || cur.presence?.at === p.at) return;
      cur.presence = p; db.forget?.(`clients/${c.id}/settings/presence`); resetAlerts(c.id); liveRender();
    }));
  }
}
let LR = null;
function liveRender() {
  clearTimeout(LR);
  LR = setTimeout(() => {
    if (S.role !== "coach" || S.viewAs === "client" || S.preview || !String(location.hash).startsWith("#coach") || document.hidden) return;
    if (document.querySelector(".sheet-bg") || document.activeElement?.matches?.("input,textarea,select") || document.body.classList.contains("rec-on") || window.imaMoving?.()) return liveRender(); // espera a que termines (v1.116.1: también si te estás deslizando)
    refresh();
  }, 1500);
}
// "hace X min" avanza solo mientras el panel está abierto (sin leer nada nuevo)
setInterval(() => { if (!document.hidden && S.role === "coach" && /^#coach(\/clientes)?$/.test(location.hash || "#coach")) liveRender(); }, 60000);
// Pendientes de un cliente plegados: puntos con la cantidad por color (rojo / amarillo / gris, o verde si está al día); al tocar se despliega la lista
const OPEN_P = new Set();
function pendDrop(A, cid) {
  const n = (k) => A.filter((a) => a.c === k).length, r = n("r"), y = n("y"), i = n("i");
  const dots = `${r ? `<span class="pdot r" title="Urgentes">${r}</span>` : ""}${y ? `<span class="pdot y" title="Pendientes">${y}</span>` : ""}${!r && !y ? `<span class="pdot g" title="Al día">✓</span>` : ""}${i ? `<span class="pdot i" title="Informativos">${i}</span>` : ""}`;
  if (!A.length) return `<div class="pdrop">${dots}</div>`;
  return `<details class="pdrop" ${OPEN_P.has(cid) ? "open" : ""} data-cid="${cid}"><summary data-a="pdTog" data-cid="${cid}">${dots}<span class="muted small">ver</span></summary><div class="pdlist">${A.map((a) => chip(a, cid)).join(" ")}</div></details>`;
}
act("ovSearch", (el) => { const q = el.value.trim().toLowerCase(); document.querySelectorAll(".ovrow").forEach((r) => (r.hidden = !!q && !r.dataset.name.includes(q))); });
act("pdTog", (el) => { const id = el.dataset.cid; el.parentElement.open ? OPEN_P.delete(id) : OPEN_P.add(id); });
// v1.116.0: puntito partido en dos: izquierda = lo que tienes que hacer tú · derecha = lo que le toca al cliente
const LVT = { r: "urgente", y: "pendiente", g: "al día" };
const lvDuo = (A) => { const a = levelOf(A), b = levelOf(A.cli || []); return `<span class="lv2" title="Tú: ${LVT[a]} · Cliente: ${LVT[b]}"><i class="${a}"></i><i class="${b}"></i></span>`; };
const pdx = (cid, t) => `<button class="pdx" data-a="pendX" data-cid="${cid}" data-t="${esc(t)}" title="Descartar este pendiente (ya no aplica)" aria-label="Descartar">✕</button>`;
// v1.143.2: si el aviso trae fechas (entrenamientos sin responder), cada una abre su semana en Entrenamiento
const chipBody = (a, cid) => { const cls = `badge ${a.c === "i" ? "" : a.c}`;
  if (!a.links) return `<a class="${cls}" href="#coach/c/${cid}/${a.tab}">${esc(a.t)}</a>`;
  const head = a.t.slice(0, a.t.indexOf(": ") + 2), links = a.links.map(([t, d]) => `<a class="pdate" href="#coach/c/${cid}/entrenos/${d}">${esc(t)}</a>`).join(", ");
  return `<span class="${cls}"><a class="phead" href="#coach/c/${cid}/${a.tab}">${esc(head)}</a>${links}${a.t.endsWith("…") ? "…" : ""}</span>`; };
const chip = (a, cid) => `<span class="pchip">${chipBody(a, cid)}${pdx(cid, a.t)}</span>`;
// v1.110.0 (Joaquín: "dame la opción de descartar pendientes", ej. el check-in de la semana 2 de una clienta cuando ya va en la 4):
// ✕ junto a cada pendiente lo esconde (c.dismissed = [{t, at}]); "Descartados" en la ficha permite restaurarlo. Se limpian solos a los 60 días.
async function setDismissed(cid, fn) {
  const c = await getClient(cid), cut = addDays(ymd(), -60), list = fn((c.dismissed || []).filter((d) => d.at >= cut));
  await db.set("clients/" + cid, { dismissed: list });
  const cl = S.coachAlerts?.clients?.find((x) => x.id === cid); if (cl) cl.dismissed = list;
  resetAlerts(cid); refresh();
}
act("pendX", async (el) => { const { cid, t } = el.dataset; await setDismissed(cid, (L) => [...L.filter((d) => d.t !== t), { t, at: ymd() }]); toast("Pendiente descartado"); });
act("pendXinfo", async (el) => { const cid = el.dataset.cid, T = (S.coachAlerts?.ALL?.[cid]?.A || []).filter((a) => a.c === "i").map((a) => a.t); if (!T.length) return;
  await setDismissed(cid, (L) => [...L.filter((d) => !T.includes(d.t)), ...T.map((t) => ({ t, at: ymd() }))]); toast(`${T.length} avisos grises descartados`); });
act("pendBack", async (el) => { const { cid, t } = el.dataset; closeSheet(); await setDismissed(cid, (L) => L.filter((d) => d.t !== t)); toast("Pendiente restaurado"); });
act("pendHidden", (el) => {
  const cid = el.dataset.cid, H = S.coachAlerts?.ALL?.[cid]?.A?.hidden || [];
  sheet("Pendientes descartados", H.length ? `<p class="muted small">No se muestran en Hoy, en la campana ni en la ficha. Si el pendiente cambia (ej. otra semana), vuelve a salir solo.</p>${H.map((a) => `<div class="row between pdhid"><span class="badge ${a.c === "i" ? "" : a.c}">${esc(a.t)}</span><button class="btn tiny" data-a="pendBack" data-cid="${cid}" data-t="${esc(a.t)}">Restaurar</button></div>`).join("")}` : `<p class="muted center">No hay pendientes descartados.</p>`);
});

// v1.125.0 (Joaquín: "agregar pendientes de un cliente directo en Clientes, sin meterme a sus datos"): botón ＋ en cada fila.
// Usa la misma lista de siempre (client.todo, "!" = urgente). La hoja queda abierta para anotar varios seguidos.
const todoTxt = (t) => String(t).replace(/^!\s*/, "").trim();
let TODOQ = Promise.resolve(); // los cambios van en fila: dos toques rápidos no se pisan
const editTodo = (cid, fn) => (TODOQ = TODOQ.catch(() => {}).then(async () => {
  const c = await getClient(cid), data = fn(c.todo || [], c.dismissed || []);
  await db.set("clients/" + cid, data);
  const cl = S.coachAlerts?.clients?.find((x) => x.id === cid); if (cl) Object.assign(cl, data);
  const L = document.querySelector(`#tdL[data-cid="${cid}"]`); if (L) L.innerHTML = todoRows(cid, { ...c, ...data });
  resetAlerts(cid); refresh();
}));
const todoRows = (cid, c) => {
  const dis = new Set((c.dismissed || []).map((d) => d.t)), T = (c.todo || []).filter((t) => !dis.has(todoTxt(t)));
  return T.length ? `<div class="shop-g mt">Anotados por ti</div>${T.map((t) => `<div class="tdrow"><span class="badge ${String(t).startsWith("!") ? "r" : "y"}">${esc(todoTxt(t))}</span><button class="btn tiny" data-a="todoDone" data-cid="${cid}" data-t="${esc(t)}">✓ Listo</button></div>`).join("")}` : `<p class="muted small center">Aún no le has anotado pendientes.</p>`;
};
act("todoOpen", async (el) => {
  const cid = el.dataset.cid, c = await getClient(cid);
  const b = sheet(`Pendientes de ${(c.name || "").split(" ")[0]}`, `<label>Nuevo pendiente<input id="tdT" maxlength="200" autocomplete="off" enterkeyhint="done" placeholder="Ej: Mandarle la lista de compras"></label>
  <label class="ck"><input type="checkbox" id="tdU"> Es urgente (en rojo)</label>
  <button class="btn primary big" id="tdAdd" data-a="todoAdd" data-cid="${cid}">Agregar</button><div id="tdL" data-cid="${cid}">${todoRows(cid, c)}</div>`);
  const i = b.querySelector("#tdT"); i.focus(); i.onkeydown = (e) => { if (e.key === "Enter" && !e.isComposing) { e.preventDefault(); b.querySelector("#tdAdd").click(); } };
});
act("todoAdd", async (el) => {
  const i = $("#tdT"), u = $("#tdU"), raw = i.value.trim(), t = todoTxt(raw), urg = u.checked || raw.startsWith("!"); if (!t) { i.focus(); return toast("Escribe el pendiente"); }
  i.value = ""; u.checked = false; i.focus();
  // si ya estaba (o lo habías descartado con ✕) se vuelve a mostrar, sin repetirse
  try { await editTodo(el.dataset.cid, (T, D) => ({ todo: [...T.filter((x) => todoTxt(x) !== t), (urg ? "! " : "") + t], dismissed: D.filter((d) => d.t !== t) })); toast("Pendiente agregado ✓"); }
  catch (e) { console.error(e); if (i.isConnected && !i.value) { i.value = t; u.checked = urg; } toast("No se pudo guardar: " + (e.message || e), 4000); }
});
act("todoDone", async (el) => {
  const { cid, t } = el.dataset; el.disabled = true;
  try { await editTodo(cid, (T) => ({ todo: T.filter((x) => x !== t) })); toast("Pendiente listo ✓"); }
  catch (e) { console.error(e); el.disabled = false; toast("No se pudo guardar: " + (e.message || e), 4000); }
});

const TABS = [["resumen", "Resumen"], ["datos", "Datos y objetivos"], ["timeline", "Timeline semanal"], ["etapas", "Etapas"], ["grasa", "Pérdida de grasa"], ["entrenos", "Entrenamiento"], ["comida", "Alimentación"], ["plan", "Plan alimentación"], ["progreso", "Progreso"], ["checkins", "Check-in"]];
let CW = null; // semana que está viendo el coach
let PF = null; // último cliente precargado

// v1.119.0/1 (Joaquín: estilo "B1 · Carbón + Inter"): los títulos de tarjeta que partían con un emoji muestran un ícono de línea
// gris (como en la propuesta) en su lugar. Se hace sobre el HTML antes de pintar (sin parpadeo).
const OL = (d) => `<svg class="cti" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
const OLI = {
  peso: '<rect x="4" y="4" width="16" height="16" rx="3"/><path d="M9 9a4 4 0 0 1 6 0l-3 3"/>', foco: '<circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="4"/><circle cx="12" cy="12" r=".6"/>',
  chat: '<path d="M4 5h16v11H9l-5 4z"/>', video: '<rect x="3" y="6" width="13" height="12" rx="2"/><path d="m16 10 5-3v10l-5-3"/>', pesa: '<path d="M6 7v10M3 9v6M18 7v10M21 9v6M6 12h12"/>',
  nota: '<path d="M5 4h10l4 4v12H5z"/><path d="M9 12h6M9 16h4"/>', cal: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/>', check: '<circle cx="12" cy="12" r="9"/><path d="m8 12 3 3 5-6"/>',
  pill: '<rect x="3" y="9" width="18" height="6" rx="3" transform="rotate(-35 12 12)"/><path d="m9.5 8.5 5 7"/>', gift: '<rect x="3" y="8" width="18" height="13" rx="2"/><path d="M12 8v13M3 12h18M12 8c-2-4-6-4-6-1s6 1 6 1 6 2 6-1-4-3-6 1"/>',
  star: '<path d="m12 3 2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1L3.2 9.5l6.1-.9z"/>', comida: '<path d="M12 7c-2-3-7-2-7 3 0 5 4 11 7 11s7-6 7-11c0-5-5-6-7-3z"/><path d="M12 7c0-2 1-4 3-4"/>',
  agua: '<path d="M12 3c3.5 4.4 6 7.8 6 11a6 6 0 0 1-12 0c0-3.2 2.5-6.6 6-11z"/>', pasos: '<path d="M8 15c-2 0-3-2-3-5s1.5-6 3.5-6S11 6 11 9s-1 6-3 6zM16 20c-2 0-3-2-3-5s1.5-6 3.5-6S19 11 19 14s-1 6-3 6z"/>',
  sueno: '<path d="M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5z"/>', cardio: '<path d="M12 20s-8-4.6-8-10.4A4.4 4.4 0 0 1 12 7a4.4 4.4 0 0 1 8 2.6C20 15.4 12 20 12 20z"/>', fuego: '<path d="M12 3c1 4 6 5.5 6 11a6 6 0 0 1-12 0c0-3 1.5-4.5 3-5.5.2 2 1 3 2.5 3.4C11 8 11 5.5 12 3z"/>',
  chart: '<path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/>', escudo: '<path d="M12 3 5 6v6c0 4 3 7 7 9 4-2 7-5 7-9V6z"/>', mente: '<circle cx="12" cy="12" r="9"/><path d="M9 10h.01M15 10h.01M9 15c1.7 1.3 4.3 1.3 6 0"/>',
  foto: '<rect x="3" y="6" width="18" height="14" rx="2"/><circle cx="12" cy="13" r="3.5"/><path d="M8 6l1.5-2h5L16 6"/>', regla: '<path d="M3 17 17 3l4 4L7 21z"/><path d="m7 13 2 2M10 10l2 2M13 7l2 2"/>',
};
const EMO_ICON = { "⚖": "peso", "🎯": "foco", "💬": "chat", "🎥": "video", "📹": "video", "🧪": "check", "📝": "nota", "📅": "cal", "🗓": "cal", "💊": "pill", "🏋": "pesa", "🎁": "gift", "⭐": "star",
  "🍽": "comida", "🥗": "comida", "💧": "agua", "👣": "pasos", "🚶": "pasos", "😴": "sueno", "🌙": "sueno", "❤": "cardio", "💓": "cardio", "🔥": "fuego", "📈": "chart", "📊": "chart",
  "🧘": "mente", "🩺": "check", "📏": "regla", "📸": "foto", "🛟": "escudo", "🏆": "star", "🧠": "mente", "✍": "nota", "🛠": "check", "🔁": "cal" };
const EMO_RX = /(class="(?:card-t|card-tt)[^"]*"[^>]*>)\s*((?:\p{Extended_Pictographic}|\uFE0F|\u200D)+)\s*/gu;
export const decorateCoach = (html) => html.replace(EMO_RX, (m, open, emo) => `${open}${OL(OLI[EMO_ICON[emo.replace(/[\uFE0F\u200D]/g, "")]] || OLI.foco)}`);
export async function coachView() {
  window.IMA_VIEW_KEY = "";
  const [, sec, cid, tab, day] = S.route;
  const all0 = await db.list("clients"), clients = all0.filter((c) => !c.archived && c.id !== S.user?.uid).sort((a, b) => (a.name || "").localeCompare(b.name || ""));
  const me = all0.find((c) => c.id === S.user?.uid) || null; // v1.69: su propio registro aparece como cliente "Joacoach" (para ver sus estadísticas en el panel)
  const [ALL] = await Promise.all([allAlerts(clients), loadMatrix()]);
  S.coachAlerts = { clients, ALL }; watchPresence(clients);
  let main;
  if (sec === "c" && cid) main = await clientPanel(cid, tab || "resumen", ALL[cid], day);
  else if (sec === "lib") main = await library();
  else if (sec === "clientes") main = await overview(clients, ALL);
  else { await loadBackupInfo(); VIDT = (await db.get(VIDP).catch(() => null))?.items || []; main = hoyView(clients, ALL); }
  const nR = Object.values(ALL).reduce((t, v) => t + v.A.filter((a) => a.c === "r").length, 0), nY = Object.values(ALL).reduce((t, v) => t + v.A.filter((a) => a.c === "y").length, 0);
  // v1.117.0 (Joaquín: "no me has actualizado el panel con la vista nueva"): menú con íconos, arriba solo los clientes con
  // pendientes tuyos y el resto plegado en "Al día", por servicio. El cliente abierto siempre queda a la vista.
  const myPend = (c) => (ALL[c.id]?.A || []).filter((a) => a.c === "r" || a.c === "y").length;
  const withP = clients.filter((c) => myPend(c) && !c.paused).sort((a, b) => levelOf(ALL[b.id]?.A || []) === "r" ? 1 : levelOf(ALL[a.id]?.A || []) === "r" ? -1 : 0);
  // v1.120.1: clientes sin pendientes tuyos pero con algo que les toca a ellos (check-in sin enviar, pago vencido…) quedan a la vista
  const cliPend = (c) => (ALL[c.id]?.A?.cli || []).filter((a) => a.c === "r" || a.c === "y").length;
  const waitCl = clients.filter((c) => !withP.includes(c) && !c.paused && cliPend(c));
  const okCl = clients.filter((c) => !withP.includes(c) && !waitCl.includes(c));
  const cLink = (c) => `<a href="#coach/c/${c.id}/${tab || "resumen"}" class="sub ${cid === c.id ? "on" : ""}">${lvDuo(ALL[c.id]?.A || [])}<span class="sn">${esc(c.name || "Sin nombre")}</span>${myPend(c) ? `<small class="sc">${myPend(c)}</small>` : ""}</a>`;
  const nHoy = clients.filter((c) => !c.paused).reduce((t, c) => t + (ALL[c.id]?.A || []).filter((a) => a.c !== "i").length, 0);
  return `<aside class="side"><div class="brand"><img src="icons/logo.png?v=ima2" class="logo-sm" alt=""><span class="bt"><b>IMA</b><small>Panel coach</small></span><button class="icon-btn bell ${nR ? "ring" : ""}" data-a="coachBell" title="Pendientes">${I.bell}${nR + nY ? `<i class="bdg ${nR ? "" : "y"}">${nR + nY}</i>` : ""}</button><button class="icon-btn mmenu" data-a="mMenu" title="Más opciones">☰</button></div>
  <a href="#coach" class="nav ${!sec || sec === "hoy" ? "on" : ""}">${I.home}<span>Hoy</span>${nHoy ? `<i class="sbdg">${nHoy}</i>` : ""}</a>
  <a href="#coach/clientes" class="nav ${sec === "clientes" ? "on" : ""}">${I.users || I.menu}<span>Clientes</span><small class="sc">${clients.length}</small></a>
  ${/* v1.127.0 (vista previa aprobada por Joaquín el 27-dic): todos los clientes a la vista por servicio; el punto partido dice si tiene algo tuyo (izq.) o del cliente (der.) */ SERVICE_GROUPS.map(([k]) => { const g = clients.filter((c) => (c.service || "") === k); return g.length ? `<div class="side-g">${{ completa: "Coaching 1 a 1", entrenamiento: "Solo entrenamiento", nutricion: "Solo nutrición" }[k] || "Sin definir"}</div>${g.map(cLink).join("")}` : ""; }).join("")}
  ${me ? `<div class="side-g">Yo</div><a href="#coach/c/${me.id}/${tab || "resumen"}" class="sub ${cid === me.id ? "on" : ""}"><span class="lv me"></span>Joacoach</a>` : ""}
  ${(() => { const ar = all0.filter((c) => c.archived && c.id !== S.user?.uid).sort((a, b) => (a.name || "").localeCompare(b.name || "")); // v1.81.5: archivados, plegados al final
    return ar.length ? `<details class="side-arch" ${ar.some((c) => c.id === cid) ? "open" : ""}><summary class="side-g">Archivados (${ar.length})</summary>${ar.map((c) => `<a href="#coach/c/${c.id}/resumen" class="sub ${cid === c.id ? "on" : ""}"><span class="lv arch"></span>${esc(c.name || "Sin nombre")}</a>`).join("")}</details>` : ""; })()}
  <a href="#coach/lib" class="nav ${sec === "lib" ? "on" : ""}">${I.dumbbell}<span>Biblioteca</span></a>
  <div class="side-more">
  <button class="btn small" data-a="asClient">Mi registro (vista cliente)</button>
  <button class="btn small" data-a="newClient">＋ Nuevo cliente</button>
  <button class="btn ghost small" data-a="importOpen">Importar clientes</button>
  <button class="btn ghost small" data-a="bkOpen">🛟 Respaldo</button>
  <div class="grow"></div>
  <button class="btn ghost small" data-a="theme" data-v="${(LS.get("theme") || "dark") === "dark" ? "light" : "dark"}">Tema ${(LS.get("theme") || "dark") === "dark" ? "claro" : "oscuro"}</button>
  <button class="btn ghost small" data-a="logout">Cerrar sesión</button>${DEMO ? `<small class="muted">MODO DEMO</small>` : ""}<p class="ver">v${CONFIG.appVersion}</p></div></aside>
  <section class="cpanel">${main}</section>`;
}

// ================================================================ HOY (v1.71, idea de tracked.gg): todo lo pendiente de todos los clientes en una bandeja,
// primero lo urgente. Al abrir uno queda una barra "Listo y siguiente" en la ficha para pasar al próximo sin volver.
let HOYQ = null; // { items: [{cid, tab, t, c}], i }
function hoyItems(clients, ALL) {
  const it = [];
  for (const c of clients) { if (c.paused) continue; for (const a of ALL[c.id]?.A || []) if (a.c !== "i") it.push({ cid: c.id, name: c.name || "", tab: a.tab || "datos", t: a.t, c: a.c }); }
  return it.sort((a, b) => (a.c === b.c ? a.name.localeCompare(b.name) : a.c === "r" ? -1 : 1));
}
function hoyView(clients, ALL) {
  const items = hoyItems(clients, ALL), byC = new Map();
  for (const x of items) { if (!byC.has(x.cid)) byC.set(x.cid, []); byC.get(x.cid).push(x); }
  const nR = items.filter((x) => x.c === "r").length, paused = clients.filter((c) => c.paused);
  const hr = new Date().getHours(), hi = hr < 12 ? "Buenos días" : hr < 20 ? "Buenas tardes" : "Buenas noches";
  return `${backupNote()}<div class="row between"><div><h1>${hi}, Joaco</h1><p class="muted">${fmtDate(ymd(), true)} · ${items.length ? `${items.length} cosa${items.length > 1 ? "s" : ""} por resolver${nR ? `, <b class="r">${nR} urgente${nR > 1 ? "s" : ""}</b>` : ""}` : "todo al día ✓"}</p></div>
  ${items.length ? `<button class="btn primary" data-a="hoyGo" data-i="0">Empezar: listo y siguiente</button>` : ""}</div>
  ${ciTodayCard(clients)}
  ${(() => { const L = clients.filter((c) => !c.paused && !c.example); return L.length ? `<div class="pvquick"><span class="muted small">👁 Ver como cliente:</span>${L.map((c) => `<button class="chip" data-a="previewClient" data-id="${c.id}">${esc((c.name || "").split(" ")[0])}</button>`).join("")}</div>` : ""; })()}
  <div class="hoycols"><div class="hoyl">${items.length ? `<div class="side-g hoyh">Pendientes</div><div class="hoygrid">${[...byC.entries()].map(([cid, xs]) => { const c = clients.find((y) => y.id === cid) || {}; return `<div class="card hoyc ${xs.some((x) => x.c === "r") ? "urg" : ""}"><div class="row between"><a class="row hoyn" href="#coach/c/${cid}/resumen">${avatar(c)}<span><b>${esc(c.name || "")}</b><small class="muted">${esc(SERVICES[c.service] || "")}${c.startDate ? ` · semana ${weekInfo(c, ymd()).n}` : ""}</small></span></a><span class="row gap"><button class="btn tiny ghost" data-a="previewClient" data-id="${cid}" title="Ver como cliente">👁</button></span></div>${cMeta(c, ALL[cid]?.x)}
    ${xs.map((x) => `<div class="hoyrow"><button class="hoyi ${x.c}" data-a="hoyGo" data-i="${items.indexOf(x)}"><span class="dot"></span><span>${esc(x.t)}</span>›</button>${pdx(cid, x.t)}</div>`).join("")}</div>`; }).join("")}</div>`
    : `<div class="card center pad"><div class="big">🎉</div><p>No hay nada pendiente. Buen momento para revisar planes o grabar contenido.</p></div>`}</div>
  <div class="hoyr">${waitCard(clients, ALL)}${ayerCard(clients, ALL)}${videoCard()}</div></div>
  ${paused.length ? `<p class="muted small">En pausa (sin pendientes ni check-ins): ${paused.map((c) => esc(c.name)).join(", ")}</p>` : ""}
  <p class="muted small">Toca un pendiente: se abre donde se resuelve y arriba te queda "Siguiente →" para pasar al próximo sin volver aquí. La tabla de todos tus clientes está en <a href="#coach/clientes"><b>Clientes</b></a>.</p>`;
}
// v1.131.0 (Joaquín): checklist de videos de ejecución pendientes. Vive en private/_videos (solo el coach lo lee).
// Se marca solo cuando la app ya tiene el video de ese nombre; también se puede marcar a mano.
const VIDP = "private/_videos";
let VIDT = [];
// v1.136.2: ya grabados (29-dic), falta subirlos. Los que no estaban en la lista se muestran igual.
const GRAB = ["Pendulum Squat", "Hack Squat", "V Squat", "Sentadilla en Smith Foco Cuádriceps", "Sissy Squat en Hack Squat", "Curl Predicador con Barra Z en Banco Scott", "Curl Predicador Bilateral en Máquina", "Curl de Bíceps Bilateral en Polea Agarre Prono de Frente", "Curl Martillo Bilateral en Polea", "Curl Alternado con Supinación Sentado", "Jalón a Pecho Agarre Neutro", "Press de Pecho Acostado en Máquina con Agarre Neutro", "Press de Pecho en Máquina Acostado", "Press Plano con Mancuernas", "Press Inclinado con Mancuernas", "RDL con Barra", "Sentadilla Búlgara Foco Gluteo en Smith", "Abducción de Cadera en Máquina Sentado"];
const vidAll = (L) => [...L.map((x) => (GRAB.includes(x.n) ? { ...x, rec: true } : x)), ...GRAB.filter((n) => !L.some((x) => x.n === n)).map((n) => ({ n, g: "Grabar", done: false, rec: true }))];
const vidDone = (x) => x.done || !!ownVideo(x.n);
function videoCard() {
  const V = vidAll(VIDT);
  // v1.136.1: `rec` = ya grabado, falta subirlo
  const REC = "Grabado, falta subir", gOf = (x) => (x.rec && !vidDone(x) ? REC : x.g), left = V.filter((x) => !vidDone(x)).length, up = V.filter((x) => gOf(x) === REC).length;
  const groups = [...new Set(V.map(gOf))].sort((a, b) => (b === REC) - (a === REC));
  return `<details class="card" id="vidTodo"><summary class="card-t">🎥 Videos pendientes${V.length ? ` <small>· ${left} de ${V.length}${up ? ` · ${up} por subir` : ""}</small>` : ""}</summary>
  ${groups.map((g) => `<div class="side-g">${esc(g)}</div>${V.map((x) => gOf(x) !== g ? "" : `<label class="chk" style="display:flex;gap:8px;margin:6px 0"><input type="checkbox" ${vidDone(x) ? "checked" : ""} data-a-change="vidTick" data-n="${esc(x.n)}"><span${vidDone(x) ? ' class="muted" style="text-decoration:line-through"' : ""}>${esc(x.n)}</span></label>`).join("")}`).join("")}
  <div class="row gap mt"><input id="vidNew" placeholder="Agregar ejercicio por grabar"><button class="btn" data-a="vidAdd">＋</button></div></details>`;
}
const vidSave = async (fn) => { const items = fn((await db.get(VIDP))?.items || []); await db.set(VIDP, { items }, false); VIDT = items; refresh(); };
act("vidTick", (el) => vidSave((L) => vidAll(L).map((x) => (x.n === el.dataset.n ? { ...x, done: el.checked } : x))));
act("vidAdd", () => { const n = $("#vidNew")?.value.trim(); if (!n) return; return vidSave((L) => (L.some((x) => x.n === n) ? L : [...L, { n, g: "Grabar", done: false }])); });
// v1.120.1 (Joaquín: "no me aparece que mis clientes tengan pendiente enviar sus check-in"): lo que depende de cada cliente
// (check-in sin enviar, pago vencido, entrenos atrasados…). No suma a tus pendientes, pero queda a la vista en Hoy. Check-ins primero.
function waitCard(clients, ALL) {
  const rows = clients.filter((c) => !c.paused && !c.example).map((c) => ({ c, C: (ALL[c.id]?.A?.cli || []).filter((a) => a.c !== "i").sort((a, b) => (/check-in/i.test(b.t) ? 1 : 0) - (/check-in/i.test(a.t) ? 1 : 0)) })).filter((r) => r.C.length);
  if (!rows.length) return "";
  const nCi = rows.filter((r) => r.C.some((a) => /check-in/i.test(a.t))).length;
  return `<div class="card waitc"><div class="card-t">Le toca a tus clientes${nCi ? ` <small>· ${nCi} check-in${nCi > 1 ? "s" : ""} sin enviar</small>` : ""}</div>${rows.map(({ c, C }) => `<div class="waitr"><a href="#coach/c/${c.id}/resumen"><b>${esc((c.name || "").split(" ")[0])}</b></a><span>${C.map((a) => `<a class="pend ${a.c}" href="#coach/c/${c.id}/${a.tab}"><span class="dot"></span>${esc(a.t)}</a>`).join("")}</span></div>`).join("")}</div>`;
}
// v1.72 (punto 9): una línea por cliente con lo de AYER, para ver de un vistazo a quién escribirle. No crea pendientes ni avisos.
// v1.120.0 (Joaquín: "que todo tenga ese estilo", propuesta Final 1 · Hoy): tarjeta "Ayer en resumen" con 3 casillas por cliente
// (comida · entreno · pesaje): ✓ si lo registró, ··· si no. El detalle (kcal, rutina, kg, pasos, sueño) queda en el tooltip.
function ayerCard(clients, ALL) {
  const y = addDays(ymd(), -1), ck = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m5 12 5 5 9-10"/></svg>`, no = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><circle cx="5" cy="12" r="1.2"/><circle cx="12" cy="12" r="1.2"/><circle cx="19" cy="12" r="1.2"/></svg>`;
  const box = (ok, t, na) => na ? `<span class="ayb na" title="${esc(t)}">–</span>` : `<span class="ayb ${ok ? "ok" : ""}" title="${esc(t)}">${ok ? ck : no}</span>`;
  const rows = clients.filter((c) => !c.paused && !c.example && (ALL[c.id]?.x?.access?.ok)).map((c0) => {
    const x = ALL[c0.id]?.x || {}, d = x.days?.[y] || {}, c = applyStage(c0, y), t = dayTotals(d), food = hasFood(d);
    const ses = (x.sessions || []).filter((s) => s.date === y && s.status === "fin"), sl = sleepHours(d.sleep);
    const at = x.presence?.at, ci = c0.checkinDay != null && c0.checkinDay !== "";
    const extra = [d.steps ? `${(+d.steps).toLocaleString("es-CL")} pasos` : "", sl != null ? `durmió ${String(Math.round(sl * 10) / 10).replace(".", ",")} h` : ""].filter(Boolean).join(" · ");
    return `<a class="aygrid ayrow" href="#coach/c/${c0.id}/resumen"><div><b>${esc(c0.name || "")}</b><small><span class="lastopen ${lastOpenCls(at)}">${at ? "conectado " + lastOpenTxt(at) : "sin registro de conexión"}</span>${ci ? ` · ${ciIsToday(c0) ? '<b class="cihoy">check-in hoy</b>' : "check-in " + checkinDayTxt(c0).toLowerCase()}` : ""}</small></div>
      ${box(food, food ? `Comida: ${Math.round(t.kcal).toLocaleString("es-CL")}${c.kcal ? ` / ${(+c.kcal).toLocaleString("es-CL")}` : ""} kcal${extra ? " · " + extra : ""}` : "Sin comida registrada", c0.service === "entrenamiento")}
      ${box(ses.length, ses.length ? "Entrenó: " + ses.map((s) => s.routineName).join(", ") : "No registró entrenamiento", c0.service === "nutricion")}
      ${box(!!d.weight, d.weight ? `Peso: ${String(d.weight).replace(".", ",")} kg` : "Sin pesaje")}</a>`;
  });
  const ic = (k, t) => `<span class="ayh" title="${t}">${({ food: '<path d="M12 7c-2-3-7-2-7 3 0 5 4 11 7 11s7-6 7-11c0-5-5-6-7-3z"/><path d="M12 7c0-2 1-4 3-4"/>', tr: '<path d="M6 7v10M3 9v6M18 7v10M21 9v6M6 12h12"/>', w: '<rect x="4" y="4" width="16" height="16" rx="3"/><path d="M9 9a4 4 0 0 1 6 0l-3 3"/>' })[k].replace(/^/, '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">') + "</svg>"}</span>`;
  return rows.length ? `<div class="card ayer2"><div class="aygrid ayth"><div class="card-t">Ayer en resumen <small>· ${fmtDate(y, true)}</small></div>${ic("food", "Comida")}${ic("tr", "Entreno")}${ic("w", "Pesaje")}</div>${rows.join("")}</div>` : "";
}
// v1.91.0 (Joaquín): en Hoy, la última conexión a la app y el día de check-in de cada cliente; el día se pinta cuando es hoy.
const ciIsToday = (c) => c.checkinDay != null && c.checkinDay !== "" && +c.checkinDay === new Date().getDay();
function cMeta(c, x) {
  const at = x?.presence?.at, ci = c.checkinDay != null && c.checkinDay !== "";
  return `<span class="cmeta"><span class="lastopen ${lastOpenCls(at)}" title="${at ? `Abrió la app por última vez · ${esc(x.presence.ua || "")} · v${esc(x.presence.ver || "?")}` : "Aún no hay registro de cuándo abrió la app"}">📱 ${at ? lastOpenTxt(at) : "—"}</span>${ci ? `<span class="cidia ${ciIsToday(c) ? "on" : ""}" title="Día de check-in">${ciIsToday(c) ? "📋 Check-in HOY" : `📋 ${checkinDayTxt(c)}`}</span>` : ""}</span>`;
}
function ciTodayCard(clients) {
  const L = clients.filter((c) => !c.paused && !c.example && ciIsToday(c));
  return L.length ? `<div class="citoday">📋 <b>Hoy es día de check-in de:</b> ${L.map((c) => `<a class="chip" href="#coach/c/${c.id}/checkins">${esc((c.name || "").split(" ")[0])}</a>`).join("")}</div>` : "";
}
act("hoyGo", (el) => { const { clients, ALL } = S.coachAlerts || {}; const items = hoyItems(clients || [], ALL || {}); const i = +el.dataset.i; if (!items[i]) return; HOYQ = { items, i }; location.hash = `#coach/c/${items[i].cid}/${items[i].tab}`; });
// v1.105: "Listo · siguiente" vuelve a mirar los pendientes de ESE cliente antes de pasar (lo resuelto ya no vuelve a salir y lo nuevo se suma al final),
// y la barra muestra cuántos quedan de verdad en vez de un número fijo de cuando entraste.
const hoyKey = (x) => `${x.cid}|${x.tab}|${x.t}`;
const hoyNextFn = async () => {
  if (!HOYQ) return; const cur = HOYQ.items[HOYQ.i]; const { clients } = S.coachAlerts || {};
  resetAlerts(cur.cid); const ALL = await allAlerts(clients || []); S.coachAlerts = { clients, ALL };
  const pos = (x) => { const k = HOYQ.items.findIndex((y) => hoyKey(y) === hoyKey(x)); return k < 0 ? 1e6 : k; };
  const rest = hoyItems(clients || [], ALL).filter((x) => !(x.cid === cur.cid && x.tab === cur.tab)).sort((a, b) => pos(a) - pos(b));
  const next = rest.find((x) => pos(x) > HOYQ.i) || rest[0];
  if (!next) { HOYQ = null; toast("¡Listo! No quedan pendientes en la lista 🎉"); location.hash = "#coach"; return; }
  HOYQ = { items: rest, i: rest.indexOf(next) }; location.hash = `#coach/c/${next.cid}/${next.tab}`;
};
act("hoyNext", hoyNextFn);
act("hoyDis", async () => { if (!HOYQ) return; const x = HOYQ.items[HOYQ.i]; await setDismissed(x.cid, (L) => [...L.filter((d) => d.t !== x.t), { t: x.t, at: ymd() }]); toast("Pendiente descartado"); return hoyNextFn(); });
act("hoyExit", () => { HOYQ = null; location.hash = "#coach"; });
const hoyBar = (cid) => {
  if (!HOYQ || HOYQ.items[HOYQ.i]?.cid !== cid) return ""; const x = HOYQ.items[HOYQ.i];
  const live = hoyItems(S.coachAlerts?.clients || [], S.coachAlerts?.ALL || {}), done = !live.some((y) => hoyKey(y) === hoyKey(x)), left = live.filter((y) => hoyKey(y) !== hoyKey(x)).length;
  return `<div class="hoybar"><span><b>Hoy · ${left ? `quedan ${left} más` : "es el último"}</b> · ${done ? `<span class="g">✓ ${esc(x.t)}</span>` : esc(x.t)}</span><span class="row gap"><button class="btn small ghost" data-a="hoyExit">Volver a Hoy</button>${done ? "" : `<button class="btn small ghost" data-a="hoyDis" title="Ya no aplica: se descarta y pasas al siguiente">Descartar</button>`}<button class="btn small primary" data-a="hoyNext">Listo · siguiente →</button></span></div>`;
};

// ================================================================ RESUMEN GENERAL
act("coachBell", () => {
  const { clients, ALL } = S.coachAlerts || { clients: [], ALL: {} };
  const rows = clients.map((c) => ({ c, A: (ALL[c.id]?.A || []).filter((a) => a.c !== "i") })).filter((r) => r.A.length).sort((a, b) => b.A.filter((x) => x.c === "r").length - a.A.filter((x) => x.c === "r").length);
  sheet("Pendientes", rows.length ? rows.map(({ c, A }) => `<div class="bell-c"><a href="#coach/c/${c.id}/resumen" data-a="closeSheet"><b>${esc(c.name)}</b></a>${A.map((a) => `<a class="pend ${a.c}" href="#coach/c/${c.id}/${a.tab}" data-a="closeSheet"><span class="dot"></span>${esc(a.t)}</a>`).join("")}</div>`).join("") : `<p class="muted center">Todo al día ✓</p>`);
});
async function overview(clients, ALL) {
  const today = ymd();
  const rows = clients.map((c) => {
    const { x, A } = ALL[c.id] || { x: { routines: [], sessions: [], days: {}, checkins: [] }, A: [] };
    const w = c.startDate ? weekInfo(c, today) : null;
    const plan = w ? weekPlan(c, x.routines, x.sessions) : null;
    const F = w ? regSoFar(c, w, x.days || {}, hasFood, today) : { k: 0, n: 0 }, W = w ? regSoFar(c, w, x.days || {}, (d) => d.weight, today) : { k: 0, n: 0 };
    const foodDays = F, wDays = W;
    const lastCi = [...x.checkins].sort((a, b) => b.id.localeCompare(a.id))[0];
    return { c, x, A, w, plan, foodDays, wDays, lastCi, lv: levelOf(A) };
  }).sort((a, b) => "ryg".indexOf(a.lv) - "ryg".indexOf(b.lv) || a.c.name.localeCompare(b.c.name));
  const nR = rows.filter((r) => r.lv === "r").length, nY = rows.filter((r) => r.lv === "y").length;
  const active = (r) => r.x.access?.ok || r.c.example;
  // v1.119.3 (Joaquín: "haz que se parezca a ese" → propuesta "Final 1 · Clientes"): filas compactas en una sola tarjeta, buscador,
  // KPIs con punto de color y cifra condensada, "Semana · etapa" juntas, cifras de la semana sin calificar y columna Estado.
  const SVC_SHORT = { completa: "1 a 1", entrenamiento: "Solo entrenamiento", nutricion: "Solo nutrición" };
  const num = (v, t = "") => `<span class="ovn" ${t ? `title="${esc(t)}"` : ""}>${v}</span>`;
  // v1.120.1: además de lo tuyo, lo que le toca al cliente (check-in sin enviar, pago vencido…) en una 2ª insignia
  const estado = (A, cid) => { const r = A.filter((a) => a.c === "r").length, y = A.filter((a) => a.c === "y").length, C = (A.cli || []).filter((a) => a.c !== "i");
    const b = r ? `<span class="badge r">${r} urgente${r > 1 ? "s" : ""}</span>` : y ? `<span class="badge y">${y} pendiente${y > 1 ? "s" : ""}</span>` : `<span class="badge g">Al día</span>`;
    const bc = C.length ? ` <span class="badge ${C.some((a) => a.c === "r") ? "r" : "y"} ovcli" title="Le toca al cliente">Cliente: ${C.length}</span>` : "";
    return A.length || C.length ? `<details class="pdrop ovst" ${OPEN_P.has(cid) ? "open" : ""} data-cid="${cid}"><summary data-a="pdTog" data-cid="${cid}">${b}${bc}</summary><div class="pdlist">${A.map((a) => chip(a, cid)).join(" ")}${C.length ? `<div class="clibar"><span class="clil">Le toca al cliente:</span>${C.map((a) => `<a class="badge ${a.c}" href="#coach/c/${cid}/${a.tab}">${esc(a.t)}</a>`).join(" ")}</div>` : ""}</div></details>` : b; };
  return `<div class="row between ovhead"><h1>Clientes</h1><div class="row gap"><label class="ovsearch">${I.search || '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg>'}<input aria-label="Buscar cliente" placeholder="Buscar cliente…" data-a-input="ovSearch"></label><button class="btn" data-a="annOpen">Aviso a clientes</button><button class="btn ghost small" data-a="exampleClient" title="Crear un cliente de ejemplo para probar">Cliente de ejemplo</button></div></div>
  <div class="ov-sum"><div class="ov kpi" style="--kc:var(--r)"><i class="kd"></i><div><b>${nR}</b><span>con algo urgente</span></div></div><div class="ov kpi" style="--kc:var(--y)"><i class="kd"></i><div><b>${nY}</b><span>con pendientes</span></div></div><div class="ov kpi" style="--kc:var(--g)"><i class="kd"></i><div><b>${rows.length - nR - nY}</b><span>al día</span></div></div><div class="ov kpi" style="--kc:var(--muted)"><i class="kd"></i><div><b>${rows.filter(active).length}/${rows.length}</b><span>usan la app</span></div></div></div>
  <div class="card ovcard"><div class="ovgrid ovth"><span></span><span>Cliente</span><span>Semana · etapa</span><span>Check-in</span><span class="c">Entrenos</span><span class="c">Comida</span><span class="c">Pesajes</span><span class="rt">Estado</span></div>
  ${rows.map(({ c, x, A, w, plan, foodDays, wDays, lastCi }) => { const act_ = active({ x, c }), t = act_ && plan && plan.total ? trainSoFar(plan, today) : null;
    return `<div class="ovgrid ovrow" data-name="${esc((c.name || "").toLowerCase())}"><a class="ovlink" href="#coach/c/${c.id}/resumen" aria-label="${esc(c.name)}"></a>${avatar(c)}
    <div class="ovname"><b>${esc(c.name)}</b>${c.example ? ' <span class="badge">ejemplo</span>' : ""}<small>${c.service ? esc(SVC_SHORT[c.service] || SERVICES[c.service]) : '<span class="r">Definir asesoría</span>'}${x.access?.ok ? ` · <span class="lastopen ${lastOpenCls(x.presence?.at)}" title="Última vez que abrió la app">${x.presence?.at ? lastOpenTxt(x.presence.at) : "sin registro"}</span>` : c.email ? " · sin acceso aún" : " · sin correo"}</small></div>
    <div class="ovsem">${w ? `Semana ${w.n}${applyStage(c).phase ? ` · ${esc(applyStage(c).phase)}` : ""}` : "—"}</div>
    <div class="ovci ${ciIsToday(c) ? "hoy" : ""}">${ciIsToday(c) ? "Hoy" : checkinDayTxt(c)}${lastCi ? `<small>últ. sem. ${+lastCi.id.slice(1)}</small>` : ""}</div>
    <div class="c">${t ? num(`${t.done}/${t.due}`, `Hechos / los que le correspondían hasta hoy (de ${t.total} en la semana)`) : num("—")}</div>
    <div class="c">${act_ && c.service !== "entrenamiento" ? (foodDays.n ? num(`${foodDays.k}/${foodDays.n}`, "Días con comida registrada / días que van de su semana") : '<small class="muted">recién parte</small>') : num("—")}</div>
    <div class="c">${act_ ? (wDays.n ? num(`${wDays.k}/${wDays.n}`, "Días con peso / días que van de su semana") : '<small class="muted">recién parte</small>') : num("—")}</div>
    <div class="rt ovstc">${estado(A, c.id)}<button class="ovadd" data-a="todoOpen" data-cid="${c.id}" title="Agregar un pendiente" aria-label="Agregar un pendiente a ${esc(c.name)}">＋</button></div></div>`; }).join("") || `<p class="muted">Aún no tienes clientes. Crea uno con “＋ Nuevo cliente” o usa “Importar clientes”.</p>`}</div>
  <p class="muted small">Cifras de la semana de cada cliente hasta hoy. Estado = pendientes tuyos (rojo urgente, amarillo pendiente) y, aparte, lo que le toca al cliente (check-in sin enviar, pago vencido…); toca el estado para verlos y uno para ir directo a resolverlo. Con ＋ le anotas un pendiente sin entrar a su ficha.</p>
  ${bizCard(clients.filter((c) => !c.example), rows)}
  ${oldVidsCard(rows)}`;
}

// ---------- Resumen del negocio (v1.65): clientes por servicio, altas y términos, pagos e ingresos.
// Ingresos: valor de cada pago (client.fee) y su período (payEvery). Cobrado = registro de "✓ Pagó" (client.payLog) del mes.
let BIZ_OPEN = false;
// v1.67.9 (Joaquín): las retros en video se borran de Drive pasadas 4 semanas, para no llenar los 15 GB gratis.
// Solo las que subió la app (permiso drive.file); al borrar, la retro sigue en la app del cliente pero sin video.
const OLD_MS = 28 * 86400000;
const oldVids = (rows) => rows.flatMap(({ c, x }) => (x.feedbacks || []).filter((f) => f.videoUrl && driveFileId(f.videoUrl) && f.at && Date.now() - f.at > OLD_MS).map((f) => ({ cid: c.id, name: c.name, f })));
let OLDV = [];
function oldVidsCard(rows) {
  OLDV = oldVids(rows); if (!OLDV.length) return "";
  return `<div class="card warnn"><div class="row between"><span>🗑 <b>${OLDV.length} video${OLDV.length === 1 ? "" : "s"} de retro con más de 4 semanas</b> en tu Drive <small class="muted">(${[...new Set(OLDV.map((v) => v.name))].map(esc).join(", ")})</small></span><button class="btn small" data-a="vidPurge">Borrar de Drive</button></div><p class="small muted">Liberas espacio en tu Drive. La retro sigue en su app (resumen, mensaje y foco), pero ya sin el video.</p></div>`;
}
act("vidPurge", async (el) => {
  if (!OLDV.length || !(await confirmBox(`¿Borrar ${OLDV.length} video(s) de más de 4 semanas de tu Drive? No se pueden recuperar.`, "Borrar"))) return;
  el.disabled = true; let ok = 0;
  for (const v of OLDV) {
    try { await deleteFromDrive(driveFileId(v.f.videoUrl)); await db.set(`clients/${v.cid}/feedbacks/${v.f.id}`, { videoUrl: "", cues: null, videoDeleted: Date.now() });
      const c = await getClient(v.cid); if (c.feedback?.week === v.f.id && c.feedback.videoUrl) await db.set("clients/" + v.cid, { feedback: { ...c.feedback, videoUrl: "", cues: null } }); ok++; }
    catch (e) { toast("No se pudo borrar uno: " + e.message, 4000); }
  }
  toast(`Listo: ${ok} video(s) borrados de tu Drive`); resetAlerts(); refresh();
});
const clp = (n) => "$" + Math.round(n || 0).toLocaleString("es-CL");
function bizCard(cl, rows) {
  const today = ymd(), mo = today.slice(0, 7), actv = cl.filter((c) => !c.endDate || c.endDate >= today);
  const bySvc = Object.entries(SERVICES).map(([k, l]) => [l, actv.filter((c) => (c.service || "completa") === k).length]);
  const nuevos = actv.filter((c) => (c.startDate || "").startsWith(mo)).length, terminan = actv.filter((c) => c.endDate && c.endDate <= addDays(today, 14));
  const monthly = sum(actv, (c) => (+c.fee || 0) * (30 / (+c.payEvery || 30))), sinValor = actv.filter((c) => c.payDate && !+c.fee).length;
  const cobrado = sum(cl.flatMap((c) => (c.payLog || []).filter((p) => ymd(new Date(p.at)).startsWith(mo))), (p) => p.amount);
  const porCobrar = actv.filter((c) => c.payDate && (c.payDate.startsWith(mo) || c.payDate < today)), vencidos = actv.filter((c) => payState(c) === "vencido");
  const renov = actv.filter((c) => (c.payLog || []).length >= 2).length, conPago = actv.filter((c) => c.payDate || (c.payLog || []).length).length;
  const apps = rows.filter((r) => r.x.access?.ok).length;
  return `<details class="card-d biz" ${BIZ_OPEN ? "open" : ""}><summary class="card-t" data-a="bizTgl">Resumen del negocio <small class="muted">${actv.length} activos · ${clp(monthly)}/mes estimado${vencidos.length ? ` · <span class="red">${vencidos.length} pago${vencidos.length > 1 ? "s" : ""} vencido${vencidos.length > 1 ? "s" : ""}</span>` : ""}</small></summary>
  <div class="bizg">
    <div><small>Clientes activos</small><b>${actv.length}</b><span>${bySvc.map(([l, n]) => `${l} ${n}`).join(" · ")}</span></div>
    <div><small>Usan la app</small><b>${apps}/${actv.length}</b><span>con acceso dado</span></div>
    <div><small>Nuevos este mes</small><b>${nuevos}</b><span>${terminan.length ? `terminan pronto: ${terminan.map((c) => esc((c.name || "").split(" ")[0])).join(", ")}` : "nadie termina en 14 días"}</span></div>
    <div><small>Ingreso mensual estimado</small><b>${clp(monthly)}</b><span>${sinValor ? `${sinValor} cliente${sinValor > 1 ? "s" : ""} sin valor de pago (en Datos)` : "según el valor y período de cada uno"}</span></div>
    <div><small>Cobrado este mes</small><b>${clp(cobrado)}</b><span>con “✓ Pagó”</span></div>
    <div><small>Por cobrar este mes</small><b>${clp(sum(porCobrar, (c) => +c.fee || 0))}</b><span>${porCobrar.length} pago${porCobrar.length === 1 ? "" : "s"}${vencidos.length ? ` · <b class="red">${vencidos.map((c) => esc((c.name || "").split(" ")[0])).join(", ")} vencido</b>` : ""}</span></div>
    <div><small>Renovaron</small><b>${renov}/${conPago}</b><span>pagaron más de una vez (desde que se registra en la app)</span></div>
  </div></details>`;
}
act("bizTgl", (el) => { BIZ_OPEN = !el.parentElement.open; });
// ---------- Aviso a clientes (v1.65): library/announcements = { items: [{ id, text, svc: [...], from, until, push, at }] }.
// Le aparece en el inicio a los de esos servicios entre from y until (lo puede cerrar). Con push, el reloj de avisos manda una notificación.
act("annOpen", async () => {
  const L = (await db.get("library/announcements"))?.items || [], today = ymd();
  sheet("📣 Aviso a clientes", `<label>Mensaje<textarea id="anT" rows="4" placeholder="Ej: Esta semana no hay check-in por el feriado del lunes. Nos vemos el próximo 💪"></textarea></label>
  <div class="row gap small">Para: ${Object.entries(SERVICES).map(([k, l]) => `<label class="ck"><input type="checkbox" class="anS" value="${k}" checked> ${l}</label>`).join("")}</div>
  <div class="grid2"><label>Desde<input type="date" id="anF" value="${today}"></label><label>Hasta<input type="date" id="anU" value="${addDays(today, 6)}"></label></div>
  <label class="ck small"><input type="checkbox" id="anP" checked> Mandar también una notificación al celular (a los que tienen avisos activados)</label>
  <button class="btn primary big" data-a="annSave">Publicar aviso</button>
  ${L.length ? `<div class="shop-g mt">Avisos</div>${[...L].sort((a, b) => b.at - a.at).map((a) => `<div class="li row between"><span class="small"><b>${a.until < today ? '<span class="muted">terminado</span>' : a.from > today ? "programado" : '<span class="badge g">activo</span>'}</b> ${esc(a.text.slice(0, 90))}${a.text.length > 90 ? "…" : ""}<br><span class="muted">${a.svc.map((k) => SERVICES[k]).join(", ")} · ${fmtDate(a.from)} – ${fmtDate(a.until)}${a.push ? " · 🔔" : ""}</span></span><button class="icon-btn" data-a="annDel" data-id="${a.id}" title="Borrar">✕</button></div>`).join("")}` : ""}`);
});
act("annSave", async () => {
  const text = $("#anT").value.trim(), svc = $$(".anS").filter((x) => x.checked).map((x) => x.value), from = $("#anF").value, until = $("#anU").value;
  if (!text) return toast("Escribe el mensaje"); if (!svc.length) return toast("Elige al menos un tipo de asesoría"); if (!from || !until || until < from) return toast("Revisa las fechas");
  const L = (await db.get("library/announcements"))?.items || [];
  await db.set("library/announcements", { items: [...L.filter((a) => a.until >= addDays(ymd(), -60)), { id: uid(), text, svc, from, until, push: $("#anP").checked, at: Date.now() }] }, false);
  closeSheet(); toast("Aviso publicado ✓");
});
act("annDel", async (el) => { if (!(await confirmBox("¿Borrar este aviso? Deja de aparecerle a los clientes.", "Borrar"))) return; const L = (await db.get("library/announcements"))?.items || []; await db.set("library/announcements", { items: L.filter((a) => a.id !== el.dataset.id) }, false); closeSheet(); toast("Aviso borrado"); });

act("newClient", () => sheet("Nuevo cliente", `<p class="muted small">Se crea su ficha para que vayas cargando su plan. El cliente crea su propia contraseña con este correo y solo puede entrar cuando le des acceso.</p>
  <label>Nombre<input id="ncN"></label><label>Correo<input id="ncE" type="email"></label>
  <label>Tipo de asesoría<select id="ncT">${Object.entries(SERVICES).map(([k, l]) => `<option value="${k}">${l}</option>`).join("")}</select></label>
  <label>Fecha de inicio<input id="ncS" type="date" value="${ymd()}"></label><button class="btn primary big" data-a="newClientOk">Crear</button>`));
act("newClientOk", async () => {
  const name = $("#ncN").value.trim(), email = emailKey($("#ncE").value);
  if (!name) return toast("Escribe el nombre");
  const id = uid();
  await db.set("clients/" + id, { name, email, service: $("#ncT").value, startDate: $("#ncS").value, phase: "Mantención", sleep: 8, rest: CONFIG.defaultRest, schedule: {}, createdAt: Date.now() });
  if (email) await db.set("access/" + email, { cid: id, name, ok: false, at: Date.now() });
  closeSheet(); resetAlerts(); go(`coach/c/${id}/datos`);
});
const inviteTxt = (c) => `Hola ${(c.name || "").split(" ")[0]}! Ya tienes acceso a IMA, tu app de asesoría:\n${location.origin + location.pathname}\n\n1. Ábrela en Chrome (Android) o Safari (iPhone) y agrégala a tu pantalla de inicio.\n2. Toca "Crear mi cuenta" y usa este correo: ${c.email}\n3. Crea tu contraseña y confirma el correo que te llega.\n\nCualquier duda me escribes 💪`;
act("copyInv", () => { navigator.clipboard.writeText($("#inv").innerText); toast("Copiado"); });

// ================================================================ PANEL DE UN CLIENTE
async function clientPanel(cid, tab, AA, day) {
  if (tab === "feedback") tab = "checkins"; // v1.67: Retroalimentación vive dentro de Check-in
  const c = { id: cid, ...(await getClient(cid)) };
  if (c.service === "entrenamiento") c.selfCalc = await db.get(`clients/${cid}/settings/calc`).catch(() => null); // sus metas salen de su calculadora
  if (tab === "entrenos") db.set("clients/" + cid, { seen: { ...(c.seen || {}), entrenos: Date.now() } });
  // Adelanta en segundo plano lo que usan las otras pestañas, así cambiar de pestaña es instantáneo
  if (PF !== cid) { PF = cid; ["routines", "sessions", "days", "checkins", "feedbacks", "measures", "exnotes"].forEach((x) => db.list(`clients/${cid}/${x}`).catch(() => {})); db.get("library/exercises").catch(() => {}); }
  const A = (AA?.A || []).filter((a) => a.c !== "i"), info = (AA?.A || []).filter((a) => a.c === "i");
  const now = weekInfo(c, ymd()); if (now.n < 1) now.n = 1; // aún no empieza: se muestra la semana 1
  // v1.59: al abrir un cliente en los primeros 3 días de su semana se muestra la semana ANTERIOR (la que toca revisar y responder)
  const early = now.n > 1 && diffDaysC(ymd(), now.first) <= 2;
  if (!CW || CW.cid !== cid) CW = { cid, n: early ? now.n - 1 : now.n };
  if (tab === "entrenos" && /^\d{4}-\d\d-\d\d$/.test(day || "")) { // viene de un aviso: ir a la semana de ese entrenamiento
    CW.n = Math.max(1, weekInfo(c, day).n);
    history.replaceState(null, "", `#coach/c/${cid}/entrenos`);
    goToSession(day);
  }
  window.IMA_VIEW_KEY = `${cid}|${CW.n}`; // v1.118.0: otra semana = otra pantalla (los campos no se arrastran de una semana a otra)
  const wDate = addDays(c.startDate || ymd(), (CW.n - 1) * 7);
  const w = weekInfo(c, wDate);
  const views = { feedback: checkinsView, resumen: summaryView, timeline: tlView, etapas: stagesView, grasa: async (c) => fatLossView(c, reqCalc(c, (await lastWeight(c.id)) || c.weightStart || null).get), entrenos: trainingView, rutinas: trainingView, comida: foodView, plan: async (c) => { const cc = await planCtx(c); S._coachClient = cc; return planDocCard(c) + suppCard(c) + (await menusEditor(cc)); }, progreso: progView, checkins: checkinsView, datos: dataView };
  const weekNav = ["timeline", "entrenos", "comida", "checkins", "feedback"].includes(tab);
  return `${hoyBar(cid)}<div class="row between chead"><h1 class="row">${avatar(cid === S.user?.uid ? { name: "Joa Coach" } : c, "lg")}<span>${esc(cid === S.user?.uid ? "Joacoach · tu registro" : c.name)} <small class="muted">· ${c.service ? esc(SERVICES[c.service]) : "Asesoría sin definir"}${c.startDate ? (appStart(c) > ymd() ? ` · empieza el ${fmtDate(appStart(c))}` : ` · Semana ${now.n}`) : ""}${c.service === "entrenamiento" ? "" : ` · <span style="color:${phaseColor(applyStage(c).phase)}">${esc(applyStage(c).phase || "")}</span>`}</small></span></h1>
  <span class="row gap">${recSupported() ? `<button class="btn small" data-a="recFree" data-cid="${cid}" title="Graba un video cuando quieras (pantalla + tu cara) y mándaselo a este cliente">🎥 Grabar video</button>` : ""}<label class="btn small" title="Mándale un video que ya tienes en el computador (ej. uno que grabaste y descargaste)">⬆ Mandar un video<input type="file" accept="video/*" hidden data-a-change="frFile" data-cid="${cid}"></label><button class="btn small primary" data-a="previewClient" data-id="${cid}">👁 Ver como cliente</button></span></div>
  ${AA?.x?.access?.ok ? `<p class="small lastopen ${lastOpenCls(AA.x.presence?.at)}">📱 ${AA.x.presence?.at ? `Abrió la app por última vez: <b>${lastOpenTxt(AA.x.presence.at)}</b> <span class="muted">· ${esc(AA.x.presence.ua || "")} · v${esc(AA.x.presence.ver || "?")}</span>` : "Aún no hay registro de cuándo abrió la app (se registra desde la v1.43)"}</p>` : ""}
  ${c.archived ? `<div class="note warnbox row between"><span><b>Cliente archivado.</b> No aparece en tus listas ni tiene acceso a la app; sus datos están intactos.</span><button class="btn small" data-a="unarchive">Reactivar</button></div>` : ""}
  ${(() => { const nh = (AA?.A?.hidden || []).length, hb = nh ? `<button class="pdhb" data-a="pendHidden" data-cid="${cid}">${nh} descartado${nh > 1 ? "s" : ""}</button>` : "";
    const hall = info.length > 1 ? `<button class="pdhb" data-a="pendXinfo" data-cid="${cid}" title="Descarta de una vez todos los avisos en gris (informativos)">✕ todos los grises</button>` : "";
    return A.length || info.length ? `<div class="alertbar">${A.map((a) => chip(a, cid)).join("")}${info.map((a) => chip(a, cid)).join("")}${hall}${hb}</div>` : `<div class="alertbar"><span class="badge g">Todo al día ✓</span>${hb}</div>`; })()}
  ${(AA?.A?.cli || []).length ? `<div class="alertbar clibar"><span class="clil">Le toca a ${esc((c.name || "").split(" ")[0])}:</span>${AA.A.cli.map((a) => `<a class="badge ${a.c === "i" ? "" : a.c}" href="#coach/c/${cid}/${a.tab}">${esc(a.t)}</a>`).join("")}</div>` : ""}
  <div class="row between">
  ${weekNav ? `<div class="row gap wknav"><button class="btn small" data-a="cwShift" data-n="-1">‹</button><span class="wkrel ${w.n === now.n ? "cur" : w.n === now.n - 1 ? "prev" : "old"}">${w.n === now.n ? "Semana actual" : w.n === now.n - 1 ? "Semana anterior" : `Hace ${now.n - w.n} semanas`}</span><b>Semana ${w.n}</b> <span class="muted small">${fmtDate(w.first, true)} – ${fmtDate(w.last, true)}</span><button class="btn small" data-a="cwShift" data-n="1" ${w.n >= now.n ? "disabled" : ""}>›</button>${w.n !== now.n ? `<button class="btn tiny ghost" data-a="cwShift" data-n="${now.n - w.n}">Ir a la actual</button>` : now.n > 1 ? `<button class="btn tiny ghost" data-a="cwShift" data-n="-1">Ver la anterior</button>` : ""}</div>` : "<span></span>"}</div>
  <nav class="ctabs">${TABS.filter(([k]) => !(k === "plan" && !has("plan_menus", c)) && !((k === "etapas" || k === "grasa") && c.service === "entrenamiento")).map(([k, l]) => `<a href="#coach/c/${cid}/${k}" class="${k === tab ? "on" : ""}">${k === "rutinas" && c.service === "nutricion" ? "Rutinas (las arma el cliente)" : l}</a>`).join("")}</nav>
  <div class="cbody">${await (views[tab] || tlView)(c, w)}</div>`;
}
function goToSession(day, tries = 30) {
  setTimeout(() => {
    const el = document.querySelector(`.sesc[data-date="${day}"]`);
    if (!el) return tries && goToSession(day, tries - 1);
    el.scrollIntoView({ behavior: "smooth", block: "start" }); el.classList.add("flash");
  }, 150);
}
act("cwShift", (el) => { CW.n += +el.dataset.n; refresh(); });
const diffDaysC = (a, b) => Math.round((new Date(a + "T12:00") - new Date(b + "T12:00")) / 86400000);

// ---------- Resumen (v1.72, idea de tracked.gg): lo esencial del cliente en tarjetas, sin cambiar de pestaña
// v1.107.0 (Joaquín): en el Resumen, sueño con hora promedio de acostarse y despertar, el cardio con su tipo, y la digestión con sus molestias
const toMinC = (t) => { const m = String(t || "").match(/^(\d{1,2}):(\d{2})/); return m ? +m[1] * 60 + +m[2] : null; };
const minToC = (m) => { m = ((Math.round(m) % 1440) + 1440) % 1440; return `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`; };
const avgClock = (L, night) => { const v = L.map(toMinC).filter((x) => x != null).map((x) => (night && x < 12 * 60 ? x + 1440 : x)); return v.length ? minToC(v.reduce((a, b) => a + b, 0) / v.length) : null; };
function sleepCard(c, days, today) {
  const L = Array.from({ length: 7 }, (_, i) => addDays(today, i - 6)).map((d) => [d, days[d]?.sleep]).filter(([, s]) => s?.bed || s?.wake);
  if (!L.length) return "";
  const bed = avgClock(L.map(([, s]) => s.bed), true), wake = avgClock(L.map(([, s]) => s.wake)), hrs = L.map(([d]) => sleepHours(days[d]?.sleep)).filter((x) => x != null);
  const lateBed = toMinC(c.sleepBed), isLate = (b) => { const m = toMinC(b); if (m == null || lateBed == null) return false; const n = (x) => (x < 12 * 60 ? x + 1440 : x); return n(m) - n(lateBed) >= 30; };
  return `<div class="card sumc"><div class="card-t">${duo("sueno")}Sueño <span class="muted">· últimos 7 días</span></div>
  <div class="sstats"><div class="sstat"><small>Se acuesta</small><b>${bed || "—"}</b>${c.sleepBed ? `<span>ideal ${esc(c.sleepBed)}</span>` : ""}</div><div class="sstat"><small>Despierta</small><b>${wake || "—"}</b>${c.sleepWake ? `<span>ideal ${esc(c.sleepWake)}</span>` : ""}</div><div class="sstat"><small>Duerme</small><b>${hrs.length ? String(Math.round((hrs.reduce((a, b) => a + b, 0) / hrs.length) * 10) / 10).replace(".", ",") + " h" : "—"}</b>${c.sleep ? `<span>meta ${String(c.sleep).replace(".", ",")} h</span>` : ""}</div></div>
  <div class="slp7 mt"><span class="h">DÍA</span><span class="h">SE ACOSTÓ</span><span class="h">DESPERTÓ</span><span class="h">HORAS</span>${L.map(([d, s]) => { const h = sleepHours(s); return `<span class="muted">${fmtDate(d).split(" ").slice(0, 2).join(" ")}</span><span class="${isLate(s.bed) ? "late" : ""}">${esc(s.bed || "—")}</span><span>${esc(s.wake || "—")}</span><span>${h != null ? String(Math.round(h * 10) / 10).replace(".", ",") : "—"}</span>`; }).join("")}</div>
  ${lateBed != null && L.some(([, s]) => isLate(s.bed)) ? `<p class="small muted mt">En amarillo: se acostó 30 min o más después de su hora ideal.</p>` : ""}</div>`;
}
function cardioCard(c, days, now, today) {
  const L = now.days.filter((d) => d <= today).flatMap((d) => (days[d]?.cardio || []).map((x) => ({ d, ...x })));
  const pl = c.cardio || {};
  if (!L.length && !pl.perWeek) return "";
  return `<div class="card sumc"><div class="card-t">${duo("cardio")}Cardio <span class="muted">· semana ${now.n}</span>${pl.perWeek ? ` <span class="badge ${L.length >= pl.perWeek ? "g" : ""}">${L.length} de ${pl.perWeek}</span>` : ""}</div>
  ${L.length ? L.map((x) => `<div class="mol"><b>${esc(x.type || "Cardio")}</b> · ${x.min ? x.min + " min" : "—"}${x.int ? " · " + esc(String(x.int).toLowerCase()) : ""}<small>${fmtDate(x.d)}${x.note ? " · " + esc(x.note) : ""}</small></div>`).join("") : `<p class="small muted">Aún no registra cardio esta semana.</p>`}
  ${pl.perWeek || pl.type ? `<p class="small muted mt">Programado: ${[pl.perWeek ? pl.perWeek + " por semana" : "", pl.type ? esc(pl.type) : "", pl.minutes ? pl.minutes + " min" : "", pl.intensity ? esc(String(pl.intensity).toLowerCase()) : ""].filter(Boolean).join(" · ")}</p>` : ""}</div>`;
}
function digestCard(days, now, today) {
  const wd = now.days.filter((d) => d <= today), reg = wd.filter((d) => days[d]?.depos != null || days[d]?.bristol || days[d]?.gut);
  if (!reg.length) return "";
  const dep = wd.filter((d) => days[d]?.depos != null), br = wd.map((d) => days[d]?.bristol).filter(Boolean), mode = br.length ? [...br].sort((a, b) => br.filter((x) => x === b).length - br.filter((x) => x === a).length)[0] : null;
  const mol = wd.filter((d) => days[d]?.gut);
  return `<div class="card sumc"><div class="card-t">${duo("digestion")}Digestión <span class="muted">· semana ${now.n}</span></div>
  <div class="sstats"><div class="sstat"><small>Deposiciones/día</small><b>${dep.length ? String(Math.round((dep.reduce((t, d) => t + (+days[d].depos || 0), 0) / dep.length) * 10) / 10).replace(".", ",") : "—"}</b><span>${dep.length} días anotados</span></div><div class="sstat"><small>Bristol más frecuente</small><b>${mode ? "Tipo " + mode : "—"}</b><span>${br.length ? br.length + " días" : "sin datos"}</span></div><div class="sstat ${mol.length ? "y" : "g"}"><small>Días con molestias</small><b>${mol.length}</b></div></div>
  ${mol.map((d) => `<div class="mol"><b>${esc(days[d].gutSx?.list?.filter((x) => x !== "Ninguna").join(", ") || "Molestias")}</b>${days[d].gutSx?.int ? " · " + esc(days[d].gutSx.int.toLowerCase()) : ""}<small>${fmtDate(d)}${days[d].gutSx?.when ? " · " + esc(days[d].gutSx.when.toLowerCase()) : ""}${days[d].gutSx?.note ? " · " + esc(days[d].gutSx.note) : !days[d].gutSx ? " · " + esc(days[d].gut) : ""}</small></div>`).join("")}</div>`;
}
async function summaryView(c0) {
  const c = applyStage(c0), cid = c0.id, today = ymd(), now = weekInfo(c0, today);
  const [days, sessions, routines, cis, fbs, pains] = await Promise.all([getDays(addDays(today, -41), today, cid), getSessions(cid), getRoutines(cid), db.list(`clients/${cid}/checkins`).catch(() => []), db.list(`clients/${cid}/feedbacks`).catch(() => []), db.list(`clients/${cid}/pains`).catch(() => [])]);
  const keys = Array.from({ length: 42 }, (_, i) => addDays(today, i - 41)), wv = keys.map((k) => weightCorr(days[k]));
  const a7 = (end) => { const v = []; for (let i = 0; i < 7; i++) { const w = weightCorr(days[addDays(end, -i)]); if (w) v.push(w); } return v.length ? v.reduce((a, b) => a + b, 0) / v.length : null; };
  const wNow = a7(today), wPrev = a7(addDays(today, -7)), pace = c0.service === "entrenamiento" ? null : weightPace(c0, days, today);
  const ma = wv.map((_, i) => { const s0 = wv.slice(Math.max(0, i - 6), i + 1).filter((v) => v != null); return s0.length ? s0.reduce((a, b) => a + b, 0) / s0.length : null; });
  const plan = weekPlan(c0, routines, sessions, today), wd = now.days.filter((d) => d <= today);
  const food = wd.filter((d) => foodCounts(days[d])), kAvg = food.length ? food.reduce((t, d) => t + dayTotals(days[d]).kcal, 0) / food.length : null;
  const pAvg = food.length ? food.reduce((t, d) => t + dayTotals(days[d]).prot, 0) / food.length : null;
  const st = wd.map((d) => +days[d]?.steps || 0).filter(Boolean), sl = wd.map((d) => sleepHours(days[d]?.sleep)).filter((v) => v != null);
  const avgA = (a) => (a.length ? a.reduce((x, y) => x + y, 0) / a.length : null);
  const lastCi = cis.sort((a, b) => b.id.localeCompare(a.id))[0], lastFb = lastCi && fbs.find((f) => f.id === lastCi.id && (f.at || f.answered));
  const lims = (c0.limits || []).filter((l) => l.status !== "resuelta"), newP = pains.filter((p) => !p.seen);
  const B = c0.blocks || [], blkFrom = B.length ? +B[B.length - 1].to.slice(1) + 1 : 1;
  const nf = (x, d = 1) => (x == null ? "—" : String(Math.round(x * 10 ** d) / 10 ** d).replace(".", ","));
  const pct = (v, g) => (v != null && g ? Math.round((v / g) * 100) : null);
  const stat = (lbl, val, sub = "", cls = "") => `<div class="sstat ${cls}"><small>${lbl}</small><b>${val}</b>${sub ? `<span>${sub}</span>` : ""}</div>`;
  const kp = pct(kAvg, c.kcal), tr = trainSoFar(plan);
  // v1.127.0: los entrenamientos de la semana (si aún no hay, los de la anterior) con cómo le fue y si ya los revisaste
  const fin = sessions.filter((s) => s.status === "fin"), wkS = [now.key, weekInfo(c0, addDays(now.first, -7)).key].map((k) => fin.filter((s) => s.weekKey === k)).find((L) => L.length) || [];
  const revd = new Set((S.coachAlerts?.ALL?.[cid]?.x?.sretros || []).map((x) => x.id)), ordR = routinesInOrder(c0, routines);
  const sesHtml = wkS.length ? `<div class="sesl">${wkS.slice().sort((a, b) => (a.date < b.date ? -1 : 1)).map((s) => { const p = sessionProgress(s, prevFor(sessions, s)), n = (k) => p[k].length, dn = n("down") + n("bad"), t = [n("up") && `${n("up")} subi${n("up") > 1 ? "eron" : "ó"}`, n("same") + n("part") + n("mix") && `${n("same") + n("part") + n("mix")} igual${n("same") + n("part") + n("mix") > 1 ? "es" : ""}`, dn && `${dn} baj${dn > 1 ? "aron" : "ó"}`].filter(Boolean).join(", ");
    return `<div><i class="rdot" style="--rc:${routineColor(ordR, s.routineId)}"></i><b>${esc(s.routineName)}</b><small>${fmtDate(s.date)}</small><span>${t || "primera vez"}</span><em class="${revd.has(s.id) ? "" : "y"}">${revd.has(s.id) ? "Revisada" : "Por revisar"}</em></div>`; }).join("")}</div>` : "";
  return `${c0.paused ? `<div class="card pausecard"><b>⏸ Asesoría en pausa</b> desde el ${fmtDate(c0.paused.since)}${c0.paused.note ? ` · ${esc(c0.paused.note)}` : ""}. No se le piden check-ins y la campana no muestra sus pendientes. <button class="btn small" data-a="pauseOff">Retomar</button></div>` : ""}
  <div class="sumgrid sg2">
  <a class="card sumc sg-peso" href="#coach/c/${cid}/progreso"><div class="card-t">⚖️ Peso <span class="muted">(promedio 7 días)</span></div>
    <div class="row between"><div class="big">${nf(wNow)} <small>kg</small></div>${wNow && wPrev ? dpill(wNow - wPrev, " kg", { good: Math.sign(pace?.exp ?? 0) }) : ""}</div>
    ${lineChart(keys.map((k) => k.slice(8) + "/" + k.slice(5, 7)), [{ vals: wv, color: "var(--dim)", dots: true, noLine: true, r: 2 }, { vals: ma, color: "var(--txt)", w: 2.2 }], { ...(innerWidth < 900 ? { h: 130, w: 380 } : { h: 170, w: 760 }), unit: " kg" })}
    ${pace && pace.k !== "nodata" ? `<p class="small pace ${pace.k}">${paceTxt(pace).replace("Ritmo del peso: ", "")}</p>` : ""}</a>
  <a class="card sumc sg-sem" href="#coach/c/${cid}/checkins"><div class="card-t">📅 Semana ${now.n} <span class="muted">hasta hoy</span></div>
    <div class="sstats">${stat("Entrenos", `${tr.done}/${tr.due || plan.total}`, `de ${plan.total} en la semana`, tr.done >= tr.due ? "g" : "y")}
    ${c0.service === "entrenamiento" ? "" : stat("Comida", `${food.length}/${wd.length}`, "días con registro", food.length >= wd.length - 1 ? "g" : "y")}
    ${c0.service === "entrenamiento" ? "" : stat("Calorías", kAvg ? Math.round(kAvg).toLocaleString("es-CL") : "—", kp ? `${kp} % de la meta` : "promedio/día", kp ? (Math.abs(kp - 100) <= 5 ? "g" : Math.abs(kp - 100) <= 10 ? "y" : "r") : "")}
    ${c0.service === "entrenamiento" ? "" : stat("Proteína", pAvg ? Math.round(pAvg) + " g" : "—", c.prot ? `meta ${c.prot} g` : "", pAvg && c.prot ? (pAvg >= c.prot * 0.9 ? "g" : "y") : "")}
    ${stat("Pasos", st.length ? Math.round(avgA(st)).toLocaleString("es-CL") : "—", c.steps ? `meta ${(+c.steps).toLocaleString("es-CL")}` : "promedio", st.length && c.steps ? (avgA(st) >= c.steps * 0.9 ? "g" : "y") : "")}
    ${stat("Sueño", sl.length ? nf(avgA(sl)) + " h" : "—", "promedio", sl.length ? (avgA(sl) >= 7 ? "g" : "y") : "")}</div></a>
  <a class="card sumc" href="#coach/c/${cid}/checkins"><div class="card-t">💬 Último check-in</div>${lastCi ? `<div class="row between"><b>Semana ${+lastCi.id.slice(1)}</b>${lastFb ? '<span class="badge g">Respondido</span>' : '<span class="badge r">Sin responder</span>'}</div>
    ${lastCi.foco ? `<p class="small"><span class="muted">Su foco:</span> ${esc(lastCi.foco)}</p>` : ""}${lastCi.barrera ? `<p class="small"><span class="muted">Barreras:</span> ${esc(String(lastCi.barrera).slice(0, 140))}</p>` : ""}` : '<p class="muted small">Aún no envía check-ins.</p>'}</a>
  <a class="card sumc sg-ent" href="#coach/c/${cid}/entrenos"><div class="card-t">🏋️ Entrenamiento</div>${sesHtml}<p class="small muted">Bloque ${B.length + 1} · desde la semana ${blkFrom} (${now.n - blkFrom + 1} semana${now.n - blkFrom ? "s" : ""})</p>
    ${lims.length ? `<p class="small">🩹 ${lims.map((l) => `${esc(l.title || l.target)} · ${LIMIT_MODE[l.mode]}`).join(" · ")}</p>` : '<p class="small muted">Sin limitaciones activas</p>'}${newP.length ? `<p class="small r">Le molestó: ${newP.map((p) => esc(p.exName)).join(", ")}</p>` : ""}
    ${recoveryFlags({ days28: days, sessions }).map((t) => `<p class="small y">⚠ ${esc(t)}</p>`).join("")}</a>
  ${c0.service === "entrenamiento" ? "" : `<a class="card sumc" href="#coach/c/${cid}/etapas"><div class="card-t">🎯 Etapa</div><div class="big2"><i class="phdot" style="background:${phaseColor(c.phase)}"></i>${esc(c.phase || "Sin etapa")}</div><p class="small muted">${c.kcal ? `${(+c.kcal).toLocaleString("es-CL")} kcal · C ${c.cho ?? "–"} · L ${c.fat ?? "–"} · P ${c.prot ?? "–"}` : "Sin metas"}</p></a>`}
  ${sleepCard(c0, days, today)}${cardioCard(c0, days, now, today)}${digestCard(days, now, today)}
  <div class="card sumc"><div class="card-t">📝 Tus notas <small class="muted">(solo tú)</small></div><textarea rows="4" data-a-change="sumNote" placeholder="Lo que quieres recordar de este cliente">${esc(c0.notes || "")}</textarea>
    ${c0.payDate ? `<p class="small muted">Próximo pago: ${fmtDate(c0.payDate)}</p>` : ""}
    ${c0.paused ? "" : `<button class="btn tiny ghost" data-a="pauseOn">⏸ Pausar asesoría</button>`}</div>
  </div>`;
}
act("sumNote", async (el) => { await db.set("clients/" + CW.cid, { notes: el.value }); toast("Guardado"); });
act("pauseOn", async () => { const note = await promptBox("¿Por qué se pausa? (opcional, ej: vacaciones hasta el 15)", ""); if (note === null && !(await confirmBox("¿Pausar sin nota? No se le pedirán check-ins ni verás sus pendientes.", "Pausar"))) return; await db.set("clients/" + CW.cid, { paused: { since: ymd(), note: note || "" } }); resetAlerts(); refresh(); });
act("pauseOff", async () => { await db.set("clients/" + CW.cid, { paused: null }); resetAlerts(); toast("Asesoría retomada"); refresh(); });

// ---------- Timeline semanal
let TLM = { m: "kcal", month: null };
const METRICS = [["kcal", "Calorías", "#ef4444", "kcal"], ["cho", "Carbohidratos", "#eab308", "g"], ["fat", "Grasas", "#3b82f6", "g"], ["prot", "Proteína", "#22c55e", "g"], ["steps", "Pasos", "#14b8a6", ""], ["water", "Agua", "#06b6d4", "ml"], ["sleep", "Sueño", "#a855f7", "h"], ["cardio", "Cardio", "#f97316", "min"]];
const dayVal = (x, k) => { if (!x || revNo(x, k)) return null; if (["kcal", "cho", "fat", "prot"].includes(k)) { const t = dayTotals(x); return Object.values(x.meals || {}).some((m) => m.length) ? t[k] : null; } if (k === "water") return sum(x.water || [], (y) => y.ml) || null; if (k === "sleep") return sleepHours(x.sleep); if (k === "cardio") return sum(x.cardio || [], (y) => y.min) || null; return x[k] || null; };
const ma7 = (vals) => vals.map((_, i) => { const w = vals.slice(Math.max(0, i - 6), i + 1).filter((v) => v != null); return w.length >= 2 ? avg(w) : null; });
// Tabla de la semana día a día (Timeline y Check-in). v1.66: cada dato junto a lo suyo — pesaje bajo el peso, cardio bajo los pasos,
// calidad de sueño y cafeína bajo el sueño.
function weekTable(c, w, days, pdays, prevW, plan, extra = "", hist = null) {
  const ph = c.phase || "";
  const R = w.days.map((d) => { const x = days[d] || {}; return { d, x, t: dayTotals(x), sl: sleepHours(x.sleep), water: sum(x.water || [], (y) => y.ml), cardio: sum(x.cardio || [], (y) => y.min) }; });
  const pR = prevW.days.map((d) => { const x = pdays[d] || {}; return { x, t: dayTotals(x), sl: sleepHours(x.sleep), water: sum(x.water || [], (y) => y.ml), cardio: sum(x.cardio || [], (y) => y.min) }; });
  const agg = (dd, f) => avg(dd.map(f).filter((v) => v != null && v !== 0));
  const cmp = (a, b, dec = 1, neutral) => a == null || b == null ? "" : `<small class="${neutral || Math.abs(a - b) < 0.05 ? "muted" : a - b > 0 ? "g" : "r"}">${Math.abs(a - b) < 0.05 ? "=" : (a - b > 0 ? "+" : "") + (dec ? r1(a - b) : r0(a - b))}</small>`;
  // v1.82: lo que el cliente marcó "no me acuerdo" en la revisión del check-in sale tachado y no cuenta en el promedio; "está bien así" lleva ✓
  // v1.137.0: tocar un número (comida, pasos, agua, sueño) lo tacha y lo saca del promedio; tocar de nuevo lo devuelve
  const tog = (x, k, d) => (d && REV_GROUP[k] ? ` data-a="dayOff" data-d="${d}" data-g="${REV_GROUP[k]}"` : "");
  const offWhy = (x, k) => (x.revC?.[REV_GROUP[k]] === "no" ? "lo sacaste tú" : "el cliente indicó que le faltó registrar y no se acuerda");
  const cell = (k, v, goal, fmt = r0, x, d) => revNo(x, k) ? `<td class="muted xcl daytog"${tog(x, k, d)} title="No cuenta: ${offWhy(x, k)}. Toca para volver a contarlo">${v == null || v === 0 ? "—" : `<s>${fmt(v)}</s>`}<small>no cuenta</small></td>` : v == null || v === 0 ? `<td class="muted">—</td>` : `<td class="${judge(k, v, goal, ph)}${d && REV_GROUP[k] ? " daytog" : ""}"${tog(x, k, d)}${d && REV_GROUP[k] ? ' title="Toca para que este día no cuente en el promedio"' : ""}>${fmt(v)}${revOk(x, k) ? '<sup class="revok" title="El cliente confirmó que está bien así">✓</sup>' : ""}</td>`;
  // v1.106.1 (Joaquín): ⚠ en los días MUY fuera de lo habitual del cliente (aparte de los colores vs la meta). Lo habitual = mediana de
  // sus otros días con dato de esta semana y la anterior (mín. 4). Ej.: 36.200 pasos cuando suele hacer ~10.000. El promedio avisa
  // cuánto daría sin esos días, porque un día así mueve toda la semana.
  const OUT = { kcal: [0.5, 1.5], cho: [0.45, 1.6], fat: [0.45, 1.7], prot: [0.5, 1.6], steps: [0.35, 2], water: [0.4, 2] };
  const med = (a) => { const b = [...a].sort((x, y) => x - y), m = b.length >> 1; return b.length % 2 ? b[m] : (b[m - 1] + b[m]) / 2; };
  const outlier = (k, f, r) => { const v = f(r); if (v == null || v === 0) return null;
    // v1.132.3 (Joaquín): el sueño solo se marca bajo 4 h o sobre 10 h (suele ser un am/pm mal anotado)
    if (k === "sleep") return v < 4 || v > 10 ? { v, ampm: true } : null;
    const base = [...R, ...pR].filter((q) => q !== r).map(f).filter((x) => x != null && x !== 0); if (base.length < 4) return null; const m = med(base); if (!m) return null;
    if (k === "weight" || k === "wcorr") return Math.abs(v - m) >= 1.5 ? { m, v } : null;
    // Pasos bajos NO se marcan (1.000–3.000 es normal si se quedó en la casa): solo menos de 1.000, que suele ser que olvidó anotarlos
    if (k === "steps" && v < m) return v < 1000 ? { m, v, low1k: true } : null;
    const T = OUT[k]; if (!T) return null; const q = v / m; return q <= T[0] || q >= T[1] ? { m, v, q } : null; };
  const num = ([k, l, f0, goal, fmt]) => { const f = (r) => (revNo(r.x, k) ? null : f0(r)), a = agg(R, f), pa = agg(pR, f);
    const O = new Map(R.map((r) => [r, outlier(k, f, r)]).filter(([, o]) => o)), aClean = O.size ? agg(R.filter((r) => !O.has(r)), f) : null;
    const otip = (o) => o.ampm ? `${fmt(o.v)} h de sueño (${o.v < 4 ? "menos de 4" : "más de 10"}): ¿se equivocó entre am y pm al anotar?` : o.low1k ? `Menos de 1.000 pasos (${fmt(o.v)}): ¿se le olvidó anotarlos o no llevó el celular?` : `Muy fuera de lo habitual: ${fmt(o.v)} vs ~${fmt(o.m)} de costumbre${o.q ? ` (${o.q >= 1 ? "×" + String(r1(o.q)).replace(".", ",") : String(Math.round(o.q * 100)) + " %"})` : ""}. Puede mover el promedio de toda la semana: ¿hizo algo distinto ese día o fue un error al anotar?`;
    // v1.113.0 (Joaquín): en Alimentación, el ⚠ lleva al día en "macros del día a día" con lo que comió ese día abierto
    const FOODK = ["kcal", "cho", "fat", "prot"].includes(k);
    const cellO = (r) => { const h = cell(k, f0(r), goal, fmt, r.x, r.d), o = O.get(r); return o ? h.replace(/<\/td>$/, ` <span class="outl${FOODK ? " go" : ""}" data-tip="${esc(otip(o) + (FOODK ? " · Toca para ver lo que comió ese día." : ""))}"${FOODK ? ` data-a="goFoodDay" data-d="${r.d}"` : ""}>⚠</span></td>`).replace(/^<td class="/, '<td class="hasout ') : h; };
    return `<tr><td><b>${l}</b></td>${R.map(cellO).join("")}<td class="sumc ${judge(k, a, goal, ph)}"><b>${a != null ? fmt(a) : "—"}</b>${O.size && aClean != null ? ` <span class="outl" data-tip="${esc(`Sin ${O.size === 1 ? "el día fuera de lo habitual" : `los ${O.size} días fuera de lo habitual`} el promedio sería ${fmt(aClean)}`)}">⚠</span>` : ""}</td><td class="goalc">${goal ? fmt(goal) : ""}</td><td class="vsc">${k === "weight" || k === "wcorr" ? wVs(a, pa, f) : cmp(a, pa, ["sleep"].includes(k))}</td></tr>`; };
  // v1.106.7 (Joaquín): en el peso, "vs sem. ant." muestra el promedio de la semana anterior y cuánto cambió (en g si es menos de 1 kg).
  // Si la semana anterior no tuvo pesajes, usa la última semana con pesajes de las 4 anteriores (y lo dice).
  function wVs(a, pa, f) {
    let ref = pa, lbl = "sem. ant.";
    if (ref == null && hist) for (let i = 2; i <= 5 && ref == null; i++) { const ds = Array.from({ length: 7 }, (_, j) => addDays(w.first, -7 * i + j)), v = avg(ds.map((d) => (hist[d] ? f({ x: hist[d] }) : null)).filter((x) => x != null && x !== 0)); if (v != null) { ref = v; lbl = `hace ${i} sem.`; } }
    if (a == null || ref == null) return ref != null ? `<small class="muted">${lbl} ${r1(ref)}</small>` : "";
    const d = a - ref, ad = Math.abs(d), t = ad < 0.05 ? "=" : `${d > 0 ? "+" : "−"}${ad < 1 ? Math.round(ad * 100) * 10 + " g" : String(r1(ad)).replace(".", ",") + " kg"}`;
    return `<div class="wvs"><small class="muted">${lbl} ${String(r1(ref)).replace(".", ",")}</small><b>${t}</b></div>`;
  }
  // v1.66.3: el cardio es semanal y se define en UN solo lugar (Entrenamiento → Configuración, c.cardio): veces × minutos y días sugeridos.
  // Cada día: minutos hechos; un día sugerido que pasó sin cardio sale en rojo. Promedio → total de la semana; objetivo → lo indicado.
  const cardioRow = () => { const C = c.cardio || {}, sug = (C.days || []).map(Number), today = ymd(), per = +C.perWeek || 0, mins = +C.minutes || 0;
    const n = R.filter((r) => r.cardio).length, tot = sum(R, (r) => r.cardio), pn = pR.filter((r) => r.cardio).length;
    const cl = (r) => { const sd = sug.includes(new Date(r.d + "T12:00").getDay()); if (r.cardio) return `<td class="${sd || !sug.length ? "okc" : ""}">${r0(r.cardio)}</td>`; return sd ? (r.d < today ? `<td class="hic small">✗ sugerido</td>` : `<td class="muted small">sugerido</td>`) : `<td class="muted">—</td>`; };
    return `<tr><td><b>Cardio (min)</b></td>${R.map(cl).join("")}<td class="sumc ${per ? (n >= per ? "okc" : n ? "lowc" : "hic") : ""}"><b>${n ? `${n}× · ${r0(tot)} min` : "—"}</b></td><td class="goalc">${per ? `${per}×${mins ? ` ${mins} min` : ""}` : ""}</td><td class="vsc">${cmp(n, pn, 0, true)}</td></tr>`; };
  // v1.113.0 (Joaquín): hora de dormir y de despertar de cada día, con su promedio (la de dormir cruza la medianoche: 23:30 y 0:30 → 0:00)
  const tmin = (t, bed) => { const m = /^(\d{1,2}):(\d{2})/.exec(t || ""); if (!m) return null; let v = +m[1] * 60 + +m[2]; if (bed && v < 12 * 60) v += 1440; return v; };
  const hhmm = (v) => { v = ((Math.round(v) % 1440) + 1440) % 1440; return `${Math.floor(v / 60)}:${pad(v % 60)}`; };
  const avgClock = (L, k) => { const v = L.map((r) => tmin(r.x.sleep?.[k], k === "bed")).filter((x) => x != null); return v.length ? hhmm(sum(v, (x) => x) / v.length) : null; };
  const clockRow = (l, k) => { const a = avgClock(R, k), pa = avgClock(pR, k), goal = k === "bed" ? c.sleepBed : c.sleepWake;
    return `<tr class="subrow"><td>${l}</td>${R.map((r) => `<td class="small">${esc(r.x.sleep?.[k] || "—")}</td>`).join("")}<td class="sumc"><b>${a || "—"}</b></td><td class="goalc">${goal ? esc(goal) : ""}</td><td class="vsc">${pa ? `<small class="muted">${pa}</small>` : ""}</td></tr>`; };
  const sub = (l, f) => `<tr class="subrow"><td>${l}</td>${R.map((r) => `<td class="small">${f(r)}</td>`).join("")}<td class="sumc"></td><td class="goalc"></td><td class="vsc"></td></tr>`;
  const sep = (t) => `<tr class="secrow"><td colspan="${R.length + 4}">${t}</td></tr>`;
  // v1.66.1: fila de entrenamiento — qué rutina tocaba cada día y si la hizo ESE día (verde), otro día (amarillo) o no la hizo (rojo)
  const trainRow = !plan ? "" : (() => { const today = ymd(), D3 = (d) => fmtDate(d).split(" ")[0];
    const cellT = (d) => { const out = [];
      for (const sl of plan.slots.filter((x) => x.date === d && !x.rest)) { const ss = sl.session, og = ss?.otherGym ? " 🏋️" : "";
        if (ss && ss.date === d) out.push(`<span class="g">✓ ${esc(sl.name)}${og}</span>`);
        else if (ss) out.push(`<span class="muted">${esc(sl.name)} → ${D3(ss.date)}</span>`);
        else out.push(d < today ? `<span class="r">✗ ${esc(sl.name)}</span>` : `<span class="muted">${esc(sl.name)}</span>`); }
      for (const sl of plan.slots.filter((x) => x.session && x.session.date === d && x.date !== d)) out.push(`<span class="y">✓ ${esc(sl.name)}${sl.session.otherGym ? " 🏋️" : ""} <small>(tocaba ${D3(sl.date)})</small></span>`);
      return out.join("<br>") || '<span class="muted">—</span>'; };
    const onTime = plan.slots.filter((x) => !x.rest && x.session && x.session.date === x.date).length;
    return `${sep("Entrenamiento")}<tr class="trrow"><td><b>Rutina del día</b></td>${R.map((r) => `<td class="small">${cellT(r.d)}</td>`).join("")}<td class="sumc"><b>${plan.doneCount}/${plan.total}</b></td><td colspan="2" class="goalc small">${onTime} el día que tocaba</td></tr>`; })();
  return `<div class="card scroll-x"><table class="tbl tl"><tr><th></th>${R.map((r) => `<th>${fmtDate(r.d)}</th>`).join("")}<th class="sumc">Promedio<small>de la semana</small></th><th class="goalc">🎯 Objetivo</th><th class="vsc">vs sem. ant.</th></tr>
  ${trainRow}${sep("Peso")}${num(["weight", "Peso (kg)", (r) => r.x.weight, null, r1])}${num(["wcorr", "Peso corregido (kg)", (r) => weightCorr(r.x), null, r1])}
  ${sub("Pesaje", (r) => r.x.weight ? `${r.x.weightFast === false ? '<span class="r">sin ayuno</span>' : '<span class="g">ayunas</span>'}${r.x.weightBath === false ? '<br><span class="y">sin baño</span>' : ""}` : "—")}
  ${sep("Alimentación")}${[["kcal", "Calorías", (r) => r.t.kcal, c.kcal, r0], ["cho", "CHO (g)", (r) => r.t.cho, c.cho, r0], ["fat", "Lípidos (g)", (r) => r.t.fat, c.fat, r0], ["prot", "Proteína (g)", (r) => r.t.prot, c.prot, r0]].map(num).join("")}
  ${sep("Actividad")}${num(["steps", "Pasos", (r) => r.x.steps, c.steps, (v) => r0(v).toLocaleString("es-CL")])}${cardioRow()}
  ${sep("Digestión")}${sub("Deposiciones", (r) => (r.x.depos == null ? "—" : r.x.depos))}${sub("Molestias", (r) => (r.x.gut ? `<span class="r">${esc(r.x.gut)}</span>` : "—"))}
  ${sep("Hidratación y descanso")}${num(["water", "Agua (ml)", (r) => r.water, c.water, r0])}${num(["sleep", "Sueño (h)", (r) => r.sl, c.sleep, r1])}
  ${clockRow("Hora de dormir", "bed")}${clockRow("Hora de despertar", "wake")}
  ${sub("Calidad sueño", (r) => r.x.sleep?.quality || "—")}${sub("Cafeína PM (día anterior)", (r) => (r.x.cafPM == null ? "—" : r.x.cafPM ? '<span class="y">Sí</span>' : '<span class="g">No</span>'))}
  </table><div class="legend small"><span><i class="okc"></i>en meta</span><span><i class="lowc"></i>ojo</span><span><i class="hic"></i>lejos de la meta</span><span><s>123</s> toca un número de comida, pasos, agua o sueño para que ese día no cuente</span><span><span class="outl">⚠</span> muy fuera de lo habitual del cliente (pasa el mouse)</span><span class="muted">Pasarse en pasos, agua, sueño o proteína no se marca como malo. Peso corregido = si se pesó sin ir al baño, se restan ${STOOL_KG * 1000} g (una deposición promedio).${plan ? " 🏋️ = otro gimnasio." : ""}</span></div>${extra}</div>`;
}
async function tlView(c0, w) {
  const c = applyStage(c0, w.first), ph = c.phase || "";
  const prevW = weekInfo(c, addDays(w.first, -7));
  const from = addDays(ymd(), -55);
  const [days, pdays, sessions, routines, allDays] = await Promise.all([getDays(w.first, w.last, c.id), getDays(prevW.first, prevW.last, c.id), getSessions(c.id), getRoutines(c.id), getDays(c0.startDate && c0.startDate < from ? c0.startDate : from, ymd(), c.id)]);
  const plan = weekPlan(c, routines, sessions, w.first);
  const row = (d) => { const x = days[d] || {}, t = dayTotals(x), sl = sleepHours(x.sleep); return { d, x, t, sl, water: sum(x.water || [], (y) => y.ml), cardio: sum(x.cardio || [], (y) => y.min) }; };
  const R = w.days.map(row);
  const agg = (dd, f) => avg(dd.map(f).filter((v) => v != null && v !== 0));
  const pR = prevW.days.map((d) => { const x = pdays[d] || {}; return { x, t: dayTotals(x), sl: sleepHours(x.sleep) }; });
  const cmp = (a, b, dec = 1, neutral) => a == null || b == null ? "" : `<small class="${neutral ? "muted" : a - b > 0 ? "g" : "r"}">${a - b > 0 ? "+" : ""}${dec ? r1(a - b) : r0(a - b)}</small>`;
  const dmap = Object.fromEntries(R.map((r) => [r.d, r])), reg = (f) => regSoFar(c0, w, dmap, f); // proporcional a lo que va de la semana
  // gráfico: peso vs la métrica elegida, últimos 56 días, con media móvil de 7 días
  const keys = Array.from({ length: 56 }, (_, i) => addDays(ymd(), i - 55));
  const wv = keys.map((k) => weightCorr(allDays[k])), mm = METRICS.find((x) => x[0] === TLM.m), mv = keys.map((k) => dayVal(allDays[k], TLM.m));
  const goalOf = { kcal: c.kcal, cho: c.cho, fat: c.fat, prot: c.prot, steps: c.steps, water: c.water, sleep: c.sleep }[TLM.m];
  if (!TLM.month) TLM.month = w.first.slice(0, 7);
  return `<div class="tl-top">
  <div class="card tl-cal">${monthCal(c0.service === "entrenamiento" ? { ...c0, stages: [] } : c0, { month: TLM.month, selWeek: w.n, nav: "tlMonth", act: "tlWeek" })}</div>
  <div class="card"><div class="card-t">Entrenamientos</div><div class="big">${plan.doneCount}/${plan.total}</div>${(() => { const t = trainSoFar(plan); return w.first <= ymd() && ymd() <= w.last && t.due < t.total ? `<p class="small ${t.done >= t.due ? "g" : "y"}">${t.done} de ${t.due} hasta hoy</p>` : ""; })()}${plan.rotation ? `<p class="small muted">Rotación${plan.next?.name ? ` · próximo: <b>${esc(plan.next.name)}</b>` : ""}</p>` : ""}${plan.slots.filter((s) => !s.rest).map((s) => `<div class="small"><span class="badge ${s.status}${s.rot && s.status === "proximo" ? " sugd" : ""}">${s.rot && s.status === "proximo" ? (s.sug ? "sugerido" : "para completar") : s.status}</span> ${esc(s.name)} · ${fmtDate(s.date)}</div>`).join("") || '<p class="muted small">Sin calendario de rutinas.</p>'}${plan.missing ? `<p class="small red">${plan.missing > 1 ? "Le faltan" : "Le falta"} ${plan.missing}: ya no alcanzan los días con descanso.</p>` : ""}</div>
  <div class="tl-side"><div class="card"><div class="card-t">Peso promedio</div><div class="big">${r1(agg(R, (r) => weightCorr(r.x))) || "—"} <small>kg</small></div>${cmp(agg(R, (r) => weightCorr(r.x)), agg(pR, (r) => weightCorr(r.x)), 1, true)} <small class="muted">vs sem. anterior</small>${(() => { if (c0.service === "entrenamiento") return ""; const p = weightPace(c0, allDays, [w.last, ymd()].sort()[0]); return p.k === "nodata" ? "" : `<p class="small pace ${p.k}">${paceTxt(p).replace("Ritmo del peso: ", "")}</p>`; })()}</div>
  <div class="card"><div class="card-t">Días con registro</div><ul class="adh">${[["Comida", reg((r) => Object.values(r.x.meals || {}).some((m) => m.length))], ["Peso", reg((r) => r.x.weight)], ["Sueño", reg((r) => r.sl)], ["Pasos", reg((r) => r.x.steps)], ["Agua", reg((r) => r.water)]].map(([l, n]) => `<li><span>${l}</span><b class="${ratioCls(n.k, n.n)}">${n.n ? `${n.k}/${n.n}` : "—"}</b></li>`).join("")}</ul></div></div></div>
  <div class="card"><div class="row between"><div class="card-t">Tendencia · peso corporal vs ${mm[1].toLowerCase()} (últimos 56 días, media de 7 días)</div></div>
  <div class="chips">${METRICS.map(([k, l, col]) => `<button class="chip ${k === TLM.m ? "on" : ""}" style="${k === TLM.m ? `background:${col};border-color:${col}` : ""}" data-a="tlMetric" data-k="${k}">${l}</button>`).join("")}</div>
  ${dualChart(keys.map((k) => k.slice(8) + "/" + k.slice(5, 7)), { vals: wv, trend: ma7(wv), color: "var(--txt)", unit: "kg" }, { vals: mv, trend: ma7(mv), color: mm[2], unit: mm[3], goal: goalOf })}
  <div class="legend small"><span><i style="background:var(--txt)"></i>Peso (kg, eje izquierdo)</span><span><i style="background:${mm[2]}"></i>${mm[1]} (eje derecho)</span><span>- - - meta</span></div></div>
  <p class="small muted pad-x">El día a día de cada semana está en <a href="#coach/c/${c0.id}/checkins"><b>Check-in</b></a>; aquí va semana a semana.</p>
  <div class="card"><div class="card-t">Timeline por semanas</div>${weeksTable(c0, await getDays(c0.startDate || addDays(ymd(), -120), ymd(), c0.id), routines, sessions)}</div>
  ${(() => { const td = ymd(), ds = [...(c0.dates || [])].sort((a, b) => a.date.localeCompare(b.date)); return ds.length ? `<div class="card"><div class="card-t">Fechas de interés <small class="muted">(solo tú las ves · se editan en Datos)</small></div>${ds.map((d) => `<div class="li ${d.date < td ? "muted" : ""}"><b>${fmtDate(d.date)}</b> · ${esc(d.label)}</div>`).join("")}</div>` : ""; })()}`;
}
act("tlMetric", (el) => { TLM.m = el.dataset.k; refresh(); });
act("tlMonth", (el) => { TLM.month = el.dataset.m; refresh(); });
act("tlWeek", (el) => { CW.n = +el.dataset.w; refresh(); });

// ---------- Entrenamiento (20-nov): una sola pestaña para la revisión semanal
// 1) lo que hizo esta semana (compacto) · 2) la rutina semana a semana con la próxima editable · 3) configuración plegada
// Entrenamiento del coach en 3 bloques con su color (v1.51): ① lo que hizo (verde) · ② ajustes para la semana destino (rojo) · ③ configuración
async function trainingView(c, w) {
  if (boardOpen(c.id)) return (await boardView(c)) + exlibList((await db.get("library/exercises"))?.items || []);
  closeBoard();
  const all = await getSessions(c.id), now = weekInfo(c, ymd());
  let ww = w, note = "";
  // Si mira la semana actual y aún no entrena, muestra la semana pasada (lo que hay que revisar)
  if (w.key === now.key && !all.some((s) => s.status === "fin" && s.weekKey === w.key) && w.n > 1) { ww = weekInfo(c, addDays(w.first, -1)); note = ` <small class="muted">· esta semana aún no entrena, te muestro la semana pasada</small>`; }
  return `<section class="tsec done"><div class="tsec-h"><span class="tnum">1</span><div><b>Lo que hizo · semana ${ww.n}</b>${note}<div class="muted small">${fmtDate(ww.first)} – ${fmtDate(ww.last)} · marca cada entrenamiento como respondido cuando le escribas por WhatsApp</div></div></div><div class="ses-grid">${await sessionsView(c, ww)}</div></section>
  ${await limitsCard(c)}
  ${blockCard(c, now, all)}
  ${await routinesView(c)}`;
}
// ---------- Lesiones y limitaciones (v1.69, idea de tracked.gg). client.limits = [...] (ver limitsFor en data.js)
// + lo que el cliente marcó como "me molestó" en la sesión: clients/{id}/pains/{id} = { exName, date, sessionId, level, note, at, seen }
async function limitsCard(c) {
  const L = c.limits || [], lib = (await db.get("library/exercises"))?.items || [], routines = await getRoutines(c.id);
  const pains = (await db.list(`clients/${c.id}/pains`).catch(() => [])).sort((a, b) => (b.at || 0) - (a.at || 0));
  const newP = pains.filter((p) => !p.seen), act0 = L.filter((l) => l.status !== "resuelta");
  const names = [...new Set([...routines.flatMap((r) => (r.exercises || []).map((e) => e.name)), ...lib.map((l) => l.name)].filter(Boolean))].sort((a, b) => a.localeCompare(b, "es"));
  const hits = (l) => routines.flatMap((r) => (r.exercises || []).filter((e) => limitsFor({ limits: [{ ...l, status: "activa" }] }, e.name, lib).length).map((e) => `${e.name} (${r.name})`));
  const lvl = { leve: "Leve", moderada: "Moderada", fuerte: "Fuerte" };
  return `<details class="card-d limcard" ${newP.length || LIMO ? "open" : ""}><summary class="card-t" data-a="limTog">🩹 Lesiones y limitaciones <small class="muted">${act0.length ? act0.map((l) => `${esc(l.title || l.target)} · ${LIMIT_MODE[l.mode] || ""}`).join(" · ") : "ninguna activa"}</small>${newP.length ? ` <span class="badge r">${newP.length} molestia${newP.length > 1 ? "s" : ""} nueva${newP.length > 1 ? "s" : ""}</span>` : ""}</summary>
  ${pains.length ? `<div class="painlist"><div class="small muted">Lo que marcó en sus entrenamientos ("Este ejercicio me molestó"):</div>${pains.slice(0, 8).map((p) => `<div class="li row between ${p.seen ? "muted" : ""}"><span><b>${esc(p.exName)}</b> · ${fmtDate(p.date)} · ${lvl[p.level] || ""}${p.note ? `<br><small>${esc(p.note)}</small>` : ""}</span><span class="row gap">${p.seen ? "<small>visto</small>" : `<button class="btn tiny" data-a="painLim" data-id="${p.id}">Crear limitación</button><button class="btn tiny ghost" data-a="painSeen" data-id="${p.id}">Visto</button>`}</span></div>`).join("")}</div>` : ""}
  <datalist id="limex">${names.map((n) => `<option value="${esc(n)}">`).join("")}</datalist>
  ${L.map((l, k) => { const h = l.status === "resuelta" ? [] : hits(l); return `<div class="limrow ${l.mode} ${l.status}">
    <div class="row gap wrap"><input class="grow" value="${esc(l.title || "")}" placeholder="Título (ej: Hombro derecho)" data-a-change="limF" data-k="${k}" data-f="title">
    <select data-a-change="limF" data-k="${k}" data-f="kind"><option value="ex" ${l.kind !== "mus" ? "selected" : ""}>Ejercicio</option><option value="mus" ${l.kind === "mus" ? "selected" : ""}>Grupo muscular</option></select>
    ${l.kind === "mus" ? `<select data-a-change="limF" data-k="${k}" data-f="target"><option value="">— Grupo —</option>${MUSCLES.filter((m) => m !== "Cardio").map((m) => `<option ${l.target === m ? "selected" : ""}>${m}</option>`).join("")}</select>` : `<input list="limex" value="${esc(l.target || "")}" placeholder="Ejercicio" data-a-change="limF" data-k="${k}" data-f="target">`}
    <select data-a-change="limF" data-k="${k}" data-f="mode">${Object.entries(LIMIT_MODE).map(([v, t]) => `<option value="${v}" ${l.mode === v ? "selected" : ""}>${t}</option>`).join("")}</select>
    <select data-a-change="limF" data-k="${k}" data-f="status">${Object.entries(LIMIT_ST).map(([v, t]) => `<option value="${v}" ${l.status === v ? "selected" : ""}>${t}</option>`).join("")}</select>
    <button class="icon-btn" data-a="limDel" data-k="${k}" title="Quitar">✕</button></div>
    <input value="${esc(l.notes || "")}" placeholder="Nota para el cliente (ej: sin dolor, rango corto, baja el peso)" data-a-change="limF" data-k="${k}" data-f="notes">
    ${h.length ? `<small class="muted">Aparece en: ${esc(h.join(", "))}</small>` : l.status !== "resuelta" && l.target ? `<small class="muted">No coincide con ningún ejercicio de sus rutinas.</small>` : ""}</div>`; }).join("")}
  <button class="btn tiny" data-a="limAdd">＋ Limitación</button>
  <p class="muted small">Al cliente le aparece un aviso bajo el ejercicio que coincide (por nombre o grupo muscular) y, en Reemplazos SOS, se ocultan los que caen en una limitación "Evitar". No es un diagnóstico: es lo que decides cuidar al planificar. Las resueltas no avisan.</p></details>`;
}
// ---------- Bloques (v1.69): sin duración fija; Joaquín decide cuándo termina uno. client.blocks = [{ from: "S01", to: "S06", at }]
const wkKey = (n) => "S" + String(n).padStart(2, "0");
function blockCard(c, now, sessions) {
  const B = c.blocks || [], N = blockNow(c, sessions), from = wkKey(N.from), nx = N.hasData ? N.n + 1 : N.n;
  return `<div class="card blkcard row between wrap"><span><b>Bloque ${N.n}</b> <small class="muted">desde la semana ${N.from} · va en la semana ${now.n}</small>${B.length ? ` · <small>Anteriores: ${B.map((b, k) => `<button class="btn tiny ghost" data-a="blkView" data-k="${k}">Bloque ${k + 1} (sem. ${+b.from.slice(1)}–${+b.to.slice(1)})</button><button class="btn tiny ghost" data-a="blkRep" data-from="${b.from}" data-to="${b.to}" data-n="${k + 1}">Informe</button>`).join(" · ")}</small>` : ""}</span>
  <span class="row gap wrap">${N.hasData ? `<button class="btn tiny ghost" data-a="blkView" data-k="cur">Ver resumen hasta hoy</button><button class="btn tiny ghost" data-a="blkRep" data-from="${from}" data-to="${wkKey(N.to)}" data-n="${N.n}">Informe del bloque</button><button class="btn tiny ghost" data-a="blkEnd" data-from="${from}">Terminar bloque</button>` : ""}<button class="btn tiny ${c.nextBlock || !N.hasData ? "primary" : ""}" data-a="bdDraft">${c.nextBlock ? `Seguir con el borrador del bloque ${nx}` : `Diseñar bloque ${nx}`}</button></span></div>`;
}
// Cierra el bloque en curso (lo usan "Terminar bloque" y "Publicar bloque" del tablero). Devuelve la lista nueva de bloques.
export const endBlock = (c, N, wait = false) => {
  const B = (c.blocks || []).map(({ wait: _, ...b }) => b);
  if (N.extend) B[B.length - 1].to = wkKey(N.to);
  return N.hasData ? [...B, { from: wkKey(N.from), to: wkKey(N.to), at: Date.now(), ...(wait ? { wait: true } : {}) }] : B;
};
async function blkSheet(c, from, to, title, next = 0, n = 0) {
  const ss = await getSessions(CW.cid), S0 = blockSummary(blockRoutines(ss, from, to), ss, from, to);
  const cls = { up: "g", part: "y", same: "muted", down: "r" };
  sheet(title, `${n && S0.sessions ? `<button class="btn small" data-a="blkRep" data-from="${from}" data-to="${to}" data-n="${n}">Informe del bloque para descargar</button>` : ""}<p><b>${S0.up} de ${S0.total}</b> ejercicios progresaron · ${S0.part} mixtos · ${S0.same} se mantuvieron · ${S0.down} bajaron <small class="muted">(${S0.sessions} entrenamientos, semanas ${+from.slice(1)}–${+to.slice(1)})</small></p>
  <p class="muted small">Primera semana del bloque con datos vs la última, contando el RIR. Manda la serie 1; si la 1 se mantiene y otra sube, progresó.</p>
  ${S0.routines.map((x) => `<div class="card-t mt">${esc(x.r.name)}</div><table class="tbl small"><tr><th>Ejercicio</th><th>Inicio</th><th>Final</th><th></th></tr>${x.ex.map((y) => `<tr><td>${esc(y.e.name)}</td>${y.v ? `<td class="muted">S${+y.wa.slice(1)}: ${y.a.sets.map((q) => esc(setStr(q))).join(" · ")}</td><td>S${+y.wb.slice(1)}: ${y.b.sets.map((q) => esc(setStr(q))).join(" · ")}</td><td class="${cls[y.v.k]}"><b>${y.v.t}</b></td>` : `<td colspan="3" class="muted">${y.n ? "Solo una semana con datos" : "Sin datos"}</td>`}</tr>`).join("")}</table>`).join("") || '<p class="muted">No hay entrenamientos en este bloque.</p>'}${next ? `<div class="blk-next"><button class="btn primary big" data-a="bdDraft">Diseñar el bloque ${next}</button><p class="muted small">Parte de sus rutinas actuales, con un kg sugerido según lo último que usó. Es un borrador: no lo ve hasta que lo publiques.</p></div>` : ""}`, { wide: true });
}
act("blkView", async (el) => { const c = await getClient(CW.cid), B = c.blocks || [];
  if (el.dataset.k === "cur") { const from = B.length ? wkKey(+B[B.length - 1].to.slice(1) + 1) : "S01"; return blkSheet(c, from, weekInfo(c, ymd()).key, `Bloque ${B.length + 1} · hasta hoy`, 0, B.length + 1); }
  const b = B[+el.dataset.k]; if (b) blkSheet(c, b.from, b.to, `Bloque ${+el.dataset.k + 1} · semanas ${+b.from.slice(1)}–${+b.to.slice(1)}`, 0, +el.dataset.k + 1); });
// v1.129.0: informe del bloque en PDF (js/blockreport.js, se carga al pedirlo)
act("blkRep", async (el) => { const { from, to, n } = el.dataset; closeSheet(); const { openReport } = await import("./blockreport.js"); await openReport(CW.cid, from, to, +n); });
act("blkEnd", async () => {
  const c = await getClient(CW.cid), N = blockNow(c, await getSessions(CW.cid)); if (!N.hasData) return toast("Este bloque aún no tiene entrenamientos");
  // Si esta semana aún no entrena, el bloque termina en la semana pasada (blockNow)
  if (!(await confirmBox(`¿Terminar el bloque ${N.n} en la semana ${N.to}? Sigue con sus rutinas actuales hasta que publiques las del bloque ${N.n + 1}. No se borra nada.`, "Terminar bloque"))) return;
  const blocks = endBlock(c, N, true);
  await db.set("clients/" + CW.cid, { blocks }); refresh();
  blkSheet({ ...c, blocks }, wkKey(N.from), wkKey(N.to), `Resumen del bloque ${N.n}`, N.n + 1, N.n);
});
let LIMO = false; act("limTog", (el) => { LIMO = !el.parentElement.open; });
async function limSave(fn) { const c = await getClient(CW.cid), L = JSON.parse(JSON.stringify(c.limits || [])); fn(L); await db.set("clients/" + CW.cid, { limits: L }); resetAlerts(); refresh(); }
act("limAdd", () => limSave((L) => L.push({ id: uid(), title: "", kind: "ex", target: "", mode: "precaucion", status: "activa", notes: "", at: Date.now() })));
act("limDel", (el) => limSave((L) => L.splice(+el.dataset.k, 1)));
act("limF", (el) => limSave((L) => { const l = L[+el.dataset.k]; if (!l) return; l[el.dataset.f] = el.value; if (el.dataset.f === "kind") l.target = ""; }));
act("painSeen", async (el) => { await db.set(`clients/${CW.cid}/pains/${el.dataset.id}`, { seen: true }); resetAlerts(); refresh(); });
act("painLim", async (el) => { const p = await db.get(`clients/${CW.cid}/pains/${el.dataset.id}`); await db.set(`clients/${CW.cid}/pains/${el.dataset.id}`, { seen: true });
  await limSave((L) => L.push({ id: uid(), title: p?.exName || "", kind: "ex", target: p?.exName || "", mode: "precaucion", status: "activa", notes: p?.note || "", at: Date.now() })); toast("Limitación creada: ajústala si hace falta"); });
// ---------- Transcripción del audio (v1.54): clients/{id}/transcripts/{sessionId} = { text, at, model }
const TRC = { r: "r", y: "y", b: "b", g: "g" };
function trHtml(t, sid) {
  if (TRJ[sid]) return `<div class="trbox muted small">⏳ ${esc(TRJ[sid])}</div>`;
  if (!t?.text) return `<button class="btn tiny ghost" data-a="trOne" data-sid="${sid}">📝 Transcribir audio</button>`;
  return `<details class="trbox"><summary class="small"><b>📝 Transcripción</b>${keyPhrases(t.text).length ? ` · ${keyPhrases(t.text).length} frase(s) a mirar` : ""}</summary>
    ${keyPhrases(t.text).map((k) => `<div class="kp ${TRC[k.c]}"><small>${esc(k.tag)}</small> ${esc(k.s)}</div>`).join("")}
    <p class="small trtext">${esc(t.text)}</p><button class="btn tiny ghost" data-a="trOne" data-sid="${sid}">Transcribir de nuevo</button></details>`;
}
const TRJ = {}; // transcripciones en curso: sessionId → texto de progreso
act("trOne", async (el) => {
  const sid = el.dataset.sid, cid = CW.cid, au = document.querySelector(`[data-mid="aud-${sid}"]`);
  if (!au?.src) return toast("No encontré el audio");
  const upd = (m) => { TRJ[sid] = m; const b = el.closest(".note")?.querySelector(".trbox, [data-a=trOne]"); if (b) b.outerHTML = trHtml(null, sid); };
  try {
    upd("Preparando…");
    const { transcribe } = await import("./transcribe.js");
    const { text, model } = await transcribe(au.src, upd);
    delete TRJ[sid];
    await db.set(`clients/${cid}/transcripts/${sid}`, { text, at: Date.now(), model });
    toast(text ? "Transcripción lista ✓" : "No se entendió nada en el audio"); refresh();
  } catch (e) { delete TRJ[sid]; console.error(e); toast("No se pudo transcribir: " + e.message, 5000); refresh(); }
});
// ---------- Entrenamiento en otro gimnasio (v1.57): session.otherGym = { name, keep: [exId…] } — no cuenta para el progreso
function ogymHtml(s) {
  if (!s.otherGym) return `<button class="lnk ogon" data-a="ogOn" data-sid="${s.id}">🏋️ Marcar como otro gimnasio (no cuenta para el progreso)</button>`;
  const keep = s.otherGym.keep || [];
  return `<div class="ogym"><div class="row between"><b class="small">🏋️ Otro gimnasio${s.otherGym.name ? ": " + esc(s.otherGym.name) : ""} · no cuenta para el progreso ni como referencia</b><button class="lnk" data-a="ogOff" data-sid="${s.id}">Quitar</button></div>
    <input value="${esc(s.otherGym.name || "")}" placeholder="¿Qué gimnasio? (opcional)" data-a-change="ogName" data-sid="${s.id}">
    <div class="small muted">Marca los que sí cuentan (mismo equipo, ej. mancuernas):</div>
    <div class="ogkeep">${s.exercises.filter((e) => !e.extra).map((e) => `<label class="ck"><input type="checkbox" ${keep.includes(e.exId) ? "checked" : ""} data-a-change="ogKeep" data-sid="${s.id}" data-ex="${esc(e.exId)}"> ${esc(e.name)}</label>`).join("")}</div></div>`;
}
const ogSet = async (sid, v) => { await db.set(`clients/${CW.cid}/sessions/${sid}`, { otherGym: v }); refresh(); };
act("ogOn", (el) => ogSet(el.dataset.sid, { name: "", keep: [] }));
act("ogOff", (el) => ogSet(el.dataset.sid, null));
act("ogName", async (el) => { const s = await db.get(`clients/${CW.cid}/sessions/${el.dataset.sid}`); ogSet(el.dataset.sid, { ...(s?.otherGym || {}), name: el.value.trim() }); });
act("ogKeep", async (el) => { const s = await db.get(`clients/${CW.cid}/sessions/${el.dataset.sid}`), og = s?.otherGym || { name: "", keep: [] }, k = new Set(og.keep || []); el.checked ? k.add(el.dataset.ex) : k.delete(el.dataset.ex); ogSet(el.dataset.sid, { ...og, keep: [...k] }); });
// ---------- Retro por entrenamiento: clients/{id}/sretros/{sessionId} = { text, at, seen } o { skip: true }
act("srSave", async (el) => {
  const text = el.value.trim(), path = `clients/${CW.cid}/sretros/${el.dataset.sid}`;
  if (text) await db.set(path, { text, at: Date.now(), seen: false, skip: false }); else await db.del(path);
  resetAlerts(); toast(text ? "Retro guardada ✓ (tu cliente la ve en su entrenamiento)" : "Retro borrada"); refresh();
});
act("srToggle", async (el) => { const p = `clients/${CW.cid}/sretros/${el.dataset.sid}`; if (el.checked) await db.set(p, { skip: true, at: Date.now() }); else await db.del(p); resetAlerts(); refresh(); });
act("srSkip", async (el) => { await db.set(`clients/${CW.cid}/sretros/${el.dataset.sid}`, { skip: true, at: Date.now() }); resetAlerts(); toast("Marcado como revisado"); refresh(); });
// v1.105.1: resumen de la sesión (intensidad, fuerza, energía, DOMS, general y preparación con su desplegable). Se usa en
// Entrenamiento (① Lo que hizo) y también en el Check-in (pedido de Joaquín), ahí sin WhatsApp, audio, otro gimnasio ni detalle por serie.
function sesPills(s, RD) {
  const sv = s.survey || {}, oi = orderInfo(s);
  return `${sv.intensidad ?? sv.dureza ? `<span class="pill">Intensidad ${sv.intensidad ?? sv.dureza}/10</span>` : ""}${sv.fuerza ? `<span class="pill">Fuerza ${sv.fuerza}/5</span>` : ""}${sv.energia ? `<span class="pill">Energía ${sv.energia}/5</span>` : ""}${sv.doms ? `<span class="pill">DOMS ${sv.doms}/5</span>` : ""}${sv.general ? `<span class="pill">General ${sv.general}/5</span>` : ""}${sv.articular === "si" ? `<span class="badge r">Molestia articular: ${esc(sv.articularDet || "")}</span>` : ""}${oi?.changed || (!oi && sv.orden === "no") ? `<span class="badge y">🔀 Cambió el orden</span>` : ""}${s.editedAt ? `<span class="badge" title="El cliente editó este entrenamiento después de terminarlo">✏️ Editado ${fmtDate(ymd(new Date(s.editedAt)))}</span>` : ""}${RD.score != null ? `<button class="pill ${RD.score >= 85 ? "g" : RD.score >= 60 ? "y" : "r"} rpill" data-a="readyOpen" data-s="${s.id}" title="Ver criterios">Preparación ${RD.score} % ▾</button>` : ""}`;
}
const sesReady = (c, s, RD) => `${surveyPills(s.survey || {}) ? `<div class="row gap small" style="flex-wrap:wrap">${surveyPills(s.survey || {})}</div>` : ""}<details class="rdet" id="rdet-${s.id}"><summary class="small muted">Preparación para la sesión</summary>${readyHtml(RD, { title: c.sex === "F" ? "¿Qué tan preparada llegó?" : "¿Qué tan preparado llegó?" })}</details>`;
const sesMin = (s) => (s.endedAt ? Math.round((s.endedAt - s.startedAt) / 60000) + " min" : "");
async function readyDays(c, list) { const dk = [...new Set(list.flatMap((s) => [s.date, addDays(s.date, -1)]))]; return Object.fromEntries(await Promise.all(dk.map(async (d) => [d, await db.get(`clients/${c.id}/days/${d}`).catch(() => null)]))); }
// v1.143.0 (Joaquín): los reemplazos se ven aparte (original → reemplazo); el kg objetivo del original no aplica al otro ejercicio
const setsTxt = (sets) => sets.filter((y) => y.w !== "" || y.r !== "").map((y) => `${fW(y.w) || "–"} kg × ${y.r || "–"}`).join(" · ");
const swapHtml = (from, to) => `<div class="swapln"><span class="swapa"><small>Tocaba</small><s>${esc(from)}</s></span><i>→</i><span class="swapb"><small>Hizo</small><b>${esc(to)}</b></span></div>`;
function swapBox(s, prev) {
  const L = s.exercises.filter((e) => e.replaced); if (!L.length) return "";
  return `<div class="swapbox"><div class="swapt">⇄ ${L.length === 1 ? "Un reemplazo" : `${L.length} reemplazos`}</div>${L.map((e) => { const ref = refInfo(prev, e.exId), a = setsTxt(e.sets), b = setsTxt(ref?.sets || []);
    return `<div class="swapit">${swapHtml(e.replacedFrom, e.name)}<div class="small">${a ? `Series: <b>${esc(a)}</b>` : "Sin series anotadas"}${b ? ` · <span class="muted">la vez anterior con este: ${esc(b)}</span>` : ` · <span class="muted">primera vez con este: no hay con qué compararlo</span>`}</div></div>`; }).join("")}
    <div class="small muted">No se comparan con el kg objetivo del ejercicio original.</div></div>`;
}
// ---------- Entrenamientos de la semana
async function sessionsView(c, w) {
  const all = await getSessions(c.id);
  const list = all.filter((s) => s.weekKey === w.key && s.status === "fin").sort((a, b) => a.startedAt - b.startedAt);
  const [exnotes, audios0, sretros, trs] = await Promise.all([db.list(`clients/${c.id}/exnotes`), db.list(`clients/${c.id}/audios`), db.list(`clients/${c.id}/sretros`).catch(() => []), db.list(`clients/${c.id}/transcripts`).catch(() => [])]);
  // audios en partes (alta calidad): se arma cada uno con sus partes, que vienen en la misma lista
  const audios = audios0.filter((a) => !String(a.id).includes("~p")).map((a) => (a.parts > 1 ? { ...a, data: a.data + [...Array(a.parts - 1)].map((_, k) => audios0.find((x) => x.id === `${a.id}~p${k + 2}`)?.data ?? "\u0000").join("") } : a)).map((a) => (a.data?.includes("\u0000") ? { ...a, data: "" } : a));
  if (!list.length) return `<p class="muted">Sin entrenamientos registrados esta semana.</p>`;
  const routines = await getRoutines(c.id);
  // v1.80: días de cada sesión y del anterior → preparación (agua y pasos de ayer, sueño, comida y agua antes de entrenar)
  const dk = [...new Set(list.flatMap((s) => [s.date, addDays(s.date, -1)]))], dd = Object.fromEntries(await Promise.all(dk.map(async (d) => [d, await db.get(`clients/${c.id}/days/${d}`).catch(() => null)])));
  return list.map((s) => {
    const prev = prevFor(all, s), sv = s.survey || {}, rt = routines.find((r) => r.id === s.routineId), oi = orderInfo(s), RD = readiness(c, s, dd[s.date], dd[addDays(s.date, -1)]);
    return `<div class="card sesc" data-date="${s.date}"><div class="row between"><h3>${esc(s.routineName)} <small class="muted">${fmtDate(s.date, true)} · ${s.endedAt ? Math.round((s.endedAt - s.startedAt) / 60000) + " min" : ""}</small></h3>
    <div class="row gap small">${sesPills(s, RD)}</div></div>
    ${surveyPills(sv) ? `<div class="row gap small" style="flex-wrap:wrap">${surveyPills(sv)}</div>` : ""}
    ${ogymHtml(s)}
    ${(() => { const L = skippedList(s); return L.length ? `<div class="skipbox small"><b>⏭ Quedó pendiente:</b> ${L.map((x) => `${esc(x.name)} (${x.all ? "no lo hizo" : "S" + x.miss.join(", S")})`).join(" · ")}</div>` : ""; })()}
    ${oi?.changed ? orderHtml(s) : ""}
    ${swapBox(s, prev)}
    <details class="rdet" id="rdet-${s.id}"><summary class="small muted">Preparación para la sesión</summary>${readyHtml(RD, { title: c.sex === "F" ? "¿Qué tan preparada llegó?" : "¿Qué tan preparado llegó?" })}</details>
    ${s.comment ? `<div class="note">💬 ${esc(s.comment)}</div>` : ""}
    ${(() => { const r = sretros.find((y) => y.id === s.id), done = !!r;
      // v1.59: la retro del entrenamiento la da por WhatsApp; aquí solo se marca como respondido (lo demás va en ② Ajustes)
      return `<label class="revck sm ${done ? "on" : ""}"><input type="checkbox" ${done ? "checked" : ""} data-a-change="srToggle" data-sid="${s.id}"> ${done ? "✓ Respondido por WhatsApp" : "Marcar respondido (WhatsApp)"}</label>${r?.text ? `<div class="note small">💬 Tu retro escrita: ${esc(r.text)}</div>` : ""}`; })()}
    ${audios.find((a) => a.id === s.id)?.data ? `<div class="note">🎙️ Audio del cliente (${audios.find((a) => a.id === s.id).secs || "?"} s)<br><audio controls preload="metadata" data-mid="aud-${s.id}" src="${mediaUrl("aud-" + s.id, audios.find((a) => a.id === s.id).data)}"></audio>${trHtml(trs.find((t) => t.id === s.id), s.id)}</div>` : ""}
    <details><summary class="small muted">Ver detalle por serie</summary><table class="tbl"><tr><th>Ejercicio</th><th>Serie</th><th>Esta semana</th><th>Última vez</th><th>Δ</th><th>Nota</th></tr>
    ${s.exercises.map((e) => e.sets.map((x, j) => { const ref = refSet(prev, e.exId, j); const dw = ref && x.w !== "" && ref.w !== "" ? r1(x.w - ref.w) : null, dr = ref && x.r !== "" && ref.r !== "" ? x.r - ref.r : null;
      return `<tr class="${e.extra ? "extra-row" : ""}${e.replaced ? " swap-row" : ""}">${j === 0 ? `<td rowspan="${e.sets.length}"><b>${e.replaced ? "⇄ " : ""}${esc(e.name)}</b>${e.extra ? ' <span class="badge extra">Extra</span>' : ""}${e.replaced ? `<br><small class="swapfrom">en vez de ${esc(e.replacedFrom)}</small>` : ""}${e.tech ? `<br><span class="badge tech-${e.tech}">Técnica ${e.tech}</span>` : ""}${exnotes.find((n) => n.id === e.exId)?.text ? `<br><small class="muted">⚙ ${esc(exnotes.find((n) => n.id === e.exId).text)}</small>` : ""}</td>` : ""}
      <td>${j + 1}${e.target?.[j] ? `<br><small class="muted">plan ${esc(e.target[j].reps)}${e.target[j].rir !== "" && e.target[j].rir != null ? (e.target[j].rir === "F" ? " · Fallo" : " · RIR " + e.target[j].rir) : ""}</small>` : ""}</td><td><b>${x.w || "–"} × ${x.r || "–"}</b>${x.rir !== "" ? ` RIR ${x.rir}` : ""}${x.tech ? ` <span class="badge tech-${x.tech}">téc. ${x.tech}</span>` : ""}</td><td class="muted">${ref ? `${ref.w}×${ref.r}${ref.rir !== "" ? " RIR " + ref.rir : ""}` : "—"}</td>
      <td>${(() => { const pg = setProgress(x, ref); return pg ? `<span class="prog ${pg.k}">${pg.k === "up" ? "▲" : pg.k === "down" ? "▼" : pg.k === "bad" ? "⚠" : "•"} ${pg.t}</span>` : ""; })()}</td><td class="small">${esc(x.note || "")}</td></tr>`; }).join("")).join("")}</table></details></div>`;
  }).join("");
}

// Cambios rápidos a una rutina desde Entrenamientos (quedan marcados para la semana que viene, igual que en el editor)
async function patchRoutine(rid, fn, msg) {
  const c = await getClient(CW.cid), routines = await getRoutines(CW.cid), r = routines.find((x) => x.id === rid); if (!r) return;
  fn(r);
  const rv0 = reviewWindow(c, routines, await getSessions(CW.cid)), w = rv0?.open ? rv0.next : weekInfo(c, ymd());
  const prevCh = r.changes?.week === w.key ? r.changes.list : [];
  const { id, ...data } = r; data.updatedAt = Date.now(); if (msg) data.changes = { week: w.key, list: [...prevCh, msg], at: Date.now() };
  await db.set(`clients/${CW.cid}/routines/${rid}`, data);
  if (rv0?.open) { await db.set("clients/" + CW.cid, { rutReview: { week: rv0.next.key, same: false, at: Date.now() } }); resetAlerts(); }
  if (RE?.r?.id === rid) RE = null; toast("Guardado ✓");
}
act("nwNote", (el) => { const v = el.value.trim(); patchRoutine(el.dataset.r, (r) => (r.note = v), v ? `Comentario de la rutina: ${v}` : ""); });
act("nwEx", (el) => { const v = el.value.trim(), f = el.dataset.f; patchRoutine(el.dataset.r, (r) => { const e = r.exercises.find((x) => x.id === el.dataset.e); if (e) e[f] = v; }, v ? `${r_name(el)}: ${f === "wSug" ? "peso sugerido " + v + " kg" : v}` : ""); });
const r_name = (el) => el.closest("label")?.firstChild?.textContent?.trim() || "Ejercicio";

// ---------- Plan de alimentación por etapa: aquí se diseña un plan para cada etapa del Timeline; la app del cliente
// muestra solo el de la etapa de esa semana. Se pasan al editor las etapas (con sus semanas) y los valores para la calculadora.
async function planCtx(c) {
  const now = c.startDate ? Math.max(1, weekInfo(c, ymd()).n) : 1, st = validSt(c), cur = phaseAt(c) || "Mantención";
  // Plan antiguo (uno solo): pasa a ser el plan de la etapa actual, con las metas generales (o las de su pauta)
  if (!hasPlans(c) && ((c.menus || []).length || Object.keys(c.pauta || {}).length)) {
    const t = {}; for (const k of ["kcal", "cho", "fat", "prot"]) if (+c[k]) t[k] = +c[k];
    c.plans = { [cur]: { menus: c.menus || [], pauta: c.pauta || {}, pautaLeg: c.pautaLeg || {}, targets: t, migrated: true, at: Date.now() } };
    await db.set("clients/" + c.id, { plans: c.plans });
  }
  const used = new Map();
  for (const x of st) { const u = used.get(x.phase) || { phase: x.phase, ranges: [] }; u.ranges.push([+x.from, +x.to]); used.set(x.phase, u); }
  for (const ph of Object.keys(c.plans || {})) if (!used.has(ph)) used.set(ph, { phase: ph, ranges: [] });
  if (!used.size) used.set(cur, { phase: cur, ranges: [] });
  const list = [...used.values()].map((u) => { const r = u.ranges.sort((a, b) => a[0] - b[0]), on = r.some(([a, b]) => now >= a && now <= b), nx = r.find(([a]) => a > now);
    return { ...u, color: phaseColor(u.phase), current: on || (!st.length && u.phase === cur), startsIn: nx ? nx[0] - now : null, past: r.length && r.every(([, b]) => b < now), ready: !!c.plans?.[u.phase] }; })
    .sort((a, b) => (b.current - a.current) || ((a.startsIn ?? 99) - (b.startsIn ?? 99)) || a.past - b.past);
  const def = (await db.get("library/phases")) || {};
  return { ...c, phaseList: list, curPhase: list.find((x) => x.current)?.phase || list[0].phase, lastKg: (await lastWeight(c.id)) || c.weightStart || null, pctOf: (p) => def.pct?.[p] ?? PHASE_PCT[p] ?? 0, weekOf: (n) => addDays(c.startDate || ymd(), (n - 1) * 7) };
}


// ---------- Rutinas (editor)
let RE = null; // rutina en edición
async function routinesView(c) {
  const routines = routinesInOrder(c, await getRoutines(c.id)), lib = (await db.get("library/exercises"))?.items || [], sessions = await getSessions(c.id);
  const sched = c.schedule || {};
  // Se abre sola la primera rutina (antes había que elegirla)
  if ((!RE || RE.cid !== c.id) && routines.length) { const r0_ = routines[0]; RE = { at: Date.now(), cid: c.id, r: JSON.parse(JSON.stringify(r0_)), orig: JSON.stringify(r0_.exercises || []), origNote: r0_.note || "" }; }
  const ed = RE && RE.cid === c.id ? RE.r : null;
  if (RE) RE.lib = lib;
  const rv = reviewWindow(c, routines, sessions);
  const edDirty = ed && (exDiff(ed.exercises, RE.orig) || (ed.note || "") !== (RE.origNote || ""));
  const T = targetWeek(c, sessions), trained = T.key !== weekInfo(c, ymd()).key && ymd() >= (appStart(c) || "");
  // v1.124.0: ajustes que quedaron para la semana siguiente con la regla anterior, en rutinas que aún no hace esta semana → esta semana
  for (const r of routines) { const tw = targetWeek(c, sessions, ymd(), r.id).key; if (r.changes?.week && r.changes.week > tw) { r.changes = { ...r.changes, week: tw }; db.set(`clients/${c.id}/routines/${r.id}`, { changes: r.changes }); if (RE?.r?.id === r.id && RE.r.changes) RE.r.changes = { ...RE.r.changes, week: tw }; } }
  const RST = { ok: "", due: "por revisar", wait: "" };
  return `<section class="tsec next"><div class="tsec-h"><span class="tnum">2</span><div><b>Ajustes para la semana ${T.n}</b> <small class="muted">${fmtDate(T.first)} – ${fmtDate(T.last)}</small>
    <div class="muted small">${trained ? "Cada rutina: si aún no la hace esta semana, lo que cambies lo ve la próxima vez que la haga (esta semana); si ya la hizo, desde su semana " + T.n + "." : "Aún no entrena esta semana: lo que cambies lo ve desde su próximo entrenamiento."} Se guarda solo (↶ Deshacer o Ctrl+Z).</div></div></div>
  <p><button class="btn primary" data-a="bdLive">▦ Ver y editar todas sus rutinas juntas</button></p>
  <div class="routine-list">${routines.map((r) => { const v = routineReview(r, T, sessions); return `<button class="btn rtab ${ed?.id === r.id ? "primary" : ""} st-${v.k}" data-a="rEdit" data-id="${r.id}" style="--rc:${routineColor(routines, r.id)}"><i class="rdot"></i>${v.k === "ok" ? "✓ " : v.k === "due" ? "● " : ""}${esc(r.name)}${v.k === "ok" ? "<small>revisada</small>" : v.edited ? "<small>con ajustes · sin marcar</small>" : RST[v.k] ? `<small>${RST[v.k]}</small>` : ""}</button>`; }).join("")}<button class="btn ghost" data-a="rNew">＋ Nueva rutina</button><button class="btn ghost" data-a="tplOpen">Plantillas</button><label class="btn ghost" title="Archivo ima-rutinas.json con rutinas pasadas desde su planilla">Importar rutinas<input type="file" accept=".json,application/json" hidden data-a-change="rImport"></label></div>
  ${muscleCard(c, routines, lib)}
  ${ed ? blockGrid(c, ed, sessions, rv) + `<details class="card-d" ${RE.openDetail ? "open" : ""}><summary class="card-t" data-a="rDetail">Ejercicios de ${esc(ed.name)}: agregar, quitar u ordenar · video, tips, tempo, descanso y reemplazos</summary>${routineEditor(ed, lib)}</details>` : `<p class="muted">Crea la primera rutina.</p>`}
  </section>
  <section class="tsec cfg"><details class="card-d" ${RE?.openCfg ? "open" : ""}><summary class="card-t" data-a="rCfg"><span class="tnum">3</span> Configuración: ${isRotation(c) ? "rotación de rutinas" : "calendario semanal (qué rutina toca cada día)"} y cardio</summary>  <div>${schedCfg(c, routines, sessions, sched)}
  <label class="small restdef">Descanso entre series por defecto (s) — si un ejercicio no tiene el suyo<input type="number" min="0" value="${c.rest || ""}" placeholder="180" data-a-change="restSet" style="width:90px"></label>
  <div class="cardio-ed"><div class="card-t">Cardio</div><div class="cardio-row"><label class="cw-n">Veces/semana<input type="number" min="0" value="${c.cardio?.perWeek || ""}" data-a-change="cardioSet" data-k="perWeek"></label><label class="grow">Tipo<input value="${esc(c.cardio?.type || "")}" data-a-change="cardioSet" data-k="type" placeholder="Ej: Intervalos en bicicleta estática"></label><label class="cw-n">Minutos<input type="number" value="${c.cardio?.minutes || ""}" data-a-change="cardioSet" data-k="minutes"></label><label class="cw-m">Intensidad<input value="${esc(c.cardio?.intensity || "")}" data-a-change="cardioSet" data-k="intensity" placeholder="7–8/10"></label></div>
  <label>Descripción (la ve completa al tocar Cardio)<textarea rows="4" data-a-change="cardioSet" data-k="desc" placeholder="Ej: 1 min de entrada en calor suave. Luego 4 rondas de 30 s intenso (8/10) + 60 s suave. Al terminar, 1 min de vuelta a la calma.">${esc(c.cardio?.desc || "")}</textarea></label></div>
  <div class="row gap small">Días sugeridos de cardio: ${[1, 2, 3, 4, 5, 6, 0].map((d) => `<label class="ck"><input type="checkbox" ${(c.cardio?.days || []).includes(d) ? "checked" : ""} data-a-change="cardioDay" data-d="${d}">${DAYS[d].slice(0, 3)}</label>`).join("")}</div></div>
</details></section>

  ${exlibList(lib)}`;
}
const exlibList = (lib) => `<datalist id="exlib">${[...lib.map((e) => e.name), ...EX_VIDEOS.map((v) => v.name).filter((n) => !lib.some((e) => e.name === n))].map((n) => `<option value="${esc(n)}">${ownVideo(n) ? "🎥 con video" : ""}</option>`).join("")}</datalist>`;
export const dropRE = () => { RE = null; };
act("rvSame", async (el) => { await db.set("clients/" + CW.cid, { rutReview: { week: el.dataset.w, same: true, at: Date.now() } }); resetAlerts(); toast("Listo: la rutina sigue igual"); refresh(); });
act("rvUndo", async (el) => { await db.set("clients/" + CW.cid, { rutReview: null }); for (const r of await getRoutines(CW.cid)) if (r.review?.week === el.dataset.w) await db.set(`clients/${CW.cid}/routines/${r.id}`, { review: null }); resetAlerts(); refresh(); });
// Una rutina sin cambios para la semana que viene; si ya están todas revisadas, la semana queda revisada
async function reviewDone(w, cid = CW.cid) { const c = await getClient(cid), rv = reviewWindow(c, await getRoutines(cid), await getSessions(cid)); if (rv?.list?.every((x) => x.done)) await db.set("clients/" + cid, { rutReview: { week: w, same: rv.list.every((x) => x.same), at: Date.now() } }); resetAlerts(cid); }
act("rRevOk", async (el) => { await db.set(`clients/${CW.cid}/routines/${el.dataset.id}`, { review: { week: el.dataset.w, same: !!el.dataset.same, at: Date.now() } }); await reviewDone(el.dataset.w); toast("Revisada ✓"); refresh(); });
act("rRevUndo", async (el) => { await db.set(`clients/${CW.cid}/routines/${el.dataset.id}`, { review: null }); await db.set("clients/" + CW.cid, { rutReview: null }); resetAlerts(); toast("Marcada como pendiente"); refresh(); });
act("rSameUndo", async (el) => { await db.set(`clients/${CW.cid}/routines/${el.dataset.id}`, { review: null }); await db.set("clients/" + CW.cid, { rutReview: null }); resetAlerts(); toast("Deshecho"); refresh(); });
act("rSameOne", async (el) => { await db.set(`clients/${CW.cid}/routines/${el.dataset.id}`, { review: { week: el.dataset.w, same: true, at: Date.now() } }); await reviewDone(el.dataset.w); toast("Sin cambios ✓ (puedes deshacerlo)"); refresh(); });
// Días fijos (schedule) o rotación (c.rotation: el cliente alterna las rutinas sin días fijos)
const ROT_DEF = { perWeek: 3, days: [1, 3, 5], minRest: 1 };
function schedCfg(c, routines, sessions, sched) {
  const rot = isRotation(c), R = { ...ROT_DEF, ...(c.rotation || {}) }, order = (R.order || []).filter((id) => routines.some((r) => r.id === id));
  const nm = (id) => esc(routines.find((r) => r.id === id)?.name || "Rutina");
  const modes = `<div class="row gap tmode"><label class="ck"><input type="radio" name="tmode" value="fixed" ${rot ? "" : "checked"} data-a-change="tMode"><b>Días fijos</b></label><label class="ck"><input type="radio" name="tmode" value="rot" ${rot ? "checked" : ""} data-a-change="tMode"><b>Rotación</b></label><span class="muted small">${rot ? "Alterna las rutinas en orden, sin días fijos: le toca la que sigue a la última que hizo." : "Cada rutina tiene su día de la semana."}</span></div>`;
  if (!rot) {
    // Calendario solo para una semana (ej. semana con menos tiempo): esta semana o la siguiente; después vuelve el de siempre
    const wk = weekInfo(c, [ymd(), appStart(c) || ymd()].sort().pop()), nxt = weekInfo(c, addDays(wk.first, 7)), WS = c.weekSched || {};
    const opts = (cur) => `<option value="">Descanso</option>${routines.map((r) => `<option value="${r.id}" ${cur === r.id ? "selected" : ""}>${esc(r.name)}</option>`).join("")}`;
    const rng = (w) => `${fmtDate(w.first)} al ${fmtDate(w.last)}`;
    const one = (w) => WS[w.key] ? `<div class="wsched"><div class="row between"><span><b>Excepción · semana ${w.n}</b> <span class="muted small">(${rng(w)}) — solo esa semana; después vuelve el calendario de siempre</span></span><button class="btn tiny ghost red" data-a="wsDel" data-w="${w.key}">Quitar excepción</button></div>
      <div class="sched">${[1, 2, 3, 4, 5, 6, 0].map((d) => `<label>${DAYS[d]}<select data-a-change="wsSet" data-w="${w.key}" data-d="${d}">${opts(WS[w.key][d])}</select></label>`).join("")}</div></div>` : "";
    const free = [wk, nxt].filter((w) => !WS[w.key]);
    return modes + `<div class="small muted">Calendario de siempre (se repite todas las semanas)</div><div class="sched">${[1, 2, 3, 4, 5, 6, 0].map((d) => `<label>${DAYS[d]}<select data-a-change="schedSet" data-d="${d}">${opts(sched[d])}</select></label>`).join("")}</div>
      ${one(wk)}${one(nxt)}${free.length ? `<div class="row gap mt wsadd"><span class="small"><b>¿Una semana distinta?</b> (viaje, menos tiempo…)</span><select data-a-change="wsAddSel"><option value="">Elegir semana…</option>${free.map((w) => `<option value="${w.key}">${w === wk ? "Esta" : "La próxima"} · semana ${w.n} (${rng(w)})</option>`).join("")}</select></div>` : ""}
      <p class="muted small">La excepción cambia los días solo de esa semana; el cliente igual puede hacer cualquiera de sus rutinas (si ese día hace otra, cuenta como hecho).</p>`;
  }
  const nx = order.length ? nextInRotation({ ...c, rotation: { ...R, order } }, sessions) : null, rest = routines.filter((r) => !order.includes(r.id));
  return modes + `<div class="rotcfg">
    <div><div class="small muted">Orden de la rotación</div><ol class="rot-order">${order.map((id, i) => `<li><b>${i + 1}. ${nm(id)}</b><span class="row gap"><button class="btn tiny ghost" data-a="rotMove" data-i="${i}" data-d="-1" ${i ? "" : "disabled"}>▲</button><button class="btn tiny ghost" data-a="rotMove" data-i="${i}" data-d="1" ${i < order.length - 1 ? "" : "disabled"}>▼</button><button class="btn tiny ghost" data-a="rotDel" data-i="${i}" title="Sacar de la rotación">✕</button></span></li>`).join("")}</ol>
      ${rest.length ? `<select data-a-change="rotAdd"><option value="">＋ Agregar rutina…</option>${rest.map((r) => `<option value="${r.id}">${esc(r.name)}</option>`).join("")}</select>` : ""}
      ${nx ? `<p class="small">Próximo entrenamiento: <b>${nm(nx.rid)}</b>${nx.lastDate ? ` <span class="muted">(el último fue el ${fmtDate(nx.lastDate)})</span>` : ` <span class="muted">(aún no entrena: parte con la primera)</span>`}</p>` : `<p class="small muted">Agrega al menos una rutina.</p>`}</div>
    <div class="rot-nums"><label>${R.everyOther ? "Objetivo mínimo por semana (puede hacer más)" : "Entrenamientos por semana"}<input type="number" min="1" max="7" value="${R.perWeek}" data-a-change="rotSet" data-k="perWeek"></label>
      <label>Días de descanso mínimo entre entrenos<input type="number" min="0" max="3" value="${R.minRest}" data-a-change="rotSet" data-k="minRest"></label></div>
    <label class="chk"><input type="checkbox" ${R.everyOther ? "checked" : ""} data-a-change="rotEO"> Sugerir día por medio, sin días fijos (al cumplir el objetivo siguen sugerencias opcionales)</label>
    <div class="small" ${R.everyOther ? "hidden" : ""}>Días sugeridos: ${[1, 2, 3, 4, 5, 6, 0].map((d) => `<label class="ck"><input type="checkbox" ${R.days.map(Number).includes(d) ? "checked" : ""} data-a-change="rotDay" data-d="${d}">${DAYS[d].slice(0, 3)}</label>`).join("")}
      <p class="muted small">Si se salta un día sugerido, la app le corre los que quedan (respetando el descanso) y le avisa si ya no alcanzan los días de la semana.</p></div></div>`;
}
async function rotSave(patch) { const c = await getClient(CW.cid); await db.set("clients/" + CW.cid, { rotation: { ...ROT_DEF, ...(c.rotation || {}), ...patch } }); resetAlerts(); refresh(); }
act("tMode", async (el) => {
  const c = await getClient(CW.cid), on = el.value === "rot";
  if (on) { const order = (c.rotation?.order || []).length ? c.rotation.order : (await getRoutines(CW.cid)).map((r) => r.id); await rotSave({ on: true, order }); toast("Rotación activada: revisa el orden y los días sugeridos"); }
  else { await rotSave({ on: false }); toast("Días fijos: elige qué rutina toca cada día"); }
});
act("rotMove", async (el) => { const c = await getClient(CW.cid), o = [...(c.rotation?.order || [])], i = +el.dataset.i, j = i + +el.dataset.d; if (j < 0 || j >= o.length) return; [o[i], o[j]] = [o[j], o[i]]; await rotSave({ order: o }); });
act("rotEO", async (el) => { await rotSave({ everyOther: el.checked, ...(el.checked ? { minRest: 1 } : {}) }); toast(el.checked ? "Día por medio: sin días fijos" : "Vuelven los días sugeridos"); });
act("rotDel", async (el) => { const c = await getClient(CW.cid), o = [...(c.rotation?.order || [])]; o.splice(+el.dataset.i, 1); await rotSave({ order: o }); });
act("rotAdd", async (el) => { if (!el.value) return; const c = await getClient(CW.cid); await rotSave({ order: [...(c.rotation?.order || []), el.value] }); });
act("rotSet", async (el) => { const k = el.dataset.k, v = Math.max(k === "perWeek" ? 1 : 0, Math.min(k === "perWeek" ? 7 : 3, +el.value || 0)); await rotSave({ [k]: v }); toast("Guardado"); });
act("rotDay", async (el) => { const c = await getClient(CW.cid), s = new Set((c.rotation?.days || ROT_DEF.days).map(Number)); el.checked ? s.add(+el.dataset.d) : s.delete(+el.dataset.d); await rotSave({ days: [...s].sort() }); });
act("wsAddSel", (el) => { if (!el.value) return; el.dataset.w = el.value; return ACTS_WSADD(el); });
const ACTS_WSADD = async (el) => { const c = await getClient(CW.cid); await db.set("clients/" + CW.cid, { weekSched: { ...(c.weekSched || {}), [el.dataset.w]: Object.fromEntries([0, 1, 2, 3, 4, 5, 6].map((d) => [d, (c.schedule || {})[d] || null])) } }); resetAlerts(); refresh(); };
act("wsAdd", ACTS_WSADD);
act("wsSet", async (el) => { const c = await getClient(CW.cid), W = c.weekSched?.[el.dataset.w] || {}; await db.set("clients/" + CW.cid, { weekSched: { ...(c.weekSched || {}), [el.dataset.w]: { ...W, [el.dataset.d]: el.value || null } } }); resetAlerts(); toast("Guardado (solo esa semana)"); });
act("wsDel", async (el) => { const c = await getClient(CW.cid), W = { ...(c.weekSched || {}) }; W[el.dataset.w] = null; await db.set("clients/" + CW.cid, { weekSched: W }); resetAlerts(); toast("Vuelve el calendario de siempre"); refresh(); });
act("schedSet", async (el) => { const c = await getClient(CW.cid); await db.set("clients/" + CW.cid, { schedule: { ...(c.schedule || {}), [el.dataset.d]: el.value || null } }); toast("Calendario guardado"); });
act("restSet", async (el) => { await db.set("clients/" + CW.cid, { rest: num(el.value) || null }); toast("Guardado"); });
act("cardioSet", async (el) => { const c = await getClient(CW.cid); await db.set("clients/" + CW.cid, { cardio: { ...(c.cardio || {}), [el.dataset.k]: el.type === "number" ? num(el.value) : el.value } }); toast("Guardado"); });
act("cardioDay", async (el) => { const c = await getClient(CW.cid); const s = new Set(c.cardio?.days || []); el.checked ? s.add(+el.dataset.d) : s.delete(+el.dataset.d); await db.set("clients/" + CW.cid, { cardio: { ...(c.cardio || {}), days: [...s] } }); });
act("rEdit", async (el) => { const r = await db.get(`clients/${CW.cid}/routines/${el.dataset.id}`); RE = { at: Date.now(), cid: CW.cid, r: JSON.parse(JSON.stringify({ id: el.dataset.id, ...r })), orig: JSON.stringify(r.exercises || []), origNote: r.note || "" }; refresh(); });
// Importar rutinas (ima-rutinas.json armado desde la planilla del cliente): reemplaza sus rutinas actuales
const nkx = (x) => String(x || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").trim().toLowerCase();
act("rImport", async (el) => {
  let data; try { data = JSON.parse(await el.files[0].text()); } catch { return toast("El archivo no es válido"); } el.value = "";
  if (data.type !== "ima-rutinas" || !Array.isArray(data.routines)) return toast("Este archivo no es de rutinas de IMA");
  const c = await getClient(CW.cid);
  if (data.client && nkx(data.client).split(" ")[0] !== nkx(c.name).split(" ")[0] && !(await confirmBox(`Este archivo es de ${data.client} y estás en la ficha de ${c.name}. ¿Importarlo igual?`))) return;
  await loadRoutineSet(data, "importadas");
});
// Reemplaza las rutinas del cliente por un conjunto (archivo importado o plantilla). Los entrenamientos ya registrados no se tocan.
async function loadRoutineSet(data, verb) {
  const c = await getClient(CW.cid), old = await getRoutines(CW.cid);
  if (!(await confirmBox(`${old.length ? `Se reemplazan las ${old.length} rutinas actuales de ${c.name} (${old.map((r) => r.name).join(", ")}) por` : `Se cargan para ${c.name}`}: ${data.routines.map((r) => r.name).join(", ")}. Los entrenamientos ya registrados no se tocan.`))) return false;
  const lib = (await db.get("library/exercises"))?.items || []; let libNew = 0;
  forget("rutina"); // que el guardado automático no vuelva a crear una rutina recién borrada
  for (const r of old) await db.del(`clients/${CW.cid}/routines/${r.id}`);
  const sched = {}, ids = [];
  for (const [ri, r] of data.routines.entries()) {
    const id = uid(); ids.push(id);
    const exercises = (r.exercises || []).map((e) => {
      let l = lib.find((x) => nkx(x.name) === nkx(e.name));
      if (!l) { l = { id: uid(), name: e.name.trim(), group: guessMuscle(e.name), video: "", alts: [], tips: e.notes || "" }; lib.push(l); libNew++; } else if (!l.tips && e.notes) l.tips = e.notes;
      return { id: uid(), name: l.name, libId: l.id, sets: (e.sets || []).map((x) => ({ reps: String(x.reps ?? ""), rir: x.rir ?? "" })), notes: e.notes || l.tips || "", video: e.video || l.video || "", alts: (l.alts || []).map((a) => ({ name: a.name, video: a.video || "", tips: a.tips || "" })), wSug: e.wSug ?? "", ...(e.weekNote ? { weekNote: e.weekNote } : {}), ...(e.uni != null ? { uni: e.uni } : {}), ...(e.pair ? { pair: true } : {}), ...(e.tempo ? { tempo: e.tempo } : {}), ...(e.rest ? { rest: e.rest } : {}) };
    });
    await db.set(`clients/${CW.cid}/routines/${id}`, { name: r.name, note: r.note || "", order: ri, exercises, importedAt: Date.now() }, false);
    for (const d of r.days || []) sched[d] = id;
  }
  if (libNew || lib.length) await db.set("library/exercises", { items: lib }, false);
  // Si trae "rotation" ({perWeek, days, minRest}), las rutinas quedan en rotación en el orden del archivo
  const rotation = data.rotation ? { ...ROT_DEF, ...data.rotation, on: true, order: ids } : c.rotation?.on ? { ...c.rotation, order: ids } : null;
  await db.set("clients/" + CW.cid, { schedule: Object.fromEntries([0, 1, 2, 3, 4, 5, 6].map((d) => [d, sched[d] || null])), rutReview: null, ...(rotation ? { rotation } : {}) }); // null explícito: Firestore mezcla mapas
  RE = null; resetAlerts(); toast(`Listo: ${data.routines.length} rutinas ${verb}${rotation ? " en rotación" : Object.keys(sched).length ? " con sus días" : ""}`, 4000); refresh();
  return true;
}
// ---------- Plantillas de rutinas (v1.65): las de fábrica (js/templates.js) + las propias (library/templates).
// Una propia con el mismo nombre que una de fábrica la reemplaza (así se ajustan: cargar → editar → guardar como plantilla).
async function myTemplates() { return (await db.get("library/templates"))?.items || []; }
export async function allTemplates() { const mine = await myTemplates(), names = new Set(mine.map((t) => nkx(t.name))); return [...mine.map((t) => ({ ...t, own: true })), ...BUILTIN_TEMPLATES.filter((t) => !names.has(nkx(t.name)))]; }
const DSH = ["Dom", "Lun", "Mar", "Mié", "Jue", "Vie", "Sáb"];
act("tplOpen", async () => {
  const T = await allTemplates(), c = await getClient(CW.cid), n = (await getRoutines(CW.cid)).length;
  sheet("Plantillas de rutinas", `<p class="muted small">Cargar una plantilla reemplaza las rutinas de ${esc((c.name || "").split(" ")[0])} (lo ya entrenado no se toca). Para ajustar una plantilla: cárgala en un cliente (o en Mi registro), edítala y usa “Guardar como plantilla” con el mismo nombre.</p>
  ${T.map((t) => `<div class="tplrow"><div class="grow"><b>${esc(t.name)}</b>${t.own ? ' <span class="badge g">tuya</span>' : ""}<div class="muted small">${esc(t.desc || t.routines.map((r) => `${(r.days || []).map((d) => DSH[d]).join("/") || "—"} ${r.name}`).join(" · "))}</div>
    <details class="small"><summary>Ver ejercicios</summary>${t.routines.map((r) => `<div class="mt"><b>${esc(r.name)}</b>: ${r.exercises.map((e) => `${esc(e.name)} <span class="muted">${(e.sets || []).length}×${esc(e.sets?.[0]?.reps ?? "")}</span>`).join(" · ")}</div>`).join("")}</details></div>
    <span class="row gap"><button class="btn small primary" data-a="tplLoad" data-id="${t.id}">Cargar</button>${t.own ? `<button class="btn small ghost" data-a="tplDel" data-id="${t.id}" title="Eliminar plantilla">✕</button>` : ""}</span></div>`).join("")}
  ${n ? `<button class="btn block mt" data-a="tplSave">⭐ Guardar las rutinas actuales de ${esc((c.name || "").split(" ")[0])} como plantilla</button>` : ""}`);
});
act("tplLoad", async (el) => { const t = (await allTemplates()).find((x) => x.id === el.dataset.id); if (!t) return; closeSheet(); await loadRoutineSet(t, `cargadas desde “${t.name}”`); });
act("tplDel", async (el) => { const mine = await myTemplates(), t = mine.find((x) => x.id === el.dataset.id); if (!t || !(await confirmBox(`¿Eliminar la plantilla “${t.name}”?${BUILTIN_TEMPLATES.some((b) => nkx(b.name) === nkx(t.name)) ? " Vuelve la de fábrica." : ""}`, "Eliminar"))) return; await db.set("library/templates", { items: mine.filter((x) => x.id !== t.id) }, false); toast("Plantilla eliminada"); closeSheet(); });
act("tplSave", async () => {
  const c = await getClient(CW.cid), routines = routinesInOrder(c, await getRoutines(CW.cid)), mine = await myTemplates();
  const name = (await promptBox("Nombre de la plantilla (usa el mismo nombre de una plantilla para reemplazarla)", routines.map((r) => r.name).join(" / ")))?.trim(); if (!name) return;
  const sched = c.schedule || {}, daysOf = (id) => [0, 1, 2, 3, 4, 5, 6].filter((d) => sched[d] === id);
  const t = { id: "my-" + uid(), name, at: Date.now(), ...(isRotation(c) ? { rotation: { perWeek: c.rotation.perWeek, days: c.rotation.days, minRest: c.rotation.minRest } } : {}),
    routines: routines.map((r) => ({ name: r.name, note: r.note || "", days: daysOf(r.id), exercises: (r.exercises || []).map((e) => ({ name: e.name, sets: (e.sets || []).map((x) => ({ reps: x.reps ?? "", rir: x.rir ?? "" })), notes: e.notes || "", ...(e.uni != null ? { uni: e.uni } : {}), ...(e.pair ? { pair: true } : {}), ...(e.tempo ? { tempo: e.tempo } : {}), ...(e.rest ? { rest: e.rest } : {}) })) })) };
  const i = mine.findIndex((x) => nkx(x.name) === nkx(name));
  if (i >= 0 && !(await confirmBox(`Ya tienes la plantilla “${mine[i].name}”. ¿Reemplazarla?`, "Reemplazar"))) return;
  if (i >= 0) mine[i] = { ...t, id: mine[i].id }; else mine.push(t);
  await db.set("library/templates", { items: mine }, false); closeSheet(); toast(`Plantilla “${name}” guardada`);
});
act("rNew", () => { RE = { at: Date.now(), cid: CW.cid, r: { id: uid(), name: "Nueva rutina", exercises: [], isNew: true }, orig: "[]" }; refresh(); });
// ---------- Series por grupo muscular a la semana (v1.65): series de cada rutina × veces que toca en la semana
// (calendario: días asignados; rotación: veces por semana repartidas entre sus rutinas). Grupo = el de la biblioteca o adivinado por el nombre.
export function muscleTotals(routines, lib, times) {
  const tot = {}, who = {}, libG = (e) => (lib.find((l) => l.id === e.libId || nkx(l.name) === nkx(e.name))?.group) || guessMuscle(e.name) || "Sin grupo";
  for (const r of routines) { const t = times(r); if (!t) continue; for (const e of r.exercises || []) { const g = libG(e), n = (e.sets || []).length * t; if (!n) continue; tot[g] = (tot[g] || 0) + n; (who[g] ||= []).push(e.name); } }
  return { tot, who, keys: [...MUSCLES, "Sin grupo"].filter((g) => tot[g] && g !== "Cardio") };
}
function muscleCard(c, routines, lib) {
  if (!routines.length) return "";
  const sched = c.schedule || {}, rot = isRotation(c), per = rot ? (+c.rotation.perWeek || 3) / c.rotation.order.length : 0;
  const times = (r) => (rot ? (c.rotation.order.includes(r.id) ? per : 0) : [0, 1, 2, 3, 4, 5, 6].filter((d) => sched[d] === r.id).length);
  const { tot, who, keys } = muscleTotals(routines, lib, times); if (!keys.length) return "";
  const mx = Math.max(...keys.map((g) => tot[g]));
  return `<details class="card-d mus"><summary class="card-t">Series por grupo muscular a la semana <small class="muted">${keys.map((g) => `${g} ${String(r1(tot[g])).replace(".", ",")}`).slice(0, 6).join(" · ")}${keys.length > 6 ? " …" : ""}</small></summary>
    <div class="musg">${keys.map((g) => `<div title="${esc([...new Set(who[g])].join(", "))}"><span>${g}</span><i style="width:${(tot[g] / mx) * 100}%"></i><b>${String(r1(tot[g])).replace(".", ",")}</b></div>`).join("")}</div>
    <p class="muted small">Series de trabajo de cada rutina × las veces que toca en la semana${rot ? " (rotación: " + (+c.rotation.perWeek || 3) + " entrenamientos repartidos entre sus rutinas)" : ""}. Cada ejercicio suma a un solo grupo (el de la Biblioteca; pasa el mouse para ver los ejercicios).</p></details>`;
}
// v1.106 (Joaquín: "me cuesta leer el progreso"): cada semana en la tabla se lee por serie: lo que hizo (kg × reps · RIR),
// el kg que le sugeriste (🎯, verde si lo alcanzó), el cambio vs la semana anterior (+kg / ±reps contando el RIR), alertas (!)
// y un veredicto del ejercicio (Progresó / Se mantuvo / Bajó / Técnica peor). Sus comentarios van destacados en amarillo y
// todo lo que tiene explicación se ve al pasar el mouse, al instante (data-tip, ver ui.js).
const fW = (w) => String(w ?? "").replace(".", ",");
const rirT = (v) => (v === "" || v == null ? "" : v === "F" ? "Fallo" : "RIR " + v);
const nRp = (n) => `${n} rep${Math.abs(n) === 1 ? "" : "s"}`;
function dChip(y, p) {
  if (!p || p.w === "" || p.w == null || p.r === "" || p.r == null || y.w === "" || y.r === "") return "";
  const dw = r1((+y.w || 0) - (+p.w || 0)), dr = repsDelta(y, p), k = blockSetK(y, p) || "eq";
  const t = !dw && !dr ? "=" : [dw ? `${dw > 0 ? "+" : "−"}${fW(Math.abs(dw))} kg` : "", dr ? `${dr > 0 ? "+" : "−"}${nRp(Math.abs(dr))}` : ""].filter(Boolean).join(" ");
  return `<span class="dch ${k}" data-tip="${esc(`Semana anterior: ${p.w} kg × ${p.r}${rirT(p.rir) ? " · " + rirT(p.rir) : ""}. Las reps cuentan el RIR (8 RIR 1 = 9 RIR 0).`)}">${t}</span>`;
}
function sugChip(y, t) {
  if (!t || t.w === "" || t.w == null) return "";
  if (isNaN(+String(t.w).replace(",", "."))) return `<span class="sug" data-tip="${esc(`Lo que le sugeriste en kg: ${t.w}`)}">🎯 ${esc(t.w)}</span>`;
  if (y.w === "" || y.w == null) return "";
  const ok = +y.w >= +String(t.w).replace(",", ".");
  return `<span class="sugk ${ok ? "ok" : "low"}" data-tip="${esc(`Kg sugerido: ${fW(t.w)} · hizo ${fW(y.w)} kg${ok ? "" : " (menos de lo sugerido)"}`)}">🎯 ${fW(t.w)}</span>`;
}
function cellVerdict(cl, pv) {
  if (!cl?.sets?.length) return null;
  if (cl.tech === "peor") return { k: "bad", t: "⚠ Técnica peor" };
  if (!pv?.sets?.length) return null;
  const ks = cl.sets.map((y, j) => blockSetK(y, pv.sets[j])), f = ks[0], rest = ks.slice(1);
  if (f === "up") return { k: "up", t: rest.includes("down") ? "▲ Progresó (la 2ª bajó)" : "▲ Progresó" };
  if (f === "down") return rest.includes("up") ? { k: "part", t: "↕ Mixto" } : { k: "down", t: "▼ Bajó" };
  if (rest.includes("up")) return { k: "up", t: "▲ Progresó" };
  return { k: "same", t: rest.includes("down") ? "= Se mantuvo (la 2ª bajó)" : "= Se mantuvo" };
}
function wkCell(cl, pv, wk, last) {
  const pl = planStr(cl.plan), chg = pv && planStr(pv.plan) !== pl, fl = setFlags(cl.sets), V = cellVerdict(cl, pv), d = cl.date ? fmtDate(cl.date) : "";
  const side = (w, r, rir) => `<b>${fW(w) || "–"}</b><span class="x">×</span><b>${r || "–"}</b>${rirT(rir) ? `<small>${esc(rirT(rir))}</small>` : ""}`;
  const rows = cl.sets.map((y, j) => `<div class="sr ${blockSetK(y, pv?.sets?.[j])}"><i>S${j + 1}</i><span class="sv">${side(y.w, y.r, y.rir)}${y.w2 !== undefined ? `<span class="sep">|</span>${side(y.w2, y.r2, y.rir2 ?? y.rir)}` : ""}</span>${sugChip(y, cl.plan?.[j])}${dChip(y, pv?.sets?.[j])}${fl[j]?.length ? `<span class="flag" data-tip="${esc(fl[j].join("\n"))}">!</span>` : ""}</div>`).join("");
  return `<td class="wkc ${last ? "last" : ""}" data-l="Semana ${+wk.slice(1)}${last ? " · última" : ""}">
    <div class="wkhd"><span class="pl ${chg ? "chg" : ""}" data-tip="${esc(`Lo que le indicaste: ${pl || "libre"}${chg ? " (cambió vs la semana anterior)" : ""}`)}">${esc(pl || "libre")}</span>${d ? `<small class="muted">${d}</small>` : ""}</div>
    ${rows || '<div class="muted small">sin datos</div>'}
    ${V || cl.tech === "mejor" || cl.replaced ? `<div class="vrow">${V ? `<span class="verd ${V.k}">${V.t}</span>` : ""}${cl.tech === "mejor" ? `<span class="badge tech-mejor" data-tip="Marcó técnica mejor que la vez anterior">técnica ↑</span>` : ""}${cl.replaced ? `<span class="repl" data-tip="${esc("Hizo un reemplazo" + (cl.name ? ": " + cl.name : ""))}">⇄ reemplazo</span>` : ""}</div>` : ""}
    ${cl.notes.map((n) => `<div class="cnote" data-tip="${esc(n)}">💬 ${esc(n)}</div>`).join("")}</td>`;
}
// Vista del bloque: lo indicado y lo hecho semana a semana, y la próxima semana editable en la misma tabla
function blockGrid(c, r, sessions, rv) {
  const B = routineBlock(r, sessions), weeks = B.weeks;
  // Semana a la que van los cambios (igual que al guardar): la siguiente si ya se abrió la revisión; si no, la actual (o la 1 si aún no parte)
  const T = targetWeek(c, sessions), rs = routineReview(r, T, sessions);
  const TR = targetWeek(c, sessions, ymd(), r.id), nextN = TR.n; // semana en que el cliente verá lo que ajustes en ESTA rutina
  migrateWSug(r);
  wWeekCheck(r, TR, sessions, c);
  // v1.68: verde/rojo contando el RIR (16×9 RIR 0 = 16×8 RIR 1 → neutro); unilateral mira los dos lados
  const prog = (y, p) => blockSetK(y, p);
  const rirS = (v) => (v === "" || v == null ? "" : v === "F" ? "Fallo" : "RIR " + esc(v));
  const flagI = (t) => (t.length ? ` <span class="flag" data-a="flagInfo" title="${esc(t.join("\n"))}">?</span>` : "");
  const repsTxt = (e) => (e.sets || []).map((x) => x.reps ?? "").join(", "), rirTxt = (e) => [...new Set((e.sets || []).map((x) => x.rir ?? ""))].join(", ");
  const dirty = exDiff(r.exercises, RE.orig) || (r.note || "") !== (RE.origNote || "") || r.isNew;
  const hasCh = changesWeek(r, sessions) === T.key;
  // v1.143.0: el orden en que hizo la última sesión de esta rutina, también aquí donde se hacen los ajustes
  const lastS = sessions.filter((x) => x.routineId === r.id && x.status === "fin").sort((a, b) => (b.startedAt || 0) - (a.startedAt || 0))[0];
  const oi = lastS && orderInfo(lastS);
  const ordTag = (e) => { const i = lastS?.exercises.findIndex((q) => q.exId === e.id && !q.extra) ?? -1, m = i >= 0 ? oi?.seq.find((q) => q.k === i) : null; if (!m) return "";
    const pos = oi.seq.filter((q) => !q.extra && q.real <= m.real).length;
    return pos === m.plan ? `<span class="ordtag ok">✓ Hecho ${pos}°</span>` : `<span class="ordtag chg">🔀 Hecho ${pos}° · iba ${m.plan}°</span>`; };
  const ordTop = oi ? `<div class="ordtop ${oi.changed ? "chg" : ""}"><div><b>${oi.changed ? "🔀 Cambió el orden" : "✓ Hizo los ejercicios en el orden que correspondía"}</b> <small class="muted">· ${fmtDate(lastS.date)}</small></div>${oi.changed ? `<ol>${oi.seq.filter((q) => !q.extra).map((q) => `<li>${esc(q.name)}</li>`).join("")}</ol>` : ""}</div>` : "";
  return `<div class="card blk" id="blk-${r.id}" data-rdirty><div class="row between"><div class="card-t">${esc(r.name)} · semana a semana</div><span class="row gap">${rs.k === "ok"
    ? `<label class="revck on"><input type="checkbox" checked data-a-change="rRevUndo" data-id="${r.id}"> ✓ Revisada · ${rs.same ? "sin cambios" : "ajustes listos"} para la semana ${nextN}</label>`
    : `<label class="revck"><input type="checkbox" data-a-change="rRevOk" data-id="${r.id}" data-w="${T.key}" data-same="${hasCh ? "" : "1"}"> Marcar revisada · ${hasCh ? "ajustes listos" : "sin cambios"}</label>`}</span></div>
  ${(() => { const l = sessions.filter((x) => x.routineId === r.id && x.status === "fin").sort((a, b) => (b.startedAt || 0) - (a.startedAt || 0))[0]; return l?.otherGym && r.exercises.some((e) => !(l.otherGym.keep || []).includes(e.id)) ? `<p class="note small">🏋️ El último (${fmtDate(l.date)}) fue en otro gimnasio${l.otherGym.name ? ` (${esc(l.otherGym.name)})` : ""}: ${(l.otherGym.keep || []).length ? "solo los ejercicios que mantuvo entran" : "sus pesos no entran"} en esta tabla. Lo que hizo está arriba, en sus entrenamientos.</p>` : ""; })()}
  ${ordTop}
  <label>Comentario general de la rutina (lo ve al empezarla)<textarea rows="2" id="rnote-${r.id}" data-rid="${r.id}" data-a-change="rNote" placeholder="Ej: Esta semana sube un poco el peso en los multiarticulares y cuida la bajada en todo.">${esc(r.note || "")}</textarea></label>
  <div class="bxs">${r.exercises.map((e, k) => { const cs = B.exs.find((x) => x.e.id === e.id)?.cells || {};
    // v1.66 (pedido de Joaquín): lo que cambia respecto de lo indicado la semana anterior (series, reps o RIR) se pinta en rojo
    const bw = B.weeks.filter((wk) => wk < T.key && cs[wk]?.plan?.length).pop(), base = bw ? cs[bw].plan : null;
    const bv = (j, f) => (base?.[j] ? String(base[j][f] ?? "") : null), dif = (v, j, f) => base && (bv(j, f) === null || String(v ?? "") !== bv(j, f)) ? "chg" : "";
    const lm = limitsFor(c, e.name, RE?.lib || []);
    // v1.106.2 (Joaquín: "ocupa mucho espacio… prefiero más largo para abajo que para los lados"): un bloque por ejercicio.
    // Izquierda: la ÚLTIMA sesión vs la anterior. Derecha: lo que va a hacer. Debajo, las semanas anteriores en una línea cada una.
    const wd = B.weeks.filter((wk) => cs[wk]?.sets?.length), lk = wd[wd.length - 1], last = lk ? cs[lk] : null;
    // v1.136.0: un reemplazo SOS es otro ejercicio: cada semana se compara con la anterior en que hizo ese mismo
    const like = (a, b) => (!a.replaced && !b.replaced) || a.name === b.name, before = (i) => cs[wd.slice(0, i).filter((w) => like(cs[w], cs[wd[i]])).pop()] || null;
    const pv = last ? before(wd.length - 1) : null, own = [...wd].reverse().map((w) => cs[w]).find((x) => !x.replaced) || null;
    const V = last ? cellVerdict(last, pv) : null;
    const line = (wk) => { const cl = cs[wk], p = before(wd.indexOf(wk)), v = cellVerdict(cl, p);
      return `<div class="hl"><span class="hw">Sem ${+wk.slice(1)}</span>${cl.replaced ? `<span class="swaptag">⇄ ${esc(cl.name)}</span>` : ""}<span class="muted">${cl.date ? fmtDate(cl.date) : ""}</span><span class="hp">${esc(planStr(cl.plan) || "libre")}</span><span class="hs">${cl.sets.map((y) => `${fW(y.w) || "–"}×${y.r || "–"}${y.w2 !== undefined ? ` | ${fW(y.w2) || "–"}×${y.r2 || "–"}` : ""}`).join(" · ")}</span>${v ? `<span class="hv ${v.k}">${v.t}</span>` : ""}${cl.notes.length ? `<span class="cnote in" data-tip="${esc(cl.notes.join("\n"))}">💬</span>` : ""}</div>`; };
    const older = wd.slice(0, -1).slice(-3).reverse();
    const vs1 = (() => { const fw = wd.find((w) => like(cs[w], last || {})); if (!fw || fw === lk) return ""; const f = cs[fw].sets, l = last.sets; const out = l.slice(0, 2).map((y, j) => { const a = f[j]; if (!a || y.w === "" || a.w === "" || y.w == null || a.w == null) return ""; const dw = r1((+y.w || 0) - (+a.w || 0)), dr = repsDelta(y, a); return `S${j + 1} <b class="${dw > 0 ? "g" : dw < 0 ? "r" : ""}">${dw > 0 ? "+" : ""}${fW(dw)} kg</b> <span class="${dr > 0 ? "g" : dr < 0 ? "r" : "muted"}">${dr > 0 ? "+" : ""}${dr} reps</span>`; }).filter(Boolean); return out.length ? `<div class="hl vs1l" data-tip="Última sesión vs la primera de esta rutina (reps contando el RIR)"><span class="hw">vs 1ª vez</span>${out.join(" · ")}</div>` : ""; })();
    const swapped = !!last?.replaced;
    return `<div class="bx v-${swapped ? "swap" : V?.k || "none"}"><div class="bx-h"><b>${k + 1}. ${esc(e.name || "—")}</b><button class="lnk" data-a="exTrendC" data-k="${k}" data-tip="1RM estimado sesión a sesión">📈</button>${lm.length ? `<span class="limtag ${lm[0].mode}" data-tip="${esc(lm.map((l) => `${LIMIT_MODE[l.mode]}: ${l.title || l.target}${l.notes ? " · " + l.notes : ""}`).join("\n"))}">🩹 ${LIMIT_MODE[lm[0].mode]}</span>` : ""}${V ? `<span class="verd ${V.k}">${V.t}</span>` : ""}${last?.tech === "mejor" ? `<span class="badge tech-mejor">técnica ↑</span>` : ""}${swapped ? `<span class="swaptag">⇄ Reemplazado</span>` : ""}${ordTag(e)}
        <span class="bx-opts"><label class="unick" data-tip="El cliente anota cada serie por lado (izquierda y derecha)"><input type="checkbox" ${(e.uni ?? isUniName(e.name)) ? "checked" : ""} data-a-change="exUni" data-rid="${r.id}" data-k="${k}"> Unilateral</label>${k < r.exercises.length - 1 || e.pair ? `<label class="unick" data-tip="Se hace seguido con el siguiente ejercicio y el descanso va después de los dos"><input type="checkbox" ${e.pair ? "checked" : ""} data-a-change="exPair" data-rid="${r.id}" data-k="${k}"> Biserie con el siguiente</label>` : ""}${k && r.exercises[k - 1]?.pair ? `<small class="pairtag">↳ en biserie con el anterior</small>` : ""}</span></div>
      ${swapped ? `<div class="swapit">${swapHtml(last.replaced, last.name)}<div class="small muted">No se compara con el kg objetivo del original${pv ? "; el resultado de arriba es contra la vez anterior con este mismo ejercicio" : ""}.</div></div>` : ""}
      <div class="bx-g"><div class="bx-last">${last ? `<div class="bx-lt"><b>Semana ${+lk.slice(1)}</b> · ${last.date ? fmtDate(last.date) : ""} · <span class="pl ${pv && planStr(pv.plan) !== planStr(last.plan) ? "chg" : ""}" data-tip="Lo que le indicaste">${esc(planStr(last.plan) || "libre")}</span></div>
          ${(() => { const fl = setFlags(last.sets); const side = (w, rr, rir) => `<b>${fW(w) || "–"}</b><span class="x">×</span><b>${rr || "–"}</b>${rirT(rir) ? `<small>${esc(rirT(rir))}</small>` : ""}`; return last.sets.map((y, j) => `<div class="sr"><i>S${j + 1}</i><span class="sv">${side(y.w, y.r, y.rir)}${y.w2 !== undefined ? `<span class="sep">|</span>${side(y.w2, y.r2, y.rir2 ?? y.rir)}` : ""}</span>${swapped ? "" : sugChip(y, last.plan?.[j])}${dChip(y, pv?.sets?.[j])}${fl[j]?.length ? `<span class="flag" data-tip="${esc(fl[j].join("\n"))}">!</span>` : ""}</div>`).join(""); })()}
          ${last.notes.map((n) => `<div class="cnote" data-tip="${esc(n)}">💬 ${esc(n)}</div>`).join("")}` : `<div class="muted small">Aún no lo hace${weeks.length ? "" : " (rutina sin entrenamientos)"}.</div>`}</div>
        <div class="bx-next"><div class="bx-lt"><b>Semana ${nextN}</b> · lo que va a hacer ${lastWs(own) ? `<button class="btn tiny wlast" data-a="wLast" data-rid="${r.id}" data-k="${k}" data-ws="${lastWs(own)}" data-tip="Pone como kg sugerido de cada serie lo que hizo en su última sesión (${esc(lastWs(own).split(",").map((v) => v || "–").join(" · "))} kg)">⤵ Repetir kg de la última</button>` : ""} <label class="nser">Series <input type="number" min="0" max="10" value="${(e.sets || []).length}" data-a-change="gSets" data-rid="${r.id}" data-k="${k}" class="${base && base.length !== (e.sets || []).length ? "chg" : ""}" ${base ? `data-tip="La semana anterior: ${base.length} series"` : ""}></label></div>
          <div class="psets">${(e.sets || []).map((x, j) => `<span class="ps"><small>S${j + 1}</small><input class="${dif(x.reps, j, "reps")}" ${base ? `data-base="${esc(bv(j, "reps") ?? "\u0000")}"` : ""} value="${esc(x.reps ?? "")}" data-a-change="setF" data-rid="${r.id}" data-k="${k}" data-j="${j}" data-f="reps" placeholder="8-10" title="Repeticiones de la serie ${j + 1}${base && bv(j, "reps") !== null ? ` (semana anterior: ${esc(bv(j, "reps") || "–")})` : ""}"><select class="${dif(x.rir, j, "rir")}" ${base ? `data-base="${esc(bv(j, "rir") ?? "\u0000")}"` : ""} data-a-change="setF" data-rid="${r.id}" data-k="${k}" data-j="${j}" data-f="rir" title="RIR de la serie ${j + 1}">${["", "F", 0, 1, 2, 3, 4, 5].map((v) => `<option value="${v}" ${String(x.rir ?? "") === String(v) ? "selected" : ""}>${v === "" ? "RIR –" : v === "F" ? "Fallo" : "RIR " + v}</option>`).join("")}</select><input class="kgs" value="${esc(x.w ?? "")}" data-a-change="setF" data-rid="${r.id}" data-k="${k}" data-j="${j}" data-f="w" placeholder="kg" inputmode="decimal" title="Kg sugerido de la serie ${j + 1} (opcional)"></span>`).join("") || '<span class="muted small">Pon cuántas series</span>'}</div>
          <input class="wnote" value="${esc(e.weekNote || "")}" data-a-change="exF" data-rid="${r.id}" data-k="${k}" data-f="weekNote" placeholder="Comentario del ejercicio (ej: controla la bajada)">${exVidCell(e, k)}</div></div>
      ${older.length || vs1 ? `<div class="bx-hist">${older.map(line).join("")}${vs1}</div>` : ""}</div>`; }).join("")}</div>
  <div class="blk-leg small"><span><span class="dch up">+2,5 kg</span><span class="dch down">−1 rep</span><span class="dch eq">=</span> vs la semana anterior (reps contando el RIR)</span><span><span class="sug ok">🎯 40</span><span class="sug low">🎯 40</span> kg que sugeriste: verde si lo alcanzó</span><span><span class="flag">!</span> algo raro (pasa el mouse)</span><span><span class="cnote in">💬</span> comentario del cliente</span><span><b class="r">rojo</b> en lo indicado o en la semana que viene = cambió</span></div>
  <p class="muted small">El kg sugerido se borra solo cuando pasas a ajustar la semana siguiente. En reps puedes poner una por serie separadas por coma (“8, 6”) o una sola para todas. ${weeks.length ? "" : "Aún no hay entrenamientos de esta rutina."}</p></div>`;
}
// v1.111.0 (Joaquín: "en la retro dame la opción de poner en el peso sugerido el peso que hizo su última sesión"):
// "⤵ kg de la última" por ejercicio y un botón para todos. Copia el kg de cada serie de su última sesión de ESTA rutina
// (unilateral: el del lado izquierdo; si ahora tiene más series que esa vez, repite el de la última serie).
const lastWs = (cell) => { const L = (cell?.sets || []).map((y) => (y.w === "" || y.w == null ? "" : String(y.w))); return L.some((v) => v !== "") ? L.join(",") : ""; };
function putLastW(k, ws) {
  const e = RE.r.exercises[k], L = ws.split(","); let n = 0;
  (e.sets || []).forEach((x, j) => { const v = L[Math.min(j, L.length - 1)]; if (v === "" || v == null) return; x.w = v; n++;
    const inp = document.querySelector(`input.kgs[data-rid="${RE.r.id}"][data-k="${k}"][data-j="${j}"]`); if (inp) inp.value = v; });
  if (n && RE.T) RE.r.wWeek = RE.T;
  const b = document.getElementById("rDirty"); if (b && n) b.hidden = false;
  return n;
}
act("wLast", (el) => { if (wrongR(el)) return; const n = putLastW(+el.dataset.k, el.dataset.ws); toast(n ? "Kg de la última sesión puesto como sugerido" : "No hay kg en su última sesión"); });
act("rDetail", (el) => { RE.openDetail = !el.parentElement.open; });
act("rCfg", (el) => { if (RE) RE.openCfg = !el.parentElement.open; });
act("rNote", (el) => { if (wrongR(el)) return; RE.r.note = el.value; });
act("gSets", (el) => { if (wrongR(el)) return; const e = RE.r.exercises[+el.dataset.k], n = Math.max(0, Math.min(10, num(el.value) || 0)); e.sets ||= []; while (e.sets.length < n) e.sets.push({ ...(e.sets[e.sets.length - 1] || { reps: "8-10", rir: 1 }) }); e.sets.length = n; refresh(); });
act("gReps", (el) => { const e = RE.r.exercises[+el.dataset.k], v = el.value.split(",").map((x) => x.trim()).filter(Boolean); if (!v.length) return; (e.sets || []).forEach((x, j) => (x.reps = v[Math.min(j, v.length - 1)])); refresh(); });
act("gRir", (el) => { const e = RE.r.exercises[+el.dataset.k], v = el.value.split(",").map((x) => x.trim()); if (!v.length) return; (e.sets || []).forEach((x, j) => { const t = v[Math.min(j, v.length - 1)]; x.rir = t === "" ? "" : t.toUpperCase() === "F" ? "F" : +t; }); refresh(); });
function routineEditor(r, lib) {
  const T = ["Excéntrica", "Pausa abajo", "Concéntrica", "Pausa arriba"];
  return `<div class="card" id="red-${r.id}" data-rdirty><p class="muted small">Lo fijo de cada ejercicio (no cambia semana a semana): nombre y orden, video, tips de ejecución, tempo, descanso y reemplazos. Las series, reps, RIR, kg sugerido y comentarios de cada semana van en la tabla de arriba.</p><div class="row gap"><input class="h-in" value="${esc(r.name)}" data-a-change="rName" placeholder="Nombre de la rutina"><button class="btn ghost" data-a="rDup">Duplicar</button><button class="btn danger" data-a="rDel">Eliminar</button></div>
    <div class="rcolors"><small class="muted">Color de la rutina (semana y calendario):</small>${RCOLORS.map((col) => `<button class="${r.color === col ? "on" : ""}" style="background:${col}" data-a="rColor" data-c="${col}" title="${col}"></button>`).join("")}${r.color ? `<button class="lnk" data-a="rColor" data-c="" style="width:auto;height:auto;background:none">automático</button>` : ""}</div>
  ${r.exercises.map((e, k) => { const tp = String(e.tempo || "").split("-"); return `<div class="exed"><div class="row gap"><b class="exn">${k + 1}</b><input class="grow exname" list="exlib" value="${esc(e.name)}" data-a-change="exF" data-k="${k}" data-f="name" placeholder="Ejercicio (escribe y elige de la biblioteca)">
    <button class="icon-btn" data-a="exMove" data-k="${k}" data-n="-1" title="Subir">↑</button><button class="icon-btn" data-a="exMove" data-k="${k}" data-n="1" title="Bajar">↓</button><button class="icon-btn" data-a="exDel" data-k="${k}" title="Quitar">✕</button></div>
    <div class="exgrid"><div><label>Descanso sugerido (s)<input type="number" value="${e.rest || ""}" data-a-change="exF" data-k="${k}" data-f="rest" placeholder="180"></label>
      <div class="small muted">Tempo (segundos)</div><div class="tempo">${T.map((l, i) => `<label>${l}<input type="number" min="0" value="${esc(tp[i] ?? "")}" data-a-change="tempoF" data-k="${k}" data-i="${i}" placeholder="–"></label>`).join("")}</div></div></div>
    <label>Link del video (YouTube, Drive… o uno de tus videos de la app)<input list="appvids" value="${esc(e.video || "")}" data-a-change="exF" data-k="${k}" data-f="video">${ownVideo(e.name) ? `<small class="muted">🎥 Ya tiene tu video de la app: ${esc(ownVideo(e.name).name)}</small>` : ""}</label><datalist id="appvids">${EX_VIDEOS.map((v) => `<option value="${v.file}">${esc(v.name)}</option>`).join("")}</datalist>
    <label>Tips de ejecución (uno por línea; el cliente los ve como punteo)<textarea rows="3" data-a-change="exF" data-k="${k}" data-f="notes">${esc(String(e.notes || "").split(/\s*(?:\n|•)\s*/).filter(Boolean).join("\n"))}</textarea></label>
    <details ${e.alts?.length ? "open" : ""}><summary class="small"><b>Reemplazos de emergencia (${(e.alts || []).length})</b> · si la máquina está ocupada</summary>
      ${(e.alts || []).map((x, j) => `<div class="alt"><div class="row gap"><input class="grow" list="exlib" value="${esc(x.name)}" data-a-change="altF" data-k="${k}" data-j="${j}" data-f="name" placeholder="Ejercicio de reemplazo"><input class="grow" value="${esc(x.video || "")}" data-a-change="altF" data-k="${k}" data-j="${j}" data-f="video" placeholder="Link del video"><button class="icon-btn" data-a="altDel" data-k="${k}" data-j="${j}">✕</button></div>
        <textarea rows="2" data-a-change="altF" data-k="${k}" data-j="${j}" data-f="tips" placeholder="Tips de este reemplazo (uno por línea)">${esc(x.tips || "")}</textarea></div>`).join("")}
      <button class="btn tiny" data-a="altAdd" data-k="${k}">＋ Reemplazo</button></details></div>`; }).join("")}
  <button class="btn" data-a="exAdd">＋ Añadir ejercicio</button></div>`;
}
// v1.68: si el campo pertenece a otra rutina (se cambió de pestaña con el campo aún activo), no se escribe en la rutina abierta.
// Así apareció "305" en un Jalón: era el kg de la Pantorrilla en Prensa (mismo n° de ejercicio en la otra rutina).
const wrongR = (el) => { if (el.dataset.rid && el.dataset.rid !== RE?.r?.id) { toast("Ese cambio era de otra rutina: no se guardó. Vuelve a escribirlo en su rutina.", 4000); return true; } return false; };
act("flagInfo", (el) => toast(el.title, 7000));
act("exTrendC", async (el) => { const e = RE?.r?.exercises?.[+el.dataset.k]; if (!e) return; sheet("Progreso · " + e.name, exTrendHtml(exTrend(await getSessions(RE.cid), RE.r.id, e.id, e.name, e), e.name), { wide: true }); });
// v1.68: el kg sugerido vale para una semana (r.wWeek). Al pasar a ajustar la semana siguiente se borra, siempre que esa
// semana ya se usó (hizo la rutina esa semana o la semana ya pasó). Rutinas antiguas sin wWeek: se asume la semana que se ajusta ahora.
function wWeekCheck(r, T, sessions, c) {
  if (RE?.r !== r) return;
  RE.T = T.key;
  const hasW = r.exercises.some((e) => (e.sets || []).some((x) => x.w != null && x.w !== ""));
  if (!r.wWeek) { r.wWeek = T.key; if (hasW && !r.isNew) db.set(`clients/${RE.cid}/routines/${r.id}`, { wWeek: T.key }); return; }
  if (r.wWeek >= T.key) return;
  if (!sessions.some((s) => s.routineId === r.id && s.status === "fin")) { r.wWeek = T.key; db.set(`clients/${RE.cid}/routines/${r.id}`, { wWeek: T.key }); return; } // v1.128.0: aún no la hace: el kg la espera
  const used = weekInfo(c, ymd()).key > r.wWeek || sessions.some((s) => s.routineId === r.id && s.status === "fin" && s.weekKey >= r.wWeek);
  if (!used) return;
  r.wWeek = T.key;
  if (!hasW) { db.set(`clients/${RE.cid}/routines/${r.id}`, { wWeek: T.key }); return; }
  r.exercises.forEach((e) => (e.sets || []).forEach((x) => delete x.w));
  const R = RE; setTimeout(() => saveRoutine(R, true).catch(console.error), 0);
}
act("setF", (el) => { if (wrongR(el)) return; const x = RE.r.exercises[+el.dataset.k].sets[+el.dataset.j]; const v = el.value.trim(), f = el.dataset.f; if (el.dataset.base != null) el.classList.toggle("chg", v !== el.dataset.base); if (f === "w") { if (v === "") delete x.w; else x.w = v.replace(",", "."); if (RE.T) RE.r.wWeek = RE.T; } else x[f] = f === "rir" ? (v === "" ? "" : v.toUpperCase() === "F" ? "F" : +v) : v; const d = $("#rDirty"); if (d) d.hidden = false; });
// ¿Hay cambios sin guardar en los ejercicios? Compara el contenido (sin importar el orden de las claves, números vs texto,
// campos vacíos ni la marca interna "changed"): Firestore puede devolver los mismos datos con otra forma.
const canonX = (v) => Array.isArray(v) ? v.map(canonX) : v && typeof v === "object" ? Object.keys(v).sort().filter((k) => k !== "changed" && v[k] !== "" && v[k] != null && !(Array.isArray(v[k]) && !v[k].length)).map((k) => [k, canonX(v[k])]) : String(v);
export const exDiff = (list, orig) => JSON.stringify(canonX(list || [])) !== JSON.stringify(canonX(JSON.parse(orig || "[]")));
// Antes el kg sugerido era uno por ejercicio (e.wSug, ej. "43 / 48"): se pasa a cada serie (sets[j].w) sin marcarlo como cambio
export function migrateWSug(r) {
  const mig = (list) => (list || []).forEach((e) => { if (!e.wSug) return; const v = String(e.wSug).split("/").map((x) => x.trim().replace(",", ".")).filter(Boolean); if (!(e.sets || []).some((x) => x.w)) (e.sets || []).forEach((x, j) => (x.w = v[Math.min(j, v.length - 1)])); delete e.wSug; });
  if (!(r.exercises || []).some((e) => e.wSug)) return;
  mig(r.exercises); if (RE?.r === r) { const o = JSON.parse(RE.orig || "[]"); mig(o); RE.orig = JSON.stringify(o); }
}
act("setAdd", (el) => { const e = RE.r.exercises[+el.dataset.k]; const l = e.sets[e.sets.length - 1] || { reps: "8-10", rir: 1 }; e.sets.push({ ...l }); refresh(); });
act("setDel", (el) => { RE.r.exercises[+el.dataset.k].sets.splice(+el.dataset.j, 1); refresh(); });
act("tempoF", (el) => { const e = RE.r.exercises[+el.dataset.k], t = String(e.tempo || "---").split("-"); while (t.length < 4) t.push(""); t[+el.dataset.i] = el.value; e.tempo = t.some((x) => x !== "") ? t.join("-") : ""; });
act("altF", async (el) => {
  const a = RE.r.exercises[+el.dataset.k].alts[+el.dataset.j]; a[el.dataset.f] = el.value;
  if (el.dataset.f === "name") { const l = ((await db.get("library/exercises"))?.items || []).find((x) => x.name === el.value); if (l) { a.video = a.video || l.video || ""; a.tips = a.tips || l.tips || ""; refresh(); } }
});
act("altAdd", (el) => { const e = RE.r.exercises[+el.dataset.k]; (e.alts ||= []).push({ name: "", video: "", tips: "" }); refresh(); });
act("altDel", (el) => { RE.r.exercises[+el.dataset.k].alts.splice(+el.dataset.j, 1); refresh(); });
const parseSets = (s) => s.split(/[,\n]/).map((x) => x.trim()).filter(Boolean).map((x) => { const [reps, rir] = x.split("@"); return { reps: reps.trim(), rir: rir == null ? "" : rir.trim() === "F" ? "F" : +rir }; });
act("rName", (el) => (RE.r.name = el.value));
act("mMenu", () => document.body.classList.toggle("mm-open")); // panel en el celular: muestra/oculta las opciones del menú
// ---------- Video del coach por ejercicio (v1.56): e.weekVideo = { url, name, at }. El cliente lo ve en la sesión, sobre ese ejercicio.
function exVidCell(e, k) {
  const v = e.weekVideo;
  if (v?.url) return `<div class="exvid on">🎥 <a href="${esc(v.url)}" target="_blank">${esc(v.name || "Video")}</a> <button class="lnk" data-a="exVidDel" data-k="${k}">Quitar</button></div>`;
  return `<div class="exvid">🎥 <label class="lnk">Subir<input type="file" accept="video/*" hidden data-a-change="exVidFile" data-k="${k}"></label>${recSupported() ? ` · <button class="lnk" data-a="exVidRec" data-k="${k}">Grabar</button>` : ""} · <button class="lnk" data-a="exVidLink" data-k="${k}">Link</button></div>`;
}
let EXV = null; // { k, blob, name, url }
function exVidSheet() {
  const X = EXV; if (!X) return; const e = RE.r.exercises[X.k];
  sheet(`Video para ${e?.name || "el ejercicio"}`, `<video src="${X.url}" controls playsinline style="width:100%;border-radius:12px"></video>
    <label>Título<input id="exvN" value="${esc(X.name || e?.name || "")}"></label>
    ${driveReady() ? `<button class="btn primary big" data-a="exVidUp">Subir a mi Drive y dejarlo en el ejercicio</button>` : `<p class="small"><span class="badge y">Falta conectar Google Drive</span></p>`}
    <p class="small muted" id="exvP">Lo ve en su próximo entrenamiento, arriba de este ejercicio.</p>`);
}
act("exVidFile", (el) => { const f = el.files?.[0]; el.value = ""; if (!f) return; if (EXV?.url) URL.revokeObjectURL(EXV.url); EXV = { k: +el.dataset.k, rid: RE.r.id, blob: f, name: f.name.replace(/\.[^.]+$/, ""), url: URL.createObjectURL(f) }; exVidSheet(); });
act("exVidRec", async (el) => { const k = +el.dataset.k; await startRecording({ name: `Video ${RE.r.exercises[k]?.name || "ejercicio"}`, guideHtml: "", onDone: ({ blob }) => { if (EXV?.url) URL.revokeObjectURL(EXV.url); EXV = { k, rid: RE.r.id, blob, name: RE.r.exercises[k]?.name || "Video", url: URL.createObjectURL(blob) }; exVidSheet(); } }); });
act("exVidUp", async () => { // con clic directo: si la subida parte sola, Chrome bloquea la ventana de permiso de Drive
  const X = EXV; if (!X) return; const name = $("#exvN")?.value.trim() || X.name, p = $("#exvP"), c = await getClient(RE.cid);
  try {
    const url = await uploadToDrive(X.blob, `${c?.name || "Cliente"} · ${RE.r.name} · ${name}`, (q) => { if (p) p.textContent = `Subiendo… ${Math.round(q * 100)} %`; });
    const wv = { url, name, at: Date.now() };
    if (RE?.r?.id === X.rid) { const e = RE.r.exercises[X.k]; if (e) e.weekVideo = wv; }
    else { const r = await db.get(`clients/${RE.cid}/routines/${X.rid}`); if (r?.exercises?.[X.k]) { r.exercises[X.k].weekVideo = wv; await db.set(`clients/${RE.cid}/routines/${X.rid}`, { exercises: r.exercises }); } }
    URL.revokeObjectURL(X.url); EXV = null; closeSheet(); toast("Video listo en el ejercicio ✓"); refresh();
  } catch (err) { toast("No se pudo subir: " + err.message, 5000); if (p) p.textContent = err.message; }
});
act("exVidLink", async (el) => { const u = await promptBox("Link del video (Drive, YouTube…)"); if (!u) return; const e = RE.r.exercises[+el.dataset.k]; e.weekVideo = { url: u.trim(), name: "Video", at: Date.now() }; refresh(); });
act("exVidDel", (el) => { const e = RE.r.exercises[+el.dataset.k]; delete e.weekVideo; e.weekVideo = null; refresh(); });
// Unilateral (izq/der) definido por el coach (v1.55): e.uni = true/false; si no se define, se adivina por el nombre ("uni", "unilateral")
act("exUni", (el) => { if (wrongR(el)) return; RE.r.exercises[+el.dataset.k].uni = el.checked; refresh(); });
// Biserie (v1.65): e.pair = true → este ejercicio y el siguiente se hacen seguidos (no cuenta como modificación para el cliente)
act("exPair", (el) => { if (wrongR(el)) return; RE.r.exercises[+el.dataset.k].pair = el.checked; refresh(); });
act("exF", async (el) => { if (wrongR(el)) return;
  const e = RE.r.exercises[+el.dataset.k], f = el.dataset.f;
  if (f === "name") {
    const v = el.value.trim(), lib = (await db.get("library/exercises"))?.items || [], l = lib.find((x) => x.name === v);
    if (!v || v === e.name) return;
    const same = renameLift(e, v, lib);
    // v1.136.0: otro ejercicio = ejercicio nuevo, con sus propios datos y sin el kg, video ni tips del anterior
    const t = same ? e : (RE.r.exercises[+el.dataset.k] = { id: uid(), name: v, sets: (e.sets || []).map(({ w, ...x }) => x), alts: [], ...(e.rest ? { rest: e.rest } : {}), ...(e.pair ? { pair: true } : {}) });
    if (l) Object.assign(t, { libId: l.id, video: (same && t.video) || l.video || "", notes: (same && t.notes) || l.tips || "", alts: same && t.alts?.length ? t.alts : (l.alts || []).map((a) => ({ name: a.name, video: a.video || "", tips: a.tips || "" })) });
    refresh(); return;
  }
  if (f === "sets") e.sets = parseSets(el.value);
  else if (f === "alts") e.alts = el.value.split(";").map((x) => x.trim()).filter(Boolean).map((x) => { const [name, video] = x.split("|").map((y) => y.trim()); return { name, video: video || "" }; });
  else if (f === "rest") e[f] = num(el.value);
  else e[f] = el.value;
});
act("exAdd", () => { RE.r.exercises.push({ id: uid(), name: "", sets: [{ reps: "8-10", rir: 1 }, { reps: "8-10", rir: 1 }], alts: [] }); refresh(); });
act("exDel", (el) => { RE.r.exercises.splice(+el.dataset.k, 1); refresh(); });
act("exMove", (el) => { const a = RE.r.exercises, k = +el.dataset.k, n = k + +el.dataset.n; if (n < 0 || n >= a.length) return; [a[k], a[n]] = [a[n], a[k]]; refresh(); });
// Guardar la rutina en edición. silent = guardado automático (sin re-dibujar ni avisar).
// Los cambios que ve el cliente se calculan contra cómo estaba la rutina ANTES de los cambios de esa semana (changes.base),
// así el guardado automático no apila pasos intermedios ("8 → 9", "9 → 10"): queda "8 → 10". Si deshaces todo, no queda aviso.
export async function saveRoutine(R, silent) {
  const cid = R.cid, r = R.r;
  // v1.118.0: ¿otro dispositivo (tu celular / otra pestaña) cambió esta rutina después de que la abriste aquí? Se pregunta antes de pisarla.
  const seen = r.updatedAt || R.at || 0;
  if (!r.isNew && seen) {
    const srv = await db.getServer(`clients/${cid}/routines/${r.id}`).catch(() => null);
    if (srv?.updatedAt && srv.updatedAt > seen + 1500) {
      const ok = await confirmBox(`“${r.name}” se modificó en otro dispositivo (${new Date(srv.updatedAt).toLocaleTimeString("es-CL", { hour: "2-digit", minute: "2-digit" })}) después de que la abriste aquí. ¿Reemplazarla con lo que tienes en esta pantalla?`, "Reemplazar");
      if (!ok) { R.at = Date.now(); R.r = JSON.parse(JSON.stringify({ id: r.id, ...srv })); R.orig = JSON.stringify(srv.exercises || []); R.origNote = srv.note || ""; toast("Cargué la versión del otro dispositivo"); refresh(); return; }
    }
  }
  const ss = await getSessions(cid), c = await getClient(cid), rv0 = reviewWindow(c, await getRoutines(cid), ss), w0 = weekInfo(c, ymd());
  // v1.51 (regla de Joaquín): si aún no entrena esta semana, los ajustes son para esta semana; si ya entrenó, para la siguiente.
  // Mientras tanto el cliente sigue con la versión anterior (routineFor usa changes.base).
  const w = targetWeek(c, ss, ymd(), r.id);
  // v1.124.0: ajustes guardados antes para una semana posterior (regla anterior) y la rutina aún no se hace: pasan a esta semana
  if (r.changes?.week && r.changes.week > w.key && !r.isNew) r.changes = { ...r.changes, week: w.key };
  const sameWk = r.changes?.week === w.key, hasBase = sameWk && r.changes.base != null;
  const old = JSON.parse(hasBase ? r.changes.base : R.orig), oldNote = hasBase ? r.changes.baseNote || "" : R.origNote || "";
  const pre = hasBase ? r.changes.pre || [] : sameWk ? r.changes.list || [] : []; // avisos guardados con la versión anterior (sin base)
  let list = [];
  if (!r.isNew) { const m = modsBetween(old, r.exercises); list = m.list; r.exercises.forEach((e) => (e.changed = m.ids.has(e.id))); }
  const all = [...pre, ...list];
  const libN = await libSyncRoutine(r.exercises).catch((err) => (console.error(err), 0)); // v1.94: los ejercicios y reemplazos nuevos entran a la biblioteca
  const data = { name: r.name, exercises: r.exercises, note: r.note || "", order: r.order ?? 0, updatedAt: Date.now(), ...(r.wWeek ? { wWeek: r.wWeek } : {}) };
  if (all.length) data.changes = { week: w.key, list: all, pre, base: JSON.stringify(old), baseNote: oldNote, at: Date.now() };
  else if (sameWk) data.changes = null; // deshiciste todo: el cliente no ve aviso de modificaciones
  // v1.67.9: historial de ajustes semana a semana (r.changesHist = { S02: [...], S03: [...] }) para verlos en el check-in de cada semana
  // antes de pisar los ajustes guardados de otra semana, quedan en el historial
  const prevWk = r.changes ? changesWeek(r, ss) : null, H0 = { ...(r.changesHist || {}) };
  if (prevWk && prevWk !== w.key && !H0[prevWk]) H0[prevWk] = routineMods(r, prevWk, ss).list;
  if (data.changes !== undefined || Object.keys(H0).length !== Object.keys(r.changesHist || {}).length) data.changesHist = { ...H0, ...(data.changes !== undefined ? { [w.key]: data.changes ? routineMods({ ...r, ...data }, w.key).list : null } : {}) };
  await db.set(`clients/${cid}/routines/${r.id}`, data); r.updatedAt = data.updatedAt;
  if (data.changes !== undefined) r.changes = data.changes;
  if (data.changesHist) r.changesHist = data.changesHist;
  // v1.53: la rutina ya NO se marca revisada sola al guardar; el coach la marca con "Revisada · ajustes listos"
  R.orig = JSON.stringify(r.exercises); R.origNote = r.note || ""; r.isNew = false;
  const libT = libN ? ` · ${libN} ejercicio${libN > 1 ? "s" : ""} nuevo${libN > 1 ? "s" : ""} en la biblioteca` : "";
  if (!silent) { toast((all.length ? `Guardado · ${all.length} cambio(s) marcados para el cliente` : "Guardado") + libT); refresh(); }
  else { resetAlerts(); if (libN) toast(`${libN} ejercicio${libN > 1 ? "s" : ""} nuevo${libN > 1 ? "s" : ""} agregado${libN > 1 ? "s" : ""} a la biblioteca`); }
}
act("rSave", () => saveRoutine(RE, false));
act("rColor", async (el) => { if (!RE?.r) return; const c = el.dataset.c || null; RE.r.color = c; await db.set(`clients/${RE.cid}/routines/${RE.r.id}`, { color: c }); refresh(); });
// Guardado automático y Deshacer (undo.js): la rutina que está abierta en Entrenamiento
undoSource("rutina", {
  ctx: () => (RE?.r && document.querySelector("[data-rdirty]") ? RE : null),
  key: (R) => `${R.cid}|${R.r.id}`,
  snap: (R) => ({ name: R.r.name, note: R.r.note || "", exercises: R.r.exercises }),
  apply: (R, x) => { R.r.name = x.name; R.r.note = x.note; R.r.exercises = JSON.parse(JSON.stringify(x.exercises)); refresh(); },
  save: (R) => saveRoutine(R, true)
});
afterActs.push(() => track());
act("rDup", async () => { const id = uid(); await db.set(`clients/${CW.cid}/routines/${id}`, { name: RE.r.name + " (copia)", exercises: RE.r.exercises.map((e) => ({ ...e, id: uid(), changed: false })) }); toast("Duplicada"); refresh(); });
act("rDel", async () => { if (!(await confirmBox("¿Eliminar la rutina " + RE.r.name + "? Los entrenamientos ya registrados se mantienen."))) return; forget("rutina"); await db.del(`clients/${CW.cid}/routines/${RE.r.id}`); RE = null; refresh(); });

// ---------- Alimentación de la semana
// v1.59: días cuyas calorías no calzan con sus macros (4·C + 9·L + 4·P) y los alimentos culpables
// (típico: "Añadir rápido" o un producto con solo calorías). Se le muestran al coach para revisar con el cliente.
const macK = (m) => 4 * m.cho + 9 * m.fat + 4 * m.prot;
const kcalOff = (t) => t.kcal > 150 && Math.abs(t.kcal - macK(t)) / t.kcal > 0.15;
function badItems(day) {
  const out = []; for (const items of Object.values(day?.meals || {})) for (const it of items) { const m = itemMacros(it); if (m.kcal > 40 && Math.abs(m.kcal - macK(m)) / m.kcal > 0.2) out.push({ name: it.name || "Sin nombre", k: m.kcal, km: macK(m) }); }
  return out;
}
// ---------- Completar macros faltantes (v1.60): alimentos registrados con calorías pero sin macros (ej. "Añadir rápido" con
// solo kcal). Se busca el alimento más parecido en la base (incluye KFC) y, MANTENIENDO las kcal que anotó el cliente, se le
// asignan los macros en la misma proporción que ese alimento (equivale a estimar los gramos con esas kcal).
const FIXSYN = [[/\bstrips?\b|\btiras?\b/, "kfc strips"], [/pop ?corn/, "kfc pop corn"], [/twister|wrap/, "kfc wrap clasico"], [/\bnugg?ets?\b/, "nuggets"], [/\balitas?\b|\balas\b/, "kfc alas"], [/papas? fritas?|french fries/, "papas fritas"]];
const normF = (x) => String(x || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9 ]/g, " ").replace(/\s+/g, " ").trim();
const STOPF = new Set(["de", "con", "el", "la", "los", "las", "y", "en", "a", "al", "del", "un", "una"]);
function bestFood(name) {
  let n = normF(name); for (const [re, rep] of FIXSYN) if (re.test(n)) { n = n.replace(re, " ") + " " + rep; }
  const tk = new Set(n.split(" ").filter((t) => t.length > 1 && !STOPF.has(t))); if (!tk.size) return null;
  const isK = tk.has("kfc");
  let best = null, bs = 0;
  for (const r of REAL_FOODS) {
    if (!(+r[2] > 0) || (isK && !/^KFC /.test(r[0]))) continue;
    const rt = new Set(normF(r[0]).split(" ").filter((t) => t.length > 1 && !STOPF.has(t)));
    let inter = 0; for (const t of tk) if (rt.has(t)) inter++;
    const sc = inter / (tk.size + rt.size - inter); if (sc > bs) { bs = sc; best = r; }
  }
  return bs >= 0.4 ? { r: best, score: bs } : null;
}
const noMacros = (it) => { const m = itemMacros(it); return m.kcal > 20 && 4 * m.cho + 9 * m.fat + 4 * m.prot < m.kcal * 0.5; };
async function fixScan(cid) {
  const days = await getDays(addDays(ymd(), -120), ymd(), cid), out = [];
  for (const [d, x] of Object.entries(days)) for (const [meal, items] of Object.entries(x.meals || {})) items.forEach((it, i) => {
    if (!noMacros(it)) return; const m = itemMacros(it), b = bestFood(it.name);
    if (!b) return out.push({ d, meal, i, it, kcal: m.kcal, match: null });
    const [nm, , k, c, f, p] = b.r, gEq = (m.kcal / k) * 100;
    out.push({ d, meal, i, it, kcal: m.kcal, match: nm, gEq, mac: { cho: (c * gEq) / 100, fat: (f * gEq) / 100, prot: (p * gEq) / 100 } });
  });
  return out.sort((a, b) => (a.d < b.d ? 1 : -1));
}
let FIX = null;
act("fixOpen", async () => {
  FIX = await fixScan(CW.cid); const ok = FIX.filter((x) => x.match);
  sheet("Completar macros faltantes", `<p class="small muted">Alimentos de los últimos 120 días que tienen calorías pero no macros. Se mantienen <b>las calorías que anotó</b> y se le asignan los macros del alimento más parecido de la base, en la misma proporción. Revisa la lista y desmarca lo que no corresponda.</p>
    <div class="fixl">${FIX.map((x, k) => `<label class="li fixr ${x.match ? "" : "muted"}"><input type="checkbox" ${x.match ? "checked" : "disabled"} data-k="${k}" class="fixck"><span><b>${esc(x.it.name)}</b> · ${fmtDate(x.d)} · ${esc(x.meal)} · ${r0(x.it.g || 0)} g · ${r0(x.kcal)} kcal<br><small>${x.match ? `→ como <b>${esc(x.match)}</b> (≈ ${r0(x.gEq)} g): C ${r1(x.mac.cho)} · L ${r1(x.mac.fat)} · P ${r1(x.mac.prot)}` : "Sin alimento parecido en la base: queda igual"}</small></span></label>`).join("") || '<p class="muted">No hay alimentos sin macros. ✓</p>'}</div>
    ${ok.length ? `<button class="btn primary big" data-a="fixGo">Completar ${ok.length} alimento${ok.length > 1 ? "s" : ""}</button>` : ""}`);
});
act("fixGo", async () => {
  const pick = new Set([...document.querySelectorAll(".fixck:checked")].map((e) => +e.dataset.k)), byDay = {};
  FIX.forEach((x, k) => { if (pick.has(k) && x.match) (byDay[x.d] ||= []).push(x); });
  let n = 0;
  for (const [d, list] of Object.entries(byDay)) {
    const day = await db.get(`clients/${CW.cid}/days/${d}`); if (!day?.meals) continue;
    for (const x of list) { const arr = day.meals[x.meal]; const it = arr?.[x.i]; if (!it || it.name !== x.it.name) continue;
      arr[x.i] = { ...it, per100: false, kcal: Math.round(x.kcal), cho: Math.round(x.mac.cho * 10) / 10, fat: Math.round(x.mac.fat * 10) / 10, prot: Math.round(x.mac.prot * 10) / 10, g: +it.g || Math.round(x.gEq), fixedFrom: x.match, fixedAt: Date.now() }; n++; }
    await db.set(`clients/${CW.cid}/days/${d}`, { meals: day.meals });
  }
  closeSheet(); toast(`Listo: ${n} alimento${n === 1 ? "" : "s"} con sus macros ✓`); refresh();
});
let BASE_POR = null;
const basePor = (name) => { if (!BASE_POR) { BASE_POR = new Map(); for (const r of REAL_FOODS) if (r[1] && r[6]) BASE_POR.set(String(r[0]).toLowerCase().trim(), [r[1], r[6]]); } return BASE_POR.get(String(name || "").toLowerCase().trim()); };
async function foodView(c0, w) {
  const c = applyStage(c0, w.first);
  const days = await getDays(w.first, w.last, c.id);
  const photos = (await db.query(`clients/${c.id}/photos`, [["week", "==", w.key]])).filter((p) => p.kind === "comida");
  // Resumen de la semana (19-nov): macros del día a día vs meta, cuánto comió de cada grupo en la semana,
  // lo más consumido y lo que comió que NO está en su plan (para ver si es habitual y ajustar el plan)
  const regDays = w.days.filter((d) => Object.values(days[d]?.meals || {}).some((m) => m.length));
  const OFFP = (await import("./offporc.js").catch(() => ({ OFF_POR: {} }))).OFF_POR;
  const grp = {}, freq = {};
  const stripN = (x) => String(x || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/\(.*?\)/g, " ").replace(/\s+/g, " ").trim();
  const planItems = []; for (const mn of c.menus || []) for (const m of mn.meals || []) for (const it of m.items || []) planItems.push({ n: stripN(it.name), cat: it.cat || "" });
  const inPlan = (it) => { const n = stripN(it.name), w0 = n.split(" ")[0]; return planItems.some((p) => p.n === n || n.startsWith(p.n + " ") || p.n.startsWith(n + " ") || (p.cat && p.cat === it.cat && p.n.split(" ")[0] === w0)); };
  for (const d of regDays) for (const items of Object.values(days[d].meals || {})) for (const it of items) {
    const f = (freq[it.name] ||= { n: 0, days: new Set(), g: 0, kcal: 0, it }); f.n++; f.days.add(d); f.g += +it.g || 0; f.kcal += itemMacros(it).kcal;
    // v1.108: grupo y porción del manual de intercambio vigente (los registros viejos guardaron la porción de antes)
    const bp = basePor(it.name) || (String(it.fid || "").startsWith("cl-") ? OFFP[String(it.fid).slice(3)] : null), cat = bp ? bp[0] : it.cat, por = bp ? bp[1] : it.por;
    if (cat && GROUPS[cat]?.[4]) { const x = (grp[cat] ||= { g: 0, por: 0 }); x.g += +it.g || 0; if (por) x.por += (+it.g || 0) / por; }
  }
  const n = regDays.length || 1;
  const macroT = macroTable(c, days, regDays, photos);
  const groups = Object.keys(GROUPS).filter((g) => GROUPS[g][4] && (grp[g] || c.pauta?.[g]));
  const grpT = `<table class="tbl"><tr><th>Grupo</th><th>En la semana</th><th>≈ Porc./día</th><th>Pauta/día</th></tr>${groups.map((g) => { const x = grp[g] || { g: 0, por: 0 }, v = x.por / n, pp = +(c.pauta?.[g] || 0), dd = v - pp;
    return `<tr><td>${esc(g)}</td><td>${x.g >= 1000 ? r1(x.g / 1000).toLocaleString("es-CL") + " kg" : r0(x.g) + " g"}</td><td class="${pp ? (Math.abs(dd) <= 0.5 ? "okc" : Math.abs(dd) <= 1.5 ? "lowc" : "hic") : ""}">${r1(v)}</td><td class="muted">${pp || "—"}</td></tr>`; }).join("")}</table>
    <p class="muted small">Gramos reales registrados. Las porciones se cuentan con los gramos de tu manual de porciones de intercambio (ej. leche semidescremada 200 ml = 1 porción). El cliente no ve esto.</p>`;
  const fl = Object.entries(freq).map(([k, v]) => ({ k, ...v, d: v.days.size }));
  const top = fl.sort((a, b) => b.d - a.d || b.n - a.n).slice(0, 12);
  const out = fl.filter((x) => !inPlan(x.it)).sort((a, b) => b.d - a.d || b.kcal - a.kcal).slice(0, 15);
  const nFix = regDays.reduce((t, d) => t + Object.values(days[d].meals || {}).flat().filter(noMacros).length, 0);
  const summary = regDays.length ? `<div class="card"><div class="row between"><div class="card-t">Resumen de la semana · ${regDays.length} días con registro</div><button class="btn small ${nFix ? "primary" : "ghost"}" data-a="fixOpen">🛠 Completar macros faltantes${nFix ? ` (${nFix} esta semana)` : ""}</button></div><div class="fsum">
    <div class="fsum-wide"><h4>Macros del día a día</h4>${macroT}</div>
    ${groups.length ? `<div class="fsum-wide mt"><h4>Porciones por grupo · según tu manual de intercambio</h4>${grpT}</div>` : ""}</div>
    <div class="fsum mt">
    <div><h4>Lo más consumido</h4>${top.map((x) => `<div class="li row between small"><span>${esc(x.k)}</span><b>${x.d} día${x.d === 1 ? "" : "s"}</b></div>`).join("")}</div>
    <div><h4>No está en su plan${(c.menus || []).length ? "" : " (aún no tiene opciones)"}</h4>${out.map((x) => `<div class="li row between small"><span>${esc(x.k)}${x.d >= 3 ? ' <span class="badge y">habitual</span>' : ""}</span><b>${x.d} día${x.d === 1 ? "" : "s"} · ${r0(x.kcal / x.d)} kcal/día</b></div>`).join("") || '<p class="muted small">Todo lo que registró está en su plan.</p>'}
    <p class="muted small">"Habitual" = lo comió 3 días o más: puede valer la pena sumarlo a su plan.</p></div></div></div>` : "";
  return summary ? summary + (await microCard(c0, days, regDays)) : `<div class="card"><p class="muted">Sin registros de comida esta semana.</p></div>`;
}
// ---------- Micronutrientes (v1.69, solo el coach): promedio por día con registro, con los micros del USDA de cada alimento (js/micros.js).
// Cobertura = % de las kcal registradas que tienen datos (productos envasados, KFC, "añadir rápido" y extras no tienen).
async function microCard(c, days, regDays) {
  if (!regDays.length) return "";
  const { MICROS, MICRO_KEYS } = await import("./micros.js");
  // v1.79.0: los envasados de Open Food Facts traen de su etiqueta fibra, azúcares, grasa saturada y sodio (columnas 8–11 de offchile.js)
  const { OFF_CL } = await import("./offchile.js"), OFFM = {};
  for (const r of OFF_CL) if (r.length > 8 && r.slice(8, 12).some((v) => v != null)) OFFM["cl-" + r[0]] = [...r.slice(8, 12), ...Array(MICRO_KEYS.length - 4).fill(null)];
  const F = c.sex === "F", REF = { fib: [fiberFor(+applyStage(c).kcal || 0) || (F ? 25 : 38), "min"], na: [2000, "max"], k: [F ? 2600 : 3400, "min"], ca: [1000, "min"], fe: [F ? 18 : 8, "min"], mg: [F ? 320 : 420, "min"], zn: [F ? 8 : 11, "min"], vc: [F ? 75 : 90, "min"], vd: [15, "min"], b12: [2.4, "min"], fol: [400, "min"], va: [F ? 700 : 900, "min"] };
  const L = { fib: ["Fibra", "g"], sug: ["Azúcares totales", "g"], sat: ["Grasa saturada", "g"], na: ["Sodio", "mg"], k: ["Potasio", "mg"], ca: ["Calcio", "mg"], fe: ["Hierro", "mg"], mg: ["Magnesio", "mg"], zn: ["Zinc", "mg"], vc: ["Vitamina C", "mg"], vd: ["Vitamina D", "µg"], b12: ["Vitamina B12", "µg"], fol: ["Folato", "µg"], va: ["Vitamina A", "µg"] };
  // v1.114.0 (Joaquín: calcio de 448 mg/día con ~4 lácteos): los envasados y alimentos sin micros toman los de su EQUIVALENTE GENÉRICO
  // de la base (mismo grupo de intercambio o misma primera palabra: "Yoghurt proteína X" → yogurt; "Leche Colun…" → leche), el de macros
  // por 100 g más parecidos (kcal ±35 %, proteína y lípidos ±6 g, CHO ±10 g). Lo de la etiqueta (fibra, azúcares, saturada, sodio) manda.
  const { REAL_FOODS } = await import("./realfoods.js");
  const nrm = (t) => String(t || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/\byog[hu]?o?u?rt?\b|\byogur\b/g, "yogurt").replace(/\bkefir\b/g, "kefir");
  const w1 = (t) => nrm(t).split(/[^a-z0-9ñ]+/).find((x) => x.length > 2) || "";
  const GEN = REAL_FOODS.filter((r) => MICROS[r[0]]).map((r) => ({ name: r[0], cat: r[1], w: w1(r[0]), kcal: +r[2], cho: +r[3], fat: +r[4], prot: +r[5] }));
  const genCache = new Map();
  const generic = (it) => { const key = it.fid || it.name; if (genCache.has(key)) return genCache.get(key);
    const w = w1(it.name), C = GEN.filter((g) => (it.cat && g.cat === it.cat) || (w && g.w === w));
    const ok = C.filter((g) => Math.abs(g.kcal - it.kcal) <= Math.max(it.kcal, 40) * 0.35 && Math.abs(g.prot - it.prot) <= 6 && Math.abs(g.fat - it.fat) <= 6 && Math.abs(g.cho - it.cho) <= 10);
    const best = ok.sort((a, b) => (Math.abs(a.kcal - it.kcal) / 50 + Math.abs(a.prot - it.prot) + Math.abs(a.fat - it.fat) + Math.abs(a.cho - it.cho) / 2) - (Math.abs(b.kcal - it.kcal) / 50 + Math.abs(b.prot - it.prot) + Math.abs(b.fat - it.fat) + Math.abs(b.cho - it.cho) / 2))[0] || null;
    genCache.set(key, best); return best; };
  const T = Object.fromEntries(MICRO_KEYS.map((k) => [k, 0])), KC = Object.fromEntries(MICRO_KEYS.map((k) => [k, 0])); let kAll = 0, kCov = 0; const viaGen = new Map();
  for (const d of regDays) for (const it of Object.values(days[d].meals || {}).flat()) {
    const kc = itemMacros(it).kcal; kAll += kc;
    if (it.per100 === false) continue;
    let m = MICROS[it.name] || null; const lab = OFFM[it.fid];
    if (!m) { const g = generic(it); if (g) { m = MICROS[g.name].map((v, i) => (lab && lab[i] != null ? lab[i] : v)); viaGen.set(it.name, g.name); } else m = lab || null; }
    if (!m) continue;
    kCov += kc; const f = (+it.g || 0) / 100; MICRO_KEYS.forEach((k, i) => { if (m[i] != null) { T[k] += m[i] * f; KC[k] += kc; } });
  }
  const n = regDays.length, cov = kAll ? Math.round((kCov / kAll) * 100) : 0, kcalDay = kAll / n, covK = (k) => (kAll ? Math.round((KC[k] / kAll) * 100) : 0);
  const row = (k) => { const v = T[k] / n, r = REF[k]; let cls = "", ref = "";
    if (r) { const p = v / r[0]; ref = `${r[1] === "max" ? "máx." : "rec."} ${r[0].toLocaleString("es-CL")}`; cls = r[1] === "max" ? (p > 1 ? "r" : "g") : p >= 0.9 ? "g" : p >= 0.6 ? "y" : "r"; }
    if (k === "sat") { const pc = kcalDay ? (v * 9 * 100) / kcalDay : 0; ref = `${Math.round(pc)} % de las kcal (máx. 10 %)`; cls = pc > 10 ? "r" : "g"; }
    const val = v >= 100 ? Math.round(v).toLocaleString("es-CL") : String(Math.round(v * 10) / 10).replace(".", ",");
    const ck = covK(k); // v1.114.0: cobertura POR nutriente (cuánto de lo que comió tiene ese dato)
    return `<tr><td>${L[k][0]}</td><td class="${ck < 70 ? "" : cls}"><b>${val}</b> ${L[k][1]}${ck < 70 ? ' <span class="badge y" title="Faltan datos: el valor real es mayor">bajo-estimado</span>' : ""}</td><td class="muted small">${ref}</td><td class="small ${ck >= 90 ? "muted" : ck >= 70 ? "" : "y"}" title="Parte de lo que comió (en kcal) que tiene dato de este nutriente">dato en ${ck} %</td></tr>`; };
  return `<details class="card-d micro"><summary class="card-t">🧪 Micronutrientes · promedio por día <small class="muted">datos para el ${cov} % de lo que comió${cov < 70 ? " (bajo: tómalo como referencia)" : ""}</small></summary>
  <table class="tbl small">${MICRO_KEYS.map(row).join("")}</table>
  ${viaGen.size ? `<details class="small"><summary class="muted">${viaGen.size} alimento${viaGen.size > 1 ? "s" : ""} sin micros propios usa${viaGen.size > 1 ? "n" : ""} los de su equivalente genérico</summary><ul class="small">${[...viaGen].map(([a, b]) => `<li>${esc(a)} → <span class="muted">${esc(b)}</span></li>`).join("")}</ul></details>` : ""}
  <p class="muted small">Solo lo ves tú. Fuente: USDA (cada alimento de la base emparejado con su equivalente de composición parecida) y, en los envasados, su etiqueta (fibra, azúcares, grasa saturada y sodio) más el resto de su equivalente genérico de macros parecidos. KFC, "añadir rápido", extras y lo que no tiene equivalente no suman: por eso "dato en X %" en cada nutriente (bajo 70 % sale "bajo-estimado"). Referencias para adulto${F ? " (mujer)" : ""}: recomendación diaria (IOM/NIH); fibra, 14 g por cada 1.000 kcal de su meta; sodio máx. 2.000 mg (OMS). Como el registro tiene huecos, los valores reales suelen ser algo mayores.</p></details>`;
}
// v1.66: macros del día a día; al tocar un día se abre su desglose (antes era una lista aparte más abajo). Se usa en Alimentación y en Check-in.
function dayFoods(x, d, photos = []) {
  const all = Object.values(x.meals || {}).flat(), np = all.filter((i) => i.plan).length; // v1.134: cuánto vino de su plan
  return (all.length ? `<div class="small muted">📋 Marcados desde su plan: <b>${np} de ${all.length}</b> alimentos</div>` : "") + mealList(x).map((m) => { const it = x.meals?.[m] || [], ph = photos.filter((p) => p.date === d && p.meal === m); if (!it.length && !x.mealNotes?.[m] && !ph.length) return ""; return `<div class="dfm"><b>${esc(m)}</b>${it.map((i) => { const mm = itemMacros(i), off = mm.kcal > 40 && Math.abs(mm.kcal - macK(mm)) / mm.kcal > 0.2; return `<div class="li row between small ${off ? "kcbad" : ""}"><span>${esc(i.name)} · ${r0(i.g)} g${i.quick ? " (rápido)" : ""}${i.plan ? ` <span class="badge g">del plan</span>` : ""}${off ? ` <span class="badge y">⚠ kcal sin macros</span>` : ""}</span><span>${r0(mm.kcal)} kcal · C ${r0(mm.cho)} · L ${r0(mm.fat)} · P ${r0(mm.prot)}</span></div>`; }).join("")}${x.mealNotes?.[m] ? `<div class="note">📝 ${esc(x.mealNotes[m])}</div>` : ""}${ph.length ? `<div class="thumbs">${ph.map((p) => `<img loading="lazy" src="${mediaUrl(p.id || "", p.data)}">`).join("")}</div>` : ""}</div>`; }).join("");
}
function macroTable(c, days, regDays, photos = []) {
  const cnt = regDays.filter((d) => !revNo(days[d], "food")), n = cnt.length || 1, meta = { kcal: c.kcal, cho: c.cho, fat: c.fat, prot: c.prot }, K = ["kcal", "cho", "fat", "prot"];
  const cls = (v, m, k) => judge(k, v, m, c.phase || ""); // v1.132.3: mismo criterio que "La semana en números"
  const pct = (v, m) => { if (!m) return ""; const x = Math.round((Math.abs(v - m) / m) * 100); return `<small class="pc">${x ? `${v >= m ? "+" : "−"}${x}%` : "≈"}</small>`; };
  const tot = regDays.map((d) => [d, dayTotals(days[d])]), counted = tot.filter(([d]) => !revNo(days[d], "food")), avgT = {}; for (const k of K) avgT[k] = tot.filter(([d]) => !revNo(days[d], "food")).reduce((a, [, t]) => a + t[k], 0) / n;
  const low = counted.length > 1 ? counted.reduce((a, b) => (b[1].kcal < a[1].kcal ? b : a))[0] : null;
  if (!regDays.length) return `<p class="muted small">Sin registros de comida esta semana.</p>`;
  return `<table class="tbl mtab"><tr><th>Día <small class="muted">(toca un día para ver lo que comió)</small></th><th>Kcal</th><th>CHO</th><th>Lípidos</th><th>Proteína</th></tr>
    ${tot.map(([d, t]) => { const bad = kcalOff(t), cul = bad ? badItems(days[d]) : []; return `<tr class="dayrow" data-a="dayTog" data-d="${d}"><td><span class="tw">▸</span> ${fmtDate(d, true)}${revNo(days[d], "food") ? ` <span class="badge" title="${days[d].revC?.food === "no" ? "Lo sacaste tú" : "El cliente indicó que le faltó registrar y no se acuerda"}">no cuenta en el promedio</span>` : revOk(days[d], "food") ? ' <span class="badge g" title="Anotó poco y en la revisión del check-in confirmó que eso fue todo lo que comió">confirmó que comió eso</span>' : d === low ? ' <span class="badge">el más bajo</span>' : ""}${bad ? ` <span class="badge y" title="${esc(cul.map((x) => x.name).join(", "))}">⚠ kcal ≠ macros</span>` : ""} <button class="btn tiny ghost" data-a="dayOff" data-d="${d}" data-g="food">${revNo(days[d], "food") ? "Contar" : "No contar"}</button></td>${K.map((k) => revNo(days[d], "food") ? `<td class="muted"><s>${r0(t[k])}</s></td>` : `<td class="${cls(t[k], meta[k], k)}">${r0(t[k])}</td>`).join("")}</tr>${bad && cul.length ? `<tr class="kcbad"><td colspan="5">Revisar: ${cul.map((x) => `<b>${esc(x.name)}</b> (${r0(x.k)} kcal, macros suman ${r0(x.km)})`).join(" · ")}</td></tr>` : ""}<tr class="dayfoods" hidden><td colspan="5">${dayFoods(days[d], d, photos)}</td></tr>`; }).join("")}
    <tr class="avgrow"><td><b>Promedio</b></td>${K.map((k) => `<td class="${counted.length ? cls(avgT[k], meta[k], k) : ""}"><b>${counted.length ? r0(avgT[k]) : "—"}</b> ${counted.length ? pct(avgT[k], meta[k]) : ""}</td>`).join("")}</tr>
    <tr class="muted"><td>Meta</td>${K.map((k) => `<td>${meta[k] || "–"}</td>`).join("")}</tr></table>
    <p class="muted small">Mismos colores que en “La semana en números” (según la meta y la etapa). El % del promedio es la diferencia con la meta.</p>`;
}
// v1.137.0: sacar un día de los promedios o volver a contarlo (comida, pasos, agua y sueño por separado)
act("dayOff", async (el) => {
  const { d, g } = el.dataset, path = `clients/${CW.cid}/days/${d}`, day = (await db.get(path)) || {};
  const off = revNo(day, g), v = off ? (day.rev?.[g] === "no" ? "si" : "") : "no";
  await db.set(path, { revC: { ...(day.revC || {}), [g]: v } });
  toast(off ? "Ese día vuelve a contar" : "Listo: ese día no cuenta en el promedio");
  setTimeout(async () => { await refresh(); syncRecGuide(); }, 0);
});
// Si está grabando, el guion (una copia) se actualiza con los promedios nuevos
function syncRecGuide() {
  const g = document.querySelector("#recguide"); if (!g) return;
  const pre = [...document.querySelectorAll(".pre")].find((x) => !g.contains(x)), old = g.querySelector(".pre"), gf = document.querySelector("#gfoco .scroll-x"), rf = g.querySelector(".rg-foco .scroll-x");
  if (pre && old) old.innerHTML = pre.innerHTML;
  if (gf && rf) rf.innerHTML = gf.innerHTML;
}
act("goFoodDay", (el) => { const tr = document.querySelector(`tr.dayrow[data-d="${el.dataset.d}"]`); if (!tr) return toast("Ese día no tiene comidas registradas");
  let n = tr.nextElementSibling; while (n && !n.classList.contains("dayfoods")) n = n.nextElementSibling; if (n?.hidden) { n.hidden = false; tr.classList.add("open"); }
  tr.scrollIntoView({ behavior: "smooth", block: "start" }); tr.classList.remove("flash"); void tr.offsetWidth; tr.classList.add("flash"); });
act("dayTog", (el) => { let n = el.nextElementSibling; while (n && !n.classList.contains("dayfoods")) n = n.nextElementSibling; if (!n) return; n.hidden = !n.hidden; el.classList.toggle("open", !n.hidden); });

// ---------- Progreso
let cmp = {};
// v1.59: peso más claro — un punto por día (cada eje de fecha es un día real, sin rellenar huecos), línea del promedio de 7 días,
// leyenda y resumen (último, cambio en 7 días y desde el primer pesaje)
function weightCard(days) {
  const all = Object.keys(days).sort(); if (!all.length) return `<div class="card"><div class="card-t">Peso</div><p class="muted small">Aún no hay pesajes.</p></div>`;
  const first = all.find((k) => days[k].weight) || all[0], last = ymd(), labels = [], raw = [];
  for (let d = first; d <= last; d = addDays(d, 1)) { labels.push(d.slice(8) + "/" + d.slice(5, 7)); raw.push(days[d]?.weight ? +days[d].weight : null); }
  const avg7 = raw.map((_, i) => { const w = raw.slice(Math.max(0, i - 6), i + 1).filter((v) => v != null); return w.length ? Math.round((w.reduce((a, b) => a + b, 0) / w.length) * 10) / 10 : null; });
  const lastD = [...all].reverse().find((k) => days[k].weight);
  const ws = raw.filter((v) => v != null), lastW = ws[ws.length - 1], a7 = avg7[avg7.length - 1], a7p = avg7[Math.max(0, avg7.length - 8)];
  const dd = (a, b) => (a != null && b != null ? `${a - b > 0 ? "+" : ""}${String(Math.round((a - b) * 10) / 10).replace(".", ",")} kg` : "—");
  return `<div class="card wcard"><div class="row between"><div class="card-t">Peso</div><div class="wleg"><span><i class="dot"></i>pesaje del día</span><span><i class="ln"></i>promedio 7 días</span></div></div>
    <div class="wstats"><div><small>Último pesaje${lastD ? " · " + fmtDate(lastD) : ""}</small><b>${String(lastW ?? "—").replace(".", ",")} kg</b></div><div><small>Promedio 7 días</small><b>${String(a7 ?? "—").replace(".", ",")} kg</b></div><div><small>vs semana pasada</small><b>${dd(a7, a7p)}</b></div><div><small>Desde el inicio</small><b>${dd(a7, ws[0])}</b></div></div>
    ${lineChart(labels, [{ vals: raw, color: "var(--dim)", dots: true, noLine: true, r: 3.5, op: 0.75 }, { vals: avg7, color: "var(--txt)", w: 2.5 }], { h: 200, w: 900, unit: " kg" })}</div>`;
}
async function progView(c) {
  const today = ymd(), days = await getDays(addDays(today, -120), today, c.id);
  const keys = Object.keys(days).sort(), vals = keys.map((k) => days[k].weight ?? null);
  const photos = progPhotos(await db.list(`clients/${c.id}/photos`));
  const weeks = [...new Set(photos.map((p) => p.week))].sort();
  if (cmp.cid !== c.id) cmp = { cid: c.id, a: weeks[0], b: weeks[weeks.length - 1] };
  PV.photos = photos; PV.weeks = weeks; PV.name = c.name || ""; PV.c = c; PV.days = days;
  const pick = (wk, t) => photos.filter((p) => p.week === wk && p.kind === t).sort((a, b) => b.at - a.at)[0];
  const meas = (await db.list(`clients/${c.id}/measures`)).sort((a, b) => a.id.localeCompare(b.id));
  const equip = await db.query(`clients/${c.id}/photos`, [["kind", "==", "equipo"]]);
  const sess = (await getSessions(c.id)).filter((x) => x.status === "fin").sort((a, b) => a.startedAt - b.startedAt);
  const cy = await db.get(`clients/${c.id}/settings/cycle`).catch(() => null), cyP = cy?.on && cy.share ? [...(cy.periods || [])].sort((a, b) => b.start.localeCompare(a.start)).slice(0, 4) : [];
  // v1.101.0: metas semanales (solo nutrición): se establecen aquí; en Check-in queda la tabla de 4 columnas
  let mgc = ""; if (isNutCi(c)) { CW.cis = {}; for (const x of await db.list(`clients/${c.id}/checkins`).catch(() => [])) CW.cis[x.id] = x; const w = weekInfo(c, today); mgc = `<div class="card coach-only" id="mgcard">${mgHtml(c, w, weekInfo(c, addDays(w.last, 1)))}</div>`; }
  return `${mgc}${weightCard(days)}${cyP.length ? `<p class="small cyline pad-x">🩸 Últimos periodos (los comparte la clienta): ${cyP.map((p) => `${fmtDate(p.start)}${p.end ? " – " + fmtDate(p.end) : " (en curso)"}`).join(" · ")}</p>` : ""}
  ${maintCard(c, days, c.service !== "entrenamiento")}
  <div class="card"><div class="row between"><div class="card-t">Fotos</div><div class="row gap">${["a", "b"].map((k) => `<select data-a-change="cmpSel" data-k="${k}">${weeks.map((x) => `<option ${x === cmp[k] ? "selected" : ""} value="${x}">Semana ${+x.slice(1)}</option>`).join("")}</select>`).join(" vs ")}</div></div>
  ${weeks.length ? `<div class="cmp-grid">${PHOTO_TYPES.map(([t, l]) => { const a = pick(cmp.a, t), b = pick(cmp.b, t); return a || b ? `<div class="cmp" data-a="pvOpen" data-t="${t}" title="Ver en grande"><div>${a ? `<img loading="lazy" src="${mediaUrl(a.id || "", a.data)}">` : "—"}</div><div>${b ? `<img loading="lazy" src="${mediaUrl(b.id || "", b.data)}">` : "—"}</div><small>${l}</small></div>` : ""; }).join("")}</div>${photoData(c, days, cmp.a, cmp.b)}` : `<p class="muted">Sin fotos aún.</p>`}</div>
  <div class="card scroll-x"><div class="card-t">Medidas (cm)</div>${meas.length ? `<table class="tbl"><tr><th>Zona</th>${meas.map((m) => `<th>${fmtDate(m.id)}</th>`).join("")}<th>Cambio</th></tr>${MEASURE_ZONES.map(([k, l]) => { const v = meas.map((m) => m[k]).filter((x) => x != null); return `<tr><td>${l}</td>${meas.map((m) => `<td>${m[k] ?? "—"}</td>`).join("")}<td>${v.length > 1 ? r1(v[v.length - 1] - v[0]) : ""}</td></tr>`; }).join("")}</table>` : `<p class="muted">Sin mediciones.</p>`}</div>
  ${await skinCard(c, days)}
  ${equip.length ? `<div class="card"><div class="card-t">Equipamiento disponible</div><div class="thumbs big">${equip.map((p) => `<img loading="lazy" src="${mediaUrl(p.id || "", p.data)}">`).join("")}</div></div>` : ""}`;
}
act("cmpSel", (el) => { cmp[el.dataset.k] = el.value; refresh(); });
// ---------- Comparador de fotos a pantalla completa (v1.59): dos fotos lado a lado ocupando casi toda la pantalla
const PV = { photos: [], weeks: [], t: "frente" };
// v1.69 (idea de tracked.gg): bajo la comparación, lo que pasó entre esas dos semanas: peso promedio de cada una y lo que comió en promedio
function photoData(c, days, ka, kb) {
  if (!c?.startDate || !days || !ka || !kb || ka === kb) return "";
  const [A, B] = [ka, kb].sort(), rng = (k) => { const f = addDays(c.startDate, (+k.slice(1) - 1) * 7); return [f, addDays(f, 6)]; };
  const wAvg = (k) => { const [f, l] = rng(k), v = []; for (let d = f; d <= l; d = addDays(d, 1)) { const w = weightCorr(days[d]); if (w) v.push(w); } return v.length ? v.reduce((a, b) => a + b, 0) / v.length : null; };
  const wa = wAvg(A), wb = wAvg(B), [f] = rng(A), [, l] = rng(B), T = { kcal: 0, cho: 0, fat: 0, prot: 0 }; let n = 0;
  for (let d = f; d <= l && d <= ymd(); d = addDays(d, 1)) if (foodCounts(days[d])) { const t = dayTotals(days[d]); for (const k in T) T[k] += t[k]; n++; }
  const nf = (x, d = 1) => String(Math.round(x * 10 ** d) / 10 ** d).replace(".", ",");
  return `<div class="pvdata">${wa != null && wb != null ? `<span>Peso promedio: <b>${nf(wa)} → ${nf(wb)} kg</b> (${wb - wa > 0 ? "+" : ""}${nf(wb - wa)} kg)</span>` : "<span>Sin pesajes en alguna de las dos semanas</span>"}
    ${n ? `<span>Comió en promedio (${n} días con registro, semanas ${+A.slice(1)}–${+B.slice(1)}): <b>${Math.round(T.kcal / n)} kcal</b> · C ${Math.round(T.cho / n)} · L ${Math.round(T.fat / n)} · P ${Math.round(T.prot / n)} g</span>` : ""}</div>`;
}
function pvRender() {
  let o = document.getElementById("pvov");
  if (!o) { o = document.createElement("div"); o.id = "pvov"; document.body.appendChild(o); document.body.classList.add("pv-on"); }
  const pick = (wk, t) => PV.photos.filter((p) => p.week === wk && p.kind === t).sort((a, b) => b.at - a.at)[0];
  const types = PHOTO_TYPES.filter(([t]) => PV.photos.some((p) => p.kind === t));
  const side = (k) => { const p = pick(cmp[k], PV.t); return `<figure class="pvside"><figcaption><select data-a-change="pvSel" data-k="${k}">${PV.weeks.map((x) => `<option ${x === cmp[k] ? "selected" : ""} value="${x}">Semana ${+x.slice(1)}</option>`).join("")}</select>${p?.date ? ` <small>${fmtDate(p.date, true)}</small>` : ""}</figcaption>${p ? `<img src="${mediaUrl(p.id || "", p.data)}" data-a="pvZoom" alt="">` : `<div class="pvnone">Sin foto de ${esc((PHOTO_TYPES.find(([t]) => t === PV.t) || [, ""])[1]).toLowerCase()} esa semana</div>`}</figure>`; };
  o.innerHTML = `<div class="pvtop"><b>${esc(PV.name)}</b><div class="pvtabs">${types.map(([t, l]) => `<button class="${t === PV.t ? "on" : ""}" data-a="pvType" data-t="${t}">${l}</button>`).join("")}</div><button class="pvx" data-a="pvClose" title="Cerrar (Esc)">✕</button></div>
    ${PV.mode === "wipe" ? wipeHtml() : `<div class="pvbody">${side("a")}${side("b")}</div>`}${photoData(PV.c, PV.days, cmp.a, cmp.b)}<p class="pvhelp"><span class="seg pvmode">${[["side", "Lado a lado"], ["wipe", "Cortina"]].map(([k, l]) => `<button class="${(PV.mode || "side") === k ? "on" : ""}" data-a="pvMode" data-m="${k}">${l}</button>`).join("")}</span> ← → cambia de foto · toca una foto para verla aún más grande · Esc cierra</p>`;
}
// v1.72 (idea de tracked.gg): "Cortina": las dos fotos una encima de otra y se desliza para ver el cambio en la misma postura
function wipeHtml() {
  const pick = (wk) => PV.photos.filter((p) => p.week === wk && p.kind === PV.t).sort((a, b) => b.at - a.at)[0];
  const a = pick(cmp.a), b = pick(cmp.b), sel = (k) => `<select data-a-change="pvSel" data-k="${k}">${PV.weeks.map((x) => `<option ${x === cmp[k] ? "selected" : ""} value="${x}">Semana ${+x.slice(1)}</option>`).join("")}</select>`;
  if (!a || !b) return `<div class="pvbody"><div class="pvnone">Falta una de las dos fotos para comparar con cortina.</div></div>`;
  // v1.72.1: las dos fotos llenan el mismo marco (mismo tamaño y centradas). Si una se sacó más lejos, "Ajustar" permite
  // agrandarla/moverla viendo la otra transparente encima; el ajuste queda guardado en la foto (photo.adj = {s, x, y}).
  const tf = (p) => { const j = (PV.adj?.[p.id]) || p.adj || {}; return `transform:translate(${j.x || 0}%, ${j.y || 0}%) scale(${j.s || 1})`; };
  const ad = PV.adjK ? (PV.adjK === "a" ? a : b) : null, aj = ad ? PV.adj?.[ad.id] || ad.adj || {} : null;
  return `<div class="wipe"><div class="wipecap">${sel("a")}<span>${PV.adjK ? `Arrastra la foto de la semana ${+cmp[PV.adjK].slice(1)} para alinearla` : "← desliza →"}</span>${sel("b")}</div>
  <div class="wipebox ${PV.adjK ? "adjusting adj-" + PV.adjK : ""}" style="--x:${PV.wx ?? 50}%" data-ida="${a.id}" data-idb="${b.id}"><div class="wimg wb"><img src="${mediaUrl(b.id || "", b.data)}" style="${tf(b)}" alt=""></div><div class="wimg wtop"><img src="${mediaUrl(a.id || "", a.data)}" style="${tf(a)}" alt="" onload="this.closest('.wipebox').style.aspectRatio=this.naturalWidth+' / '+this.naturalHeight"></div><i class="wline"></i>
  ${PV.adjK ? "" : `<input type="range" min="0" max="100" value="${PV.wx ?? 50}" data-a-input="pvWipe" aria-label="Cortina">`}</div>
  <div class="wipeadj">${PV.adjK ? `<label>Tamaño<input type="range" min="50" max="200" value="${Math.round((aj.s || 1) * 100)}" data-a-input="pvAdjS"></label><button class="btn tiny ghost" data-a="pvAdjReset">Restablecer</button><button class="btn tiny primary" data-a="pvAdjDone">Listo</button>`
    : `<button class="btn tiny ghost" data-a="pvAdj" data-k="a">Ajustar semana ${+cmp.a.slice(1)}</button><button class="btn tiny ghost" data-a="pvAdj" data-k="b">Ajustar semana ${+cmp.b.slice(1)}</button>`}</div></div>`;
}
function wipeBind() {
  const box = document.querySelector("#pvov .wipebox.adjusting"); if (!box) return;
  const id = PV.adjK === "a" ? box.dataset.ida : box.dataset.idb, img = box.querySelector(PV.adjK === "a" ? ".wtop img" : ".wb img");
  let st = null;
  box.onpointerdown = (e) => { const j = PV.adj[id]; st = { x: e.clientX, y: e.clientY, jx: j.x || 0, jy: j.y || 0, w: box.clientWidth, h: box.clientHeight }; box.setPointerCapture(e.pointerId); };
  box.onpointermove = (e) => { if (!st) return; const j = PV.adj[id]; j.x = st.jx + ((e.clientX - st.x) / st.w) * 100 / (j.s || 1); j.y = st.jy + ((e.clientY - st.y) / st.h) * 100 / (j.s || 1); img.style.transform = `translate(${j.x}%, ${j.y}%) scale(${j.s || 1})`; };
  box.onpointerup = () => { if (st) { st = null; pvAdjSave(id); } };
  box.onwheel = (e) => { e.preventDefault(); const j = PV.adj[id]; j.s = Math.max(0.5, Math.min(2, (j.s || 1) * (e.deltaY < 0 ? 1.03 : 0.97))); img.style.transform = `translate(${j.x || 0}%, ${j.y || 0}%) scale(${j.s})`; const r = document.querySelector("[data-a-input=pvAdjS]"); if (r) r.value = Math.round(j.s * 100); clearTimeout(PV.wt); PV.wt = setTimeout(() => pvAdjSave(id), 500); };
}
const pvAdjId = () => { const box = document.querySelector("#pvov .wipebox"); return box ? (PV.adjK === "a" ? box.dataset.ida : box.dataset.idb) : null; };
function pvAdjSave(id) { const p = PV.photos.find((x) => x.id === id), j = PV.adj[id]; if (!p || !PV.c?.id) return; p.adj = { s: +(j.s || 1).toFixed(3), x: +(j.x || 0).toFixed(2), y: +(j.y || 0).toFixed(2) }; db.set(`clients/${PV.c.id}/photos/${id}`, { adj: p.adj }); }
act("pvAdj", (el) => { PV.adjK = el.dataset.k; PV.adj ||= {}; pvRender(); const id = pvAdjId(), p = PV.photos.find((x) => x.id === id); PV.adj[id] = { ...(p?.adj || {}) }; wipeBind(); });
act("pvAdjS", (el) => { const id = pvAdjId(); if (!id) return; const j = PV.adj[id]; j.s = +el.value / 100; const img = document.querySelector(PV.adjK === "a" ? "#pvov .wtop img" : "#pvov .wb img"); if (img) img.style.transform = `translate(${j.x || 0}%, ${j.y || 0}%) scale(${j.s})`; clearTimeout(PV.wt); PV.wt = setTimeout(() => pvAdjSave(id), 400); });
act("pvAdjReset", () => { const id = pvAdjId(); if (!id) return; PV.adj[id] = { s: 1, x: 0, y: 0 }; pvAdjSave(id); pvRender(); wipeBind(); });
act("pvAdjDone", () => { PV.adjK = null; pvRender(); });
act("pvMode", (el) => { PV.mode = el.dataset.m; pvRender(); });
act("pvWipe", (el) => { PV.wx = +el.value; el.closest(".wipebox").style.setProperty("--x", el.value + "%"); });
act("pvOpen", (el) => { PV.t = el.dataset.t; pvRender(); });
act("pvType", (el) => { PV.t = el.dataset.t; pvRender(); });
act("pvSel", (el) => { cmp[el.dataset.k] = el.value; pvRender(); });
act("pvZoom", (el) => { const b = el.closest(".pvbody"), f = el.closest(".pvside"), on = !f.classList.contains("focus"); b.querySelectorAll(".pvside").forEach((x) => x.classList.remove("focus")); f.classList.toggle("focus", on); b.classList.toggle("one", on); });
const pvClose = () => { document.getElementById("pvov")?.remove(); document.body.classList.remove("pv-on"); refresh(); };
act("pvClose", pvClose);
document.addEventListener("keydown", (e) => {
  if (!document.getElementById("pvov")) return;
  if (e.key === "Escape") return pvClose();
  const types = PHOTO_TYPES.filter(([t]) => PV.photos.some((p) => p.kind === t)).map(([t]) => t), i = types.indexOf(PV.t);
  if (e.key === "ArrowRight" || e.key === "ArrowLeft") { PV.t = types[(i + (e.key === "ArrowRight" ? 1 : -1) + types.length) % types.length]; pvRender(); }
});

// ---------- Check-in (v1.66, pedido de Joaquín): UNA sola página con todo lo de la semana, en el orden en que la revisa:
// números de la semana → macros día a día (toca un día y ve lo que comió) → peso → entrenamiento → fotos → su check-in → preanálisis (solo para él).
const SEC_COL = { "Tus metas de la semana": "#eab308", "Peso y medidas": "#94a3b8", "Alimentación": "#22c55e", "Tendencia de consumo": "#eab308", "Hidratación": "#0ea5e9", "Actividad física": "#ef4444", "Sueño, bienestar y digestión": "#a855f7", "Ciclo menstrual": "#ec4899", "Síntomas": "#ec4899", "Cierre de la semana": "#14b8a6", "Entrenamiento": "#ef4444", "Nutrición": "#22c55e", "Encuesta de tendencia de consumo": "#eab308", "Digestión": "#f97316", "Recuperación, rendimiento y energía": "#a855f7", "Estrés y ánimo": "#3b82f6", "Sintomatología": "#ec4899", "Experiencia con la asesoría": "#14b8a6", "Consultas / dudas": "#94a3b8" };
// Opción(es) ideales de cada escala: la elegida va en verde si es ideal, amarillo si está a un paso y rojo si está más lejos.
// v1.66.2 (Joaquín): fuerza como la disposición; DOMS sin dolor/molestias leves verde, adolorido amarillo, muy adolorido e incapacitante rojo;
// articular nada verde, leve amarillo; sueño vs semana anterior NEUTRO (depende de cómo fue la anterior). Sin ideal = azul neutro.
const IDEAL = { expInicio: [2, 3, 4], expClaro: [2, 3], planClaro: [0], noPudo: [0], entGeneral: [3, 4], motivEnt: [2, 3, 4], fuerza: [2, 3, 4], doms: [0, 1], articular: [0], adhPlan: [3], hambre: [2], saciedad: [1, 2], antojos: [0, 1], depos: [1, 2], bristol: [1], digest: [3, 4], enerSes: [2, 3, 4], enerFuera: [2, 3, 4], recup: [0], salud: [3, 4, 5], resfrio: [0], estEmo: [0, 1, 2], estFis: [0, 1, 2], estLab: [0, 1, 2], estGen: [0, 1, 2], animo: [3, 4], expProg: [2, 3, 4], expRetro: [3, 4],
  // v1.75.0 check-in de solo nutrición (escalas 1..n: índice 0 = 1)
  nEnergia: [3, 4], nAdh: [7, 8, 9], nFuera: [0, 1], nHambre: [3, 4, 5], nSaciedad: [4, 5, 6], nOrina: [0, 1, 2], nRend: [2, 3, 4], nHoras: [3, 4], nCalSueno: [3, 4], nAnimo: [3, 4], nEstres: [0, 1], nDepos: [2], nBristol: [2, 3], nProg: [3, 4] };
const FOOD_COL = { "Frutas": "#f43f5e", "Verduras": "#22c55e", "Lácteos": "#e2e8f0", "Carne/Pollo/Cerdo": "#b45309", "Pescado/Mariscos": "#0ea5e9", "Legumbres": "#a16207", "Huevo": "#facc15", "Frutos secos": "#d97706", "Semillas": "#84cc16", "Ultraprocesados": "#a855f7", "Mayo/Mantequilla/Margarina": "#fde68a", "Azúcar de mesa": "#f9a8d4", "Embutidos": "#ef4444", "Alcohol": "#8b5cf6", "Carnes rojas": "#b45309", "Carnes blancas": "#fdba74", "Pescados y mariscos": "#0ea5e9", "Huevos": "#facc15", "Azúcar": "#f9a8d4", "Miel": "#f59e0b", "Bebidas y jugos azucarados": "#c084fc", "Comidas fuera de casa o delivery": "#fb923c" };
const freqN = (v) => (v === "Todos los días" ? 7 : parseInt(v, 10) || 0);
function ciAnswers(ci, c) {
  const FG = c.freqGoals || {};
  const show = (v) => v != null && v !== "" && !(Array.isArray(v) && !v.length);
  const det = (k) => (ci[k + "Det"] ? `<div class="qdet">↳ ${esc(ci[k + "Det"])}</div>` : "");
  // v1.66.2: "Fuerza y rendimiento" pasó a la escala de la disposición (Muy baja…Muy alta); las respuestas antiguas se traducen
  const OLD_F = { "Muy malos": "Muy baja", "Malos": "Baja", "Regulares": "Normal", "Buenos": "Alta", "Muy buenos": "Muy alta" };
  if (OLD_F[ci.fuerza]) ci = { ...ci, fuerza: OLD_F[ci.fuerza] };
  const scale = (k, label, opts, disp = opts) => { const i = opts.indexOf(ci[k]), id = IDEAL[k], dist = id && i >= 0 ? Math.min(...id.map((x) => Math.abs(x - i))) : null, col = dist == null ? "a" : dist === 0 ? "g" : dist === 1 ? "y" : "r";
    return `<div class="qs"><div class="ql">${esc(label)}</div><div class="scale">${opts.map((o, j) => `<span class="${j === i ? "on " + col : id?.includes(j) ? "id" : ""}">${esc(disp[j])}</span>`).join("")}${i < 0 ? `<span class="on a">${esc(ci[k])}</span>` : ""}</div>${det(k)}</div>`; };
  const text = (k, label) => `<div class="qt"><div class="ql">${esc(label)}</div><div class="qa2">${esc(Array.isArray(ci[k]) ? ci[k].join(", ") : ci[k])}</div>${det(k)}</div>`;
  const FORM = ciFormFor(c, ci), NUT = isNutCi(c);
  // v1.75.0: las metas de la semana (las que definió el coach) con lo que respondió, en verde/amarillo/rojo según el objetivo
  const metas = false && NUT && (ci.metasDef || []).length ? `<div class="cisec" style="--sc:#eab308"><h4>Metas de la semana</h4><div class="mtab">${ci.metasDef.map((g) => { const v = ci["m_" + g.id], col = goalColor(g, v);
    const wk = CW?.ciW?.key, pci = wk ? CW.cis?.[wkPrev(wk)] : null, pg = pci?.metasDef?.length ? pci.metasDef : wk ? ciGoalsFor(c, wkPrev(wk)) : [];
    return `<div class="mrow"><span>${esc(g.q)}<small class="muted">${g.obj ? "Meta: " + esc(g.obj) : ""}</small>${wk ? goalCmpHtml(g, +wk.slice(1), pg, pci, "Hizo") : ""}</span><b class="mv ${col || "a"}">${show(v) ? esc(v) + (g.type === "dias" ? (v === "1" ? " día" : " días") : g.type === "veces" ? (v === "1" ? " vez" : " veces") : "") : "—"}</b></div>`; }).join("")}</div></div>` : "";
  const secs = (NUT ? FORM.filter((sec) => !sec.body) : FORM.filter((sec) => !sec.open)).map((sec) => {
    const col = SEC_COL[sec.t] || "var(--acc)";
    if (sec.freq) { const qs = sec.q.filter(([k]) => show(ci[k])); if (!qs.length) return "";
      // v1.66.1: el color solo sale si Joaquín definió lo ideal para ESE cliente (c.freqGoals), porque depende de su plan
      // (ej. el jamón de pavo es embutido pero puede estar en el plan de un cliente). Sin ideal, el número va neutro.
      const goalTxt = (g) => (g ? (g[0] === ">" ? `ideal: ${g[1] === 7 ? "todos los días" : "al menos " + g[1] + "×"}` : `ideal: ${g[1] === 0 ? "nunca" : "máx. " + g[1] + "×"}`) : "");
      // v1.115.0 (Joaquín): "◐ vs semana anterior" superpone la respuesta de la semana anterior (barra fantasma + cambio), sin recargar
      // Sin check-in de la semana anterior (ej. su primera semana, como un cliente nuevo) → se compara con su FORMULARIO DE INGRESO (c.freqIntake),
      // que Joaquín carga una vez desde el panel ("Cargar formulario de ingreso").
      const wk = CW?.ciW?.key, prevCi = wk ? CW.cis?.[wkPrev(wk)] : null, usePrev = !!prevCi && qs.some(([k]) => show(prevCi[k]));
      const intake = c.freqIntake && Object.keys(c.freqIntake).length ? c.freqIntake : null, pci = usePrev ? prevCi : intake, hasP = !!pci && qs.some(([k]) => show(pci[k]));
      const pLbl = usePrev ? "Semana anterior" : "Formulario de ingreso";
      const dlt = (n, pn) => { if (pn == null) return `<span class="fd muted">sin dato</span>`; const d = n - pn; return `<span class="fd ${d ? (d > 0 ? "up" : "dn") : "eq"}">${d ? `${d > 0 ? "▲" : "▼"} ${Math.abs(d)}` : "="}<small>${usePrev ? "antes" : "al ingresar"} ${pn === 7 ? "todos" : pn + "×"}</small></span>`; };
      return `<div class="cisec" style="--sc:${col}"><div class="row between"><h4>${esc(sec.t)}</h4><span class="row gap">${hasP ? `<button class="btn tiny ghost fcmpb${CI_FCMP ? " on" : ""}" data-a="fCmp" title="Superponer ${usePrev ? "lo que respondió la semana anterior" : "lo que contestó en su formulario de ingreso"}">⇄ vs ${usePrev ? "semana anterior" : "formulario de ingreso"}</button>` : ""}${!usePrev ? `<button class="btn tiny ghost coach-only" data-a="fIntake" title="Cuántas veces por semana comía cada cosa según su formulario de ingreso">${intake ? "✎ Ingreso" : "＋ Cargar formulario de ingreso"}</button>` : ""}<button class="btn tiny ghost coach-only" data-a="fgEdit">${CI_FG ? "Listo" : "⚙ Definir lo ideal"}</button></span></div><div class="freq${hasP && CI_FCMP ? " fcmp" : ""}">${hasP ? `<div class="flegend"><span><i class="lc"></i>Esta semana</span><span><i class="lp"></i>${pLbl}</span></div>` : ""}${qs.map(([k, l]) => { const n = freqN(ci[k]), g = FG[l], pn = hasP && show(pci[k]) ? freqN(pci[k]) : null, j = !g ? "" : g[0] === ">" ? (n >= g[1] ? "g" : n >= g[1] - 2 ? "y" : "r") : n <= g[1] ? "g" : n <= g[1] + 2 ? "y" : "r";
        const ed = CI_FG ? `<span class="fged"><select data-a-change="fgSet" data-g="${esc(l)}" data-f="op"><option value="">sin ideal</option><option value=">" ${g?.[0] === ">" ? "selected" : ""}>al menos</option><option value="<" ${g?.[0] === "<" ? "selected" : ""}>como mucho</option></select><select data-a-change="fgSet" data-g="${esc(l)}" data-f="n">${[0, 1, 2, 3, 4, 5, 6, 7].map((x) => `<option value="${x}" ${g && g[1] === x ? "selected" : ""}>${x === 7 ? "todos los días" : x + "×/sem"}</option>`).join("")}</select></span>` : "";
        return `<div class="fr" style="--fc:${FOOD_COL[l] || "#888"}"><span class="fn"><i></i>${esc(l)}${g && !CI_FG ? ` <small class="muted">${goalTxt(g)}</small>` : ""}</span><span class="fstack"><span class="fbar">${[1, 2, 3, 4, 5, 6, 7].map((x) => `<b class="${x <= n ? "on" : ""}"></b>`).join("")}</span>${hasP ? `<span class="fbar fprev">${[1, 2, 3, 4, 5, 6, 7].map((x) => `<b class="${pn != null && x <= pn ? "on" : ""}"></b>`).join("")}</span>` : ""}</span><span class="fv ${j}">${n === 7 ? "Todos los días" : n === 0 ? "0" : n + "×/sem"}${hasP ? dlt(n, pn) : ""}</span>${ed}</div>`; }).join("")}</div></div>`; }
    const qs = sec.q.flatMap((x) => (x[2] === "list3" ? [[x[0], x[1], "list3"]] : [x])).filter(([k, , t]) => (t === "list3" ? [1, 2, 3].some((n) => show(ci[k + n])) : show(ci[k])));
    if (!qs.length) return "";
    return `<div class="cisec" style="--sc:${col}"><h4>${esc(sec.metas ? "Sobre sus metas" : sec.t)}</h4>${qs.map(([k, label, t]) => t === "list3" ? `<div class="qt"><div class="ql">${esc(label)}</div><ol class="qa2 top3">${[1, 2, 3].filter((n) => show(ci[k + n])).map((n) => `<li>${esc(ci[k + n])}</li>`).join("")}</ol></div>`
      : t?.sc ? scale(k, label, scOpts(t), scOpts(t).map((o, j) => (j === 0 ? `1 · ${t.lo}` : j === t.sc - 1 ? `${t.sc} · ${t.hi}` : o))) : t?.d8 ? scale(k, label, ["0", "1", "2", "3", "4", "5", "6", "7"]) : t?.urine ? scale(k, label, ["1", "2", "3", "4", "5", "6", "7", "8"])
      : Array.isArray(t) ? scale(k, label, t) : t?.multi ? `<div class="qt"><div class="ql">${esc(label)}</div><div class="chips2">${(ci[k] || []).map((x) => `<span>${esc(x)}</span>`).join("") || '<span class="g">Ninguno</span>'}</div></div>` : text(k, label)).join("")}</div>`;
  }).join("");
  const shown = new Set(CHECKIN.flatMap((x) => x.q.map(([k]) => k)).concat(["facil", "barrera", "orgullo", "proxSemana", "foco", "accion", "accionDet", "accionFoco", "top1", "top2", "top3"]));
  const legacy = Object.entries(CHECKIN_OLD).filter(([k]) => !shown.has(k) && show(ci[k])).map(([k, l]) => text(k, l)).join("");
  const body = NUT && (show(ci.nCintura) || show(ci.nPeso) || ci.pesoApp) ? `<div class="cisec" style="--sc:#94a3b8"><h4>Peso y medidas</h4>${show(ci.nPeso) ? text("nPeso", "Peso promedio que anotó (kg)") : ""}${ci.pesoApp ? `<div class="qt"><div class="ql">Peso promedio según la app</div><div class="qa2">${String(ci.pesoApp).replace(".", ",")} kg</div></div>` : ""}${show(ci.nCintura) ? text("nCintura", "Cintura (cm)") : ""}</div>` : "";
  // v1.83.0: su sueño de la semana contado en el check-in (cuando registró menos de la mitad de las noches)
  const SQ = SLEEP_Q.filter(([k]) => show(ci[k])), slp = SQ.length ? `<div class="cisec" style="--sc:#a855f7"><h4>Sueño de la semana <small class="muted">(lo contó en el check-in${ci.slReg ? ` · registró ${ci.slReg} noches en la app` : ""})</small></h4>${SQ.map(([k, l, t]) => (Array.isArray(t) ? scale(k, l, t) : text(k, l))).join("")}</div>` : "";
  return `<div class="cisecs">${metas}${body}${slp}${secs}${legacy ? `<div class="cisec"><h4>Otras respuestas (versión anterior)</h4>${legacy}</div>` : ""}${ci.ciclo ? `<div class="cisec" style="--sc:#ec4899"><h4>Ciclo</h4>${text("ciclo", "En ciclo menstrual")}</div>` : ""}</div>`;
}
function ciKey(ci) {
  if (ci.form === "nut") { const it = [["Meta que más le costó", ci.nMetaCosto, "#ef4444"], ["Lo más difícil con la alimentación", ci.nDificil, "#ef4444"], ["Lo más fácil", ci.nFacil, "#22c55e"], ["Orgullosa/o de", ci.nOrgullo, "#22c55e"], ["Quiere mejorar", ci.nMejorar, "#eab308"], ["Dudas", ci.nDudas, "#3b82f6"], ["Necesita de ti", ci.nNecesita, "#3b82f6"], ["Algo más", ci.nOtro, "#94a3b8"]].filter(([, v]) => v);
    return it.length ? `<div class="cikey">${it.map(([l, v, col]) => `<div class="ck2" style="--kc:${col}"><small>${l}</small><p>${esc(v)}</p></div>`).join("")}</div>` : ""; }
  const it = [["📞 Pide una llamada", ci.llamada === "Sí" ? ci.llamadaDet || "Sí (no especificó el tema)" : "", "#ef4444"], ["Seguimiento de su foco", ci.focoRes?.length ? ci.focoRes.map((x) => `${x.t ? x.t + ": " : ""}${x.it} → ${x.r || "sin responder"}`).join("\n") + (ci.accionDet ? `\n· ${ci.accionDet}` : "") : ci.accionFoco ? `${ci.accionFoco} → ${ci.accion || "sin responder"}${ci.accionDet ? ` · ${ci.accionDet}` : ""}` : "", "#eab308"], [ci.w1 ? "Primera semana · más fácil de lo que esperaba" : "Progreso · qué se le hace más fácil", ci.facil, "#22c55e"], ["Barreras", ci.barrera, "#ef4444"], ["De qué está orgulloso", ci.orgullo, "#22c55e"], ["La próxima semana", ci.proxSemana, "#3b82f6"], ["Foco que propone", ci.foco, "#eab308"]].filter(([, v]) => v);
  return it.length ? `<div class="cikey">${it.map(([l, v, col]) => `<div class="ck2" style="--kc:${col}"><small>${l}</small><p>${esc(v)}</p></div>`).join("")}</div>` : "";
}
async function ciTraining(c, w, sessions, routines) {
  const wk = sessions.filter((x) => x.status === "fin" && x.weekKey === w.key).sort((a, b) => a.startedAt - b.startedAt), plan = weekPlan(c, routines, sessions, w.first);
  const PGI = { up: "▲", down: "▼", bad: "⚠", part: "▲", mix: "↕", same: "=" };
  // Cada ejercicio se compara con la sesión anterior de SU MISMA rutina (v1.66.1); la primera vez de una rutina no tiene comparación
  const dd = await readyDays(c, wk);
  const rows = wk.map((x) => { const pv = prevFor(sessions, x), cnt = {}, names = { up: [], down: [] }, og = x.otherGym, RD = readiness(c, x, dd[x.date], dd[addDays(x.date, -1)]);
    if (!og || (og.keep || []).length) for (const e of x.exercises) { if (!exCounts(x, e) || !e.sets.some((y) => y.w !== "" || y.r !== "")) continue; const pg = exProgress(e, pv); if (!pg || pg.k === "new") continue; cnt[pg.k] = (cnt[pg.k] || 0) + 1; if (pg.k === "up" || pg.k === "part") names.up.push(e.name); if (["down", "bad", "mix"].includes(pg.k)) names.down.push(e.name); }
    const sv = x.survey || {}, first = !sessions.some((y) => y.status === "fin" && y.routineId === x.routineId && y.id !== x.id && (y.startedAt || 0) < (x.startedAt || 0));
    return `<div class="cit ${og ? "og" : ""}"><div class="row between"><b>${esc(x.routineName || "Entrenamiento")}</b><small class="muted">${fmtDate(x.date, true)}${sesMin(x) ? " · " + sesMin(x) : ""}</small></div>
      <div class="row gap small cipills">${sesPills(x, RD)}</div>${sesReady(c, x, RD)}
      ${og ? `<div class="small ogtag">🏋️ Hecho en otro gimnasio${og.name ? ": " + esc(og.name) : ""} · no se compara</div>` : ""}
      <div class="small">${Object.entries(cnt).map(([k, n]) => `<span class="prog ${k}">${PGI[k] || ""} ${n} ${{ up: "progresó", part: "progresó en parte", same: "se mantuvo", down: "bajó", bad: "técnica peor", mix: "mixto" }[k] || k}</span>`).join(" ") || (og ? "" : `<span class="muted">${first ? "Primera vez de esta rutina: aún no hay con qué comparar" : "Sin comparación"}</span>`)}</div>
      ${names.up.length ? `<div class="small g">▲ ${names.up.map(esc).join(", ")}</div>` : ""}${names.down.length ? `<div class="small r">▼ ${names.down.map(esc).join(", ")}</div>` : ""}${orderInfo(x)?.changed ? `<div class="small" style="color:#a855f7">🔀 Cambió el orden: ${orderInfo(x).seq.filter((y) => !y.extra).map((y) => esc(y.name)).join(" → ")}</div>` : ""}</div>`; }).join("");
  // Ajustes para la semana siguiente, plegados por rutina: orden, ejercicios, series, reps y RIR (lo mismo que ve el cliente como "modificaciones")
  // v1.67.8: los ajustes que se muestran son los de la semana SIGUIENTE a la del check-in que estás viendo (antes: la semana destino de hoy,
  // así que al empezar la semana 2 el check-in de la semana 1 mostraba "ajustes para la semana 3" y se perdían los que hiciste)
  const T = weekInfo(c, addDays(w.last, 1)), rv = routines.map((r) => [r, routineReview(r, T, sessions), (changesWeek(r, sessions) === T.key ? routineMods(r, T.key, sessions).list : r.changesHist?.[T.key] || [])]).filter(([, x]) => x.k !== "wait");
  const adj = rv.length ? `<div class="ciadj"><div class="small"><b>Ajustes para la semana ${T.n}</b></div>${rv.map(([r, x, L]) => `<details class="adjd"><summary><span class="badge ${x.k === "ok" ? "g" : "y"}">${esc(r.name)} · ${x.k === "ok" ? (L.length ? "ajustada ✓" : "sin cambios ✓") : "por revisar"}</span> <small class="muted">${L.length ? `${L.length} cambio${L.length === 1 ? "" : "s"}` : "sin cambios"}</small></summary>${L.length ? `<ul class="small">${L.map((t) => `<li>${esc(t)}</li>`).join("")}</ul>` : '<p class="small muted">Sin cambios en orden, ejercicios, series, reps ni RIR.</p>'}</details>`).join("")}</div>` : "";
  return `<div class="card"><div class="row between"><div class="card-t">Entrenamiento · ${plan.doneCount} de ${plan.total} hechos</div><a class="btn tiny ghost" href="#coach/c/${c.id}/entrenos">Ajustar rutinas →</a></div>
    ${rows ? `<div class="cits">${rows}</div>` : '<p class="muted small">Sin entrenamientos esta semana.</p>'}${adj}</div>`;
}
let CI_FG = false; // editando lo ideal de la tendencia de consumo
let CI_FCMP = false; // v1.115.0: superponer la semana anterior en la tendencia de consumo
act("fIntake", async () => {
  const c = await getClient(CW.cid), ci = CW.cis?.[CW.ciW?.key] || {}, sec = ciFormFor(c, ci).find((x) => x.freq); if (!sec) return;
  const I = c.freqIntake || {}, opts = ["", "0", "1", "2", "3", "4", "5", "6", "Todos los días"];
  sheet("Tendencia de consumo · formulario de ingreso", `<p class="muted small">Cuántas veces por semana comía cada cosa según su formulario de ingreso. Sirve para comparar su primer check-in (o cuando no hay check-in de la semana anterior).</p>
    <div class="fin">${sec.q.map(([k, l]) => `<label class="row between"><span>${esc(l)}</span><select data-k="${esc(k)}">${opts.map((o) => `<option value="${o}" ${String(I[k] ?? "") === o ? "selected" : ""}>${o === "" ? "—" : o === "Todos los días" ? o : o + "×/sem"}</option>`).join("")}</select></label>`).join("")}</div>
    <button class="btn primary big" data-a="fIntakeOk">Guardar</button>`);
});
act("fIntakeOk", async () => { const o = {}; document.querySelectorAll(".fin select").forEach((x) => { if (x.value !== "") o[x.dataset.k] = x.value; });
  await db.set("clients/" + CW.cid, { freqIntake: o }); closeSheet(); CI_FCMP = true; toast("Formulario de ingreso guardado ✓"); refresh(); });
act("fCmp", (el) => { CI_FCMP = !CI_FCMP; el.classList.toggle("on", CI_FCMP); el.closest(".cisec")?.querySelector(".freq")?.classList.toggle("fcmp", CI_FCMP); });
act("fgEdit", () => { CI_FG = !CI_FG; refresh(); });
act("fgSet", async (el) => {
  const c = await getClient(CW.cid), G = { ...(c.freqGoals || {}) }, g = el.dataset.g, cur = G[g] || [">", 3];
  if (el.dataset.f === "op") { if (!el.value) delete G[g]; else G[g] = [el.value, cur[1]]; } else G[g] = [cur[0], +el.value];
  // con merge, Firestore mezcla los mapas: se borra el mapa y se vuelve a escribir completo para que un "sin ideal" sí se quite
  await db.set("clients/" + CW.cid, { freqGoals: null }); await db.set("clients/" + CW.cid, { freqGoals: Object.keys(G).length ? G : null }); refresh();
});
let CI_W = false; // el gráfico de peso plegado queda abierto o cerrado al refrescar
act("ciWTog", (el) => { CI_W = !el.parentElement.open; });
async function checkinsView(c0, w) {
  CW.ciW = w;
  const c = applyStage(c0, w.first), prevW = weekInfo(c, addDays(w.first, -7)), cid = c.id;
  const [ci, fbs, days, pdays, allDays, sessions, routines, photosAll] = await Promise.all([db.get(`clients/${cid}/checkins/${w.key}`), db.list(`clients/${cid}/feedbacks`), getDays(w.first, w.last, cid), getDays(prevW.first, prevW.last, cid), getDays(addDays(ymd(), -120), ymd(), cid), getSessions(cid), getRoutines(cid), db.list(`clients/${cid}/photos`).catch(() => [])]);
  // v1.100.0: check-ins por semana, para comparar cada meta con la semana anterior
  // v1.115.0: los check-ins de todas las semanas se cargan siempre (la tendencia de consumo se compara con la semana anterior)
  { CW.cis = {}; for (const x of await db.list(`clients/${cid}/checkins`).catch(() => [])) CW.cis[x.id] = x; }
  const done = fbs.find((f) => f.id === w.key && (f.at || f.answered));
  const regDays = w.days.filter((d) => Object.values(days[d]?.meals || {}).some((m) => m.length));
  const foodPh = photosAll.filter((p) => p.kind === "comida" && p.week === w.key);
  // fotos: esta semana vs la última semana anterior con fotos (al tocar se abre el comparador grande)
  const photos = progPhotos(photosAll), weeks = [...new Set(photos.map((p) => p.week))].sort();
  const pb = weeks.includes(w.key) ? w.key : null, pa = weeks.filter((x) => x < w.key).pop() || null;
  PV.photos = photos; PV.weeks = weeks; PV.name = c.name || ""; PV.c = c; PV.days = allDays; cmp = { cid, a: pa || weeks[0], b: pb || weeks[weeks.length - 1] };
  const pick = (wk, t) => photos.filter((p) => p.week === wk && p.kind === t).sort((a, b) => b.at - a.at)[0];
  const fotos = pb ? `<div class="cmp-grid">${PHOTO_TYPES.map(([t, l]) => { const a = pa && pick(pa, t), b = pick(pb, t); return a || b ? `<div class="cmp" data-a="pvOpen" data-t="${t}" title="Ver en grande"><div>${a ? `<img loading="lazy" src="${mediaUrl(a.id || "", a.data)}">` : "—"}</div><div>${b ? `<img loading="lazy" src="${mediaUrl(b.id || "", b.data)}">` : "—"}</div><small>${l}</small></div>` : ""; }).join("")}</div>${pa ? photoData(c, allDays, pa, pb) : ""}<p class="muted small">${pa ? `Semana ${+pa.slice(1)} vs semana ${w.n}` : `Semana ${w.n} (primeras fotos)`} · toca una para verlas en grande.</p>` : `<p class="muted small">No subió fotos esta semana.</p>`;
  const head = `<div class="card cihead"><div class="row between"><div><h3>Check-in · semana ${w.n} ${ci ? (done ? '<span class="badge g">Respondido ✓</span>' : '<span class="badge r">Sin responder</span>') : '<span class="badge">Aún no lo envía</span>'}</h3><small class="muted">${ci?.date ? "Enviado el " + fmtDate(ci.date, true) + " · " : ""}Día de check-in: ${checkinDayTxt(c)}${c.checkinForm ? " · lo responde por Google Forms (sus respuestas no aparecen aquí)" : ""}</small></div>
    <span class="row gap coach-only">${recSupported() ? `<button class="btn primary" data-a="recStart" data-w="${w.key}">● Grabar retro</button>` : ""}<button class="btn small ghost" data-a="ciFoco" title="Déjalo escrito antes de grabar; al final lo puedes mostrar">🎯 Foco próxima semana</button>${ci && !done ? `<button class="btn small ghost" data-a="ciMark" data-w="${w.key}" title="Sin publicar nada en la app (ej. le respondiste por WhatsApp)">Marcar respondido</button>` : ""}</span></div>
    <p class="small muted coach-only">Antes de responder: busca el progreso, las barreras y lo que viene, y acuerda <b>una sola acción</b> para la semana. El preanálisis (6) sigue el mismo orden de esta página y al grabar aparece en tu guion, no en el video. Tu retro se publica al final (7).</p></div>`;
  const sec = (n, t) => `<h2 class="cist"><span>${n}</span>${t}</h2>`;
  const pace = c.service === "entrenamiento" ? null : weightPace(c, allDays, [w.last, ymd()].sort()[0]);
  const cy = await db.get(`clients/${cid}/settings/cycle`).catch(() => null);
  const cyP = cy?.on && cy.share ? (cy.periods || []).filter((p) => p.start <= w.last && (p.end || w.last) >= addDays(w.first, -7)) : [];
  const wDet = `${pace ? `<p class="pace ${pace.k}">⚖️ ${paceTxt(pace)}</p>` : ""}${cyP.length ? `<p class="small cyline">🩸 Periodo: ${cyP.map((p) => `${fmtDate(p.start)}${p.end ? " – " + fmtDate(p.end) : " (en curso)"}`).join(" · ")} · puede explicar retención de líquido.</p>` : ""}<details class="wdet" ${CI_W ? "open" : ""}><summary data-a="ciWTog">📈 Ver cómo se movió el peso</summary>${weightCard(allDays)}</details>`;
  const nextW = weekInfo(c, addDays(w.last, 1));
  // v1.101.0: tabla de 4 columnas (Meta · Semana N · Logrado · Semana N+1 con el ajuste editable); el editor completo está en Progreso
  const mg = isNutCi(c) ? `<div class="card" id="mgtab">${mtHtml(c0, w, nextW, ci)}</div>` : "";
  // v1.106.9 (Joaquín): si la clienta marcó en el check-in que está con su periodo (o lo registró en "Mi ciclo" y lo comparte), aviso arriba
  const inCi = ci && (ci.ciclo === "Sí" || ci.nMenst === "Sí"), cyBan = inCi || cyP.length ? `<div class="cyban">🩸 <b>Está con su periodo esta semana</b>${inCi ? " (lo marcó en el check-in)" : ""}${cyP.length ? ` · ${cyP.map((p) => `${fmtDate(p.start)}${p.end ? " – " + fmtDate(p.end) : " (en curso)"}`).join(" · ")}` : ""}<small>Puede explicar más peso por retención, más hambre o antojos, menos energía o cambios en la digestión.${(ci?.nCiclo || []).length ? " Notó: " + esc([].concat(ci.nCiclo).join(", ")) + "." : ""}</small></div>` : "";
  return head + cyBan + mg + (await ciGoalsAuto(c, w, prevW, days, ci, weekPlan(c, routines, sessions, w.first))) + sec(1, "La semana en números") + weekTable(c, w, days, pdays, prevW, weekPlan(c, routines, sessions, w.first), wDet, allDays)
    + sec(2, "Alimentación · macros del día a día") + `<div class="card">${macroTable(c, days, regDays, foodPh)}${(() => { const L = (c.supps || []).filter((x) => x.name); if (!L.length) return ""; const ds = w.days.filter((d) => d <= ymd()); return `<p class="small">💊 Suplementos: ${L.map((x) => `${esc(x.name)} <b>${ds.filter((d) => days[d]?.supps?.[x.id]).length}/${ds.length}</b> días`).join(" · ")}</p>`; })()}</div>`
    + sec(3, "Entrenamiento") + (await ciTraining(c, w, sessions, routines))
    + (await ciNewBlock(c, w, sessions, routines))
    + sec(4, "Fotos") + `<div class="card">${fotos}</div>`
    + sec(5, "Su check-in") + (ci ? `${ciKey(ci)}${ci.entrenos && ci.entrenos !== "0/0" ? `<p class="small muted">Entrenamientos según ${c.sex === "F" ? "ella" : "él"}: <b>${esc(ci.entrenos)}</b> · días con registro de comida: ${ci.diasRegistrados ?? "—"}/7</p>` : ""}${ciAnswers(ci, c)}` : `<div class="card"><p class="muted">Aún no envía el check-in de esta semana.</p></div>`)
    + `<details class="predet coach-only" open><summary>${sec(6, "Preanálisis <small class=\"muted\">(solo para ti)</small>")}</summary>${await preanalysis(c0, w)}</details>`
    + `<div class="coach-only">${sec(7, "Tu retro")}${await fbBlock(c0, w)}</div>`;
}

// v1.133.0 (Joaquín): escribir el foco antes de grabar (mismo borrador de "Tu retro")
act("ciFoco", () => { const b = document.querySelector(".ge"); if (!b) return; b.scrollIntoView({ behavior: "smooth", block: "center" }); setTimeout(() => b.querySelector("textarea")?.focus({ preventScroll: true }), 500); });
const focoHtml = () => GE.filter((g) => String(g.items).trim()).map((g) => `<div class="fc-g"><b>${themeIcon(g.t)} ${esc(g.t)}</b><ul>${String(g.items).split("\n").map((x) => x.replace(/^\s*[-•*–]\s*/, "").trim()).filter(Boolean).map((x) => `<li>${esc(x)}</li>`).join("")}</ul></div>`).join("");
// Metas del foco de ESTA semana, evaluadas con lo registrado. Lo que no se entiende se marca a mano (prenotes, solo coach).
const prevGoals = (c, w, ci) => (ci?.focoRes?.length ? ci.focoRes : c.goalsWeek && c.goalsWeek < w.key ? goalItems(c.weeklyGoals || []) : []);
// v1.138.0 (Joaquín): repetir las metas de esta semana como foco de la próxima, por tema, para solo ajustarlas. No borra lo ya escrito.
let PREVG = [];
const repeatBtn = () => `<button class="btn small ghost coach-only" data-a="geRepeat">↻ Repetir las metas de la semana anterior</button>`;
act("geRepeat", () => {
  if (!PREVG.length) return toast("No hay metas de la semana anterior para repetir");
  const G = GE.filter((g) => g.t.trim() || String(g.items).trim()).map((g) => ({ t: g.t, items: String(g.items).split("\n").map((x) => x.trim()).filter(Boolean) }));
  let n = 0;
  for (const { t, it } of PREVG) {
    let g = G.find((x) => nkEx(x.t) === nkEx(t || "")); if (!g) G.push((g = { t: t || "", items: [] }));
    if (!G.some((x) => x.items.some((i) => nkEx(i.replace(/^[-•*–]\s*/, "")) === nkEx(it)))) { g.items.push(it); n++; }
  }
  GE = G.map((g) => ({ t: g.t, items: g.items.join("\n") }));
  const box = $("#geBox"); if (!box) return; box.innerHTML = geHtml(); geSync();
  box.closest(".ge").scrollIntoView({ behavior: "smooth", block: "center" });
  toast(n ? "Metas copiadas: ajústalas y publica" : "Esas metas ya estaban puestas");
});
const GOALR = { si: ["g", "✓ Lo logró"], medias: ["y", "◐ A medias"], no: ["r", "✗ No lo logró"] };
async function ciGoalsAuto(c, w, prevW, days, ci, plan) {
  const G = (PREVG = prevGoals(c, w, ci));
  if (!G.length) return "";
  const manual = (await db.get(`clients/${c.id}/prenotes/${w.key}`).catch(() => null))?.goals || {};
  const rows = G.map((x) => {
    const key = nkEx(x.it), auto = checkGoal(x.it, { client: c, days, dates: w.days, plan }), m = manual[key], v = m || auto?.r;
    return `<tr><td>${x.t ? `<small class="muted">${esc(x.t)}</small><br>` : ""}<b>${esc(x.it)}</b></td>
      <td>${v ? `<b class="${GOALR[v][0]}">${GOALR[v][1]}</b>` : '<span class="badge y">marcar a mano</span>'}<br><small class="muted">${m ? "marcado por ti" : esc(auto?.txt || "")}${m && auto?.txt ? ` · la app: ${esc(auto.txt)}` : ""}</small></td>
      <td class="small">${x.r ? esc(x.r) : '<span class="muted">—</span>'}</td>
      <td class="coach-only nowrap">${Object.entries(GOALR).map(([k, [, l]]) => `<button class="chip ${m === k ? "on" : ""}" data-a="goalMark" data-w="${w.key}" data-g="${esc(key)}" data-v="${k}" title="${l}">${l.split(" ")[0]}</button>`).join("")}</td></tr>`;
  }).join("");
  return `<div class="card" id="gfoco"><div class="card-t">🎯 Su foco de esta semana</div><div class="scroll-x"><table class="tbl small"><tr><th>Meta</th><th>Resultado</th><th>Marcó en su check-in</th><th class="coach-only">Corregir</th></tr>${rows}</table></div>${repeatBtn()}</div>`;
}
act("goalMark", async (el) => {
  const path = `clients/${CW.cid}/prenotes/${el.dataset.w}`, goals = { ...((await db.get(path).catch(() => null))?.goals || {}) };
  goals[el.dataset.g] = goals[el.dataset.g] === el.dataset.v ? "" : el.dataset.v;
  await db.set(path, { goals }); refresh();
});
// Bloque terminado + rutina nueva (publicada o en borrador), como en el tablero; en color los ejercicios que no hacía antes
// (se compara por id, biblioteca y nombre parecido: un cambio de nombre no lo vuelve "nuevo")
async function ciNewBlock(c, w, sessions, routines) {
  const B = c.blocks || [], last = B[B.length - 1], draft = c.nextBlock?.routines, ended = last && +last.to.slice(1) >= w.n - 1;
  if (!ended && !draft) return "";
  const pub = !draft && routines.some((r) => r.block === B.length + 1);
  const next = draft || (pub ? routinesInOrder(c, routines) : []);
  const prev = draft ? routines : pub ? (await db.get(`clients/${c.id}/settings/blk-${B.length}`).catch(() => null))?.routines || [] : [];
  const oldEx = prev.flatMap((r) => r.exercises || []).concat(sessions.filter((s) => !last || draft || (s.weekKey >= last.from && s.weekKey <= last.to)).flatMap((s) => s.exercises || []));
  const ids = new Set(oldEx.map((e) => e.id).filter(Boolean)), libs = new Set(oldEx.map((e) => e.libId).filter(Boolean)), names = [...new Set(oldEx.map((e) => e.name).filter(Boolean))];
  const isNew = (e) => oldEx.length && !ids.has(e.id) && !(e.libId && libs.has(e.libId)) && !names.some((n) => sameEx(n, e.name));
  const j = (L) => { const a = L.map((x) => String(x ?? "")); return new Set(a).size <= 1 ? a[0] ?? "" : a.join(" / "); };
  const cards = next.filter((r) => r.exercises?.length).map((r) => `<div class="card nb-r" style="--rc:${r.color || routineColor(next, r.id)}"><div class="bd-h"><i class="rdot"></i><b>${esc(r.name)}</b></div>
    <table class="tbl small"><tr><th>Ejercicio</th><th>Series</th><th>Reps</th><th>RIR</th><th>Kg</th></tr>${r.exercises.map((e) => { const S0 = e.sets || [], sg = S0.some((x) => x.w) ? null : sugFor(sessions, e), kg = sg ? sg.kg : S0.map((x) => x.w), n = isNew(e);
      return `<tr class="${n ? "nb-new" : ""}"><td>${esc(e.name)}${n ? ' <span class="badge">nuevo</span>' : ""}</td><td>${S0.length}</td><td>${esc(j(S0.map((x) => x.reps)))}</td><td>${esc(j(S0.map((x) => x.rir)))}</td><td class="${sg ? "muted" : ""}">${esc(j(kg.map((v) => String(v ?? "").replace(".", ",")))) || "—"}</td></tr>`; }).join("")}</table></div>`).join("");
  const title = ended ? `✅ Terminó el bloque ${B.length} (semanas ${+last.from.slice(1)} a ${+last.to.slice(1)})` : "Próximo bloque";
  return `<div class="card nb"><div class="card-t">${title}</div>
    ${cards ? `<p class="small">${draft ? `<span class="badge y">Borrador: aún no lo publicas</span> ` : ""}Rutina nueva · en <b class="nb-k">color</b> los ejercicios nuevos.</p><div class="nb-grid">${cards}</div>` : '<p class="small muted">Aún no hay rutina nueva. Diséñala en Entrenamiento.</p>'}</div>`;
}

act("ciMark", async (el) => { await db.set(`clients/${CW.cid}/feedbacks/${el.dataset.w}`, { answered: true, answeredAt: Date.now() }); resetAlerts(); toast("Marcado como respondido"); refresh(); });
// ---------- Retroalimentación semanal
// Preanálisis: lo que vale la pena decir en el video. v1.66: ordenado igual que la página de Check-in (números → alimentación → peso →
// entrenamiento → fotos → su check-in → responder → foco), y cada punto con su color: verde destacar · rojo a trabajar · azul responder · gris normal.
// ---------- v1.75.0: metas semanales del check-in de solo nutrición, editables por cliente y por semana (client.ciGoals[SNN])
let MGW = null; // semana que se está editando
let MGB = null; // v1.101.0: { cid } del editor (vive en Progreso)
function mgHtml(c, w, nextW) {
  const wk = MGW && MGW.length === 3 && MGB?.cid === c.id ? MGW : $("#mgtab") ? nextW.key : w.key, W = wk === w.key ? w : wk === nextW.key ? nextW : { key: wk, n: +wk.slice(1) }, G = ciGoalsFor(c, wk);
  const prevKey = "S" + String(W.n - 1).padStart(2, "0"), prevG = ciGoalsFor(c, prevKey), pci = CW?.cis?.[prevKey], PG = pci?.metasDef?.length ? pci.metasDef : prevG;
  return `<div class="row between"><div class="card-t">🎯 Metas semanales <small class="muted">· las ve en su inicio y en su check-in</small></div>
    <div class="row gap"><button class="icon-btn" data-a="mgWeek" data-w="${wkPrev(wk)}" ${W.n > 1 ? "" : "disabled"}>‹</button><b>Semana ${W.n}${wk === w.key ? " <small class=\"muted\">(esta)</small>" : wk === nextW.key ? " <small class=\"muted\">(próxima)</small>" : ""}</b><button class="icon-btn" data-a="mgWeek" data-w="S${String(W.n + 1).padStart(2, "0")}">›</button></div></div>
  <p class="small muted">Cada meta tiene la <b>pregunta</b> que responde en el check-in y la <b>meta redactada</b> como la ve en su inicio. ${wk === w.key ? "Metas de la semana que estás revisando (las que respondió o va a responder en este check-in)." : "Metas para la próxima semana: defínelas al dar la retro."} Se guardan solas.</p>
  <div class="mged" data-w="${wk}">${G.map((g, i) => `<div class="mgr"><input value="${esc(g.label || "")}" placeholder="Nombre corto en la tabla (opcional): ${esc(goalLabel({ ...g, label: "" }))}" data-a-change="mgSet" data-i="${i}" data-f="label" class="mglab"><input value="${esc(g.q)}" placeholder="Pregunta del check-in: ¿Cuántos días…?" data-a-change="mgSet" data-i="${i}" data-f="q">
    <input value="${esc(g.obj || "")}" placeholder="Meta como la ve: Comer al menos 2 frutas 5 días a la semana" data-a-change="mgSet" data-i="${i}" data-f="obj">
    <select data-a-change="mgSet" data-i="${i}" data-f="type">${GOAL_TYPES.map(([v, l]) => `<option value="${v}" ${g.type === v ? "selected" : ""}>${l}</option>`).join("")}</select>
    <span class="row"><button class="icon-btn" data-a="mgMove" data-i="${i}" data-n="-1" ${i ? "" : "disabled"}>▲</button><button class="icon-btn" data-a="mgMove" data-i="${i}" data-n="1" ${i < G.length - 1 ? "" : "disabled"}>▼</button><button class="icon-btn" data-a="mgDel" data-i="${i}">✕</button></span>
    ${goalCmpHtml(g, W.n, PG, pci, "Hizo")}
    ${["dias", "veces"].includes(g.type) && g.obj && goalTarget(g) == null ? `<small class="y">No encuentro el número de días/veces en la meta: incluye por ejemplo "4 días", "5 de 7" o "al menos una vez" para que se pinte el resultado.</small>` : ""}</div>`).join("") || `<p class="muted small">Sin metas para esta semana.</p>`}</div>
  <div class="row gap wrap"><button class="btn small" data-a="mgAdd">＋ Agregar meta</button>${prevG.length && !G.length ? `<button class="btn small ghost" data-a="mgCopy" data-from="${prevKey}">Copiar las de la semana ${W.n - 1}</button>` : ""}</div>`;
}
async function mgSave(wk, G) {
  const c0 = await getClient(CW.cid); await db.set("clients/" + CW.cid, { ciGoals: { ...(c0.ciGoals || {}), [wk]: G } }); // mapa completo (el modo demo no mezcla mapas anidados)
  const c = await getClient(CW.cid); mgRedraw(c);
}
// v1.101.0: redibuja el editor (Progreso) y/o la tabla del check-in, la que esté en pantalla
function mgRedraw(c) {
  const box = $("#mgcard"); if (box) { const w = weekInfo(c, ymd()); box.innerHTML = mgHtml(c, w, weekInfo(c, addDays(w.last, 1))); }
  const tb = $("#mgtab"); if (tb && CW.ciW) tb.innerHTML = mtHtml(c, CW.ciW, weekInfo(c, addDays(CW.ciW.last, 1)), CW.cis?.[CW.ciW.key] || null);
}
const mgCur = async () => { const wk = $(".mged")?.dataset.w, c = await getClient(CW.cid); return [wk, JSON.parse(JSON.stringify(ciGoalsFor(c, wk)))]; };
act("mgWeek", async (el) => { MGW = el.dataset.w; const c = await getClient(CW.cid); MGB = { cid: c.id }; mgRedraw(c); });
act("mgAdd", async () => { const [wk, G] = await mgCur(); G.push({ id: uid().slice(0, 6), q: "", obj: "", type: "dias" }); MGW = wk; mgSave(wk, G); });
act("mgSet", async (el) => { const [wk, G] = await mgCur(), g = G[+el.dataset.i]; if (!g) return; g[el.dataset.f] = el.value.trim(); MGW = wk; mgSave(wk, G); });
act("mgDel", async (el) => { const [wk, G] = await mgCur(); G.splice(+el.dataset.i, 1); MGW = wk; mgSave(wk, G); });
act("mgMove", async (el) => { const [wk, G] = await mgCur(), i = +el.dataset.i, j = i + +el.dataset.n; if (j < 0 || j >= G.length) return; [G[i], G[j]] = [G[j], G[i]]; MGW = wk; mgSave(wk, G); });
// ---------- v1.101.0: tabla del check-in · Meta | Semana N (objetivo) | Logrado | Semana N+1 (ajuste, se cambia aquí mismo)
function mtHtml(c, w, nextW, ci) {
  const G = ci?.metasDef?.length ? ci.metasDef : ciGoalsFor(c, w.key), N = ciGoalsFor(c, nextW.key);
  const used = new Set();
  const adj = (g, ng, ni) => {
    if (!ng) return `<button class="btn tiny ghost" data-a="mtAdd" data-from="${g.id}">＋ Definir</button>`;
    used.add(ng.id); const t = goalTarget(ng), u = ng.type === "veces" || /\b(vez|veces)\b/i.test(ng.obj || "") ? "veces" : /noche/i.test(ng.obj || "") ? "noches" : "días";
    const [tc, tt] = g ? goalTrend(g, ng) : ["new", "Nueva"];
    const ctl = ng.type === "texto" || (t == null && ng.type !== "num") ? `<input class="mtx" value="${esc(ng.obj || "")}" data-a-change="mtSet" data-i="${ni}" data-f="obj">`
      : ng.type === "num" ? `<input type="number" class="mtn wide" min="0" step="500" value="${esc(String(goalShort(ng)).replace(/\D/g, ""))}" data-a-change="mtSet" data-i="${ni}" data-f="n"> <small>${esc(String(goalShort(ng)).replace(/^[\d.,]+\s*/, ""))}</small>`
      : `<input type="number" class="mtn" min="0" max="7" value="${t}" data-a-change="mtSet" data-i="${ni}" data-f="n"> <small>${ng.type === "veces" || u === "veces" ? (t === 1 ? "vez" : "veces") : "de 7 " + u}</small>`;
    return `<span class="mtadj">${ctl}<em class="gtr ${tc}">${tt}</em></span>`;
  };
  const rows = G.map((g) => { const ni = N.findIndex((x) => x.from === g.id) >= 0 ? N.findIndex((x) => x.from === g.id) : N.findIndex((x) => goalPrev(x, [g])), ng = ni >= 0 ? N[ni] : null, v = ci ? ci["m_" + g.id] : null;
    return `<tr><td><b>${esc(goalLabel(g))}</b></td><td>${esc(goalShort(g))}</td><td>${ci ? `<span class="mv ${goalColor(g, v) || "a"}">${esc(goalValTxt(g, v))}</span>` : `<span class="muted">—</span>`}</td><td>${adj(g, ng, ni)}</td></tr>`; }).join("");
  const extra = N.map((ng, ni) => used.has(ng.id) ? "" : `<tr><td><b>${esc(goalLabel(ng))}</b></td><td class="muted">—</td><td class="muted">—</td><td>${adj(null, ng, ni)}</td></tr>`).join("");
  return `<div class="row between"><div class="card-t">🎯 Metas semanales</div><a class="btn tiny ghost coach-only" href="#coach/c/${c.id}/progreso">Editar todo en Progreso ›</a></div>
  ${G.length || N.length ? `<div class="scroll-x"><table class="tbl mtt"><tr><th>Meta</th><th>Semana ${w.n}<br><small>objetivo</small></th><th>Logrado</th><th>Semana ${nextW.n}<br><small>ajuste</small></th></tr>${rows}${extra}</table></div>
  ${G.length && !N.length ? `<button class="btn small coach-only" data-a="mtCopyAll">Pasar todas a la semana ${nextW.n} para ajustarlas</button>` : ""}
  <p class="small muted coach-only">Cambia el número de la semana ${nextW.n} y se guarda solo; ella ve la meta actualizada en su inicio. Para redactarla distinto, agregar o quitar metas: Progreso.</p>`
  : `<p class="muted small">Sin metas para la semana ${w.n}. Defínelas en <a href="#coach/c/${c.id}/progreso">Progreso</a>.</p>`}`;
}
const mtNext = async () => { const c = await getClient(CW.cid), w = CW.ciW, nw = weekInfo(c, addDays(w.last, 1)); return [c, w, nw, JSON.parse(JSON.stringify(ciGoalsFor(c, nw.key)))]; };
act("mtSet", async (el) => { const [, , nw, N] = await mtNext(), i = +el.dataset.i, g = N[i]; if (!g) return;
  if (el.dataset.f === "n") { const n = Math.max(0, Math.round(+el.value)); if (isNaN(n)) return; N[i] = goalWithTarget(g, g.type === "num" ? n : Math.min(7, n)); } else N[i] = { ...g, obj: el.value.trim() };
  mgSave(nw.key, N); });
act("mtAdd", async (el) => { const [c, w, nw, N] = await mtNext(), src = (CW.cis?.[w.key]?.metasDef?.length ? CW.cis[w.key].metasDef : ciGoalsFor(c, w.key)).find((g) => g.id === el.dataset.from); if (!src) return; N.push({ ...src, from: src.id, id: uid().slice(0, 6) }); mgSave(nw.key, N); });
act("mtCopyAll", async () => { const [c, w, nw] = await mtNext(), G = CW.cis?.[w.key]?.metasDef?.length ? CW.cis[w.key].metasDef : ciGoalsFor(c, w.key); mgSave(nw.key, G.map((g) => ({ ...g, from: g.id, id: uid().slice(0, 6) }))); });
act("mgCopy", async (el) => { const [wk] = await mgCur(), c = await getClient(CW.cid); MGW = wk; mgSave(wk, ciGoalsFor(c, el.dataset.from).map((g) => ({ ...g, from: g.id, id: uid().slice(0, 6) }))); });

async function preanalysis(c0, w) {
  const c = applyStage(c0, w.first), ph = c.phase || "", pw = weekInfo(c, addDays(w.first, -7));
  const [days, pdays, routines, sessions, ci, photos] = await Promise.all([getDays(w.first, w.last, c.id), getDays(pw.first, pw.last, c.id), getRoutines(c.id), getSessions(c.id), db.get(`clients/${c.id}/checkins/${w.key}`), db.list(`clients/${c.id}/photos`).catch(() => [])]);
  const D = w.days.map((d) => days[d] || {}), P = pw.days.map((d) => pdays[d] || {});
  const A = (arr, f) => avg(arr.map(f).filter((v) => v != null && v !== 0));
  const food = D.filter((d) => foodCounts(d)), T = (k) => avg(food.map((d) => dayTotals(d)[k]));
  const plan = weekPlan(c, routines, sessions, w.first);
  const wk = sessions.filter((x) => x.status === "fin" && x.weekKey === w.key);
  let up = 0, comp = 0; const gains = [];
  for (const x of wk) { const pv = prevFor(sessions, x); for (const e of x.exercises) { if (!exCounts(x, e)) continue; const pg = exProgress(e, pv); if (pg && pg.k !== "new") { comp++; if (pg.k === "up") { up++; gains.push(e.name); } } } }
  const SEC = [["num", "La semana en números"], ["peso", "Peso"], ["food", "Alimentación"], ["ent", "Entrenamiento"], ["fotos", "Fotos"], ["ci", "Su check-in"], ["resp", "Responder"]], L = Object.fromEntries(SEC.map(([k]) => [k, []]));
  const add = (sec, k, t) => L[sec].push([k, t]);
  const pct = (v, m) => { const x = Math.round((Math.abs(v - m) / m) * 100); return x ? `${v >= m ? "+" : "−"}${x} %` : "≈ meta"; };
  // números de la semana
  const dm = Object.fromEntries(w.days.map((d) => [d, days[d] || {}])), Fq = regSoFar(c, w, dm, hasFood), Wq = regSoFar(c, w, dm, (d) => d.weight);
  const steps = A(D, (d) => (revNo(d, "steps") ? null : d.steps)), sl = A(D, (d) => (revNo(d, "sleep") ? null : sleepHours(d.sleep))), water = A(D, (d) => (revNo(d, "water") ? null : sum(d.water || [], (y) => y.ml)));
  if (Fq.n) add("num", Fq.k / Fq.n >= 0.7 ? "g" : Fq.k / Fq.n < 0.4 ? "r" : "m", `Registró su comida <b>${Fq.k} de ${Fq.n}</b> días`);
  if (Wq.n >= 3 && Wq.k < Math.ceil((Wq.n * 3) / 7)) add("num", "r", `Se pesó <b>${Wq.k} de ${Wq.n}</b> días`);
  if (steps && c.steps) add("num", steps >= c.steps ? "g" : steps < c.steps * 0.7 ? "r" : "m", `Pasos: <b>${r0(steps).toLocaleString("es-CL")}</b> de ${c.steps.toLocaleString("es-CL")}`);
  if (water && c.water) add("num", water < c.water * 0.7 ? "r" : "m", `Agua: <b>${r1(water / 1000)} L</b> de ${r1(c.water / 1000)} L`);
  if (sl) add("num", sl < (c.sleep || 8) - 1 ? "r" : "m", `Sueño: <b>${r1(sl)} h</b> en promedio`);
  // alimentación: los 4 macros (ej. alguien siente que le cuesta la proteína, pero lo que más se desvió fueron los carbohidratos y las grasas)
  if (food.length) {
    const kcal = T("kcal"), jk = judge("kcal", kcal, c.kcal, ph);
    add("food", jk === "hic" || (c.kcal && Math.abs(kcal - c.kcal) / c.kcal > 0.1) ? "r" : "m", `Calorías: <b>${r0(kcal)}</b> de ${c.kcal || "—"} en promedio${c.kcal ? ` (${pct(kcal, c.kcal)})` : ""} · ${food.length} días registrados`);
    for (const [k, l] of [["prot", "Proteína"], ["cho", "Carbohidratos"], ["fat", "Grasas"]]) { const v = T(k), m = c[k]; if (!m) continue; const e = Math.abs(v - m) / m;
      add("food", k === "prot" ? (v >= m * 0.9 ? "g" : v < m * 0.75 ? "r" : "m") : e > 0.15 ? "r" : "m", `${l}: <b>${r0(v)} g</b> de ${m} (${pct(v, m)})`); }
    const lo = food.map((d, i) => [d, dayTotals(d).kcal]).sort((a, b) => a[1] - b[1])[0], hi = food.map((d) => [d, dayTotals(d).kcal]).sort((a, b) => b[1] - a[1])[0];
    if (food.length > 2 && c.kcal) { const dl = w.days.find((d) => days[d] === lo[0]), dh = w.days.find((d) => days[d] === hi[0]); add("food", "m", `Día más bajo: ${fmtDate(dl)} (${r0(lo[1])} kcal) · más alto: ${fmtDate(dh)} (${r0(hi[1])} kcal)`); }
  }
  // peso
  const wA = A(D, (d) => weightCorr(d)), wP = A(P, (d) => weightCorr(d));
  if (wA && wP) { const d = r1(wA - wP), cut = /Déficit|Mini cut/.test(ph), bulk = /Superávit|reversa/.test(ph); const t = `Peso promedio: <b>${r1(wA)} kg</b> (${d > 0 ? "+" : ""}${d} vs semana pasada)`; add("peso", (cut && d > 0.2) || (bulk && d < -0.2) ? "r" : (cut && d < 0) || (bulk && d > 0) ? "g" : "m", t + ((cut && d > 0.2) || (bulk && d < -0.2) ? " · va en contra de la etapa" : "")); }
  else if (wA) add("peso", "m", `Peso promedio: <b>${r1(wA)} kg</b>`);
  // entrenamiento
  if (plan.total) add("ent", plan.doneCount >= plan.total ? "g" : "r", `Entrenamientos: <b>${plan.doneCount} de ${plan.total}</b>`);
  { const late = plan.slots.filter((x) => !x.rest && x.session && x.session.date !== x.date).length; if (late) add("ent", "m", `${late} entrenamiento${late === 1 ? "" : "s"} en otro día del que tocaba`); }
  { const og = wk.filter((x) => x.otherGym).map((x) => x.routineName); if (og.length) add("ent", "m", `En otro gimnasio: ${og.map(esc).join(", ")} (no se compara)`); }
  if (comp) add("ent", up / comp >= 0.3 ? "g" : "m", `Progresó en <b>${up} de ${comp}</b> ejercicios${gains.length ? ` (${[...new Set(gains)].slice(0, 3).map(esc).join(", ")})` : ""}`);
  if (wk.some((x) => x.survey?.articular === "si") || /Leve|Moderado|Alto/.test(ci?.articular || "")) add("ent", /Moderado|Alto/.test(ci?.articular || "") || wk.some((x) => x.survey?.articular === "si") ? "r" : "m", `Molestia articular${ci?.articular ? " " + esc(ci.articular).toLowerCase() : ""}: ${esc(ci?.articularDet || wk.find((x) => x.survey?.articularDet)?.survey?.articularDet || "revisar")}`);
  const peor = [...new Set(wk.flatMap((x) => x.exercises.filter((e) => e.tech === "peor" || e.sets.some((y) => y.tech === "peor")).map((e) => e.name)))];
  if (peor.length) add("ent", "r", `Técnica peor en: ${peor.slice(0, 4).map(esc).join(", ")} — revisa sus videos`);
  const trs = await db.list(`clients/${c.id}/transcripts`).catch(() => []);
  for (const x of wk) { const t = trs.find((y) => y.id === x.id); if (!t?.text) continue;
    for (const k of keyPhrases(t.text)) k.tag === "Pregunta o duda" ? add("resp", "b", `🎙️ ${esc(x.routineName)}: “${esc(k.s)}”`) : add("ent", k.c === "g" ? "g" : k.c === "b" ? "m" : "r", `🎙️ ${esc(x.routineName)}: “${esc(k.s)}”`); }
  // fotos
  const ph0 = photos.filter((p) => p.week === w.key && !["comida", "equipo"].includes(p.kind));
  if (ph0.length) add("fotos", "g", `Subió ${ph0.length} foto${ph0.length === 1 ? "" : "s"} esta semana: muéstralas lado a lado con las anteriores`);
  // su check-in
  if (ci) {
    if (ci.form === "nut") {
      for (const g of ci.metasDef || []) { const v = ci["m_" + g.id], col = goalColor(g, v); if (v == null || v === "") continue; const pk = wkPrev(w.key), pci = CW?.cis?.[pk], pp = goalPrev(g, pci?.metasDef?.length ? pci.metasDef : ciGoalsFor(c, pk)), pv = pp && pci ? pci["m_" + pp.id] : null;
        add("ci", col === "g" ? "g" : col === "r" ? "r" : "m", `Meta “${esc(g.q)}”: <b>${esc(v)}</b>${g.obj ? ` (objetivo: ${esc(g.obj)})` : ""}${pp ? ` · semana ${+pk.slice(1)}: meta ${esc(goalShort(pp))}, hizo ${esc(goalValTxt(pp, pv))}` : ""}`); }
      if (ci.nMetaCosto) add("ci", "r", `La meta que más le costó: ${esc(ci.nMetaCosto)}`);
      if (ci.nDificil) add("ci", "r", `Lo más difícil con la alimentación: ${esc(ci.nDificil)}`);
      if (ci.nFacil) add("ci", "g", `Lo más fácil: ${esc(ci.nFacil)}`);
      if (ci.nOrgullo) add("ci", "g", `Orgullo: ${esc(ci.nOrgullo)}`);
      if (+ci.nAdh && +ci.nAdh <= 5) add("ci", "r", `Seguimiento del plan: <b>${ci.nAdh}/10</b>`);
      if (+ci.nProg && +ci.nProg <= 2) add("ci", "r", `Conformidad con su progreso: <b>${ci.nProg}/5</b> — muéstrale lo que sí avanzó`);
      if (+ci.nEstres >= 4) add("ci", "r", `Estrés ${ci.nEstres}/5${ci.nComEst ? `: ${esc(ci.nComEst)}` : ""}`);
      if (+ci.nCalSueno && +ci.nCalSueno <= 2) add("ci", "r", `Calidad de sueño ${ci.nCalSueno}/5${ci.nHoras ? ` · ${esc(ci.nHoras)} h` : ""}`);
      const sint = (ci.nSint || []).filter((x) => x !== "Ninguno"); if (sint.length) add("ci", "r", `Síntomas: ${sint.map(esc).join(", ")}${ci.nSintOtro ? ` · ${esc(ci.nSintOtro)}` : ""}`);
      if (ci.nMejorar) add("resp", "b", `Quiere mejorar: ${esc(ci.nMejorar)}`);
      if (ci.nDudas) add("resp", "b", `Dudas: ${esc(ci.nDudas)}`);
      if (ci.nNecesita) add("resp", "b", `Necesita de ti: ${esc(ci.nNecesita)}`);
      if (ci.nAjustes) add("resp", "b", `Ajustes que hizo por su cuenta: ${esc(ci.nAjustes)}`);
    }
    if (ci.focoRes?.length) { for (const x of ci.focoRes) add("ci", x.r === "Lo logré" ? "g" : x.r ? "r" : "m", `Foco${x.t ? " · " + esc(x.t) : ""} “${esc(x.it)}”: <b>${esc(x.r || "sin responder")}</b>`); if (ci.accionDet) add("ci", "m", `Sobre su foco: ${esc(ci.accionDet)}`); }
    else if (ci.accionFoco) add("ci", ci.accion === "Lo logré" ? "g" : "r", `Su foco “${esc(ci.accionFoco)}”: <b>${esc(ci.accion || "sin responder")}</b>${ci.accionDet ? ` · ${esc(ci.accionDet)}` : ""}`);
    if (ci.w1) { if (ci.noPudo === "Sí") add("resp", "b", `Ejercicio que no pudo hacer: ${esc(ci.noPudoDet || "sí")}`); if (ci.planClaro && ci.planClaro !== "Sí") add("resp", "b", `El plan no le quedó claro (${esc(ci.planClaro)})${ci.planClaroDet ? ": " + esc(ci.planClaroDet) : ""}`); if (ci.expClaro && /No|Más/.test(ci.expClaro)) add("resp", "b", `Indicaciones del inicio: ${esc(ci.expClaro)}${ci.expClaroDet ? " · " + esc(ci.expClaroDet) : ""}`); if (ci.expInicio && /Perdido|Me costó/.test(ci.expInicio)) add("ci", "r", `Primera semana: ${esc(ci.expInicio)}${ci.expInicioDet ? " · " + esc(ci.expInicioDet) : ""}`); }
    if (ci.orgullo) add("ci", "g", `Está orgulloso de: ${esc(ci.orgullo)}`);
    if (ci.facil) add("ci", "g", `${ci.w1 ? "Más fácil de lo que esperaba" : "Más fácil que hace un mes"}: ${esc(ci.facil)}`);
    if (ci.barrera) add("ci", "r", `Barreras: ${esc(ci.barrera)}`);
    if (ci.nutDificil) add("ci", "r", `Lo que más le costó del plan: ${esc(ci.nutDificil)}`);
    if (/Alto|Muy alto/.test(ci.estGen || "") || /Alto|Muy alto/.test(ci.estLab || "")) add("ci", "r", `Estrés ${/Alto|Muy alto/.test(ci.estGen || "") ? "general " + esc(ci.estGen).toLowerCase() : "laboral " + esc(ci.estLab).toLowerCase()}${ci.comEst ? `: ${esc(ci.comEst)}` : ""}`);
    if (/^(Malo|Muy malo|Mala|Muy mala|Regular)$/.test(ci.digest || "") || ci.comDig) add("ci", "r", `Digestión ${esc(ci.digest || "").toLowerCase()}${ci.comDig ? `: ${esc(ci.comDig)}` : ""}`);
    if (/^(Bajo|Muy bajo|Baja|Muy baja)$/.test(ci.enerSes || "")) add("ci", "r", `Energía en las sesiones ${esc(ci.enerSes).toLowerCase()}`);
    for (const [k, l] of [["entGeneral", "Entrenamientos"], ["motivEnt", "Disposición a entrenar"], ["fuerza", "Fuerza y rendimiento"], ["suenoVs", "Sueño vs la semana anterior"]]) if (ci[k + "Det"]) add("ci", "r", `${l} ${esc(ci[k] || "").toLowerCase()}: ${esc(ci[k + "Det"])}`);
    if ((ci.sintomas || []).length) add("ci", "r", `Síntomas: ${(ci.sintomas || []).map(esc).join(", ")}${ci.comSin ? ` · ${esc(ci.comSin)}` : ""}`);
    if (ci.nutMejorar) add("resp", "b", `Qué cree que podría mejorar: ${esc(ci.nutMejorar)}`);
    if (ci.consultas) add("resp", "b", `Pregunta: ${esc(ci.consultas)}`);
    if (ci.proxSemana) add("resp", "b", `La próxima semana: ${esc(ci.proxSemana)}`);
    if (ci.sugerencia) add("resp", "b", `Sugerencia: ${esc(ci.sugerencia)}`);
    if (ci.llamada === "Sí") add("resp", "r", `📞 Pide una llamada rápida esta semana${ci.llamadaDet ? `: ${esc(ci.llamadaDet)}` : ""}`);
    // v1.99.0: lo que acotó sobre lo registrado (encuesta de sesiones, digestión diaria, sueño)
    for (const [k, l] of [["entAcotar", "Sobre sus sesiones"], ["digAcotar", "Sobre su digestión"], ["recAcotar", "Sobre su sueño"]]) if (ci[k]) add("resp", "b", `${l}: ${esc(ci[k])}`);
  }
  // v1.76.2 (Joaquín): su propio guion escrito para esa semana, arriba del preanálisis (sale en el guion al grabar, no en el video)
  const note = (await db.get(`clients/${c.id}/prenotes/${w.key}`).catch(() => null))?.text || "";
  const myScript = `<div class="myscr"><div class="row between"><h4>📝 Tu guion</h4><button class="btn tiny ghost" data-a="scrEdit" data-w="${w.key}">${note ? "Editar" : "＋ Escribir"}</button></div>${note ? `<div class="scrtxt">${esc(note)}</div>` : ""}</div>`;
  const secs = SEC.filter(([k]) => L[k].length).map(([k, t], i) => `<div class="pre-sec"><h4>${i + 1} · ${t}</h4><ul>${L[k].map(([c, x]) => `<li class="pk-${c}">${x}</li>`).join("")}</ul></div>`).join("");
  return `<div class="card pre"><div class="row between"><div class="card-t">Preanálisis · semana ${w.n} ${ci ? "" : '<span class="badge y">sin check-in</span>'}</div><div class="pre-leg small"><span class="pk-g">destacar</span><span class="pk-r">a trabajar</span><span class="pk-b">responder</span><span class="pk-m">normal</span></div></div>
  ${myScript}<div class="pre-s">${secs || '<p class="muted small">Aún no hay datos de esta semana.</p>'}${ci?.foco ? `<div class="pre-sec foco"><h4>Foco de la semana</h4><p><b>${esc(ci.foco)}</b> <small class="muted">(lo propuso en su check-in)</small></p></div>` : ""}</div>
  <p class="small muted">Guion para un video de 3–4 min, en el mismo orden de la página de Check-in: parte por un logro (verde), elige 1 o 2 cosas a trabajar (rojo) mostrando el dato, responde lo azul y cierra con un solo foco. Lo gris está normal: no hace falta mencionarlo.</p></div>`;
}

act("scrEdit", async (el) => {
  const wk = el.dataset.w, cid = CW.cid, cur = (await db.get(`clients/${cid}/prenotes/${wk}`).catch(() => null))?.text || "";
  sheet("Tu guion · semana " + +wk.slice(1), `<p class="small muted">Lo que quieres decir en la retro. Aparece arriba del preanálisis y a la derecha mientras grabas (no sale en el video).</p>
  <textarea id="scrT" rows="18">${esc(cur)}</textarea><div class="row gap"><button class="btn primary big grow" data-a="scrSave" data-w="${wk}">Guardar</button></div>`, { full: true });
});
act("scrSave", async (el) => { await db.set(`clients/${CW.cid}/prenotes/${el.dataset.w}`, { text: $("#scrT").value, at: Date.now() }); closeSheet(); toast("Guion guardado ✓"); refresh(); });

// Tu respuesta (antes pestaña Retroalimentación, v1.67 dentro de Check-in): videos enviados, respuesta del cliente, la grabación y lo que se publica
async function fbBlock(c, w) {
  await recRestore();
  const fb = c.feedback?.week === w.key ? c.feedback : (await db.get(`clients/${c.id}/feedbacks/${w.key}`)) || {};
  const ciW = await db.get(`clients/${c.id}/checkins/${w.key}`), goals = c.feedback?.week === w.key ? c.weeklyGoals || [] : ciW?.foco ? [ciW.foco] : c.weeklyGoals || [];
  const L = LASTREC?.cid === c.id && LASTREC.week === w.key ? LASTREC : null;
  const reply = await db.get(`clients/${c.id}/fbreplies/${w.key}`);
  const vids = (await db.list(`clients/${c.id}/videos`).catch(() => [])).sort((a, b) => (b.at || 0) - (a.at || 0));
  const sent = vids.length ? `<div class="card"><div class="card-t">🎥 Videos que le mandaste</div>${vids.map((x) => `<div class="li row between"><span><b>${esc(x.title || "Video")}</b> <small class="muted">${fmtDate(ymd(new Date(x.at)))}${x.secs ? ` · ${Math.floor(x.secs / 60)}:${String(x.secs % 60).padStart(2, "0")}` : ""}</small></span><span class="row gap">${x.seen ? `<span class="badge g">Visto${x.seenAt ? " el " + fmtDate(ymd(new Date(x.seenAt))) : ""} ✓</span>` : `<span class="badge">Aún no lo ve</span>`}<a class="btn tiny ghost" target="_blank" href="${esc(x.url)}">Abrir</a><button class="btn tiny ghost red" data-a="vidDelSent" data-id="${esc(x.id)}">Quitar</button></span></div>`).join("")}</div>` : "";
  const rec = sent + replyCard(reply && { ...reply, id: w.key }) + `<div class="card recc" id="fbsec"><div class="row between"><div class="card-t">🎥 Video de retroalimentación</div></div>
  ${recSupported() ? `<p class="muted small">Graba con <b>● Grabar retro</b> (arriba de la página): tu guion queda a la derecha y no sale en el video; se ocultan la lista de clientes, tus pendientes y tus notas. Al compartir elige <b>“Esta pestaña”</b>. Al terminar, el video aparece aquí para subirlo.</p>` : `<p class="muted small">Para grabar usa Chrome en el computador.</p>`}
  <label class="btn ghost small upfile">⬆ Subir un video que ya tengo<input type="file" accept="video/*" hidden data-a-change="vidFile"></label> <span id="upF" class="small muted"></span>
  ${L ? `<div class="recout"><video src="${L.url}" controls></video><div><p class="small">Duración <b>${Math.floor(L.secs / 60)}:${String(L.secs % 60).padStart(2, "0")}</b> · ${(L.blob.size / 1048576).toFixed(1)} MB</p>
    ${driveReady() ? `<button class="btn primary block" data-a="recUpload">Subir a mi Drive y poner el link</button>` : `<p class="small"><span class="badge y">Falta conectar Google Drive</span> Mientras, descárgalo y súbelo tú (o pídeme que te guíe para conectarlo).</p>`}
    <button class="btn block" data-a="recDownload">Descargar video</button><button class="btn ghost block" data-a="recDiscard">Descartar</button><div id="upP" class="small muted"></div></div></div>
    <details class="small"><summary class="muted">Transcripción automática (de Chrome; se usa para los subtítulos y puede tener errores)</summary><textarea id="fbTr" rows="5">${esc(L.transcript || "")}</textarea></details>` : ""}</div>`;
  FBK = `ima-fbdraft-${c.id}-${w.key}`; const dr = fbDraftGet(FBK);
  return `${rec}<div class="card coach-only"><div class="card-t">Publicar tu retro · Semana ${w.n}</div><p class="muted small">Le aparece en el inicio como “Tu coach te envió tu retroalimentación para la semana ${w.n + 1}” hasta que termine esa semana, junto con su foco.</p>
  ${dr ? `<div class="fbdraft small"><span>📝 Tienes un borrador sin publicar de esta retro (se guarda solo mientras escribes).</span><button class="btn tiny ghost" data-a="fbDraftDrop">Descartar borrador</button></div>` : ""}
  <label>Link del video (YouTube no listado, Drive, Loom…)<input id="fbV" value="${esc(dr?.fbV ?? (fb.videoUrl || L?.link || ""))}"></label>
  <label>Resumen del video (opcional, uno por línea · el cliente lo ve debajo del video)<textarea id="fbP" rows="5">${esc(dr?.fbP ?? (fb.points || []).join("\n"))}</textarea></label>
  <label>Preguntas para tu cliente (una por línea · las responde debajo del video)<textarea id="fbQ" rows="3" placeholder="¿Cómo sentiste la sentadilla?">${esc(dr?.fbQ ?? questionsTxt(fb, L))}</textarea></label>
  <label>Capítulos del video (uno por línea: <i>1:20 Sentadilla</i>) · el cliente toca uno y salta a esa parte<textarea id="fbCh" rows="3" placeholder="0:00 Lo mejor de tu semana&#10;1:15 Sentadilla">${esc(dr?.fbCh ?? chaptersTxt(fb, L))}</textarea></label>
  <label>Mensaje tuyo (opcional · aparece arriba en su Progreso)<textarea id="fbT" rows="4">${esc(dr?.fbT ?? (fb.text || ""))}</textarea></label>
  ${ciW?.foco ? `<p class="small">Foco que propuso en su check-in: <b>${esc(ciW.foco)}</b></p>` : ""}
  ${(geInit(FBK, dr, goals), "")}<div class="ge"><div class="small"><b>Foco de la semana por tema</b> <span class="muted">· una meta por línea · en el próximo check-in le preguntamos por cada una</span></div>${PREVG.length ? repeatBtn() : ""}<div id="geBox">${geHtml()}</div><textarea id="fbG" hidden>${esc(geLinesTxt())}</textarea></div>
  <button class="btn primary" data-a="fbSave" data-w="${w.key}">Publicar al cliente</button></div>`;
}
// v1.96: editor del foco por tema (Sueño, Alimentación…). Se guarda como líneas "Tema:" / "- meta" en #fbG (lo lee fbSave)
let GE = [], GE_KEY = null, FBK = null;
// v1.107.0 (Joaquín: "anoté el foco por tema y de repente se me borró todo"): el panel se redibuja solo (pendientes en vivo)
// y cada redibujo volvía a cargar el foco desde lo PUBLICADO, borrando lo que estabas escribiendo. Ahora lo que escribes en la retro
// (link, resumen, capítulos, mensaje y foco por tema) queda en un borrador en este navegador hasta que publiques o lo descartes.
function fbDraftGet(k) { try { return JSON.parse(localStorage.getItem(k) || "null"); } catch { return null; } }
function fbDraftSave() {
  if (!FBK || !document.getElementById("fbV")) return;
  const v = (id) => document.getElementById(id)?.value ?? "";
  try { localStorage.setItem(FBK, JSON.stringify({ fbV: v("fbV"), fbP: v("fbP"), fbCh: v("fbCh"), fbQ: v("fbQ"), fbT: v("fbT"), GE, at: Date.now() })); } catch {}
}
function geInit(key, dr, goals) {
  if (GE_KEY === key) return; // mismo cliente y semana: se queda lo que estás escribiendo
  GE_KEY = key;
  GE = dr?.GE?.length ? dr.GE.map((g) => ({ t: g.t || "", items: g.items || "" })) : goalGroups(goals).map((g) => ({ t: g.t, items: g.items.join("\n") }));
}
const geLinesTxt = () => goalLines(GE.map((g) => ({ t: g.t, items: String(g.items).split("\n").map((x) => x.replace(/^\s*[-•*–]\s*/, "")) }))).join("\n");
document.addEventListener("input", (e) => { if (e.target?.matches?.("#fbV,#fbP,#fbCh,#fbQ,#fbT")) fbDraftSave(); });
act("fbDraftDrop", async () => { if (!(await confirmBox("¿Descartar el borrador y volver a lo publicado?", "Descartar"))) return; try { localStorage.removeItem(FBK); } catch {} GE_KEY = null; refresh(); });
function geHtml() {
  if (!GE.length) GE = [{ t: "", items: "" }];
  return `<datalist id="gthemes">${GOAL_THEMES.map(([n]) => `<option value="${esc(n)}">`).join("")}</datalist>${GE.map((g, k) => `<div class="ge-b"><div class="row gap"><span class="ge-ic">${themeIcon(g.t)}</span><input class="grow" list="gthemes" value="${esc(g.t)}" placeholder="Tema (Sueño, Alimentación…)" data-a-input="geT" data-k="${k}"><button class="icon-btn" data-a="geDel" data-k="${k}" title="Quitar tema">✕</button></div>
    <textarea rows="${Math.max(2, String(g.items).split("\n").length)}" placeholder="Una meta por línea" data-a-input="geI" data-k="${k}">${esc(g.items)}</textarea></div>`).join("")}
  <button class="btn tiny ghost" data-a="geAdd">＋ Tema</button>`;
}
const geSync = () => { const t = $("#fbG"); if (t) t.value = geLinesTxt(); fbDraftSave(); };
act("geT", (el) => { GE[+el.dataset.k].t = el.value; const ic = el.parentElement.querySelector(".ge-ic"); if (ic) ic.textContent = themeIcon(el.value); geSync(); });
act("geI", (el) => { GE[+el.dataset.k].items = el.value; el.rows = Math.max(2, el.value.split("\n").length); geSync(); });
act("geAdd", () => { GE.push({ t: "", items: "" }); $("#geBox").innerHTML = geHtml(); geSync(); });
act("geDel", (el) => { GE.splice(+el.dataset.k, 1); $("#geBox").innerHTML = geHtml(); geSync(); });
let FBREC = null;
act("fbDictate", async () => {
  const { listen, speechSupported } = await import("./voice.js");
  if (FBREC) { FBREC.stop(); FBREC = null; $("#fbDic").textContent = "🎙 Dictar mensaje"; return; }
  if (!speechSupported()) return toast("Este navegador no permite dictar (usa Chrome)");
  const ta = $("#fbT"), base = ta.value ? ta.value.trim() + " " : "";
  $("#fbDic").textContent = "■ Detener";
  FBREC = listen({ onText: (fin, int) => { ta.value = base + fin + (int ? " " + int : ""); }, onEnd: () => { FBREC = null; const b = $("#fbDic"); if (b) b.textContent = "🎙 Dictar mensaje"; }, onError: () => toast("No se pudo usar el micrófono") });
});
act("fbPoints", () => {
  const t = $("#fbT").value.trim(); if (!t) return toast("Primero escribe o dicta el mensaje");
  const pts = t.split(/(?<=[.!?])\s+|\n+|,\s*(?:y |además |también |otra cosa )/i).map((x) => x.trim().replace(/^(y|además|también|otra cosa)[, ]+/i, "")).filter((x) => x.split(/\s+/).length >= 4).map((x) => x[0].toUpperCase() + x.slice(1).replace(/[.,;]+$/, ""));
  const cur = $("#fbP").value.trim(); $("#fbP").value = (cur ? cur + "\n" : "") + pts.join("\n"); toast(`${pts.length} puntos agregados: revísalos y edítalos`);
});
let LASTREC = null;
// v1.67.5: la grabación de la retro se guarda en el navegador (IndexedDB) apenas termina, así un recargar por accidente no la borra.
// Se borra al publicar la retro o al descartarla. Una sola grabación guardada a la vez (la última).
const recDB = () => new Promise((res, rej) => { const q = indexedDB.open("ima-rec", 1); q.onupgradeneeded = () => q.result.createObjectStore("r"); q.onsuccess = () => res(q.result); q.onerror = () => rej(q.error); });
async function recPut(v) { try { const d = await recDB(); await new Promise((res) => { const t = d.transaction("r", "readwrite"); v ? t.objectStore("r").put(v, "last") : t.objectStore("r").delete("last"); t.oncomplete = t.onerror = res; }); } catch (e) { console.warn("No se pudo guardar la grabación", e); } }
async function recGet() { try { const d = await recDB(); return await new Promise((res) => { const q = d.transaction("r").objectStore("r").get("last"); q.onsuccess = () => res(q.result || null); q.onerror = () => res(null); }); } catch { return null; } }
const recSave = () => { if (!LASTREC) return recPut(null); const { url, ...rest } = LASTREC; return recPut(rest); };
let REC_LOADED = false;
async function recRestore() { if (REC_LOADED) return; REC_LOADED = true; if (LASTREC) return; const r = await recGet(); if (r?.blob) LASTREC = { ...r, url: URL.createObjectURL(r.blob) }; }
const mmss = (x) => `${Math.floor(x / 60)}:${String(Math.round(x % 60)).padStart(2, "0")}`;
function chaptersTxt(fb, L) {
  if (fb.chapters?.length) return fb.chapters.map((c) => `${mmss(c.s)} ${c.t}`).join("\n");
  if (L?.marks?.length) return ["0:00 Inicio", ...L.marks.map((m, i) => `${mmss(m)} Tema ${i + 2}`)].join("\n");
  return "";
}
function parseChapters(t) {
  return t.split("\n").map((l) => l.trim().match(/^(\d{1,2}):(\d{2})\s+(.+)$/)).filter(Boolean).map((m) => ({ s: +m[1] * 60 + +m[2], t: m[3].trim() })).sort((a, b) => a.s - b.s);
}
// Preguntas para el cliente: lo dicho alrededor de cada marca "❓" y las frases que suenan a pregunta (él las revisa antes de publicar)
function questionsTxt(fb, L) {
  if (fb.questions?.length) return fb.questions.join("\n");
  const cues = L?.cues || [], out = [];
  for (const t of L?.qmarks || []) out.push(cues.filter((q) => q.e >= t - 8 && q.s <= t + 6).map((q) => q.t).join(" ") || `Pregunta del minuto ${mmss(t)} (escríbela)`);
  for (const q of cues) if (/\?|cu[eé]ntame|qu[eé] te pareci|c[oó]mo te (sientes|sentiste|fue|has)|me (puedes )?(contar|dec[ií]r)/i.test(q.t) && !out.some((o) => o.includes(q.t))) out.push(q.t);
  return out.join("\n");
}
// Lo que respondió el cliente al terminar de ver el video
function replyCard(r) {
  if (!r || !(r.rating || r.duda || r.falto || r.answers?.length)) return "";
  return `<div class="card fbreply ${r.seen ? "" : "new"}"><div class="row between"><div class="card-t">💬 Respuesta del cliente a tu retro</div>${r.seen ? `<span class="badge">Leída</span>` : `<button class="btn small" data-a="replySeen" data-w="${r.id}">Marcar leída</button>`}</div>
  ${(r.answers || []).map((x) => `<p><small class="muted">${esc(x.q)}</small><br><b>${esc(x.a)}</b></p>`).join("")}
  ${r.rating ? `<p>Calificación: <b class="stars">${"★".repeat(r.rating)}${"☆".repeat(5 - r.rating)}</b></p>` : ""}
  ${r.duda ? `<p><b>Duda o consulta:</b> ${esc(r.duda)}</p>` : r.dudaYN === "no" ? `<p class="muted">Sin dudas</p>` : ""}${r.falto ? `<p><b>Sintió que faltó:</b> ${esc(r.falto)}</p>` : r.faltoYN === "no" ? `<p class="muted">No sintió que faltara nada</p>` : ""}
  ${r.viewed ? `<p class="small muted">Vio el ${Math.round(r.viewed)} % del video</p>` : ""}</div>`;
}
act("replySeen", async (el) => { await db.set(`clients/${CW.cid}/fbreplies/${el.dataset.w}`, { seen: true }); resetAlerts(); refresh(); });
act("recStart", (el) => recordRetro(el.dataset.w));
async function recordRetro(week) {
  const cid = CW.cid, cn = (await getClient(cid))?.name || "cliente";
  await startRecording({ name: `Retro ${cn} semana ${+String(week).replace(/\D/g, "")}`, guideHtml: recGuideHtml(), focus: focoHtml, onDone: ({ blob, secs, transcript, cues, marks, qmarks }) => { if (LASTREC?.url) URL.revokeObjectURL(LASTREC.url); LASTREC = { cid, week, blob, secs, transcript, cues, marks, qmarks, url: URL.createObjectURL(blob) }; recSave(); refresh(); setTimeout(() => document.getElementById("fbsec")?.scrollIntoView({ behavior: "smooth" }), 600); toast("Grabación lista ✓ · súbela abajo, en Tu retro"); } });
}
// ---------- Grabar en cualquier momento (no solo la retro semanal): ej. un video de bienvenida mostrando la app con "Ver como cliente".
// Al terminar: subir a Drive y mandárselo al cliente (clients/{id}/videos: le aparece en el inicio hasta que lo vea y queda en Más → Videos de tu coach),
// o solo copiar el link, o descargarlo.
let FREEREC = null;
addEventListener("beforeunload", (e) => { if (FREEREC) { e.preventDefault(); e.returnValue = ""; } }); // grabación libre aún sin mandar
// v1.102.1: guion al grabar (solo lo ve el coach, fuera del video): las metas (tabla) + el preanálisis, si están en la página.
// También con "🎥 Grabar video" estando en Check-in (antes ese botón grababa sin guion).
const recGuideHtml = () => { const t = document.querySelector("#mgtab .mtt"), p = document.querySelector(".pre");
  const gf = document.querySelector("#gfoco .scroll-x"), fc = focoHtml();
  return (t ? `<div class="card"><div class="card-t">🎯 Metas</div><div class="scroll-x">${t.outerHTML}</div></div>` : "") + (gf ? `<div class="card rg-foco"><div class="card-t">🎯 Su foco de esta semana</div>${gf.innerHTML}</div>` : "") + (p ? p.outerHTML : "")
    + (fc ? `<div class="card"><div class="card-t">🎯 Para cerrar: foco de la próxima semana</div>${fc}</div>` : ""); };
act("recFree", async (el) => {
  const cid = el.dataset.cid || S.preview?.cid || CW?.cid || null;
  // v1.132.3 (Joaquín): grabando desde Check-in es la retro de la semana, aunque se toque "🎥 Grabar video"
  const retro = document.querySelector('[data-a="recStart"][data-w]');
  if (retro && cid === CW?.cid) return recordRetro(retro.dataset.w);
  const fn = cid ? (await getClient(cid))?.name : "";
  await startRecording({ name: `Video ${fn || "IMA"}`, guideHtml: recGuideHtml(), onDone: ({ blob, secs }) => { if (FREEREC?.url) URL.revokeObjectURL(FREEREC.url); FREEREC = { cid, blob, secs, url: URL.createObjectURL(blob) }; freeRecSheet(); } });
});
// Un video que ya tiene (archivo): mismo flujo; la subida parte con el clic en "Subir…" (si parte sola, Chrome bloquea la ventana de permiso de Drive)
act("frFile", async (el) => {
  const f = el.files?.[0]; el.value = ""; if (!f) return;
  const url = URL.createObjectURL(f), secs = await new Promise((res) => { const v = document.createElement("video"); v.preload = "metadata"; v.onloadedmetadata = () => res(Math.round(isFinite(v.duration) ? v.duration : 0)); v.onerror = () => res(0); v.src = url; });
  if (FREEREC?.url) URL.revokeObjectURL(FREEREC.url);
  FREEREC = { cid: el.dataset.cid || CW?.cid || null, blob: f, secs, url, name: f.name }; freeRecSheet();
});
async function freeRecSheet() {
  const F = FREEREC; if (!F) return; const c = F.cid ? await getClient(F.cid) : null, first = (c?.name || "").split(" ")[0];
  sheet("Tu grabación", `<video class="setvid" src="${F.url}" controls playsinline style="width:100%;border-radius:12px"></video>
    <p class="small muted">Duración ${Math.floor(F.secs / 60)}:${String(F.secs % 60).padStart(2, "0")} · ${(F.blob.size / 1048576).toFixed(1)} MB</p>
    ${c ? `<label>Título que verá ${esc(first)}<input id="frT" value="Video de tu coach"></label>` : ""}
    ${driveReady() ? `${c ? `<button class="btn primary big" data-a="frSend">Subir a mi Drive y mandárselo a ${esc(first)}</button>` : ""}<button class="btn block" data-a="frLink">Solo subir a mi Drive y copiar el link</button>` : `<p class="small"><span class="badge y">Falta conectar Google Drive</span> Descárgalo y súbelo tú.</p>`}
    <button class="btn block" data-a="frDown">Descargar video</button><button class="btn ghost block red" data-a="frDiscard">Descartar</button><div id="frP" class="small muted center"></div>`, { wide: true });
}
async function frUpload(name) {
  const p = $("#frP"); $$('[data-a^="fr"]').forEach((b) => (b.disabled = true));
  try { return await uploadToDrive(FREEREC.blob, name, (x) => { if (p) p.textContent = `Subiendo… ${Math.round(x * 100)} %`; }); }
  catch (e) { toast("No se pudo subir: " + e.message); $$('[data-a^="fr"]').forEach((b) => (b.disabled = false)); if (p) p.textContent = ""; return null; }
}
act("frSend", async () => {
  const c = await getClient(FREEREC.cid), title = ($("#frT")?.value || "Video de tu coach").trim();
  const ext = (FREEREC.name || "").match(/\.\w+$/)?.[0] || ".webm", url = await frUpload(`${title} · ${c.name} · ${ymd()}${ext}`); if (!url) return;
  await db.set(`clients/${FREEREC.cid}/videos/${uid()}`, { title, url, secs: FREEREC.secs, at: Date.now(), seen: false });
  closeSheet(); toast(`Listo: se lo mandaste a ${c.name.split(" ")[0]} ✓ (le aparece en su inicio). Lo ves en Retroalimentación → Videos que le mandaste`, 5000); URL.revokeObjectURL(FREEREC.url); FREEREC = null; refresh();
});
act("frLink", async () => {
  const url = await frUpload(`Video ${ymd()}.webm`); if (!url) return;
  try { await navigator.clipboard.writeText(url); } catch {}
  const p = $("#frP"); if (p) p.innerHTML = `Subido ✓ · link copiado:<br><a target="_blank" href="${esc(url)}">${esc(url)}</a>`;
});
act("vidDelSent", async (el) => { if (!(await confirmBox("¿Quitar este video de su app? (el archivo sigue en tu Drive)"))) return; await db.del(`clients/${CW.cid}/videos/${el.dataset.id}`); refresh(); });
act("frDown", () => { const a = document.createElement("a"); a.href = FREEREC.url; a.download = `Video ${ymd()}.webm`; a.click(); });
act("frDiscard", async () => { if (!(await confirmBox("¿Descartar esta grabación?"))) return; URL.revokeObjectURL(FREEREC.url); FREEREC = null; closeSheet(); });
act("recDownload", () => { if (!LASTREC) return; const a = document.createElement("a"); a.href = LASTREC.url; a.download = `Retro ${new Date().toISOString().slice(0, 10)}.webm`; a.click(); });
act("recDiscard", async () => { if (!(await confirmBox("¿Descartar esta grabación?"))) return; URL.revokeObjectURL(LASTREC.url); LASTREC = null; recPut(null); refresh(); });
act("recUpload", async (el) => {
  const R = LASTREC, cid = CW.cid, c = await getClient(cid); if (!R) return; el.disabled = true;
  try {
    const link = await uploadToDrive(R.blob, `Retro ${c.name} · semana ${+R.week.slice(1)}.webm`, (p) => { const u = $("#upP"); if (u) u.textContent = `Subiendo… ${Math.round(p * 100)} %`; });
    R.link = link; if (LASTREC === R) recSave();
    // queda en el borrador aunque hayas salido de la pantalla; el campo se llena solo si sigues en ese cliente
    const key = `ima-fbdraft-${R.cid}-${R.week}`, dr = fbDraftGet(key); if (dr) try { localStorage.setItem(key, JSON.stringify({ ...dr, fbV: link })); } catch {}
    if (CW?.cid === R.cid && FBK === key && $("#fbV")) { $("#fbV").value = link; const u = $("#upP"); if (u) u.textContent = "Subido ✓ · el link quedó puesto abajo"; }
    toast("Video subido ✓ · falta tocar Publicar al cliente", 6000);
  } catch (e) { toast("No se pudo subir: " + e.message); el.disabled = false; }
});
act("vidFile", async (el) => {
  const f = el.files?.[0]; el.value = ""; if (!f) return;
  if (!driveReady()) return toast("Falta conectar Google Drive");
  VIDF = f; const out = $("#upF"); if (out) out.innerHTML = `${esc(f.name)} · ${(f.size / 1048576).toFixed(1)} MB <button class="btn tiny primary" data-a="vidFileGo">Subir a mi Drive</button>`;
});
let VIDF = null;
act("vidFileGo", async () => { // con clic directo, para que Chrome no bloquee la ventana de permiso de Drive
  const f = VIDF; if (!f) return;
  const c = await getClient(CW.cid), out = $("#upF");
  try {
    const link = await uploadToDrive(f, `Retro ${c.name} · ${f.name}`, (p) => { if (out) out.textContent = `Subiendo… ${Math.round(p * 100)} %`; });
    $("#fbV").value = link; if (out) out.textContent = "Subido ✓ · el link quedó puesto abajo"; toast("Video subido ✓ · revisa y publica"); VIDF = null;
  } catch (e) { toast("No se pudo subir: " + e.message); if (out) out.textContent = ""; }
});
act("trPoints", () => {
  const t = ($("#fbTr")?.value || "").trim(); if (!t) return;
  const pts = t.split(/(?<=[.!?])\s+/).map((x) => x.trim().replace(/[.]+$/, "")).filter((x) => x.split(/\s+/).length >= 5);
  const cur = $("#fbP").value.trim(); $("#fbP").value = (cur ? cur + "\n" : "") + pts.join("\n"); toast(`${pts.length} frases agregadas: deja solo las clave`);
});
act("fbSave", async (el) => {
  const L = LASTREC?.cid === CW.cid && LASTREC.week === el.dataset.w ? LASTREC : null;
  const fb = { week: el.dataset.w, videoUrl: $("#fbV").value.trim(), questions: ($("#fbQ")?.value || "").split("\n").map((x) => x.trim()).filter(Boolean), chapters: parseChapters($("#fbCh")?.value || ""), ...(L?.cues?.length && $("#fbV").value.trim() ? { cues: L.cues } : {}), points: $("#fbP").value.split("\n").map((x) => x.trim()).filter(Boolean), text: $("#fbT").value.trim(), at: Date.now() };
  // v1.90.1: publicar sin haber subido el video borraba la única copia (pasó con una retro de la semana 2)
  if (L && !fb.videoUrl && !(await confirmBox("Ojo: grabaste un video pero todavía NO lo subes a Drive, así que tu cliente no lo vería. Toca Cancelar y usa \"Subir a mi Drive\" primero. ¿O publicar igual sin video? (la grabación queda guardada)", "Publicar sin video"))) return;
  await db.set(`clients/${CW.cid}/feedbacks/${fb.week}`, { ...fb, answered: true });
  resetAlerts();
  await db.set("clients/" + CW.cid, { feedback: fb, goalsWeek: fb.week, weeklyGoals: $("#fbG").value.split("\n").map((x) => x.trim()).filter(Boolean) });
  if (L && fb.videoUrl) recPut(null); // ya publicada CON su video: la copia guardada en el navegador ya no hace falta
  try { localStorage.removeItem(FBK); } catch {} GE_KEY = null; // v1.107.0: publicado, el borrador ya no hace falta
  toast("Publicado ✓");
});

// v1.67: PDF del plan e indicaciones viven en Plan alimentación (antes en Datos y objetivos)
// ---------- Plan de suplementos (v1.69, idea de tracked.gg): c.supps = [{ id, name, dose, when }]. El cliente los marca cada día (day.supps = { id: true })
const suppCard = (c) => `<details class="card-d" ${(c.supps || []).length ? "" : ""}><summary class="card-t">💊 Suplementos <small class="muted">${(c.supps || []).map((x) => esc(x.name)).join(" · ") || "ninguno"}</small></summary>
  ${(c.supps || []).map((x, k) => `<div class="row gap wrap suprow"><input class="grow" value="${esc(x.name || "")}" placeholder="Suplemento (ej: Creatina)" data-a-change="supF" data-k="${k}" data-f="name"><input value="${esc(x.dose || "")}" placeholder="Dosis (ej: 5 g)" data-a-change="supF" data-k="${k}" data-f="dose" style="width:120px"><input value="${esc(x.when || "")}" placeholder="Cuándo (ej: con el desayuno)" data-a-change="supF" data-k="${k}" data-f="when"><button class="icon-btn" data-a="supDel" data-k="${k}">✕</button></div>`).join("")}
  <button class="btn tiny" data-a="supAdd">＋ Suplemento</button><p class="muted small">Le aparecen en el inicio para marcarlos cada día. En el Check-in ves cuántos días los tomó.</p></details>`;
async function supSave(fn) { const c = await getClient(CW.cid), L = JSON.parse(JSON.stringify(c.supps || [])); fn(L); await db.set("clients/" + CW.cid, { supps: L }); refresh(); }
act("supAdd", () => supSave((L) => L.push({ id: uid(), name: "", dose: "", when: "" })));
act("supDel", (el) => supSave((L) => L.splice(+el.dataset.k, 1)));
act("supF", (el) => supSave((L) => { if (L[+el.dataset.k]) L[+el.dataset.k][el.dataset.f] = el.value; }));
const planDocCard = (c) => `<div class="card"><div class="card-t">PDF e indicaciones del plan</div><div class="grid2"><label>Link al PDF del plan (Drive) · el cliente lo abre desde “Mi plan”<input value="${esc(c.plan?.pdfUrl || "")}" data-a-change="planDoc" data-k="pdfUrl" placeholder="https://drive.google.com/… o sube el archivo"></label>
  <label>Indicaciones del plan (las ve abajo de su plan; vacío = nada)<textarea rows="2" data-a-change="planDoc" data-k="notes">${esc(c.plan?.notes || "")}</textarea></label></div>
  <label class="btn small upfile">⬆ Subir PDF del plan<input type="file" accept="application/pdf,image/*" hidden data-a-change="planPdfFile"></label> <small class="muted">Se guarda en tu Drive (carpeta “IMA · Documentos”) y el link queda puesto solo</small></div>`;
act("planDoc", async (el) => { const c = await getClient(CW.cid); await db.set("clients/" + CW.cid, { plan: { ...(c.plan || {}), [el.dataset.k]: el.value.trim() } }); resetAlerts(); toast("Guardado"); });

// ---------- Datos y objetivos
async function dataView(c) {
  // v1.66.3: si ya tiene planes por etapa, calorías/macros/pauta viven SOLO en Plan alimentación (antes estaban en los dos lados)
  const byPlan = c.service !== "entrenamiento" && hasPlans(c);
  if (!PAYD) PAYD = (await db.get("library/payment").catch(() => null)) || {};
  const f = (k, l, type = "text", extra = "") => `<label>${l}<input name="${k}" type="${type}" value="${esc(c[k] ?? "")}" ${extra}></label>`;
  const acc = c.email ? await db.get("access/" + emailKey(c.email)).catch(() => null) : null;
  const legacy = !!(await db.get("users/" + c.id).catch(() => null)); // cuenta creada con el sistema antiguo
  const tm = await db.get(`clients/${c.id}/settings/testimonial`).catch(() => null);
  const tmCard = tm?.text ? `<div class="card"><div class="card-t">⭐ Su testimonio <small class="muted">${fmtDate(new Date(tm.at).toISOString().slice(0, 10))} · ${{ nombre: "puedes publicarlo con su nombre", anonimo: "puedes publicarlo sin su nombre", no: "NO quiere que lo publiques" }[tm.publish] || ""}</small></div><p>“${esc(tm.text)}”</p><button class="btn tiny" data-a="tmCopy" data-t="${esc(tm.text)}">Copiar</button></div>` : "";
  const pz = await db.get(`clients/${c.id}/settings/prize90`).catch(() => null);
  const pzCard = (pz?.wins || []).length ? `<div class="card"><div class="card-t">🎁 Premio de la racha <small class="muted">evaluación antropométrica gratis cada 90 días seguidos registrando</small></div>${pz.wins.map((w) => `<div class="row between small"><span>${w.n} días · ${fmtDate(w.date)}</span>${w.done ? `<span class="badge g">Entregada</span>` : `<button class="btn tiny primary" data-a="przDone" data-id="${esc(w.id)}">Marcar entregada</button>`}</div>`).join("")}</div>` : "";
  return `${tmCard}${pzCard}<div class="card acc"><div class="card-t">Acceso a la app</div>
  ${c.example ? `<p class="small muted">Cliente de ejemplo: no tiene cuenta. Míralo con “Ver como cliente”.</p>` : legacy ? `<p class="small"><span class="badge g">Cuenta activa</span> (creada con el sistema anterior).</p>` : !c.email ? `<p class="small"><span class="badge y">Falta su correo</span> Anótalo abajo y guarda.</p>`
    : `<p class="small">${acc?.ok ? '<span class="badge g">Con acceso</span> Puede crear su cuenta y entrar con su correo.' : '<span class="badge">Sin acceso</span> Si crea su cuenta, verá un mensaje de que aún no le das acceso.'}</p>
    <div class="row gap">${acc?.ok ? `<button class="btn" data-a="accSet" data-v="0">Quitar acceso</button><button class="btn primary" data-a="copyInvite">Copiar invitación para WhatsApp</button>` : `<button class="btn primary" data-a="accSet" data-v="1">Dar acceso</button>`}</div>`}</div>
  <form class="card" id="dataF" data-a-change="dataAuto" data-cid="${c.id}"><div class="row between"><div class="card-t">Asesoría</div><span class="muted small">Se guarda solo al cambiar cada campo</span></div><div class="grid3">
  <label>Tipo de asesoría<select name="service"><option value="">— Definir —</option>${Object.entries(SERVICES).map(([k, l]) => `<option value="${k}" ${c.service === k ? "selected" : ""}>${l}</option>`).join("")}</select></label>
  ${f("startDate", "Inicio del servicio (define el inicio de cada semana)", "date")}${f("appFrom", "Empieza a usar la app (si parte después del inicio de la semana 1)", "date")}${f("endDate", "Fin del servicio (si tiene)", "date")}
  <label>Día de check-in<select name="checkinDay"><option value="">—</option>${[1, 2, 3, 4, 5, 6, 0].map((d) => `<option value="${d}" ${c.checkinDay !== "" && c.checkinDay != null && +c.checkinDay === d ? "selected" : ""}>${DAYS[d]}</option>`).join("")}</select></label>
  ${f("city", "Ciudad / país (zona horaria)")}
  ${f("payDate", "Próximo pago", "date")}<label>Se renueva cada<select name="payEvery">${[["", "—"], ["30", "1 mes"], ["90", "3 meses"], ["180", "6 meses"]].map(([v, l]) => `<option value="${v}" ${String(c.payEvery ?? "") === v ? "selected" : ""}>${l}</option>`).join("")}</select></label>
  ${f("fee", "Valor de cada pago ($)", "number")}
  ${c.payDate ? `<label>Pago${(() => { const ps = payState(c); return ps === "vencido" ? ' <span class="badge r">vencido</span>' : ps === "hoy" ? ' <span class="badge y">hoy</span>' : ps === "pospuesto" ? ` <span class="badge">pospuesto al ${fmtDate(c.payGrace)}</span>` : ""; })()}<span class="row gap"><button type="button" class="btn small" data-a="payDone" title="Registra el pago y pasa la fecha al próximo período">✓ Pagó</button><button type="button" class="btn small ghost" data-a="payLater" title="Mueve la fecha del pago (no le aparece el aviso hasta ese día)">Posponer…</button></span></label>` : ""}
  ${c.sheetUrl ? `<label>Planilla anterior<a class="btn small" target="_blank" href="${esc(c.sheetUrl)}">Abrir planilla</a></label>` : ""}</div>
  ${c.payDate ? `<div class="note small"><b>Así le llega el recordatorio de pago</b> (le aparece en el inicio el mismo día; si pasa la fecha, le sale el segundo en rojo). A ti te avisa 3 días antes. Tus datos para transferir se editan en Biblioteca → Datos para transferir:<div class="paycard mt">${payMsg(c, PAYD)}</div><div class="paycard late mt">${payMsg(c, PAYD, true)}</div></div>` : ""}
  <label>Pendientes (uno por línea · empieza con <b>!</b> si es urgente) — aparecen en amarillo o rojo<textarea name="todo" rows="3">${esc((c.todo || []).join("\n"))}</textarea></label>
  <label>Notas internas (solo las ves tú)<textarea name="notes" rows="3">${esc(c.notes || "")}</textarea></label>
  <div class="card-t mt">Información personal</div><div class="grid3">
  ${f("name", "Nombre")}${f("email", "Correo (con el que crea su cuenta)", "email", legacy ? "readonly" : "")}${f("birth", "Fecha de nacimiento", "date")}
  <label>Sexo<select name="sex"><option value="">—</option><option value="M" ${c.sex === "M" ? "selected" : ""}>Masculino</option><option value="F" ${c.sex === "F" ? "selected" : ""}>Femenino</option></select></label>
  ${f("height", "Estatura (cm)", "number")}</div>
  <label>Objetivos (del formulario de ingreso)<textarea name="goal" rows="2">${esc(c.goal || "")}</textarea></label>
  <div class="card-t mt">Objetivos diarios</div>
  ${c.service === "entrenamiento" ? `<p class="small muted">Solo entrenamiento: sus calorías y macros los define él en su calculadora (resumen más abajo). Los de aquí se usan solo mientras no la use.</p>` : ""}${c.service === "entrenamiento" ? "" : (() => { const a = applyStage(c); return a.stage ? `<p class="small">Vigentes hoy por su etapa <b style="color:${phaseColor(a.phase)}">${esc(a.phase)}</b> (semanas ${a.stage.from}–${a.stage.to}): <b>${a.kcal || "—"} kcal</b> · C ${a.cho || "—"} · L ${a.fat || "—"} · P ${a.prot || "—"} · ${(a.steps || 0).toLocaleString("es-CL")} pasos. Se cambian en <a href="#coach/c/${c.id}/etapas">Etapas</a>; los de abajo se usan solo cuando no hay etapa.</p>` : `<p class="muted small">No tiene etapas: se usan estos. Para planificar por semanas usa <a href="#coach/c/${c.id}/etapas">Etapas</a>.</p>`; })()}
  ${byPlan ? `<p class="small muted">Calorías, macros y pauta se definen en <a href="#coach/c/${c.id}/plan"><b>Plan alimentación</b></a> (un plan por etapa) y las etapas en <a href="#coach/c/${c.id}/etapas"><b>Etapas</b></a>. Los pasos van en <b>Etapas</b>. Aquí quedan agua y sueño.</p>` : ""}
  <div class="grid3">${c.service === "entrenamiento" || validSt(c).length ? "" : `<label>Etapa (si no hay etapas definidas)<select name="phase">${Object.keys(PHASES).map((p) => `<option ${c.phase === p ? "selected" : ""}>${p}</option>`).join("")}</select></label>`}
  ${byPlan ? "" : `${f("kcal", "Calorías", "number")}${f("cho", "CHO (g)", "number")}${f("fat", "Lípidos (g)", "number")}${f("prot", "Proteína (g)", "number")}`}
  ${c.service === "entrenamiento" ? f("steps", "Pasos", "number") : ""}${f("water", "Agua (ml)", "number")}${f("sleep", "Sueño (h)", "number", 'step="0.5"')}${f("sleepBed", "Hora ideal para acostarse", "time")}${f("sleepWake", "Hora ideal para despertar", "time")}</div>
  <p class="muted small">Agua: si la dejas en blanco es <b>automática</b> (40 ml por kg del último peso registrado): hoy sería <b id="wSug">—</b>.</p>
  ${c.service === "entrenamiento" ? `<div class="card-t mt">Alimentación</div><label>Indicaciones de alimentación (las ve en su calculadora de macros; vacío = nada)<textarea name="planNotes" rows="2">${esc(c.plan?.notes || "")}</textarea></label>` : ""}
  ${c.service === "entrenamiento" ? `<div class="card-t mt">Calculadora de macros del cliente (solo entrenamiento)</div>
  ${c.selfCalc?.kcal ? `<p class="small">Su cálculo (${fmtDate(ymd(new Date(c.selfCalc.at)))}, ${String(c.selfCalc.kg).replace(".", ",")} kg): <b>${esc(c.selfCalc.goalName || "")}</b> · mantención ${c.selfCalc.maint} kcal → <b>${c.selfCalc.kcal} kcal</b> · P ${c.selfCalc.prot} g (${String(c.selfCalc.protKg).replace(".", ",")} g/kg) · G ${c.selfCalc.fat} g (${String(c.selfCalc.fatKg).replace(".", ",")} g/kg) · C ${c.selfCalc.cho} g. <b>Estas son sus metas</b> (mandan sobre calorías y macros de arriba).</p>` : `<p class="small muted">Aún no usa su calculadora: mientras, su meta es la de arriba o el punto medio de los rangos.</p>`}
  <p class="muted small">Rangos sugeridos que puede mover con las flechas (g por kg de peso). Los carbohidratos son el resto.</p>
  <div class="grid3">${[["prot", "Proteína"], ["fat", "Grasas"]].map(([k, l]) => { const v = c.ranges?.[k] || DEFAULT_RANGES[k]; return `<label>${l} (g/kg)<span class="row gap"><input type="number" step="0.1" data-rng="${k}" data-i="0" value="${v[0]}"><span>a</span><input type="number" step="0.1" data-rng="${k}" data-i="1" value="${v[1]}"></span></label>`; }).join("")}</div>` : ""}
  ${c.service === "entrenamiento" || byPlan ? "" : `<details><summary class="card-t">Pauta por porciones (la ve el cliente en su plan · día normal / día con legumbres)</summary><p class="muted small">Si llenas la del día con legumbres, el cliente la ve en “Mi plan” como “Día con legumbres” (o la usa la opción del plan marcada como día con legumbres).</p>
  <table class="tbl"><tr><th>Grupo</th><th>Día normal</th><th>Día con legumbres</th></tr>${Object.entries(GROUPS).filter(([, g]) => g[4]).map(([g]) => `<tr><td>${g}</td><td><input type="number" step="0.25" data-pauta="${esc(g)}" value="${c.pauta?.[g] ?? ""}" style="width:90px"></td><td><input type="number" step="0.25" data-pauta-leg="${esc(g)}" value="${c.pautaLeg?.[g] ?? ""}" style="width:90px"></td></tr>`).join("")}</table></details>`}
  <div class="card-t mt">Fechas de interés · solo para ti, el cliente no las ve (una por línea: AAAA-MM-DD Texto)</div><textarea name="dates" rows="3">${esc((c.dates || []).map((d) => d.date + " " + d.label).join("\n"))}</textarea>
  <div class="row gap mt"><button type="button" class="btn primary" data-a="dataSave">Guardar</button>${c.archived ? `<button type="button" class="btn" data-a="unarchive">Reactivar cliente</button>` : `<button type="button" class="btn danger ghost" data-a="archive">Archivar cliente</button>`}</div></form>
  <div class="card"><div class="card-t">Empezar de cero</div><p class="small muted">Para que empiece a usar la app desde una fecha con todo limpio: borra sus registros diarios, entrenamientos, check-ins, retroalimentaciones, fotos, medidas y audios, y deja la semana 1 desde la fecha que elijas. Se mantienen su ficha, sus rutinas, sus planes de alimentación y su acceso.</p>
  <button type="button" class="btn danger" data-a="resetOpen">Empezar de cero…</button></div>`;
}
document.addEventListener("rendered", async () => {
  const el = $("#wSug"); if (!el || !CW) return;
  const days = await getDays(addDays(ymd(), -14), ymd(), CW.cid); const w = Object.values(days).map((d) => d.weight).filter(Boolean).pop();
  el.textContent = w ? waterAuto(w) + " ml" : "sin pesajes"; el.dataset.v = w ? waterAuto(w) : "";
});
act("waterSug", () => { const v = $("#wSug").dataset.v; if (v) $('#dataF [name="water"]').value = v; });
act("dataSave", () => saveData(true));
// Se guarda solo al cambiar cualquier campo (antes había que bajar hasta "Guardar" y era fácil olvidarlo)
// v1.116.2 (15-dic, fichas mezcladas): el guardado esperaba 0,3 s y usaba el cliente ABIERTO en ese momento (CW.cid). Si en ese
// instante tocabas otro cliente, el formulario de uno se guardaba en la ficha del otro (nombre, correo, pagos…) y movía el acceso.
// Ahora el formulario lleva su cliente (data-cid), los datos se leen al cambiar el campo y se guardan al tiro si sales de la ficha.
act("dataAuto", (el, e) => { if (e?.target?.closest("[data-a-change]") !== el) return; const snap = dataSnap(); if (!snap) return; clearTimeout(DSV); DSVP = snap; DSV = setTimeout(() => { DSVP = null; saveData(false, snap); }, 300); });
let DSV = null, DSVP = null;
const dsvNow = () => { if (DSVP) { clearTimeout(DSV); const s = DSVP; DSVP = null; saveData(false, s); } };
window.addEventListener("hashchange", dsvNow); window.addEventListener("pagehide", dsvNow);
document.addEventListener("visibilitychange", () => { if (document.hidden) setTimeout(dsvNow, 0); }); // v1.127.0: también si cierras o cambias de pestaña
// v1.118.0: solo se guardan los campos que CAMBIASTE (no todo el formulario). Así un formulario viejo (otro dispositivo, otra
// pestaña abierta desde antes, o uno que quedara mezclado) nunca pisa datos que no tocaste.
const isDirty = (e) => (e.tagName === "SELECT" ? [...e.options].some((o) => o.selected !== o.defaultSelected) : /^(checkbox|radio)$/.test(e.type) ? e.checked !== e.defaultChecked : e.value !== e.defaultValue);
function dataSnap() {
  const F = $("#dataF"); if (!F?.dataset.cid) return null;
  const dirty = [...F.elements].filter((e) => e.name && isDirty(e)).map((e) => e.name), anyDirty = (sel) => $$(sel).some(isDirty);
  return { cid: F.dataset.cid, dirty, pautaDirty: anyDirty("[data-pauta],[data-pauta-leg]"), rngDirty: anyDirty("[data-rng]"), fd: Object.fromEntries(new FormData(F)), pauta: $("[data-pauta]") ? Object.fromEntries($$("[data-pauta]").filter((i) => i.value !== "").map((i) => [i.dataset.pauta, num(i.value)])) : null,
    pautaLeg: $("[data-pauta]") ? Object.fromEntries($$("[data-pauta-leg]").filter((i) => i.value !== "").map((i) => [i.dataset.pautaLeg, num(i.value)])) : null,
    ranges: $("[data-rng]") ? $$("[data-rng]").reduce((o, i) => (((o[i.dataset.rng] ||= [null, null])[+i.dataset.i] = num(i.value)), o), {}) : null };
}
async function saveData(redraw, snap = dataSnap()) {
  if (!snap?.cid) return;
  const cid = snap.cid;
  try {
  const fd0 = snap.fd, c0 = await getClient(cid);
  if (!snap.dirty.length && !snap.pautaDirty && !snap.rngDirty) return; // nada cambió
  const fd = Object.fromEntries(Object.entries(fd0).filter(([k]) => snap.dirty.includes(k)));
  if (fd.startDate && fd.startDate !== c0.startDate && c0.startDate) toast(`Inicio cambiado al ${fmtDate(fd.startDate)}: la semana 1 parte ese día y las semanas y etapas se cuentan desde ahí`, 4000);
  const n = ["height", "kcal", "cho", "fat", "prot", "steps", "water", "sleep", "rest", "checkinDay", "payEvery", "fee"];
  const data = {};
  for (const [k, v] of Object.entries(fd)) if (!["planUrl", "planNotes", "dates", "email", "todo", "checkinForm"].includes(k)) data[k] = n.includes(k) ? num(v) : v;
  if (fd.todo !== undefined) data.todo = fd.todo.split("\n").map((x) => x.trim()).filter(Boolean);
  // Correo: mueve su permiso de acceso al correo nuevo
  const old = c0, ne = emailKey(fd.email), oe = emailKey(old.email);
  if (fd.email !== undefined && ne !== oe) {
    // v1.116.2: si el correo nuevo ya es de OTRO cliente, no se toca nada (antes le quitaba el acceso al otro)
    const taken = ne ? await db.get("access/" + ne).catch(() => null) : null;
    if (taken?.cid && taken.cid !== cid) toast("Ese correo ya es de otro cliente: no se cambió", 4000);
    else {
      const acc = oe ? await db.get("access/" + oe) : null;
      if (oe) await db.del("access/" + oe);
      if (ne) await db.set("access/" + ne, { cid, name: fd.name, ok: !!acc?.ok, at: Date.now() });
      data.email = ne;
    }
  }
  if (fd.planNotes !== undefined) data.plan = { ...(c0.plan || {}), notes: fd.planNotes.trim() };
  if (fd.dates !== undefined) data.dates = fd.dates.split("\n").map((l) => l.trim()).filter(Boolean).map((l) => ({ date: l.slice(0, 10), label: l.slice(11) }));
  if (snap.pauta && snap.pautaDirty) { data.pauta = snap.pauta; data.pautaLeg = snap.pautaLeg; }
  if (snap.ranges && snap.rngDirty) data.ranges = snap.ranges;
  if (!Object.keys(data).length) return;
  await db.set("clients/" + cid, data); resetAlerts();
  // lo recién guardado pasa a ser el "valor original" del campo (así no se vuelve a mandar en el próximo guardado)
  const FF = $("#dataF"); if (FF?.dataset.cid === cid) for (const e of FF.elements) if (e.name && snap.dirty.includes(e.name) && isDirty(e)) { if (e.tagName === "SELECT") [...e.options].forEach((o) => (o.defaultSelected = o.selected)); else if (/^(checkbox|radio)$/.test(e.type)) e.defaultChecked = e.checked; else e.defaultValue = e.value; } if (!(fd.startDate && fd.startDate !== c0.startDate && c0.startDate)) toast("Guardado ✓"); if (redraw) refresh();
  } catch (err) { console.error(err); toast("No se pudo guardar: " + (err.message || err)); }
}
// Empezar de cero (ej. primer día real en la app): borra lo registrado y reinicia semanas y etapas
// Pago: "Pagó" avanza la fecha al próximo período (o la borra si no se renueva); "Posponer" la mueve (el aviso al cliente se va hasta ese día)
act("payDone", async () => {
  const c = await getClient(CW.cid), every = +c.payEvery || 0;
  // La fecha es fija: avanza exactamente un período desde la fecha que tocaba (aunque haya pagado atrasado)
  const next = every ? (every === 30 ? addMonths(c.payDate, 1) : addDays(c.payDate, every)) : null;
  await db.set("clients/" + CW.cid, { payDate: next, payGrace: null, paidAt: Date.now(), lastPaid: c.payDate, payLog: [...(c.payLog || []), { due: c.payDate, at: Date.now(), amount: +c.fee || 0 }] }); resetAlerts();
  toast(next ? `Pago registrado. Próximo pago: ${fmtDate(next)}` : "Pago registrado (sin próxima fecha)", 3500); refresh();
});
act("payLater", async () => {
  const c = await getClient(CW.cid);
  const b = sheet("Posponer pago", `<p class="small">La fecha de pago sigue siendo el <b>${fmtDate(c.payDate)}</b> (la próxima se cuenta desde ahí). Hasta el día que elijas, ${esc((c.name || "").split(" ")[0])} no ve el aviso de pago y a ti no te aparece como vencido.</p><label>Plazo para pagar hasta<input type="date" id="plD" value="${addDays(ymd(), 7)}" min="${addDays(ymd(), 1)}"></label><button class="btn primary big" id="plOk">Posponer</button>`);
  b.querySelector("#plOk").onclick = async () => { const d = b.querySelector("#plD").value; if (!d) return; await db.set("clients/" + CW.cid, { payGrace: d }); closeSheet(); resetAlerts(); toast(`Plazo de pago hasta el ${fmtDate(d)}`); refresh(); };
});
const addMonths = (d, n) => { const x = new Date(d + "T12:00"); const day = x.getDate(); x.setMonth(x.getMonth() + n); if (x.getDate() !== day) x.setDate(0); return ymd(x); };
act("resetOpen", async () => {
  const c = await getClient(CW.cid), tm = addDays(ymd(), 1);
  sheet("Empezar de cero", `<p class="small">Se borra todo lo registrado de <b>${esc(c.name)}</b> (días, entrenamientos, check-ins, retroalimentaciones, fotos, medidas y audios). Se mantienen su ficha, rutinas, planes de alimentación y acceso. <b>No se puede deshacer.</b></p>
  <div class="grid2"><label>Semana 1 desde<input type="date" id="rzD" value="${tm}"><small class="muted">Define el inicio de cada semana (ej. domingo si sus semanas van de domingo a sábado)</small></label>
  <label>Empieza a usar la app el<input type="date" id="rzA" value="${tm}"><small class="muted">Si es después: los días antes no cuentan (ni entrenos atrasados ni registros pendientes)</small></label></div>
  <div class="grid3"><label class="span2">Etapa con la que parte<select id="rzP">${Object.keys(PHASES).map((p) => `<option ${p === "Mantención" ? "selected" : ""}>${esc(p)}</option>`).join("")}</select></label><label>Durante (semanas)<input type="number" id="rzN" value="8" min="1" max="52"></label></div>
  <label>Para confirmar, escribe su nombre<input id="rzC" placeholder="${esc((c.name || "").split(" ")[0])}"></label>
  <button class="btn danger big" data-a="resetDo">Borrar y empezar de cero</button>`);
});
act("resetDo", async () => {
  const c = await getClient(CW.cid), first = (c.name || "").split(" ")[0].toLowerCase();
  if (($("#rzC").value || "").trim().toLowerCase() !== first) return toast(`Escribe "${(c.name || "").split(" ")[0]}" para confirmar`);
  const start = $("#rzD").value, from = $("#rzA").value, phase = $("#rzP").value, n = Math.max(1, +$("#rzN").value || 8); if (!start) return toast("Elige la fecha");
  if (from && (from < start || from > addDays(start, 6))) return toast("El día en que empieza a usar la app tiene que caer dentro de la semana 1");
  closeSheet(); toast("Borrando…");
  let k = 0;
  for (const sub of ["days", "sessions", "checkins", "feedbacks", "fbreplies", "photos", "measures", "audios"]) for (const d of await db.list(`clients/${CW.cid}/${sub}`).catch(() => [])) { await db.del(`clients/${CW.cid}/${sub}/${d.id}`); k++; }
  // Rutinas: sin marcas de cambios ni revisiones de semanas antiguas
  for (const r of await getRoutines(CW.cid)) await db.set(`clients/${CW.cid}/routines/${r.id}`, { changes: null, review: null, exercises: (r.exercises || []).map((e) => ({ ...e, changed: false })) });
  await db.set("clients/" + CW.cid, { startDate: start, appFrom: from && from > start ? from : null, stages: [{ phase, from: 1, to: n }], phase, rutReview: null, feedback: null, weeklyGoals: [], goalsWeek: null, seen: {}, resetAt: Date.now() });
  const c2 = await getClient(CW.cid); await stStore(c2, validSt(c2));
  CW = null; RE = null; resetAlerts(); toast(`Listo: ${k} registros borrados. Semana 1 desde el ${fmtDate(start)}${from > start ? `, usa la app desde el ${fmtDate(from)}` : ""} (${phase}).`, 5000); refresh();
});
act("accSet", async (el) => {
  const c = await getClient(CW.cid), e = emailKey(c.email); if (!e) return toast("Primero anota su correo");
  const ok = el.dataset.v === "1";
  if (ok && !(await confirmBox(`¿Dar acceso a ${c.name}? Podrá crear su cuenta con ${e} y ver su plan.`))) return;
  await db.set("access/" + e, { cid: CW.cid, name: c.name, ok, at: Date.now() });
  resetAlerts(); toast(ok ? "Acceso activado ✓" : "Acceso quitado"); refresh();
  if (ok) sheet("Invitación", `<p>Mándale esto por WhatsApp:</p><div class="pre" id="inv">${esc(inviteTxt(c))}</div><button class="btn primary" data-a="copyInv">Copiar mensaje</button>`);
});
act("copyInvite", async () => { const c = await getClient(CW.cid); sheet("Invitación", `<div class="pre" id="inv">${esc(inviteTxt(c))}</div><button class="btn primary" data-a="copyInv">Copiar mensaje</button>`); });
act("unarchive", async () => {
  const c = await getClient(CW.cid);
  if (!(await confirmBox(`¿Reactivar a ${c.name || "este cliente"}? Vuelve a tu lista${c.email ? " y recupera el acceso a la app con su correo" : ""}.`, "Reactivar"))) return;
  if (c.email) await db.set("access/" + emailKey(c.email), { ok: true, cid: CW.cid, name: c.name || "" });
  await db.set("clients/" + CW.cid, { archived: false }); resetAlerts(); toast("Cliente reactivado ✓"); refresh();
});
act("archive", async () => {
  if (!(await confirmBox("¿Archivar este cliente? Dejará de aparecer en tu lista y pierde el acceso a la app (sus datos se mantienen)."))) return;
  const c = await getClient(CW.cid); if (c.email) await db.set("access/" + emailKey(c.email), { ok: false });
  await db.set("clients/" + CW.cid, { archived: true }); resetAlerts(); go("coach");
});

// ================================================================ IMPORTAR CLIENTES (archivo .json que se prepara aparte; no queda en el código público)
act("importOpen", () => sheet("Importar clientes", `<p class="muted small">Sube el archivo <b>ima-clientes.json</b>. Si un cliente ya existe (mismo correo o mismo nombre) se actualiza su ficha; si no, se crea. A nadie se le da acceso: eso lo haces tú después, cliente por cliente.</p>
  <label class="btn primary big">Elegir archivo<input type="file" accept=".json,application/json" hidden data-a-change="importFile"></label><div id="impOut"></div>`));
act("importFile", async (el) => {
  let data; try { data = JSON.parse(await el.files[0].text()); } catch { return toast("El archivo no es válido"); }
  if (data.type !== "ima-import" || !Array.isArray(data.clients)) return toast("Este archivo no es una importación de IMA");
  const existing = await db.list("clients"), lib = (await db.get("library/exercises"))?.items || [], libNames = new Set(lib.map((e) => e.name.toLowerCase()));
  const log = [];
  for (const it of data.clients) {
    const d = it.doc, em = emailKey(d.email);
    const found = existing.find((c) => !c.archived && ((em && emailKey(c.email) === em) || (c.name || "").trim().toLowerCase() === d.name.trim().toLowerCase()));
    const id = found?.id || uid();
    await db.set("clients/" + id, { ...d, email: em, todo: [...new Set([...(found?.todo || []), ...(it.todo || [])])], importedAt: Date.now() });
    if (em && !(await db.get("access/" + em).catch(() => null))) await db.set("access/" + em, { cid: id, name: d.name, ok: false, at: Date.now() });
    for (const r of it.routines || []) { const { id: rid, ...rest } = r; await db.set(`clients/${id}/routines/${rid}`, rest, false); for (const e of r.exercises) { const l = lib.find((x) => x.name.toLowerCase() === e.name.toLowerCase()); if (!l) { libNames.add(e.name.toLowerCase()); lib.push({ id: uid(), name: e.name, group: "", video: "", alts: [], tips: e.notes || "" }); } else if (!l.tips && e.notes) l.tips = e.notes; } }
    for (const x of it.sessions || []) { const { id: sid, ...rest } = x; await db.set(`clients/${id}/sessions/${sid}`, rest, false); }
    for (const [exId, text] of Object.entries(it.exnotes || {})) await db.set(`clients/${id}/exnotes/${exId}`, { text });
    log.push(`${found ? "Actualizado" : "Creado"}: <b>${esc(d.name)}</b> · ${(it.routines || []).length} rutinas · ${(it.sessions || []).length} entrenamientos anteriores`);
  }
  await db.set("library/exercises", { items: lib }, false);
  resetAlerts(); $("#impOut").innerHTML = `<div class="pendlist">${log.map((l) => `<div class="li small">${l}</div>`).join("")}</div><button class="btn primary" data-a="closeSheet">Listo</button>`; refresh();
});

// ================================================================ CLIENTE DE EJEMPLO (para ver cómo se ve la app con semanas llenas)
act("exampleClient", () => sheet("Clientes de ejemplo", `<p class="muted small">Crea un cliente ficticio con 4 semanas de registros, entrenamientos, check-in y retroalimentación, para ver cómo se ve la app. Después toca “Ver como cliente”.</p>
  ${Object.entries(SERVICES).map(([k, l]) => `<button class="btn big" data-a="exampleMake" data-s="${k}">${l}</button>`).join("")}`));
act("exampleMake", async (el) => {
  const sv = el.dataset.s, label = { completa: "Ejemplo · Coaching 1-1", entrenamiento: "Ejemplo · Entrenamiento", nutricion: "Ejemplo · Nutrición" }[sv];
  const old = (await db.list("clients")).filter((c) => c.example && c.service === sv && !c.archived);
  for (const o of old) await db.set("clients/" + o.id, { archived: true });
  closeSheet(); toast("Creando cliente de ejemplo…");
  const { seedClient } = await import("./demo.js"), id = "ejemplo-" + sv + "-" + uid();
  await seedClient((p, d) => db.set(p, d, false), id, { name: label, email: "", example: true, service: sv });
  resetAlerts(); go(`coach/c/${id}/resumen`);
});

// ================================================================ BIBLIOTECA
// v1.111.2 (Joaquín: "¿los videos que les asignamos nombre no los subiste a la biblioteca?"): cada video de la app (EX_VIDEOS)
// entra solo a la biblioteca con su nombre exacto (y grupo muscular adivinado) si no hay un ejercicio que ya calce con él.
async function libAddVideos() {
  const doc = await db.get("library/exercises"); if (!doc) return 0; // si no se pudo leer, no se toca nada
  const items = doc.items || [], miss = EX_VIDEOS.filter((v) => !items.some((e) => ownVideo(e.name) === v));
  if (!miss.length) return 0;
  for (const v of miss) items.push({ id: uid(), name: v.name, group: guessMuscle(v.name) || "", video: "", alts: [] });
  await libSave("exercises", items); return miss.length;
}
async function library() {
  const nv = await libAddVideos().catch(() => 0); if (nv) setTimeout(() => toast(`${nv} ejercicio${nv > 1 ? "s" : ""} con video agregado${nv > 1 ? "s" : ""} a la biblioteca`, 4000), 300);
  const ex = (await db.get("library/exercises"))?.items || [], gd = (await db.get("library/guides"))?.items || [], fd = await db.get("library/foods");
  CLS = (await db.list("clients")).filter((c) => !c.archived && !c.example).sort((a, b) => (a.name || "").localeCompare(b.name || "", "es"));
  const MXc = await loadMatrix(true);
  const U = await libUsage(ex); LUSE = U.use; LMISS = U.missing; LIBX = ex; DUPS = dupGroups(ex);
  const LF = LIBF, shown = (e) => LF !== "uso" || U.use.has(e.id), used = ex.filter((e) => U.use.has(e.id));
  const val = (k, sv) => MXc[k]?.[sv] ?? defaultOf(k, sv);
  let grp = "";
  const svcTable = `<div class="card"><div class="card-t">Servicios: qué incluye cada asesoría</div><p class="muted small">Marca qué ve el cliente según su tipo de asesoría. Los cambios se aplican de inmediato a todos los clientes de ese servicio. Para ver el resultado usa “Ver como cliente” o crea un cliente de ejemplo de cada tipo.</p>
  <table class="tbl svct"><tr><th>Función</th>${SVC_COLS.map(([, l]) => `<th class="center">${l}</th>`).join("")}</tr>
  ${FEATURES.map(([g, k, l, d]) => { const h = g !== grp ? `<tr class="svg"><td colspan="4">${esc(g)}</td></tr>` : ""; grp = g; const diff = new Set(SVC_COLS.map(([sv]) => val(k, sv))).size > 1;
    return `${h}<tr class="${diff ? "diff" : ""}"><td><b>${esc(l)}</b><br><small class="muted">${esc(d)}</small></td>${SVC_COLS.map(([sv]) => `<td class="center"><input type="checkbox" class="svck" ${val(k, sv) ? "checked" : ""} data-a-change="svcSet" data-k="${k}" data-s="${sv}"></td>`).join("")}</tr>`; }).join("")}</table>
  <p class="muted small">Las filas marcadas en color son las que cambian entre servicios. <button class="btn tiny ghost" data-a="svcReset">Volver a los valores de fábrica</button></p></div>`;
  const ob = (await db.get("library/onboarding")) || {};
  const pd = (await db.get("library/payment")) || {};
  const payCard = `<div class="card"><div class="card-t">Datos para transferir</div><p class="muted small">Le aparecen al cliente en el recordatorio de pago (el día que le toca y, si pasa la fecha, en "Pago pendiente"). Se guardan en tu base de datos, no en el código.</p>
  <div class="grid3">${PAY_FIELDS.map(([k, l]) => `<label>${l}<input data-a-change="paySet" data-k="${k}" value="${esc(pd[k] || "")}"></label>`).join("")}</div></div>`;
  const obCard = `<div class="card"><div class="card-t">Bienvenida (onboarding de clientes nuevos)</div><p class="muted small">Se abre sola la primera vez que el cliente entra: tu video, tu mensaje y 5–6 pantallas cortas que explican la app según su tipo de asesoría (su servicio, instalar y activar avisos, registrar, entrenar, check-in). Queda en Más → “Bienvenida a IMA” para volver a verla.</p>
  <label>Video de bienvenida (YouTube no listado)<input id="obV" value="${esc(ob.videoUrl || "")}" placeholder="https://youtu.be/…"></label>
  <label>Mensaje de bienvenida<textarea id="obT" rows="3" placeholder="Esta es tu app de asesoría…">${esc(ob.text || "")}</textarea></label>
  <label>Link al manual de uso (opcional)<input id="obM" value="${esc(ob.manualUrl || "")}"></label>
  <div class="row gap"><button class="btn primary" data-a="obSave">Guardar</button><button class="btn" data-a="obOpen">Ver cómo se ve</button></div></div>`;
  return `<h1>Biblioteca</h1>${obCard}${payCard}${svcTable}
  <div class="card"><div class="row between"><div class="card-t">Base de ejercicios (${ex.length}) · ${ex.filter((e) => e.video || ownVideo(e.name)).length} con video · ${ex.filter((e) => e.tips).length} con tips</div><button class="btn tiny" data-a="renRev" title="Compara el nombre de cada ejercicio en las rutinas con el que tenía la última vez que el cliente lo entrenó">🔍 Revisar cambios de nombre en rutinas</button> <button class="btn tiny" data-a="libGuess">Asignar grupo muscular automáticamente</button></div>
  <p class="muted small">Al escribir un ejercicio en una rutina se completan solos su video, sus tips y sus reemplazos. Los ejercicios y reemplazos nuevos que escribas en una rutina entran solos a la biblioteca al guardarla.</p>
  <div class="row gap wrap libf"><button class="btn tiny ${LF === "uso" ? "ghost" : "primary"}" data-a="libFilt" data-f="all">Todos (${ex.length})</button><button class="btn tiny ${LF === "uso" ? "primary" : "ghost"}" data-a="libFilt" data-f="uso" title="En la rutina de algún cliente o en sus reemplazos">En uso por clientes (${used.length})</button><button class="btn tiny ${DUPS.length ? "warnb" : "ghost"}" data-a="libDups">🔁 Posibles repetidos (${DUPS.length})</button>${U.missing.length ? `<button class="btn tiny warnb" data-a="libMiss">＋ ${U.missing.length} de las rutinas sin agregar</button>` : ""}</div>
  ${LF === "uso" ? `<p class="small mt">En uso: <b>${used.length}</b> ejercicios · sin video <b>${used.filter((e) => !e.video && !ownVideo(e.name)).length}</b> · sin tips <b>${used.filter((e) => !e.tips).length}</b>. Son los que te conviene grabar y completar primero.</p>` : ""}
  <div class="scroll-x"><table class="tbl libt"><tr><th>Ejercicio</th><th>Uso</th><th>Reemplazos</th><th>Video</th><th>Tips</th><th>Tips de ejecución (uno por línea)</th><th></th></tr>
  ${[...MUSCLES, ""].map((g) => { const items = ex.map((e, k) => ({ e, k })).filter(({ e }) => (e.group || "") === g && shown(e)); return items.length || (g && LF !== "uso") ? `<tr class="svg mgh" style="--mc:${MUSCLE_COLORS[g] || "#6b7280"}"><td colspan="7"><span class="row between"><span><span class="mdot"></span>${g || "Sin grupo"} (${items.length})</span>${g ? `<button class="btn tiny mgadd" data-a="libExAdd" data-g="${esc(g)}" title="Agregar un ejercicio a ${esc(g)}">＋ Agregar</button>` : ""}</span></td></tr>` + items.sort((a, b) => a.e.name.localeCompare(b.e.name, "es")).map(({ e, k }) => `<tr class="libmr" style="--mc:${MUSCLE_COLORS[g] || "#6b7280"}"><td><input value="${esc(e.name)}" data-a-change="libEx" data-k="${k}" data-f="name">${g ? "" : `<select data-a-change="libEx" data-k="${k}" data-f="group" title="Asignar grupo muscular"><option value="">Asignar grupo…</option>${MUSCLES.map((m) => `<option>${m}</option>`).join("")}</select>`}</td>
    <td>${usoCell(e.id)}</td>
    <td>${(() => { const n = (e.subs || []).filter((id) => ex.some((x) => x.id === id)).length; return `<button class="btn tiny ${n ? "" : "ghost"}" data-a="libSubs" data-id="${e.id}">${n ? `${n} reemplazo${n > 1 ? "s" : ""}` : "Elegir"}</button>`; })()}</td>
    <td class="center">${ownVideo(e.name) ? '<span class="g" title="Video en la app">✓ 🎥</span>' : e.video ? '<span class="g">✓</span>' : '<span class="muted">—</span>'}</td><td class="center">${e.tips ? '<span class="g">✓</span>' : '<span class="muted">—</span>'}</td>
    <td><textarea rows="1" data-a-change="libEx" data-k="${k}" data-f="tips">${esc(e.tips || "")}</textarea></td><td><button class="icon-btn" data-a="libExDel" data-k="${k}">✕</button></td></tr>`).join("") : ""; }).join("")}</table></div>
  <p class="muted small">Para agregar un ejercicio usa <b>＋ Agregar</b> en el encabezado de su grupo.</p></div>
  <div class="card"><div class="card-t">Guías para clientes</div><p class="muted small">Guías generales (porciones de intercambio, no pasar hambre…). Elige quién la ve: al subirla le aparece un aviso en su inicio. El plan de cada cliente va en su pestaña "Plan alimentación".</p>${gd.map((g, k) => `<div class="guiderow"><div class="row gap"><input value="${esc(g.title)}" data-a-change="libG" data-k="${k}" data-f="title" placeholder="Título"><input class="grow" value="${esc(g.url)}" data-a-change="libG" data-k="${k}" data-f="url" placeholder="Link (PDF en Drive) o sube el archivo →"><label class="btn tiny upfile" title="Sube el PDF a tu Google Drive y pone el link solo">⬆ Subir PDF<input type="file" accept="application/pdf,image/*" hidden data-a-change="libGFile" data-k="${k}"></label><input class="grow" value="${esc(g.desc || "")}" data-a-change="libG" data-k="${k}" data-f="desc" placeholder="Descripción"><button class="icon-btn" data-a="libGDel" data-k="${k}">✕</button></div>
    <div class="row gap wrap small"><span class="muted">La ven:</span><select data-a-change="libG" data-k="${k}" data-f="who"><option value="">Todos los clientes</option>${Object.entries(SERVICES).map(([v, t]) => `<option value="${v}" ${g.who === v ? "selected" : ""}>Solo ${t}</option>`).join("")}<option value="clientes" ${g.who === "clientes" ? "selected" : ""}>Clientes específicos</option></select>
    ${g.who === "clientes" ? `<span class="row gap wrap">${CLS.map((c) => `<label class="chk"><input type="checkbox" ${(g.ids || []).includes(c.id) ? "checked" : ""} data-a-change="libGId" data-k="${k}" data-id="${c.id}"> ${esc(c.name || "")}</label>`).join("")}</span>` : ""}</div></div>`).join("")}<button class="btn" data-a="libGAdd">＋ Guía</button></div>
  <div class="card"><div class="card-t">Base de alimentos para el registro</div><p class="muted small">El registro usa el <b>aporte real por 100 g</b>: 600 alimentos de la <b>Tabla de Composición de Alimentos INTA 2018</b> (lo que no trae, del USDA), más 5.076 productos envasados chilenos verificados de Open Food Facts y los que escaneen o creen tus clientes. Cada alimento tiene su grupo de intercambio, así igual se descuentan porciones de la pauta.${fd?.items?.length ? ` Además tienes ${fd.items.length} alimentos propios agregados.` : ""}</p>
  <p class="muted small">Para agregar alimentos propios o <b>corregir uno de la base</b> (si usas exactamente el mismo nombre, tu versión reemplaza a la de la base), sube un CSV con columnas: <b>Alimento, Grupo, Kcal, CHO, Lipidos, Proteina</b> (por 100 g) y opcionalmente <b>Medida</b> y <b>Gramos</b> de la medida casera.</p>
  <label class="btn">Importar CSV<input type="file" accept=".csv,text/csv" hidden data-a-change="foodCsv"></label></div>`;
}
act("svcSet", async (el) => { const m = await loadMatrix(true); m[el.dataset.k] = { ...(m[el.dataset.k] || {}), [el.dataset.s]: el.checked }; await db.set("library/services", { matrix: m, at: Date.now() }, false); await loadMatrix(true); toast("Guardado"); refresh(); });
act("svcReset", async () => { if (!(await confirmBox("¿Volver a los valores de fábrica en todos los servicios?"))) return; await db.set("library/services", { matrix: {}, at: Date.now() }, false); await loadMatrix(true); refresh(); });
act("paySet", async (el) => { await db.set("library/payment", { [el.dataset.k]: el.value.trim(), at: Date.now() }); PAYD = null; toast("Guardado"); });
act("obSave", async () => { await db.set("library/onboarding", { videoUrl: $("#obV").value.trim(), text: $("#obT").value.trim(), manualUrl: $("#obM").value.trim(), at: Date.now() }, false); toast("Bienvenida guardada ✓"); });
const libSave = async (doc, items) => { await db.set("library/" + doc, { items }, false); };
// ---------- v1.94.0 (Joaquín): la biblioteca se arma desde las rutinas de los clientes, filtro "En uso" y posibles repetidos
let LIBF = "all", LUSE = new Map(), LMISS = [], LIBX = [], DUPS = [];
act("libFilt", (el) => { LIBF = el.dataset.f; refresh(); });
// Dónde se usa cada ejercicio de la biblioteca: rutinas de clientes activos (no las propias de solo nutrición), sus reemplazos,
// y los reemplazos SOS de la biblioteca (subs) de esos ejercicios, que el cliente también puede elegir.
async function libUsage(lib) {
  const byId = new Map(lib.map((l) => [l.id, l])), byN = new Map(lib.map((l) => [nkEx(l.name), l]));
  const find = (e) => byN.get(nkEx(e.name)) || (e.libId && byId.get(e.libId)) || null;
  const use = new Map(), miss = new Map();
  const add = (l, x) => { if (!use.has(l.id)) use.set(l.id, []); use.get(l.id).push(x); };
  const lack = (name, group, tips, w) => { const k = nkEx(name); if (!miss.has(k)) miss.set(k, { name: name.trim(), group, tips: tips || "", where: [] }); miss.get(k).where.push(w); };
  const rr = await Promise.all(CLS.filter((c) => c.service !== "nutricion").map(async (c) => [c, await db.list(`clients/${c.id}/routines`).catch(() => [])]));
  for (const [c, rs] of rr) for (const r of rs) {
    if (r.own) continue;
    for (const e of r.exercises || []) {
      const nm = (e.name || "").trim(); if (!nm) continue; const l = find(e), w = { c: c.name || "", r: r.name || "" };
      if (l) add(l, { ...w, how: "rutina" }); else lack(nm, guessMuscle(nm), e.notes, w);
      for (const a of e.alts || []) { const an = (a.name || "").trim(); if (!an) continue; const la = byN.get(nkEx(an)); if (la) add(la, { ...w, how: "reemplazo", of: nm }); else lack(an, l?.group || guessMuscle(an), a.tips, { ...w, of: nm }); }
    }
  }
  for (const id of [...use.keys()]) { if (!use.get(id).some((x) => x.how === "rutina")) continue; const l = byId.get(id); for (const s of l?.subs || []) if (byId.has(s)) add(byId.get(s), { how: "sub", of: l.name }); }
  return { use, missing: [...miss.values()] };
}
const usoList = (id) => { const L = LUSE.get(id) || [], seen = new Set(); return L.map((x) => x.how === "sub" ? `Reemplazo SOS de ${x.of}` : `${x.c} · ${x.r}${x.how === "reemplazo" ? ` (reemplazo de ${x.of})` : ""}`).filter((t) => !seen.has(t) && seen.add(t)); };
function usoCell(id) {
  const L = LUSE.get(id); if (!L?.length) return '<span class="muted small">—</span>';
  const cs = [...new Set(L.filter((x) => x.c).map((x) => x.c))];
  return `<button class="lnk small" data-a="libUse" data-id="${id}">${cs.length ? `<b>${cs.length}</b> cliente${cs.length > 1 ? "s" : ""}<br><span class="muted">${esc(cs.map((n) => n.split(" ")[0]).join(", "))}</span>` : "Reemplazo SOS"}</button>`;
}
act("libUse", (el) => { const e = LIBX.find((x) => x.id === el.dataset.id); sheet(`Dónde se usa ${e?.name || ""}`, `<ul class="small">${usoList(el.dataset.id).map((t) => `<li>${esc(t)}</li>`).join("")}</ul><button class="btn block mt" data-a="closeSheet">Listo</button>`); });
// Al guardar una rutina: cada ejercicio y cada reemplazo que no esté en la biblioteca (mismo nombre sin tildes ni mayúsculas) se agrega,
// con su grupo muscular (los reemplazos, el del ejercicio principal). El ejercicio queda enlazado (libId) al de la biblioteca con su nombre.
export async function libSyncRoutine(list) {
  const items = (await db.get("library/exercises"))?.items || []; if (!items.length) return 0; // sin biblioteca leída no se escribe (no pisarla)
  const byN = new Map(items.map((l) => [nkEx(l.name), l])); let n = 0;
  const get = (name, group, tips, video) => { const k = nkEx(name); let l = byN.get(k); if (!l) { l = { id: uid(), name: name.trim(), group: group || guessMuscle(name), video: video || "", alts: [], tips: tips || "" }; items.push(l); byN.set(k, l); n++; } return l; };
  for (const e of list || []) {
    const nm = (e.name || "").trim(); if (!nm) continue; const l = get(nm, "", e.notes, e.video); if (e.libId !== l.id) e.libId = l.id;
    for (const a of e.alts || []) if ((a.name || "").trim()) get(a.name, l.group, a.tips, a.video);
  }
  if (n) await libSave("exercises", items); return n;
}
// Cambia en las rutinas de TODOS los clientes los ejercicios (por nombre o libId) y reemplazos (por nombre) al ejercicio K.
// También en la versión anterior guardada (changes.base) y en la rutina abierta, así no le aparece al cliente como modificación.
async function routinesUse(K, names, oids = new Set()) {
  const fixL = (L) => { let ch = 0; for (const x of L || []) { if (oids.has(x.libId) || names.has(nkEx(x.name))) { if (x.name !== K.name || x.libId !== K.id) ch++; if (nkEx(x.name) !== nkEx(K.name)) addAka(x, x.name); x.name = K.name; x.libId = K.id; } for (const a of x.alts || []) if (names.has(nkEx(a.name)) && a.name !== K.name) { a.name = K.name; ch++; } } return ch; };
  let n = 0;
  for (const c of await db.list("clients")) for (const r of await db.list(`clients/${c.id}/routines`).catch(() => [])) {
    if (r.own) continue; const k = fixL(r.exercises); if (!k) continue; n += k;
    const up = { exercises: r.exercises };
    if (r.changes?.base) { try { const b = JSON.parse(r.changes.base); if (fixL(b)) up.changes = { ...r.changes, base: JSON.stringify(b) }; } catch {} }
    await db.set(`clients/${c.id}/routines/${r.id}`, up);
    if (RE?.cid === c.id && RE.r?.id === r.id) { fixL(RE.r.exercises); try { const o = JSON.parse(RE.orig || "[]"); fixL(o); RE.orig = JSON.stringify(o); } catch {} }
  }
  return n;
}
const dupScore = (x) => (LUSE.get(x.id)?.length || 0) * 10 + (x.video ? 5 : 0) + (x.tips ? 3 : 0) + (x.subs?.length ? 1 : 0);
function dupSheet() {
  sheet("Posibles repetidos", DUPS.length ? `<p class="small muted">Nombres casi iguales en la biblioteca (palabras de más o de menos como “en” o “con”, tildes, orden, plurales o una letra distinta). Marca el nombre que quieres dejar y toca <b>Juntar</b>: los otros se borran de la biblioteca, su video, tips y reemplazos pasan al que queda, y en las rutinas de tus clientes se cambia el nombre (no les aparece como modificación).</p>
  ${DUPS.map((g, gi) => { const best = g.reduce((b, x) => (dupScore(x) > dupScore(b) ? x : b), g[0]);
    return `<div class="card mt">${g.map((x) => { const u = usoList(x.id); return `<label class="chk dupi"><input type="radio" name="dup${gi}" value="${x.id}" ${x === best ? "checked" : ""}> <span><b>${esc(x.name)}</b> <small class="muted">· ${esc([x.group || "Sin grupo", x.video ? "video ✓" : "", x.tips ? "tips ✓" : ""].filter(Boolean).join(" · "))}</small><br><small class="${u.length ? "" : "muted"}">${u.length ? `En uso: ${esc(u.join("; "))}` : "Sin uso en rutinas"}</small></span></label>`; }).join("")}
    <div class="row gap mt"><button class="btn primary tiny" data-a="libMerge" data-g="${gi}">Juntar en el marcado</button><button class="btn tiny ghost" data-a="libNotDup" data-g="${gi}">No son el mismo</button></div></div>`; }).join("")}` : "<p>✓ No hay nombres repetidos en la biblioteca.</p>", { wide: true, onClose: () => { if (LIBR) { LIBR = false; refresh(); } } });
}
act("libDups", () => dupSheet());
act("libMerge", async (el) => {
  const gi = el.dataset.g, g = DUPS[+gi]; if (!g) return;
  const keep = document.querySelector(`input[name="dup${gi}"]:checked`)?.value, K0 = g.find((x) => x.id === keep); if (!K0) return;
  const others = g.filter((x) => x.id !== keep);
  if (!(await confirmBox(`¿Juntar ${others.map((x) => `“${x.name}”`).join(", ")} en “${K0.name}”? En las rutinas de tus clientes queda “${K0.name}”.`, "Juntar"))) return;
  const items = (await db.get("library/exercises"))?.items || [], K = items.find((x) => x.id === keep); if (!K) return;
  const oids = new Set(others.map((x) => x.id)), O = items.filter((x) => oids.has(x.id));
  for (const o of O) {
    for (const [k, v] of Object.entries(o)) { if (["id", "name", "subs", "notDup"].includes(k)) continue; const cur = K[k]; if (cur == null || cur === "" || (Array.isArray(cur) && !cur.length)) K[k] = v; }
    K.subs = [...new Set([...(K.subs || []), ...(o.subs || [])])]; K.notDup = [...new Set([...(K.notDup || []), ...(o.notDup || [])])];
  }
  K.subs = (K.subs || []).filter((id) => id !== K.id && !oids.has(id)); K.notDup = (K.notDup || []).filter((id) => id !== K.id && !oids.has(id));
  const rest = items.filter((x) => !oids.has(x.id));
  rest.forEach((x) => { if (x === K) return; if (x.subs?.some((id) => oids.has(id))) x.subs = [...new Set(x.subs.map((id) => (oids.has(id) ? K.id : id)))].filter((id) => id !== x.id); if (x.notDup?.some((id) => oids.has(id))) x.notDup = x.notDup.filter((id) => !oids.has(id)); });
  await libSave("exercises", rest);
  const n = await routinesUse(K, new Set(O.map((x) => nkEx(x.name))), oids);
  toast(`Juntado en “${K.name}”${n ? ` · corregido en ${n} ejercicio(s) de las rutinas` : ""} ✓`);
  LIBX = rest; DUPS = dupGroups(rest); LUSE = (await libUsage(rest)).use; LIBR = true; dupSheet();
});
act("libNotDup", async (el) => {
  const g = DUPS[+el.dataset.g]; if (!g) return; const ids = g.map((x) => x.id), items = (await db.get("library/exercises"))?.items || [];
  items.forEach((x) => { if (ids.includes(x.id)) x.notDup = [...new Set([...(x.notDup || []), ...ids.filter((i) => i !== x.id)])]; });
  await libSave("exercises", items); toast("Listo: no se volverán a mostrar como repetidos"); LIBX = items; DUPS = dupGroups(items); LIBR = true; dupSheet();
});
// Ejercicios escritos en rutinas (o reemplazos) que no están en la biblioteca: agregarlos, o usar uno parecido que ya existe
function missSheet() {
  sheet("De las rutinas, sin agregar a la biblioteca", LMISS.length ? `<p class="small muted">Están en rutinas o reemplazos de tus clientes, pero no en la biblioteca. Desde ahora entran solos al guardar la rutina. Si alguno es el mismo que uno que ya tienes, toca <b>Usar</b> y se corrige el nombre en las rutinas.</p>
  <div class="scroll-x"><table class="tbl small"><tr><th>Ejercicio</th><th>Grupo</th><th>Dónde</th><th></th></tr>${LMISS.map((m, i) => { const sim = LIBX.find((l) => sameEx(l.name, m.name)), wh = [...new Set(m.where.map((w) => `${(w.c || "").split(" ")[0]} · ${w.r}${w.of ? " (reemplazo)" : ""}`))];
    return `<tr><td><b>${esc(m.name)}</b>${sim ? `<br><small>¿Es el mismo que “${esc(sim.name)}”?</small>` : ""}</td><td>${esc(m.group || "Sin grupo")}</td><td>${esc(wh.join(", "))}</td><td>${sim ? `<button class="btn tiny" data-a="libMissUse" data-i="${i}" data-id="${sim.id}">Usar “${esc(sim.name)}”</button>` : ""}</td></tr>`; }).join("")}</table></div>
  <button class="btn primary block mt" data-a="libMissAdd">Agregar ${LMISS.length === 1 ? "este ejercicio" : `los ${LMISS.length}`} a la biblioteca</button>` : "<p>✓ Todos los ejercicios de las rutinas están en la biblioteca.</p>", { wide: true, onClose: () => { if (LIBR) { LIBR = false; refresh(); } } });
}
act("libMiss", () => missSheet());
act("libMissUse", async (el) => {
  const m = LMISS[+el.dataset.i], K = LIBX.find((x) => x.id === el.dataset.id); if (!m || !K) return;
  const n = await routinesUse(K, new Set([nkEx(m.name)])); LMISS.splice(+el.dataset.i, 1); LIBR = true;
  toast(`Ahora dice “${K.name}”${n ? ` en ${n} ejercicio(s) de las rutinas` : ""} ✓`); missSheet();
});
act("libMissAdd", async () => {
  const items = (await db.get("library/exercises"))?.items || [], have = new Set(items.map((l) => nkEx(l.name))); let n = 0;
  for (const m of LMISS) if (!have.has(nkEx(m.name))) { items.push({ id: uid(), name: m.name, group: m.group || "", video: "", alts: [], tips: m.tips || "" }); have.add(nkEx(m.name)); n++; }
  await libSave("exercises", items); LMISS = []; closeSheet(); toast(`${n} ejercicio(s) agregados a la biblioteca ✓`); refresh();
});
// v1.88.0 (Joaquín): reemplazos por ejercicio. Al tocar "Elegir" salen todos los ejercicios del mismo grupo muscular y él marca cuáles sirven
// de reemplazo (lib item `subs` = [ids]). Es lo único que el cliente puede elegir en "Reemplazo SOS" (ya no escribe nombres).
let LIBR = false;
act("libSubs", async (el) => {
  const items = (await db.get("library/exercises"))?.items || [], e = items.find((x) => x.id === el.dataset.id); if (!e) return;
  const same = items.filter((x) => x.id !== e.id && (x.group || "") === (e.group || "")).sort((a, b) => a.name.localeCompare(b.name, "es")), on = subGroup(items, e.id);
  sheet(`Reemplazos de ${e.name}`, `<p class="muted small">${e.group ? `Ejercicios de <b>${esc(e.group)}</b>.` : "Este ejercicio no tiene grupo muscular: asígnale uno para ver sus posibles reemplazos."} Marca los que tus clientes pueden usar si <b>${esc(e.name)}</b> está ocupado o no está disponible.</p>
    <p class="muted small">Funcionan como grupo: todos los marcados quedan como reemplazos entre sí. Si desmarcas uno, sale del grupo.</p>
    <div class="subsl mt">${same.map((x) => `<label class="chk subi"><input type="checkbox" ${on.has(x.id) ? "checked" : ""} data-a-change="libSubT" data-id="${e.id}" data-s="${x.id}"> ${esc(x.name || "(sin nombre)")}</label>`).join("") || '<p class="muted small">No hay otros ejercicios en este grupo.</p>'}</div>
    <button class="btn primary block mt" data-a="closeSheet">Listo</button>`, { onClose: () => { if (LIBR) { LIBR = false; refresh(); } } });
});
// v1.132.0 (Joaquín): los reemplazos son grupos de equivalentes: cada ejercicio del grupo tiene a todos los demás.
function subGroup(items, id) {
  const G = new Set([id]);
  for (let more = true; more; ) { more = false; for (const x of items) for (const s of x.subs || []) if (G.has(x.id) !== G.has(s) && items.some((y) => y.id === (G.has(s) ? x.id : s))) { G.add(x.id); G.add(s); more = true; } }
  return G;
}
act("libSubT", async (el) => {
  const items = (await db.get("library/exercises"))?.items || [], a = items.find((x) => x.id === el.dataset.id), b = items.find((x) => x.id === el.dataset.s); if (!a || !b) return;
  const G = subGroup(items, a.id);
  if (el.checked) for (const id of subGroup(items, b.id)) G.add(id); // si el otro ya tenía grupo, se juntan
  else { G.delete(b.id); b.subs = []; }
  for (const x of items) if (G.has(x.id)) x.subs = [...G].filter((id) => id !== x.id); else if (x.id !== b.id && x.subs?.includes(b.id) && !el.checked) x.subs = x.subs.filter((id) => id !== b.id);
  document.querySelectorAll('.subsl input[data-a-change="libSubT"]').forEach((i) => (i.checked = G.has(i.dataset.s)));
  await libSave("exercises", items); LIBR = true; toast("Guardado");
});
// Renombrar en la biblioteca corrige el nombre en las rutinas de todos los clientes (por libId o por el nombre anterior)
async function libRename(e, old) {
  const nk = (x) => String(x || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/\s+/g, " ").trim().toLowerCase();
  if (!old || nk(old) === nk(e.name)) return 0; let n = 0;
  for (const c of await db.list("clients")) for (const r of await db.list(`clients/${c.id}/routines`).catch(() => [])) {
    let ch = false; for (const x of r.exercises || []) { if (x.libId === e.id || nk(x.name) === nk(old)) { addAka(x, x.name); x.name = e.name; x.libId = e.id; ch = true; n++; } for (const a of x.alts || []) if (nk(a.name) === nk(old)) { a.name = e.name; ch = true; } }
    if (ch) await db.set(`clients/${c.id}/routines/${r.id}`, { exercises: r.exercises });
  }
  // v1.128.0: también en los borradores del bloque siguiente
  for (const c of await db.list("clients")) if (c.nextBlock?.routines) {
    let ch = false; for (const r of c.nextBlock.routines) for (const x of r.exercises || []) if (x.libId === e.id || nk(x.name) === nk(old)) { addAka(x, x.name); x.name = e.name; x.libId = e.id; ch = true; }
    if (ch) await db.set("clients/" + c.id, { nextBlock: c.nextBlock });
  }
  return n;
}
act("libEx", async (el) => {
  const items = (await db.get("library/exercises"))?.items || [], e = items[+el.dataset.k], f = el.dataset.f, old = e?.name;
  if (f === "alts") e.alts = el.value.split(";").map((x) => x.trim()).filter(Boolean).map((x) => { const [name, video] = x.split("|").map((y) => y.trim()); return { name, video: video || "" }; });
  else e[f] = f === "inc" ? num(el.value) : f === "name" ? el.value.trim() : el.value;
  await libSave("exercises", items);
  if (f === "name") { const n = await libRename(e, old); toast(n ? `Guardado · corregido en ${n} ejercicio(s) de las rutinas` : "Guardado"); } else toast("Guardado");
  if (f === "group") refresh();
});
// v1.93.0 (Joaquín): al renombrar en la biblioteca se corrigen las rutinas de todos los clientes (libRename) y cambió ejercicios
// sin darse cuenta. Las sesiones guardan el nombre que tenía cada ejercicio el día que se entrenó (exId + name; si fue reemplazo
// SOS, replacedFrom), así que se compara la ÚLTIMA sesión de esa rutina con el nombre actual: "antes → ahora", con botón para volver.
let RREV = [];
async function renScan() {
  const nk = (x) => String(x || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/\s+/g, " ").trim().toLowerCase(), out = [];
  for (const c of (await db.list("clients")).sort((a, b) => (a.name || "").localeCompare(b.name || "", "es"))) {
    const [rr, ss] = await Promise.all([db.list(`clients/${c.id}/routines`).catch(() => []), db.list(`clients/${c.id}/sessions`).catch(() => [])]);
    ss.sort((a, b) => (b.startedAt || 0) - (a.startedAt || 0));
    for (const r of rr) (r.exercises || []).forEach((e, k) => {
      for (const x of ss) { if (x.routineId !== r.id) continue; const y = (x.exercises || []).find((z) => z.exId === e.id && !z.extra); if (!y) continue;
        const was = y.replaced ? y.replacedFrom || y.orig?.name : y.name;
        if (was && nk(was) !== nk(e.name)) out.push({ cid: c.id, cname: c.name || "", rid: r.id, rname: r.name || "", exId: e.id, k, was, now: e.name, date: x.date });
        break; }
    });
  }
  return out;
}
async function renShow() {
  RREV = await renScan();
  const by = {}; RREV.forEach((x, i) => (by[x.cname] = by[x.cname] || []).push([x, i]));
  sheet("Cambios de nombre en las rutinas", `<p class="small muted">Se compara cada ejercicio de las rutinas con el nombre que tenía la <b>última vez que el cliente lo entrenó</b> en esa rutina. Si no lo ha entrenado nunca, no aparece (no hay cómo saber cómo estaba).</p>
  ${RREV.length ? Object.entries(by).map(([n, L]) => `<div class="card-t mt">${esc(n)}</div><table class="tbl small"><tr><th>Rutina</th><th>Antes</th><th></th><th>Ahora</th><th></th></tr>${L.map(([x, i]) => `<tr><td>${esc(x.rname)}</td><td><b>${esc(x.was)}</b><br><span class="muted">entrenado ${fmtDate(x.date)}</span></td><td>→</td><td>${esc(x.now)}</td><td><button class="btn tiny" data-a="renBack" data-i="${i}">↩ Volver a "${esc(x.was)}"</button></td></tr>`).join("")}</table>`).join("") : `<p>✓ Ningún ejercicio cambió de nombre respecto a la última vez que se entrenó.</p>`}`, { wide: true });
}
act("renRev", async () => { toast("Revisando las rutinas de todos los clientes…"); await renShow(); });
act("renBack", async (el) => {
  const x = RREV[+el.dataset.i]; if (!x) return; const r = await db.get(`clients/${x.cid}/routines/${x.rid}`), e = (r?.exercises || []).find((z) => z.id === x.exId); if (!e) return toast("Ya no está en la rutina");
  addAka(e, e.name); e.name = x.was; delete e.libId; // sin libId: el ejercicio vuelve a tomar los datos del de la biblioteca con ese nombre (si existe)
  await db.set(`clients/${x.cid}/routines/${x.rid}`, { exercises: r.exercises }); toast(`${x.cname.split(" ")[0]} · ${x.rname}: vuelve a "${x.was}" ✓`); await renShow();
});
act("libGuess", async () => { const items = (await db.get("library/exercises"))?.items || []; let n = 0; items.forEach((e) => { if (!e.group) { const g = guessMuscle(e.name); if (g) { e.group = g; n++; } } }); await libSave("exercises", items); toast(`${n} ejercicios con grupo asignado (revísalos)`); refresh(); });
// v1.91.0 (Joaquín): se agrega dentro de su grupo muscular (pide el nombre y avisa si ya existe con ese nombre)
act("libExAdd", async (el) => {
  const g = el.dataset.g || "", name = await promptBox(g ? `Nuevo ejercicio de ${g}` : "Nuevo ejercicio"); if (!name) return;
  const items = (await db.get("library/exercises"))?.items || [], nk = (x) => String(x || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/\s+/g, " ").trim().toLowerCase();
  const dup = items.find((x) => nk(x.name) === nk(name));
  if (dup && !(await confirmBox(`Ya existe "${dup.name}"${dup.group ? ` en ${dup.group}` : ""}. ¿Lo agrego igual?`, "Agregar igual"))) return;
  items.push({ id: uid(), name, group: g, video: "", alts: [] }); await libSave("exercises", items); toast(`Agregado a ${g || "Sin grupo"} ✓`); refresh();
});
act("libExDel", async (el) => { const items = (await db.get("library/exercises"))?.items || []; items.splice(+el.dataset.k, 1); await libSave("exercises", items); refresh(); });
let CLS = [];
act("tmCopy", async (el) => { try { await navigator.clipboard.writeText(el.dataset.t); toast("Copiado"); } catch { toast("No se pudo copiar"); } });
act("libG", async (el) => { const items = (await db.get("library/guides"))?.items || []; const g = items[+el.dataset.k]; g[el.dataset.f] = el.value; if (el.dataset.f === "url" && el.value && !g.at) g.at = Date.now(); await libSave("guides", items); toast("Guardado"); if (el.dataset.f === "who") refresh(); });
act("libGId", async (el) => { const items = (await db.get("library/guides"))?.items || []; const g = items[+el.dataset.k], ids = new Set(g.ids || []); el.checked ? ids.add(el.dataset.id) : ids.delete(el.dataset.id); g.ids = [...ids]; g.at = Date.now(); await libSave("guides", items); toast("Guardado"); });
// v1.97 (Joaquín: "no me deja agregar PDFs"): sube el archivo a su Drive (carpeta "IMA · Documentos", visible con el link) y pone el link
async function docUpload(el, label) {
  const f = el.files?.[0]; if (!f) return null;
  if (f.size > 50 * 1048576) { toast("El archivo pesa más de 50 MB"); return null; }
  const lb = el.closest("label"), t0 = lb?.firstChild?.textContent;
  try { const link = await uploadToDrive(f, `${label} · ${f.name}`, (q) => { if (lb?.firstChild) lb.firstChild.textContent = `Subiendo… ${Math.round(q * 100)} %`; }, "IMA · Documentos"); toast("PDF subido ✓"); return { link, name: f.name.replace(/\.[^.]+$/, "") }; }
  catch (e) { toast("No se pudo subir: " + (e.message || e), 6000); if (lb?.firstChild) lb.firstChild.textContent = t0; return null; }
}
act("libGFile", async (el) => {
  const r = await docUpload(el, "Guía"); if (!r) return;
  const items = (await db.get("library/guides"))?.items || [], g = items[+el.dataset.k]; if (!g) return;
  g.url = r.link; if (!g.title) g.title = r.name; g.at = Date.now(); await libSave("guides", items); refresh();
});
act("planPdfFile", async (el) => {
  const c = await getClient(CW.cid), r = await docUpload(el, `Plan ${c?.name || ""}`); if (!r) return;
  await db.set("clients/" + CW.cid, { plan: { ...(c.plan || {}), pdfUrl: r.link } }); resetAlerts(); refresh();
});
act("libGAdd", async () => { const items = (await db.get("library/guides"))?.items || []; items.push({ title: "", url: "" }); await libSave("guides", items); refresh(); });
act("libGDel", async (el) => { const items = (await db.get("library/guides"))?.items || []; items.splice(+el.dataset.k, 1); await libSave("guides", items); refresh(); });
act("foodCsv", async (el) => {
  const text = await el.files[0].text();
  const rows = parseCsv(text); const h = rows.shift().map((x) => x.trim().toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, ""));
  const col = (n) => h.findIndex((x) => x.startsWith(n));
  const iN = col("alimento"), iG = col("grupo"), iK = col("kcal") >= 0 ? col("kcal") : col("calor"), iC = col("cho"), iL = col("lip"), iP = col("prot"), iM = col("medida"), iMg = col("gramos");
  if (iN < 0 || iK < 0) return toast("Faltan columnas: Alimento y Kcal (por 100 g)");
  const n = (v) => num(String(v ?? "").replace(",", ".")) || 0;
  const KEY = { "Cereales": ["cho", 30], "Legumbres": ["cho", 30], "Frutas": ["cho", 15], "Verduras generales": ["cho", 5], "Verduras libre consumo": ["cho", 2.5], "Lácteos altos en grasa": ["cho", 9], "Lácteos medios en grasa": ["cho", 9], "Lácteos bajos en grasa": ["cho", 10], "Carnes magras": ["prot", 11], "Carnes grasas": ["prot", 11], "Huevo": ["prot", 6], "Aceites y grasas": ["fat", 20], "Alimentos ricos en lípidos": ["fat", 15], "Azúcar": ["cho", 5] };
  const items = [];
  for (const r of rows) {
    const name = r[iN]?.trim(); if (!name) continue;
    const f = { id: "l" + items.length, name, cat: iG >= 0 ? r[iG].trim() : "", kcal: n(r[iK]), cho: n(r[iC]), fat: n(r[iL]), prot: n(r[iP]), medida: iM >= 0 ? r[iM] : "", medidaG: iMg >= 0 ? n(r[iMg]) || null : null };
    const k = KEY[f.cat]; f.portion = k && f[k[0]] > 0 ? Math.round((100 * k[1]) / f[k[0]]) : null;
    items.push(f);
  }
  await db.set("library/foods", { items, at: Date.now() }, false); resetFoodCache(); toast(`${items.length} alimentos agregados ✓`); refresh();
});
function parseCsv(t) {
  const out = []; let row = [], cur = "", q = false;
  for (let i = 0; i < t.length; i++) { const ch = t[i];
    if (q) { if (ch === '"' && t[i + 1] === '"') { cur += '"'; i++; } else if (ch === '"') q = false; else cur += ch; }
    else if (ch === '"') q = true; else if (ch === ",") { row.push(cur); cur = ""; } else if (ch === "\n" || ch === "\r") { if (ch === "\r" && t[i + 1] === "\n") i++; row.push(cur); out.push(row); row = []; cur = ""; } else cur += ch; }
  if (cur || row.length) { row.push(cur); out.push(row); }
  return out.filter((r) => r.some((x) => x !== ""));
}


// ---------- Etapas: calendario para pintar semanas + cálculo por fórmula
let STB = { brush: "Mantención", month: null };
const validSt = (c) => (c.stages || []).filter((x) => +x.from >= 1 && +x.to >= +x.from).sort((a, b) => a.from - b.from);
async function lastWeight(cid) { const d = await getDays(addDays(ymd(), -45), ymd(), cid); return Object.keys(d).sort().map((k) => weightCorr(d[k])).filter(Boolean).pop() || null; }
async function stagesView(c) {
  const st = validSt(c), now = weekInfo(c, ymd()).n, kg = (await lastWeight(c.id)) || c.weightStart || null;
  const def = (await db.get("library/phases")) || {}, pctDef = (p) => def.pct?.[p] ?? PHASE_PCT[p] ?? 0;
  const maint = c.kcalMaint || null;
  if (!STB.month) STB.month = ymd().slice(0, 7);
  const nextM = (m) => { const [y, mm] = m.split("-").map(Number); return `${mm === 12 ? y + 1 : y}-${String(mm === 12 ? 1 : mm + 1).padStart(2, "0")}`; };
  const inp = (k, i, v, w = 70, ph = "", step = "any") => `<input type="number" step="${step}" data-a-change="stF" data-i="${i}" data-k="${k}" value="${esc(v ?? "")}" placeholder="${esc(ph)}" style="width:${w}px">`;
  return `${stNewCard(c, st)}
  <div class="card"><div class="row between"><div class="card-t">Calendario de etapas · semana actual ${now}</div><span class="muted small">Las fechas se cambian en la tabla de abajo.</span></div>
  <div class="st-cals"><div>${monthCal(c, { month: STB.month, nav: "stMonth", selWeek: now })}</div><div>${monthCal(c, { month: nextM(STB.month), selWeek: now })}</div></div></div>
  ${reqCard(c, kg)}
  ${maintCard(c, await getDays(addDays(ymd(), -70), ymd(), c.id), true)}
  <div class="card scroll-x"><label class="small stepsdef">Pasos diarios por defecto (los usa una etapa que no tenga los suyos, o si aún no hay etapas)<input type="number" min="0" step="500" value="${c.steps || ""}" data-a-change="stStepsDef" placeholder="Ej: 10000" style="width:110px"></label>
  <table class="tbl stt"><tr><th>Etapa</th><th>Desde · hasta</th><th>Plan de alimentación y metas</th><th>Pasos</th><th title="Cambio de peso esperado por semana (% del peso). Vacío = el de fábrica de la etapa">Ritmo del peso<br><small class="muted">% por semana</small></th><th>Nota para el cliente</th></tr>
  ${st.map((x, i) => { const P = c.plans?.[x.phase], T = P?.targets || {}, soon = x.from - now;
    return `<tr><td><span class="dotc" style="background:${phaseColor(x.phase)}"></span><b>${esc(x.phase)}</b></td>
    <td class="small stdates"><span class="row gap"><input type="date" value="${wkFirst(c, x.from)}" data-a-change="stDate" data-i="${i}" data-k="from"><span>al</span><input type="date" value="${wkLast(c, x.to)}" data-a-change="stDate" data-i="${i}" data-k="to"><button class="icon-btn" data-a="stDel" data-i="${i}" title="Quitar esta etapa">✕</button></span><span class="muted">Semanas ${x.from}${x.to > x.from ? `–${x.to}` : ""} · ${x.to - x.from + 1} semana${x.to > x.from ? "s" : ""}</span></td>
    <td>${P ? `<span class="badge g">Plan listo</span> <span class="small">${T.kcal ? `${T.kcal} kcal · C ${T.cho ?? "–"} · L ${T.fat ?? "–"} · P ${T.prot ?? "–"}` : '<span class="muted">sin metas</span>'}</span>` : `<span class="badge ${x.to >= now && soon <= 2 ? "r" : "y"}">Falta el plan</span>`} <a class="btn tiny" href="#coach/c/${c.id}/plan">${P ? "Ver" : "Armarlo"}</a></td>
    <td>${inp("steps", i, x.steps, 76, c.steps || "")}</td>
    <td>${inp("rate", i, x.rate, 66, String(PHASE_RATE[x.phase] ?? "").replace(".", ","))}</td>
    <td><input value="${esc(x.note || "")}" data-a-change="stF" data-i="${i}" data-k="note" style="width:220px" placeholder="La ve en su Timeline y en su plan"></td></tr>`; }).join("") || `<tr><td colspan="6" class="muted">Agrega la primera etapa arriba, con su fecha de inicio y de término.</td></tr>`}</table>
  <p class="muted small">Cada etapa usa su propio plan de alimentación (con sus metas de calorías y macros), que se arma en <b>Plan alimentación</b>. El cardio se define en <b>Entrenamiento → Configuración</b>. Las semanas que ya pasaron quedan como se planificaron.</p></div>
  <div class="card"><details><summary class="small muted">% por defecto de cada etapa (aplica a todos tus clientes)</summary><div class="grid4">${Object.keys(PHASES).map((p) => `<label>${p}<input type="number" step="1" value="${pctDef(p)}" data-a-change="stPctDef" data-p="${esc(p)}"></label>`).join("")}</div></details></div>`;
}
// Requerimientos: gasto en reposo (Mifflin-St Jeor, Harris-Benedict revisada o Katch-McArdle con % de grasa) × factor de actividad
const ACT_F = [[1.2, "Sedentario (poco movimiento, < 5.000 pasos)"], [1.375, "Ligero (5.000–7.500 pasos o entrena 1–3 días)"], [1.55, "Moderado (7.500–10.000 pasos y entrena 3–5 días)"], [1.725, "Alto (> 10.000 pasos y entrena 5–6 días)"], [1.9, "Muy alto (trabajo físico + entrenamiento)"]];
const ageOf = (b) => { if (!b) return null; const d = new Date(b + "T12:00"), n = new Date(); let a = n.getFullYear() - d.getFullYear(); if (n < new Date(n.getFullYear(), d.getMonth(), d.getDate())) a--; return a; };
function reqCalc(c, kg) {
  const age = ageOf(c.birth), h = +c.height, sex = c.sex, bf = +c.bodyFat, f = c.reqFormula || "mifflin", act = +c.actFactor || 1.55;
  if (!kg) return { miss: "peso" };
  let geb = null;
  if (f === "katch") { if (!bf) return { miss: "% de grasa" }; geb = 370 + 21.6 * kg * (1 - bf / 100); }
  else { if (!age || !h || !sex) return { miss: [!sex && "sexo", !age && "fecha de nacimiento", !h && "estatura"].filter(Boolean).join(", ") };
    geb = f === "harris" ? (sex === "M" ? 88.362 + 13.397 * kg + 4.799 * h - 5.677 * age : 447.593 + 9.247 * kg + 3.098 * h - 4.33 * age) : 10 * kg + 6.25 * h - 5 * age + (sex === "M" ? 5 : -161); }
  return { geb: Math.round(geb), get: Math.round(geb * act), age, act };
}
function reqCard(c, kg) {
  const R = reqCalc(c, kg);
  return `<div class="card"><div class="card-t">Cálculo de requerimientos</div><div class="grid4">
    <label>Sexo<select data-a-change="reqF" data-k="sex"><option value="">—</option><option value="M" ${c.sex === "M" ? "selected" : ""}>Masculino</option><option value="F" ${c.sex === "F" ? "selected" : ""}>Femenino</option></select></label>
    <label>Fecha de nacimiento${R.age ? ` · ${R.age} años` : ""}<input type="date" value="${esc(c.birth || "")}" data-a-change="reqF" data-k="birth"></label>
    <label>Estatura (cm)<input type="number" value="${esc(c.height || "")}" data-a-change="reqF" data-k="height"></label>
    <label>Peso<input disabled value="${kg ? r1(kg) + " kg (último registrado)" : "sin pesajes"}"></label>
    <label>Fórmula<select data-a-change="reqF" data-k="reqFormula">${[["mifflin", "Mifflin-St Jeor"], ["harris", "Harris-Benedict (revisada)"], ["katch", "Katch-McArdle (usa % de grasa)"]].map(([v, l]) => `<option value="${v}" ${(c.reqFormula || "mifflin") === v ? "selected" : ""}>${l}</option>`).join("")}</select></label>
    <label>% de grasa (opcional)<input type="number" step="0.1" value="${esc(c.bodyFat || "")}" data-a-change="reqF" data-k="bodyFat"></label>
    <label class="span2">Factor de actividad<select data-a-change="reqF" data-k="actFactor">${ACT_F.map(([v, l]) => `<option value="${v}" ${(+c.actFactor || 1.55) === v ? "selected" : ""}>${v} · ${l}</option>`).join("")}</select></label></div>
    ${R.miss ? `<p class="muted small">Falta: ${esc(R.miss)}.</p>` : `<div class="req-out"><div><small>Gasto en reposo</small><b>${R.geb} kcal</b></div><div><small>Gasto total (× ${R.act})</small><b>${R.get} kcal</b></div>
      <button class="btn primary" data-a="reqUse" data-v="${R.get}">Usar ${R.get} kcal como mantención</button>${c.kcalMaint ? `<span class="muted small">Mantención actual: ${c.kcalMaint} kcal</span>` : ""}</div>`}
    <p class="muted small">Es un punto de partida: ajústalo con lo que pasa con su peso en 2–3 semanas.</p></div>`;
}
act("reqF", async (el) => { const k = el.dataset.k, v = ["height", "bodyFat", "actFactor"].includes(k) ? num(el.value) : el.value; await db.set("clients/" + CW.cid, { [k]: v }); refresh(); });
act("reqUse", async (el) => { await db.set("clients/" + CW.cid, { kcalMaint: +el.dataset.v }); const c = await getClient(CW.cid); await stStore(c, validSt(c)); toast("Mantención actualizada: las etapas se recalcularon"); });
// ---------- Mantención real (v1.62): según cómo se mueve el peso con las calorías que anota (no fórmula)
const MT = { w: 4 };
const cm = (v, d = 1) => String(Math.round(v * 10 ** d) / 10 ** d).replace(".", ",");
const sg = (v, d = 1, u = "") => (v == null ? "—" : `${v > 0 ? "+" : v < 0 ? "−" : ""}${cm(Math.abs(v), d)}${u}`);
function maintCard(c, days, btn) {
  const E = maintEstimate(c, days, MT.w), fem = c.sex === "F";
  const confCls = { alta: "g", media: "y", baja: "r" }[E.conf] || "";
  const set = +c.kcalMaint || null, diff = E.tdee && set ? E.tdee - set : null;
  const why = [];
  if (E.nW < 4 || E.wSpan < 7) why.push(`faltan pesajes (${E.nW} en la ventana; se necesitan al menos 4 repartidos en 7 días o más)`);
  if (E.nK < 5) why.push(`faltan días con registro completo de comida (${E.nK})`);
  const trend = E.slope == null ? "—" : `${sg(E.perWeek, 2, " kg")}/sem${E.pctWeek != null ? ` <span class="muted">(${sg(E.pctWeek, 2, " %")})</span>` : ""}`;
  return `<div class="card"><div class="row between"><div class="card-t">Mantención real · según su peso y lo que come</div>
    <label class="small row gap">Últimas <select data-a-change="mtW">${[2, 3, 4, 6, 8].map((n) => `<option value="${n}" ${MT.w === n ? "selected" : ""}>${n} semanas</option>`).join("")}</select></label></div>
    <p class="muted small">${fmtDate(E.start)} – ${fmtDate(E.end)} (hasta ayer${E.start > addDays(E.end, -(MT.w * 7) + 1) ? ", desde que usa la app" : ""}). Calorías promedio − cambio de peso × ${KCAL_KG.toLocaleString("es-CL")} kcal/kg.</p>
    ${E.tdee ? `<div class="req-out"><div><small>Mantención estimada</small><b>${E.tdee.toLocaleString("es-CL")} kcal</b>${E.pm ? `<small class="muted">entre ${(E.tdee - E.pm).toLocaleString("es-CL")} y ${(E.tdee + E.pm).toLocaleString("es-CL")}</small>` : ""}</div>
      <div><small>Come en promedio</small><b>${r0(E.kAvg).toLocaleString("es-CL")} kcal</b><small class="muted">${E.nK} de ${E.nDays} días completos</small></div>
      <div><small>Tendencia del peso</small><b>${trend}</b><small class="muted">${E.nW} pesajes</small></div>
      <div><small>Confianza</small><b><span class="badge ${confCls}">${E.conf}</span></b></div>
      ${btn && E.conf !== "baja" ? `<button class="btn primary" data-a="reqUse" data-v="${E.tdee}">Usar ${E.tdee.toLocaleString("es-CL")} kcal como mantención</button>` : ""}</div>
      ${set ? `<p class="small">Mantención configurada: <b>${set.toLocaleString("es-CL")} kcal</b> → ${Math.abs(diff) < 100 ? "calza con lo real ✓" : `lo real es <b>${sg(diff, 0, " kcal")}</b> ${diff > 0 ? `(gasta más de lo que pensabas)` : `(gasta menos de lo que pensabas)`}`}</p>` : ""}
      ${E.conf === "baja" ? `<p class="small muted">Confianza baja: tómalo como referencia. Mejora con más semanas, pesajes casi diarios y días completos de registro.</p>` : ""}`
    : `<p class="muted small">Aún no se puede calcular: ${why.join(" y ") || "faltan datos"}.</p>`}
    ${E.low ? `<p class="small muted">${E.low} día${E.low > 1 ? "s" : ""} con poco registro (bajo ${E.goal ? "la mitad de su meta" : "800 kcal"} y sin confirmar "está todo") no ${E.low > 1 ? "cuentan" : "cuenta"}.</p>` : ""}
    <details${E.weeks.length ? "" : " hidden"}><summary class="small">Semana a semana</summary><div class="scroll-x"><table class="tbl"><tr><th>Semana</th><th>Días completos</th><th>Kcal promedio</th><th>Pesajes</th><th>Peso promedio</th><th>Cambio</th><th>Mantención esa semana</th></tr>
    ${E.weeks.map((w) => `<tr><td><b>S${w.n}</b> <span class="muted small">${fmtDate(w.first)}–${fmtDate(w.last)}</span></td><td>${w.kOk}/${w.nd}</td><td>${w.kAvg != null ? r0(w.kAvg).toLocaleString("es-CL") : "—"}</td><td>${w.nW}</td><td>${w.wAvg != null ? cm(w.wAvg, 1) + " kg" : "—"}</td><td>${w.dW != null ? sg(w.dW, 2, " kg") : "—"}</td><td>${w.maint != null ? w.maint.toLocaleString("es-CL") : '<span class="muted">—</span>'}</td></tr>`).join("")}</table></div>
    <p class="muted small">La de cada semana es orientativa (el peso de una semana se mueve mucho por agua, sal, carbohidratos${fem ? ", ciclo menstrual" : ""} y digestión). La estimada de arriba usa la tendencia de todos los pesajes de la ventana: es más confiable con 3–4 semanas o más.</p></details>
    <p class="muted small">Ojo: refleja lo que <b>anota</b>. Si se le olvidan cosas, la mantención sale más baja que la real, pero sigue siendo la que sirve para fijarle metas en la app.</p></div>`;
}
act("mtW", (el) => { MT.w = +el.value; refresh(); });
function stageCalc(c, x, kg, pctDef) {
  const m = +x.maint || +c.kcalMaint || +c.kcal || null; if (!m) return {};
  const pct = x.pct !== "" && x.pct != null ? +x.pct : pctDef(x.phase), kcal = Math.round(m * (1 + pct / 100));
  if (!kg) return { kcal };
  const prot = Math.round((+x.protKg || +c.protKg || 2) * kg), fat = Math.round((+x.fatKg || +c.fatKg || 0.8) * kg);
  return { kcal, prot, fat, cho: Math.max(0, Math.round((kcal - prot * 4 - fat * 9) / 4)) };
}
// Guarda las etapas y deja calculados sus objetivos (los usa la app del cliente)
async function stStore(c, st) {
  const kg = (await lastWeight(CW.cid)) || c.weightStart || null, def = (await db.get("library/phases")) || {}, pctDef = (p) => def.pct?.[p] ?? PHASE_PCT[p] ?? 0;
  st.forEach((x) => { x.auto = stageCalc(c, x, kg, pctDef); if (kg) x.auto.water = waterAuto(kg); });
  await db.set("clients/" + CW.cid, { stages: st }); resetAlerts(); refresh();
}
const stSave = async (fn) => { const c = await getClient(CW.cid); const st = validSt(c); fn(st); await stStore(c, st); };
act("stStepsDef", async (el) => { await db.set("clients/" + CW.cid, { steps: num(el.value) || null }); resetAlerts(); toast("Guardado"); });
act("stBrush", (el) => { STB.brush = el.dataset.p; refresh(); });
act("stMonth", (el) => { STB.month = el.dataset.m; refresh(); });
// v1.91.0 (Joaquín): las etapas se anotan con fecha de inicio y de término (antes se pintaban las semanas una a una en el calendario).
// Se siguen guardando como semanas (from/to = n° de semana): una fecha cae en la semana del cliente que la contiene,
// así que la etapa abarca semanas completas (su semana parte el día de su fecha de inicio).
const wkFirst = (c, n) => addDays(c.startDate || ymd(), (n - 1) * 7);
const wkLast = (c, n) => addDays(c.startDate || ymd(), n * 7 - 1);
const wkOf = (c, d) => Math.max(1, weekInfo(c, d).n);
let STN = { phase: "Mantención", from: "", to: "" };
function stNewCard(c, st) {
  if (!c.startDate) return `<div class="card"><div class="card-t">Nueva etapa</div><p class="muted small">Primero define su fecha de inicio (semana 1) en <b>Datos y objetivos</b>.</p></div>`;
  if (STN.cid !== c.id) STN = { cid: c.id, phase: STN.phase, from: "", to: "" };
  const lastTo = st.length ? Math.max(...st.map((x) => +x.to)) : 0, defFrom = lastTo ? wkFirst(c, lastTo + 1) : c.startDate;
  const from = STN.from || defFrom, to = STN.to, wd = ["domingo", "lunes", "martes", "miércoles", "jueves", "viernes", "sábado"][new Date(c.startDate + "T12:00").getDay()];
  let prev = "";
  if (from && to) {
    if (to < from) prev = `<span class="r">La fecha de término es anterior a la de inicio.</span>`;
    else { const nf = wkOf(c, from), nt = wkOf(c, to), f2 = wkFirst(c, nf), t2 = wkLast(c, nt), over = st.filter((x) => +x.to >= nf && +x.from <= nt);
      prev = `Quedará: <b>${fmtDate(f2, true)} → ${fmtDate(t2, true)}</b> · semanas ${nf}${nt > nf ? `–${nt}` : ""} (${nt - nf + 1} semana${nt > nf ? "s" : ""})${f2 !== from || t2 !== to ? ` <span class="muted">· ajustada a semanas completas: su semana parte el ${wd}</span>` : ""}${over.length ? `<br><span class="y">Reemplaza esas semanas de: ${over.map((x) => esc(x.phase)).join(", ")}</span>` : ""}`; }
  }
  return `<div class="card"><div class="card-t">Nueva etapa</div><div class="stnew">
    <label>Etapa<select data-a-change="stNew" data-k="phase">${Object.keys(PHASES).map((p) => `<option ${STN.phase === p ? "selected" : ""}>${p}</option>`).join("")}</select></label>
    <label>Desde<input type="date" value="${esc(from)}" data-a-change="stNew" data-k="from"></label>
    <label>Hasta<input type="date" value="${esc(to)}" data-a-change="stNew" data-k="to"></label>
    <button class="btn primary" data-a="stAdd" ${from && to && to >= from ? "" : "disabled"}>Agregar etapa</button></div>
    ${prev ? `<p class="small">${prev}</p>` : `<p class="muted small">Elige la fecha de inicio y la de término.</p>`}</div>`;
}
act("stNew", (el) => { STN[el.dataset.k] = el.value; refresh(); });
// Pone la etapa `phase` en las semanas nf..nt (pisa lo que había ahí). `drop` = índice de una etapa que se está editando (se quita primero y conserva sus datos).
async function stSetRange(phase, nf, nt, drop = -1) {
  const c = await getClient(CW.cid), old = validSt(c), map = {}, keep = drop >= 0 ? old[drop] : null;
  old.forEach((x, i) => { if (i === drop) return; for (let k = +x.from; k <= +x.to; k++) map[k] = x.phase; });
  if (phase) for (let k = nf; k <= nt; k++) map[k] = phase;
  const ns = Object.keys(map).map(Number).sort((a, b) => a - b), runs = [];
  for (const k of ns) { const l = runs[runs.length - 1]; if (l && l.phase === map[k] && l.to === k - 1) l.to = k; else runs.push({ phase: map[k], from: k, to: k }); }
  const st = runs.map((r) => { const prev = (keep && keep.phase === r.phase && r.from <= nt && r.to >= nf ? keep : null) || old.find((x, i) => i !== drop && x.phase === r.phase && r.from >= +x.from && r.from <= +x.to) || old.find((x, i) => i !== drop && x.phase === r.phase && r.to >= +x.from && r.to <= +x.to); const { from, to, phase: _p, auto, ...rest } = prev || {}; return { ...rest, phase: r.phase, from: r.from, to: r.to }; });
  await stStore(c, st);
}
act("stAdd", async () => {
  const c = await getClient(CW.cid), st = validSt(c), lastTo = st.length ? Math.max(...st.map((x) => +x.to)) : 0;
  const from = STN.from || (lastTo ? wkFirst(c, lastTo + 1) : c.startDate), to = STN.to; if (!from || !to || to < from) return;
  const nf = wkOf(c, from), nt = wkOf(c, to), ph = STN.phase;
  STN = { cid: c.id, phase: ph, from: "", to: "" }; await stSetRange(ph, nf, nt); toast(`${ph}: semanas ${nf}–${nt} ✓`);
});
act("stDate", async (el) => {
  const c = await getClient(CW.cid), st = validSt(c), x = st[+el.dataset.i]; if (!x || !el.value) return;
  let nf = +x.from, nt = +x.to; if (el.dataset.k === "from") nf = wkOf(c, el.value); else nt = wkOf(c, el.value);
  if (nt < nf) { toast("La fecha de término no puede quedar antes que la de inicio"); refresh(); return; }
  await stSetRange(x.phase, nf, nt, +el.dataset.i); toast(`${x.phase}: semanas ${nf}–${nt} ✓`);
});
act("stDel", async (el) => { const c = await getClient(CW.cid), x = validSt(c)[+el.dataset.i]; if (!x || !(await confirmBox(`¿Quitar la etapa ${x.phase} (semanas ${x.from}–${x.to})?`, "Quitar"))) return; await stSetRange(null, 0, -1, +el.dataset.i); });
act("stPaint", async (el) => {
  const c = await getClient(CW.cid), n = +el.dataset.w, old = validSt(c), map = {};
  old.forEach((x) => { for (let k = +x.from; k <= +x.to; k++) map[k] = x.phase; });
  if (STB.brush) map[n] = STB.brush; else delete map[n];
  const ns = Object.keys(map).map(Number).sort((a, b) => a - b), runs = [];
  for (const k of ns) { const l = runs[runs.length - 1]; if (l && l.phase === map[k] && l.to === k - 1) l.to = k; else runs.push({ phase: map[k], from: k, to: k }); }
  const st = runs.map((r) => { const prev = old.find((x) => x.phase === r.phase && r.from >= +x.from && r.from <= +x.to) || old.find((x) => x.phase === r.phase && r.to >= +x.from && r.to <= +x.to); const { from, to, phase, auto, ...rest } = prev || {}; return { ...rest, phase: r.phase, from: r.from, to: r.to }; });
  await stStore(c, st);
});
act("stBase", async (el) => { await db.set("clients/" + CW.cid, { [el.dataset.k]: num(el.value) }); const c = await getClient(CW.cid); await stStore(c, validSt(c)); });
act("stPctDef", async (el) => { const d = (await db.get("library/phases")) || {}; await db.set("library/phases", { pct: { ...(d.pct || {}), [el.dataset.p]: num(el.value) ?? 0 } }, false); const c = await getClient(CW.cid); await stStore(c, validSt(c)); });
act("stF", (el) => stSave((st) => { const k = el.dataset.k; st[+el.dataset.i][k] = ["phase", "note", "cardio"].includes(k) ? el.value : num(el.value); }));
// Ajuste del plan con los macros de la pauta en vivo
const pautaMacros = (p) => { const t = { kcal: 0, cho: 0, fat: 0, prot: 0 }; for (const [g, n] of Object.entries(p || {})) { const G = GROUPS[g]; if (G) { t.kcal += n * G[0]; t.cho += n * G[1]; t.fat += n * G[2]; t.prot += n * G[3]; } } return t; };
let ADJ = null;
act("stAdj", async (el) => {
  const c = await getClient(CW.cid), st = validSt(c), x = st[+el.dataset.i]; if (!x) return;
  ADJ = { i: +el.dataset.i, pauta: c.pauta || {}, adj: { ...(x.adj || {}) }, target: x.kcal || x.auto?.kcal || null, x };
  const groups = Object.entries(GROUPS).filter(([, g]) => g[4]).map(([g]) => g);
  sheet(`Ajuste del plan · ${x.phase} (semanas ${x.from}–${x.to})`, `<p class="muted small">Porciones que sumas o restas a la pauta en esta etapa (ej. <b>-1</b> Cereales, <b>-0,25</b> Aceites y grasas). En el plan del cliente, los alimentos de ese grupo cambian su gramaje en la misma proporción.</p>
  <div id="adjM"></div>
  <div class="grid3">${groups.map((g) => `<label>${esc(g)}<small class="muted"> · pauta ${ADJ.pauta[g] ?? 0}</small><input type="number" step="0.25" data-adj="${esc(g)}" data-a-input="stAdjLive" value="${ADJ.adj[g] ?? ""}" placeholder="0"></label>`).join("")}</div>
  <button class="btn primary big" data-a="stAdjOk">Guardar ajuste</button>`, { wide: true });
  adjLive();
});
function adjLive() {
  const adj = {}; $$("[data-adj]").forEach((i) => { if (num(i.value)) adj[i.dataset.adj] = num(i.value); });
  const base = pautaMacros(ADJ.pauta), np = { ...ADJ.pauta }; for (const [g, d] of Object.entries(adj)) np[g] = Math.max(0, (+np[g] || 0) + d);
  const now = pautaMacros(np), tg = ADJ.x.auto || {};
  const col = (l, k, u = "g") => `<td><b>${r0(now[k])}</b> ${u}<br><small class="${now[k] - base[k] > 0 ? "g" : now[k] - base[k] < 0 ? "r" : "muted"}">${now[k] - base[k] ? (now[k] - base[k] > 0 ? "+" : "") + r0(now[k] - base[k]) : "sin cambio"}</small>${tg[k] ? `<br><small class="muted">objetivo ${tg[k]}</small>` : ""}</td>`;
  $("#adjM").innerHTML = `<table class="tbl"><tr><th>Pauta actual</th><th>Kcal</th><th>CHO</th><th>Lípidos</th><th>Proteína</th></tr><tr><td class="muted small">${r0(base.kcal)} kcal · C ${r0(base.cho)} · L ${r0(base.fat)} · P ${r0(base.prot)}</td>${col("Kcal", "kcal", "kcal")}${col("CHO", "cho")}${col("Lip", "fat")}${col("Prot", "prot")}</tr></table>`;
}
act("stAdjLive", () => adjLive());
act("stAdjOk", () => { const adj = {}; $$("[data-adj]").forEach((i) => { if (num(i.value)) adj[i.dataset.adj] = num(i.value); }); closeSheet(); stSave((st) => { st[ADJ.i].adj = adj; }); });

// v1.70: avatar con iniciales y un color estable por nombre
const AVC = ["#d1262f", "#2563eb", "#16a34a", "#a855f7", "#ea580c", "#0891b2", "#db2777", "#ca8a04"];
function avatar(c, cls = "") { const n = String(c?.name || "?").trim(), ini = n.split(/\s+/).slice(0, 2).map((w) => w[0] || "").join("").toUpperCase(); let h = 0; for (const ch of n) h = (h * 31 + ch.charCodeAt(0)) >>> 0; return `<span class="av ${cls}" style="background:linear-gradient(135deg, ${AVC[h % AVC.length]}, color-mix(in srgb, ${AVC[h % AVC.length]} 55%, #000))">${esc(ini || "?")}</span>`; }

// ---------- Pliegues cutáneos y % de grasa (v1.72, para su evaluación antropométrica a domicilio). Solo el coach los anota.
// clients/{id}/skinfolds/{fecha} = { method: "jp7"|"jp3", sites: {sitio: mm}, sum, bd, bf, weight }. Jackson-Pollock + Siri (%G = 495/DC − 450).
const SF_SITES = { pecho: "Pectoral", axilar: "Axilar medio", triceps: "Tríceps", subescapular: "Subescapular", abdominal: "Abdominal", suprailiaco: "Suprailíaco", muslo: "Muslo" };
const sfSites = (method, sex) => (method === "jp7" ? Object.keys(SF_SITES) : sex === "F" ? ["triceps", "suprailiaco", "muslo"] : ["pecho", "abdominal", "muslo"]);
function sfCalc(method, sex, age, S0) {
  if (!age || !S0) return null; const F = sex === "F";
  const bd = method === "jp7" ? (F ? 1.097 - 0.00046971 * S0 + 0.00000056 * S0 ** 2 - 0.00012828 * age : 1.112 - 0.00043499 * S0 + 0.00000055 * S0 ** 2 - 0.00028826 * age)
    : F ? 1.0994921 - 0.0009929 * S0 + 0.0000023 * S0 ** 2 - 0.0001392 * age : 1.10938 - 0.0008267 * S0 + 0.0000016 * S0 ** 2 - 0.0002574 * age;
  return { bd, bf: 495 / bd - 450 };
}
let SFM = "jp7", SFO = false; act("sfTog", (el) => { SFO = !el.parentElement.open; });
async function skinCard(c, days) {
  const L = (await db.list(`clients/${c.id}/skinfolds`).catch(() => [])).sort((a, b) => a.id.localeCompare(b.id)), age = ageOf(c.birth);
  const nf = (x, d = 1) => (x == null ? "—" : String(Math.round(x * 10 ** d) / 10 ** d).replace(".", ","));
  const rows = L.map((x, i) => { const p = L[i - 1], fm = x.weight && x.bf != null ? (x.weight * x.bf) / 100 : null, lm = fm != null ? x.weight - fm : null;
    return `<tr><td>${fmtDate(x.id)}</td><td>${x.method === "jp7" ? "7 pliegues" : "3 pliegues"}</td><td>${nf(x.sum)} mm${p && p.method === x.method ? " " + dpill(x.sum - p.sum, " mm", { good: -1 }) : ""}</td><td><b>${nf(x.bf)} %</b>${p && p.bf != null ? " " + dpill(x.bf - p.bf, " %", { good: -1 }) : ""}</td><td>${nf(x.weight)} kg</td><td>${nf(fm)} kg</td><td>${nf(lm)} kg</td><td><button class="icon-btn" data-a="sfDel" data-id="${x.id}" title="Borrar">✕</button></td></tr>`; }).join("");
  const sites = sfSites(SFM, c.sex), lastW = Object.keys(days).sort().map((k) => days[k].weight).filter(Boolean).pop() || "";
  const last = L[L.length - 1];
  return `<details class="card-d skin" ${L.length || SFO ? "open" : ""}><summary class="card-t" data-a="sfTog">📏 Pliegues cutáneos y % de grasa <small class="muted">${last ? `${nf(last.bf)} % · ${fmtDate(last.id)}` : "sin evaluaciones"}</small></summary>
  ${L.length ? `<div class="scroll-x"><table class="tbl small"><tr><th>Fecha</th><th>Método</th><th>Suma</th><th>% grasa</th><th>Peso</th><th>Masa grasa</th><th>Masa magra</th><th></th></tr>${rows}</table></div>` : ""}
  ${!age || !c.sex ? `<p class="small y">Para calcular el % de grasa falta su ${!age ? "fecha de nacimiento" : ""}${!age && !c.sex ? " y " : ""}${!c.sex ? "sexo" : ""} (en Datos y objetivos o en Etapas).</p>` : ""}
  <div class="sfnew"><div class="row gap wrap"><b>Nueva evaluación</b><div class="seg">${[["jp7", "7 pliegues"], ["jp3", "3 pliegues"]].map(([k, l]) => `<button class="${SFM === k ? "on" : ""}" data-a="sfM" data-m="${k}">${l}</button>`).join("")}</div><label>Fecha<input type="date" id="sfD" value="${ymd()}"></label><label>Peso (kg)<input id="sfW" inputmode="decimal" value="${lastW}" style="width:90px"></label></div>
  <div class="sfgrid">${sites.map((k) => `<label>${SF_SITES[k]} (mm)<input class="sfI" data-k="${k}" inputmode="decimal" placeholder="mm"></label>`).join("")}</div>
  <button class="btn primary small" data-a="sfSave">Calcular y guardar</button>
  <p class="muted small">Jackson-Pollock ${SFM === "jp7" ? "7 pliegues" : `3 pliegues (${c.sex === "F" ? "tríceps, suprailíaco, muslo" : "pecho, abdominal, muslo"})`} + Siri. Solo lo ves tú.${last?.bf != null ? ` <button class="btn tiny ghost" data-a="sfUse" data-v="${nf(last.bf)}">Usar ${nf(last.bf)} % en el cálculo de requerimientos</button>` : ""}</p></div></details>`;
}
act("sfM", (el) => { SFM = el.dataset.m; SFO = true; refresh(); });
act("sfSave", async () => {
  const c = await getClient(CW.cid), sites = {}; let sum = 0, miss = 0;
  for (const i of $$(".sfI")) { const v = num(i.value); if (v == null || v <= 0) miss++; else { sites[i.dataset.k] = v; sum += v; } }
  if (miss) return toast("Completa todos los pliegues");
  const r = sfCalc(SFM, c.sex, ageOf(c.birth), sum), d = $("#sfD").value || ymd();
  await db.set(`clients/${CW.cid}/skinfolds/${d}`, { method: SFM, sites, sum: Math.round(sum * 10) / 10, bd: r?.bd ?? null, bf: r ? Math.round(r.bf * 10) / 10 : null, weight: num($("#sfW").value) || null, at: Date.now() }, false);
  toast(r ? `Guardado: ${String(Math.round(r.bf * 10) / 10).replace(".", ",")} % de grasa` : "Guardado (falta edad o sexo para el %)"); refresh();
});
act("sfDel", async (el) => { if (!(await confirmBox("¿Borrar esta evaluación?", "Borrar"))) return; await db.del(`clients/${CW.cid}/skinfolds/${el.dataset.id}`); refresh(); });
act("sfUse", async (el) => { await db.set("clients/" + CW.cid, { bodyFat: num(el.dataset.v) }); toast("Listo: se usa en Etapas (fórmula Katch)"); });
act("przDone", async (el) => { const p = `clients/${CW.cid}/settings/prize90`, pz = (await db.get(p)) || {}; await db.set(p, { wins: (pz.wins || []).map((w) => (w.id === el.dataset.id ? { ...w, done: true, doneAt: Date.now() } : w)) }); toast("Listo ✓"); refresh(); });
