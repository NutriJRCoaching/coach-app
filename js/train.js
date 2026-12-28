// Entrenamiento del cliente: semana, sesión en curso, encuesta y resumen
import { CONFIG } from "./config.js";
import { db } from "./db.js";
import { S, refresh, go } from "./state.js";
import { act, toast, sheet, closeSheet, chips, beep, notify, confirmBox, exTrendHtml, $, $$ } from "./ui.js";
import { LS, esc, ymd, addDays, fmtDate, weekInfo, r1, num, embedUrl, uid, pad, parseYmd, D3, compressImage, mediaUrl } from "./util.js";
import { saveAudio, loadAudio, delAudio } from "./audiostore.js";
import { toMp3, isMp3 } from "./mp3.js";
import { exg, sugFor, getRoutines, getSessions, weekPlan, routineColor, skippedList, prevSession, prevFor, clientMods, tempoTxt, exModMap, exHistory, prCheck, routineFor, routinesInOrder, exCounts, refInfo, nextHint, lastEx, gymKey, gymList, refSet, newSession, suggest, splitSides, setProgress, perfText, repsEff, exProgress, sessionProgress, limitsFor, LIMIT_MODE, exTrend } from "./data.js";
import { I } from "./icons.js";
import { helpBtn } from "./manual.js";
import { has } from "./features.js";
import { exVideoUrl, videoTag } from "./exvideos.js";
import { reviewWeek, reviewHtml } from "./ownroutine.js";
import { orderNote, lastOrderCard, orderHtml, PRE_MEAL, PRE_FOOD, PRE_WATER, readiness, readyHtml } from "./sessinfo.js";

const P = () => "clients/" + S.cid;
const head = (t, back, right = "") => `<header class="ch">${back ? `<a href="#${back}" class="icon-btn">${I.back}</a>` : "<span></span>"}<h2>${esc(t)}</h2><span class="right">${right}</span></header>`;
const STATUS = { hecho: "Hecho", hoy: "Hoy", atrasado: "Atrasado", proximo: "Próximo", libre: "No hace falta (SOS)" };
const TECH = { "": "–", peor: "↓", igual: "=", mejor: "↑" };
const TECH_NEXT = { "": "igual", igual: "mejor", mejor: "peor", peor: "" };
const TECH_L = { "": "Técnica", peor: "↓ Peor", igual: "= Igual", mejor: "↑ Mejor" };
const EXC = ["#e0313b", "#3b82f6", "#22c55e", "#f59e0b", "#a855f7", "#14b8a6", "#ec4899", "#f97316", "#06b6d4"];
const exColor = (i) => EXC[i % EXC.length];
// Número del ejercicio dentro de la rutina (los extras no cuentan) y color: el extra toma el color del ejercicio que lo antecede
const exNum = (list, k) => list.slice(0, k + 1).filter((e) => !e.extra).length;
const exCol = (list, k) => list[k]?.extra ? "var(--b)" : exColor(exNum(list, k) - 1);
const kgTxt = (w) => String(w).replace(".", ",");
const planTxt = (t) => `${esc(t.reps || "–")} reps${t.rir !== "" && t.rir != null ? ` · ${t.rir === "F" ? "al fallo" : "RIR " + t.rir}` : ""}${t.w ? ` · ${esc(kgTxt(t.w))} kg` : ""}`;

// ================================================================ TU SEMANA
// v1.72 (idea de tracked.gg): una sesión con series anotadas que quedó abierta más de 4 horas se cierra sola (se le olvidó "Terminar").
// Las series quedan guardadas; sin series no se toca. No corre en la vista previa del coach.
export async function autoClose(sessions) {
  if (S.preview) return false; let n = 0;
  for (const x of sessions) if (x.status === "curso" && Date.now() - (x.startedAt || 0) > 4 * 3600e3 && (x.exercises || []).some((e) => (e.sets || []).some((t) => t.done || t.w !== "" || t.r !== ""))) {
    x.status = "fin"; x.endedAt = x.endedAt || (x.startedAt || 0) + 90 * 60e3; x.autoClosed = true; n++;
    await db.set(`clients/${S.cid}/sessions/${x.id}`, { status: "fin", endedAt: x.endedAt, autoClosed: true });
  }
  // v1.103.5 (Joaquín: "dice que sigue en curso pero llené hasta el cuestionario"): una sesión SIN nada anotado (ni series ni encuesta)
  // que quedó abierta es un duplicado (Empezar dos veces) o una que nunca se usó: se borra sola si ya hay otra terminada de la misma
  // rutina dentro de 12 h, o si lleva más de 12 h abierta. No tiene datos, así que no se pierde nada.
  const empty = (x) => !(x.exercises || []).some((e) => (e.sets || []).some((t) => t.done || t.w !== "" || t.r !== "")) && !Object.keys(x.survey || {}).length && !x.comment;
  let gone = 0;
  for (const x of [...sessions]) if (x.status === "curso" && empty(x) && Date.now() - (x.startedAt || 0) > 4 * 3600e3) {
    const twin = sessions.some((y) => y !== x && y.status === "fin" && y.routineId === x.routineId && Math.abs((y.startedAt || 0) - (x.startedAt || 0)) < 12 * 3600e3);
    if (twin || Date.now() - (x.startedAt || 0) > 12 * 3600e3) { await db.del(`clients/${S.cid}/sessions/${x.id}`); sessions.splice(sessions.indexOf(x), 1); gone++; }
  }
  if (n) toast(`Cerré ${n === 1 ? "tu entrenamiento que quedó abierto" : n + " entrenamientos que quedaron abiertos"}: tus series quedaron guardadas`, 4500);
  return n + gone > 0;
}
export async function trainView() {
  const [routines0, sessions] = await Promise.all([getRoutines(S.cid), getSessions(S.cid)]), routines = routinesInOrder(S.client, routines0);
  await autoClose(sessions);
  const plan = weekPlan(S.client, routines, sessions);
  const cur = sessions.find((s) => s.status === "curso");
  const modded = new Set(routines.filter((r) => clientMods(r, plan.week.key, sessions).list.length).map((r) => r.id));
  const today = ymd();
  const day = (d) => { const dt = parseYmd(d); return `<span class="sd2"><b>${D3[dt.getDay()]}</b>${dt.getDate()}</span>`; };
  return `${head("Entrenamiento")}
  <div class="card"><div class="row between"><div><div class="card-t" style="margin:0">Semana ${plan.week.n}</div><div class="muted small">${fmtDate(plan.week.first)} – ${fmtDate(plan.week.last)}</div></div><div class="big">${plan.doneCount}<small>/${plan.total}</small></div></div>
  <div class="progress"><i style="width:${plan.total ? Math.min(100, (plan.doneCount / plan.total) * 100) : 0}%"></i></div></div>
  ${cur ? `<div class="card row between" style="border-color:var(--acc)"><span><small class="muted">Sesión en curso${cur.date !== today ? " · desde el " + fmtDate(cur.date) : ""}</small><br><b>${esc(cur.routineName)}</b></span><span class="row gap"><button class="btn tiny ghost" data-a="discardById" data-id="${cur.id}">Descartar</button><a class="btn primary small" href="#sesion/${cur.id}">Continuar</a></span></div>` : ""}
  ${modded.size ? `<div class="modline">Tu coach ajustó ${modded.size === 1 ? "una rutina" : "algunas rutinas"} esta semana: lo ves en cada ejercicio al tocar <b>Ver</b> o <b>Empezar</b>.</div>` : ""}
  ${plan.rotation ? rotCard(plan, today) : (() => { // v1.127.0: lo de hoy (o lo pendiente que toca hacer ya) arriba y en grande
    const h = plan.slots.find((x) => !x.rest && x.status === "hoy") || plan.slots.find((x) => !x.rest && x.status === "atrasado"); if (!h || cur) return ""; const R = routines.find((x) => x.id === h.rid);
    return `<div class="card train-hero go big"><div class="tt"><small>${h.status === "hoy" ? `Hoy, ${fmtDate(today, true).toLowerCase()}` : "Pendiente, para cuando puedas"}</small><b>${esc(h.name)}</b><span class="small">${R?.exercises?.length || 0} ejercicios${modded.has(h.rid) ? ". Tu coach la ajustó" : ""}</span></div><div class="row gap"><button class="btn primary grow" data-a="startRoutine" data-r="${h.rid}">Empezar</button><button class="btn" data-a="viewRoutine" data-r="${h.rid}">Ver</button></div></div>`; })()}
  <div class="slots">${plan.slots.map((s) => s.rest
    ? `<div class="slot rest ${s.date === today ? "today" : ""}">${day(s.date)}<span class="rest-t">${s.date === today ? "Hoy · " : ""}Descanso${s.freeToday ? " <small>(puedes entrenar si quieres)</small>" : ""}</span>${s.freeToday && plan.next ? `<button class="btn tiny" data-a="startRoutine" data-r="${plan.next.rid}">Empezar</button>` : ""}</div>`
    : `<div class="slot ${s.status}" style="--rc:${s.sos ? "#8A8F98" : routineColor(routines, s.session?.routineId || s.rid)}">${day(s.date)}<span class="grow"><b class="rcn"><i class="rdot"></i>${esc(s.name)}</b>${s.sos ? ' <span class="badge b">SOS</span>' : ""}${s.status !== "hecho" && modded.has(s.rid) ? '<span class="badge r adj">Ajustada</span>' : ""}<span class="badge ${s.status}${s.rot && s.status === "proximo" ? " sugd" : ""}">${s.extra && s.status !== "hecho" ? "Opcional" : s.rot && s.status === "proximo" ? (s.sug ? "Sugerido" : "Para completar") : s.queued ? "Pendiente" : STATUS[s.status]}</span></span>
      ${s.status === "hecho" ? `<a class="btn tiny" href="#resumen/${s.session.id}">Ver</a>` : `<span class="row gap"><button class="btn tiny ghost" data-a="viewRoutine" data-r="${s.rid}">Ver</button><button class="btn tiny ${s.status === "hoy" || s.status === "atrasado" ? "primary" : ""}" data-a="startRoutine" data-r="${s.rid}">Empezar</button></span>`}</div>`).join("")}</div>
  ${has("train_self")
    ? `<div class="card"><div class="card-t">Mis rutinas</div><p class="muted small">Tu asesoría es de nutrición: tú diseñas tus rutinas. Crea tus ejercicios, elige qué días toca cada rutina y registra tus pesos aquí.</p>
      <button class="btn ghost small block" data-a="ownGuide">📘 Cómo diseñar tu entrenamiento</button>${reviewHtml(reviewWeek(routines))}
      ${routines.map((r) => `<div class="li row between"><span><b>${esc(r.name)}</b><small class="muted"> · ${r.exercises?.length || 0} ejercicios${(r.days || []).length ? " · " + r.days.map((d) => D3[d]).join(", ") : ""}</small></span><span class="row gap"><button class="btn tiny ghost" data-a="myRoutine" data-r="${r.id}">Editar</button><button class="btn tiny" data-a="startRoutine" data-r="${r.id}">Empezar</button></span></div>`).join("") || `<p class="muted small">Aún no tienes rutinas.</p>`}
      <button class="btn primary block mt" data-a="myRoutine">${I.plus} Crear rutina</button></div>`
    : `<div class="card"><div class="card-t">Todas tus rutinas</div>${routines.map((r) => `<div class="li row between" style="--rc:${routineColor(routines, r.id)}"><span><b class="rcn"><i class="rdot"></i>${esc(r.name)}</b><small class="muted"> · ${r.exercises?.length || 0} ejercicios${clientMods(r, plan.week.key, sessions).list.length ? ' · <span class="red">modificada</span>' : ""}</small></span><span class="row gap"><button class="btn tiny ghost" data-a="viewRoutine" data-r="${r.id}">Ver</button><button class="btn tiny" data-a="startRoutine" data-r="${r.id}">Empezar</button></span></div>`).join("") || `<p class="muted small">Tu coach aún no carga tus rutinas.</p>`}</div>`}${monthTrainCard(sessions, routines)}`;
}
// v1.72: calendario del mes con los días entrenados (constancia de un vistazo). Se navega por meses.
let CALM = null;
function monthTrainCard(sessions, routines = []) {
  const fin = sessions.filter((x) => x.status === "fin"), by = {}; for (const x of fin) (by[x.date] ||= []).push(x);
  const m = CALM || ymd().slice(0, 7), [Y, M] = m.split("-").map(Number), first = new Date(Y, M - 1, 1), nd = new Date(Y, M, 0).getDate(), off = (first.getDay() + 6) % 7, today = ymd();
  const cells = [...Array(off).fill('<span></span>'), ...Array.from({ length: nd }, (_, i) => { const d = `${m}-${pad(i + 1)}`, xs = by[d] || []; const cols = [...new Set(xs.map((x) => routineColor(routines, x.routineId)))], bg = cols.length ? `style="--rc:${cols[0]};${cols.length > 1 ? `background:linear-gradient(135deg,${cols[0]} 50%,${cols[1]} 50%)` : ""}"` : "";
    return `<span class="mc ${xs.length ? (xs.some((x) => x.otherGym) ? "og" : "on") : ""} ${d === today ? "td" : ""}" ${bg} ${xs.length ? `data-a="calDay" data-d="${d}" role="button"` : ""} title="${esc(xs.map((x) => x.routineName + (x.otherGym?.name ? " · " + x.otherGym.name : "")).join(", "))}">${i + 1}</span>`; })];
  const n = Object.keys(by).filter((d) => d.startsWith(m)).length, prev = new Date(Y, M - 2, 1), next = new Date(Y, M, 1), key = (dt) => `${dt.getFullYear()}-${pad(dt.getMonth() + 1)}`;
  return `<div class="card mcal"><div class="row between"><button class="icon-btn" data-a="calM" data-m="${key(prev)}">‹</button><div class="center"><b>${MESES[M - 1]} ${Y}</b><div class="muted small">${n} día${n === 1 ? "" : "s"} entrenado${n === 1 ? "" : "s"}</div></div><button class="icon-btn" data-a="calM" data-m="${key(next)}" ${key(next) > ymd().slice(0, 7) ? "disabled" : ""}>›</button></div>
  <div class="mgrid">${["L", "M", "M", "J", "V", "S", "D"].map((d) => `<small>${d}</small>`).join("")}${cells.join("")}</div><div class="legend-mini">${routines.map((r) => `<span class="lgr"><i class="rdot" style="--rc:${routineColor(routines, r.id)}"></i>${esc(r.name)}</span>`).join("")}<span>◐ otro gimnasio</span></div><p class="muted small center" style="margin:6px 0 0">Toca un día entrenado para ver todo lo que anotaste</p></div>`;
}
const MESES = ["Enero", "Febrero", "Marzo", "Abril", "Mayo", "Junio", "Julio", "Agosto", "Septiembre", "Octubre", "Noviembre", "Diciembre"];
act("calM", (el) => { CALM = el.dataset.m; refresh(); });
// v1.80 (Joaquín): tocar un día del calendario abre lo que anotó ese día (series, notas, comentario, encuesta, orden). Si entrenó dos veces, elige cuál.
act("calDay", async (el) => {
  const d = el.dataset.d, xs = (await getSessions(S.cid)).filter((x) => x.status === "fin" && x.date === d).sort((a, b) => (a.startedAt || 0) - (b.startedAt || 0));
  if (!xs.length) return; if (xs.length === 1) { S.session = null; return go("resumen/" + xs[0].id); }
  sheet(fmtDate(d, true), xs.map((x) => `<a class="li row between" href="#resumen/${x.id}" data-a="closeSheet"><b>${esc(x.routineName)}</b><span class="muted small">${x.otherGym?.name ? esc(x.otherGym.name) + " · " : ""}Ver ›</span></a>`).join(""));
});
// Rotación (ej. Fullbody A/B sin días fijos): qué le toca la próxima vez y la regla de descanso
function rotCard(plan, today) {
  const R = S.client.rotation || {}, gap = +R.minRest || 1, left = plan.total - plan.doneCount;
  const sugDays = R.everyOther ? "" : (R.days || []).map(Number).sort((a, b) => ((a + 6) % 7) - ((b + 6) % 7)).map((d) => D3[d]).join(", ");
  const nextSlot = plan.slots.find((x) => !x.rest && (x.status === "hoy" || x.status === "proximo"));
  const canToday = plan.slots.some((x) => x.date === today && (x.status === "hoy" || x.freeToday));
  return `<div class="card rotnext"><div class="row between"><div><small class="muted">${left > 0 ? "Próximo entrenamiento" : "Semana completa ✓ · el próximo"}</small><div class="big2">${esc(plan.next?.name || "")}</div>
    <small class="muted">${left > 0 ? (nextSlot ? (nextSlot.date === today ? "Te toca hoy" : `Sugerido: ${fmtDate(nextSlot.date, true)}`) : "") : nextSlot ? `Ya cumpliste tu objetivo. Si quieres entrenar más: ${nextSlot.date === today ? "hoy" : fmtDate(nextSlot.date, true)} (opcional)` : "La próxima semana sigues con esta"}</small></div>
    ${canToday && plan.next && !plan.slots.some((x) => x.date === today && x.status === "hecho") ? `<button class="btn primary small" data-a="startRoutine" data-r="${plan.next.rid}">Empezar</button>` : ""}</div>
    <p class="small muted mt">${R.everyOther ? `Alternas tus rutinas en orden: te toca la contraria de la última que hiciste. Tu objetivo es entrenar <b>al menos ${plan.total} veces por semana</b>, idealmente día por medio. Puedes hacer más: los días marcados “Opcional” también sirven. Si te saltas un día, la sugerencia se corre sola.` : `Alternas tus rutinas en orden: te toca la contraria de la última que hiciste. ${plan.total} por semana${sugDays ? `, idealmente ${sugDays}` : ""}, con al menos ${gap} día${gap > 1 ? "s" : ""} de descanso entre entrenamientos. Si te saltas un día, los que quedan se corren solos.`}</p>
    ${plan.missing ? `<p class="small red">Te ${plan.missing > 1 ? "faltan" : "falta"} ${plan.missing} entrenamiento${plan.missing > 1 ? "s" : ""} y ya no alcanzan los días con descanso entremedio. Habla con tu coach.</p>` : ""}</div>`;
}
// ---------- Solo nutrición: el cliente arma sus propias rutinas → js/ownroutine.js (v1.74.0)
// Biserie (v1.65): e.pair = se hace seguido con el siguiente; el descanso va después de los dos
const pairTag = (L, k) => (L[k]?.pair && L[k + 1] ? ` <span class="badge pair">Biserie con ${esc(L[k + 1].name)}</span>` : k && L[k - 1]?.pair ? ` <span class="badge pair">Biserie con ${esc(L[k - 1].name)}</span>` : "");
const pairHint = (L, k) => (L[k]?.pair && L[k + 1] ? `<div class="pairhint">Biserie: haz esta serie y pasa directo a <b>${esc(L[k + 1].name)}</b>, sin descanso. Descansa después de los dos.</div>` : k && L[k - 1]?.pair ? `<div class="pairhint">Biserie con <b>${esc(L[k - 1].name)}</b>: ahora sí descansa antes de la siguiente ronda.</div>` : "");
// Ajustes de esta semana de un ejercicio (v1.63)
const chgHtml = (l) => (l?.length ? `<div class="chgnote"><b>Ajuste de esta semana</b>${l.map((t) => `<span>${esc(exg(t))}</span>`).join("")}</div>` : "");
// Ver la rutina sin empezarla: ejercicios, series, reps, RIR e indicaciones
act("viewRoutine", async (el) => {
  const r0 = (await getRoutines(S.cid)).find((x) => x.id === el.dataset.r); if (!r0) return;
  const sessions = await getSessions(S.cid), r = routineFor(r0, weekInfo(S.client, ymd()).key, sessions), last = sessions.filter((x) => x.routineId === r.id && x.status === "fin").sort((a, b) => b.startedAt - a.startedAt)[0];
  const mods = clientMods(r, weekInfo(S.client, ymd()).key, sessions), mids = mods.ids, MX = exModMap(r, mods);
  sheet(r.name, `${r.note ? `<div class="coachnote rnote"><b>Tu coach:</b> ${esc(r.note)}</div>` : ""}${MX.removed.length ? `<div class="chgnote">Se quitó de esta rutina: ${MX.removed.map(esc).join(", ")}</div>` : ""}${(r.exercises || []).map((e, k) => {
    const lx = lastEx(sessions, { id: "", startedAt: Infinity, routineId: r.id, exercises: (r.exercises || []).map((x) => ({ exId: x.id })) }, { exId: e.id, name: e.name })?.ex, done = (lx?.sets || []).filter((x) => x.w !== "" || x.r !== "");
    return `<div class="rvx" style="--exc:${exColor(k)}"><b>${k + 1}. ${esc(exg(e.name))}</b>${pairTag(r.exercises, k)}${mids.has(e.id) ? ' <span class="badge r">Modificado</span>' : ""}${(() => { const l = limitsFor(S.client, e.name, S.lib || []); return l.length ? ` <span class="badge y">🩹 ${LIMIT_MODE[l[0].mode]}</span>` : ""; })()}${e.weekNote || e.weekVideo?.url ? ` <span class="badge cmt">${e.weekVideo?.url ? "🎥" : "💬"} ${e.weekVideo?.url && !e.weekNote ? "Video" : "Comentario"} de Joacoach</span>` : ""}
    <div class="small">${(e.sets || []).map((t, j) => `<span class="rvset">S${j + 1}: ${planTxt(t)}</span>`).join("") || '<span class="muted">Series libres</span>'}${tempoTxt(e.tempo) ? `<span class="rvset rvtempo" title="Segundos: bajada-pausa-subida${tempoTxt(e.tempo).split("-").length > 3 ? "-pausa" : ""}">Tempo <b>${esc(tempoTxt(e.tempo))}</b></span>` : ""}</div>
    ${chgHtml(MX.map[e.id])}
    ${(() => { const vt = has("train_videos") ? videoTag(exVideoUrl(e.name, e.video), e.name) : ""; return e.notes || vt ? `<details class="rvtips"><summary>Tips de ejecución${vt ? " · 🎥 Video" : ""}</summary>${vt}${e.notes ? `<ul class="tiplist small">${exg(String(e.notes)).split(/\n|•/).map((x) => x.trim()).filter(Boolean).map((x) => `<li>${esc(x)}</li>`).join("")}</ul>` : ""}</details>` : ""; })()}
    ${done.length ? `<div class="muted small">Última vez: ${done.map((x) => `${x.w || "–"}×${x.r || "–"}`).join(" · ")}</div>` : ""}</div>`;
  }).join("") || `<p class="muted">Esta rutina aún no tiene ejercicios.</p>`}
  <button class="btn primary big" data-a="startRoutine" data-r="${r.id}">Empezar esta rutina</button>`);
});
// v1.103.5: un doble toque en "Empezar" creaba dos sesiones (una quedaba "en curso" para siempre)
let starting = false;
act("startRoutine", async (el) => {
  if (starting) return; starting = true;
  try { await startRoutine(el); } finally { starting = false; }
});
async function startRoutine(el) {
  closeSheet();
  const sessions = await getSessions(S.cid);
  const cur = sessions.find((s) => s.status === "curso");
  if (cur && !(await confirmBox(`Tienes "${cur.routineName}" en curso. ¿Empezar otra igual?`, "Empezar otra"))) return go("sesion/" + cur.id);
  const r = (await getRoutines(S.cid)).find((x) => x.id === el.dataset.r);
  // v1.69: antes de empezar, ¿dónde entrena hoy? En otro gimnasio la sesión no cuenta para el progreso (salvo lo que el coach rescate)
  const where = await gymAsk(sessions); if (!where) return;
  const s = newSession(S.client, r, undefined, sessions);
  if (where.other) s.otherGym = { name: where.name || "", keep: [], by: "cliente" };
  else if (where.home) s.gym = where.home;
  await db.set(`${P()}/sessions/${s.id}`, s);
  S.session = s; S.exIdx = 0; go("sesion/" + s.id);
}

// v1.78.0 (Joaquín): queda registro de cada gimnasio donde entrena (nombre y sede). Al volver a uno, la "última vez" muestra
// los pesos que hizo AHÍ (ver lastEx en data.js). El de siempre puede tener nombre (settings/gyms.home).
async function gymAsk(sessions) {
  const cfg = (await db.get(`${P()}/settings/gyms`).catch(() => null)) || {};
  let home = cfg.home || "";
  const list = gymList(sessions).filter((g) => !home || gymKey({ otherGym: { name: g.name } }) !== gymKey({ otherGym: { name: home } }));
  return new Promise((res) => {
    let done = false; const fin = (v) => { if (!done) { done = true; res(v); } };
    const homeTxt = () => `En mi gimnasio de siempre${home ? `<small>${esc(home)}</small>` : ""}`;
    const b = sheet("¿Dónde entrenas hoy?", `<button class="btn primary big block gymb" id="gaSame">${homeTxt()}</button>
      <button class="lnk small" id="gaHomeE">✎ ${home ? "Cambiar el nombre de tu gimnasio de siempre" : "Ponle nombre a tu gimnasio de siempre"}</button>
      <div id="gaHomeBox" hidden class="row gap mt"><input id="gaHome" value="${esc(home)}" placeholder="Ej: Gimnasio Príncipe de Gales"><button class="btn" id="gaHomeOk">Guardar</button></div>
      ${list.length ? `<div class="card-t mt">Otros gimnasios donde has entrenado</div>${list.map((g, k) => `<button class="btn big block gymb mt-s" data-k="${k}">🏋️ ${esc(g.name)}<small>Última vez: ${fmtDate(g.date)} · ${g.n} ${g.n === 1 ? "entrenamiento" : "entrenamientos"}</small></button>`).join("")}` : ""}
      <button class="btn big block mt" id="gaOther">＋ En otro gimnasio</button>
      <div id="gaBox" hidden><label>¿Qué gimnasio y sede?<input id="gaName" list="gaL" placeholder="Ej: Smart Fit Los Dominicos"></label><datalist id="gaL">${list.map((g) => `<option value="${esc(g.name)}">`).join("")}</datalist>
      <p class="muted small">Las máquinas cambian de un gimnasio a otro: esta sesión no se compara con las de tu gimnasio de siempre. Queda guardada con este nombre, y la próxima vez que entrenes ahí vas a ver los pesos que hiciste en ese lugar.</p><button class="btn primary block" id="gaGo">Empezar</button></div>`, { onClose: () => fin(null) });
    b.querySelector("#gaSame").onclick = () => { fin({ other: false, home }); closeSheet(); };
    b.querySelector("#gaHomeE").onclick = () => { b.querySelector("#gaHomeBox").hidden = false; b.querySelector("#gaHome").focus(); };
    b.querySelector("#gaHomeOk").onclick = () => { home = b.querySelector("#gaHome").value.trim(); db.set(`${P()}/settings/gyms`, { home }); b.querySelector("#gaSame").innerHTML = homeTxt(); b.querySelector("#gaHomeBox").hidden = true; b.querySelector("#gaHomeE").textContent = "✎ Cambiar el nombre de tu gimnasio de siempre"; toast("Listo ✓"); };
    b.querySelectorAll("[data-k]").forEach((x) => (x.onclick = () => { fin({ other: true, name: list[+x.dataset.k].name }); closeSheet(); }));
    b.querySelector("#gaOther").onclick = () => { b.querySelector("#gaBox").hidden = false; b.querySelector("#gaName").focus(); };
    b.querySelector("#gaGo").onclick = () => {
      let name = b.querySelector("#gaName").value.trim();
      if (home && name && gymKey({ otherGym: { name } }) === gymKey({ otherGym: { name: home } })) { fin({ other: false, home }); return closeSheet(); } // escribió el de siempre
      const same = list.find((g) => gymKey({ otherGym: { name: g.name } }) === gymKey({ otherGym: { name } })); if (same) name = same.name; // misma escritura que la vez anterior
      fin({ other: true, name }); closeSheet();
    };
  });
}
// ================================================================ SESIÓN
let prev = null;
async function loadSession(id) {
  if (S.session?.id !== id) { S.session = await db.get(`${P()}/sessions/${id}`); S.exIdx = 0; if (S.session) { S.session.id = id; try { const p = JSON.parse(LS.get("sessPos") || "{}"); if (p.id === id) S.exIdx = p.i; } catch {} } } // v1.134: vuelve al ejercicio en que iba
  const sessions = await getSessions(S.cid);
  S.allSess = sessions; prev = S.session ? prevFor(sessions, S.session) : null;
  return S.session;
}
const save = () => db.set(`${P()}/sessions/${S.session.id}`, S.session, false);
const timeSince = (t) => { const s = Math.floor((Date.now() - t) / 1000); return `${Math.floor(s / 3600)}:${pad(Math.floor((s % 3600) / 60))}:${pad(s % 60)}`; };

export async function sessionView(id) {
  const s = await loadSession(id); if (!s) return `${head("Sesión", "entreno")}<p class="pad muted">No se encontró la sesión.</p>`;
  if (s.status === "fin" && EDIT !== id) { go("resumen/" + id); return ""; }
  const editing = s.status === "fin";
  document.getElementById("app")?.classList.add("in-session");
  const i = Math.min(S.exIdx || 0, s.exercises.length - 1), ex = s.exercises[i];
  S.exIdx = i; if (!editing) LS.set("sessPos", JSON.stringify({ id: s.id, i }));
  const exNote = (await db.get(`${P()}/exnotes/${ex.exId}`)) || {};
  if (!S.lib) S.lib = (await db.get("library/exercises").catch(() => null))?.items || [];
  const lims = limitsFor(S.client, ex.name, S.lib);
  const hasTips = exVideoUrl(ex.name, ex.video) || ex.notes || sosOptions(ex).length || exNote.text || exNote.photos?.length;
  return `<header class="ch sess"><a href="${editing ? "#resumen/" + s.id : "#entreno"}" ${editing ? 'data-a="editDone"' : ""} class="icon-btn">${I.back}</a><div class="sess-t"><h2>${esc(s.routineName)}</h2><small>Ejercicio ${i + 1} de ${s.exercises.length}</small></div><span class="row">${editing ? `<span class="badge y">Editando · ${fmtDate(s.date)}</span>` : `<span class="clock" id="clock">${timeSince(s.startedAt)}</span>`}${helpBtn("sesion")}${editing ? `<button class="btn tiny primary" data-a="editDone">Guardar cambios</button>` : `<button class="btn tiny primary" data-a="finishAsk">Terminar</button>`}</span></header>
  ${s.coachNote && i === 0 ? `<div class="coachnote rnote"><b>Tu coach para hoy:</b> ${esc(s.coachNote)}</div>` : ""}
  ${i === 0 ? lastOrderCard(S.allSess || [], s) : ""}
  <div class="extabs">${s.exercises.map((e, k) => { const done = e.sets.length && e.sets.every((x) => x.done); return `<button class="${k === i ? "on" : ""} ${done ? "done" : ""} ${e.extra ? "extra" : ""} ${e.changed ? "chg" : ""}" style="--exc:${exCol(s.exercises, k)}" data-a="exGo" data-i="${k}" title="${e.extra ? "Ejercicio extra (fuera de tu rutina)" : ""}">${e.extra ? "+" : exNum(s.exercises, k)}</button>`; }).join("")}</div>
  ${exDoneHtml(s, i)}
  <div class="card ex ${ex.extra ? "extra" : ""}" style="--exc:${exCol(s.exercises, i)}">
    <h3 class="ex-name">${esc(exg(ex.name))}</h3>
    <div class="exbadges">${ex.changed ? '<span class="badge r">Modificado</span>' : ""}${ex.extra ? '<span class="badge b">Extra · fuera de la rutina</span>' : ""}${ex.alt ? '<span class="badge b">Alternado</span>' : ""}${pairTag(s.exercises, i)}${ex.replaced ? `<span class="badge y">SOS · en vez de ${esc(exg(ex.replacedFrom))}</span>` : ""}${planBadges(ex)}</div>
    <div class="extools">${ex.extra ? "" : `<button class="btn tiny ghost" data-a="exTrend" title="Tu progreso en este ejercicio">📈 Progreso</button>${has("train_self") ? "" : `<button class="btn tiny ghost sosb" data-a="sosOpen">${I.swap} Reemplazos SOS</button>`}`}<button class="btn tiny ${ex.sides ? "primary" : "ghost"}" data-a="toggleSides" title="Anotar cada lado por separado">Izq / Der</button></div>
    ${orderNote(S.allSess || [], s, i)}
    ${lims.map((l) => `<div class="limwarn ${l.mode}">🩹 <b>${l.mode === "evitar" ? "Joacoach te pidió evitar este ejercicio" : "Hazlo con precaución"}</b>${l.title ? ` · ${esc(l.title)}` : ""}${l.notes ? `<br>${esc(l.notes)}` : ""}${l.mode === "evitar" && !ex.extra ? `<br><button class="btn tiny" data-a="sosOpen">Ver reemplazos</button>` : ""}</div>`).join("")}
    ${ex.weekNote || ex.weekVideo?.url ? `<div class="cbub"><span class="cav">JR</span><div><small>Tu coach te comentó</small>${ex.weekNote ? esc(ex.weekNote) : ""}${ex.weekVideo?.url ? `${ex.weekNote ? "<br>" : ""}<button class="btn tiny mt-s" data-a="exCoachVid">🎥 Ver video de Joacoach</button>` : ""}</div></div>` : ""}
    ${vtipsHtml(ex)}
    ${setupHtml(exNote)}
    ${!has("train_targets") && !has("train_self") ? `<div class="goal"><small>Registra el peso y las repeticiones de cada serie</small></div>` : ex.target.length ? `${chgHtml(ex.chg)}${pairHint(s.exercises, i)}${planTable(ex)}` : `<div class="goal"><small>Series libres</small></div>`}
    <div class="sets"><div class="sh"><span>Serie</span><span>Peso kg</span><span>Reps</span><span>RIR</span>${has("train_tech") ? "<span>Técnica</span>" : ""}</div>
    ${ex.sets.map((st, j) => setRow(ex, i, j)).join("")}</div>
    <div class="row gap"><button class="btn tiny" data-a="addSet">${I.plus} Serie</button>${ex.extra ? "" : `<button class="btn tiny ghost" data-a="warmOpen">Aproximación</button>`}${ex.sets.length > (ex.target.length || 0) ? `<button class="btn tiny ghost" data-a="delSet">Quitar serie</button>` : ""}<span class="grow"></span>${has("train_tech") ? '<span class="muted small">Técnica vs. semana pasada</span>' : ""}</div>
    ${has("train_setvideo") ? `<div class="vidrem">🎥 Recuerda mandarle a tu coach el video de tu ejecución por WhatsApp, para asegurarte de que estás cumpliendo con la técnica e intensidad programada.</div>` : ""}
    <div id="sug-${i}">${sugHtml(ex)}</div>
    ${painHtml(ex)}
  </div>
  ${exNextHtml(s, i)}
  <div class="row gap pad-x"><button class="btn ghost small grow" data-a="addExtra">${I.plus} Ejercicio extra</button><button class="btn ghost small grow" data-a="sessComment">${I.note} Comentario${s.comment ? " ●" : ""}</button></div>
  <div class="sessbar"><button class="btn" data-a="exGo" data-i="${i - 1}" ${i === 0 ? "disabled" : ""}>${I.back} Anterior</button>
    <button class="rest-btn ${S.rest ? (S.rest.fired ? "over" : "running") : ""}" data-a="${S.rest ? "restStop" : "restStart"}">${I.timer}<span id="restT">${S.rest ? fmtRest() : "Descanso " + fmtSec(restSec())}</span></button>
    <button class="btn" data-a="exGo" data-i="${i + 1}" ${i >= s.exercises.length - 1 ? "disabled" : ""}>Siguiente ${I.chev}</button></div>`;
}
// ---------- v1.109.0 · Diseño de la sesión según la propuesta Carbón que eligió Joaquín: ejercicios hechos arriba en una línea,
// la tarjeta del ejercicio con su plan en etiquetas, una tabla "Hoy toca · La última vez" con el peso sugerido, las series en
// cuadros grandes, y abajo "Lo que sigue". Se mantiene todo lo de antes: técnica y RIR por serie, lados, notas, aproximación, SOS.
const allSame = (L, k) => L.length && L.every((t) => String(t[k] ?? "") === String(L[0][k] ?? "")) ? L[0][k] : null;
function planBadges(ex, plain = false) {
  const T = ex.sides ? ex.target.filter((_, k) => k % 2 === 0) : ex.target, out = [];
  if (T.length) out.push(`${T.length} ${T.length === 1 ? "serie" : "series"}${ex.sides ? " por lado" : ""}`);
  const r = allSame(T, "reps"), ri = allSame(T, "rir");
  if (r) out.push(`${esc(r)} reps`); if (ri != null && ri !== "") out.push(ri === "F" ? "al fallo" : `RIR ${ri}`);
  const tp = tempoTxt(ex.tempo); if (tp) out.push(`Tempo ${esc(tp)}`);
  if (ex.rest) out.push(`Descanso ${Math.floor(ex.rest / 60)}:${String(ex.rest % 60).padStart(2, "0")}`);
  return plain ? out.join(" · ") : out.map((x) => `<span class="badge">${x}</span>`).join("");
}
function planTable(ex) {
  const ri = refInfo(prev, ex.exId), step = ex.sides ? 2 : 1, rows = [];
  // v1.128.0: rutina nueva con un ejercicio que ya hacía en el bloque anterior → no se muestra el peso de antes, sino uno sugerido desde ese
  const T1 = ex.sides ? ex.target.filter((_, k) => k % 2 === 0) : ex.target, S1 = S.session;
  const before = !ri?.sets?.length && !S1?.otherGym ? sugFor((S.allSess || []).filter((x) => x.id !== S1?.id && (x.startedAt || 0) < (S1?.startedAt || Infinity)), { id: ex.exId, name: ex.name, ...(ex.replaced ? {} : { libId: ex.libId, aka: ex.aka }), sets: T1 }) : null;
  for (let j = 0; j < ex.target.length; j += step) {
    const t = ex.target[j] || {}, ref = refSet(prev, ex.exId, j), ref2 = ex.sides ? refSet(prev, ex.exId, j + 1) : null;
    const rf = (x) => x && (x.w !== "" || x.r !== "") ? `<b>${esc(kgTxt(x.w) || "–")} × ${x.r || "–"}</b>${x.rir !== "" && x.rir != null ? ` · ${x.rir === "F" ? "fallo" : "RIR " + x.rir}` : ""}${x.tech ? ` <span class="tc ${x.tech}">${x.tech === "peor" ? "↓" : x.tech === "mejor" ? "↑" : "="}</span>` : ""}` : "";
    const last = ex.sides ? [ref ? `I ${rf(ref)}` : "", ref2 ? `D ${rf(ref2)}` : ""].filter(Boolean).join("<br>") : rf(ref);
    const cw = t.w != null && t.w !== "" ? t.w : ex.wSug;
    let sug = "";
    if (cw != null && cw !== "") sug = `<span class="sugc">🎯 ${esc(kgTxt(cw))}${/^[\d.,]+$/.test(String(cw)) ? " kg" : ""} <small>tu coach</small></span>`;
    else if (has("train_suggest") && !ref && before) { const k = before.kg[ex.sides ? j / 2 : j]; if (k !== "" && k != null) sug = `<span class="sugc">🎯 ${esc(kgTxt(k))} kg <small>IMA</small></span>`; }
    else if (has("train_suggest") && ref) { const hn = nextHint(ref, t); if (hn) sug = `<span class="sugc ima">${esc(hn.t)} <small>IMA</small></span>`; }
    rows.push(`<div class="pt-r"><span class="pt-s">${ex.sides ? `Serie ${j / 2 + 1}` : `Serie ${j + 1}`}</span><span class="pt-h">${esc(t.reps || "–")} reps${t.rir !== "" && t.rir != null ? ` · ${t.rir === "F" ? "al fallo" : "RIR " + t.rir}` : ""}${sug ? `<br>${sug}` : ""}</span><span class="pt-l">${last || `<span class="muted">${before ? "primera vez en este bloque" : "primera vez"}</span>`}</span></div>`);
  }
  const tp = tempoTxt(ex.tempo);
  return `<div class="plant"><div class="pt-r pt-hd"><span></span><span>HOY TOCA${ex.sides ? " · cada lado" : ""}</span><span>LA ÚLTIMA VEZ${ri?.date ? ` · ${fmtDate(ri.date).toUpperCase()}` : ""}${ri?.gym ? ` · ${esc(ri.gym)}` : ""}</span></div>${rows.join("")}${tp ? `<div class="pt-f">Tempo ${esc(tp)} = bajada-pausa-subida${tp.split("-").length > 3 ? "-pausa" : ""} (segundos)</div>` : ""}</div>`;
}
const setsTxt = (e) => e.sets.filter((x) => x.w !== "" || x.r !== "").map((x) => `${kgTxt(x.w) || "–"}×${x.r || "–"}${x.rir !== "" && x.rir != null ? ` ${x.rir === "F" ? "F" : "RIR " + x.rir}` : ""}`).join(" · ");
function exDoneHtml(s, i) {
  const L = s.exercises.map((e, k) => ({ e, k })).filter(({ e, k }) => k < i && e.sets.length && e.sets.every((x) => x.done));
  return L.length ? `<div class="exdone">${L.map(({ e, k }) => `<button class="exd-r" data-a="exGo" data-i="${k}"><span class="exd-c">${I.check || "✓"}</span><span class="exd-b"><b>${esc(exg(e.name))}</b><small>${esc(setsTxt(e))}</small></span>${s.exercises[k].sets.some((x, j) => prOf(s, e, j)) ? `<span class="exd-pr">🏆 Récord</span>` : ""}</button>`).join("")}</div>` : "";
}
function exNextHtml(s, i) {
  const L = s.exercises.map((e, k) => ({ e, k })).filter(({ e, k }) => k > i && !(e.sets.length && e.sets.every((x) => x.done)));
  if (!L.length) return "";
  return `<div class="card nextl"><div class="card-t">Lo que sigue</div>${L.map(({ e, k }) => `<button class="nx-r" data-a="exGo" data-i="${k}" style="--exc:${exCol(s.exercises, k)}"><span class="nx-n">${e.extra ? "+" : exNum(s.exercises, k)}</span><span class="nx-b"><b>${esc(exg(e.name))}</b><small>${planBadges(e, true)}</small></span>${e.weekNote ? `<span class="nx-c" title="Tu coach te dejó un comentario">💬</span>` : ""}${I.chev}</button>`).join("")}</div>`;
}
// v1.107.0 (Joaquín): "Video y tips de ejecución" en un solo desplegable (el video arriba y los tips abajo), y aparte "Tu setup",
// grande, para que siempre lo pueda replicar igual (asiento, agarre, máquina). Los tips son del coach; el setup es de cada persona.
function vtipsHtml(ex) {
  const vu = has("train_videos") ? exVideoUrl(ex.name, ex.video) : "", vt = vu ? videoTag(vu, ex.name) : "", e = vu && !vt ? embedUrl(vu) : "";
  const tips = exg(String(ex.notes || "")).split(/\n|•|·/).map((x) => x.replace(/^[-*\d.)\s]+/, "").trim()).filter(Boolean);
  if (!vu && !tips.length) return "";
  const sub = [vu ? "Video de tu coach" : "", tips.length ? `${tips.length} tip${tips.length === 1 ? "" : "s"}` : ""].filter(Boolean).join(" · ");
  return `<details class="vtips" data-mid="vt-${esc(ex.exId || ex.name)}"><summary><span class="vplay"><svg viewBox="0 0 24 24"><path d="M7 4.5v15l12-7.5z" fill="#0a0a0b"/></svg></span><span class="vt"><b>Video y tips de ejecución</b><small>${sub}</small></span><span class="chev">${I.chev}</span></summary>
  <div class="vbody">${vt || (e ? `<div class="video"><iframe src="${e}" allowfullscreen></iframe></div>` : vu ? `<a class="btn primary block" target="_blank" href="${esc(vu)}">${I.play} Ver video</a>` : "")}
  ${tips.length ? `<div class="card-t mt">Tips de tu coach</div><ul class="tiplist">${tips.map((t) => `<li>${esc(t)}</li>`).join("")}</ul>` : ""}</div></details>`;
}
const setupHtml = (n) => n.text || n.photos?.length
  ? `<div class="setupbox"><div class="row"><b>${I.gear}Tu setup</b><button class="btn tiny ghost" data-a="setupEdit">Editar</button></div>${n.text ? `<div class="stxt">${esc(n.text)}</div>` : ""}${n.photos?.length ? `<div class="thumbs">${n.photos.map((p, k) => `<img src="${p}" data-zoom alt="Foto de tu setup ${k + 1}">`).join("")}</div>` : ""}</div>`
  : `<div class="setupbox empty" data-a="setupEdit" role="button" tabindex="0">${I.gear} <b>Anota tu setup</b> · asiento, apoyos, agarre, máquina… para hacerlo siempre igual</div>`;
act("setupEdit", async () => {
  const n = (await db.get(`${P()}/exnotes/${cur().exId}`)) || {};
  sheet("Tu setup · " + cur().name, `<p class="muted small">Altura del asiento, apoyos, agarre, distancia a la polea… Queda guardado y lo ves cada vez que hagas este ejercicio.</p>
  <textarea id="suT" rows="3" placeholder="Ej: asiento 3, respaldo 5, a 10 cm de la polea">${esc(n.text || "")}</textarea>
  <div class="thumbs">${(n.photos || []).map((p, k) => `<span class="thw"><img src="${p}" data-zoom alt="Foto ${k + 1}"><button class="thx" data-a="setupPhotoDel" data-k="${k}" aria-label="Eliminar foto">✕</button></span>`).join("")}<label class="padd">＋<input type="file" accept="image/*" hidden data-a-change="setupPhoto"></label></div>
  <button class="btn primary block mt" data-a="setupSave">Guardar</button>`);
});
// ¿Sentiste dolor o molestia? Sí → se despliega cuánto y dónde, y le llega al coach (pains). ex.painAns: "no" | "si" | "sent"
function painHtml(ex) {
  if (ex.extra) return "";
  const a = ex.painAns || "";
  return `<div class="painq"><span>¿Sentiste dolor o molestia?</span><button class="chip ${a === "no" ? "on" : ""}" data-a="painAns" data-v="no">No</button><button class="chip ${a === "si" || a === "sent" ? "on r" : ""}" data-a="painAns" data-v="si">Sí</button></div>
  ${a === "si" ? `<div class="painbox"><label>¿Cuánto?</label><div class="chips" id="painLv">${[["leve", "Leve"], ["moderada", "Moderada"], ["fuerte", "Fuerte"]].map(([v, t]) => `<button class="chip" data-a="painLv" data-v="${v}">${t}</button>`).join("")}</div>
  <label>¿Dónde y en qué parte del movimiento?<textarea id="painN" rows="2" placeholder="Ej: hombro derecho al bajar"></textarea></label><button class="btn primary block" data-a="painSend">Avisar a tu coach</button></div>` : a === "sent" ? `<p class="small muted">✓ Tu coach ya sabe que te molestó.</p>` : ""}`;
}
act("painAns", (el) => { const ex = cur(); if (ex.painAns === "sent" && el.dataset.v === "si") return; ex.painAns = el.dataset.v; save(); refresh(); });
// Rango de repeticiones del plan ("8-10", "8 a 10", "8–10", "10")
const repRange = (r) => { const m = String(r || "").match(/(\d+)\s*(?:-|–|a|al)\s*(\d+)/); if (m) return [+m[1], +m[2]]; const n = parseInt(r); return n ? [n, n] : null; };
const rirN = (v) => (v === "F" ? -1 : v === "" || v == null ? null : +v);
// v1.107.0 (Joaquín): si una serie queda bajo el rango del plan, aviso en rojo. Pero si la serie anterior se hizo con MENOS reserva de la
// que pedía el plan (ej. RIR 0 o fallo cuando tocaba RIR 1), el problema no es el peso: se recuerda guardar esa rep en la serie anterior.
function rangeWarn(ex, j) {
  if (!has("train_targets") || ex.sides) return "";
  const st = ex.sets[j], t = ex.target[j] || {}, rg = repRange(t.reps);
  if (!rg || st.r === "" || st.w === "" || +st.r >= rg[0]) return "";
  const p = j > 0 ? ex.sets[j - 1] : null, pt = j > 0 ? ex.target[j - 1] || {} : null;
  const pr = p ? rirN(p.rir) : null, ptr = pt ? rirN(pt.rir) : null;
  if (p && pr != null && ptr != null && pr < ptr) return `<div class="rangew y">Bajo el rango (${rg[0]}–${rg[1]}): en la serie ${j} te pasaste de intensidad (${p.rir === "F" ? "fallo" : "RIR " + p.rir}; tu plan pedía ${pt.rir === "F" ? "fallo" : "RIR " + pt.rir}). Guarda esa repetición ahí y vas a llegar mejor a esta.</div>`;
  return `<div class="rangew r">Te quedaste bajo el rango (${rg[0]}${rg[1] !== rg[0] ? "–" + rg[1] : ""} reps): la próxima vez baja el peso en esta serie.</div>`;
}
function setRow(ex, i, j) {
  const st = ex.sets[j], ref = refSet(prev, ex.exId, j), t = ex.target[j] || {};
  const grp = ex.sides && j % 2 === 0 ? `<div class="sgrp"><b>Serie ${j / 2 + 1}</b><span id="diff-${i}-${j / 2}">${pairDiff(ex, j / 2)}</span></div>` : "";
  return `${grp}<div class="set ${st.done ? "done" : ""} ${ex.sides ? "sided" : ""} ${rangeWarn(ex, j).includes("rangew r") ? "under" : ""}" id="set-${i}-${j}"><span class="sn">${ex.sides ? `<small class="sidel ${j % 2 ? "d" : "i"}">– ${j % 2 ? "Der." : "Izq."}</small>` : `<b>${j + 1}</b>`}</span>
  <input type="text" inputmode="decimal" step="0.5" value="${st.w}" placeholder="${t.w ?? ref?.w ?? ""}" data-a-change="setVal" data-j="${j}" data-k="w">
  <label class="repbox ${t.reps ? "" : "free"}">${t.reps ? `<span class="rt" title="Reps de tu plan">${esc(t.reps)}</span>` : ""}<input type="number" inputmode="numeric" value="${st.r}" placeholder="${ref?.r ?? (parseInt(t.reps) || "")}" data-a-change="setVal" data-j="${j}" data-k="r"></label>
  <button class="rirb ${st.rir === "" ? "" : "rir" + st.rir}" data-a="rirPick" data-j="${j}">${st.rir === "" ? "–" : st.rir}</button>
  ${!has("train_tech") ? "" : `<button class="techb ${st.tech || ""}" data-a="techPick" data-j="${j}">${TECH_L[st.tech || ""]}</button>`}
  <div class="setinfo" id="si-${i}-${j}">${setInfo(ex, j)}</div></div>`;
}
// Récord de una serie (solo series terminadas y que cuentan para el progreso)
const prOf = (s, ex, j) => exCounts(s, ex) ? prCheck(exHistory(S.allSess || [], s, ex), ex, j) : null;
// Diferencia entre lados de una misma serie: se comparan las reps "efectivas" (reps + RIR).
// Ej.: izq. 7 reps RIR 1 (= 8) vs der. 7 reps RIR 7 (= 14) → 6 reps de diferencia, NO están parejos. Hasta 1 rep de diferencia cuenta como parejo.
function pairDiff(ex, p) {
  const a = ex.sets[p * 2], b = ex.sets[p * 2 + 1]; if (!a || !b || a.r === "" || b.r === "") return "";
  const ea = repsEff(a), eb = repsEff(b), dr = eb - ea, dw = a.w !== "" && b.w !== "" ? r1(b.w - a.w) : 0;
  if (!dw && Math.abs(dr) <= 1) return `<span class="g">Lados parejos ✓</span>`;
  const t = a.w !== "" && b.w !== "" ? perfText(b, a).t : `${dr > 0 ? "+" : ""}${dr} reps`;
  return `<span class="${Math.abs(dr) >= 3 || dw ? "y" : "b"}">Derecha vs izquierda: ${t.charAt(0).toLowerCase() + t.slice(1)}</span>`;
}
function setInfo(ex, j) {
  // v1.49: compacto. Una línea gris con la última vez; sugerencia solo si hay algo que cambiar; nota como enlace chico.
  const st = ex.sets[j], ref = refSet(prev, ex.exId, j), ri = refInfo(prev, ex.exId), t = ex.target[j] || {};
  const okRef = ref && (ref.w !== "" || ref.r !== "");
  let h = "";
  const pr = st.done && S.session ? prOf(S.session, ex, j) : null; if (pr) h += `<div class="prtag">🏆 ${esc(pr.t)}</div>`;
  void ri;
  if (okRef) { // la última vez y el peso sugerido están en la tabla "Hoy toca · La última vez" (v1.109.0); aquí queda cómo te fue hoy
    if (st.w !== "" && st.r !== "" && has("train_suggest")) { const pg = setProgress(st, ref); if (pg && pg.k !== "new") h += `<div class="prog ${pg.k}">Hoy: ${esc(pg.t.charAt(0).toLowerCase() + pg.t.slice(1))}</div>`; }
    if (ref.note) h += `<div class="lastnote">Tu nota de la última vez: ${esc(ref.note)}</div>`;
  }
  h += rangeWarn(ex, j);
  if (st.rir === "F" && t.rir !== "F" && t.rir != null && t.rir !== "" && !h.includes("rangew")) h += `<div class="hint">→ Tu plan no pedía fallo: la próxima deja 1 rep en reserva</div>`;
  h += `<button class="notebtn ${st.note ? "on" : ""}" data-a="setNote" data-j="${j}">${st.note ? "✎ " + esc(st.note) : "+ nota"}</button>`;
  return h;
}
function sugHtml(ex) {
  if (!has("train_suggest")) return ""; // p. ej. solo nutrición: sin sugerencias de carga
  let last = null; ex.sets.forEach((s, j) => { if (s.w !== "" && s.r !== "") last = j; });
  if (last == null) return "";
  const sg = suggest(ex, last); if (!sg) return "";
  return sg.last
    ? `<div class="sug ${sg.a}"><b>${sg.text}</b>${sg.items.map((x) => `<span>${x}</span>`).join("")}${sg.why ? `<span class="why">${sg.why}</span>` : ""}</div>`
    : `<div class="sug ${sg.a}"><b>${sg.text}</b>${sg.why ? `<span class="why">${sg.why}</span>` : ""}</div>`;
}
const cur = () => S.session.exercises[S.exIdx || 0];
function updateSet(j) {
  const i = S.exIdx || 0, ex = cur();
  const el = $(`#si-${i}-${j}`); if (el) el.innerHTML = setInfo(ex, j);
  if (ex.sides) { const d = $(`#diff-${i}-${Math.floor(j / 2)}`); if (d) d.innerHTML = pairDiff(ex, Math.floor(j / 2)); }
  const sg = $(`#sug-${i}`); if (sg) sg.innerHTML = sugHtml(ex);
}
act("exGo", (el) => { const n = +el.dataset.i; if (n < 0 || n >= S.session.exercises.length) return; S.exIdx = n; refresh(); });
act("setVal", (el) => { const j = +el.dataset.j, st = cur().sets[j]; st[el.dataset.k] = el.value === "" ? "" : +el.value; st.done = st.w !== "" && st.r !== ""; $(`#set-${S.exIdx || 0}-${j}`)?.classList.toggle("done", st.done); save(); updateSet(j); });
act("techPick", (el) => {
  const j = +el.dataset.j;
  sheet("Técnica · serie " + (j + 1), `<p class="muted small">¿Cómo estuvo tu técnica comparada con la semana pasada?</p><div class="techgrid">${[["mejor", "↑ Mejor"], ["igual", "= Igual"], ["peor", "↓ Peor"], ["", "Sin marcar"]].map(([v, l]) => `<button class="techb ${v}" data-a="techSet2" data-j="${j}" data-v="${v}">${l}</button>`).join("")}</div>`);
});
act("techSet2", (el) => { cur().sets[+el.dataset.j].tech = el.dataset.v; save(); closeSheet(); refresh(); });
act("rirPick", (el) => {
  const j = +el.dataset.j;
  sheet("RIR de la serie " + (j + 1), `<p class="muted small">Repeticiones que te quedaban en reserva. F = llegaste al fallo.</p><div class="rirgrid">${["", "F", 0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((v) => `<button class="rirb ${v === "" ? "" : "rir" + v}" data-a="rirSet" data-j="${j}" data-v="${v}">${v === "" ? "–" : v}</button>`).join("")}</div>`);
});
act("rirSet", (el) => { const j = +el.dataset.j, v = el.dataset.v; cur().sets[j].rir = v === "" ? "" : v === "F" ? "F" : +v; save(); closeSheet(); refresh(); });
act("techSet", (el) => {
  const j = +el.dataset.j, st = cur().sets[j]; st.tech = TECH_NEXT[st.tech || ""];
  el.className = "techb " + st.tech; el.textContent = TECH[st.tech]; save(); updateSet(j);
});
act("setDone", (el) => {
  const j = +el.dataset.j, ex = cur(), st = ex.sets[j];
  if (!st.done && st.w === "" && st.r === "") { const ref = refSet(prev, ex.exId, j); if (!ref) return toast("Anota peso y repeticiones"); st.w = ref.w; st.r = ref.r; }
  st.done = !st.done; save(); refresh();
});
// ---------- Series de aproximación sugeridas (v1.64): a partir del peso de trabajo de la 1ª serie
// (lo anotado hoy, si no el peso sugerido por el coach, si no el de la última vez). 50 % × 8 · 70 % × 5 · 85 % × 3, redondeado al incremento.
const warmSets = (w, inc = 2.5) => { const rd = (v) => Math.round(v / inc) * inc, out = [];
  for (const [p, r] of [[0.5, 8], [0.7, 5], [0.85, 3]]) { const k = rd(w * p); if (k > 0 && k < w && !out.some((x) => x.k === k)) out.push({ p, k, r }); }
  return out; };
const warmHtml = (w, inc) => { const L = w > 0 ? warmSets(w, inc) : [];
  return L.length ? `<div class="warm">${L.map((x, i) => `<div><span class="muted">Aprox. ${i + 1}</span><b>${String(x.k).replace(".", ",")} kg × ${x.r}</b><small class="muted">${Math.round(x.p * 100)} %</small></div>`).join("")}<div class="wk"><span>Serie de trabajo</span><b>${String(w).replace(".", ",")} kg</b></div></div>
    <p class="muted small">Sin llegar a cansarte: descansa ~1 min entre cada una. No se anotan en el registro.</p>` : `<p class="muted small">Anota el peso de tu primera serie para ver la aproximación.</p>`; };
act("warmOpen", () => {
  const ex = cur(), ref = refSet(prev, ex.exId, 0), w = +ex.sets[0]?.w || parseFloat(String(ex.wSug || "").replace(",", ".")) || +ref?.w || 0;
  sheet(`Aproximación · ${exg(ex.name)}`, `<label>Peso de tu primera serie (kg)<input type="text" inputmode="decimal" step="0.5" value="${w || ""}" data-a-input="warmW"></label><div id="warmOut">${warmHtml(w, +ex.inc || 2.5)}</div>`);
});
act("warmW", (el) => { const o = document.getElementById("warmOut"); if (o) o.innerHTML = warmHtml(+el.value || 0, +cur().inc || 2.5); });
act("addSet", () => {
  const ex = cur(), l = ex.sets[ex.sets.length - 1] || {}, mk = (side) => ({ w: l.w ?? "", r: "", rir: "", note: "", tech: "", done: false, ...(side ? { side } : {}) });
  if (ex.sides) ex.sets.push(mk("I"), mk("D")); else ex.sets.push(mk()); save(); refresh();
});
act("delSet", () => { const ex = cur(); ex.sets.splice(-(ex.sides ? 2 : 1)); save(); refresh(); });
act("toggleSides", () => {
  const ex = cur(), blank = () => ({ w: "", r: "", rir: "", note: "", tech: "", done: false });
  if (ex.sides) { ex.sets = ex.sets.filter((_, k) => k % 2 === 0).map(({ side, ...x }) => x); ex.target = ex.target.filter((_, k) => k % 2 === 0).map(({ side, ...x }) => x); ex.sides = false; toast("Series sin separar por lado"); }
  else { ex.sets = splitSides(ex.sets, () => ({ ...blank(), w: "" })); ex.target = splitSides(ex.target); ex.sides = true; toast("Ahora anotas izquierda y derecha"); }
  save(); refresh();
});
act("setNote", (el) => {
  const j = +el.dataset.j, ref = refSet(prev, cur().exId, j);
  sheet(`Nota · serie ${j + 1}`, `${ref?.note ? `<div class="lastnote">📝 <b>Tu nota de la última vez:</b> ${esc(ref.note)}</div>` : ""}<textarea id="sNt" rows="3" placeholder="Ej: primera serie muy liviana">${esc(cur().sets[j].note || "")}</textarea><button class="btn primary big" data-a="setNoteSave" data-j="${j}">Guardar</button>`);
});
act("setNoteSave", (el) => { cur().sets[+el.dataset.j].note = $("#sNt").value; save(); closeSheet(); updateSet(+el.dataset.j); });

// ---------- Video de cada serie (queda guardado en el celular; se envía al coach por WhatsApp)
const vdb = () => new Promise((res, rej) => { const r = indexedDB.open("teamjr-videos", 1); r.onupgradeneeded = () => r.result.createObjectStore("v"); r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); });
const vPut = async (k, blob) => { const d = await vdb(); return new Promise((res, rej) => { const t = d.transaction("v", "readwrite"); blob ? t.objectStore("v").put(blob, k) : t.objectStore("v").delete(k); t.oncomplete = res; t.onerror = () => rej(t.error); }); };
const vGet = async (k) => { try { const d = await vdb(); return await new Promise((res) => { const q = d.transaction("v").objectStore("v").get(k); q.onsuccess = () => res(q.result || null); q.onerror = () => res(null); }); } catch { return null; } };
const vKey = (j) => `${S.session.id}|${S.exIdx || 0}|${j}`;
let vUrl = null;
act("setVideo", async (el) => {
  const j = +el.dataset.j, ex = cur(), st = ex.sets[j], blob = st.vid ? await vGet(vKey(j)) : null;
  if (vUrl) URL.revokeObjectURL(vUrl); vUrl = blob ? URL.createObjectURL(blob) : null;
  const lbl = ex.sides ? `Serie ${Math.floor(j / 2) + 1} ${j % 2 ? "derecha" : "izquierda"}` : `Serie ${j + 1}`;
  sheet(`Video · ${lbl}`, `${vUrl ? `<video class="setvid" src="${vUrl}" controls playsinline></video>
    <button class="btn primary big" data-a="vidShare" data-j="${j}">Enviar a tu coach (WhatsApp)</button>
    <div class="row gap"><label class="btn grow">Cambiar video<input type="file" accept="video/*" hidden data-a-change="vidPick" data-j="${j}"></label><button class="btn ghost grow red" data-a="vidDel" data-j="${j}">Eliminar</button></div>`
  : st.vid ? `<p class="muted small">Este video se grabó en otro celular o se borró de este.</p>` : `<p class="muted small">Graba tu serie (o elígela de la galería) y mándasela a tu coach por WhatsApp desde aquí: se abre el menú de compartir del celular con el video y los datos de la serie.</p>
    <label class="btn primary big">🎥 Grabar o elegir video<input type="file" accept="video/*" hidden data-a-change="vidPick" data-j="${j}"></label>`}
`);
});
act("vidPick", async (el) => {
  const f = el.files[0], j = +el.dataset.j; if (!f) return;
  try { await vPut(vKey(j), f); cur().sets[j].vid = true; save(); toast("Video guardado"); closeSheet(); updateSet(j); $(`[data-a="setVideo"][data-j="${j}"]`)?.click(); }
  catch { toast("No se pudo guardar el video (¿muy pesado?)"); }
});
act("vidLink", (el) => { cur().sets[+el.dataset.j].vlink = el.value.trim(); save(); });
act("vidDel", async (el) => { const j = +el.dataset.j; if (!(await confirmBox("¿Eliminar el video de esta serie?"))) return; await vPut(vKey(j), null); cur().sets[j].vid = false; save(); closeSheet(); updateSet(j); });
act("vidShare", async (el) => {
  const j = +el.dataset.j, ex = cur(), st = ex.sets[j], blob = await vGet(vKey(j)); if (!blob) return;
  const file = new File([blob], `${ex.name} - serie ${j + 1}.mp4`.replace(/[\\/:*?"<>|]/g, ""), { type: blob.type || "video/mp4" });
  const text = `${exg(ex.name)} · ${ex.sides ? `serie ${Math.floor(j / 2) + 1} ${j % 2 ? "der." : "izq."}` : "serie " + (j + 1)}: ${st.w || "–"} kg × ${st.r || "–"}${st.rir !== "" ? " RIR " + st.rir : ""}`;
  try { if (navigator.canShare?.({ files: [file] })) return await navigator.share({ files: [file], text }); } catch (e) { if (e.name === "AbortError") return; }
  toast("Tu celular no permite compartir el video desde aquí; envíalo desde la galería");
});

// Tips de ejecución: video, indicaciones, configuración y reemplazos en un solo lugar
act("tips", async () => {
  const ex = cur(), n = (await db.get(`${P()}/exnotes/${ex.exId}`)) || {}, vu = exVideoUrl(ex.name, ex.video), vt = videoTag(vu, ex.name), e = vt ? null : embedUrl(vu);
  const tips = exg(String(ex.notes || "")).split(/\n|•|·/).map((x) => x.replace(/^[-*\d.)\s]+/, "").trim()).filter(Boolean);
  sheet(exg(ex.name), `<div class="card-t">${I.gear}Tu configuración</div><p class="muted small">Altura del asiento, apoyos, agarre, distancia a la polea… Queda guardado para la próxima vez.</p>
  <textarea id="suT" rows="2" placeholder="Ej: asiento 3, respaldo 5, a 10 cm de la polea">${esc(n.text || "")}</textarea>
  <div class="thumbs">${(n.photos || []).map((p, k) => `<span class="thw"><img src="${p}" data-zoom alt="Foto ${k + 1}"><button class="thx" data-a="setupPhotoDel" data-k="${k}" aria-label="Eliminar foto">✕</button></span>`).join("")}<label class="padd">＋<input type="file" accept="image/*" hidden data-a-change="setupPhoto"></label></div>
  <button class="btn primary block mt" data-a="setupSave">Guardar configuración</button>
  ${!has("train_videos") ? "" : `<div class="card-t mt">${I.play}Ejecución</div>
  ${vt ? vt : e ? `<div class="video"><iframe src="${e}" allowfullscreen></iframe></div>` : vu ? `<a class="btn primary block" target="_blank" href="${esc(vu)}">${I.play} Ver video</a>` : `<p class="muted small">Tu coach aún no carga el video de este ejercicio.</p>`}`}
  <div class="card-t mt">Tips de ejecución</div>
  ${tips.length ? `<ul class="tiplist">${tips.map((t) => `<li>${esc(t)}</li>`).join("")}</ul>` : `<p class="muted small">${has("train_self") ? "Aún no anotas tips para este ejercicio: agrégalos editando tu rutina." : "Tu coach aún no carga los tips de este ejercicio."}</p>`}
  ${(SOSL = sosOptions(ex)).length ? `<div class="card-t mt">${I.swap}Reemplazos SOS</div><p class="muted small">Si la máquina está ocupada o no está disponible:</p>
  ${SOSL.map((a, k) => `<div class="li row between"><b>${esc(a.name)}</b><span class="row gap">${exVideoUrl(a.name, a.video) ? `<a class="btn tiny" target="_blank" href="${esc(exVideoUrl(a.name, a.video))}">Video</a>` : ""}<button class="btn tiny primary" data-a="useAlt" data-k="${k}">Usar</button></span></div>`).join("")}` : ""}`);
});
// ---------- Reemplazo SOS: la rutina no cambia; solo hoy se hace otro ejercicio en su lugar.
// La próxima vez vuelve el original con SU última vez; el reemplazo guarda su propia historia (por nombre).
function sosUsed(ex) {
  const orig = ex.replaced ? ex.replacedFrom : ex.name, seen = new Map();
  for (const x of (S.allSess || []).filter((y) => y.status === "fin").sort((a, b) => (b.startedAt || 0) - (a.startedAt || 0)))
    for (const y of x.exercises || []) if (y.replaced && (y.exId === ex.exId || y.replacedFrom === orig) && !seen.has(y.name.toLowerCase())) seen.set(y.name.toLowerCase(), { name: y.name, date: x.date });
  return [...seen.values()];
}
act("exTrend", () => { const ex = cur(); sheet("Progreso · " + exg(ex.name), exTrendHtml(exTrend(S.allSess || [], S.session.routineId, ex.replaced ? "" : ex.exId, ex.name, ex), ex.name)); });
// v1.88.0 (Joaquín): el cliente solo elige entre los reemplazos que dejó el coach: los marcados en la biblioteca para ese ejercicio
// (lib item `subs`) + los de su rutina (ex.alts). Ya no se escribe un nombre libre (se perdía después).
const nkS = (x) => String(x || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/\s+/g, " ").trim().toLowerCase();
function sosOptions(ex) {
  const lib = S.lib || [], orig = ex.replaced ? ex.replacedFrom : ex.name;
  const it = lib.find((l) => ex.libId && l.id === ex.libId) || lib.find((l) => nkS(l.name) === nkS(orig));
  const L = [...(it?.subs || []).map((id) => lib.find((l) => l.id === id)).filter(Boolean).map((l) => ({ name: l.name, video: l.video || "", tips: l.tips || "" })), ...(ex.alts || [])];
  const seen = new Set(); return L.filter((a) => a.name && nkS(a.name) !== nkS(orig) && !seen.has(nkS(a.name)) && seen.add(nkS(a.name)));
}
act("sosOpen", () => {
  const ex = cur(), opts = sosOptions(ex); SOSL = opts;
  const line = (name, extra, attrs) => `<div class="li row between"><span><b>${esc(exg(name))}</b>${extra ? `<br><small class="muted">${extra}</small>` : ""}</span><button class="btn tiny primary" ${attrs}>${ex.replaced && ex.name === name ? "Usando" : "Usar"}</button></div>`;
  sheet("Reemplazo SOS", `<p class="muted small">Solo para hoy, si <b>${esc(exg(ex.replaced ? ex.replacedFrom : ex.name))}</b> está ocupado o no está disponible. Tu rutina no cambia: la próxima vez vuelve el original con lo que hiciste la última vez que lo hiciste.</p>
  ${ex.replaced ? `<button class="btn block mt" data-a="sosBack">↩ Volver a ${esc(exg(ex.replacedFrom))}</button>` : ""}
  ${(() => { const L = (n) => limitsFor(S.client, n, S.lib || []), last = new Map(sosUsed(ex).map((u) => [nkS(u.name), u.date])); const ok = opts.map((a, k) => ({ a, k, l: L(a.name) })).filter((o) => !o.l.some((l) => l.mode === "evitar"));
    return ok.length ? `<div class="card-t mt">Elige uno de estos</div>${ok.map(({ a, k, l }) => line(a.name, [last.has(nkS(a.name)) ? "Última vez: " + fmtDate(last.get(nkS(a.name))) : "", exVideoUrl(a.name, a.video) ? `<a target="_blank" href="${esc(exVideoUrl(a.name, a.video))}">Ver video</a>` : "", l.length ? "🩹 Con precaución" : ""].filter(Boolean).join(" · "), `data-a="useAlt" data-k="${k}"`)).join("")}`
      : `<p class="note mt">Tu coach todavía no dejó reemplazos para este ejercicio. Si no puedes hacerlo hoy, avísale por WhatsApp y déjalo sin anotar.</p>`; })()}
  <p class="muted small">Tu coach verá que lo reemplazaste.</p>`);
});
function doReplace(a) {
  const ex = cur();
  if (!ex.replaced) { ex.orig = { name: ex.name, video: ex.video || "", notes: ex.notes || "" }; ex.replacedFrom = ex.name; }
  ex.name = a.name; ex.video = a.video || ""; ex.notes = a.tips || ""; ex.replaced = true;
  save(); closeSheet(); toast("Hoy: " + a.name); refresh();
}
act("exCoachVid", () => { const v = cur().weekVideo; if (!v?.url) return; const e = embedUrl(v.url);
  sheet(v.name || "Video de Joacoach", e ? `<div class="video"><iframe src="${e}" allow="autoplay; fullscreen" allowfullscreen></iframe></div>` : `<a class="btn primary block" target="_blank" href="${esc(v.url)}">Abrir video</a>`); });
let SOSL = [];
act("useAlt", (el) => { const a = SOSL[+el.dataset.k]; if (a) doReplace(a); });
act("useAltName", (el) => doReplace({ name: el.dataset.n }));
// v1.69: "Este ejercicio me molestó" → le llega al coach (campana y Entrenamiento → Lesiones y limitaciones)
act("painOpen", () => {
  const ex = cur();
  sheet("¿Te molestó " + exg(ex.name) + "?", `<p class="muted small">Le avisaremos a Joacoach para que ajuste tu rutina. Si es un dolor fuerte, detén el ejercicio.</p>
  <label>¿Cuánto?</label><div class="chips" id="painLv">${[["leve", "Leve"], ["moderada", "Moderada"], ["fuerte", "Fuerte"]].map(([v, t]) => `<button class="chip" data-a="painLv" data-v="${v}">${t}</button>`).join("")}</div>
  <label>¿Dónde y en qué parte del movimiento?<textarea id="painN" rows="2" placeholder="Ej: hombro derecho al bajar"></textarea></label>
  <button class="btn primary block" data-a="painSend">Avisar a Joacoach</button>`);
});
act("painLv", (el) => { $$("#painLv .chip").forEach((b) => b.classList.toggle("on", b === el)); $("#painLv").dataset.v = el.dataset.v; });
act("painSend", async () => {
  const ex = cur(), level = $("#painLv").dataset.v || "", note = $("#painN").value.trim();
  if (!level) return toast("Elige cuánto te molestó");
  if (!S.preview) await db.set(`${P()}/pains/${uid()}`, { exName: ex.name, exId: ex.exId || "", sessionId: S.session.id, date: S.session.date || ymd(), level, note, at: Date.now(), seen: false });
  ex.painAns = "sent"; save();
  if (document.querySelector(".sheet-bg")) closeSheet(); toast("Listo, Joacoach ya sabe 🙏"); refresh();
});
act("sosBack", () => {
  const ex = cur(), o = ex.orig || { name: ex.replacedFrom };
  ex.name = o.name; ex.video = o.video ?? ex.video; ex.notes = o.notes ?? ex.notes; ex.replaced = false; delete ex.replacedFrom; delete ex.orig;
  save(); closeSheet(); toast("Volviste a " + exg(ex.name)); refresh();
});
act("setupSave", async () => { await db.set(`${P()}/exnotes/${cur().exId}`, { text: $("#suT").value }); closeSheet(); toast("Guardado"); refresh(); });
act("setupPhoto", async (el) => {
  const f = el.files[0]; if (!f) return;
  const n = (await db.get(`${P()}/exnotes/${cur().exId}`)) || {};
  await db.set(`${P()}/exnotes/${cur().exId}`, { text: $("#suT")?.value ?? n.text ?? "", photos: [...(n.photos || []), await compressImage(f, 1280, 0.7)] });
  closeSheet(); $('[data-a="setupEdit"]')?.click(); refresh();
});
act("setupPhotoDel", async (el) => {
  if (!(await confirmBox("¿Eliminar foto?"))) return; const n = await db.get(`${P()}/exnotes/${cur().exId}`);
  n.photos.splice(+el.dataset.k, 1); await db.set(`${P()}/exnotes/${cur().exId}`, { photos: n.photos }); closeSheet(); $('[data-a="setupEdit"]')?.click(); refresh();
});
act("addExtra", () => sheet("Ejercicio extra", `<p class="muted small">Se agrega justo después de <b>${esc(cur().name)}</b> y queda marcado como extra (fuera de tu rutina) para que tu coach lo vea.</p><input id="xN" placeholder="Nombre del ejercicio"><button class="btn primary big" data-a="addExtraOk">Añadir</button>`));
act("addExtraOk", () => {
  const name = $("#xN").value.trim(); if (!name) return;
  // Va justo después del ejercicio en que estás (y de los extras que ya le hayas agregado), no al final
  const L = S.session.exercises; let at = (S.exIdx || 0) + 1; while (at < L.length && L[at].extra) at++;
  L.splice(at, 0, { exId: "x-" + uid(), name, extra: true, after: L[S.exIdx || 0]?.exId || null, target: [], alts: [], sets: [{ w: "", r: "", rir: "", note: "", tech: "", done: false }], inc: 2.5 });
  S.exIdx = at; save(); closeSheet(); refresh();
});
act("sessComment", () => sheet("Comentario de la sesión", `<textarea id="cmT" rows="3" placeholder="Ej: tuve que cambiar el orden de los ejercicios porque…">${esc(S.session.comment || "")}</textarea><button class="btn primary big" data-a="sessCommentOk">Guardar</button>`));
act("sessCommentOk", () => { S.session.comment = $("#cmT").value; save(); closeSheet(); refresh(); });
act("finishAsk", () => {
  const pend = S.session.exercises.filter((e) => e.sets.some((s) => s.w === "" || s.r === "")).length;
  sheet("¿Quieres terminar tu sesión?", `${pend ? `<p class="warn">Hay ${pend} ejercicio(s) con series sin anotar.</p>` : ""}<div class="row gap"><button class="btn grow" data-a="closeSheet">Seguir</button><button class="btn primary grow" data-a="finishOk">Terminar entrenamiento</button></div>
  <div class="row gap mt"><button class="btn ghost grow" data-a="sessReset">Reiniciar desde cero</button><button class="btn ghost grow red" data-a="sessDiscard">Descartar sesión</button></div>`);
});
act("discardById", async (el) => {
  if (!(await confirmBox("La sesión en curso se elimina y no queda registrada. ¿Descartar?", "Descartar"))) return;
  await db.del(`${P()}/sessions/${el.dataset.id}`); if (S.session?.id === el.dataset.id) S.session = null; toast("Sesión descartada"); refresh();
});
act("sessReset", async () => {
  if (!(await confirmBox("Se borran todas las series anotadas y el reloj parte de cero. ¿Reiniciar?", "Reiniciar"))) return;
  S.session.exercises.forEach((e) => { e.sets = e.target.length ? e.target.map(() => ({ w: "", r: "", rir: "", note: "", tech: "", done: false })) : [{ w: "", r: "", rir: "", note: "", tech: "", done: false }]; });
  S.session.exercises = S.session.exercises.filter((e) => !e.extra); S.session.startedAt = Date.now(); S.exIdx = 0; S.rest = null;
  save(); closeSheet(); toast("Sesión reiniciada"); refresh();
});
act("sessDiscard", async () => {
  if (!(await confirmBox("La sesión se elimina por completo y no queda registrada. ¿Descartar?", "Descartar"))) return;
  await db.del(`${P()}/sessions/${S.session.id}`); S.session = null; S.rest = null; closeSheet();
  document.getElementById("app")?.classList.remove("in-session"); toast("Sesión descartada"); go("entreno");
});
// v1.85.0 (Joaquín): editar un entrenamiento ya terminado (se quedó sin batería, se cerró solo, anotó mal un peso o reps).
// Reabre la misma sesión sin cambiar su fecha ni su estado; al guardar queda marcada como editada (editedAt) y vuelve al resumen.
let EDIT = null;
act("sessEdit", () => { if (!S.session) return; EDIT = S.session.id; S.exIdx = 0; go("sesion/" + EDIT); });
act("editDone", () => {
  const s = S.session; if (!s) return; s.editedAt = Date.now(); save(); EDIT = null; S.rest = null;
  document.getElementById("app")?.classList.remove("in-session"); toast("Cambios guardados ✓");
  go(!s.survey || !Object.keys(s.survey).length ? "encuesta/" + s.id : "resumen/" + s.id);
});
act("finishOk", () => { closeSheet(); S.session.endedAt = Date.now(); save(); S.rest = null; document.getElementById("app")?.classList.remove("in-session"); go("encuesta/" + S.session.id); });

// ---------- Temporizador de descanso (se inicia a mano)
const fmtSec = (s) => `${Math.floor(s / 60)}:${pad(s % 60)}`;
// Al terminar el descanso sigue contando en positivo: "+0:12" = segundos que llevas después del descanso
const restLeft = () => Math.ceil((S.rest.end - Date.now()) / 1000);
const fmtRest = () => { const l = restLeft(); return l > 0 ? fmtSec(l) : "+" + fmtSec(-l); };
const restSec = () => { const v = +LS.get("restSec"); return v > 0 ? v : cur()?.rest || S.client.rest || CONFIG.defaultRest; };
act("restStart", () => {
  sheet("Descanso", `<div class="restpick"><button class="btn" data-a="restPickAdj" data-n="-15">−15 s</button><b id="rpT">${fmtSec(restSec())}</b><button class="btn" data-a="restPickAdj" data-n="15">+15 s</button></div>
  <div class="chips">${[60, 90, 120, 150, 180, 240].map((x) => `<button class="chip" data-a="restPickSet" data-n="${x}">${fmtSec(x)}</button>`).join("")}</div>
  <button class="btn primary big" data-a="restGo">Iniciar descanso</button>`);
});
act("restPickAdj", (el) => { const v = Math.max(15, restSec() + +el.dataset.n); LS.set("restSec", v); $("#rpT").textContent = fmtSec(v); });
act("restPickSet", (el) => { LS.set("restSec", +el.dataset.n); $("#rpT").textContent = fmtSec(+el.dataset.n); });
// El audio y la pantalla encendida se piden al tocar "Iniciar" (el celular solo los permite tras un toque)
let AC = null, WL = null;
const keepAwake = async (on) => { try { if (on && !WL && navigator.wakeLock) { WL = await navigator.wakeLock.request("screen"); WL.addEventListener("release", () => (WL = null)); } else if (!on && WL) { await WL.release(); WL = null; } } catch {} };
document.addEventListener("visibilitychange", () => { if (!document.hidden && S.rest) keepAwake(true); });
act("restGo", () => {
  try { AC = AC || new (window.AudioContext || window.webkitAudioContext)(); AC.resume(); } catch {}
  S.rest = { end: Date.now() + restSec() * 1000, fired: false }; keepAwake(true); closeSheet(); refresh();
});
act("restStop", () => { S.rest = null; keepAwake(false); refresh(); });
// Fin del descanso: pantalla completa que suena y vibra hasta que la toques (máx. ~20 s)
function restAlarm() {
  $("#restDone")?.remove();
  const o = document.createElement("div"); o.id = "restDone"; o.className = "restdone";
  o.innerHTML = `<div class="rd-in"><div class="rd-ic">⏱️</div><h2>¡Se acabó el descanso!</h2><p>Vamos con la siguiente serie 💪</p><button class="btn primary big">Listo</button></div>`;
  document.body.appendChild(o);
  let n = 0; const ring = () => { beep(AC); }; ring();
  const iv = setInterval(() => { if (++n >= 8) return stop(); ring(); }, 2500);
  const stop = () => { clearInterval(iv); navigator.vibrate?.(0); o.remove(); keepAwake(false); };
  o.onclick = stop;
}
act("restAdj", (el) => { if (!S.rest) return; S.rest.end += +el.dataset.n * 1000; if (S.rest.fired && restLeft() > 0) { S.rest.fired = false; refresh(); } });
export function restBar() {
  if (!S.rest || S.route[0] === "sesion") return "";
  return `<div class="restbar ${S.rest.fired ? "over" : ""}"><div>${S.rest.fired ? "" : "<small>Descanso</small>"}<b id="restT">${fmtRest()}</b></div><button data-a="restStop">✕</button></div>`;
}
setInterval(() => {
  const c = $("#clock"); if (c && S.session) c.textContent = timeSince(S.session.startedAt);
  if (!S.rest) return;
  const t = $("#restT"); if (t) t.textContent = fmtRest();
  if (Date.now() >= S.rest.end && !S.rest.fired) { S.rest.fired = true; restAlarm(); if (document.hidden) notify("Terminó tu descanso", "Vamos con la siguiente serie 💪"); refresh(); }
  else if (S.rest.fired && restLeft() < -600) { S.rest = null; refresh(); } // a los 10 min se apaga solo
}, 500);

// ================================================================ ENCUESTA
const SURVEY = [["intensidad", "Intensidad de la sesión", 10], ["fuerza", "Fuerza y rendimiento", 5], ["energia", "Energía", 5], ["doms", "Dolor muscular (DOMS)", 5], ["general", "¿Cómo estuvo el entrenamiento en general?", 5]];
export async function surveyView(id) {
  const s = await loadSession(id); if (!s) return "";
  const sv = s.survey || {};
  return `${head("¿Cómo te fue?", "sesion/" + id)}<div class="card">
  <div class="svpre"><b>Antes de entrenar</b><small class="muted">Para entender cómo llegaste a la sesión. Son solo tres toques.</small>
  <div class="card-t">¿Comiste lo que te tocaba antes de entrenar?</div>${chips("preComida", PRE_FOOD.map(([v, l]) => [v, l]), sv.preComida, "svChip")}
  <div class="card-t">¿Cuánto antes de entrenar comiste?</div>${chips("preHora", PRE_MEAL.map(([v, l]) => [v, l]), sv.preHora, "svChip")}
  <div class="card-t">¿Cuánta agua tomaste antes de entrenar (ese día)?</div>${chips("preAgua", PRE_WATER.map(([v, l]) => [v, l]), sv.preAgua, "svChip")}</div>
  <div class="card-t mt">La sesión</div>
  ${SURVEY.map(([k, l, n]) => `<div class="card-t">${l} <span class="muted">(1–${n})</span></div>${chips(k, Array.from({ length: n }, (_, i) => [i + 1, i + 1]), sv[k], "svChip")}`).join("")}
  <div class="card-t">¿Tuviste dolor o molestia articular?</div>${chips("articular", [["no", "No"], ["si", "Sí", "r"]], sv.articular, "svChip")}
  <div id="artBox" ${sv.articular === "si" ? "" : "hidden"}><input id="artD" data-a-change="svTxt" placeholder="¿Dónde y en qué ejercicio?" value="${esc(sv.articularDet || "")}"></div>
  <div class="card-t">¿Pudiste seguir el orden de la rutina tal cual?</div>${chips("orden", [["si", "Sí"], ["no", "No"]], sv.orden, "svChip")}
  <div id="ordBox" ${sv.orden === "no" ? "" : "hidden"}>${ordEditor(s)}</div>
  <label>Comentario (opcional)<textarea id="svC" rows="2" data-a-change="svTxt">${esc(s.comment || "")}</textarea></label>
  <button class="btn primary big" data-a="svSave">Guardar y ver resumen</button><button class="btn ghost small block" data-a="svSkip">Omitir</button></div>`;
}
act("svChip", (el) => {
  const s = S.session; s.survey = s.survey || {}; s.survey[el.dataset.name] = isNaN(+el.dataset.v) ? el.dataset.v : +el.dataset.v;
  $$(`[data-a="svChip"][data-name="${el.dataset.name}"]`).forEach((b) => b.classList.toggle("on", b === el));
  save(); // v1.127.0: cada respuesta queda guardada al tiro (si cerraba la app antes de "Guardar", se perdía la encuesta)
  if (el.dataset.name === "articular") $("#artBox").hidden = el.dataset.v !== "si";
  if (el.dataset.name === "orden") { if (el.dataset.v === "no" && !(s.survey.realOrder || []).length) { s.survey.realOrder = ordBase(s); } $("#ordBox").hidden = el.dataset.v !== "no"; $("#ordBox").innerHTML = ordEditor(s); save(); }
});
// v1.80.1 (Joaquín): si no siguió el orden, ordena los ejercicios como los hizo de verdad (parte del orden planificado) → survey.realOrder = [índices]
const ordBase = (s) => { const L = s.exercises.map((e, k) => k).filter((k) => s.exercises[k].sets.some((x) => x.w !== "" || x.r !== "")); return L.length ? L : s.exercises.map((e, k) => k); };
function ordEditor(s) {
  const L = s.survey?.realOrder?.length ? s.survey.realOrder : ordBase(s);
  return `<p class="muted small">Ordénalos como los hiciste de verdad (el primero arriba):</p><div class="ordlist">${L.map((k, i) => { const e = s.exercises[k]; if (!e) return ""; return `<div class="ordit"><b>${i + 1}</b><span>${esc(exg(e.name))}${e.extra ? ' <small class="muted">(extra)</small>' : ""}</span><button class="btn tiny ghost" data-a="ordMv" data-i="${i}" data-d="-1" ${i === 0 ? "disabled" : ""} aria-label="Subir">▲</button><button class="btn tiny ghost" data-a="ordMv" data-i="${i}" data-d="1" ${i === L.length - 1 ? "disabled" : ""} aria-label="Bajar">▼</button></div>`; }).join("")}</div>`;
}
act("ordMv", (el) => {
  const s = S.session, L = [...(s.survey.realOrder?.length ? s.survey.realOrder : ordBase(s))], i = +el.dataset.i, j = i + +el.dataset.d; if (j < 0 || j >= L.length) return;
  [L[i], L[j]] = [L[j], L[i]]; s.survey.realOrder = L; save(); $("#ordBox").innerHTML = ordEditor(s);
});
const finish = () => { const s = S.session; if (s.survey?.orden !== "no" && s.survey?.realOrder) delete s.survey.realOrder; s.status = "fin"; s.endedAt = s.endedAt || Date.now(); save(); go("resumen/" + s.id); };
act("svTxt", (el) => { const s = S.session; if (!s) return; s.survey = s.survey || {}; if (el.id === "artD") s.survey.articularDet = el.value; else s.comment = el.value; save(); });
act("svSave", () => { const s = S.session; s.survey = s.survey || {}; s.survey.articularDet = $("#artD")?.value || ""; s.comment = $("#svC").value; finish(); });
act("svSkip", finish);

// ================================================================ RESUMEN
// Cambios de una serie vs la última vez, en cápsulas neutras: "+2 kg", "−1 rep", "+1 RIR" (fallo cuenta como RIR −1). Sin cambios: "Igual".
function deltaChips(x, ref) {
  // El fallo NO es un RIR (es una rep incompleta, de fatiga variable): no se resta contra el RIR, solo se avisa si entró o salió del fallo.
  const sg = (n) => (n > 0 ? "+" : "−") + Math.abs(n), F = (v) => v === "F", num = (v) => v !== "" && v != null && v !== "F";
  const dw = x.w !== "" && ref.w !== "" ? Math.round((+x.w - +ref.w) * 10) / 10 : 0, dr = x.r !== "" && ref.r !== "" ? +x.r - +ref.r : 0;
  const da = num(x.rir) && num(ref.rir) ? +x.rir - +ref.rir : 0;
  const fa = F(x.rir) && !F(ref.rir) ? "Al fallo" : !F(x.rir) && F(ref.rir) && x.rir !== "" ? "Sin fallo" : "";
  const c = [dw && `${sg(dw)} kg`, dr && `${sg(dr)} rep${Math.abs(dr) > 1 ? "s" : ""}`, da && `${sg(da)} RIR`, fa].filter(Boolean);
  return (c.length ? c : ["Igual"]).map((t) => `<span class="chip">${t}</span>`).join("");
}
// Una serie en el comparador: "18 kg × 7 · RIR 1". Si se pasa ref, lo que cambió se pinta (verde mejor / rojo peor).
function setCell(x, ref) {
  // verde = subió · azul = igual · rojo = bajó (pedido de Joaquín). Fallo cuenta como menos que RIR 0.
  const c = (d) => (!ref || d == null ? "" : d > 0 ? "g" : d < 0 ? "r" : "b");
  const rn = (v) => (v === "F" ? -1 : v === "" || v == null ? null : +v);
  const dw = ref && x.w !== "" && ref.w !== "" ? Math.round((+x.w - +ref.w) * 10) / 10 : null, dr = ref && x.r !== "" && ref.r !== "" ? +x.r - +ref.r : null;
  const da = ref && rn(x.rir) != null && rn(ref.rir) != null ? rn(x.rir) - rn(ref.rir) : null;
  return `<span class="scmp-v"><b class="${c(dw)}">${x.w || "–"} kg</b> × <b class="${c(dr)}">${x.r || "–"}</b>${x.rir !== "" && x.rir != null ? ` <span class="rir ${c(da)}">${x.rir === "F" ? "Fallo" : "RIR " + x.rir}</span>` : ""}</span>`;
}
// v1.124.0 (Joaquín): las series (o ejercicios completos) que no se hicieron quedan a la vista en el resumen como pendientes
function skippedHtml(s) {
  const L = skippedList(s); if (!L.length) return "";
  return `<div class="skipbox"><b>⏭ Quedó pendiente</b>${L.map((x) => `<div class="small">${esc(exg(x.name))}: ${x.all ? "no se hizo" : `serie${x.miss.length > 1 ? "s" : ""} ${x.miss.join(", ")} saltada${x.miss.length > 1 ? "s" : ""}`}</div>`).join("")}</div>`;
}
export async function summaryView(id) {
  const s = await loadSession(id); if (!s) return "";
  document.getElementById("app")?.classList.remove("in-session");
  const sv = s.survey || {}, mins = s.endedAt ? Math.round((s.endedAt - s.startedAt) / 60000) : null;
  const sets = s.exercises.reduce((t, e) => t + e.sets.filter((x) => x.done || x.w !== "").length, 0);
  const SP = sessionProgress(s, prev), nUp = SP.up.length, nComp = SP.comp;
  const PGI = { up: "▲", down: "▼", bad: "⚠", part: "▲", mix: "↕", same: "•", new: "•" };
  const audio = await loadAudio(`${P()}/audios`, s.id);
  const sr = await db.get(`${P()}/sretros/${s.id}`).catch(() => null);
  const feel = [["Fuerza", sv.fuerza, 5], ["Energía", sv.energia, 5], ["DOMS", sv.doms, 5], ["General", sv.general, 5]].filter((x) => x[1] != null);
  if (sr?.text && !sr.seen && !S.preview) db.set(`${P()}/sretros/${s.id}`, { seen: true, seenAt: Date.now() });
  // v1.106 (Joaquín): el cliente también ve qué tan preparado llegó (antes solo el coach)
  const [dS, dY] = await Promise.all([db.get(`${P()}/days/${s.date}`).catch(() => null), db.get(`${P()}/days/${addDays(s.date, -1)}`).catch(() => null)]);
  const RD = readiness(S.client, s, dS, dY), fem = S.client?.sex === "F";
  return `${head("Resumen de la sesión", "entreno")}
  <div class="card"><h3>${esc(s.routineName)}</h3><div class="muted small">${fmtDate(s.date, true)}${mins ? ` · ${mins} min` : ""}</div>
  <div class="stats3 mt"><div><b>${s.exercises.filter((e) => e.sets.some((x) => x.w !== "" || x.done)).length}</b><small>Ejercicios</small></div><div><b>${sets}</b><small>Series</small></div><div><b>${sv.intensidad ?? sv.dureza ?? "—"}</b><small>Intensidad /10</small></div></div>
  ${(() => { const L = s.exercises.flatMap((e) => e.sets.map((_, j) => prOf(s, e, j)).filter(Boolean).map((p) => `${esc(exg(e.name))}: ${esc(p.t.replace(/^Nuevo peso: /, "nuevo peso, ").replace(/^Récord: /, ""))}`)); return L.length ? `<div class="prcard"><b>🏆 ${L.length} récord${L.length > 1 ? "s" : ""} personal${L.length > 1 ? "es" : ""} hoy</b>${L.map((t) => `<span>${t}</span>`).join("")}</div>` : ""; })()}
  ${skippedHtml(s)}
  ${sr?.text ? `<div class="card coachnote"><b>💬 Tu coach:</b> ${esc(sr.text)}</div>` : ""}
  ${feel.length || sv.articular === "si" ? `<div class="feelrow">${feel.map(([l, v, n]) => `<span class="pill">${l} ${v}/${n}</span>`).join("")}${sv.articular === "si" ? `<span class="pill r">Molestia: ${esc(sv.articularDet || "sí")}</span>` : ""}</div>` : ""}
  ${s.comment ? `<div class="note mt-s"><b>Tu comentario:</b> ${esc(s.comment)}</div>` : ""}
  <label class="card ogcli"><span><b>🏋️ Entrené en otro gimnasio</b><small class="muted">Con otras máquinas: estos pesos no se usan como referencia ni para tu progreso${s.otherGym && (s.otherGym.keep || []).length ? " (salvo los ejercicios que tu coach dejó)" : ""}.</small></span><input type="checkbox" ${s.otherGym ? "checked" : ""} data-a-change="ogCli"></label></div>
  ${RD?.n ? `<div class="card">${readyHtml(RD, { title: fem ? "¿Qué tan preparada llegaste?" : "¿Qué tan preparado llegaste?", client: true })}</div>` : ""}
  ${orderHtml(s) ? `<div class="card">${orderHtml(s)}</div>` : ""}
  ${s.exercises.map((e) => { const done = e.sets.filter((x) => x.w !== "" || x.r !== ""); if (!done.length) return ""; const og = !exCounts(s, e), ri = refInfo(prev, e.exId), cmp = !og || !!ri?.gym, xp = has("train_suggest") && cmp ? exProgress(e, prev) : null; return `<div class="card ${e.extra ? "extra" : ""}"><b>${esc(exg(e.name))}</b>${e.extra ? ' <span class="badge b">Extra</span>' : ""}${xp && xp.k !== "new" ? ` <span class="prog ${xp.k}">${PGI[xp.k]} ${xp.t}</span>` : ""}${e.replaced ? ` <small class="muted">(en vez de ${esc(exg(e.replacedFrom))})</small>` : ""}${og && ri?.gym ? `<small class="muted vsd">🏋️ vs ${fmtDate(ri.date)} en ${esc(ri.gym)}</small>` : og ? `<small class="muted vsd">🏋️ ${s.otherGym?.name ? `Primera vez en ${esc(s.otherGym.name)}` : "Otro gimnasio"}: no se compara</small>` : ri?.date ? `<small class="muted vsd">vs ${fmtDate(ri.date)}</small>` : ""}
    ${xp?.note ? `<div class="muted small" style="margin-top:4px">${esc(xp.note)}</div>` : ""}
    ${e.sets.map((x, j) => { if (x.w === "" && x.r === "") return e.extra || x.done ? "" : `<div class="srow skipped-set"><span class="sl">${e.sides ? `S${Math.floor(j / 2) + 1}${j % 2 ? "D" : "I"}` : "S" + (j + 1)}</span><span class="sv">Serie saltada</span></div>`; const ref = has("train_suggest") && (exCounts(s, e) || refInfo(prev, e.exId)?.gym) ? refSet(prev, e.exId, j) : null; const pg = has("train_suggest") ? setProgress(x, ref) : null;
      const lab = e.sides ? `Serie ${Math.floor(j / 2) + 1} ${j % 2 ? "der." : "izq."}` : `Serie ${j + 1}`;
      const okRef = ref && ref.w !== "" && ref.r !== "";
      const v = (y) => `${y.w || "–"} × ${y.r || "–"}${y.rir !== "" && y.rir != null ? ` <i>${y.rir === "F" ? "Fallo" : "RIR " + y.rir}</i>` : ""}`;
      return `<div class="srow"><span class="sl">${e.sides ? `S${Math.floor(j / 2) + 1}${j % 2 ? "D" : "I"}` : "S" + (j + 1)}</span>
        <span class="sv">${okRef ? `<span class="old">${v(ref)}</span><span class="arr">→</span>` : ""}<b>${v(x)}</b>${x.tech ? ` <span class="badge tech-${x.tech}">${{ mejor: "↑", igual: "=", peor: "↓" }[x.tech] || ""} téc.</span>` : ""}</span>
        <span class="chips">${(() => { const pr = prOf(s, e, j); return pr ? `<span class="chip prc">🏆 ${pr.k === "peso" ? "Nuevo peso" : "Rep extra"}</span>` : ""; })()}${okRef ? deltaChips(x, ref) : has("train_suggest") ? '<span class="chip">1ª vez</span>' : ""}</span></div>
        ${x.note ? `<div class="snote">📝 ${esc(x.note)}</div>` : ""}
        ${x.rir === "F" && e.target?.[j] && e.target[j].rir !== "F" && e.target[j].rir !== "" && e.target[j].rir != null ? `<div class="hint y">Tu plan no pedía llegar al fallo: la próxima vez deja al menos 1 rep en reserva</div>` : ""}`; }).join("")}</div>`; }).join("")}
  ${nComp ? `<div class="card progcard"><b>${nUp} de ${nComp} ejercicio${nComp > 1 ? "s" : ""} con progreso</b><small class="muted">${[SP.part.length && `${SP.part.length} ejercicio${SP.part.length > 1 ? "s" : ""} con progreso en una serie`, SP.mix.length && `${SP.mix.length} mixto${SP.mix.length > 1 ? "s" : ""} (técnica peor en una serie)`, SP.same.length && `${SP.same.length} se mantuvo${SP.same.length > 1 ? "ron" : ""}`, SP.down.length && `${SP.down.length} bajó${SP.down.length > 1 ? "ron" : ""}`, SP.bad.length && `${SP.bad.length} con técnica peor`].filter(Boolean).join(" · ")}${SP.part.length || SP.mix.length || SP.same.length || SP.down.length || SP.bad.length ? "<br>" : ""}Comparado con la última vez que hiciste cada ejercicio. Un ejercicio progresa si mejora la primera serie (más peso, más reps o las mismas reps con más en reserva) sin empeorar la técnica.</small></div>` : ""}
  ${has("train_audio") ? `<div class="card audiofb"><div class="card-t">🎙️ Retroalimentación por audio</div><p class="muted small">Cuéntale a tu coach cómo te sentiste, qué costó, molestias, lo que quieras. Al terminar se abre WhatsApp para mandárselo (y queda guardado en su panel).</p>
    ${audio?.data ? `<audio controls data-mid="saud-${s.id}" src="${mediaUrl("saud-" + s.id, audio.data)}"></audio><button class="btn primary big" data-a="audioShare">Enviar audio por WhatsApp</button><button class="btn ghost block" data-a="audioRec">Grabar de nuevo</button>` : `<button class="btn primary big" data-a="audioRec" id="recB">● Grabar audio</button>`}</div>` : ""}
  <div class="pad-x"><button class="btn primary big" data-a="shareImg">Compartir con tu coach</button><a class="btn block" href="#entreno">Volver</a>${S.preview ? "" : `<button class="btn block" data-a="sessEdit">✏️ Editar entrenamiento</button>`}<button class="btn ghost block red" data-a="sessDelete">Eliminar este entrenamiento</button>
  <p class="muted small center">Se abre el menú para compartir: elige WhatsApp y el chat de tu coach. Después de la primera vez, su chat aparece arriba como acceso directo.</p></div>`;
}
// Borrar una sesión ya terminada (ej. una de prueba): se elimina con su audio y el día vuelve a quedar pendiente
act("ogCli", async (el) => { const s = S.session; s.otherGym = el.checked ? { name: s.otherGym?.name || "", keep: s.otherGym?.keep || [] } : null; await db.set(`${P()}/sessions/${s.id}`, { otherGym: s.otherGym }); toast(el.checked ? "Listo: no cuenta para tu progreso" : "Vuelve a contar"); refresh(); });
act("sessDelete", async () => {
  const s = S.session; if (!s) return;
  if (!(await confirmBox(`Se elimina "${s.routineName}" del ${fmtDate(s.date)} con todas sus series y su audio. No se puede deshacer. ¿Eliminar?`, "Eliminar"))) return;
  await db.del(`${P()}/sessions/${s.id}`); delAudio(`${P()}/audios`, s.id);
  S.session = null; toast("Entrenamiento eliminado"); go("entreno");
});
// ---------- Audio de retroalimentación (se guarda para el coach; máx. 3 min)
let REC = null;
act("audioRec", async () => {
  if (REC) { REC.stop(); return; }
  // Calidad: antes se grababa a 24 kbps (sonaba distorsionado). Ahora 64 kbps en m4a (o 48 kbps en Opus), mono, sin cancelación de eco (no hay llamada)
  let stream; try { stream = await navigator.mediaDevices.getUserMedia({ audio: { channelCount: 1, echoCancellation: false, noiseSuppression: true, autoGainControl: true } }); } catch { return toast("Activa el permiso de micrófono"); }
  const type = ["audio/mp4;codecs=mp4a.40.2", "audio/mp4", "audio/webm;codecs=opus", "audio/webm"].find((t) => MediaRecorder.isTypeSupported(t)) || "";
  const mr = new MediaRecorder(stream, { ...(type ? { mimeType: type } : {}), audioBitsPerSecond: /mp4/.test(type) ? 64000 : 48000 }), chunks = [];
  const t0 = Date.now(), btn = () => $('[data-a="audioRec"]');
  mr.ondataavailable = (e) => chunks.push(e.data);
  // v1.98.2: en Android, si se apaga/bloquea la pantalla o el cliente cambia de app, el micrófono queda MUDO pero la grabación
  // sigue → el audio se escuchaba ~1 min (lo que tarda en apagarse la pantalla) y el resto era silencio. Ahora: pantalla
  // encendida mientras graba, y si igual sale de la app (o el micrófono se silencia) la grabación se detiene ahí mismo.
  let cut = "";
  const onHide = () => { if (document.hidden && mr.state === "recording") { cut = "hidden"; mr.stop(); } };
  document.addEventListener("visibilitychange", onHide);
  stream.getAudioTracks().forEach((t) => (t.onmute = () => { if (mr.state === "recording") { cut = "mute"; mr.stop(); } }));
  keepAwake(true);
  mr.onstop = async () => {
    clearInterval(tick); stream.getTracks().forEach((t) => t.stop()); REC = null;
    document.removeEventListener("visibilitychange", onHide); if (!S.rest) keepAwake(false);
    if (cut) setTimeout(() => toast("La grabación se detuvo porque se apagó la pantalla o saliste de la app. Quedó guardado hasta ahí: puedes grabar de nuevo.", 6000), 800);
    let blob = new Blob(chunks, { type: mr.mimeType || "audio/webm" }), secs = Math.round((Date.now() - t0) / 1000);
    // v1.78.0: a MP3 para que WhatsApp (y el panel) muestren la duración y se pueda adelantar. Si falla, queda el original.
    const b0 = btn(); if (b0) b0.textContent = "Preparando el audio…";
    try { const m = await toMp3(blob); if (m.blob.size > 1000) { blob = m.blob; secs = Math.round(m.secs); } } catch (e) { console.warn("MP3", e); }
    if (blob.size > 2600000) { toast("El audio es muy largo (máx. ~3 min)"); return refresh(); }
    const data = await new Promise((r) => { const fr = new FileReader(); fr.onload = () => r(fr.result); fr.readAsDataURL(blob); });
    // 1) se guarda solo en el panel del coach  2) se abre WhatsApp para mandarlo sí o sí
    await saveAudio(`${P()}/audios`, S.session.id, data, { secs, at: Date.now(), routine: S.session.routineName, date: S.session.date, mp3: isMp3(blob) });
    S.session.audio = true; save();
    lastAudio = { id: S.session.id, blob };
    toast("Audio guardado ✓ Ahora toca “Enviar audio por WhatsApp”"); refresh();
  };
  mr.start(1000); REC = mr;
  const tick = setInterval(() => { const sec = Math.round((Date.now() - t0) / 1000); const b = btn(); if (b) b.textContent = `■ Detener (${Math.floor(sec / 60)}:${pad(sec % 60)})`; if (sec >= 180) mr.stop(); }, 500);
  const b = btn(); if (b) { b.classList.add("recording"); b.textContent = "■ Detener (0:00)"; }
});
// Android solo deja compartir ciertos tipos de archivo: el tipo debe ir "limpio" (sin ";codecs=…") y con la extensión correcta
let lastAudio = null;
function audioFile(blob, name) {
  if (isMp3(blob)) return new File([blob], `${name}.mp3`.replace(/[\\/:*?"<>|]/g, ""), { type: "audio/mpeg" });
  const mp4 = /mp4|m4a|aac/.test(blob.type);
  return new File([blob], `${name}.${mp4 ? "m4a" : "weba"}`.replace(/[\\/:*?"<>|]/g, ""), { type: mp4 ? "audio/x-m4a" : "audio/webm" });
}
act("audioShare", async () => {
  let blob = lastAudio?.id === S.session.id ? lastAudio.blob : null;
  if (!blob) { const a = await loadAudio(`${P()}/audios`, S.session.id); if (!a?.data) return; blob = await (await fetch(a.data)).blob(); lastAudio = { id: S.session.id, blob }; }
  // Audios grabados antes de v1.78.0: se pasan a MP3 ahora. Como eso tarda, el celular puede pedir tocar de nuevo para compartir.
  if (!isMp3(blob)) { toast("Preparando el audio…"); try { blob = (await toMp3(blob)).blob; lastAudio = { id: S.session.id, blob }; } catch (e) { console.warn("MP3", e); } }
  const file = audioFile(blob, `Audio ${S.session.routineName} ${S.session.date}`);
  try { if (navigator.canShare?.({ files: [file] })) return await navigator.share({ files: [file], text: `🎙️ ${S.session.routineName} · ${fmtDate(S.session.date, true)}` }); }
  catch (e) { if (e.name === "AbortError") return; if (e.name === "NotAllowedError") return toast("Audio listo ✓ Toca “Enviar audio por WhatsApp” otra vez", 3500); }
  // Último recurso: lo descarga para adjuntarlo a mano (igual ya quedó guardado en el panel de tu coach)
  const a = document.createElement("a"); a.href = URL.createObjectURL(file); a.download = file.name; a.click();
  toast("Audio descargado: adjúntalo en WhatsApp (tu coach igual ya lo tiene en su panel)", 3500);
});

// Resumen como imagen (para mandarlo por WhatsApp como una captura ordenada)
const TECHC = { igual: "#22c55e", mejor: "#3b82f6", peor: "#ef4444" };
async function sessionImage(s) {
  const W = 1080, P = 56, sv = s.survey || {};
  const exs = s.exercises.filter((e) => e.sets.some((x) => x.w !== "" || x.r !== ""));
  const lines = exs.reduce((t, e) => t + 1.6 + e.sets.filter((x) => x.w !== "" || x.r !== "").length, 0);
  const H = Math.round(330 + lines * 46 + exs.length * 28 + (s.comment ? 120 : 0) + 90);
  const c = document.createElement("canvas"); c.width = W; c.height = H; const g = c.getContext("2d");
  g.fillStyle = "#0b0b0d"; g.fillRect(0, 0, W, H);
  const grd = g.createRadialGradient(W / 2, -100, 50, W / 2, -100, 900); grd.addColorStop(0, "rgba(160,15,25,.45)"); grd.addColorStop(1, "rgba(0,0,0,0)"); g.fillStyle = grd; g.fillRect(0, 0, W, 600);
  try { const im = new Image(); im.src = "icons/logo.png?v=ima2"; await im.decode(); g.save(); g.beginPath(); g.roundRect(P, 48, 120, 120, 28); g.clip(); g.drawImage(im, P, 48, 120, 120); g.restore(); } catch {}
  const F = (w, sz) => `${w} ${sz}px Inter, system-ui, sans-serif`;
  g.fillStyle = "#fff"; g.font = F(800, 52); g.fillText(s.routineName, P + 150, 104);
  g.fillStyle = "#a1a1aa"; g.font = F(500, 30); g.fillText(`${fmtDate(s.date, true)}${s.endedAt ? " · " + Math.round((s.endedAt - s.startedAt) / 60000) + " min" : ""}`, P + 150, 150);
  let y = 230;
  if (sv.intensidad) { const st = [["Intensidad", `${sv.intensidad}/10`], ["Fuerza", `${sv.fuerza ?? "–"}/5`], ["Energía", `${sv.energia ?? "–"}/5`], ["DOMS", `${sv.doms ?? "–"}/5`]]; const cw = (W - P * 2 - 30) / 4;
    st.forEach(([l, v], k) => { const x = P + k * (cw + 10); g.fillStyle = "#17171b"; g.beginPath(); g.roundRect(x, y - 40, cw, 86, 18); g.fill(); g.fillStyle = "#fff"; g.font = F(800, 34); g.fillText(v, x + 20, y + 4); g.fillStyle = "#8b8b93"; g.font = F(600, 20); g.fillText(l.toUpperCase(), x + 20, y + 32); });
    y += 90; }
  exs.forEach((e, k) => {
    const col = e.extra ? "#3b82f6" : exColor(exNum(s.exercises, s.exercises.indexOf(e)) - 1), sets = e.sets.map((x, j) => [x, j]).filter(([x]) => x.w !== "" || x.r !== "");
    const h = 64 + sets.length * 46;
    g.fillStyle = "#141418"; g.beginPath(); g.roundRect(P, y, W - P * 2, h, 22); g.fill();
    g.fillStyle = col; g.beginPath(); g.roundRect(P, y, 10, h, [22, 0, 0, 22]); g.fill();
    g.fillStyle = "#fff"; g.font = F(800, 32); g.fillText((e.extra ? "+ " : "") + exg(e.name), P + 34, y + 46);
    let yy = y + 92;
    sets.forEach(([x, j]) => {
      const lab = e.sides ? `S${Math.floor(j / 2) + 1} ${j % 2 ? "Der" : "Izq"}` : `S${j + 1}`;
      g.fillStyle = "#8b8b93"; g.font = F(700, 26); g.fillText(lab, P + 34, yy);
      g.fillStyle = "#fff"; g.font = F(700, 30); g.fillText(`${x.w || "–"} kg × ${x.r || "–"}`, P + 170, yy);
      if (x.rir !== "") { g.fillStyle = "#e0313b"; g.font = F(800, 26); g.fillText(`RIR ${x.rir}`, P + 450, yy); }
      if (x.tech) { const tc = TECHC[x.tech]; g.fillStyle = tc + "33"; g.beginPath(); g.roundRect(P + 560, yy - 28, 150, 38, 19); g.fill(); g.fillStyle = tc; g.font = F(700, 21); g.fillText(`Téc. ${x.tech}`, P + 578, yy - 2); }
      const pg = setProgress(x, refSet(prev, e.exId, j)); if (pg && pg.k !== "new") { g.fillStyle = ({ up: "#22c55e", down: "#ef4444", bad: "#f59e0b", same: "#a1a1aa" }[pg.k] || "#a1a1aa"); g.font = F(700, 21); const tt = (pg.k === "up" ? "▲ " : pg.k === "down" ? "▼ " : "") + (pg.s || pg.t); g.fillText(tt.length > 26 ? tt.slice(0, 25) + "…" : tt, P + 725, yy - 2); }
      if (x.note) { g.fillStyle = "#a1a1aa"; g.font = F(500, 20); g.fillText("✎", W - P - 40, yy - 2); }
      yy += 46;
    });
    y += h + 24;
  });
  if (s.comment) { g.fillStyle = "#a1a1aa"; g.font = F(500, 26); g.fillText("💬 " + s.comment.slice(0, 70) + (s.comment.length > 70 ? "…" : ""), P, y + 40); y += 100; }
  g.fillStyle = "#55555c"; g.font = F(600, 22); g.fillText("IMA · Inteligencia Muscular Aplicada", P, H - 36);
  return new Promise((res) => c.toBlob(res, "image/png"));
}
act("shareImg", async () => {
  const s = S.session; toast("Preparando imagen…");
  const blob = await sessionImage(s), file = new File([blob], `${s.routineName} ${s.date}.png`.replace(/[\\/:*?"<>|]/g, ""), { type: "image/png" });
  try { if (navigator.canShare?.({ files: [file] })) return await navigator.share({ files: [file], text: `${s.routineName} · ${fmtDate(s.date, true)}` }); } catch (e) { if (e.name === "AbortError") return; }
  const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = file.name; a.click(); toast("Imagen descargada: adjúntala en WhatsApp");
});
