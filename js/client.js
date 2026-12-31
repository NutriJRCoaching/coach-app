// Vistas del cliente (celular)
import { CONFIG } from "./config.js";
import { db, DEMO } from "./db.js";
import { S, refresh, go } from "./state.js";
import { SERIAL, act, toast, sheet, closeSheet, bar, lineChart, chips, confirmBox, promptBox, notify, ring, dpill, $, $$ } from "./ui.js";
import { diffDays, dayStarted } from "./util.js";
import { esc, ymd, addDays, fmtDate, weekInfo, dayTotals, itemMacros, sleepHours, sleepColor, r0, r1, num, avg, sum, uid, hm, compressImage, trend, D1, D3, MONTHS, embedUrl, parseYmd, pad, LS, mediaUrl } from "./util.js";
import { bodySvg, poseSvg, POSES, PHOTO_TIPS } from "./silhouettes.js";
import { ciDeadline } from "./data.js";
import { mealList, getDay, setDay, getDays, revNo, revOk, SLEEP_Q, getRoutines, getSessions, weekPlan, appStart, isRotation, ciWeek, gtxt, regSoFar, hasFood, getFoodBase, getOffCL, foodCheck, foodEmpty, PLAN_Q, MEASURE_ZONES, PHOTO_TYPES, progPhotos, applyStage, stageAt, stagesBar, phaseColor, monthCal, CHECKIN, CHECKIN_W1, ciSkip, ciFirst, goalGroups, goalItems, goalItemTxt, themeIcon, isNutCi, ciGoalsFor, ciFormFor, scOpts, VECES, wkPrev, goalCmpHtml } from "./data.js";
import { trainView, sessionView, surveyView, summaryView, restBar, autoClose } from "./train.js";
import { I } from "./icons.js";
import { schedFor, selfCalc, SELF_GOALS, ACT_LEVELS, DEFAULT_RANGES } from "./data.js";
import { macroGuide, adjTxt, judge, weightCorr, waterAuto, payMsg, payState } from "./data.js";
import { has, loadMatrix } from "./features.js";
import { GROUPS } from "./foods.js";
import { maybeOnboard } from "./onboarding.js";
import { helpBtn } from "./manual.js";
import { pushReady, enablePush, pushOn, refreshPush } from "./push.js";
import { parseMeal, describe, medidaInfo, medidaInfo2, estimateGrams, speechSupported, listen } from "./voice.js";
import { menusHtml, shoppingView, homeMeasure as homeMeasureC, legPauta, legHtml, mealColor } from "./menus.js";
import { duo, themeDuo, flame } from "./duo.js";
import { saveExVideos } from "./offline.js";

const P = () => "clients/" + S.cid;

export function clientTabs() {
  const r = S.route[0];
  const t = [["inicio", "Inicio", I.home], ["comida", "Comida", I.food], ["entreno", "Entreno", I.dumbbell], ["progreso", "Progreso", I.chart], ["mas", "Más", I.menu]].filter(([k]) => (k !== "comida" || has("food_log")) && (k !== "entreno" || has("train_tab")));
  const active = { sesion: "entreno", encuesta: "entreno", resumen: "entreno", peso: "progreso", sueno: "progreso", fotos: "progreso", medidas: "progreso", timeline: "progreso", plan: "mas", compras: "mas", checkin: "mas", guias: "mas", equipo: "mas", info: "mas", ajustes: "mas", agua: "comida", pasos: "inicio", digestion: "inicio" }[r] || r;
  return `${restBar()}<nav class="tabs">${t.map(([k, l, i]) => `<a href="#${k}" class="${active === k ? "on" : ""}">${i}${l}</a>`).join("")}</nav>`;
}

// v1.81.2: reenvía check-ins que quedaron en el celular sin confirmar (una vez por apertura)
let ciOutDone = false;
async function ciOutbox() {
  if (ciOutDone || S.preview || !S.cid) return; ciOutDone = true;
  const pre = `ima-ci-out-${S.cid}-`, keys = []; try { for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (k?.startsWith(pre) && localStorage.getItem(k)) keys.push(k); } } catch {}
  for (const k of keys) {
    const wk = k.slice(pre.length), path = `${P()}/checkins/${wk}`;
    try { if (await db.exists(path)) { LS.set(k, ""); continue; } } catch { ciOutDone = false; return; } // sin señal: se intenta en la próxima apertura
    try { await db.set(path, JSON.parse(LS.get(k)), false); await db.whenSynced?.(); LS.set(k, ""); toast(`Se envió tu check-in de la semana ${+wk.replace(/\D/g, "")} ✓`); } catch {}
  }
}
export async function clientView() {
  const [r, a] = S.route; ciOutbox();
  window.IMA_VIEW_KEY = `${S.cid || ""}|${S.date || ""}`; // v1.118.0: otro día / otro cliente (vista previa) = otra pantalla
  // Solo entrenamiento: sus metas salen de su calculadora (settings/calc), que maneja él
  if (S.raw && (S.raw.service || "") === "entrenamiento") S.raw.selfCalc = await db.get(`${P()}/settings/calc`).catch(() => null);
  S.client = applyStage(S.raw || {}, S.date); // objetivos de la etapa vigente
  if (S.client.appFromFirstOpen && !S.client.firstOpen && !S.preview) S.client.firstOpen = LS.get("firstOpen:" + S.cid) || ymd(); // v1.87.0: hoy es su primer día en la app
  await loadMatrix();
  // Agua automática: 40 ml por kg del último peso (si el coach no fijó una meta a mano)
  if (!S.raw?.water && !(S.client.stage?.water)) { const dd = await getDays(addDays(ymd(), -30), ymd()); const kg = Object.keys(dd).sort().map((k) => weightCorr(dd[k])).filter(Boolean).pop() || S.raw?.weightStart; if (kg) S.client.water = waterAuto(kg); }
  S.feat = { macroGuide: has("macro_guide"), selfTrain: has("train_self") };
  if (S.feat.macroGuide && ["inicio", "", undefined, "calc", "plan"].includes(r)) S.client.lastKg = await lastKg(); // aviso "tu peso cambió desde tu cálculo"
  // Solo entrenamiento: si el coach no fijó metas exactas, las metas del día son el punto medio de su guía de macros
  if (S.feat.macroGuide && !S.client.kcal) { const g = macroGuide(S.client, S.client.weightStart); if (g) Object.assign(S.client, { prot: Math.round((g.prot[0] + g.prot[1]) / 2), fat: Math.round((g.fat[0] + g.fat[1]) / 2), cho: Math.round((g.cho[0] + g.cho[1]) / 2), kcal: Math.round((g.kcal[0] + g.kcal[1]) / 2) }); }
  // Solo nutrición: el calendario sale de los días que el cliente le puso a cada rutina suya
  if (S.feat.selfTrain) { const rs = await getRoutines(S.cid); S.client.schedule = {}; rs.forEach((r) => (r.days || []).forEach((d) => (S.client.schedule[d] = r.id))); }
  if (["inicio", "comida", "agua", "peso", "sueno", undefined, ""].includes(r)) S.rtNames = Object.fromEntries((await getRoutines(S.cid)).map((x) => [x.id, x.name]));
  if (["comida", "agua", "peso", "sueno"].includes(r)) S.wplan = weekPlan(S.client, await getRoutines(S.cid), await getSessions(S.cid), S.date); // la tira de días muestra lo mismo que el inicio
  const views = { inicio: home, comida: food, agua: waterView, pasos: stepsView, digestion: digestView, entreno: trainView, sesion: () => sessionView(a), encuesta: () => surveyView(a), resumen: () => summaryView(a),
    progreso: progress, timeline: timelineView, semana: weekNutView, peso: weightView, sueno: sleepView, fotos: photosView, medidas: measuresView,
    mas: more, plan: planView, calc: calcView, videos: videosView, compras: () => shoppingView(head), checkin: () => checkinView(a), guias: guidesView, equipo: equipView, info: infoView, ajustes: settingsView };
  return (views[r] || home)();
}

const head = (title, back, right = "") => `<header class="ch">${back ? `<a href="#${back}" class="icon-btn">${I.back}</a>` : "<span></span>"}<h2>${esc(title)}</h2><span class="right">${right}${helpBtn((S.route?.[0] || "").replace("fotos", "progreso"))}</span></header>`;

// Qué toca cada día (debajo del número): rutina abreviada o descanso
function dayTag(dow, d) {
  if (d && d < appStart(S.client)) return `<i class="dtag"></i>`; // antes de partir
  // v1.134 (Joaquín): en vez de la rutina abreviada, una pesa (entrenamiento) o una cama (descanso)
  const rest = `<i class="dtag rest" title="Descanso">${I.bed}</i>`, gym = (name, cls = "") => `<i class="dtag gym ${cls}" title="${esc(name || "Entrenamiento")}">${I.dumbbell}</i>`;
  if (isRotation(S.client)) { // rotación: lo hecho y lo sugerido (según el último entreno), no días fijos
    const sl = S.wplan?.slots?.find((x) => x.date === d);
    return sl && !sl.rest ? gym(sl.name, sl.status === "hecho" ? "" : "sug") : rest;
  }
  const sl = S.wplan?.slots?.find((x) => x.date === d); // lo que pasó de verdad en la semana (entrenó en un día de descanso, etc.)
  if (sl) return sl.rest ? rest : gym(sl.name);
  const rid = schedFor(S.client, S.wplan?.week?.key || weekInfo(S.client, d || ymd()).key)[dow];
  return rid ? gym(S.rtNames?.[rid]) : rest;
}
// Tira de días de la semana del cliente
function dayStrip() {
  const w = weekInfo(S.client, S.date), today = ymd();
  return `<div class="strip"><button class="icon-btn" data-a="shiftDay" data-n="-7">${I.back}</button>${w.days.map((d) => { const dt = parseYmd(d); return `<button class="sd ${d === S.date ? "on" : ""} ${d === today ? "today" : ""}" data-a="pickDay" data-d="${d}"><small>${D1[dt.getDay()]}</small>${dt.getDate()}${dayTag(dt.getDay(), d)}</button>`; }).join("")}<button class="icon-btn" data-a="shiftDay" data-n="7">${I.chev}</button></div>
  ${S.date !== today
    ? `<div class="otherday" data-a="pickDay" data-d="${today}"><span>Estás registrando el <b>${fmtDate(S.date, true)}</b>${S.date > today ? " (futuro)" : ""}</span><b>Volver a hoy</b></div>`
    : `<div class="strip-sub"><span>${fmtDate(S.date, true)} · ${S.date < appStart(S.client) ? `Partes el ${fmtDate(appStart(S.client), true)}` : `Semana ${w.n}`}</span></div>`}`;
}
act("pickDay", (el) => { S.date = el.dataset.d; refresh(); });
act("shiftDay", (el) => { S.date = addDays(S.date, +el.dataset.n); refresh(); });

const mini = (v, goal, cls = "") => `<div class="minibar ${cls}"><i style="width:${goal ? Math.min(100, (v / goal) * 100) : 0}%"></i></div>`;
const done = (v, goal, tol = 0.05) => (!goal || !v ? "" : v >= goal * (1 - tol) ? `<span class="badge g">✓ Cumplido</span>` : `<span class="badge y">Faltan ${goal - v >= 1000 ? (Math.round((goal - v) / 100) / 10).toLocaleString("es-CL") + (goal > 5000 ? " mil" : " L") : Math.round(goal - v)}</span>`);
const status = (v, goal, tol = 0.1) => { if (!goal) return ""; if (!v) return ""; const d = (v - goal) / goal; return Math.abs(d) <= tol ? `<span class="badge g">En meta</span>` : d < 0 ? `<span class="badge y">Bajo</span>` : `<span class="badge r">Alto</span>`; };
const pctTxt = (v, goal) => (goal && v ? `<div class="muted small">Llevas el <b class="pctv">${Math.round((v / goal) * 100)} %</b></div>` : "");
const fmtH = (h) => `${Math.floor(h)}h ${pad(Math.round((h % 1) * 60))}m`;

// ================================================================ INICIO: lo que hay que registrar hoy
// v1.72: botones de agua a la medida de cada uno (2 a 4 envases): settings/water.btns
let WB = [200, 500];
async function loadWB() { const w = await db.get(`${P()}/settings/water`).catch(() => null); WB = (w?.btns || []).filter((x) => x > 0).slice(0, 4); if (!WB.length) WB = [200, 500]; }
act("wbEdit", async () => {
  sheet("Mis envases", `<p class="muted small">Pon 2 a 4 cantidades que tomas seguido (ej: vaso 250, botella 500, botella 750).</p>${[0, 1, 2, 3].map((i) => `<label>Botón ${i + 1} (ml)<input type="number" inputmode="numeric" class="wbI" value="${WB[i] || ""}"></label>`).join("")}<button class="btn primary big" data-a="wbSave">Guardar</button>`);
});
act("wbSave", async () => { const btns = $$(".wbI").map((x) => Math.round(+x.value)).filter((x) => x > 0 && x <= 3000); if (btns.length < 1) return toast("Pon al menos una cantidad"); await db.set(`${P()}/settings/water`, { btns }, false); WB = btns; closeSheet(); refresh(); });
async function home() {
  const c = S.client, date = S.date, today = ymd(); await loadWB();
  const [day, routines, sessions] = await Promise.all([getDay(date), getRoutines(S.cid), getSessions(S.cid)]);
  if (date === today) await autoClose(sessions);
  if (!S.preview && has("train_videos")) setTimeout(() => saveExVideos(routines).catch(() => {}), 2500); // v1.139: sus videos de ejecución quedan en el celular
  const w = weekInfo(c, date);
  const plan = weekPlan(c, routines, sessions, date); S.wplan = plan;
  const ps = date === ymd() ? payState(c) : null, pay = ps === "hoy" || ps === "vencido" ? await db.get("library/payment").catch(() => null) : null; // datos para transferir
  const tot = dayTotals(day);
  const water = sum(day.water || [], (x) => x.ml), waterGoal = c.water || 2500;
  const sl = sleepHours(day.sleep);
  const slot = plan.slots.find((s) => s.date === date);
  const pend = date === today ? await pendings(day, plan, w) : [];
  const cardioDone = await cardioWeek(w);
  const inProgress = sessions.find((s) => s.status === "curso");
  const cdays = c.cardio?.days || [];
  const restTxt = plan.rotation && date === today && slot?.freeToday ? `<small class="muted">Hoy puedes entrenar (opcional)</small><b>${esc(plan.next?.name || "")}</b>`
    : plan.rotation && plan.next && plan.doneCount < plan.total ? `<small class="muted">Hoy descanso · próximo</small><b>${esc(plan.next.name)}${(() => { const n = plan.slots.find((x) => !x.rest && x.status === "proximo"); return n ? ` <span class="muted small">(${fmtDate(n.date)})</span>` : ""; })()}</b>` : `<small class="muted">Hoy</small><b>Descanso</b>`;
  const trainTxt = inProgress ? `<small class="muted">Sesión en curso</small><b>${esc(inProgress.routineName)}</b>` : slot && !slot.rest ? `<small class="muted">${slot.status === "hecho" ? "Completado" : date === today ? "Hoy te toca" : plan.rotation ? "Sugerido para este día" : "Este día toca"}</small><b>${esc(slot.name)}</b>` : restTxt;
  if (date === today) { setTimeout(maybeOnboard, 400); setTimeout(async () => { if (!(await askSleep())) askYesterdaySteps(); }, 900); }
  // v1.107.0 (Joaquín): el nombre de la app en una línea larga; abajo el saludo con la ayuda y la campana a la misma altura
  const fb = date === today && has("feedback") ? freshFb(c) : null, fbV = fb ? await fbViewed(fb) : 100, fbDone = fbV >= 90;
  const pfb = date === today && has("feedback") ? await prevUnseenFb() : null;
  const hello = (() => { const h = new Date().getHours(), n = (c.name || "").trim().split(" ")[0]; return `${h >= 5 && h < 12 ? "Buenos días" : h >= 12 && h < 20 ? "Buenas tardes" : "Buenas noches"}${n ? ", " + esc(n) : ""}`; })();
  return `<header class="topbar ima2"><div class="brandrow"><img src="icons/logo.png?v=ima2" class="hdr-logo" alt="IMA"><div class="brand-t">INTELIGENCIA MUSCULAR <b>APLICADA</b></div></div>
  <div class="hirow"><h1>${hello}</h1>${helpBtn("inicio")}${bellBtn(pend)}</div></header>${dayStrip()}
  ${fb && !fbDone ? fbNewCard(fb, fbV) : ""}
  ${pfb ? fbPrevCard(pfb) : ""}
  ${date === today && today < appStart(c) ? `<div class="card startcard"><div class="card-t">${I.info}Tu plan parte ${diffDays(appStart(c), today) === 1 ? "mañana" : "el " + fmtDate(appStart(c), true)}</div><p class="small">Ese día empieza tu semana 1. Mientras, puedes recorrer la app: revisa <a href="#plan">Mi plan</a>, tus rutinas en <a href="#entreno">Entreno</a> y ajusta tus recordatorios en Más → Ajustes.</p></div>` : ""}
  ${date === today ? `<details class="pendbox ${pend.length ? "" : "ok"}"><summary>${pend.length ? I.info : I.check}${pend.length ? `Tienes ${pend.length} pendiente${pend.length > 1 ? "s" : ""}` : "Todo al día"}${pend.length ? I.chevDown : ""}</summary>
    ${pend.length ? `<div class="pendlist">${pend.map((p) => `<a class="pend ${p.c}" href="#${p.to}"><span class="dot"></span>${esc(p.t)}${I.chev}</a>`).join("")}</div>` : ""}</details>` : ""}
  ${has("home_train") && has("train_tab") ? `<a class="card train-hero ${slot && !slot.rest && slot.status !== "hecho" || inProgress ? "go" : ""}" href="#${inProgress ? "sesion/" + inProgress.id : "entreno"}"><div class="tt">${trainTxt}<span class="muted small">${plan.doneCount} de ${plan.total} entrenamientos esta semana</span></div>${slot && !slot.rest && slot.status !== "hecho" || inProgress || slot?.freeToday ? `<span class="btn primary">${inProgress ? "Continuar" : "Empezar"}</span>` : I.chev}</a>` : ""}
  ${date === today && c.paused ? `<div class="card"><div class="card-t">⏸ Asesoría en pausa</div><p class="small">Tu coach dejó tu asesoría en pausa${c.paused.note ? ` (${esc(c.paused.note)})` : ""}. Puedes seguir registrando si quieres; no se te pedirá check-in.</p></div>` : ""}
  ${date === today ? await annCards() : ""}
  ${date === today ? await coachVideosCard() : ""}
  ${date === today ? await sretroCard() : ""}
  ${date === today ? await newGuidesCard() : ""}
  ${date === today ? await testimonialCard(w) : ""}
  ${date === today && has("macro_guide") ? calcHomeCard(c) : ""}
  ${ps === "hoy" ? `<div class="card paycard">${payMsg(c, pay)}</div>` : ""}
  ${ps === "vencido" ? `<div class="card paycard late">${payMsg(c, pay, true)}</div>` : ""}

  ${""/* v1.102.2: la lista de metas con la comparación semana a semana es solo para el panel del coach (Joaquín); el cliente ve "Tu foco de esta semana" */}
  ${has("home_kcal") ? `<div class="card kcard"><a class="kc-l" href="#semana" aria-label="Calorías: ver tu semana">${ring(c.kcal ? tot.kcal / c.kcal : 0, `<small class="lv0">llevas</small><b>${r0(tot.kcal).toLocaleString("es-CL")}</b><small class="of">${c.kcal ? "de " + (+c.kcal).toLocaleString("es-CL") + " kcal" : "kcal"}</small>`, { size: 122, stroke: 10, color: "var(--i-kcal)", over: c.kcal && tot.kcal > c.kcal * 1.05 })}<span class="kc-q">${c.kcal ? (tot.kcal > c.kcal ? `${r0(tot.kcal - c.kcal).toLocaleString("es-CL")} sobre tu meta` : `quedan ${r0(c.kcal - tot.kcal).toLocaleString("es-CL")}`) : "ver tu semana"}</span></a>
    <a class="kc-r" href="#comida" aria-label="Macros: abrir tu registro de comidas">${[["Carbohidratos", tot.cho, c.cho, "c"], ["Lípidos", tot.fat, c.fat, "l"], ["Proteína", tot.prot, c.prot, "p"]].map(([l, v, g, d]) => `<div class="km ${d}"><div class="row between"><span>${l}</span><span><b>${r0(v)}</b><small> de ${g || "–"} g</small>${g && v >= g * 0.95 ? ' <i class="ok">✓</i>' : ""}</span></div><div class="kbar"><i style="width:${g ? Math.min(100, (v / g) * 100) : 0}%"></i></div></div>`).join("")}</a></div>` : ""}
  <div class="grid2 tiles">
    ${has("home_water") ? `<a class="card tile" href="#agua"><div class="card-t">${duo("agua")}Agua ${done(water, waterGoal)}</div><div class="big">${r1(water / 1000).toString().replace(".", ",")} <small>de ${r1(waterGoal / 1000).toString().replace(".", ",")} L</small></div><div class="kbar w"><i style="width:${Math.min(100, (water / waterGoal) * 100)}%"></i></div><div class="foot wfoot">${WB.map((ml) => `<button class="btn tiny" data-a="water" data-ml="${ml}">+${ml}</button>`).join("")}</div></a>` : ""}
    ${has("home_steps") ? `<a class="card tile" href="#pasos"><div class="card-t">${duo("pasos")}Pasos ${done(day.steps, c.steps)}</div><div class="big">${(day.steps || 0).toLocaleString("es-CL")} <small>de ${(c.steps || 8000).toLocaleString("es-CL")}</small></div><div class="kbar s"><i style="width:${Math.min(100, ((day.steps || 0) / (c.steps || 8000)) * 100)}%"></i></div><div class="foot"><button class="btn tiny" data-a="stepsEdit">${day.steps ? "✎ Editar" : "＋ Anotar pasos"}</button></div></a>` : ""}
    ${has("home_sleep") ? `<a class="card tile" href="#sueno"><div class="card-t">${duo("sueno")}Sueño</div><div class="big">${sl != null ? fmtH(sl) : "—"}</div><div class="muted small">${day.sleep?.bed ? `${esc(day.sleep.bed)} → ${esc(day.sleep.wake || "")}` : "Registrar"} · meta ${c.sleep || 8} h</div></a>` : ""}
    ${has("home_weight") ? `<a class="card tile" href="#peso"><div class="card-t">${duo("peso")}Peso</div><div class="big">${day.weight ? r1(day.weight) + " <small>kg</small>" : "—"}</div><div class="muted small">${day.weight ? [day.weightFast === false ? "Sin ayuno" : "Ayunas ✓", day.weightBath === false ? "sin baño" : day.weightBath ? "baño ✓" : "", day.weightTm ? esc(day.weightTm) : ""].filter(Boolean).join(" · ") : "En ayunas"}</div></a>` : ""}
    ${has("home_cardio") ? `<div class="card tile"><div class="card-t">${duo("cardio")}Cardio <span class="badge ${Object.keys(cardioDone).length >= (c.cardio?.perWeek || 0) && c.cardio?.perWeek ? "g" : ""}">${Object.keys(cardioDone).length}/${c.cardio?.perWeek || 0}</span></div>
      <div class="cweek">${w.days.map((d) => { const dw = new Date(d + "T12:00").getDay(); return `<span class="${cardioDone[d] ? "ok" : cdays.includes(dw) ? "plan" : ""} ${d === today ? "today" : ""}">${D1[dw]}</span>`; }).join("")}</div>
      <div class="legend-mini"><span>● hecho</span><span>○ sugerido</span></div><div class="foot">${c.cardio?.desc || c.cardio?.type ? `<button class="btn tiny ghost" data-a="cardioPlan">Ver</button>` : ""}<button class="btn tiny" data-a="cardioAdd">Registrar</button></div></div>` : ""}
    ${has("home_digest") ? `<div class="card tile"><a class="card-t" href="#digestion">${duo("digestion")}Digestión <small class="muted">· más ›</small></a><div class="row between"><span class="small muted">Deposiciones</span><div class="stepper-s"><button data-a="depo" data-n="-1">−</button><b>${day.depos ?? 0}</b><button data-a="depo" data-n="1">+</button></div></div>
      <div class="foot"><button class="btn tiny" data-a="gutNote">${gutTxt(day) ? "Molestias ●" : "¿Molestias?"}</button></div></div>` : ""}
    ${(c.supps || []).filter((x) => x.name).length ? `<div class="card tile wide supps"><div class="card-t">💊 Tus suplementos</div>${c.supps.filter((x) => x.name).map((x) => `<label class="supck ${day.supps?.[x.id] ? "on" : ""}"><input type="checkbox" ${day.supps?.[x.id] ? "checked" : ""} data-a-change="suppTick" data-id="${x.id}"><span><b>${esc(x.name)}</b>${x.dose ? ` · ${esc(x.dose)}` : ""}${x.when ? `<small class="muted"> · ${esc(x.when)}</small>` : ""}</span></label>`).join("")}</div>` : ""}
  </div>
  ${date === today ? await streakCard(anyLog(day, date, new Set(sessions.filter((x) => x.status === "fin").map((x) => x.date)))) : ""}
  ${date === today && liveGoals(c) && today >= appStart(c) ? focusCard(c) : ""}
  ${fb && fbDone ? `<a class="card fbmini fbnew" role="button" tabindex="0" data-a="openFeedback">${duo("retro", "md")}<div class="fbn-b"><b>Tu retroalimentación · semana ${fb.forN}</b><small>${fb.videoUrl ? "Ya la viste · toca para verla de nuevo" : "Toca para verla"}</small></div>${I.chev}</a>` : ""}`;
}
// v1.107.0 (Joaquín): la retro nueva va arriba con una barra de cuánto del video ha visto, y queda en pendientes hasta verlo completo
async function fbViewed(fb) {
  if (!fb) return 100; const r = await db.get(`${P()}/fbreplies/${fb.week}`).catch(() => null);
  return Math.round(Math.max(+r?.viewed || 0, r?.rating || r?.duda || r?.falto ? 100 : 0));
}
// v1.108.1 (Joaquín): si no vio el video de la retro de la semana anterior (ya terminó y salió del inicio), se le recuerda
// en el inicio y en pendientes hasta que lo vea (≥ 90 %). Solo la semana inmediatamente anterior, para no acumular avisos.
async function prevUnseenFb() {
  const n = nowN(S.client || {}); if (!n) return null;
  const L = await fbHistory(); return L.find((f) => f.forN === n - 1 && f.videoUrl && f.v < 90) || null;
}
const fbPrevCard = (f) => `<a class="card fbnew" role="button" tabindex="0" data-a="openFeedback" data-w="${esc(f.id)}">${duo("retro", "lg")}<div class="fbn-b"><b>No alcanzaste a ver tu retroalimentación</b><small>La de la semana ${f.forN}${f.v ? ` · llevas el ${f.v} % del video` : " · toca para verla"}</small><div class="vbar"><i style="width:${Math.max(3, f.v)}%"></i></div></div>${I.chev}</a>`;
const fbNewCard = (fb, v) => `<a class="card fbnew" role="button" tabindex="0" data-a="openFeedback">${duo("retro", "lg")}<div class="fbn-b"><b>Tu coach te envió tu retroalimentación</b><small>Para la semana ${fb.forN}${fb.videoUrl ? (v ? ` · llevas el ${v} % del video` : " · toca para ver el video") : " · toca para verla"}</small>${fb.videoUrl ? `<div class="vbar"><i style="width:${Math.max(3, v)}%"></i></div>` : ""}</div>${I.chev}</a>`;

["suppTick", "depo", "gutDepo", "water", "waterDel", "addMeal", "mealNoteSave", "mealCopyFrom", "itemDel"].forEach((n) => SERIAL.add(n)); // v1.127.0: en fila
act("suppTick", async (el) => { const d = await getDay(S.date); await setDay(S.date, { supps: { ...(d.supps || {}), [el.dataset.id]: el.checked } }); el.closest(".supck")?.classList.toggle("on", el.checked); });
async function cardioWeek(w) {
  const days = await getDays(w.first, w.last);
  const out = {}; for (const [d, v] of Object.entries(days)) if ((v.cardio || []).length) out[d] = true; return out;
}
function bellBtn(pend) {
  S.pend = pend;
  const urgent = pend.filter((p) => p.c === "r" || p.to === "checkin" || p.c === "b").length;
  return `<button class="icon-btn bell ${urgent ? "ring" : ""}" data-a="bellOpen" title="Pendientes">${I.bell}${pend.length ? `<i class="bdg">${pend.length}</i>` : ""}</button>`;
}
act("bellOpen", () => {
  const pend = S.pend || [];
  sheet("Pendientes de hoy", pend.length ? `<div class="pendlist">${pend.map((p) => `<a class="pend ${p.c}" href="#${p.to}" data-a="closeSheet"><span class="dot"></span>${esc(p.t)}${I.chev}</a>`).join("")}</div>` : `<p class="muted center">Todo al día ✓</p>`);
});
async function pendings(day, plan, w) {
  const out = [], h = new Date().getHours();
  if (ymd() < appStart(S.client)) return out; // aún no parte: nada pendiente
  if (!day.weight) out.push({ t: "Registrar tu peso de hoy", to: "peso", c: "y" });
  const meals = Object.values(day.meals || {}).filter((m) => m.length).length;
  if (h >= 11 && meals === 0) out.push({ t: "Aún no registras comidas hoy", to: "comida", c: "r" });
  else if (h >= 20 && meals < 3) out.push({ t: "Completa tus comidas de hoy", to: "comida", c: "y" });
  if (h >= 15 && sum(day.water || [], (x) => x.ml) < (S.client.water || 2500) / 2) out.push({ t: "Vas atrasado con el agua", to: "agua", c: "y" });
  if (!day.sleep) out.push({ t: "Registrar cómo dormiste", to: "sueno", c: "y" });
  // v1.107.0: la retro del coach queda pendiente hasta ver el video completo
  if (has("feedback")) { const fb = freshFb(S.client); if (fb) { const v = await fbViewed(fb); if (v < 90) out.unshift({ t: fb.videoUrl ? `Ver tu retroalimentación${v ? ` (llevas el ${v} %)` : ""}` : "Leer tu retroalimentación", to: "progreso", c: "r" }); } }
  // v1.108.1: la retro de la semana anterior que no alcanzó a ver sigue pendiente (se ve en el Timeline)
  if (has("feedback")) { const pf = await prevUnseenFb(); if (pf) out.unshift({ t: `Ver tu retroalimentación de la semana ${pf.forN}${pf.v ? ` (llevas el ${pf.v} %)` : ""}`, to: "timeline", c: "r" }); }
  for (const s of plan.slots) if (s.status === "atrasado") out.push({ t: s.queued ? `Entrenamiento pendiente: ${s.name}` : `Entrenamiento atrasado: ${s.name} (${fmtDate(s.date)})`, to: "entreno", c: "y" });
  const hoy = plan.slots.find((s) => s.status === "hoy"); if (hoy) out.push({ t: `Hoy te toca ${hoy.name}`, to: "entreno", c: "b" });
  if (plan.rotation && plan.missing) out.push({ t: `Te ${plan.missing > 1 ? "faltan" : "falta"} ${plan.missing} entrenamiento${plan.missing > 1 ? "s" : ""} y ya no alcanzan los días con descanso entremedio: habla con tu coach`, to: "entreno", c: "y" });
  const phk = `ima-ph-${S.cid}-${w.key}`; let hasPh = LS.get(phk) === "1"; // ya subió fotos esta semana: no se vuelven a pedir
  if (!hasPh) { hasPh = (await db.query(P() + "/photos", [["week", "==", w.key]])).some((p) => !["comida", "equipo"].includes(p.kind)); if (hasPh) LS.set(phk, "1"); }
  if (!hasPh) out.push({ t: "Sube tus fotos de esta semana", to: "fotos", c: "y" });
  const cw = ciWeek(S.client);
  // v1.72 (Joaquín): fotos cada semana (en el check-in), medidas cada 4 semanas: la última semana de cada bloque de 4 (solo cuando las medidas estén activas)
  if (!MEASURES_SOON && has("prog_measures") && w?.n >= 4 && w.n % 4 === 0 && ymd() >= addDays(w.last, -1)) { const ms = await db.list(P() + "/measures").catch(() => []); if (!ms.some((m) => m.id >= w.first)) out.push({ t: "Toca medirte (cada 4 semanas)", to: "medidas", c: "y" }); }
  // v1.81.3 (Joaquín): si empezó el check-in y lo dejó a medias (borrador en el celular sin enviar), se le recuerda terminarlo
  // v1.81.4: si no lo mandó, el check-in sigue pendiente durante la semana siguiente, hasta que se abre el nuevo (entonces solo sale el nuevo)
  const ciT = ciTarget(S.client, cw), ciSent = ciT ? !!(await db.get(P() + "/checkins/" + ciT.w.key)) : true, ciHalf = !ciSent && ciDraftHas(ciT.w.key), ciTo = ciT && ciT.w.key !== cw.w.key ? "checkin/" + ciT.w.key : "checkin";
  if (!S.client?.paused && ciHalf) out.push({ t: "Dejaste tu check-in a medias: termínalo y envíalo", to: ciTo, c: "r" });
  else if (!S.client?.paused && !ciSent) out.push({ t: ciT.late ? `Tienes pendiente el check-in de la semana ${ciT.w.n}` : "Completa tu check-in semanal", to: ciTo, c: "r" });
  return out;
}

export const GUT_SX = ["Hinchazón", "Gases", "Acidez o reflujo", "Náuseas", "Vómitos", "Diarrea", "Estreñimiento", "Dolor abdominal", "Otra"];
// Molestias del día: la lista marcada (v1.107) o el texto libre de antes
export const gutTxt = (d) => d?.gut || "";
act("depo", async (el) => { const d = await getDay(S.date); await setDay(S.date, { depos: Math.max(0, (d.depos || 0) + +el.dataset.n) }); refresh(); });
// v1.107.0 (Joaquín): digestión con la escala de Bristol (consultable) y las molestias marcadas; si marca "Ninguna" no se pregunta más.
let GUT = {};
const BRISTOL = [["Trozos duros separados, como nueces", "Estreñimiento"], ["Forma de salchicha, pero con grumos", "Estreñimiento leve"], ["Salchicha con grietas en la superficie", "Normal"], ["Salchicha o serpiente, suave y lisa", "Lo ideal"], ["Trozos blandos con bordes definidos", "Falta de fibra"], ["Trozos blandos, bordes deshechos, pastosa", "Diarrea leve"], ["Totalmente líquida, sin trozos", "Diarrea"]];
const bristolSvg = (n) => {
  const f = "var(--i-peso)", st = `fill="${f}" stroke="rgba(0,0,0,.25)" stroke-width="1"`;
  const shapes = {
    1: [8, 22, 36, 50, 64].map((x, i) => `<circle cx="${x + 3}" cy="${14 + (i % 2 ? 3 : -2)}" r="5.5" ${st}/>`).join(""),
    2: `<path d="M5 15c0-6 6-7 9-7h40c6 0 12 2 12 7s-6 7-12 7H14c-3 0-9-1-9-7z" ${st}/><path d="M18 9v12M30 9v12M42 9v12M54 9v12" stroke="rgba(0,0,0,.3)" stroke-width="2"/>`,
    3: `<path d="M5 15c0-5 5-7 9-7h42c5 0 11 2 11 7s-6 7-11 7H14c-4 0-9-2-9-7z" ${st}/><path d="M20 9l3 4M34 9l-2 5M47 10l3 4M27 21l2-4M52 21l-2-4" stroke="rgba(0,0,0,.35)" stroke-width="1.5"/>`,
    4: `<path d="M5 17c6-10 18-10 28-6s20 6 34-2c-6 12-20 12-30 8S14 12 5 17z" ${st}/>`,
    5: [10, 28, 46, 62].map((x, i) => `<ellipse cx="${x}" cy="${15 + (i % 2 ? 3 : -2)}" rx="8" ry="5" ${st}/>`).join(""),
    6: `<path d="M6 17c2-6 8-3 11-7 4-4 9 2 13-1 5-3 9 3 14 0 4-2 10 1 12 4 2 4-4 6-9 6-5 1-10-1-15 1-6 2-11 0-16 0-6 1-11 1-10-3z" ${st} opacity=".9"/>`,
    7: `<path d="M4 18c8-3 14 3 22 0s14-4 22-1 12 2 18 0v4c-8 3-14-1-22 1s-14 3-22 0-12 0-18 0z" ${st} opacity=".75"/>`
  };
  return `<svg viewBox="0 0 74 30" aria-hidden="true">${shapes[n]}</svg>`;
};
act("bristolInfo", () => {
  const box = $("#bristolBox"); if (box) { box.hidden = !box.hidden; return; }
});
act("gutNote", async () => {
  const d = await getDay(S.date), gs = d.gutSx || {};
  GUT = { list: new Set(gs.list || (d.gut ? ["Otra"] : [])), int: gs.int || "", when: gs.when || "", bristol: d.bristol || "" };
  const showMore = () => GUT.list.size && !GUT.list.has("Ninguna");
  sheet("Digestión de hoy", `<div class="row between"><b>Deposiciones</b><div class="stepper-s"><button data-a="gutDepo" data-n="-1">−</button><b id="gDep">${d.depos ?? 0}</b><button data-a="gutDepo" data-n="1">+</button></div></div>
  <div class="row between mt"><b class="small">Escala de Bristol</b><button class="lnk" data-a="bristolInfo">Consultar escala de Bristol</button></div>
  <div class="pick num" id="gBr">${[1, 2, 3, 4, 5, 6, 7].map((n) => `<button class="${+GUT.bristol === n ? "on" : ""}" data-a="gutBr" data-v="${n}">${n}</button>`).join("")}</div>
  <div class="bristol" id="bristolBox" hidden>${BRISTOL.map(([t, k], i) => `<div><b>${i + 1}</b>${bristolSvg(i + 1)}<small><em>${k}</em>${t}</small></div>`).join("")}</div>
  <b class="small">¿Tuviste alguna molestia?</b> <small class="muted">(puedes marcar varias)</small>
  <div class="pick" id="gSx">${["Ninguna", ...GUT_SX].map((x) => `<button class="${GUT.list.has(x) ? "on" : ""}" data-a="gutSx" data-v="${esc(x)}">${x}</button>`).join("")}</div>
  <div id="gMore" ${showMore() ? "" : "hidden"}>
  <b class="small">¿Qué tan fuerte?</b><div class="pick" id="gInt">${["Leve", "Moderada", "Fuerte"].map((x) => `<button class="${x === GUT.int ? "on" : ""}" data-a="gutInt" data-v="${x}">${x}</button>`).join("")}</div>
  <b class="small">¿Cuándo empezó?</b><div class="pick" id="gWhen">${["Al despertar", "Después del desayuno", "Después del almuerzo", "Después de la once", "Después de la cena", "Todo el día"].map((x) => `<button class="${x === GUT.when ? "on" : ""}" data-a="gutWhen" data-v="${x}">${x}</button>`).join("")}</div>
  <label>Detalle (opcional)<textarea id="gN" rows="2" placeholder="Ej: después de las lentejas">${esc(gs.list ? gs.note || "" : d.gut || "")}</textarea></label></div>
  <button class="btn primary big" data-a="gutSave">Guardar</button>`);
});
act("gutDepo", async (el) => { const d = await getDay(S.date), v = Math.max(0, (d.depos || 0) + +el.dataset.n); await setDay(S.date, { depos: v }); const b = $("#gDep"); if (b) b.textContent = v; });
act("gutBr", (el) => { GUT.bristol = +GUT.bristol === +el.dataset.v ? "" : +el.dataset.v; $$("#gBr button").forEach((b) => b.classList.toggle("on", +b.dataset.v === +GUT.bristol)); });
act("gutSx", (el) => {
  const v = el.dataset.v;
  if (v === "Ninguna") GUT.list = GUT.list.has("Ninguna") ? new Set() : new Set(["Ninguna"]);
  else { GUT.list.delete("Ninguna"); GUT.list.has(v) ? GUT.list.delete(v) : GUT.list.add(v); }
  $$("#gSx button").forEach((b) => b.classList.toggle("on", GUT.list.has(b.dataset.v)));
  const m = $("#gMore"); if (m) m.hidden = !(GUT.list.size && !GUT.list.has("Ninguna"));
});
act("gutInt", (el) => { GUT.int = el.dataset.v; $$("#gInt button").forEach((b) => b.classList.toggle("on", b === el)); });
act("gutWhen", (el) => { GUT.when = el.dataset.v; $$("#gWhen button").forEach((b) => b.classList.toggle("on", b === el)); });
act("gutSave", async () => {
  const list = [...GUT.list], none = !list.length || list.includes("Ninguna");
  const note = none ? "" : ($("#gN")?.value.trim() || ""), sx = list.filter((x) => x !== "Ninguna");
  // `gut` (texto) se sigue llenando con el resumen: el check-in y el panel lo leen desde antes
  const gut = none ? "" : [sx.join(", "), GUT.int ? GUT.int.toLowerCase() : "", GUT.when ? GUT.when.toLowerCase() : ""].filter(Boolean).join(" · ") + (note ? `: ${note}` : "");
  await setDay(S.date, { bristol: GUT.bristol || null, gutSx: list.length ? { list, int: none ? "" : GUT.int, when: none ? "" : GUT.when, note } : null, gut });
  closeSheet(); toast("Digestión guardada"); refresh();
});
act("stepsEdit", async () => {
  const day = await getDay(S.date);
  const b = sheet("Pasos del día", `<p class="muted small">Anótalos desde tu app de pasos o reloj.</p><input id="stepsI" type="number" inputmode="numeric" class="bignum" value="${day.steps || ""}" placeholder="Ej: 10.000"><button class="btn primary big" data-a="stepsSave">Guardar</button>`);
  setTimeout(() => $("#stepsI", b)?.focus(), 250);
});
act("stepsSave", async () => {
  const st = num($("#stepsI").value) || 0; await setDay(S.date, { steps: st }); closeSheet(); refresh();
  // v1.124.0 (Joaquín): en un día que ya terminó no tiene sentido "te faltan X pasos / camina N minutos": solo se celebra si cumplió
  const goal = S.client?.steps || 8000, past = S.date < ymd(), m = past ? (st >= goal ? stepsMsg(st, goal) : null) : stepsMsg(st, goal);
  if (past && !m) toast("Pasos anotados");
  if (m) setTimeout(() => sheet(m.title, `<div class="nightbox"><div class="nb-ic">${m.ic}</div><p>${m.body}</p><button class="btn primary big" data-a="closeSheet">${m.btn}</button></div>`), 350);
});
// Cuánto te falta y una caminata sugerida (~100 pasos por minuto)
export function stepsMsg(st, goal) {
  if (!goal) return null;
  const left = goal - st, pct = st / goal, min = Math.max(5, Math.round(left / 100 / 5) * 5), n = (x) => Math.round(x).toLocaleString("es-CL");
  if (left <= 0) return { ic: "🏆", title: "¡Meta de pasos cumplida!", body: `Llevas ${n(st)} pasos de ${n(goal)}. Excelente trabajo.`, btn: "¡Vamos!" };
  if (pct < 0.5) return { ic: "🚶", title: "Te falta más de la mitad", body: `Llevas ${n(st)} de ${n(goal)} pasos. ¿Y si hacemos una caminata? Con unos <b>${min} minutos</b> caminando a buen ritmo llegas a tu meta.`, btn: "¡Vamos a caminar!" };
  if (pct < 0.8) return { ic: "👟", title: "Vas bien, sigue así", body: `Llevas ${n(st)} pasos; te faltan <b>${n(left)}</b>. Una caminata de unos <b>${min} minutos</b> y lo logras.`, btn: "Dale" };
  return { ic: "💪", title: "¡Ya casi!", body: `Te faltan solo <b>${n(left)}</b> pasos. Unos ${min} minutos más y meta cumplida.`, btn: "Dale" };
}
// Indicación de cardio del coach: tipo, minutos, intensidad y su descripción completa
const cardioPlanHtml = (c) => (c.perWeek || c.type || c.desc ? `<div class="cardio-plan"><div class="card-t">Tu cardio</div>
  <div class="cp-pills">${c.perWeek ? `<span><b>${c.perWeek}</b> veces/semana</span>` : ""}${c.minutes ? `<span><b>${c.minutes}</b> min</span>` : ""}${c.intensity ? `<span>Intensidad <b>${esc(c.intensity)}</b></span>` : ""}</div>
  ${c.type ? `<div class="cp-type">${esc(c.type)}</div>` : ""}${c.desc ? `<div class="cp-desc">${esc(c.desc)}</div>` : ""}</div>` : "");
act("cardioPlan", () => sheet("Cardio", `${cardioPlanHtml(S.client.cardio || {})}<button class="btn primary big" data-a="cardioAdd">Registrar cardio</button>`));
// v1.107.0 (Joaquín): cardio con el tipo en botones, minutos, intensidad y nota. Arriba sale lo que el coach le dejó programado.
const CARDIO_T = ["Caminata", "Trote", "Bicicleta", "Elíptica", "Remo", "Natación", "Escaladora", "Clase", "Otro"];
let CRD = {};
act("cardioAdd", () => {
  const c = S.client.cardio || {}, t0 = CARDIO_T.find((x) => String(c.type || "").toLowerCase().startsWith(x.toLowerCase().slice(0, 4))) || (c.type ? "Otro" : "");
  CRD = { type: t0, other: t0 === "Otro" ? c.type || "" : "", int: { Baja: "Suave", Alta: "Intensa" }[c.intensity] || c.intensity || "" };
  sheet("Registrar cardio", `${cardioPlanHtml(c) ? `<div class="sideal">${duo("cardio")}<span><b>Lo que te programó tu coach:</b> ${[c.perWeek ? c.perWeek + " veces por semana" : "", c.type ? esc(c.type) : "", c.minutes ? c.minutes + " min" : "", c.intensity ? "intensidad " + esc(String(c.intensity).toLowerCase()) : ""].filter(Boolean).join(" · ")}${c.desc ? `<br><small class="muted">${esc(c.desc)}</small>` : ""}</span></div>` : ""}
  <b class="small">¿Qué tipo de cardio hiciste?</b><div class="pick" id="crT">${CARDIO_T.map((x) => `<button class="${x === CRD.type ? "on" : ""}" data-a="crType" data-v="${x}">${x}</button>`).join("")}</div>
  <input id="crO" ${CRD.type === "Otro" ? "" : "hidden"} value="${esc(CRD.other)}" placeholder="¿Cuál? (ej: fútbol, spinning)">
  <label>Minutos<input id="cM" type="number" inputmode="numeric" value="${c.minutes || ""}"></label>
  <b class="small">Intensidad</b><div class="pick" id="crI">${["Suave", "Moderada", "Intensa"].map((x) => `<button class="${x === CRD.int ? "on" : ""}" data-a="crInt" data-v="${x}">${x}</button>`).join("")}</div>
  <label>Nota (opcional)<input id="crN" placeholder="Ej: bici estática, nivel 8"></label>
  <button class="btn primary big" data-a="cardioSave">Guardar</button>`);
});
act("crType", (el) => { CRD.type = el.dataset.v; $$("#crT button").forEach((b) => b.classList.toggle("on", b === el)); const o = $("#crO"); if (o) o.hidden = CRD.type !== "Otro"; });
act("crInt", (el) => { CRD.int = el.dataset.v; $$("#crI button").forEach((b) => b.classList.toggle("on", b === el)); });
act("cardioSave", async () => {
  const type = CRD.type === "Otro" ? ($("#crO")?.value.trim() || "Otro") : CRD.type, min = num($("#cM").value);
  if (!type) return toast("Elige el tipo de cardio");
  if (!min) return toast("Anota los minutos");
  const day = await getDay(S.date);
  await setDay(S.date, { cardio: [...(day.cardio || []), { type, min, int: CRD.int || "", note: $("#crN")?.value.trim() || "", t: hm(new Date()) }] });
  closeSheet(); toast("Cardio registrado"); refresh();
});


// ================================================================ AGUA
act("water", async (el, e) => {
  e?.preventDefault(); e?.stopPropagation();
  const ml = el.dataset.ml === "custom" ? num($("#wC")?.value) : +el.dataset.ml; if (!ml) return;
  const day = await getDay(S.date);
  await setDay(S.date, { water: [...(day.water || []), { ml, t: hm(new Date()) }] });
  toast(`+${ml} ml`); refresh();
});
act("waterDel", async (el) => { const day = await getDay(S.date); const w = day.water || []; w.splice(+el.dataset.i, 1); await setDay(S.date, { water: w }); refresh(); });
async function waterView() {
  await loadWB();
  const day = await getDay(S.date), goal = S.client.water || 2500;
  const total = sum(day.water || [], (x) => x.ml);
  const days = await getDays(addDays(ymd(), -29), ymd());
  const totals = Object.values(days).map((d) => sum(d.water || [], (x) => x.ml)).filter((x) => x > 0);
  const p = Math.min(100, (total / goal) * 100);
  return `${head("Agua", "comida")}${dayStrip()}
  <div class="card center"><div class="ring" style="--p:${p}"><div><b>${r1(total / 1000)}</b><small>de ${r1(goal / 1000)} L</small></div></div>
  <div class="muted small">${total >= goal ? "¡Meta cumplida!" : `Te faltan ${r1((goal - total) / 1000)} L`} · Meta fijada por tu coach</div>
  <div class="row gap center-row wrap">${WB.map((ml) => `<button class="btn" data-a="water" data-ml="${ml}">+${ml} ml</button>`).join("")}<button class="btn ghost small" data-a="wbEdit">✎ Mis envases</button></div>
  <div class="row gap center-row"><input id="wC" type="number" inputmode="numeric" placeholder="Otra cantidad (ml)" style="max-width:170px"><button class="btn primary" data-a="water" data-ml="custom">Registrar</button></div></div>
  <div class="card"><div class="card-t">Registros del día</div>${(day.water || []).map((w, i) => `<div class="li row between"><span><b>${w.ml} ml</b> <span class="muted">${w.t}</span></span><button class="icon-btn" data-a="waterDel" data-i="${i}">🗑</button></div>`).join("") || `<div class="muted small">Sin registros</div>`}</div>
  <div class="card stats3"><div><b>${r1((avg(totals.slice(-7)) || 0) / 1000)} L</b><small>Promedio 7 días</small></div><div><b>${totals.filter((t) => t >= goal).length}</b><small>Días en meta (30 d)</small></div><div><b>${totals.length}</b><small>Días registrados</small></div></div>
  ${await (async () => { const [ma, mb] = monthSpan("agua"), md = await getDays(ma, [mb, ymd()].sort()[0]); return habitCal("agua", (k, n) => { const v = sum(md[k]?.water || [], (x) => x.ml), col = devCol(v, goal); return `<b class="${col ? "dv" : ""}" style="${col ? `--dc:${col}` : "color:var(--dim)"}" title="${v ? r1(v / 1000) + " L" : ""}">${n}${v ? `<small>${r1(v / 1000).toString().replace(".", ",")} L</small>` : ""}</b>`; }, devLegend); })()}`;
}

// ================================================================ COMIDA
async function food() {
  // v1.134.1: las lecturas de la pantalla van juntas (antes una detrás de otra: cada espera se sumaba)
  const [, day, pics, mine, recur] = await Promise.all([loadWB(), getDay(S.date), db.query(P() + "/photos", [["date", "==", S.date]]), db.list(P() + "/foods"), recurring()]);
  const c = S.client, tot = dayTotals(day);
  const water = sum(day.water || [], (x) => x.ml);
  const photos = pics.filter((p) => p.kind === "comida");
  const saved = mine.filter((f) => f.type === "receta").sort((a, b) => (b.used || 0) - (a.used || 0)).slice(0, 3);
  // Atajos a Mis comidas solo en la próxima comida vacía (la primera vacía después de la última con algo), para no llenar todo
  const REC = recur.filter((r) => r.from <= S.date && !day.recDone?.[r.id] && S.date >= addDays(ymd(), -1));
  const ML = mealList(day), lastFull = ML.reduce((a, m, i) => ((day.meals?.[m] || []).length ? i : a), -1), nextEmpty = ML.slice(lastFull + 1).find((m) => !(day.meals?.[m] || []).length);
  return `${head("Alimentación")}${dayStrip()}
  <div class="card sticky-macros foodsum"><div class="row between fs-t"><div><small class="muted">Llevas</small><div class="fs-k"><b>${r0(tot.kcal).toLocaleString("es-CL")}</b> <span>de ${(c.kcal || 0).toLocaleString("es-CL")} kcal</span></div></div><span class="fs-q">${c.kcal ? (tot.kcal > c.kcal ? `<b>${r0(tot.kcal - c.kcal).toLocaleString("es-CL")}</b> sobre tu meta` : `quedan <b>${r0(c.kcal - tot.kcal).toLocaleString("es-CL")}</b>`) : ""}</span></div>
    <div class="kbar k ${c.kcal && tot.kcal > c.kcal * 1.05 ? "over" : ""}"><i style="width:${c.kcal ? Math.min(100, (tot.kcal / c.kcal) * 100) : 0}%"></i></div>
    <div class="mbars">${[["Carbohidratos", tot.cho, c.cho, "c-c", "c"], ["Lípidos", tot.fat, c.fat, "c-l", "l"], ["Proteína", tot.prot, c.prot, "c-p", "p"]].map(([l, v, g, cl, d]) => `<div class="mb ${cl}"><small>${l}</small><div><b>${r0(v)}</b> <small class="muted">de ${g || "–"} g</small></div><div class="bar-o"><div class="bar-i" style="width:${g ? Math.min(100, (v / g) * 100) : 0}%"></div></div><small class="muted">${g ? (v >= g * 0.95 ? (v > g * 1.1 ? `${r0(v - g)} g sobre la meta` : "✓ cumplido") : `te quedan ${r0(g - v)} g`) : ""}</small></div>`).join("")}</div></div>
  ${has("plan_pdf") || has("plan_menus") || has("plan_pauta") || has("macro_guide") ? `<a class="btn block planbtn" href="#plan"><span>Ver mi plan de alimentación</span>${I.chev}</a>` : ""}
  ${mealList(day).map((m) => {
    const items = day.meals?.[m] || [], mt = items.reduce((t, it) => { const x = itemMacros(it); for (const k in t) t[k] += x[k]; return t; }, { kcal: 0, cho: 0, fat: 0, prot: 0 });
    const ph = photos.filter((p) => p.meal === m);
    return `<div class="card meal ${items.length ? "" : "empty"}"><div class="mh"><div><b>${m}</b><small class="mtot">${items.length ? "" : '<span class="nada">Sin registrar</span>'}<b>${r0(mt.kcal)} kcal</b><i class="mc">C ${r0(mt.cho)}</i><i class="ml">L ${r0(mt.fat)}</i><i class="mp">P ${r0(mt.prot)}</i></small></div>
    <div class="row"><button class="icon-btn" data-a="mealMenu" data-m="${m}">⋯</button><button class="icon-btn add ${m === nextEmpty ? "next" : ""}" data-a="addFood" data-m="${m}" aria-label="Agregar a ${m}">${I.plus}</button></div></div>
    ${REC.filter((r) => r.meal === m).map((r) => `<div class="fi recsug"><span>🔁 ${esc(r.it.name)}<small>${r.it.per100 === false ? "" : r0(r.it.g) + " g · "}${r0(itemMacros(r.it).kcal)} kcal · ¿lo comiste hoy?</small></span><span class="row gap"><button class="btn tiny primary" data-a="recDo" data-id="${r.id}">Comí</button><button class="btn tiny ghost" data-a="recDo" data-id="${r.id}" data-v="no">Hoy no</button><button class="icon-btn" data-a="recurX" data-id="${r.id}" title="Quitar">✕</button></span></div>`).join("")}
    ${items.map((it, i) => `<div class="fi" data-a="editItem" data-m="${m}" data-i="${i}">${(() => { const x = itemMacros(it); return `<span>${esc(it.name)}<small>${r0(it.g)} g</small><small class="imac"><i class="mc">C ${r1(x.cho)}</i><i class="ml">L ${r1(x.fat)}</i><i class="mp">P ${r1(x.prot)}</i></small></span><span>${r0(x.kcal)} kcal</span>`; })()}</div>`).join("")}
    ${m === nextEmpty && saved.length && S.date >= addDays(ymd(), -1) ? `<div class="qsaved">⭐ ${saved.map((r) => `<button class="chip" data-a="addRecipe" data-id="${r.id}" data-m="${m}">${esc(r.name)}</button>`).join("")}</div>` : ""}
    ${day.mealNotes?.[m] ? `<div class="note">📝 ${esc(day.mealNotes[m])}</div>` : ""}
    ${ph.length ? `<div class="thumbs">${ph.map((p) => `<img loading="lazy" src="${mediaUrl(p.id || "", p.data)}" data-a="viewPhoto" data-id="${p.id}">`).join("")}</div>` : ""}</div>`;
  }).join("")}
  ${!hasFood(day) && S.date >= addDays(ymd(), -1) ? `<button class="btn block ghost" data-a="dayCopy">⧉ Copiar todo lo que comí ayer</button>` : ""}
  <button class="btn block ghost addmeal" data-a="addMeal">${I.plus} Agregar otra comida</button>
`;
}

// v1.69: repetir el día anterior completo (para quienes comen casi igual todos los días). Solo en un día sin comida registrada.
act("dayCopy", async () => {
  const y = await getDay(addDays(S.date, -1)); if (!hasFood(y)) return toast("Ayer no tienes comida registrada");
  if (!(await confirmBox("Se copian todas las comidas de ayer a este día. Después puedes cambiar o borrar lo que no comiste.", "Copiar"))) return;
  const meals = {}; for (const [m, items] of Object.entries(y.meals || {})) if (items.length) meals[m] = items.map(({ t, ...x }) => x);
  await setDay(S.date, { meals, ...(y.mealCount ? { mealCount: y.mealCount } : {}) }); toast("Copiado: revisa las cantidades"); refresh();
});
act("addMeal", async () => { const d = await getDay(S.date); await setDay(S.date, { mealCount: mealList(d).filter((m) => m.startsWith("Comida ")).length + 1 }); refresh(); });
act("mealMenu", (el) => {
  const m = el.dataset.m;
  sheet(m, `<button class="btn block" data-a="mealNote" data-m="${m}">📝 Añadir nota</button>
  <label class="btn block">📷 Añadir foto<input type="file" accept="image/*" hidden data-a-change="mealPhoto" data-m="${m}"></label>
  <button class="btn block" data-a="mealCopy" data-m="${m}">⧉ Copiar de otro día…</button>
  ${S.date !== ymd() ? `<button class="btn block" data-a="mealToToday" data-m="${m}">⇢ Copiar esta comida a hoy</button>` : ""}
  <button class="btn block" data-a="mealRecipe" data-m="${m}">⭐ Guardar esta comida <small class="muted">(para repetirla con un toque)</small></button>
  <button class="btn block danger" data-a="mealClear" data-m="${m}">Vaciar comida</button>`);
});
act("mealNote", async (el) => {
  const m = el.dataset.m, day = await getDay(S.date);
  sheet("Nota · " + m, `<textarea id="mN" rows="3" placeholder="Ej: preentreno, me cayó pesado">${esc(day.mealNotes?.[m] || "")}</textarea><button class="btn primary big" data-a="mealNoteSave" data-m="${m}">Guardar</button>`);
});
act("mealNoteSave", async (el) => { const day = await getDay(S.date); await setDay(S.date, { mealNotes: { ...(day.mealNotes || {}), [el.dataset.m]: $("#mN").value } }); closeSheet(); refresh(); });
act("mealPhoto", async (el) => {
  const f = el.files[0]; if (!f) return; let data; try { data = await compressImage(f, 700, 0.6); } catch (e) { el.value = ""; return toast(e.message || "No se pudo leer la foto", 6000); } const id = uid();
  await db.set(`${P()}/photos/${id}`, { kind: "comida", meal: el.dataset.m, date: S.date, week: weekInfo(S.client, S.date).key, data, at: Date.now() });
  closeSheet(); toast("Foto guardada"); refresh();
});
// v1.124.0 (Joaquín: "mi comida 5 de hoy puede ser mi comida 1 de ayer"): se ve el día anterior completo (y se puede ir más atrás)
// y se elige qué comida copiar a la comida de hoy.
async function mealCopySheet(m, src) {
  const y = await getDay(src), ms = mealList(y).filter((k) => (y.meals?.[k] || []).length), extra = Object.keys(y.meals || {}).filter((k) => !ms.includes(k) && (y.meals[k] || []).length);
  const list = [...ms, ...extra], back = addDays(src, -1), fwd = addDays(src, 1), maxD = addDays(S.date, -1);
  const it = (x) => `${esc(x.name)}${x.per100 === false ? "" : ` <small class="muted">${r0(x.g)} g</small>`}`;
  sheet(`Copiar a ${m}`, `<div class="row between"><button class="btn small ghost" data-a="mealCopyDay" data-m="${esc(m)}" data-d="${back}">‹</button><b>${src === addDays(ymd(), -1) ? "Ayer · " : ""}${fmtDate(src)}</b><button class="btn small ghost" data-a="mealCopyDay" data-m="${esc(m)}" data-d="${fwd}" ${fwd > maxD ? "disabled" : ""}>›</button></div>
    ${list.length ? list.map((k) => { const items = y.meals[k], kc = items.reduce((t, x) => t + itemMacros(x).kcal, 0);
      return `<div class="card mt"><div class="row between"><b>${esc(k)}</b><small class="muted">${r0(kc)} kcal</small></div><div class="small">${items.map(it).join(" · ")}</div>
        <button class="btn primary block mt" data-a="mealCopyFrom" data-m="${esc(m)}" data-src="${esc(k)}" data-d="${src}">Copiar a ${esc(m)}</button></div>`; }).join("")
      : `<p class="muted center pad">Ese día no tiene comidas registradas.</p>`}`);
}
act("mealCopy", (el) => mealCopySheet(el.dataset.m, addDays(S.date, -1)));
act("mealCopyDay", (el) => mealCopySheet(el.dataset.m, el.dataset.d));
act("mealCopyFrom", async (el) => {
  const m = el.dataset.m, y = await getDay(el.dataset.d), d = await getDay(S.date), items = (y.meals?.[el.dataset.src] || []).map(({ t, ...x }) => x);
  if (!items.length) return toast("Esa comida está vacía");
  await setDay(S.date, { meals: { ...(d.meals || {}), [m]: [...(d.meals?.[m] || []), ...items] } }); closeSheet(); toast(`Copiado: ${el.dataset.src} → ${m}`); refresh();
});
act("mealToToday", async (el) => {
  const m = el.dataset.m, src = await getDay(S.date), items = (src.meals?.[m] || []).map(({ t, ...x }) => x); if (!items.length) return toast("Esta comida está vacía");
  const d = await getDay(ymd()); await setDay(ymd(), { meals: { ...(d.meals || {}), [m]: [...(d.meals?.[m] || []), ...items] } }); closeSheet(); toast("Copiada a hoy en " + m);
});
// v1.72: alimentos recurrentes (lo que come todos los días): settings/recurring = { items: [{ id, meal, it, from, days? }] }.
// Desde el día siguiente aparecen sugeridos en esa comida; solo suman cuando el cliente toca "Comí" (day.recDone[id] = true | "no").
async function recurring() { return ((await db.get(`${P()}/settings/recurring`).catch(() => null)) || {}).items || []; }
act("itemRecur", async (el) => {
  const d = await getDay(S.date), it = d.meals?.[el.dataset.m]?.[+el.dataset.i]; if (!it) return;
  const L = await recurring(), { t, ...x } = it;
  if (L.some((r) => r.meal === el.dataset.m && r.it.name === it.name)) return toast("Ya lo tienes como recurrente");
  L.push({ id: uid(), meal: el.dataset.m, it: x, from: addDays(ymd(), 1) });
  await db.set(`${P()}/settings/recurring`, { items: L }); closeSheet(); toast("Desde mañana te lo sugiero en " + el.dataset.m);
});
act("recDo", async (el) => {
  const L = await recurring(), r = L.find((x) => x.id === el.dataset.id); if (!r) return;
  const d = await getDay(S.date), done = { ...(d.recDone || {}), [r.id]: el.dataset.v === "no" ? "no" : true };
  const meals = el.dataset.v === "no" ? d.meals || {} : { ...(d.meals || {}), [r.meal]: [...(d.meals?.[r.meal] || []), { ...r.it }] };
  await setDay(S.date, { meals, recDone: done }); closeSheet(); refresh();
});
// v1.124.0 (Joaquín: "presiono la X y no pasa nada"): el nombre "recStop" lo usaba también la grabadora (recorder.js) y le ganaba.
// Ahora la ✕ pregunta: quitarlo solo de hoy o dejar de sugerirlo (ya no es recurrente).
act("recurX", async (el) => {
  const r = (await recurring()).find((x) => x.id === el.dataset.id); if (!r) return;
  sheet("Quitar sugerencia", `<p>🔁 <b>${esc(r.it.name)}</b> · ${esc(r.meal)}</p>
    <button class="btn block" data-a="recDo" data-id="${r.id}" data-v="no">Quitar solo de hoy</button>
    <button class="btn danger block" data-a="recurStop" data-id="${r.id}">Dejar de sugerirlo (ya no lo como seguido)</button>
    <p class="muted small">Lo que ya registraste se mantiene.</p>`);
});
act("recurStop", async (el) => { const L = (await recurring()).filter((x) => x.id !== el.dataset.id); await db.set(`${P()}/settings/recurring`, { items: L }, false); closeSheet(); toast("Listo: ya no te lo sugiero"); refresh(); });
act("mealClear", async (el) => { if (!(await confirmBox("¿Vaciar " + el.dataset.m + "?"))) return; const d = await getDay(S.date); await setDay(S.date, { meals: { ...(d.meals || {}), [el.dataset.m]: [] } }); closeSheet(); refresh(); });
act("mealRecipe", async (el) => {
  const d = await getDay(S.date), items = d.meals?.[el.dataset.m] || []; if (!items.length) return toast("La comida está vacía");
  const name = await promptBox("Nombre de esta comida (ej: Desayuno de siempre)"); if (!name) return;
  await db.set(`${P()}/foods/${uid()}`, { type: "receta", name, items: items.map(({ t, ...it }) => it), at: Date.now() }); closeSheet(); toast("Guardada en ⭐ Mis comidas");
});
act("viewPhoto", async (el) => { const p = await db.get(`${P()}/photos/${el.dataset.id}`); sheet("Foto", `<img class="full" src="${p.data}" data-zoom><button class="btn danger" data-a="delPhoto" data-id="${el.dataset.id}">Eliminar</button>`); });
act("delPhoto", async (el) => { if (!(await confirmBox("¿Eliminar foto?"))) return; await db.del(`${P()}/photos/${el.dataset.id}`); closeSheet(); refresh(); });


// ---------- Agregar alimento
const BARCODE = `<svg viewBox="0 0 26 20" fill="currentColor" aria-hidden="true"><rect x="1" y="2" width="2" height="16"/><rect x="5" y="2" width="1" height="16"/><rect x="8" y="2" width="3" height="16"/><rect x="13" y="2" width="1" height="16"/><rect x="16" y="2" width="2" height="16"/><rect x="20" y="2" width="1" height="16"/><rect x="23" y="2" width="2" height="16"/></svg>`;
// Agregar alimento: pantalla completa, buscador siempre arriba (así lo que aparece no queda tapado por el teclado)
let FS = { meal: "", tab: "frec", q: "", sel: null, results: [] };
const FTABS = [["frec", "Frecuentes"], ["recetas", "⭐ Mis comidas"], ["fav", "Favoritos"], ["rapido", "Añadir rápido"], ["supl", "Suplementos"], ["crear", "Crear"]];
act("addFood", (el) => { rescueScanned(); FS = { meal: el.dataset.m, tab: "frec", q: "", sel: null, results: [], planG: 0 }; openFoodSheet(); });
// Pestaña "Mi plan": atajo a los alimentos de las opciones del plan (solo si el cliente tiene opciones)
const planMenus = () => (has("plan_menus") && S.client?.menus?.length ? S.client.menus : null);
const ftabs = () => (planMenus() ? [FTABS[0], ["plan", "Mi plan"], ...FTABS.slice(1)] : FTABS);
async function openFoodSheet() {
  sheet(FS.meal, `<div class="fs-top"><div class="row gap"><div class="fsearch grow">${I.search}<input id="fq" type="search" placeholder="Buscar alimento o marca…" value="${esc(FS.q)}" data-a-input="foodSearch" autocomplete="off" enterkeyhint="search"></div><button class="btn scanbtn" data-a="scan" title="Escanear el código de barras del envase">${BARCODE}<span>Escanear</span></button></div>
    <div class="seg scroll" id="ftabs">${ftabsHtml()}</div></div><div id="fsb"></div>`, { full: true });
  getFoodBase().catch(() => {}); // v1.102.2: la base se prepara mientras mira Frecuentes, para que al escribir salga al tiro
  await renderFoodTab();
}
const ftabsHtml = () => ftabs().map(([k, l]) => `<button class="${FS.tab === k ? "on" : ""} ${k === "plan" ? "plantab" : ""}" data-a="foodTab" data-t="${k}">${l}</button>`).join("");
act("foodTab", (el) => { FS.tab = el.dataset.t; FS.sel = null; FS.q = ""; FS.planG = 0; FS.fromPlan = null; const q = $("#fq"); if (q) q.value = ""; $("#ftabs").innerHTML = ftabsHtml(); renderFoodTab(); });
async function renderFoodTab() {
  const box = $("#fsb"); if (!box) return;
  if (FS.sel) return (box.innerHTML = foodDetail(FS.sel), syncFood());
  // v1.102.2: el buscador se dibuja al tiro, sin esperar a Firebase (showResults trae los alimentos propios con plazo)
  if (FS.tab === "buscar") {
    box.innerHTML = `${FS.planG ? `<p class="note small">Elige el alimento que vas a comer: queda con los <b>${r0(FS.planG)} g</b> de tu plan.</p>` : ""}<div id="fres"></div><button class="btn ghost small block" data-a="offSearch">¿No aparece? Buscar en internet (Open Food Facts)</button>`;
    return showResults();
  }
  const custom = await db.list(P() + "/foods");
  if (FS.tab === "voz") {
    box.innerHTML = voiceTab(); if (FS.vitems?.length) drawVoice();
  } else if (FS.tab === "plan") {
    box.innerHTML = planTab();
  } else if (FS.tab === "frec") {
    box.innerHTML = `<p class="muted small">Lo que más has registrado en el último mes. Tócalo y queda con la cantidad de la última vez.</p><div id="frecL"></div>`;
    drawFrequent();
  } else if (FS.tab === "rapido") {
    box.innerHTML = `<label>Nombre<input id="qN" placeholder="Ej: avena"></label><label>Gramos consumidos<input id="qG" type="text" inputmode="decimal" placeholder="Opcional"></label>
    <div class="grid4"><label>Kcal<input id="qK" type="text" inputmode="decimal" data-a-input="qCheck"></label><label>CHO<input id="qC" type="text" inputmode="decimal" data-a-input="qCheck"></label><label>Lípidos<input id="qF" type="text" inputmode="decimal" data-a-input="qCheck"></label><label>Proteína<input id="qP" type="text" inputmode="decimal" data-a-input="qCheck"></label></div>
    <div id="qMsg" class="small"></div><button class="btn primary big" data-a="quickAdd">Añadir a ${esc(FS.meal)}</button>`;
  } else if (FS.tab === "fav") {
    const favs = custom.filter((f) => f.fav);
    box.innerHTML = favs.length ? favs.map((f) => resRow(f)).join("") : `<p class="muted center pad">Toca el ♡ en un alimento para guardarlo aquí.</p>`;
    FS.results = favs;
  } else if (FS.tab === "recetas") {
    // v1.65: "Mis comidas" = comidas completas guardadas (type receta) que se agregan con un toque + preparaciones caseras
    const rec = custom.filter((f) => f.type === "receta").sort((a, b) => (b.used || 0) - (a.used || 0) || a.name.localeCompare(b.name));
    const preps = custom.filter((f) => f.prep); FS.results = preps;
    box.innerHTML = `<div class="shop-g">Comidas guardadas</div>${rec.length ? rec.map((r) => `<div class="fi savedm"><span data-a="addRecipe" data-id="${r.id}">${esc(r.name)}<small>${esc(r.items.map((it) => `${it.name} ${r0(it.g)} g`).join(" · "))}</small></span><span class="row gap"><b data-a="addRecipe" data-id="${r.id}">${r0(sum(r.items, (it) => itemMacros(it).kcal))} kcal ＋</b><button class="icon-btn" data-a="recipeDel" data-id="${r.id}" title="Borrar">✕</button></span></div>`).join("")
      : `<p class="muted small pad">Para algo que comes seguido (tu desayuno de siempre, tu colación): anótalo una vez y en esa comida toca <b>⋯ → Guardar esta comida</b>. Después la agregas completa con un toque, desde aquí o desde el inicio de la comida vacía.</p>`}
      ${preps.length ? `<div class="shop-g">Preparaciones caseras</div>${preps.map((f) => resRow(f)).join("")}` : `<p class="muted small pad">Para algo que cocinas en casa (ej. lentejas) usa Crear → Preparación casera.</p>`}`;
  } else if (FS.tab === "supl") {
    const sup = custom.filter((f) => f.type === "supl");
    FS.results = sup;
    box.innerHTML = `${sup.map((f) => resRow(f)).join("") || `<p class="muted small">Aún no tienes suplementos.</p>`}<button class="btn block" data-a="foodTab" data-t="crear" data-supl="1">＋ Crear suplemento</button>`;
  } else if (FS.tab === "crear") {
    FS.cmode ||= "prod";
    const seg = `<div class="seg scroll"><button class="${FS.cmode === "prod" ? "on" : ""}" data-a="cMode" data-m="prod">Producto con etiqueta</button><button class="${FS.cmode === "prep" ? "on" : ""}" data-a="cMode" data-m="prep">Preparación casera</button><button class="${FS.cmode === "mine" ? "on" : ""}" data-a="cMode" data-m="mine">Mis alimentos</button></div>`;
    if (FS.cmode === "prep") { box.innerHTML = seg + prepHtml(); return drawPrep(); }
    if (FS.cmode === "mine") return (box.innerHTML = seg + mineHtml(custom));
    if (FS.cmode === "edit") { const f = custom.find((x) => x.id === FS.editId); if (!f) { FS.cmode = "mine"; return renderFoodTab(); } return (box.innerHTML = editFoodHtml(f)); }
    box.innerHTML = seg + `<div class="guide"><b>¿Cuándo usarlo?</b> Para un producto envasado que no aparece al buscar ni al escanear. Sácale una foto a la tabla nutricional (o cópiala a mano): si viene “por porción”, anota de cuántos gramos es la porción; si no, anota los valores por 100 g. Para algo que cocinas en casa (lentejas, cazuela, queque) usa <b>Preparación casera</b>.</div><label>Tipo<select id="nT"><option value="alimento">Alimento</option><option value="supl">Suplemento</option></select></label>
    <label>Nombre *<input id="nN"></label><label>Marca<input id="nB"></label><div class="row gap"><label class="grow">Código de barras<input id="nCode" inputmode="numeric"></label><button class="btn scanbtn" data-a="scan" data-into="nCode" style="align-self:end">${BARCODE}<span>Escanear</span></button></div>
    <label>Tamaño de la porción (g)<input id="nPor" type="text" inputmode="decimal" placeholder="Ej: 30 (1 scoop)"></label>
    <button class="btn block mt" data-a="lblPhoto">📷 Sacar foto a la tabla nutricional</button><input type="file" id="lblFile" accept="image/*" capture="environment" hidden data-a-change="lblRead"><div id="lblMsg" class="muted small">${CONFIG.ai?.siteKey ? "La foto de la etiqueta se envía a Google para leerla." : ""}</div>
    <p class="muted small">Aporte por porción indicada (o por 100 g si no indicas porción):</p>
    <div class="grid4"><label>Kcal<input id="nK" type="text" inputmode="decimal"></label><label>CHO<input id="nC" type="text" inputmode="decimal"></label><label>Lípidos<input id="nF" type="text" inputmode="decimal"></label><label>Proteína<input id="nP" type="text" inputmode="decimal"></label></div>
    <button class="btn primary big" data-a="createFood">Crear</button>`;
  }
}
const resRow = (f) => `<div class="fi" data-a="selFood" data-id="${esc(f.id)}"><span>${esc(f.name)}${f.brand ? ` <small>${esc(f.brand)}</small>` : ""}<small>${r0(f.kcal)} kcal · P ${r1(f.prot)} g por 100 g${f.cat ? " · " + esc(f.cat) : ""}</small></span><span class="add">＋</span></div>`;
// v1.102.3: acepta cualquier cosa (un alimento sin nombre botaba el buscador entero: le pasó a un cliente)
function norm(s) { return String(s ?? "").toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, ""); }
// v1.99.3: el buscador muestra AL INSTANTE lo que ya está en el celular (base INTA/USDA + alimentos propios) y después suma
// lo lento (escaneados compartidos desde Firebase y los 8.392 envasados chilenos). Antes esperaba todo junto: con señal lenta
// la lista quedaba en blanco y ni "Aceite de canola" aparecía (lo reportó un cliente el 8-dic). `SR_SEQ` evita que una búsqueda
// vieja que termina tarde pise a la nueva (o a la de Open Food Facts).
let SR_SEQ = 0;
const within = (p, ms, dflt) => Promise.race([Promise.resolve(p).catch(() => dflt), new Promise((r) => setTimeout(() => r(dflt), ms))]);
async function showResults(custom) {
  const seq = ++SR_SEQ, fres = $("#fres"); if (!fres) return;
  if (!fres.innerHTML.trim()) fres.innerHTML = `<p class="muted small pad">Buscando…</p>`;
  const q = norm(FS.q.trim()), words = q.split(/\s+/).filter(Boolean);
  const [base0, mine0] = await Promise.all([within(getFoodBase(), 2000, []), custom || within(db.list(P() + "/foods"), 1500, [])]);
  const named = (f) => f && String(f.name ?? "").trim();
  const mineList = (mine0 || []).filter((f) => named(f) && f.type !== "receta"), codes = new Set(mineList.map((f) => f.code).filter(Boolean));
  // Orden: primero lo que empieza con lo buscado, y los alimentos genéricos antes que las marcas
  const score = (f) => { const n = norm(f.name), b = norm(f.brand || ""), all = n + " " + b; if (!words.every((w) => all.includes(w))) return -1; return ({ custom: 0, base: 0, bc: 1, offcl: 2 }[f.src] ?? 1) * 3 + (n.startsWith(q) ? 0 : n.split(/[\s(/]+/).some((w) => w.startsWith(words[0])) ? 1 : 2); };
  const draw = (shared, off, pending, base2) => {
    const box = $("#fres"); if (!box || seq !== SR_SEQ) return;
    const base = base2 || base0;
    const seen = new Set([...codes, ...shared.map((f) => f.code)]);
    const pool = [...mineList, ...shared.filter((f) => !codes.has(f.code)), ...base, ...off.filter((f) => !seen.has(f.code))].filter(named);
    FS.results = q ? pool.map((f) => [score(f), f]).filter(([s]) => s >= 0).sort((a, b) => a[0] - b[0]).slice(0, 50).map(([, f]) => f) : pool.filter((f) => f.src !== "base").slice(0, 15);
    box.innerHTML = FS.results.map(resRow).join("") + (pending && q ? `<p class="muted small pad">Buscando también en productos envasados…</p>` : "")
      || (q ? `<p class="muted small pad">Sin resultados en tu base. Prueba “Añadir rápido” o Open Food Facts.</p>` : `<p class="muted small pad">Escribe para buscar en tu base de alimentos.</p>`);
  };
  draw([], [], true);
  const [sharedRaw, off] = await Promise.all([within(db.list("barcodes"), 8000, []), q ? within(getOffCL(), 20000, []) : []]);
  const shared = (sharedRaw || []).filter((f) => !foodEmpty(f)).map((f) => ({ ...f, id: "bc-" + f.id, src: "bc" }));
  draw(shared, off || [], false, await within(getFoodBase(), 300, null)); // por si entretanto llegaron los alimentos del coach
}
// v1.134.1: no devuelve la búsqueda: si la devolviera, "Añadir" esperaría (hasta 4 s) a que terminen los productos envasados antes de redibujar
act("foodSearch", (el) => { typeSearch(el); });
function typeSearch(el) {
  FS.q = el.value; FS.sel = null;
  if (FS.q.trim()) { if (FS.tab !== "buscar") { FS.prevTab = FS.tab; FS.tab = "buscar"; $("#ftabs").innerHTML = ftabsHtml(); return renderFoodTab(); } return showResults(); }
  FS.tab = FS.prevTab || "frec"; FS.planG = 0; FS.fromPlan = null; $("#ftabs").innerHTML = ftabsHtml(); renderFoodTab();
}
// "Mi plan": alimentos de una opción del plan, por tiempo de comida. Al tocar uno queda con los gramos del plan:
// si el nombre calza con la base de alimentos reales se abre directo; si no, se busca para que el cliente elija el real.
const stripP = (s) => norm(String(s || "")).replace(/\(.*?\)/g, " ").replace(/\s+/g, " ").trim();
function planTab() {
  const menus = planMenus() || []; let k = +LS.get("ima-plan-opt") || 0; if (k >= menus.length) k = 0;
  const mn = menus[k];
  return `<p class="muted small">Tus alimentos del plan. Tócalo y queda con los gramos que te tocan; cámbialos si comiste otra cantidad.</p>
  ${menus.length > 1 ? `<div class="seg scroll">${menus.map((x, j) => `<button class="${j === k ? "on" : ""}" data-a="planOpt" data-k="${j}">${esc(x.name || "Opción " + (j + 1))}</button>`).join("")}</div>` : ""}
  ${(mn.meals || []).map((m, i) => `<div class="card pmeal pmini" style="--mc:${mealColor(m, i)}"><div class="pmh"><b>${esc(m.name)}</b>${m.free ? `<span class="ptime">Libre durante el día</span>` : ""}${(m.items || []).length > 1 ? `<button class="btn tiny primary ateall" data-a="planMealAll" data-i="${i}">✓ Comí todo esto</button>` : ""}</div>${(m.items || []).map((it, j) => `<div class="fi" data-a="planPick" data-i="${i}" data-j="${j}"><span>${esc(it.name)}<small>${it.g ? r0(it.g) + " g" : "a gusto"}${it.medida && it.g ? " · " + esc(planMeasure(it)) : ""}</small></span><span class="add">＋</span></div>`).join("")}</div>`).join("")}`;
}
const planMeasure = (it) => { try { return homeMeasureC(it.g, it.medida, it.medidaG) || ""; } catch { return ""; } };
act("planOpt", (el) => { LS.set("ima-plan-opt", el.dataset.k); renderFoodTab(); });
act("planPick", async (el) => {
  const menus = planMenus() || [], k = Math.min(+LS.get("ima-plan-opt") || 0, menus.length - 1);
  const it = menus[k]?.meals?.[+el.dataset.i]?.items?.[+el.dataset.j]; if (!it) return;
  const custom = (await db.list(P() + "/foods")).filter((f) => f.type !== "receta"), pool = [...custom, ...(await getFoodBase())];
  const key = stripP(it.name), same = pool.filter((f) => stripP(f.name) === key);
  const f = same.find((x) => x.cat === it.cat) || same[0];
  FS.planG = it.g || 0; FS.fromPlan = key;
  if (f) return pickFood(f, FS.planG || undefined);
  // Si el nombre completo no aparece, se acorta la búsqueda ("pan integral molde" → "pan integral")
  const ws = key.split(" ").filter((w) => w.length > 1 && !["de", "del", "con", "sin", "en", "y", "o", "la", "el"].includes(w));
  const hit = (w) => pool.some((x) => { const t = norm(x.name + " " + (x.brand || "")); return w.every((y) => t.includes(y)); });
  while (ws.length > 1 && !hit(ws)) ws.pop();
  const qq = ws.join(" ") || key;
  FS.prevTab = "plan"; FS.tab = "buscar"; FS.q = qq; const q = $("#fq"); if (q) q.value = qq; $("#ftabs").innerHTML = ftabsHtml(); renderFoodTab();
});
// v1.69 (idea de tracked.gg): registrar una comida entera del plan con un toque. Cada alimento se busca en la base real por su nombre;
// los extras usan sus macros del plan; si no aparece, queda con el aporte de su grupo de intercambio (aproximado, se marca "≈ del plan").
// v1.134: un alimento del plan → alimento registrado, marcado "del plan" (el coach lo ve en el panel). Se busca en la base real por su
// nombre; los extras usan sus macros del plan; si no aparece, queda con el aporte de su grupo de intercambio (aproximado, "≈ del plan").
function planItem(it, pool) {
  const key = stripP(it.name), same = pool.filter((f) => stripP(f.name) === key), f = same.find((x) => x.cat === it.cat) || same[0], tag = { plan: true, pk: key };
  if (f && it.g) return { name: f.name, g: it.g, kcal: f.kcal, cho: f.cho, fat: f.fat, prot: f.prot, cat: f.cat || "", por: f.portion || null, fid: f.id, ...tag };
  if (it.kcal != null && (it.kcal || it.cho || it.fat || it.prot)) return { name: it.name, g: it.g || 0, kcal: +it.kcal || 0, cho: +it.cho || 0, fat: +it.fat || 0, prot: +it.prot || 0, per100: false, ...tag };
  const G = GROUPS[it.cat];
  if (G && +it.por) return { name: it.name + " (≈ del plan)", g: it.g || 0, kcal: G[0] * it.por, cho: G[1] * it.por, fat: G[2] * it.por, prot: G[3] * it.por, cat: it.cat, por: +it.por, per100: false, approx: true, ...tag };
  return it.g ? null : { name: it.name, g: 0, kcal: 0, cho: 0, fat: 0, prot: 0, per100: false, ...tag }; // "a gusto"
}
const planPool = async () => [...(await db.list(P() + "/foods")).filter((f) => f.type !== "receta"), ...(await getFoodBase())];
async function addPlan(items) {
  const pool = await planPool(), out = items.map((it) => planItem(it, pool)).filter(Boolean), skip = items.length - out.length, approx = out.filter((x) => x.approx).length;
  if (!out.length) return toast("No pude registrarlo: búscalo en Comida con el ＋");
  await addItems(out);
  if (approx || skip) toast(`${approx ? `${approx} alimento(s) quedaron aproximados` : ""}${approx && skip ? " · " : ""}${skip ? `${skip} sin datos (agrégalos aparte)` : ""}. Revisa las cantidades si comiste distinto.`, 5000);
}
act("planMealAll", async (el) => {
  const menus = planMenus() || [], k = Math.min(+LS.get("ima-plan-opt") || 0, menus.length - 1), m = menus[k]?.meals?.[+el.dataset.i]; if (!m) return;
  await addPlan(m.items || []);
});
// Desde "Mi plan de alimentación": tocar el alimento lo anota en su comida del día; si ya estaba, ofrece quitarlo
const planTarget = (m, i) => (/^Comida \d+$/.test(m.name) ? m.name : "Comida " + (i + 1));
async function planLog(el, only) {
  const m = S.client.menus?.[+el.dataset.k]?.meals?.[+el.dataset.i]; if (!m) return;
  const meal = planTarget(m, +el.dataset.i), d = await getDay(S.date), have = d.meals?.[meal] || [];
  const logged = (it) => have.findIndex((x) => x.plan && x.pk === stripP(it.name));
  FS = { meal, tab: "plan", q: "", sel: null, results: [], planG: 0 };
  if (only) {
    const it = m.items[+el.dataset.j], at = logged(it);
    if (at >= 0) { if (!(await confirmBox(`¿Quitar "${it.name}" de tu ${meal}?`, "Quitar"))) return; d.meals[meal].splice(at, 1); await setDay(S.date, { meals: d.meals }); return refresh(); }
    return addPlan([it]);
  }
  const miss = m.items.filter((it) => logged(it) < 0);
  return miss.length ? addPlan(miss) : toast(`Ya está todo en tu ${meal}`);
}
SERIAL.add("planLog").add("planLogAll").add("planSwapLog");
act("planLog", (el) => planLog(el, true));
act("planLogAll", (el) => planLog(el, false));
// Un reemplazo elegido en el plan también cuenta como "del plan"
act("planSwapLog", async (el) => {
  const m = S.client.menus?.[+el.dataset.k]?.meals?.[+el.dataset.i], it = m?.items?.[+el.dataset.j]; if (!it) return;
  const meal = planTarget(m, +el.dataset.i), name = el.dataset.f;
  if (!(await confirmBox(`¿Anotar ${el.dataset.g} g de ${name} en tu ${meal}?`, "Anotar"))) return;
  FS = { meal, tab: "plan", q: "", sel: null, results: [], planG: 0 };
  await addPlan([{ ...it, name, g: +el.dataset.g, kcal: null }]);
});
// Frecuentes: lo más registrado en los últimos 30 días
async function drawFrequent() {
  const box = $("#frecL"); if (!box) return;
  const days = await getDays(addDays(ymd(), -30), ymd()), cnt = new Map();
  for (const d of Object.keys(days).sort()) for (const items of Object.values(days[d].meals || {})) for (const it of items) { const k = it.name.toLowerCase(); const c = cnt.get(k) || { n: 0 }; cnt.set(k, { n: c.n + 1, it }); }
  FS.freq = [...cnt.values()].sort((a, b) => b.n - a.n).slice(0, 25).map((x) => x.it);
  box.innerHTML = FS.freq.map((it, k) => `<div class="fi" data-a="frecPick" data-k="${k}"><span>${esc(it.name)}<small>${it.per100 === false ? "" : r0(it.g) + " g · "}${r0(itemMacros(it).kcal)} kcal la última vez</small></span><span class="add">＋</span></div>`).join("") || `<p class="muted center pad">Aún no hay registros. Busca arriba tu primer alimento.</p>`;
}
act("frecPick", async (el) => {
  const it = FS.freq[+el.dataset.k]; if (!it) return;
  if (it.per100 === false) return addItems([{ ...it, t: undefined }].map(({ t, ...x }) => x));
  const base = await getFoodBase(), mine = await db.list(P() + "/foods");
  // Se busca por nombre (los números internos de la base cambiaron con la base INTA); si no está, se usan los datos del registro
  const nm = (x) => String(x || "").toLowerCase().trim(), all = [...mine, ...base];
  const f = all.find((x) => x.id === it.fid && nm(x.name) === nm(it.name)) || all.find((x) => nm(x.name) === nm(it.name))
    || { id: "fr-" + it.name, name: it.name, kcal: it.kcal, cho: it.cho, fat: it.fat, prot: it.prot, cat: it.cat || "", portion: it.por || null, src: "recent" };
  pickFood(f, it.g);
});
// Elige un alimento: con medida casera parte en 1 unidad; en gramos parte vacío (salvo que venga de "Frecuentes")
function pickFood(f, grams) {
  if (!grams && FS.planG) grams = FS.planG;
  FS.sel = f; const mi = medidaInfo(f);
  if (grams) { FS.unit = "g"; FS.qty = grams; FS.selG = grams; }
  else if (mi) { FS.unit = "med"; FS.qty = 1; FS.selG = r1(mi.each); }
  else if (ownPor(f)) { FS.unit = "por"; FS.qty = 1; FS.selG = ownPor(f); }
  else { FS.unit = "g"; FS.qty = ""; FS.selG = 0; }
  renderFoodTab();
}
act("selFood", (el) => pickFood(FS.results.find((f) => String(f.id) === el.dataset.id)));
// Sin "porción de intercambio" (20-nov): el aporte real no calza con la porción y confunde. Sí queda la porción propia
// de un producto creado o escaneado (ej. 1 scoop de 30 g), que no es de intercambio.
const ownPor = (f) => (f.portion && f.src !== "base" && !f.icPor && !medidaInfo(f) ? f.portion : null);
// v1.108: medida casera del manual de porciones (ej. "Trozo 6x6x1cm") + la medida que ya tenía el alimento (ej. "pechuga")
const unitOpts = (f) => { const mi = medidaInfo(f), m2 = medidaInfo2(f), op = ownPor(f); return [["g", "Gramos", 1], ...(mi ? [["med", `${mi.label} (${r0(mi.each)} g)`, mi.each]] : []), ...(m2 ? [["med2", `${m2.label} (${r0(m2.each)} g)`, m2.each]] : []), ...(op ? [["por", `Porción (${r0(op)} g)`, op]] : [])]; };
function foodDetail(f) {
  const opts = unitOpts(f), u = opts.find((o) => o[0] === FS.unit) || opts[0];
  return `<button class="btn ghost small" data-a="foodBack">‹ Volver</button><div class="row between"><h3>${esc(f.name)}</h3>${f.src !== "base" ? `<button class="btn tiny" data-a="foodRename">✎ Nombre</button>` : ""}</div><div class="muted small">${f.brand ? esc(f.brand) + " · " : ""}${f.cat ? `Grupo: ${esc(f.cat)} · ` : ""}por 100 g: ${r0(f.kcal)} kcal · C ${r1(f.cho)} · L ${r1(f.fat)} · P ${r1(f.prot)}${f.fuente ? `<br>Fuente: ${esc(f.fuente)}` : ""}</div>
  ${(() => { const w = foodCheck(f); return w.length ? `<div class="warnbox">⚠ Ojo, estos datos parecen raros: ${w.map(esc).join("; ")}. Revisa la etiqueta${f.src !== "base" ? " y corrígelo con ✎" : ""} o avísale a tu coach.</div>` : ""; })()}
  <div class="card-t mt">¿Cómo lo vas a registrar?</div>
  <div class="seg">${opts.map(([k, l]) => `<button class="${u[0] === k ? "on" : ""}" data-a="dUnit" data-u="${k}">${esc(l)}</button>`).join("")}</div>
  <div class="qtyrow"><button class="btn" data-a="dStep" data-n="-1">−</button><label class="grow"><span>${u[0] === "g" ? "Gramos" : "Cantidad (" + esc(u[1]) + ")"}</span><input id="dQ" type="text" inputmode="decimal" step="${u[0] === "g" ? 1 : 0.25}" value="${FS.qty}" placeholder="–" data-a-input="dSync"></label><button class="btn" data-a="dStep" data-n="1">＋</button></div>
  <p class="muted small center" id="dEq">${u[0] === "g" ? "" : `≈ ${r0(FS.selG)} g · 1 ${esc(u[1])} ≈ ${r0(u[2])} g`}</p>
  <div id="dMac" class="macros4"></div>
  <div class="row gap"><button class="btn" data-a="favToggle">${f.fav ? "♥" : "♡"}</button><button class="btn primary big grow" data-a="foodAdd">Añadir a ${esc(FS.meal)}</button></div>`;
}
function qtyToG() { const o = unitOpts(FS.sel).find((x) => x[0] === FS.unit) || ["g", "", 1]; FS.selG = r1((+FS.qty || 0) * o[2]); const e = $("#dEq"); if (e && FS.unit !== "g") e.textContent = `≈ ${r0(FS.selG)} g · 1 ${o[1]} ≈ ${r0(o[2])} g`; syncFood(); }
// Al cambiar de unidad no se convierte el número: medida/porción parte en 1 y gramos queda vacío para anotarlo
act("dUnit", (el) => { FS.unit = el.dataset.u; FS.qty = FS.unit === "g" ? "" : 1; qtyToG(); renderFoodTab(); setTimeout(() => FS.unit === "g" && $("#dQ")?.focus(), 50); });
act("dStep", (el) => { const st = FS.unit === "g" ? 10 : 0.5; FS.qty = Math.max(0, r1((num($("#dQ").value) || 0) + st * +el.dataset.n)); $("#dQ").value = FS.qty; qtyToG(); });
act("dSync", (el) => { FS.qty = el.value === "" ? "" : num(el.value) || 0; qtyToG(); });
function syncFood() {
  const f = FS.sel, m = itemMacros({ ...f, g: FS.selG });
  const el = $("#dMac"); if (el) el.innerHTML = [["Kcal", m.kcal], ["CHO", m.cho], ["Lípidos", m.fat], ["Proteína", m.prot]].map(([l, v]) => `<div><b>${r1(v)}</b><small>${l}</small></div>`).join("");
}
// ---------- Registro por voz
function voiceTab() {
  const ok = speechSupported();
  return `<div class="voice"><button class="micbtn ${FS.rec ? "rec" : ""}" data-a="${FS.rec ? "voiceStop" : "voiceStart"}" ${ok ? "" : "disabled"}>${FS.rec ? "■" : "🎤"}</button>
    <p class="muted small center">${FS.rec ? "Te escucho… toca para terminar" : ok ? "Toca el micrófono y di lo que comiste.<br>Ej: “dos plátanos medianos, una mandarina y una cucharada de mantequilla de maní”" : "Tu navegador no permite dictado; escríbelo abajo (también puedes usar el micrófono del teclado)."}</p>
    <textarea id="vT" rows="3" placeholder="O escríbelo aquí…" data-a-input="voiceText">${esc(FS.vtext || "")}</textarea>
    <button class="btn block" data-a="voiceParse">Interpretar</button><div id="vRes"></div></div>`;
}
act("voiceText", (el) => { FS.vtext = el.value; });
act("voiceStart", () => {
  try {
    FS.rec = listen({
      onText: (fin, interim) => { FS.vtext = fin; const t = $("#vT"); if (t) t.value = fin + (interim ? (fin ? ", " : "") + interim : ""); },
      onEnd: () => { FS.rec = null; renderFoodTab(); if (FS.vtext) parseVoice(); },
      onError: (e) => { FS.rec = null; toast(e === "not-allowed" ? "Activa el permiso de micrófono" : e === "network" ? "El dictado necesita conexión; escríbelo abajo" : "No te escuché bien, intenta de nuevo"); renderFoodTab(); }
    });
    renderFoodTab();
  } catch { toast("No se pudo iniciar el micrófono"); }
});
act("voiceStop", () => { FS.rec?.stop(); });
act("voiceParse", () => { FS.vtext = $("#vT").value; parseVoice(); });
async function parseVoice() {
  const custom = (await db.list(P() + "/foods")).filter((f) => f.type !== "receta");
  const pool = [...custom, ...(await getFoodBase())];
  FS.vitems = parseMeal(FS.vtext || "", pool);
  drawVoice();
}
function drawVoice() {
  const box = $("#vRes"); if (!box) return;
  const it = FS.vitems || [];
  if (!it.length) return (box.innerHTML = `<p class="muted small center">No reconocí alimentos. Prueba con frases cortas separadas por comas.</p>`);
  const tot = it.filter((x) => x.f && x.g).reduce((a, x) => { const m = itemMacros({ ...x.f, g: x.g }); return { kcal: a.kcal + m.kcal, prot: a.prot + m.prot }; }, { kcal: 0, prot: 0 });
  box.innerHTML = `<div class="card-t mt">Revisa y ajusta los gramos</div>${it.map((x, k) => `<div class="vitem ${x.f ? "" : "miss"}">
    <div class="row between"><small class="muted">“${esc(x.chunk)}” · ${esc(describe(x.p))}</small><button class="icon-btn" data-a="vDel" data-k="${k}">✕</button></div>
    ${x.f ? `<div class="row gap"><select data-a-change="vPick" data-k="${k}" class="grow">${x.options.map((o, j) => `<option value="${j}" ${o === x.f ? "selected" : ""}>${esc(o.name)}</option>`).join("")}</select>
      <label class="vg"><input type="text" inputmode="decimal" value="${x.g}" data-a-change="vG" data-k="${k}"><span>g</span></label></div>
      <small class="muted">${r0(itemMacros({ ...x.f, g: x.g }).kcal)} kcal · P ${r1(itemMacros({ ...x.f, g: x.g }).prot)} g</small>` : `<small class="warn">No encontré “${esc(x.p.query)}”. Búscalo en “Buscar” o usa “Añadir rápido”.</small>`}</div>`).join("")}
  <div class="row between mt"><b>Total ≈ ${r0(tot.kcal)} kcal</b><span class="muted small">Proteína ${r1(tot.prot)} g</span></div>
  <button class="btn primary big" data-a="vAdd">Añadir todo a ${esc(FS.meal)}</button>`;
}
act("vDel", (el) => { FS.vitems.splice(+el.dataset.k, 1); drawVoice(); });
act("vPick", (el) => { const x = FS.vitems[+el.dataset.k]; x.f = x.options[+el.value]; x.g = estimateGrams(x.p, x.f); drawVoice(); });
act("vG", (el) => { FS.vitems[+el.dataset.k].g = num(el.value) || 0; drawVoice(); });
act("vAdd", async () => {
  const items = (FS.vitems || []).filter((x) => x.f && x.g).map((x) => ({ name: x.f.name, g: x.g, kcal: x.f.kcal, cho: x.f.cho, fat: x.f.fat, prot: x.f.prot, cat: x.f.cat || "", por: x.f.portion || null, fid: x.f.id, est: true, said: describe(x.p) }));
  if (!items.length) return toast("No hay alimentos para añadir");
  FS.vitems = []; FS.vtext = ""; await addItems(items);
});
act("foodBack", () => { FS.sel = null; renderFoodTab(); });
act("foodAdd", async () => {
  const f = FS.sel; if (!FS.selG) return toast("Indica los gramos");
  if (f.code && ["off", "bc", "offcl"].includes(f.src)) saveBarcode(f);
  await addItems([{ name: f.name, g: FS.selG, kcal: f.kcal, cho: f.cho, fat: f.fat, prot: f.prot, cat: f.cat || "", por: f.portion || null, fid: f.id, ...(FS.fromPlan ? { plan: true, pk: FS.fromPlan } : {}) }]);
});
async function addItems(items) {
  closeSheet(); // v1.134.1: la ventana se cierra al toque, antes de guardar
  const d = await getDay(S.date), t = S.date === ymd() ? hm(new Date()) : null;
  if (t) items = items.map((it) => ({ t, ...it }));
  await setDay(S.date, { meals: { ...(d.meals || {}), [FS.meal]: [...(d.meals?.[FS.meal] || []), ...items] } });
  toast("Añadido a " + FS.meal); refresh();
}
// Cambiar el nombre de un producto (ej. escaneado con un nombre genérico): queda así en tus alimentos y en la base compartida
act("foodRename", async () => {
  const f = FS.sel, name = await promptBox("Nombre del alimento", f.name); if (!name || name === f.name) return renderFoodTab();
  f.name = name;
  if (f.code) {
    db.set(BC(f.code), { name, code: String(f.code), brand: f.brand || "", portion: f.portion || null, kcal: +f.kcal || 0, cho: +f.cho || 0, fat: +f.fat || 0, prot: +f.prot || 0, by: S.cid, at: Date.now() });
    const mine = (await db.list(P() + "/foods")).find((x) => x.code === String(f.code));
    await db.set(`${P()}/foods/${mine ? mine.id : "bc-" + f.code}`, mine ? { name } : (({ id, src, ...rest }) => ({ ...rest, name, type: "alimento", src: "custom" }))(f));
  } else if (f.src === "custom") await db.set(`${P()}/foods/${f.id}`, { name });
  toast("Nombre actualizado ✓"); renderFoodTab();
});
act("favToggle", async () => {
  const f = FS.sel;
  if (f.src === "base" || f.src === "off") { const id = uid(); await db.set(`${P()}/foods/${id}`, { ...f, id, src: "custom", type: "alimento", fav: true }); FS.sel = { ...f, id, src: "custom", fav: true }; }
  else { f.fav = !f.fav; await db.set(`${P()}/foods/${f.id}`, { fav: f.fav }); }
  toast(FS.sel.fav ? "Guardado en favoritos" : "Quitado de favoritos"); renderFoodTab();
});
act("addRecipe", async (el) => { const r = await db.get(`${P()}/foods/${el.dataset.id}`); if (el.dataset.m) FS = { meal: el.dataset.m, tab: "recetas", q: "", sel: null, results: [], planG: 0 }; db.set(`${P()}/foods/${el.dataset.id}`, { used: (r.used || 0) + 1 }); await addItems(r.items.map(({ t, ...it }) => it)); });
act("recipeDel", async (el) => { const r = await db.get(`${P()}/foods/${el.dataset.id}`); if (!(await confirmBox(`¿Borrar “${r?.name || "esta comida"}” de tus comidas guardadas?`, "Borrar"))) return; await db.del(`${P()}/foods/${el.dataset.id}`); renderFoodTab(); });
act("qCheck", () => {
  const k = num($("#qK").value), c = num($("#qC").value) || 0, f = num($("#qF").value) || 0, p = num($("#qP").value) || 0;
  const exp = 4 * c + 4 * p + 9 * f, msg = $("#qMsg"); if (!k || !exp) return (msg.innerHTML = "");
  msg.innerHTML = Math.abs(k - exp) / k <= 0.12 ? `<span class="ok">✓ Los macros cuadran</span>` : `<span class="warn">⚠ Esperadas ~${r0(exp)} kcal a partir de los macros</span>`;
});
act("quickAdd", async () => {
  const name = $("#qN").value.trim() || "Añadido rápido", k = num($("#qK").value);
  if (k == null) return toast("Indica al menos las calorías");
  // v1.59: que las calorías calcen con los macros (si no, el resumen del coach queda con días que no cuadran)
  const C = num($("#qC").value) || 0, L = num($("#qF").value) || 0, Pr = num($("#qP").value) || 0, km = 4 * C + 9 * L + 4 * Pr;
  if (k > 40 && Math.abs(k - km) / k > 0.2 && !(await confirmBox(km ? `Las calorías (${Math.round(k)}) no calzan con los macros que pusiste (suman ${Math.round(km)} kcal). Revisa la etiqueta: carbohidratos, grasas y proteína. ¿Añadir igual?` : "Pusiste solo calorías. Completa también carbohidratos, grasas y proteína (están en la etiqueta) para que tus macros del día queden bien. ¿Añadir igual solo con calorías?", "Añadir igual"))) return;
  await addItems([{ name, g: num($("#qG").value) || 0, kcal: k, cho: num($("#qC").value) || 0, fat: num($("#qF").value) || 0, prot: num($("#qP").value) || 0, per100: false, quick: true }]);
});
// ---------- Preparación casera: suma los ingredientes crudos y divide por el peso final cocido → aporte por 100 g
let PREP_POOL = null;
function prepHtml() {
  const p = (FS.prep ||= { ings: [{ name: "", g: "", u: "g" }], cooked: "", name: "" }); PREP_POOL = null;
  if (p.editId) return `<button class="btn ghost small" data-a="prepCancel">‹ Mis alimentos</button><h3>Editar preparación</h3>
  <p class="muted small">Revisa cada ingrediente: debajo sale cuánto aporta. Si uno no aparece con ✓, no se está contando.</p>` + prepBody(p);
  return `<div class="guide"><b>Para lo que cocinas en casa y comes en varias porciones</b> (lentejas, cazuela, queque, salsa…).<ol>
    <li>Anota cada ingrediente <b>crudo</b>: todo lo que echaste a la olla, incluido el aceite. Puedes anotarlo en gramos o en medida casera (taza, cucharada, unidad…).</li>
    <li>Cuando esté lista, <b>pesa la preparación completa</b> (sin la olla: pesa la olla vacía antes y réstala).</li>
    <li>Guárdala. Después registras solo los gramos que te sirves, y la app calcula sus macros.</li></ol></div>` + prepBody(p);
}
function prepBody(p) {
  return `<label>Nombre de la preparación<input id="pN" value="${esc(p.name)}" placeholder="Ej: Lentejas con arroz" data-a-input="prepName"></label>
  <div class="card-t mt">Ingredientes crudos</div><div id="prepL"></div>
  <div class="prep-acts"><button class="btn small" data-a="prepAdd">＋ Ingrediente</button><button class="btn small scanbtn" data-a="scan" data-prep="1" title="Escanear el código de barras del envase">${BARCODE}<span>Escanear</span></button><button class="btn small ${FS.prepQuick ? "on" : ""}" data-a="prepQuick">⚡ Añadir rápido</button></div>
  <div id="prepQ">${FS.prepQuick ? prepQuickHtml() : ""}</div>
  <label class="mt">Peso total de la preparación lista (g)<input id="pW" type="text" inputmode="decimal" value="${p.cooked}" placeholder="Ej: 1850" data-a-input="prepW"></label>
  <div id="prepT" class="prep-tot"></div>
  <button class="btn primary big" data-a="prepSave">${p.editId ? "Guardar cambios" : "Guardar preparación"}</button>`;
}
async function drawPrep() {
  if (!PREP_POOL) { const custom = (await db.list(P() + "/foods")).filter((f) => f.type !== "receta" && !f.prep); PREP_POOL = [...custom, ...(await getFoodBase())]; }
  const L = $("#prepL"); if (!L) return;
  // v1.80.2 (Joaquín): sin <datalist> (en Android salía como sugerencias del teclado y no se podía elegir). Buscador propio con lista bajo el ingrediente.
  // v1.81.0 (Joaquín): cada ingrediente se puede anotar en gramos o en su medida casera / porción (como al registrar una comida)
  L.innerHTML = FS.prep.ings.map((it, k) => { const f = ingFood(it), ops = f ? unitOpts(f) : [["g", "g", 1]], u = ops.find((o) => o[0] === it.u) ? it.u : "g";
    const sel = `<select class="pu" data-a-change="prepUnit" data-k="${k}" aria-label="Unidad"${ops.length < 2 ? " disabled" : ""}>${ops.map((o) => `<option value="${o[0]}" ${o[0] === u ? "selected" : ""}>${o[0] === "g" ? "g" : esc(o[1].replace(/\s*\([^)]*g\)$/, ""))}</option>`).join("")}</select>`;
    return `<div class="prep-ing"><div class="prep-row"><input value="${esc(it.name)}" placeholder="Busca el ingrediente…" autocomplete="off" data-a-input="prepQ" data-k="${k}"><input class="pg" type="text" inputmode="decimal" value="${it.g}" placeholder="${u === "g" ? "g" : "cant."}" data-a-input="prepIng" data-k="${k}" data-f="g" aria-label="Cantidad">${sel}<button class="icon-btn" data-a="prepDel" data-k="${k}" aria-label="Quitar">✕</button></div>${f ? `<small class="muted prep-ok" id="pok${k}">${prepOk(f, it)}</small>` : ""}<div class="prep-sug" id="ps${k}"></div><small class="warn" id="pw${k}"></small></div>`; }).join("");
  prepTot();
}
const PREP_WARN = "No está en la base: elige uno de la lista, escanéalo o usa ⚡ Añadir rápido.";
// v1.121.0: un ingrediente puede traer su propio alimento (it.f, por 100 g): escaneado o "añadido rápido"
const ingFood = (it) => it.f || prepFood(it.name) || (it.code ? PREP_POOL?.find((f) => String(f.code) === String(it.code)) : null);
const prepFood = (n) => { const k = norm(String(n || "").trim()); return k ? PREP_POOL?.find((f) => norm(f.name) === k) : null; };
// gramos reales de un ingrediente según su unidad (g, medida casera o porción)
const ingG = (it, f = ingFood(it)) => { const q = num(it.g) || 0; if (!f || !q) return 0; const o = unitOpts(f).find((x) => x[0] === (it.u || "g")); return q * (o ? o[2] : 1); };
const prepOk = (f, it) => { const g = ingG(it, f), m = g ? itemMacros({ ...f, g }) : null;
  return `✓ ${it.f?.quick ? "Añadido rápido · " : it.f?.code ? "Escaneado · " : ""}${r0(f.kcal)} kcal · C ${r1(f.cho)} · L ${r1(f.fat)} · P ${r1(f.prot)} por 100 g${(it.u || "g") !== "g" && g ? ` · <b>= ${r0(g)} g</b>` : ""}${m ? `<br>Aporta: <b>${r0(m.kcal)} kcal</b> · C ${r0(m.cho)} · L ${r0(m.fat)} · <b>P ${r0(m.prot)} g</b>` : ""}`; };
function prepCalc() {
  const t = { kcal: 0, cho: 0, fat: 0, prot: 0, g: 0 };
  for (const it of FS.prep.ings) { const f = ingFood(it), g = ingG(it, f); if (!f || !g) continue; const m = itemMacros({ ...f, g }); for (const k of ["kcal", "cho", "fat", "prot"]) t[k] += m[k]; t.g += g; }
  return t;
}
function prepTot() {
  const t = prepCalc(), w = num(FS.prep.cooked) || 0, el = $("#prepT"); if (!el) return;
  el.innerHTML = t.g ? `Toda la olla: <b>${r0(t.kcal)} kcal</b> · C ${r0(t.cho)} · L ${r0(t.fat)} · P ${r0(t.prot)} (${r0(t.g)} g crudos)${w ? `<br>Por 100 g de preparación lista: <b>${r0((t.kcal * 100) / w)} kcal</b> · C ${r1((t.cho * 100) / w)} · L ${r1((t.fat * 100) / w)} · P ${r1((t.prot * 100) / w)}` : `<br><span class="muted">Falta el peso total de la preparación lista.</span>`}` : `<span class="muted">Agrega los ingredientes con su cantidad.</span>`;
}
act("cMode", (el) => { if (FS.prep?.editId) { FS.prep = null; FS.prepQuick = false; } FS.cmode = el.dataset.m; renderFoodTab(); });
act("prepName", (el) => { FS.prep.name = el.value; });
act("prepW", (el) => { FS.prep.cooked = el.value; prepTot(); });
act("prepIng", (el) => { const k = +el.dataset.k, it = FS.prep.ings[k]; it[el.dataset.f] = el.value; if (el.dataset.f === "name") { const w = $("#pw" + k); if (w) w.textContent = it.name && !ingFood(it) ? PREP_WARN : ""; }
  const ok = $("#pok" + k), f = ingFood(it); if (ok && f) ok.innerHTML = prepOk(f, it); prepTot(); });
act("prepUnit", (el) => { const it = FS.prep.ings[+el.dataset.k]; it.u = el.value; if (el.value !== "g" && (num(it.g) || 0) > 20) it.g = "1"; drawPrep(); });
const PREP_SUG = {};
act("prepQ", (el) => {
  const k = +el.dataset.k, it = FS.prep.ings[k]; it.name = el.value;
  if (it.f) { if (el.value.trim()) { it.f.name = el.value; return; } delete it.f; drawPrep(); return; }
  prepTot();
  const q = norm(el.value.trim()), box = $("#ps" + k), w = $("#pw" + k); if (!box) return;
  if (q.length < 2) { box.innerHTML = ""; if (w) w.textContent = ""; return; }
  const words = q.split(/\s+/), M = (PREP_POOL || []).filter((f) => { const n = norm(f.name + " " + (f.brand || "")); return words.every((x) => n.includes(x)); })
    .sort((a, b) => (norm(a.name).startsWith(q) ? 0 : 1) - (norm(b.name).startsWith(q) ? 0 : 1) || a.name.length - b.name.length).slice(0, 8);
  PREP_SUG[k] = M;
  box.innerHTML = M.map((f, i) => `<div class="fi" data-a="prepPick" data-k="${k}" data-i="${i}"><span>${esc(f.name)}${f.brand ? ` <small>${esc(f.brand)}</small>` : ""}<small>${r0(f.kcal)} kcal · C ${r1(f.cho)} · L ${r1(f.fat)} · P ${r1(f.prot)} por 100 g</small></span><span class="add">＋</span></div>`).join("");
  if (w) w.textContent = !M.length && !ingFood(it) ? PREP_WARN : "";
});
act("prepPick", (el) => {
  const k = +el.dataset.k, f = PREP_SUG[k]?.[+el.dataset.i]; if (!f) return;
  const it = FS.prep.ings[k]; it.name = f.name; it.u = "g"; delete it.f; drawPrep(); setTimeout(() => $$("#prepL .pg")[k]?.focus(), 0);
});
act("prepAdd", () => { FS.prep.ings.push({ name: "", g: "", u: "g" }); drawPrep(); setTimeout(() => { const x = $$("#prepL input[data-a-input=prepQ]"); x[x.length - 1]?.focus(); }, 0); });
act("prepDel", (el) => { FS.prep.ings.splice(+el.dataset.k, 1); if (!FS.prep.ings.length) FS.prep.ings.push({ name: "", g: "", u: "g" }); drawPrep(); });
// v1.121.0 (Joaquín): en la preparación casera también se puede escanear el envase de un ingrediente y "añadir rápido" uno con sus datos
function prepQuickHtml() {
  return `<div class="card prep-quick"><div class="card-t">⚡ Añadir rápido un ingrediente</div><p class="muted small">Para algo que no está en la base: copia los datos de la etiqueta para la cantidad que usaste.</p>
  <div class="row gap"><label class="grow">Nombre<input id="pqN" placeholder="Ej: salsa de tomate"></label><label style="width:96px">Gramos usados<input id="pqG" type="text" inputmode="decimal" placeholder="Ej: 200"></label></div>
  <div class="grid4"><label>Kcal<input id="pqK" type="text" inputmode="decimal"></label><label>CHO<input id="pqC" type="text" inputmode="decimal"></label><label>Lípidos<input id="pqF" type="text" inputmode="decimal"></label><label>Proteína<input id="pqP" type="text" inputmode="decimal"></label></div>
  <p class="muted small">Calorías y macros de esos gramos (no por 100 g).</p>
  <div class="row gap"><button class="btn primary grow" data-a="prepQuickAdd">Agregar ingrediente</button><button class="btn ghost" data-a="prepQuick">Cancelar</button></div></div>`;
}
act("prepQuick", () => { FS.prepQuick = !FS.prepQuick; const b = $("#prepQ"); if (b) b.innerHTML = FS.prepQuick ? prepQuickHtml() : ""; $$('[data-a="prepQuick"].btn.small').forEach((x) => x.classList.toggle("on", !!FS.prepQuick)); if (FS.prepQuick) setTimeout(() => $("#pqN")?.focus(), 0); });
// agrega un ingrediente con su propio alimento: reemplaza la última fila si está vacía
function prepPush(f, g = "") {
  const L = FS.prep.ings, last = L[L.length - 1], it = { name: f.name, g: g === "" ? "" : String(g), u: "g", f };
  if (last && !String(last.name || "").trim() && !num(last.g)) L[L.length - 1] = it; else L.push(it);
  drawPrep(); if (g === "") setTimeout(() => $$("#prepL .pg")[FS.prep.ings.length - 1]?.focus(), 0);
}
act("prepQuickAdd", async () => {
  const name = ($("#pqN")?.value || "").trim(), g = num($("#pqG")?.value), k = num($("#pqK")?.value);
  if (!name) return toast("Ponle nombre al ingrediente"); if (!g) return toast("Indica cuántos gramos usaste"); if (k == null) return toast("Indica al menos las calorías");
  const C = num($("#pqC").value) || 0, L = num($("#pqF").value) || 0, Pr = num($("#pqP").value) || 0, km = 4 * C + 9 * L + 4 * Pr;
  if (k > 40 && Math.abs(k - km) / k > 0.2 && !(await confirmBox(km ? `Las calorías (${Math.round(k)}) no calzan con los macros que pusiste (suman ${Math.round(km)} kcal). Revisa la etiqueta. ¿Agregar igual?` : "Pusiste solo calorías. Completa también carbohidratos, grasas y proteína para que la preparación quede bien. ¿Agregar igual?", "Agregar igual"))) return;
  const x = 100 / g, rd = (v) => Math.round(v * x * 10) / 10;
  FS.prepQuick = false; $("#prepQ").innerHTML = ""; $$('[data-a="prepQuick"].btn.small').forEach((b) => b.classList.remove("on"));
  prepPush({ name, quick: true, src: "quick", kcal: rd(k), cho: rd(C), fat: rd(L), prot: rd(Pr) }, g); toast("Ingrediente agregado ✓");
});
// Sin plazo, con mala señal se quedaba "cargando" mucho rato
const netLimit = () => (AbortSignal.timeout ? { signal: AbortSignal.timeout(8000) } : {});
// código escaneado → busca el producto (tuyo, base de IMA, envasados chilenos, Open Food Facts) y lo deja como ingrediente
async function prepCode(code) {
  // escribir el código a mano (iPhone, o "Escribir el código") cierra la hoja de alimentos: se vuelve a abrir en la preparación, con lo anotado
  if (!$("#prepL")) { FS.tab = "crear"; FS.cmode = "prep"; await openFoodSheet(); }
  code = String(code || "").trim(); if (!code) return;
  const add = (f, msg) => { if (msg) toast(msg); prepPush({ ...f, code }); };
  const { mine, shared, cl } = await findSaved(code);
  if (mine && !foodEmpty(mine)) return add(mine, "Encontrado ✓");
  if (shared && !foodEmpty(shared)) { saveBarcode(shared); return add(shared, "Encontrado en la base de IMA ✓"); }
  if (cl) { saveBarcode(cl); return add(cl, "Encontrado ✓"); }
  const notFound = (m) => { toast(m); FS.prepQuick = true; const b = $("#prepQ"); if (b) b.innerHTML = prepQuickHtml(); const n = $("#pqN"), kn = mine || shared; if (n && kn?.name && kn.name !== "Producto") n.value = kn.name; setTimeout(() => $("#pqN")?.focus(), 0); };
  if (!navigator.onLine) return notFound("Sin conexión: copia los datos de la etiqueta en ⚡ Añadir rápido");
  try {
    const r = await fetch(`https://world.openfoodfacts.org/api/v2/product/${code}.json?fields=product_name,product_name_es,brands,nutriments,serving_quantity`, netLimit()).then((r) => r.json());
    if (r.status !== 1) return notFound("Este código no está en ninguna base. Copia los datos de la etiqueta en ⚡ Añadir rápido");
    const f = offToFood(r.product, code);
    if (f.incomplete) { notFound(`Encontré “${f.name}”, pero sin tabla nutricional. Cópiala en ⚡ Añadir rápido`); const n = $("#pqN"); if (n) n.value = f.name; return; }
    saveBarcode(f); add(f, "Encontrado ✓");
  } catch { notFound("No se pudo consultar Open Food Facts. Copia los datos en ⚡ Añadir rápido"); }
}
act("prepSave", async () => {
  const name = ($("#pN")?.value || "").trim(), t = prepCalc(), w = num(FS.prep.cooked) || 0;
  if (!name) return toast("Ponle nombre a la preparación"); if (!t.g) return toast("Agrega los ingredientes con su cantidad"); if (!w) return toast("Falta el peso total de la preparación lista");
  // v1.122.0: un ingrediente escrito que no se eligió de la lista (o sin cantidad) quedaba fuera del cálculo sin aviso
  const lost = FS.prep.ings.filter((x) => String(x.name || "").trim() && !ingG(x)).map((x) => `${x.name.trim()}${ingFood(x) ? " (sin cantidad)" : ""}`);
  if (lost.length) { const ok = await confirmBox(`Estos ingredientes NO se están contando: ${lost.join(", ")}. Elígelos de la lista (o escanéalos / ⚡ Añadir rápido) y ponles cantidad. ¿Guardar igual sin ellos?`, "Guardar igual"); if (!$("#fsb")) await openFoodSheet(); if (!ok) return; }
  const food = { type: "alimento", prep: true, name, src: "custom", kcal: (t.kcal * 100) / w, cho: (t.cho * 100) / w, fat: (t.fat * 100) / w, prot: (t.prot * 100) / w, cookedG: w,
    ings: FS.prep.ings.filter((x) => ingG(x)).map((x) => ({ name: x.name, g: Math.round(ingG(x) * 10) / 10, ...((x.u || "g") !== "g" ? { u: x.u, q: num(x.g) } : {}),
      ...(x.f?.code ? { code: x.f.code } : {}), ...(x.f?.quick ? { quick: true, kcal: x.f.kcal, cho: x.f.cho, fat: x.f.fat, prot: x.f.prot } : {}) })) };
  if (FS.prep.editId) {
    const id = FS.prep.editId, f0 = (await db.get(`${P()}/foods/${id}`)) || {}, upd = { ...f0, ...food }; delete upd.id;
    await db.set(`${P()}/foods/${id}`, upd);
    FS.prep = null; FS.prepQuick = false; PREP_POOL = null; FS.cmode = "mine";
    await fixLogged(id, name, { kcal: food.kcal, cho: food.cho, fat: food.fat, prot: food.prot });
    toast("Preparación actualizada ✓"); return $("#fsb") ? renderFoodTab() : openFoodSheet();
  }
  const id = uid(); await db.set(`${P()}/foods/${id}`, food); toast("Preparación guardada ✓");
  FS.prep = { ings: [{ name: "", g: "", u: "g" }], cooked: "", name: "" }; FS.prepQuick = false; PREP_POOL = null; FS.cmode = "prod";
  FS.tab = "frec"; if (!$("#ftabs")) await openFoodSheet(); $("#ftabs").innerHTML = ftabsHtml(); pickFood({ ...food, id });
});
// v1.81.0 (Joaquín): foto de la tabla nutricional → kcal y macros se copian solos (el cliente revisa antes de crear)
act("lblPhoto", () => { const i = $("#lblFile"); if (i) { i.value = ""; i.click(); if (!CONFIG.ai?.siteKey || !navigator.onLine) import("./label-ocr.js").then((m) => m.warmLabel()).catch(() => {}); } });
act("lblRead", async (el) => {
  const file = el.files?.[0], msg = $("#lblMsg"); if (!file) return;
  const say = (t) => { if (msg) msg.innerHTML = t; };
  const { aiOn, readLabelAI } = await import("./label-ai.js").catch(() => ({ aiOn: () => false }));
  if (!navigator.onLine && !window.Tesseract) return say(`<span class="warn">Sin conexión: la primera vez el lector de etiquetas necesita internet.</span>`);
  try {
    const progress = (t) => say(esc(t));
    let r = aiOn() ? await readLabelAI(file, progress).catch((e) => { console.log("ia", e?.message); return null; }) : null;
    if (!r?.found) r = await (await import("./label-ocr.js")).readLabel(file, progress);
    for (const e of $$("#nK, #nC, #nF, #nP, #nPor")) if (e.classList.contains("filled")) { e.value = ""; e.classList.remove("filled"); } // lo que copió una foto anterior
    if (!r.found) return say(`<span class="warn">No pude leer la tabla con seguridad, así que no copié nada. Prueba con más luz y solo la tabla en el cuadro, o cópiala a mano.</span>`);
    const v = r.vals, por = r.portion, toPor = r.base === "100" && por; // si trae porción, se llena "por porción" para que quede guardada
    const k = toPor ? por / 100 : 1, put = (id, x) => { const e = $("#" + id); if (e && x != null) { e.value = String(Math.round(x * k * 100) / 100).replace(".", ","); e.classList.add("filled"); } };
    put("nK", v.kcal); put("nC", v.cho); put("nF", v.fat); put("nP", v.prot);
    const pe = $("#nPor"); if (pe) { const on = (toPor || r.base === "porcion") && por; pe.value = on ? String(por).replace(".", ",") : ""; pe.classList.toggle("filled", !!on); }
    say(`✓ Copiado ${toPor || r.base === "porcion" ? `por porción de ${esc(String(por))} g` : "por 100 g"}. <b>Revisa que los números calcen con la etiqueta</b> antes de crear.${r.warn.length ? `<br><span class="warn">${r.warn.map(esc).join("<br>")}</span>` : ""}`);
  } catch (e) { say(`<span class="warn">${esc(e.message || "No se pudo leer la foto")}. Cópiala a mano.</span>`); }
});
act("createFood", async () => {
  const name = $("#nN").value.trim(); if (!name) return toast("Falta el nombre");
  const por = num($("#nPor").value), f = por ? 100 / por : 1;
  const food = { type: $("#nT").value, name, brand: $("#nB").value, code: $("#nCode").value, portion: por || null, src: "custom",
    kcal: (num($("#nK").value) || 0) * f, cho: (num($("#nC").value) || 0) * f, fat: (num($("#nF").value) || 0) * f, prot: (num($("#nP").value) || 0) * f };
  const id = uid(); await db.set(`${P()}/foods/${id}`, food); toast("Creado");
  if (food.code) db.set(BC(food.code), { name, brand: food.brand, code: food.code, portion: food.portion, kcal: food.kcal, cho: food.cho, fat: food.fat, prot: food.prot, by: S.cid, at: Date.now() });
  FS.tab = food.type === "supl" ? "supl" : "frec"; $("#ftabs").innerHTML = ftabsHtml(); pickFood({ ...food, id });
});
// ---------- v1.74.0 (Joaquín): "Mis alimentos" en Crear: lista de lo que creó (productos, suplementos, escaneados y preparaciones) para corregirlos o borrarlos
const mineList = (custom) => custom.filter((f) => f.type !== "receta" && (f.src === "custom" || f.prep)).sort((a, b) => a.name.localeCompare(b.name));
function mineHtml(custom) {
  const L = mineList(custom);
  return L.length ? `<p class="muted small">Toca uno para corregir sus datos o borrarlo.</p>${L.map((f) => `<div class="fi" data-a="mineEdit" data-id="${esc(f.id)}"><span>${esc(f.name)}${f.brand ? ` <small>${esc(f.brand)}</small>` : ""}<small>${f.prep ? "Preparación casera · " : f.type === "supl" ? "Suplemento · " : ""}${r0(f.kcal)} kcal · C ${r1(f.cho)} · L ${r1(f.fat)} · P ${r1(f.prot)} por 100 g</small></span><span class="add">✎</span></div>`).join("")}`
    : `<p class="muted center pad">Aún no has creado alimentos. Los que crees (o escanees) aparecen aquí para poder corregirlos.</p>`;
}
function editFoodHtml(f) {
  const por = f.portion || null, k = por ? por / 100 : 1, v = (x) => (x == null ? "" : r1(x * k));
  return `<button class="btn ghost small" data-a="cMode" data-m="mine">‹ Mis alimentos</button><h3>Editar ${f.prep ? "preparación" : "alimento"}</h3>
  ${f.prep ? prepSummary(f) : ""}
  <label>Nombre *<input id="nN" value="${esc(f.name)}"></label>
  ${f.prep ? "" : `<label>Tipo<select id="nT"><option value="alimento">Alimento</option><option value="supl" ${f.type === "supl" ? "selected" : ""}>Suplemento</option></select></label><label>Marca<input id="nB" value="${esc(f.brand || "")}"></label>
  <label>Tamaño de la porción (g)<input id="nPor" type="text" inputmode="decimal" value="${por || ""}" placeholder="Vacío = valores por 100 g"></label>`}
  <p class="muted small">${f.prep ? "Por 100 g:" : "Aporte por porción indicada (o por 100 g si no indicas porción):"}</p>
  <div class="grid4"><label>Kcal<input id="nK" type="text" inputmode="decimal" value="${v(f.kcal)}"></label><label>CHO<input id="nC" type="text" inputmode="decimal" value="${v(f.cho)}"></label><label>Lípidos<input id="nF" type="text" inputmode="decimal" value="${v(f.fat)}"></label><label>Proteína<input id="nP" type="text" inputmode="decimal" value="${v(f.prot)}"></label></div>
  <div class="row gap"><button class="btn danger" data-a="mineDel" data-id="${esc(f.id)}">Borrar</button><button class="btn primary big grow" data-a="mineSave" data-id="${esc(f.id)}">Guardar cambios</button></div>`;
}
// v1.122.0 (Joaquín): ver los ingredientes de una preparación y poder editarlos (antes solo se veía el resultado por 100 g)
function prepSummary(f) {
  const L = f.ings || [];
  return `<div class="card prep-sum"><div class="card-t">Ingredientes que anotaste</div>
  ${L.length ? `<ul>${L.map((x) => `<li><span>${esc(x.name)}${x.quick ? ' <small class="muted">(rápido)</small>' : ""}</span><b>${x.u && x.q ? `${r1(x.q)} ${x.u === "por" ? "porc." : "med."} = ` : ""}${r0(x.g)} g</b></li>`).join("")}</ul>` : `<p class="muted small">Esta preparación no tiene ingredientes guardados.</p>`}
  ${f.cookedG ? `<p class="small">Peso total de la preparación lista: <b>${r0(f.cookedG)} g</b></p>` : ""}
  ${L.length ? `<button class="btn primary" data-a="prepEdit" data-id="${esc(f.id)}">✎ Editar ingredientes y peso</button>` : ""}</div>
  <p class="muted small">O corrige directo el aporte por 100 g:</p>`;
}
act("prepEdit", async (el) => {
  const f = await db.get(`${P()}/foods/${el.dataset.id}`); if (!f) return toast("No se encontró");
  FS.prep = { editId: el.dataset.id, name: f.name, cooked: f.cookedG ? String(r1(f.cookedG)) : "",
    ings: (f.ings || []).map((x) => x.quick ? { name: x.name, g: String(x.g), u: "g", f: { name: x.name, quick: true, src: "quick", kcal: x.kcal, cho: x.cho, fat: x.fat, prot: x.prot } }
      : { name: x.name, g: String(x.u && x.q ? x.q : x.g), u: x.u || "g", ...(x.code ? { code: x.code } : {}) }) };
  if (!FS.prep.ings.length) FS.prep.ings.push({ name: "", g: "", u: "g" });
  FS.prepQuick = false; FS.cmode = "prep"; renderFoodTab();
});
act("prepCancel", () => { FS.prep = null; FS.prepQuick = false; FS.cmode = "mine"; renderFoodTab(); });
// Lo ya anotado con un alimento guarda una copia de sus macros: ofrecer corregir también eso (últimos 30 días)
async function fixLogged(id, name, m) {
  const days = await getDays(addDays(ymd(), -30), ymd()), hits = [];
  for (const [dk, d] of Object.entries(days)) { let n = 0; for (const items of Object.values(d.meals || {})) for (const it of items) if (it.fid === id) n++; if (n) hits.push([dk, n]); }
  const n = sum(hits, (h) => h[1]);
  if (n && (await confirmBox(`Ya lo anotaste ${n} ${n === 1 ? "vez" : "veces"} en los últimos 30 días. ¿Corregir también esos registros con los datos nuevos?`, "Corregir"))) {
    for (const [dk] of hits) { const d = await getDay(dk), meals = {}; for (const [ml, items] of Object.entries(d.meals || {})) meals[ml] = items.map((it) => (it.fid === id ? { ...it, name, ...m } : it)); await setDay(dk, { meals }); }
    refresh();
  }
}
act("mineEdit", (el) => { FS.cmode = "edit"; FS.editId = el.dataset.id; renderFoodTab(); });
act("mineSave", async (el) => {
  const id = el.dataset.id, f0 = await db.get(`${P()}/foods/${id}`); if (!f0) return toast("No se encontró");
  const name = $("#nN").value.trim(); if (!name) return toast("Falta el nombre");
  const por = f0.prep ? null : num($("#nPor").value) || null, k = por ? 100 / por : 1;
  const m = { kcal: (num($("#nK").value) || 0) * k, cho: (num($("#nC").value) || 0) * k, fat: (num($("#nF").value) || 0) * k, prot: (num($("#nP").value) || 0) * k };
  const km = 4 * m.cho + 9 * m.fat + 4 * m.prot, extra = f0.prep ? {} : { type: $("#nT").value, brand: $("#nB").value, portion: por };
  if (m.kcal > 40 && Math.abs(m.kcal - km) / m.kcal > 0.2 && !(await confirmBox(`Las calorías no calzan con los macros (suman ${r0(km * (por ? por / 100 : 1))} kcal). Revisa la etiqueta. ¿Guardar igual?`, "Guardar igual"))) return openFoodSheet();
  const upd = { name, ...m, ...extra };
  await db.set(`${P()}/foods/${id}`, upd);
  if (f0.code) db.set(BC(f0.code), { name, code: String(f0.code), brand: upd.brand || "", portion: por, ...m, by: S.cid, at: Date.now() });
  await fixLogged(id, name, m);
  toast("Cambios guardados ✓"); FS.cmode = "mine"; $("#fsb") ? renderFoodTab() : openFoodSheet();
});
act("mineDel", async (el) => {
  if (!(await confirmBox("¿Borrar este alimento de tus alimentos? Lo que ya anotaste con él se mantiene.", "Borrar"))) return openFoodSheet();
  await db.del(`${P()}/foods/${el.dataset.id}`); toast("Borrado"); FS.cmode = "mine"; openFoodSheet();
});
act("editItem", async (el) => {
  const m = el.dataset.m, i = +el.dataset.i, d = await getDay(S.date), it = d.meals[m][i];
  sheet(it.name, `<label>Nombre<input id="eN" value="${esc(it.name)}"></label>${it.per100 === false ? `<p class="muted small">${r0(it.kcal)} kcal · C${r0(it.cho)} L${r0(it.fat)} P${r0(it.prot)}</p>` : `<label>Gramos<input id="eG" type="text" inputmode="decimal" value="${it.g}"></label>`}
  <div class="row gap"><button class="btn danger grow" data-a="itemDel" data-m="${m}" data-i="${i}">Eliminar</button><button class="btn primary grow" data-a="itemSave" data-m="${m}" data-i="${i}">Guardar</button></div>
  <button class="btn ghost block" data-a="itemRecur" data-m="${m}" data-i="${i}">🔁 Lo como todos los días (sugerírmelo)</button>`);
});
act("itemSave", async (el) => {
  const d = await getDay(S.date), it = d.meals[el.dataset.m][+el.dataset.i], name = $("#eN").value.trim();
  if ($("#eG")) it.g = num($("#eG").value) || 0;
  if (name && name !== it.name) {
    it.name = name;
    // Si venía de un código de barras, el nombre nuevo también queda para buscarlo después
    const code = String(it.fid || "").replace(/^(off-|bc-)/, "");
    if (/^\d{6,}$/.test(code)) { const mine = (await db.list(P() + "/foods")).find((x) => x.code === code); db.set(BC(code), { name, code, kcal: +it.kcal || 0, cho: +it.cho || 0, fat: +it.fat || 0, prot: +it.prot || 0, by: S.cid, at: Date.now() }); db.set(`${P()}/foods/${mine ? mine.id : "bc-" + code}`, mine ? { name } : { name, code, kcal: it.kcal, cho: it.cho, fat: it.fat, prot: it.prot, type: "alimento", src: "custom" }); }
    else if (it.fid) { const mine = (await db.list(P() + "/foods")).find((x) => x.id === it.fid); if (mine) db.set(`${P()}/foods/${mine.id}`, { name }); }
  }
  await setDay(S.date, { meals: d.meals }); closeSheet(); refresh();
});
act("itemDel", async (el) => { const d = await getDay(S.date); d.meals[el.dataset.m].splice(+el.dataset.i, 1); await setDay(S.date, { meals: d.meals }); closeSheet(); refresh(); });

// Dígito verificador de EAN-13 / EAN-8 / UPC-A (UPC-E se acepta tal cual)
function codeOk(v, fmt) {
  v = String(v || ""); if (!/^\d{6,14}$/.test(v)) return false;
  if (fmt === "upc_e") return true;
  if (![8, 12, 13].includes(v.length)) return false;
  const d = v.split("").map(Number), chk = d.pop(); let sum = 0;
  d.reverse().forEach((x, i) => (sum += x * (i % 2 === 0 ? 3 : 1)));
  return (10 - (sum % 10)) % 10 === chk;
}
// El mismo producto puede estar guardado como UPC-A (12 dígitos) o como EAN-13 con un 0 adelante
const codeAlts = (c) => [c, /^\d{12}$/.test(c) ? "0" + c : null, /^0\d{12}$/.test(c) ? c.slice(1) : null].filter(Boolean);
async function findSaved(code) {
  const alts = codeAlts(code), foods = await db.list(P() + "/foods"), mine = foods.find((f) => alts.includes(f.code));
  let shared = null; for (const a of alts) { shared = await db.get(BC(a)).catch(() => null); if (shared && !foodEmpty(shared)) break; }
  const cl = (await getOffCL()).find((f) => alts.includes(f.code));
  return { mine, shared, cl };
}
// Código de barras: cámara + Open Food Facts. Android usa el lector del propio Chrome; iPhone (Safari no trae uno), js/barcode.js
const nativeScan = async () => { try { return "BarcodeDetector" in window && (await BarcodeDetector.getSupportedFormats()).includes("ean_13"); } catch { return false; } };
const makeScanner = async () => (await nativeScan()) ? new BarcodeDetector({ formats: ["ean_13", "ean_8", "upc_a", "upc_e"] }) : (await import("./barcode.js")).makeReader();
act("scan", async (el) => {
  const into = el.dataset.into, lookupCode = el.dataset.prep ? prepCode : lookupCodeFood;
  const byHand = async (msg) => { const c = await promptBox(msg); if (el.dataset.prep) return prepCode(c); if (c) return into ? ($("#" + into).value = c) : lookupCode(c); };
  if (!navigator.mediaDevices?.getUserMedia) return byHand("No se puede usar la cámara aquí. Escribe el código de barras:");
  const holder = document.createElement("div"); holder.className = "scanner";
  holder.innerHTML = `<video playsinline muted></video><div class="scan-frame"></div><p>Apunta al código de barras</p><button class="btn ghost small" id="scanL" hidden>🔦 Luz</button><button class="btn ghost small" id="scanF">📷 ¿No lo lee? Sácale una foto</button><input type="file" id="scanI" accept="image/*" capture="environment" hidden><button class="btn" id="scanX">Cancelar</button><button class="btn ghost small" id="scanM">Escribir el código</button>`;
  document.body.appendChild(holder);
  const video = holder.querySelector("video"); let stream, stop = false;
  const end = () => { stop = true; stream?.getTracks().forEach((t) => t.stop()); holder.remove(); };
  holder.querySelector("#scanX").onclick = end;
  holder.querySelector("#scanM").onclick = () => { end(); return byHand("Código de barras"); };
  // v1.140: respaldo para los códigos que no se leen en vivo (curvos, con brillo, muy chicos): una foto tiene mucha más resolución
  const photo = holder.querySelector("#scanI"), found = (v) => (into ? ($("#" + into).value = v) : lookupCode(v));
  holder.querySelector("#scanF").onclick = () => photo.click();
  photo.onchange = async () => {
    const file = photo.files?.[0]; if (!file) return; const msg = holder.querySelector("p"); msg.textContent = "Buscando el código en la foto…";
    try {
      const bmp = await createImageBitmap(file, { imageOrientation: "from-image" }).catch(() => createImageBitmap(file));
      const v = (await (await (await import("./barcode.js")).makeReader()).detect(bmp)).find((b) => codeOk(b.rawValue, b.format))?.rawValue;
      if (stop) return; if (!v) return (msg.textContent = "No encontré el código en la foto. Prueba más cerca y sin brillo, o escríbelo.");
      navigator.vibrate?.(80); end(); found(v);
    } catch { msg.textContent = "No se pudo leer la foto. Escribe el código."; }
  };
  let step = "cam";
  try {
    const reader = makeScanner(); reader.catch(() => {}); // se prepara mientras se abre la cámara
    // Se pide 1280 px: el iPhone entrega 640 si no se le dice nada y las barras finas no se distinguen
    stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "environment", width: { ideal: 1920 }, height: { ideal: 1080 } } });
    if (stop) return stream.getTracks().forEach((t) => t.stop()); // canceló mientras aceptaba el permiso
    video.srcObject = stream; await video.play();
    const track = stream.getVideoTracks()[0], caps = track.getCapabilities?.() || {};
    if (caps.focusMode?.includes("continuous")) track.applyConstraints({ advanced: [{ focusMode: "continuous" }] }).catch(() => {});
    if (caps.torch) { const b = holder.querySelector("#scanL"); let on = false; b.hidden = false; b.onclick = () => track.applyConstraints({ advanced: [{ torch: (on = !on) }] }).catch(() => {}); }
    step = "lector"; const msg = holder.querySelector("p"), wait = setTimeout(() => (msg.textContent = "Preparando el lector… (solo la primera vez)"), 500);
    let det; try { det = await reader; } finally { clearTimeout(wait); } if (stop) return; msg.textContent = "Apunta al código de barras";
    let prev = "", seen = 0, turn = 0, second = null; const t0 = Date.now(), native = await nativeScan();
    // Lee una vez y espera al menos 1 segundo mostrando el código antes de cargar los datos

    const loop = async () => {
      if (stop) return;
      try {
        // v1.123.0 (Joaquín: "escaneo cosas y no las reconoce pero después sí, como que lee mal"): una lectura suelta podía
        // traer un dígito malo (código que no existe). Ahora solo vale un código con su dígito verificador correcto y leído
        // igual 2 veces seguidas.
        // v1.140: si el lector del teléfono lleva 2,5 s sin ver nada, se turna con el de la app (ve algunos que el otro no)
        if (native && !second && Date.now() - t0 > 2500) second = import("./barcode.js").then((m) => m.makeReader()).catch(() => null);
        const alt = second && !seen && ++turn % 2 ? await second : null;
        const r = (await (alt || det).detect(video)).filter((b) => codeOk(b.rawValue, b.format)), v0 = r[0]?.rawValue || "";
        if (v0 && v0 === prev) seen++; else { prev = v0; seen = v0 ? 1 : 0; }
        const v = seen >= 2 ? v0 : "";
        if (v) {
          stop = true; navigator.vibrate?.(80);
          holder.querySelector(".scan-frame").classList.add("hit"); holder.querySelector("p").innerHTML = `✓ Código detectado<br><b>${esc(v)}</b><br><span class="scan-load">Cargando datos del producto…</span>`;
          await new Promise((ok) => setTimeout(ok, 1100)); end();
          return found(v);
        }
      } catch {}
      setTimeout(() => requestAnimationFrame(loop), 120);
    };
    loop();
  } catch (e) {
    if (stop) return; end(); console.log("scan", step, e?.name, e?.message);
    return byHand(step === "lector" ? "No se pudo cargar el lector (revisa tu señal). Escribe el código de barras:"
      : e?.name === "NotAllowedError" ? "La app no tiene permiso para usar la cámara. Actívalo en los ajustes del teléfono, o escribe el código de barras:"
      : "No se pudo abrir la cámara. Escribe el código de barras:");
  }
});
// Una vez: guarda en "tus alimentos" los productos escaneados que ya habías registrado en comidas
async function rescueScanned() {
  if (LS.get("rescue-bc:" + S.cid)) return; LS.set("rescue-bc:" + S.cid, "1");
  const days = await getDays(addDays(ymd(), -60), ymd()), seen = new Set((await db.list(P() + "/foods")).map((f) => f.code));
  for (const d of Object.values(days)) for (const items of Object.values(d.meals || {})) for (const it of items) {
    const code = String(it.fid || "").startsWith("off-") ? it.fid.slice(4) : null;
    if (code && !seen.has(code)) { seen.add(code); saveBarcode({ name: it.name, code, portion: null, kcal: it.kcal, cho: it.cho, fat: it.fat, prot: it.prot }); }
  }
}
// Base compartida de códigos de barras: lo que escanea cualquiera queda guardado para todos
const BC = (code) => "barcodes/" + String(code).replace(/[^0-9A-Za-z]/g, "");
async function saveBarcode(f) {
  if (!f?.code || foodEmpty(f) || f.incomplete) return; // nunca guardar en la base un producto sin datos (antes quedaba en 0 para siempre)
  const food = { name: f.name, brand: f.brand || "", code: String(f.code), portion: f.portion || null, kcal: +f.kcal || 0, cho: +f.cho || 0, fat: +f.fat || 0, prot: +f.prot || 0, ...(f.zeroOk ? { zeroOk: true } : {}), by: S.cid, at: Date.now() };
  db.set(BC(f.code), food);
  const mine = (await db.list(P() + "/foods")).find((x) => x.code === String(f.code));
  if (!mine) db.set(`${P()}/foods/bc-${food.code}`, { ...food, type: "alimento", src: "custom" });
  else if (foodEmpty(mine)) db.set(`${P()}/foods/${mine.id}`, { ...mine, kcal: food.kcal, cho: food.cho, fat: food.fat, prot: food.prot }); // repara uno tuyo que había quedado en 0
}
// Abre "Crear → Producto con etiqueta" con el código (y el nombre/marca si se conocen)
async function createFromCode(code, f, msg) {
  toast(msg); FS.tab = "crear"; FS.sel = null; $("#ftabs").innerHTML = ftabsHtml(); await renderFoodTab();
  const set = (id, v) => { const el = $("#" + id); if (el && v) el.value = v; };
  set("nCode", code); set("nN", f?.name && f.name !== "Producto" ? f.name : ""); set("nB", f?.brand);
}
async function lookupCodeFood(code) {
  code = String(code).trim();
  // Lo guardado (tuyo o de la base compartida) se usa solo si tiene datos; si quedó en 0 se vuelve a buscar
  const { mine, shared, cl } = await findSaved(code);
  if (mine && !foodEmpty(mine)) return pickFood(mine);
  if (shared && !foodEmpty(shared)) { saveBarcode(shared); toast("Encontrado en la base de IMA ✓"); return pickFood({ ...shared, id: "bc-" + (shared.code || code), src: "bc" }); }
  if (cl) { saveBarcode(cl); toast("Encontrado ✓"); return pickFood({ ...cl, src: "off" }); }
  const known = mine || shared;
  if (!navigator.onLine) return known ? createFromCode(code, known, "Este producto está guardado sin datos. Copia la tabla del envase (o vuelve a escanear con señal).") : toast("Sin conexión: no se puede buscar el código");
  try {
    const r = await fetch(`https://world.openfoodfacts.org/api/v2/product/${code}.json?fields=product_name,product_name_es,brands,nutriments,serving_quantity`, netLimit()).then((r) => r.json());
    if (r.status !== 1) return createFromCode(code, known, "Este código no está en ninguna base de datos. Créalo copiando la tabla del envase: quedará guardado para la próxima vez.");
    const f = offToFood(r.product, code);
    if (f.incomplete) return createFromCode(code, f, `Encontré “${f.name}”, pero sin tabla nutricional. Cópiala del envase: quedará guardado para la próxima vez.`);
    saveBarcode(f); toast("Guardado en la base de alimentos ✓"); pickFood(f);
  } catch { known ? createFromCode(code, known, "No se pudo consultar Open Food Facts. Copia la tabla del envase.") : toast("No se pudo consultar Open Food Facts"); }
}
// Open Food Facts → alimento por 100 g. Antes, si el producto no traía "energy-kcal_100g" (solo kJ, solo por porción o sin tabla),
// quedaba todo en 0 y se guardaba así en la base compartida. Ahora: kJ → kcal, por porción → por 100 g, y sin datos = incompleto.
function offToFood(p, code) {
  const n = p.nutriments || {}, q = +p.serving_quantity || 0;
  const v = (k) => { const a = n[k + "_100g"]; if (a !== undefined && a !== "" && !isNaN(+a)) return +a; const sv = n[k + "_serving"]; return sv !== undefined && sv !== "" && q ? (+sv * 100) / q : null; };
  const cho = v("carbohydrates"), fat = v("fat"), prot = v("proteins");
  let kcal = v("energy-kcal"); if (kcal == null) { const kj = v("energy-kj") ?? v("energy"); if (kj != null) kcal = kj / 4.184; }
  if (kcal == null && cho != null && fat != null && prot != null) kcal = 4 * cho + 4 * prot + 9 * fat;
  const ok = kcal != null && cho != null && fat != null && prot != null, rd = (x) => Math.round((x || 0) * 10) / 10;
  const f = { id: "off-" + (code || uid()), src: "off", name: p.product_name_es || p.product_name || "Producto", brand: p.brands || "", code, portion: q || null, medida: q ? "1 porción (etiqueta)" : "", medidaG: q || null,
    kcal: Math.round(kcal || 0), cho: rd(cho), fat: rd(fat), prot: rd(prot) };
  if (!ok) f.incomplete = true; else if (!f.kcal && !f.cho && !f.fat && !f.prot) f.zeroOk = true; // de verdad 0 (agua, bebida zero)
  return f;
}
act("offSearch", async () => {
  if (!navigator.onLine) return toast("Necesitas conexión");
  const q = $("#fq")?.value.trim(); if (!q) return toast("Escribe qué buscar");
  // v1.102.2: buscar en internet SUMA resultados debajo de los de tu base (antes los borraba y, si fallaba, quedaba solo "No se pudo buscar")
  const seq = ++SR_SEQ, local = (FS.results || []).slice();
  const paint = (extra, msg) => { const b = $("#fres"); if (!b || seq !== SR_SEQ) return; b.innerHTML = [...local, ...extra].map(resRow).join("") + (msg ? `<p class="muted small pad">${msg}</p>` : ""); };
  paint([], "Buscando en internet…");
  try {
    const ctl = new AbortController(), t = setTimeout(() => ctl.abort(), 15000);
    const r = await fetch(`https://world.openfoodfacts.org/cgi/search.pl?search_terms=${encodeURIComponent(q)}&search_simple=1&json=1&page_size=25&fields=code,product_name,brands,nutriments,serving_quantity&countries_tags_es=chile`, { signal: ctl.signal }).then((r) => r.json());
    clearTimeout(t);
    const codes = new Set(local.map((f) => f.code).filter(Boolean));
    const extra = (r.products || []).filter((p) => p.product_name).map((p) => offToFood(p, p.code)).filter((f) => !f.incomplete && !codes.has(f.code)); // sin tabla nutricional no se muestran
    if (seq === SR_SEQ) FS.results = [...local, ...extra];
    paint(extra, extra.length ? "" : local.length ? "En internet no apareció nada más." : "Sin resultados.");
  } catch { paint([], `No se pudo buscar en internet (revisa tu señal).${local.length ? " Los de arriba son de tu base." : ""}`); }
});



// Miniatura del video (Drive o YouTube); si no carga, queda el botón de play
function thumbUrl(u) {
  const d = (u || "").match(/drive\.google\.com\/(?:file\/d\/|open\?id=)([\w-]{20,})/); if (d) return `https://drive.google.com/thumbnail?id=${d[1]}&sz=w800`;
  const y = (u || "").match(/(?:youtu\.be\/|v=|shorts\/|embed\/)([\w-]{11})/); return y ? `https://img.youtube.com/vi/${y[1]}/hqdefault.jpg` : "";
}
// v1.105.2 (Joaquín): la retro del check-in de la semana N es PARA la semana N+1. Se muestra mientras dura esa semana (o desde que la
// publica, si la publica antes de que termine la semana N) y desaparece cuando termina, hasta que el coach publique la siguiente.
// Antes se mostraba 9 días desde que se publicaba, así que la de la semana pasada seguía en el inicio.
const fbFor = (wk) => (wk ? +String(wk).slice(1) + 1 : null); // semana para la que es la retro (o el foco)
const nowN = (c) => weekInfo(c, ymd()).n;
export const freshFb = (c) => { const f = c.feedback; if (!f || !(f.points?.length || f.text || f.videoUrl)) return null; const t = fbFor(f.week), n = nowN(c); return t && n >= t - 1 && n <= t ? { ...f, forN: t } : null; };
// Foco de la semana: el que el coach publicó con la retro (goalsWeek = semana del check-in). Solo en la semana para la que es
// (o como "para la semana N+1" si lo publica antes); terminada esa semana se oculta hasta que publique el nuevo, aunque sea igual.
export function liveGoals(c) {
  const L = c.weeklyGoals || []; if (!L.length) return null;
  const t = fbFor(c.goalsWeek || c.feedback?.week); if (!t) return { L, next: false, t: null };
  const n = nowN(c); return n === t ? { L, next: false, t } : n === t - 1 ? { L, next: true, t } : null;
}
// v1.96: foco de la semana por tema (Sueño, Alimentación…): título con ícono y sus metas debajo
export const focusHtml = (lines) => `<div class="focus">${goalGroups(lines).map((g) => `<div class="fg">${g.t ? `<div class="fg-t">${themeDuo(g.t)}${esc(g.t)}</div>` : ""}<ul>${g.items.map((it) => `<li>${esc(it)}</li>`).join("")}</ul></div>`).join("")}</div>`;
// v1.98 (Joaquín): el foco de la semana también en el inicio, como el aviso de video del coach. Cuando el coach lo cambia
// aparece abierto con "Nuevo"; después de verlo queda plegado (se abre tocándolo).
function focusCard(c) {
  const G = liveGoals(c), sig = (c.goalsWeek || c.feedback?.week || "") + "|" + (c.weeklyGoals || []).join("|"), k = `ima-focus-seen-${S.cid}`, isNew = LS.get(k) !== sig, n = goalItems(c.weeklyGoals).length;
  if (isNew) setTimeout(() => LS.set(k, sig), 1500);
  return `<details class="card focuscard ${isNew ? "fbmini" : ""}" ${isNew ? "open" : ""}><summary class="card-t">${duo("foco")} ${G?.next ? `Tu foco para la semana ${G.t}` : "Tu foco de esta semana"} <small class="muted">· ${n} meta${n === 1 ? "" : "s"}</small>${isNew ? ' <span class="badge r">Nuevo</span>' : ""}</summary>${focusHtml(c.weeklyGoals)}</details>`;
}
// ================================================================ PROGRESO
async function progress() {
  const c = S.client, w = weekInfo(c, ymd());
  const fb = freshFb(c);
  const days = await getDays(addDays(ymd(), -60), ymd());
  const keys = Object.keys(days).sort(), wv = keys.map((k) => days[k].weight ?? null);
  return `${head("Progreso")}
  ${has("feedback") && (fb || liveGoals(c)) ? `<div class="card fbcard">
    ${fb ? `<div class="card-t">Tu retroalimentación para la semana ${fb.forN}</div>
    ${fb.videoUrl ? `<button class="fbthumb" data-a="openFeedback">${thumbUrl(fb.videoUrl) ? `<img src="${thumbUrl(fb.videoUrl)}" alt="" onerror="this.remove()">` : ""}<span>${I.play}</span></button>` : ""}
    ${fb.text ? `<p class="fbmsg">${esc(fb.text)}</p>` : ""}
    ${!fb.videoUrl ? `<button class="btn small" data-a="openFeedback">Ver y calificar</button>` : ""}` : ""}
    ${liveGoals(c) ? `<div class="goals-t">${liveGoals(c).next ? `Tu foco para la semana ${liveGoals(c).t}` : "Tu foco esta semana"}</div>${focusHtml(c.weeklyGoals)}` : ""}</div>` : ""}
  <a class="card" href="#peso"><div class="card-t">${I.scale}Peso corporal</div>${lineChart(keys.map((k) => k.slice(8) + "/" + k.slice(5, 7)), [{ vals: trend(wv), color: "var(--acc)", area: true, noLine: true }, { vals: wv, color: "var(--dim)", dots: true, noLine: true, r: 2.5 }, { vals: trend(wv), color: "var(--acc)", w: 3 }], { h: 130 })}</a>
  <div class="list">${has("prog_timeline") ? `<a href="#timeline"><span>Timeline<small>Un resumen de tus estadísticas semana a semana</small></span>${I.chev}</a>` : ""}
  <a href="#sueno"><span>Sueño<small>Registro y estadísticas</small></span>${I.chev}</a>
  ${has("prog_photos") ? `<a href="#fotos"><span>Fotos<small>Por semana y comparador</small></span>${I.chev}</a>` : ""}
  ${has("prog_measures") ? `<a href="#medidas"><span>Medidas<small>${MEASURES_SOON ? "Próximamente" : "Cada 4 semanas"}</small></span>${I.chev}</a>` : ""}
  ${has("checkin") ? `<a href="#checkin"><span>Check-in semanal<small>Semana ${ciWeek(S.client).w.n}</small></span>${I.chev}</a>` : ""}</div>`;
}
act("openFeedback", async (el) => {
  const w = el?.dataset?.w, fb = w ? FBH.find((f) => f.id === w) : S.client.feedback; if (!fb) return;
  const { openFeedbackPlayer } = await import("./player.js");
  openFeedbackPlayer(fb);
});


// ---------- Peso
async function weightView() {
  const today = ymd(), d = await getDay(S.date);
  const days = await getDays(addDays(today, -90), today);
  const keys = Object.keys(days).sort(), vals = keys.map((k) => days[k].weight ?? null), tr = trend(vals);
  const w = weekInfo(S.client, today), pw = weekInfo(S.client, addDays(today, -7));
  const avgW = (wk) => avg(wk.days.map((x) => days[x]?.weight).filter((x) => x != null));
  const a1 = avgW(w), a0 = avgW(pw), regs = w.days.filter((x) => days[x]?.weight != null).length;
  const last = d.weight ?? [...vals].reverse().find((v) => v != null) ?? 70;
  return `${head("Peso", "progreso")}${dayStrip()}
  <div class="card center"><div class="card-t">${fmtDate(S.date, true)}</div><div class="stepper"><button class="btn" data-a="wStep" data-n="-0.1">−</button><input id="wI" type="text" step="0.1" inputmode="decimal" value="${r1(last)}"><button class="btn" data-a="wStep" data-n="0.1">＋</button></div>
  <div class="wq"><span>¿En ayunas?</span>${chips("fast", [["1", "Sí", "g"], ["0", "No", "r"]], WQ.fast ?? (d.weightFast === false ? "0" : d.weight ? "1" : ""), "wQ")}</div>
  <div class="wq"><span>¿Después de ir al baño?</span>${chips("bath", [["1", "Sí", "g"], ["0", "No", "r"]], WQ.bath ?? (d.weightBath === false ? "0" : d.weightBath ? "1" : ""), "wQ")}</div>
  <label class="wtime">¿A qué hora te pesaste? <small class="muted">(opcional)</small><input id="wT" type="time" value="${esc(d.weightTm || "")}"></label>
  <button class="btn primary big" data-a="wSave">${d.weight ? "Actualizar" : "Guardar"}</button><div class="muted small">Lo ideal: en ayunas y después de ir al baño.</div></div>
  <div class="card stats3"><div><b>${a1 ? r1(a1) : "—"}</b><small>Promedio semana</small></div><div><b class="${a1 && a0 ? (a1 - a0 > 0 ? "up" : "down") : ""}">${a1 && a0 ? (a1 - a0 > 0 ? "+" : "") + r1(a1 - a0) + " kg" : "—"}</b><small>vs semana anterior</small></div><div><b>${regs}/7</b><small>Días registrados</small></div></div>
  <div class="card"><div class="card-t">Tendencia (90 días)</div>${lineChart(keys.map((k) => k.slice(8) + "/" + k.slice(5, 7)), [{ vals: tr, color: "var(--acc)", area: true, noLine: true }, { vals, color: "var(--muted)", dots: true, noLine: true, r: 2.5 }, { vals: tr, color: "var(--acc)", w: 3 }], { unit: " kg" })}
  <div class="muted small">Puntos: pesajes diarios · Línea roja: tendencia (suaviza las subidas y bajadas del día a día).</div></div>
  ${S.client?.sex === "F" ? await cycleCard() : ""}`;
}
act("wStep", (el) => { const i = $("#wI"); i.value = r1((num(i.value) || 0) + +el.dataset.n); });
let WQ = {};
act("wQ", (el) => { WQ[el.dataset.name] = el.dataset.v; $$(`[data-a="wQ"][data-name="${el.dataset.name}"]`).forEach((b) => b.classList.toggle("on", b === el)); });
act("wSave", async () => {
  const v = num($("#wI").value); if (!v) return;
  const d = await getDay(S.date);
  const fast = WQ.fast ?? (d.weightFast === false ? "0" : d.weight ? "1" : ""), bath = WQ.bath ?? (d.weightBath === false ? "0" : d.weightBath ? "1" : "");
  if (!fast || !bath) return toast("Responde las dos preguntas (sí o no)");
  // v1.107.0 (Joaquín): la hora del pesaje la anota la persona (se pesa a las 6 y lo anota a las 8); si no la pone, para los
  // recordatorios se sigue usando la hora en que lo anotó (weightT), pero no se muestra como hora del pesaje.
  const tm = $("#wT")?.value || "";
  await setDay(S.date, { weight: v, weightFast: fast === "1", weightBath: bath === "1", weightTm: tm, ...(tm ? { weightT: tm } : S.date === ymd() ? { weightT: hm(new Date()) } : {}) }); WQ = {}; toast("Peso guardado"); refresh();
  learnWeighTime();
});


// ---------- Sueño
// ---------- v1.76.4 (Joaquín): calendario del mes para hábitos (agua, pasos, digestión), como el de sueño y entrenamientos
const HCAL = {}; // mes visible por vista
function habitCal(key, cell, legend = "") {
  const base = parseYmd(ymd()), mo = HCAL[key] || 0, first = new Date(base.getFullYear(), base.getMonth() + mo, 1), nd = new Date(first.getFullYear(), first.getMonth() + 1, 0).getDate(), off = (first.getDay() + 6) % 7, today = ymd();
  return `<div class="card"><div class="row between"><button class="icon-btn" data-a="hcalNav" data-k="${key}" data-n="-1">‹</button><div class="card-t" style="margin:0">${MONTHS[first.getMonth()]} ${first.getFullYear()}</div><button class="icon-btn" data-a="hcalNav" data-k="${key}" data-n="1" ${mo >= 0 ? "disabled" : ""}>›</button></div>
  <div class="cal hcal"><span>L</span><span>M</span><span>M</span><span>J</span><span>V</span><span>S</span><span>D</span>${"<i></i>".repeat(off)}${Array.from({ length: nd }, (_, i) => { const k = `${first.getFullYear()}-${pad(first.getMonth() + 1)}-${pad(i + 1)}`; return k > today ? `<b class="fut">${i + 1}</b>` : cell(k, i + 1); }).join("")}</div>${legend}</div>`;
}
act("hcalNav", (el) => { HCAL[el.dataset.k] = Math.min(0, (HCAL[el.dataset.k] || 0) + +el.dataset.n); refresh(); });
const monthSpan = (key) => { const b = parseYmd(ymd()), mo = HCAL[key] || 0, f = new Date(b.getFullYear(), b.getMonth() + mo, 1), l = new Date(f.getFullYear(), f.getMonth() + 1, 0); return [ymd(f), ymd(l)]; };
// Color según la desviación de la meta: verde ±5 %, azul más de +5 %, amarillo −5 a −15 %, rojo bajo −15 %
const devCol = (v, goal) => { if (!v || !goal) return null; const d = (v - goal) / goal; return d > 0.05 ? "#3b82f6" : d >= -0.05 ? "#22c55e" : d >= -0.15 ? "#eab308" : "#ef4444"; };
const devLegend = `<div class="legend"><span><i style="background:#22c55e"></i>en la meta (±5 %)</span><span><i style="background:#3b82f6"></i>sobre la meta</span><span><i style="background:#eab308"></i>hasta 15 % bajo</span><span><i style="background:#ef4444"></i>más de 15 % bajo</span></div>`;
const kfmt = (n) => (n >= 1000 ? (Math.round(n / 100) / 10).toString().replace(".", ",") + "k" : String(n));
// v1.127.0: los últimos 7 días en barras, con la meta como línea punteada
function week7(days, goal, today) {
  const L = Array.from({ length: 7 }, (_, i) => addDays(today, i - 6)).map((d) => ({ d, v: days[d]?.steps || 0 })); if (!L.some((x) => x.v)) return "";
  const mx = Math.max(goal * 1.15, ...L.map((x) => x.v));
  return `<div class="card"><div class="card-t">Últimos 7 días</div><div class="wk7" style="--g:${Math.round((goal / mx) * 112)}px"><u></u>${L.map((x) => `<div title="${fmtDate(x.d)}: ${x.v.toLocaleString("es-CL")} pasos"><i style="height:${(x.v / mx) * 100}%;--dc:${devCol(x.v, goal) || "var(--surf2)"}"></i><b>${x.v ? kfmt(x.v) : "–"}</b><small>${D1[parseYmd(x.d).getDay()]}</small></div>`).join("")}</div></div>`;
}
async function stepsView() {
  const goal = S.client.steps || 8000, day = await getDay(S.date), today = ymd();
  const [a, b] = monthSpan("pasos"), days = await getDays([a, addDays(today, -30)].sort()[0], [b, today].sort()[0]);
  const vals = (n) => Array.from({ length: n }, (_, i) => days[addDays(today, -i)]?.steps).filter(Boolean);
  const v7 = vals(7), v30 = vals(30);
  return `${head("Pasos", "inicio")}${dayStrip()}
  <div class="card stephero">${ring((day.steps || 0) / goal, `<b>${(day.steps || 0).toLocaleString("es-CL")}</b><small class="of">de ${goal.toLocaleString("es-CL")}</small>`, { size: 128, stroke: 11, color: "var(--i-pasos)" })}<div><b class="sh-t">${day.steps ? (day.steps >= goal ? "Meta cumplida ✓" : `Vas en ${Math.floor((day.steps / goal) * 100)} %`) : "Sin anotar"}</b><p class="small muted">${day.steps >= goal ? "Buen día de movimiento." : day.steps ? `Te faltan ${(goal - day.steps).toLocaleString("es-CL")} pasos.` : "Anota los pasos que marca tu celular o reloj."}</p>
  <button class="btn primary" data-a="stepsEdit">${day.steps ? "✎ Editar" : "＋ Anotar"} pasos${S.date === today ? "" : " del " + fmtDate(S.date)}</button></div></div>
  <div class="card stats3"><div><b>${v7.length ? r0(avg(v7)).toLocaleString("es-CL") : "—"}</b><small>Promedio 7 días</small></div><div><b>${v30.length ? r0(avg(v30)).toLocaleString("es-CL") : "—"}</b><small>Promedio 30 días</small></div><div><b>${v30.filter((x) => x >= goal * 0.95).length}</b><small>Días en meta (30 d)</small></div></div>
  ${week7(days, goal, today)}
  ${habitCal("pasos", (k, n) => { const v = days[k]?.steps, col = devCol(v, goal); return `<b class="${col ? "dv" : ""}" style="${col ? `--dc:${col}` : "color:var(--dim)"}" title="${v ? v.toLocaleString("es-CL") + " pasos" : ""}">${n}${v ? `<small>${kfmt(v)}</small>` : ""}</b>`; }, devLegend)}`;
}
async function digestView() {
  const day = await getDay(S.date), today = ymd(), [a, b] = monthSpan("digestion"), days = await getDays(a, [b, today].sort()[0]);
  const reg = Object.entries(days).filter(([, d]) => d.depos != null), tot = sum(reg, ([, d]) => d.depos || 0);
  const w = weekInfo(S.client, today), wd = w.days.filter((d) => d <= today), wk = await getDays(w.first, w.last);
  return `${head("Digestión", "inicio")}${dayStrip()}
  <div class="card"><div class="row between"><span><b>Deposiciones del ${S.date === today ? "día" : fmtDate(S.date)}</b></span><div class="stepper-s"><button data-a="depo" data-n="-1">−</button><b>${day.depos ?? 0}</b><button data-a="depo" data-n="1">+</button></div></div>
  <button class="btn tiny mt" data-a="gutNote">${day.gut ? "Molestias ● (ver)" : "¿Molestias?"}</button>${day.bristol ? ` <span class="badge">Bristol tipo ${day.bristol}</span>` : ""}${day.gut ? `<p class="small mt">${esc(day.gut)}</p>` : ""}</div>
  <div class="card stats3"><div><b>${sum(wd, (d) => wk[d]?.depos || 0)}</b><small>Esta semana</small></div><div><b>${wd.filter((d) => (wk[d]?.depos || 0) > 0).length} de ${wd.length}</b><small>Días con deposición</small></div><div><b>${reg.length ? r1(tot / reg.length).toString().replace(".", ",") : "—"}</b><small>Promedio por día (mes)</small></div></div>
  ${habitCal("digestion", (k, n) => { const v = days[k]?.depos || 0, g = days[k]?.gut; return `<b class="poo ${v ? "has" : ""}" title="${v ? v + " deposición" + (v > 1 ? "es" : "") : ""}">${v ? `<em style="font-size:${v === 1 ? 17 : v === 2 ? 23 : 28}px">💩</em>` : ""}<small>${n}</small>${g ? `<u title="Molestias">•</u>` : ""}</b>`; }, `<div class="legend"><span>💩 1 vez</span><span style="font-size:15px">💩</span><span>2 veces</span><span style="font-size:19px">💩</span><span>3 o más</span><span><u style="color:var(--r);text-decoration:none">•</u> molestias</span></div>`)}`;
}
async function sleepView() {
  const today = ymd(), d = await getDay(S.date), s = d.sleep || {};
  const days = await getDays(addDays(today, -40), today);
  const hrs = (k) => sleepHours(days[k]?.sleep);
  const d30 = Array.from({ length: 30 }, (_, i) => addDays(today, -i)).filter((k) => hrs(k) != null), last30 = d30.map(hrs);
  // v1.140.0 (Joaquín): tocar "Mejor / Peor noche" lleva a ese día (si hay empate, el más reciente)
  const night = (label, k) => k ? `<button class="night" data-a="sleepNight" data-d="${k}"><b>${fmtH(hrs(k))}</b><small>${label} ›</small><small>${fmtDate(k)}</small></button>` : `<div><b>—</b><small>${label}</small></div>`;
  const best = d30.reduce((a, k) => (!a || hrs(k) > hrs(a) ? k : a), null), worst = d30.reduce((a, k) => (!a || hrs(k) < hrs(a) ? k : a), null);
  const own = sleepHours(d.sleep);
  const last7 = Array.from({ length: 7 }, (_, i) => addDays(today, -i)).map(hrs).filter((x) => x != null);
  const q7 = avg(Array.from({ length: 7 }, (_, i) => days[addDays(today, -i)]?.sleep?.quality).filter(Boolean));
  const w = weekInfo(S.client, today);
  const now = parseYmd(S.date), first = new Date(now.getFullYear(), now.getMonth(), 1), nd = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate();
  const off = (first.getDay() + 6) % 7;
  return `${head("Sueño", "progreso")}${dayStrip()}
  <div class="card"><div class="card-t">${duo("sueno")}Noche que terminó el ${fmtDate(S.date)}</div>
  ${S.client.sleepBed || S.client.sleepWake ? `<div class="sideal">${duo("sueno")}<span>Tu horario ideal: <b>${esc(S.client.sleepBed || "—")}</b> → <b>${esc(S.client.sleepWake || "—")}</b>${S.client.sleep ? ` · ${String(S.client.sleep).replace(".", ",")} h` : ""}</span></div>` : ""}
  <div class="grid2" style="margin:0"><label>Me acosté a las<input id="sB" type="time" value="${s.bed || S.client.sleepBed || "23:00"}"></label><label>Desperté a las<input id="sW" type="time" value="${s.wake || S.client.sleepWake || "07:00"}"></label></div>
  <label>${gtxt("Minutos despierto durante la noche")}<input id="sA" type="number" inputmode="numeric" value="${s.awake || ""}" placeholder="0"></label>
  <div class="card-t">Calidad del sueño (1 a 5)</div>${chips("q", [1, 2, 3, 4, 5].map((n) => [n, n]), s.quality || "", "sleepQ")}
  <div class="card-t">¿Tomaste alguna fuente de cafeína después de las 12:00 el día de ayer?</div>${chips("caf", [["1", "Sí", "r"], ["0", "No", "g"]], d.cafPM == null ? "" : d.cafPM ? "1" : "0", "sleepCaf")}
  ${own == null ? "" : `<p class="small${sleepOdd(own) ? '" style="color:var(--y)' : " muted"}">${sleepOdd(own) ? "⚠ " : ""}Quedó registrado: <b>${fmtH(own)}</b> de sueño${sleepOdd(own) ? ". Revisa las horas (a.m. / p.m.)" : ""}</p>`}
  <button class="btn primary big" data-a="sleepSave">Guardar</button></div>
  <div class="card stats3"><div><b>${last7.length ? fmtH(avg(last7)) : "—"}</b><small>Prom. 7 días</small></div><div><b>${last30.length ? fmtH(avg(last30)) : "—"}</b><small>Prom. 30 días</small></div><div><b>${q7 ? r1(q7) + "/5" : "—"}</b><small>Calidad 7 días</small></div>
  ${night("Mejor noche", best)}${night("Peor noche", worst)}<div><b>${r1(sum(w.days.map(hrs).filter((x) => x != null)))} h</b><small>Total semana</small></div></div>
  <div class="card"><div class="card-t">${MONTHS[now.getMonth()]} ${now.getFullYear()} · ${last30.length} noches registradas</div>
  <div class="cal"><span>L</span><span>M</span><span>M</span><span>J</span><span>V</span><span>S</span><span>D</span>${"<i></i>".repeat(off)}${Array.from({ length: nd }, (_, i) => { const k = `${first.getFullYear()}-${pad(first.getMonth() + 1)}-${pad(i + 1)}`, h = hrs(k); return `<b class="${h == null ? "" : "dv"}" style="${h == null ? "background:var(--surf2);color:var(--dim)" : `--dc:${sleepColor(h)}`}" title="${h != null ? fmtH(h) : ""}">${i + 1}</b>`; }).join("")}</div>
  <div class="legend"><span><i style="background:#ef4444"></i>&lt;6 h</span><span><i style="background:#eab308"></i>6–7 h</span><span><i style="background:#22c55e"></i>7–8 h</span><span><i style="background:#3b82f6"></i>8 h o más</span></div></div>`;
}
let sleepQ = null, sleepCaf = null;
// v1.140.0 (Joaquín): una noche de más de 12 h o de menos de 3 h casi siempre es un error al anotar (a.m./p.m.): se pregunta antes de guardar
const sleepOdd = (h) => h > 12 || h < 3;
act("sleepNight", async (el) => { S.date = el.dataset.d; await refresh(); window.scrollTo(0, 0); });
act("sleepCaf", (el) => { sleepCaf = el.dataset.v === "1"; $$('[data-a="sleepCaf"]').forEach((b) => b.classList.toggle("on", b === el)); });
act("sleepQ", (el) => { sleepQ = +el.dataset.v; $$('[data-a="sleepQ"]').forEach((b) => b.classList.toggle("on", b === el)); });
act("sleepSave", async () => {
  const date = S.date, bed = $("#sB").value, wake = $("#sW").value, h = sleepHours({ bed, wake, awake: num($("#sA").value) || 0 });
  if (h != null && sleepOdd(h) && !(await confirmBox(`Con esas horas son ${fmtH(h)} de sueño (de ${bed} a ${wake}), ${h > 12 ? "muchísimo" : "muy poco"} para una noche. Revisa las horas (a.m. / p.m.) y los minutos despierto. ¿Está bien así?`, "Sí, está bien", "Corregir"))) return;
  if (S.date !== date || !$("#sB")) return;
  const d = await getDay(S.date);
  await setDay(S.date, { sleep: { bed: $("#sB").value, wake: $("#sW").value, awake: num($("#sA").value) || 0, quality: sleepQ || d.sleep?.quality || null }, ...(sleepCaf != null ? { cafPM: sleepCaf } : {}) });
  sleepQ = null; sleepCaf = null; toast("Sueño guardado"); refresh();
});

// ---------- Fotos
let photoWeek = null, cmpA = null, cmpB = null;
async function photosView() {
  const w = weekInfo(S.client, ymd());
  const weeks = Array.from({ length: Math.max(1, w.n) }, (_, i) => "S" + pad(i + 1));
  photoWeek = photoWeek || w.key;
  const all = progPhotos(await db.list(P() + "/photos"));
  const cur = all.filter((p) => p.week === photoWeek);
  const withPh = [...new Set(all.map((p) => p.week))].sort();
  cmpA = cmpA || withPh[0] || "S01"; cmpB = cmpB || w.key;
  const opt = (sel) => weeks.slice().reverse().map((k) => `<option ${k === sel ? "selected" : ""} value="${k}">Semana ${+k.slice(1)}${withPh.includes(k) ? " ●" : ""}</option>`).join("");
  const pick = (wk, t) => all.filter((p) => p.week === wk && p.kind === t).sort((a, b) => b.at - a.at)[0];
  return `${head("Fotos", "progreso")}
  <div class="card"><label>Semana de las fotos<select data-a-change="photoWeek">${opt(photoWeek)}</select></label>
  <div class="ptypes">${PHOTO_TYPES.map(([t, l]) => { const ps = cur.filter((p) => p.kind === t).sort((x, y) => y.at - x.at); const inp = `<input type="file" accept="image/*" hidden ${t === "pose" ? "multiple " : ""}data-a-change="photoUp" data-t="${t}">`;
    const top = ps[0] ? `<div class="pph"><img loading="lazy" src="${mediaUrl(ps[0].id || "", ps[0].data)}" data-a="viewPhoto" data-id="${ps[0].id}">${ps.length > 1 ? `<span class="pcount">${ps.length}</span>` : ""}</div>` : `<label class="padd silslot">${bodySvg(t, S.client?.sex)}<b>＋</b>${inp}</label>`;
    return `<div class="pslot">${top}<small>${l}</small></div>`; }).join("")}</div>
  ${(() => { const ps = cur.filter((p) => p.kind === "pose").sort((x, y) => y.at - x.at); return ps.length ? `<div class="card-t" style="margin-top:10px">Pose libre · ${ps.length} foto${ps.length > 1 ? "s" : ""}</div><div class="thumbs big">${ps.map((p) => `<img loading="lazy" src="${mediaUrl(p.id || "", p.data)}" data-a="viewPhoto" data-id="${p.id}">`).join("")}<label class="padd">＋<input type="file" accept="image/*" hidden multiple data-a-change="photoUp" data-t="pose"></label></div>` : ""; })()}
  <p class="muted small">Toca una figura para subir esa foto. En "Pose libre" puedes subir varias.</p>
  <button class="btn ghost block small" data-a="photoGuide">📐 Cómo tomar tus fotos</button></div>
  <div class="card"><div class="card-t">Comparar semanas</div><div class="row gap"><select data-a-change="cmp" data-k="a">${opt(cmpA)}</select><span class="muted">vs</span><select data-a-change="cmp" data-k="b">${opt(cmpB)}</select></div>
  ${PHOTO_TYPES.map(([t, l]) => { const a = pick(cmpA, t), b = pick(cmpB, t); return `<div class="cmp"><div>${a ? `<img loading="lazy" src="${mediaUrl(a.id || "", a.data)}">` : "Sin foto"}</div><div>${b ? `<img loading="lazy" src="${mediaUrl(b.id || "", b.data)}">` : "Sin foto"}</div><small>${l}</small></div>`; }).join("")}</div>`;
}
act("photoWeek", (el) => { photoWeek = el.value; refresh(); });
// v1.73.0: guía con las siluetas de cada toma
act("photoGuide", () => { const sx = S.client?.sex; sheet("Cómo tomar tus fotos", `<div class="silguide">${PHOTO_TYPES.filter(([t]) => t !== "pose").map(([t, l]) => `<div class="silg">${bodySvg(t, sx)}<div><b>${l}</b><p class="small muted">${PHOTO_TIPS[t]}</p></div></div>`).join("")}</div>
  <div class="card-t" style="margin-top:12px">Pose libre</div><p class="small muted" style="margin:2px 0 8px">${PHOTO_TIPS.pose}</p>
  <div class="silposes">${POSES.map((p) => `<div class="silp">${poseSvg(p.id, sx)}<b>${p.name}</b><small class="muted">${p.tip}</small></div>`).join("")}</div>
  <div class="card-t" style="margin-top:12px">Para poder comparar semana a semana</div>
  <ul class="small silul"><li>Mismo lugar, misma luz y misma hora (idealmente en ayunas, después de ir al baño).</li><li>Cámara a la altura del ombligo, a unos 2 metros, con el cuerpo completo en la foto.</li><li>Usa el temporizador o pídele a alguien que te la saque (mejor que en el espejo).</li><li>Ropa parecida todas las semanas, que deje ver la forma del cuerpo.</li><li>Postura relajada: sin apretar ni meter la guata (salvo en las poses).</li></ul>`); });
act("cmp", (el) => { el.dataset.k === "a" ? (cmpA = el.value) : (cmpB = el.value); refresh(); });
act("photoUp", async (el) => {
  const files = [...el.files]; if (!files.length) return; toast(files.length > 1 ? `Procesando ${files.length} fotos…` : "Procesando la foto…");
  let n = 0;
  for (const f of files) {
    let data; try { data = await compressImage(f, 1000, 0.72); } catch (e) { toast(e.message || "No se pudo leer la foto", 6000); continue; }
    await db.set(`${P()}/photos/${uid()}`, { kind: el.dataset.t, week: photoWeek, date: ymd(), data, at: Date.now() + n++ });
  }
  el.value = "";
  if (n) toast(navigator.onLine ? (n > 1 ? `${n} fotos guardadas ✓` : "Foto guardada ✓") : "Guardado: se sube al volver la señal"); refresh();
});


// ---------- Medidas
// Medidas en pausa (pedido de Joaquín, 22-nov): va a grabar videos de cómo medirse. Mientras, el cliente ve "Próximamente"
// y no puede abrir la guía "Cómo medir". Para reactivarlas: MEASURES_SOON = false.
const MEASURES_SOON = true;
async function measuresView() {
  if (MEASURES_SOON) return `${head("Medidas", "progreso")}<div class="card center soon"><div class="card-t">Próximamente</div><p class="small muted">Muy pronto vas a poder registrar tus medidas aquí, con videos que te muestran cómo medir cada zona.</p></div>`;
  const all = (await db.list(P() + "/measures")).sort((a, b) => b.id.localeCompare(a.id));
  const last = all[0];
  return `${head("Medidas", "progreso")}
  <div class="card"><div class="row between"><div class="card-t">Nueva medición · ${fmtDate(ymd())}</div><button class="btn tiny" data-a="measureGuide">¿Cómo medir?</button></div>
  <p class="muted small">Cada 4 semanas, en centímetros.${last ? ` Última: ${fmtDate(last.id)}.` : ""}</p>
  <div class="grid2">${MEASURE_ZONES.map(([k, l]) => `<label>${l}<input data-z="${k}" type="text" step="0.1" inputmode="decimal" placeholder="${last?.[k] ?? ""}"></label>`).join("")}</div>
  <button class="btn primary big" data-a="measureSave">Guardar medición</button></div>
  ${all.length ? `<div class="card scroll-x"><table class="tbl"><tr><th>Zona</th>${all.slice(0, 6).map((m) => `<th>${fmtDate(m.id)}</th>`).join("")}</tr>${MEASURE_ZONES.map(([k, l]) => `<tr><td>${l}</td>${all.slice(0, 6).map((m) => `<td>${m[k] ?? "—"}</td>`).join("")}</tr>`).join("")}</table></div>` : ""}`;
}
act("measureGuide", () => MEASURES_SOON ? null : sheet("Cómo medir", `<ol class="guide"><li>Usa una cinta métrica flexible.</li><li>Mide sobre la piel, de pie y relajado, sin contraer.</li><li>La cinta firme pero sin apretar ni hundir la piel.</li><li><b>El cero siempre debe quedar bajo la cinta.</b></li><li>Mide dos veces cada zona y anota el promedio.</li><li>Mide siempre a la misma hora, idealmente en ayunas.</li></ol>
  ${MEASURE_ZONES.map(([, l, h]) => `<div class="li"><b>${l}:</b> ${h}</div>`).join("")}`));
act("measureSave", async () => {
  const data = {}; $$("[data-z]").forEach((i) => { const v = num(i.value); if (v != null) data[i.dataset.z] = v; });
  if (!Object.keys(data).length) return toast("Anota al menos una medida");
  await db.set(`${P()}/measures/${ymd()}`, data); toast("Medición guardada"); refresh();
});


// ================================================================ MÁS
async function more() {
  return `${head("Más")}<div class="list">
  ${has("macro_guide") ? `<a href="#calc"><span>Mi calculadora de macros</span>${I.chev}</a>` : has("plan_menus") || has("plan_pdf") || has("plan_pauta") ? `<a href="#plan"><span>Mi plan de alimentación</span>${I.chev}</a>` : ""}${has("checkin") ? `<a href="#checkin"><span>Check-in semanal</span>${I.chev}</a>` : ""}${has("guides") ? `<a href="#guias"><span>Guías</span>${I.chev}</a>` : ""}${has("equipment") ? `<a href="#equipo"><span>Mi equipamiento</span>${I.chev}</a>` : ""}
  <a href="#info"><span>Información personal</span>${I.chev}</a><a href="#ajustes"><span>Ajustes</span>${I.chev}</a><a data-a="obOpen"><span>Bienvenida a IMA<small>Cómo funciona la app</small></span>${I.chev}</a><a data-a="helpAll"><span>Cómo usar IMA<small>Guías paso a paso de cada sección</small></span>${I.chev}</a>
  ${S.role === "coach" ? `<a data-a="asCoach"><span><b>Volver al panel de coach</b></span>${I.chev}</a>` : ""}${(await coachVideos()).length ? `<a href="#videos"><span>Videos de tu coach</span>${I.chev}</a>` : ""}<a data-a="logout"><span class="red">Cerrar sesión</span></a></div>
  <p class="muted small center">${navigator.onLine ? "Conectado · todo sincronizado" : "Sin conexión · tus datos se guardan y se suben al volver la señal"}${DEMO ? " · MODO DEMO" : ""}</p>`;
}
async function planView() {
  if (has("macro_guide")) return calcView();
  const p = has("plan_pdf") ? S.client.plan || {} : {}, opts = has("plan_menus") ? menusHtml(S.client, await getDay(S.date), S.date === ymd() ? "hoy" : `el ${fmtDate(S.date, true)}`) : "";
  const st = S.client.stage, aj = adjTxt(st?.adj);
  return `${head("Mi plan de alimentación", "mas")}${aj ? `<div class="card fbmini"><div class="card-t">Etapa: ${esc(st.phase)} · semanas ${st.from}–${st.to}</div><div class="small">Tu plan ya viene ajustado para esta etapa: <b>${esc(aj)}</b> porciones al día. Los gramos de abajo ya incluyen el cambio.</div>${st.note ? `<div class="muted small mt">${esc(st.note)}</div>` : ""}</div>` : ""}${opts}
  ${p.pdfUrl || p.notes || !opts ? `<div class="card">${p.pdfUrl ? `<a class="btn ${opts ? "" : "primary"} big block" target="_blank" href="${esc(p.pdfUrl)}">Abrir mi plan (PDF)</a>` : opts ? "" : `<p class="muted">Tu coach aún no sube tu plan.</p>`}
  ${p.notes ? `<div class="pre">${esc(p.notes)}</div>` : ""}</div>` : ""}
  ${has("plan_pauta") && S.client.pauta ? `<details class="card"><summary class="card-t">Porciones por día</summary>${legPauta(S.client) ? `<div class="li row between muted small"><span>Grupo</span><span>Normal · Con legumbres</span></div>` : ""}${Object.keys(GROUPS).filter((g) => +S.client.pauta[g] > 0 || +legPauta(S.client)?.[g] > 0).map((g) => `<div class="li row between"><span>${esc(g)}</span><b>${S.client.pauta[g] ?? 0}${legPauta(S.client) ? ` · ${legPauta(S.client)[g] ?? 0}` : ""}</b></div>`).join("")}</details>` : ""}
  ${has("plan_pauta") && !(S.client.menus || []).length ? legHtml(S.client) : ""}`;
}

// ---------- Retro de tu coach a un entrenamiento (v1.47): tarjeta en el inicio hasta que la abre
async function sretroCard() {
  const [rs, ss] = await Promise.all([db.list(`${P()}/sretros`).catch(() => []), getSessions(S.cid).catch(() => [])]);
  return rs.filter((r) => r.text && !r.seen).map((r) => { const s = ss.find((x) => x.id === r.id); return s ? `<a class="card fbmini" href="#resumen/${esc(r.id)}"><div class="card-t">💬 Tu coach comentó tu entrenamiento</div><div class="small"><b>${esc(s.routineName)}</b> · ${fmtDate(s.date, true)} · toca para verlo</div></a>` : ""; }).join("");
}
// ---------- Videos que te manda tu coach (fuera de la retro semanal): aparecen en el inicio hasta que los ves; todos quedan en Más
const coachVideos = async () => (await db.list(`${P()}/videos`).catch(() => [])).sort((a, b) => (b.at || 0) - (a.at || 0));
async function coachVideosCard() {
  const v = (await coachVideos()).filter((x) => !x.seen); if (!v.length) return "";
  return v.map((x) => `<a class="card fbmini" data-a="cvOpen" data-id="${esc(x.id)}"><div class="card-t">🎥 Tu coach te mandó un video</div><div class="small"><b>${esc(x.title || "Video de tu coach")}</b>${x.secs ? ` · ${Math.floor(x.secs / 60)}:${String(x.secs % 60).padStart(2, "0")}` : ""} · toca para verlo</div></a>`).join("");
}
async function videosView() {
  const v = await coachVideos();
  return `${head("Videos de tu coach", "mas")}<div class="list">${v.map((x) => `<a data-a="cvOpen" data-id="${esc(x.id)}"><span>${esc(x.title || "Video de tu coach")}<small>${fmtDate(ymd(new Date(x.at)))}${x.seen ? "" : " · nuevo"}</small></span>${I.chev}</a>`).join("") || `<p class="muted pad">Aún no tienes videos.</p>`}</div>`;
}
act("cvOpen", async (el) => {
  const x = (await coachVideos()).find((y) => y.id === el.dataset.id); if (!x) return;
  const { speedPlayer } = await import("./player.js"); // con CONFIG.driveKey se ve con el reproductor propio (velocidad 1x–2x)
  sheet(x.title || "Video de tu coach", `${speedPlayer(x.url)}<a class="btn block mt" target="_blank" href="${esc(x.url)}">Abrir en Drive</a>`, { wide: true });
  if (!x.seen && !S.preview) { await db.set(`${P()}/videos/${x.id}`, { seen: true, seenAt: Date.now() }); }
});
// ---------- Calculadora de macros (solo entrenamiento): la maneja el cliente y sus metas salen de aquí
// Guarda en clients/{id}/settings/calc: datos, nivel de actividad, objetivo, g/kg de proteína y grasa, y el resultado.
let CALC = null;
const lastKg = async () => { const dd = await getDays(addDays(ymd(), -45), ymd()); return Object.keys(dd).sort().map((k) => weightCorr(dd[k])).filter(Boolean).pop() || null; };
const calcRanges = (c) => ({ prot: (c.ranges?.prot || DEFAULT_RANGES.prot).map(Number), fat: (c.ranges?.fat || DEFAULT_RANGES.fat).map(Number) });
function calcHomeCard(c) {
  const sc = c.selfCalc;
  if (!sc?.kcal) return `<a class="card calccta" href="#calc"><div class="card-t">${I.fire}Calcula tus calorías y macros</div><p class="small">Tu asesoría no tiene plan de alimentación cerrado: con tus datos (peso, estatura, edad y actividad) calculas tus requerimientos, eliges tu objetivo y repartes tus macros. Tus metas del día salen de ahí.</p><span class="btn primary small">Empezar</span></a>`;
  const kg = c.lastKg, d = kg && sc.kg ? Math.round((kg - sc.kg) * 10) / 10 : 0;
  return Math.abs(d) >= 2 ? `<a class="card fbmini" href="#calc"><div class="card-t">${I.info}Tu peso cambió ${d > 0 ? "+" : ""}${String(d).replace(".", ",")} kg desde tu cálculo</div><div class="small muted">Toca para recalcular tus macros con tu peso actual.</div></a>` : "";
}
async function calcView() {
  const c = S.client, sv = c.selfCalc || {}, R = calcRanges(c), kg = (await lastKg()) || +sv.kg || +c.weightStart || "";
  if (!CALC || CALC.cid !== S.cid) CALC = { cid: S.cid, sex: sv.sex || c.sex || "", birth: sv.birth || "", height: sv.height || "", kg: kg || "", act: sv.act || 1.375, goal: sv.goal || "mant", protKg: +sv.protKg || R.prot[0], fatKg: +sv.fatKg || R.fat[0] }; // nacimiento y estatura los llena él (los de la ficha son aproximados)
  if (kg && !CALC.touchedKg) CALC.kg = kg;
  return `${head("Mi calculadora de macros", "inicio")}
  <div class="card"><p class="small">Tu asesoría es de <b>entrenamiento</b>: no tienes un plan de alimentación cerrado. Aquí calculas cuánto comer según tus datos y tu objetivo, y repartes tus macros dentro de los rangos que te sugiere tu coach. Lo que guardes pasa a ser tu meta diaria en el inicio y en Comida.</p></div>
  <div id="calcBox">${calcHtml()}</div>
  ${c.plan?.notes ? `<div class="card"><div class="card-t">Indicaciones de tu coach</div><div class="pre">${esc(c.plan.notes)}</div></div>` : ""}`;
}
function calcHtml() {
  const x = CALC, c = S.client, R = calcRanges(c), r = selfCalc(x), sv = c.selfCalc, f1 = (v) => String(Math.round(v * 10) / 10).replace(".", ",");
  const step = (k, rg) => `<span class="cstep"><button class="btn tiny" data-a="calcStep" data-k="${k}" data-n="-1" ${x[k] <= rg[0] + 1e-9 ? "disabled" : ""}>◀</button><b>${f1(x[k])}</b><small>g/kg</small><button class="btn tiny" data-a="calcStep" data-k="${k}" data-n="1" ${x[k] >= rg[1] - 1e-9 ? "disabled" : ""}>▶</button></span>`;
  const dirty = !sv || ["sex", "birth", "height", "act", "goal", "protKg", "fatKg"].some((k) => String(sv[k] ?? "") !== String(x[k] ?? "")) || Math.abs((+sv.kg || 0) - (+x.kg || 0)) >= 0.1;
  return `<div class="card"><div class="card-t">1 · Tus datos</div><div class="grid2">
    <label>Sexo<select data-a-change="calcF" data-k="sex"><option value="">—</option><option value="M" ${x.sex === "M" ? "selected" : ""}>Hombre</option><option value="F" ${x.sex === "F" ? "selected" : ""}>Mujer</option></select></label>
    <label>Fecha de nacimiento${r.age ? ` · ${r.age} años` : ""}<input type="date" value="${esc(x.birth)}" data-a-change="calcF" data-k="birth"></label>
    <label>Estatura (cm)<input type="text" inputmode="decimal" value="${esc(x.height)}" data-a-change="calcF" data-k="height"></label>
    <label>Peso (kg)<input type="text" inputmode="decimal" step="0.1" value="${esc(x.kg)}" data-a-change="calcF" data-k="kg"><small class="muted">Se llena con tu último pesaje</small></label></div>
    <label>Nivel de actividad<select data-a-change="calcF" data-k="act">${ACT_LEVELS.map(([v, l, d]) => `<option value="${v}" ${+x.act === v ? "selected" : ""}>${l} · ${d}</option>`).join("")}</select></label></div>
  ${r.miss ? `<div class="card"><p class="muted">Para calcular falta: <b>${r.miss.join(", ")}</b>.</p></div>` : `
  <div class="card"><div class="card-t">2 · Tu objetivo</div><p class="muted small">Tu mantención (lo que gastas en un día normal) es de <b>${r.maint.toLocaleString("es-CL")} kcal</b>. Elige qué quieres hacer:</p>
    <div class="cgoals">${SELF_GOALS.map(([k, l, pct, d]) => `<button class="cgoal ${x.goal === k ? "on" : ""}" data-a="calcGoal" data-k="${k}"><b>${l}</b><span>${pct ? (pct > 0 ? "+" : "−") + Math.abs(pct) + " %" : "0 %"} · ${r.byGoal.find((g) => g[0] === k)[1].toLocaleString("es-CL")} kcal</span><small>${d}</small></button>`).join("")}</div>
    <p class="muted small">Para algo más agresivo que esto, conversémoslo antes.</p></div>
  <div class="card"><div class="card-t">3 · Tus macros · ${r.kcal.toLocaleString("es-CL")} kcal</div>
    <div class="cmac"><span class="cl" style="color:var(--g)">Proteína</span>${step("protKg", R.prot)}<span class="cv"><b>${r.prot} g</b><small>${r.pct.prot} % kcal</small></span></div>
    <p class="muted small">Sugerido: ${f1(R.prot[0])} a ${f1(R.prot[1])} g por kg de peso</p>
    <div class="cmac"><span class="cl" style="color:var(--b)">Grasas</span>${step("fatKg", R.fat)}<span class="cv"><b>${r.fat} g</b><small>${r.pct.fat} % kcal</small></span></div>
    <p class="muted small">Sugerido: ${f1(R.fat[0])} a ${f1(R.fat[1])} g por kg de peso</p>
    <div class="cmac"><span class="cl" style="color:var(--y)">Carbohidratos</span><span class="cstep"><b>${f1(r.choKg)}</b><small>g/kg</small></span><span class="cv"><b>${r.cho} g</b><small>${r.pct.cho} % kcal</small></span></div>
    <p class="muted small">El resto de las calorías. <b>Prioriza la mayor cantidad posible de carbohidratos</b>: son tu combustible para entrenar. Por eso conviene dejar proteína y grasas cerca del mínimo sugerido.</p>
    <div class="cbar"><i style="width:${r.pct.prot}%;background:var(--g)"></i><i style="width:${r.pct.fat}%;background:var(--b)"></i><i style="width:${Math.max(0, 100 - r.pct.prot - r.pct.fat)}%;background:var(--y)"></i></div>
    ${r.cho < (+x.kg || 0) * 2 ? `<p class="small red">Te quedan pocos carbohidratos (${f1(r.choKg)} g/kg): baja la proteína o las grasas.</p>` : ""}
    <button class="btn primary big mt" data-a="calcSave" ${dirty ? "" : "disabled"}>${sv ? (dirty ? "Guardar como mis metas" : "Guardado ✓ · son tus metas actuales") : "Guardar como mis metas"}</button>
    ${sv?.at ? `<p class="muted small center">Último cálculo: ${fmtDate(ymd(new Date(sv.at)))} con ${f1(+sv.kg)} kg</p>` : ""}</div>`}`;
}
const calcDraw = () => { const b = $("#calcBox"); if (b) b.innerHTML = calcHtml(); };
act("calcF", (el) => { const k = el.dataset.k; CALC[k] = ["height", "kg", "act"].includes(k) ? (el.value === "" ? "" : num(el.value)) : el.value; if (k === "kg") CALC.touchedKg = true; calcDraw(); });
act("calcGoal", (el) => { CALC.goal = el.dataset.k; calcDraw(); });
act("calcStep", (el) => { const k = el.dataset.k, R = calcRanges(S.client)[k === "protKg" ? "prot" : "fat"]; CALC[k] = Math.round(Math.min(R[1], Math.max(R[0], CALC[k] + 0.1 * +el.dataset.n)) * 10) / 10; calcDraw(); });
act("calcSave", async () => {
  const x = CALC, r = selfCalc(x); if (r.miss) return toast("Faltan datos");
  const data = { sex: x.sex, birth: x.birth, height: +x.height, kg: +x.kg, act: +x.act, goal: x.goal, goalName: r.goal[1], protKg: x.protKg, fatKg: x.fatKg, maint: r.maint, kcal: r.kcal, prot: r.prot, fat: r.fat, cho: r.cho, at: Date.now() };
  await db.set(`${P()}/settings/calc`, data); S.raw.selfCalc = data; CALC.touchedKg = false;
  toast("Listo: estas son tus metas diarias ✓"); refresh();
});
// Solo entrenamiento: sin plan de alimentación, con una guía de macros en rangos según su peso
async function macroGuideView() {
  const days = await getDays(addDays(ymd(), -30), ymd()), kg = Object.keys(days).sort().map((k) => days[k].weight).filter(Boolean).pop() || S.client.weightStart;
  const g = macroGuide(S.client, kg), c = S.client;
  const row = (l, k, unit, col) => `<div class="mg"><span class="mg-l" style="color:${col}">${l}</span><span class="mg-r"><b>${g[k][0]}–${g[k][1]} ${unit}</b>${k !== "kcal" ? `<small>${g.R[k][0]}–${g.R[k][1]} g por kg</small>` : ""}</span></div>`;
  return `${head("Mi guía de macros", "mas")}
  <div class="card"><p class="small">Tu asesoría es de <b>entrenamiento</b>, así que no tienes un plan de alimentación cerrado: tienes <b>rangos</b> para guiarte. Registra lo que comes en <b>Comida</b> y trata de quedar dentro de ellos, sobre todo en proteína.</p></div>
  ${g ? `<div class="card"><div class="card-t">Para tu peso actual · ${r1(g.w)} kg</div>${row("Proteína", "prot", "g", "var(--g)")}${row("Carbohidratos", "cho", "g", "var(--y)")}${row("Grasas", "fat", "g", "var(--b)")}${row("Calorías", "kcal", "kcal", "var(--r)")}
  <p class="muted small mt">Tu meta diaria en el inicio es ${(c.kcal || 0).toLocaleString("es-CL")} kcal · P ${c.prot} · C ${c.cho} · G ${c.fat}. Los rangos se ajustan solos cuando registras tu peso.</p></div>` : `<div class="card"><p class="muted">Registra tu peso para calcular tus rangos.</p></div>`}
  ${c.plan?.notes ? `<div class="card"><div class="card-t">Indicaciones de tu coach</div><div class="pre">${esc(c.plan.notes)}</div></div>` : ""}`;
}

// ---------- Check-in semanal (igual al de la planilla)
let CI = {}, hasPlan = true, CIK = "";
let ciT = null; const ciDraft = () => { clearTimeout(ciT); ciT = setTimeout(() => { if (CIK) LS.set(CIK, JSON.stringify(CI)); }, 400); };
// Resumen del sueño de la semana (de los registros diarios): horas promedio, calidad y cafeína después de las 12
function sleepSum(days) {
  const v = Object.values(days), hs = v.map((d) => sleepHours(d.sleep)).filter((x) => x != null), qs = v.map((d) => d.sleep?.quality).filter(Boolean), cf = v.filter((d) => d.cafPM === true || d.cafPM === 1).length, cfn = v.filter((d) => d.cafPM != null).length;
  if (!hs.length && !qs.length && !cfn) return `<div class="note small">Esta semana no registraste tu sueño en la app.</div>`;
  const fh = (h) => `${Math.floor(h)} h ${String(Math.round((h % 1) * 60)).padStart(2, "0")} min`;
  return `<div class="ci-sleep"><div><small>Sueño promedio</small><b>${hs.length ? fh(avg(hs)) : "—"}</b><small>${hs.length} noche${hs.length === 1 ? "" : "s"} registradas</small></div><div><small>Calidad</small><b>${qs.length ? r1(avg(qs)).toString().replace(".", ",") + " / 5" : "—"}</b></div><div><small>Cafeína después de las 12</small><b>${cfn ? `${cf} de 7 días` : "—"}</b></div></div>`;
}
// v1.81.2 (5-dic, check-ins que "no llegaron"): semana elegida (CIW), check-in atrasado de semanas anteriores (#checkin/S01)
// y envío confirmado con el servidor (si no hay señal queda en el celular y se reenvía solo al abrir la app: ciOutbox).
let CIW = null;
const weekByKey = (c, key) => { const n = +String(key || "").replace(/\D/g, ""); if (!n || !c.startDate) return null; const w = weekInfo(c, addDays(c.startDate, (n - 1) * 7)); return w.key === key ? w : null; };
// v1.81.4: el check-in que corresponde pedir hoy: el abierto; si no hay uno abierto, el último cuya ventana ya pasó (pendiente hasta que se abra el siguiente)
// v1.99.1: el atrasado se puede responder hasta 3 días después de su día de check-in (ciDeadline); después ya no se pide.
function ciTarget(c, cw = ciWeek(c), t = ymd()) {
  if (cw.open) return cw.w.n >= 1 ? { w: cw.w, late: false } : null;
  const w = cw.w.last < t ? cw.w : weekInfo(c, addDays(cw.w.first, -7)), from = appStart(c);
  if (w.n < 1 || (from && w.last < from) || ciSkip(c, w) || t > ciDeadline(c, w)) return null;
  return { w, late: true };
}
// ¿Hay un borrador con al menos una respuesta para esa semana?
const ciDraftHas = (key) => { try { const d = JSON.parse(LS.get(`ima-ci-draft-${S.cid}-${key}`) || "null"); return !!d && Object.values(d).some((v) => (Array.isArray(v) ? v.length : v !== "" && v != null)); } catch { return false; } };
// Semanas anteriores (hasta 3) cuyo check-in no está en el servidor
async function ciMissing(c, w) {
  const out = [], from = appStart(c);
  for (let i = 1; i <= 3; i++) { const pw = weekInfo(c, addDays(w.first, -7 * i)); if (pw.n < 1 || (from && pw.last < from) || ciSkip(c, pw)) break; if (!(await db.get(`${P()}/checkins/${pw.key}`))) out.push(pw); }
  return out;
}
// ---------- v1.82.0 (Joaquín): antes del check-in, revisar los días con registros muy bajos o sin registrar.
// Comida < 60 % de la meta de kcal (o sin registro), agua < 50 % (o sin registro), sin pasos, sin sueño, cardio sugerido sin anotar.
// Respuestas en day.rev: "ok" = está bien así · "no" = no se acuerda → ese dato no cuenta en los promedios del coach.
function ciRevItems(w, days) {
  const c = S.client, today = ymd(), from = appStart(c) || w.first, out = [], cdays = (c.cardio?.days || []).map(Number), slLow = sleepLow(sleepReg(days, w, [w.first, from].sort().pop()));
  for (const d of w.days.filter((x) => x >= from && x < today)) {
    const x = days[d] || {}, rv = x.rev || {}, it = [];
    if (has("food_log")) { const ate = Object.values(x.meals || {}).some((m) => m.length), k = dayTotals(x).kcal, g = +c.kcal || 0;
      if (!ate) it.push({ k: "food", t: "No registraste lo que comiste", fix: "Anotarlo ahora", noOk: true });
      else if (g && k < g * 0.6) it.push({ k: "food", t: `Registraste solo <b>${Math.round(k).toLocaleString("es-CL")} kcal</b> (tu meta es ${g.toLocaleString("es-CL")})`, fix: "Me faltó anotar algo", ok: "Comí eso, está bien" }); }
    const wt = sum(x.water || [], (y) => y.ml), wg = c.water || 2500;
    if (wt < wg * 0.5) it.push({ k: "water", t: wt ? `Agua: <b>${wt.toLocaleString("es-CL")} ml</b> de ${wg.toLocaleString("es-CL")}` : "No registraste el agua", fix: "Agregar agua", ok: wt ? "Tomé eso, está bien" : null });
    if (x.steps == null) it.push({ k: "steps", t: "No registraste tus pasos", fix: "Anotar pasos" });
    if (!slLow && !x.sleep?.bed) it.push({ k: "sleep", t: "No registraste cómo dormiste", fix: "Anotar sueño" });
    if (+c.cardio?.perWeek && cdays.includes(new Date(d + "T12:00").getDay()) && !(x.cardio || []).length) it.push({ k: "cardio", t: "Tenías cardio sugerido y no está anotado", fix: "Lo hice: anotarlo", ok: "No lo hice", noOk: true });
    if (it.length) out.push({ d, items: it.map((i) => ({ ...i, v: rv[i.k] })) });
  }
  return out;
}
function ciRevHtml(R) {
  if (!R.length) return "";
  const pend = R.reduce((t, r) => t + r.items.filter((i) => !i.v).length, 0);
  return `<div class="ci-sec ci-open ci-rev"><h3>Antes de enviar: revisa tu semana</h3>
    <p class="muted small">${pend ? "En estos días falta algo o quedó muy bajo. Si te faltó anotar y sabes qué fue, complétalo; si no te acuerdas, márcalo y ese día no contará en tu promedio." : "✓ Revisaste todo. ¡Gracias!"}</p>
    ${R.map((r) => `<div class="rev-day"><b>${fmtDate(r.d, true)}</b>${r.items.map((i) => i.v ? `<div class="rev-it done"><span>${i.t}</span><span class="small ${i.v === "no" ? "muted" : "g"}">${i.v === "no" ? "No cuenta en el promedio" : "✓ Está bien así"} <button class="btn tiny ghost" data-a="ciRev" data-d="${r.d}" data-k="${i.k}" data-v="">Cambiar</button></span></div>`
      : `<div class="rev-it"><span>${i.t}</span><div class="row gap wrap"><button class="btn tiny primary" data-a="ciRevFix" data-d="${r.d}" data-k="${i.k}">${i.fix}</button>${i.ok ? `<button class="btn tiny" data-a="ciRev" data-d="${r.d}" data-k="${i.k}" data-v="ok">${i.ok}</button>` : ""}${i.noOk ? "" : `<button class="btn tiny ghost" data-a="ciRev" data-d="${r.d}" data-k="${i.k}" data-v="no">No me acuerdo</button>`}${i.k === "food" && i.noOk ? `<button class="btn tiny ghost" data-a="ciRev" data-d="${r.d}" data-k="food" data-v="no">No me acuerdo</button>` : ""}</div></div>`).join("")}</div>`).join("")}</div>`;
}
const ciKeep = () => { clearTimeout(ciT); if (CIK) LS.set(CIK, JSON.stringify(CI)); };
act("ciRev", async (el) => {
  const d = el.dataset.d, day = await getDay(d), rev = { ...(day.rev || {}) }; if (el.dataset.v) rev[el.dataset.k] = el.dataset.v; else delete rev[el.dataset.k];
  const extra = el.dataset.k === "food" && el.dataset.v === "ok" ? { foodOk: true } : {};
  await setDay(d, { rev, ...extra }); ciKeep(); refresh();
});
act("ciRevFix", async (el) => {
  const d = el.dataset.d, k = el.dataset.k, day = await getDay(d); ciKeep();
  const back = () => toast("Cuando termines, vuelve a Más → Check-in: lo que respondiste quedó guardado.", 5000);
  if (k === "food") { S.date = d; go("comida"); return back(); }
  if (k === "sleep") { S.date = d; go("sueno"); return back(); }
  if (k === "water") { const v = num(await promptBox(`¿Cuánta agua te faltó anotar el ${fmtDate(d)}? (ml)`, "")); if (!v) return; await setDay(d, { water: [...(day.water || []), { ml: v, t: "—" }] }); toast("Agua agregada"); return refresh(); }
  if (k === "steps") { const v = num(await promptBox(`¿Cuántos pasos hiciste el ${fmtDate(d)}?`, "")); if (!v) return; await setDay(d, { steps: v }); toast("Pasos anotados"); return refresh(); }
  if (k === "cardio") { const C = S.client.cardio || {}, v = num(await promptBox(`¿Cuántos minutos de cardio hiciste el ${fmtDate(d)}?`, C.minutes || "")); if (!v) return; await setDay(d, { cardio: [...(day.cardio || []), { type: C.type || "Cardio", min: v, int: C.intensity || "Moderada", t: "—" }] }); toast("Cardio anotado"); return refresh(); }
});
// v1.83.0: noches con sueño registrado en lo que va de la semana. Si son menos de la mitad → explicar por qué importa y preguntar su sueño de la semana
function sleepReg(days, w, d0) { const L = w.days.filter((d) => d >= d0 && d <= ymd()); return { n: L.filter((d) => sleepHours(days[d]?.sleep) != null).length, of: L.length }; }
const sleepLow = (r) => r.of > 0 && r.n < r.of / 2;
function sleepBlock(days, w, d0, nDays, q) {
  const r = sleepReg(days, w, d0); if (!sleepLow(r)) return sleepSum(days);
  return `${r.n ? sleepSum(days) : ""}<div class="sleepask"><b>😴 ${r.n ? `Esta semana registraste tu sueño solo ${r.n} de ${r.of} noches` : "Esta semana no registraste tu sueño"}</b>
    <p class="small">El sueño es una de las cosas que más influye en tus resultados: en tu energía y rendimiento al entrenar, en tu recuperación entre sesiones, en el hambre y los antojos del día siguiente, y hasta en cómo se mueve tu peso. Si no lo registras, me falta una parte importante para entender tu semana y ajustar tu plan.</p>
    <p class="small"><b>Te cuesta menos de 30 segundos al despertar:</b> en el inicio, toca <b>Sueño</b> y anota a qué hora te dormiste y despertaste.</p>
    <p class="small muted">Por esta semana, cuéntame cómo dormiste en general:</p></div>
    ${SLEEP_Q.map(q).join("")}`;
}
// v1.99.0 (Joaquín): lo que la app ya registró NO se vuelve a preguntar en el check-in; se le muestra al cliente
// "según lo que registraste" y abajo un campo para acotar (por si se le pasó anotar algo).
const SV5 = [["fuerza", "Fuerza"], ["energia", "Energía"], ["doms", "DOMS"], ["general", "General"]];
function ciEntReg(ses) {
  if (!ses.length) return `<div class="note small">Esta semana no hay entrenamientos terminados en la app.</div>`;
  return `<div class="ci-reg"><b class="small">Según lo que anotaste al terminar cada sesión</b>${ses.map((s) => { const sv = s.survey || {}, nums = [sv.intensidad ?? sv.dureza ? `Intensidad ${sv.intensidad ?? sv.dureza}/10` : "", ...SV5.filter(([k]) => sv[k] != null).map(([k, l]) => `${l} ${sv[k]}/5`)].filter(Boolean);
    const art = sv.articular === "si" ? ` · <span class="r">Molestia articular${sv.articularDet ? ": " + esc(sv.articularDet) : ""}</span>` : sv.articular === "no" ? " · sin molestias articulares" : "";
    return `<div class="ci-regrow"><span>${fmtDate(s.date)} · ${esc(s.routineName || "Sesión")}${s.otherGym ? " 🏋️" : ""}</span><small>${nums.length ? nums.join(" · ") : '<span class="y">Sin encuesta</span>'}${art}</small></div>`; }).join("")}</div>`;
}
function ciDigReg(w, days, d0) {
  // v1.99.2 (Joaquín): en horizontal — fila de días, abajo deposiciones y abajo si hubo molestias (y cuáles, debajo de la tabla)
  const t = ymd(), ds = w.days.filter((d) => d >= d0); if (!ds.length) return "";
  const cell = (d, f) => `<td class="${d > t ? "fut" : ""}">${d > t ? "" : f(days[d] || {})}</td>`;
  const mol = ds.filter((d) => d <= t && days[d]?.gut);
  return `<div class="ci-reg"><b class="small">Según tus registros diarios</b><div class="scroll-x"><table class="ci-dig"><tr><th></th>${ds.map((d) => { const [a, b] = fmtDate(d).split(" "); return `<th>${a}<small>${b}</small></th>`; }).join("")}</tr>
    <tr><td class="lbl">Deposiciones</td>${ds.map((d) => cell(d, (x) => (x.depos != null ? `<b>${x.depos}</b>` : '<span class="y">—</span>'))).join("")}</tr>
    <tr><td class="lbl">Molestias</td>${ds.map((d) => cell(d, (x) => (x.gut ? '<span class="r">Sí</span>' : x.depos != null ? '<span class="muted">No</span>' : '<span class="y">—</span>'))).join("")}</tr></table></div>
    ${mol.length ? `<div class="ci-mol">${mol.map((d) => `<div><b>${fmtDate(d)}:</b> ${esc(days[d].gut)}</div>`).join("")}</div>` : ""}
    <small class="muted">— = sin registro ese día</small></div>`;
}
function ciSleepCmp(days, pdays) {
  const h = (dd) => avg(Object.values(dd || {}).map((d) => sleepHours(d.sleep)).filter((x) => x != null)), a = h(days), b = h(pdays);
  if (a == null || b == null) return "";
  const dm = Math.round((a - b) * 60), fh = (x) => `${Math.floor(x)} h ${String(Math.round((x % 1) * 60)).padStart(2, "0")} min`;
  return `<div class="note small">Semana anterior: ${fh(b)} de promedio → esta semana ${Math.abs(dm) < 10 ? "dormiste más o menos lo mismo" : `dormiste <b>${Math.abs(dm)} min ${dm > 0 ? "más" : "menos"}</b> por noche`}.</div>`;
}
let CIFI = null;
async function checkinView(key) {
  // v1.99.1: entrando sin semana (desde Más), si tiene uno atrasado sin enviar dentro del plazo, se abre ese
  if (!key) { const t = ciTarget(S.client); if (t?.late && !(await db.get(`${P()}/checkins/${t.w.key}`))) key = t.w.key; }
  const cur = ciWeek(S.client).w, late = key && key !== cur.key ? weekByKey(S.client, key) : null, w = late && late.first < cur.first ? late : cur;
  CIW = w; const saved = (await db.get(`${P()}/checkins/${w.key}`)) || {};
  CI = { ...saved }; CIK = `ima-ci-draft-${S.cid}-${w.key}`;
  const miss = []; // v1.81.3: Joaquín no quiere pedir check-ins de semanas anteriores (ciMissing queda sin uso)
  // v1.72: borrador guardado en el celular mientras lo llena (si sale de la app no pierde lo escrito)
  if (!saved.at) { try { const dr = JSON.parse(LS.get(CIK) || "null"); if (dr) Object.assign(CI, dr); } catch {} }
  const days = await getDays(w.first, w.last), REV = saved.at ? [] : ciRevItems(w, days);
  const regDays = Object.values(days).filter((d) => Object.values(d.meals || {}).some((m) => m.length)).length;
  // Seguimiento: el foco que se propuso la semana pasada (o la meta que le dejó el coach)
  const pw = weekInfo(S.client, addDays(w.first, -7)), prevCi = pw.n >= 1 ? await db.get(`${P()}/checkins/${pw.key}`) : null;
  // v1.96: cada meta del foco (por tema) se evalúa por separado; sin metas del coach, el foco que propuso en su check-in anterior
  const FI = saved.focoRes?.length ? saved.focoRes.map(({ t, it }) => ({ t, it })) : (S.client.weeklyGoals || []).length ? goalItems(S.client.weeklyGoals) : prevCi?.foco ? [{ t: "", it: prevCi.foco }] : [];
  CIFI = FI; const prevFoco = FI.map(goalItemTxt).join(" · "), W1 = ciFirst(S.client, w);
  if (prevFoco && !isNutCi(S.client)) CI.accionFoco = prevFoco;
  const [rts, sss] = await Promise.all([getRoutines(S.cid), getSessions(S.cid)]), tp = weekPlan(S.client, rts, sss, w.first);
  const wSes = sss.filter((s) => s.date >= w.first && s.date <= w.last && (s.status === "fin" || s.endedAt)).sort((a, b) => (a.date < b.date ? -1 : 1));
  const pdays = pw.n >= 1 && !W1 ? await getDays(pw.first, pw.last).catch(() => ({})) : {};
  const q = ([k, label, type, extra, ph]) => {
    let inp;
    if (type === "text") inp = `<textarea rows="2" data-a-input="ciTxt" data-k="${k}">${esc(CI[k] || "")}</textarea>`;
    else if (type === "line") inp = `<input data-a-input="ciTxt" data-k="${k}" value="${esc(CI[k] || "")}" placeholder="${esc(ph || "Ejercicio, peso × reps")}">`;
    else if (type === "list3") inp = [1, 2, 3].map((n) => `<div class="ci-num"><b>${n}</b><input data-a-input="ciTxt" data-k="${k}${n}" value="${esc(CI[k + n] || "")}"></div>`).join("");
    else if (type === "num") inp = `<input type="text" step="0.1" inputmode="decimal" data-a-input="ciTxt" data-k="${k}" value="${esc(CI[k] ?? "")}">`;
    else if (type.sc) inp = `<div class="ci-sc">${chips(k, scOpts(type).map((o) => [o, o]), CI[k], "ciChip")}<div class="ci-ends"><small>${esc(gtxt(type.lo))}</small><small>${esc(gtxt(type.hi))}</small></div></div>`;
    else if (type.d8) inp = chips(k, ["0", "1", "2", "3", "4", "5", "6", "7"].map((o) => [o, o]), CI[k], "ciChip");
    else if (type.urine) inp = `<div class="urine">${chips(k, ["1", "2", "3", "4", "5", "6", "7", "8"].map((o) => [o, o]), CI[k], "ciChip")}</div><small class="muted">1–3: bien hidratada/o · 4–5: toma más agua · 6–8: deshidratación</small>`;
    else if (type.multi) inp = `<div class="ci-grid">${type.multi.map((o) => `<label><input type="checkbox" data-a-change="ciMulti" data-k="${k}" value="${esc(o)}" ${(CI[k] || []).includes(o) ? "checked" : ""}>${esc(gtxt(o))}</label>`).join("")}</div>`;
    else if (type.length > 6) inp = `<select data-a-change="ciSel" data-k="${k}"><option value="">—</option>${type.map((o) => `<option value="${esc(o)}" ${CI[k] === o ? "selected" : ""}>${esc(gtxt(o))}</option>`).join("")}</select>`;
    else inp = chips(k, type.map((o) => [o, gtxt(o)]), CI[k], "ciChip");
    // Detalle: siempre (texto) o solo con ciertas respuestas ({ when, ph }), p. ej. "¿Por qué?" si marca Malo
    const cond = extra && typeof extra === "object", show = !cond || (extra.when || []).includes(CI[k]);
    const ex = extra ? `<input class="mt" id="det-${k}" ${show ? "" : "hidden"} data-a-input="ciTxt" data-k="${k}Det" value="${esc(CI[k + "Det"] || "")}" placeholder="${esc(gtxt(cond ? extra.ph : extra))}" ${cond ? `data-when="${esc(JSON.stringify(extra.when))}"` : ""}>` : "";
    return `<div class="ci-q"><div>${esc(gtxt(label))}</div>${inp}${ex}</div>`;
  };
  const d0 = [w.first, appStart(S.client)].sort().pop(), nDays = Math.max(1, Math.min(7, diffDays([w.last, ymd()].sort()[0], d0) + 1));
  if (isNutCi(S.client)) return nutCheckinHtml(w, saved, days, regDays, nDays, d0, q, miss, REV);
  return `${head(`Check-in · Semana ${w.n}`, "mas")}
  <p class="muted small center">${fmtDate(d0)} – ${fmtDate(w.last)}${saved.at ? " · enviado ✓ (puedes actualizarlo)" : ""}</p>
  ${!saved.at && ciDraftHas(w.key) ? `<div class="note warnbox"><b>Lo dejaste a medias.</b> Aquí está lo que alcanzaste a responder: termínalo y toca <b>Enviar check-in</b> al final.</div>` : ""}
  ${w.key !== ciWeek(S.client).w.key ? `<div class="note warnbox"><b>Check-in atrasado de la semana ${w.n}.</b> Respóndelo pensando en esa semana. Tienes plazo hasta el ${fmtDate(ciDeadline(S.client, w))}.</div>` : ""}
  ${miss.map((m) => `<a class="card row between ci-late" href="#checkin/${m.key}"><span><b>Te faltó el check-in de la semana ${m.n}</b><small class="muted">${fmtDate(m.first)} – ${fmtDate(m.last)}${LS.get(`ima-ci-draft-${S.cid}-${m.key}`) ? " · lo tienes a medio llenar" : ""}</small></span><span class="btn tiny">Llenarlo ›</span></a>`).join("")}
  ${ciRevHtml(REV)}
  ${W1 ? `<div class="ci-sec"><p class="small">Este es tu <b>primer check-in</b>. No hay respuestas buenas ni malas: me sirve para saber cómo partiste, qué te costó y qué tengo que explicarte mejor.</p></div>` : ""}
  ${FI.length ? `<div class="ci-sec ci-open"><h3>Tu foco de esta semana</h3><p class="muted small">¿Cómo te fue con cada meta?</p>
${FI.map((x, i) => `${x.t && (i === 0 || FI[i - 1].t !== x.t) ? `<div class="fg-t mt"><span>${themeIcon(x.t)}</span>${esc(x.t)}</div>` : ""}${q(["fr_" + i, x.it, ["Lo logré", "A medias", "No lo logré"]])}`).join("")}
    ${q(["accionDet", "¿Qué te ayudó o qué te lo impidió?", "text"])}</div>` : ""}
  ${(() => { hasPlan = has("plan_menus") || has("plan_pdf") || has("plan_pauta"); return ""; })()}${(W1 ? CHECKIN_W1 : CHECKIN).map((sec) => `<div class="ci-sec ${sec.open ? "ci-open" : ""}"><h3>${esc(sec.t)}</h3>
    ${sec.open ? `<p class="muted small">Tómate un par de minutos en estas: son las que más me sirven para ajustar tu plan.</p>` : ""}
    ${sec.t === "Entrenamiento" && tp.total ? `<div class="ci-q"><div>Entrenamientos de la semana</div><b>${tp.doneCount} de ${tp.total}</b></div>` : ""}
    ${sec.t === "Entrenamiento" ? ciEntReg(wSes) : ""}
    ${sec.t === "Nutrición" ? `<div class="ci-q"><div>¿Cuántos días registraste tu alimentación en la app?</div><b>${regDays} de ${nDays}</b></div>` : ""}
    ${sec.t === "Digestión" ? ciDigReg(w, days, d0) : ""}
    ${sec.sleep ? sleepBlock(days, w, d0, nDays, q) + ciSleepCmp(days, pdays) : ""}
    ${sec.q.filter((x) => hasPlan || !PLAN_Q.has(x[0])).map(q).join("")}
    ${sec.t === "Nutrición" && !hasPlan ? `<p class="muted small">Tu asesoría no tiene plan de alimentación: lo que registras en la app se compara con los macros de tu calculadora.</p>` : ""}
    ${sec.t === "Nutrición" && S.client.sex === "F" ? q(["ciclo", "¿Estás en tu ciclo menstrual?", ["Sí", "No"]]) : ""}</div>`).join("")}
  <div class="pad-x"><button class="btn primary big" data-a="ciSave">${saved.at ? "Actualizar" : "Enviar"} check-in</button></div>`;
}
// v1.75.0: check-in de solo nutrición (su formulario de Google) con las metas de la semana que define el coach
function nutCheckinHtml(w, saved, days, regDays, nDays, d0, q, miss = [], REV = [], pci = null) {
  const c = S.client, goals = ciGoalsFor(c, w.key), PG = pci?.metasDef?.length ? pci.metasDef : ciGoalsFor(c, wkPrev(w.key));
  const wts = Object.values(days).map((d) => d.weight).filter(Boolean);
  const gq = (g) => q(["m_" + g.id, g.q, g.type === "dias" ? { d8: 1 } : g.type === "veces" ? VECES : g.type === "num" ? "num" : "line", null, g.type === "texto" ? "Tu respuesta" : ""]).replace('<div class="ci-q"><div>', `<div class="ci-q"><div>`).replace(/<\/div>/, `${g.obj ? `<small class="ci-obj">Tu meta: ${esc(g.obj)}</small>` : ""}</div>`);
  return `${head(`Check-in · Semana ${w.n}`, "mas")}
  <p class="muted small center">${fmtDate(d0)} – ${fmtDate(w.last)}${saved.at ? " · enviado ✓ (puedes actualizarlo)" : ""}</p>
  ${!saved.at && ciDraftHas(w.key) ? `<div class="note warnbox"><b>Lo dejaste a medias.</b> Aquí está lo que alcanzaste a responder: termínalo y toca <b>Enviar check-in</b> al final.</div>` : ""}
  ${w.key !== ciWeek(S.client).w.key ? `<div class="note warnbox"><b>Check-in atrasado de la semana ${w.n}.</b> Respóndelo pensando en esa semana. Tienes plazo hasta el ${fmtDate(ciDeadline(S.client, w))}.</div>` : ""}
  ${miss.map((m) => `<a class="card row between ci-late" href="#checkin/${m.key}"><span><b>Te faltó el check-in de la semana ${m.n}</b><small class="muted">${fmtDate(m.first)} – ${fmtDate(m.last)}${LS.get(`ima-ci-draft-${S.cid}-${m.key}`) ? " · lo tienes a medio llenar" : ""}</small></span><span class="btn tiny">Llenarlo ›</span></a>`).join("")}
  ${ciRevHtml(REV)}
  <div class="ci-sec"><p class="small">Llénalo una vez a la semana, idealmente el mismo día. Tus respuestas me permiten revisar cómo te ha ido y ajustar tu plan semana a semana, así que mientras más completas y honestas sean, mejor.</p></div>
  ${ciFormFor(c).filter((sec) => !sec.fem || c.sex === "F").map((sec) => `<div class="ci-sec ${sec.open ? "ci-open" : ""}"><h3>${esc(sec.t)}${sec.metas ? ` ${w.n}` : ""}</h3>
    ${sec.metas ? `<p class="muted small">Responde con lo que realmente pasó. Si una meta te costó, la mantenemos o la ajustamos a tu rutina: lo que importa es la tendencia.</p>${goals.map(gq).join("") || `<p class="muted small">Tu coach aún no define metas para esta semana.</p>`}` : ""}
    ${sec.body ? (wts.length ? `<div class="note">Según tus pesajes en la app: <b>${r1(avg(wts)).toString().replace(".", ",")} kg</b> de promedio (${wts.length} pesaje${wts.length === 1 ? "" : "s"}).</div>` : q(["nPeso", "Peso promedio de la semana (kg) · en ayunas, después de ir al baño, al menos 3 días", "num"])) : ""}
    ${sec.t === "Alimentación" ? `<div class="ci-q"><div>¿Cuántos días registraste tu alimentación en la app?</div><b>${regDays} de ${nDays}</b></div>` : ""}
    ${sec.sleep ? sleepBlock(days, w, d0, nDays, q) : ""}
    ${sec.q.map(q).join("")}</div>`).join("")}
  <div class="pad-x"><button class="btn primary big" data-a="ciSave">${saved.at ? "Actualizar" : "Enviar"} check-in</button></div>`;
}
act("ciChip", (el) => { const k = el.dataset.name; CI[k] = el.dataset.v; ciDraft(); $$(`[data-a="ciChip"][data-name="${k}"]`).forEach((b) => b.classList.toggle("on", b === el)); const d = $("#det-" + k); if (d?.dataset.when) { const on = JSON.parse(d.dataset.when).includes(el.dataset.v); d.hidden = !on; if (!on) { d.value = ""; delete CI[k + "Det"]; } } });
act("ciSel", (el) => { CI[el.dataset.k] = el.value; ciDraft(); });
act("ciTxt", (el) => { CI[el.dataset.k] = el.value; ciDraft(); });
act("ciMulti", (el) => { const s = new Set(CI[el.dataset.k] || []); el.checked ? s.add(el.value) : s.delete(el.value); CI[el.dataset.k] = [...s]; ciDraft(); });
act("ciSave", async (el) => {
  const w = CIW || ciWeek(S.client).w, days = await getDays(w.first, w.last);
  const nPend = ciRevItems(w, days).reduce((t, r) => t + r.items.filter((i) => !i.v).length, 0);
  if (nPend && !(await confirmBox(`Te ${nPend === 1 ? "queda 1 dato" : `quedan ${nPend} datos`} por revisar en "Antes de enviar: revisa tu semana" (arriba). ¿Enviar igual?`, "Enviar igual"))) return;
  CI.diasRegistrados = Object.values(days).filter((d) => Object.values(d.meals || {}).some((m) => m.length)).length;
  const [rts, sss] = await Promise.all([getRoutines(S.cid), getSessions(S.cid)]), tp = weekPlan(S.client, rts, sss, w.first);
  CI.entrenos = `${tp.doneCount}/${tp.total}`;
  if (!isNutCi(S.client)) {
    if (ciFirst(S.client, w)) CI.w1 = true;
    const FI = CIFI || [];
    if (FI.length) { CI.focoRes = FI.map((x, i) => ({ t: x.t, it: x.it, r: CI["fr_" + i] || "" })); const R = CI.focoRes.map((x) => x.r).filter(Boolean); CI.accion = !R.length ? "" : R.every((r) => r === "Lo logré") ? "Lo logré" : R.every((r) => r === "No lo logré") ? "No lo logré" : "A medias"; }
  }
  { const r = sleepReg(days, w, [w.first, appStart(S.client) || w.first].sort().pop()); CI.slReg = `${r.n}/${r.of}`; }
  if (isNutCi(S.client)) { CI.metasDef = ciGoalsFor(S.client, w.key); CI.form = "nut"; const wts = Object.values(days).map((d) => d.weight).filter(Boolean); if (wts.length) CI.pesoApp = Math.round(avg(wts) * 10) / 10; }
  const doc = { ...CI, at: Date.now(), date: ymd() }, OUT = `ima-ci-out-${S.cid}-${w.key}`;
  LS.set(OUT, JSON.stringify(doc)); // respaldo en el celular hasta que el servidor confirme
  if (el) { el.disabled = true; el.textContent = "Enviando…"; }
  await db.set(`${P()}/checkins/${w.key}`, doc, false);
  const ok = await Promise.race([db.whenSynced ? db.whenSynced().then(() => true, () => false) : Promise.resolve(true), new Promise((r) => setTimeout(() => r(false), 12000))]);
  if (ok) { LS.set(OUT, ""); if (CIK) LS.set(CIK, ""); toast("Check-in enviado ✓"); }
  else toast("Sin conexión: tu check-in quedó guardado en el celular y se enviará solo apenas tengas señal (abre la app con internet).", 7000);
  CIW = null; go("inicio");
});
// v1.69: cada guía puede ser para todos, para un servicio o para clientes específicos (g.who, g.ids)
export const guideFor = (g, c = S.client, cid = S.cid) => g.url && (!g.who || g.who === c?.service || (g.who === "clientes" && (g.ids || []).includes(cid)));
async function guidesView() {
  const all = (await db.get("library/guides"))?.items || [];
  const seen = +LS.get("ima-guides-seen-" + S.cid) || 0; if (!S.preview) LS.set("ima-guides-seen-" + S.cid, String(Date.now()));
  return `${head("Guías", "mas")}<div class="list">${all.map((x, k) => (guideFor(x) ? `<a ${embedUrl(x.url) ? `data-a="guideOpen" data-k="${k}"` : `target="_blank" href="${esc(x.url)}"`}><span>${esc(x.title)}${(x.at || 0) > seen ? ' <span class="badge r">Nueva</span>' : ""}<small>${esc(x.desc || "")}</small></span>${I.chev}</a>` : "")).join("") || `<p class="muted pad">Pronto encontrarás aquí tus guías.</p>`}</div>`;
}
// v1.69: a las 8 semanas se le pide (una vez) un comentario de su experiencia, con permiso para publicarlo. "Ahora no" lo pospone 3 semanas.
async function testimonialCard(w) {
  if (S.preview || !w || w.n < 8 || S.cid === S.user?.uid) return "";
  if (+LS.get("ima-tm-later-" + S.cid) > Date.now()) return "";
  const t = await db.get(`${P()}/settings/testimonial`).catch(() => null); if (t?.text || t?.skip) return "";
  return `<div class="card tmcard"><div class="card-t">⭐ ¿Me cuentas cómo te ha ido?</div><p class="small">Llevas ${w.n} semanas conmigo. ¿Me dejas un comentario corto de tu experiencia? Me ayuda mucho a mejorar y a que otras personas conozcan la asesoría.</p>
  <textarea id="tmT" rows="3" placeholder="Ej: Aprendí a comer sin pasar hambre y subí en todos mis ejercicios…"></textarea>
  <label class="small">¿Lo puedo publicar?<select id="tmP"><option value="nombre">Sí, con mi nombre</option><option value="anonimo">Sí, pero sin mi nombre</option><option value="no">No, es solo para ti</option></select></label>
  <div class="row gap"><button class="btn primary grow" data-a="tmSend">Enviar</button><button class="btn ghost" data-a="tmLater">Ahora no</button></div></div>`;
}
act("tmSend", async () => { const text = $("#tmT").value.trim(); if (!text) return toast("Escribe tu comentario"); await db.set(`${P()}/settings/testimonial`, { text, publish: $("#tmP").value, at: Date.now() }); toast("¡Gracias! 🙌"); refresh(); });
act("tmLater", () => { LS.set("ima-tm-later-" + S.cid, String(Date.now() + 21 * 864e5)); refresh(); });
// v1.69 (idea de tracked.gg): registro del ciclo, PRIVADO y apagado por defecto. Solo fechas de inicio y término.
// settings/cycle = { on, share, periods: [{ start, end }] }. Si comparte, el coach ve las fechas junto al peso (contexto de retención de líquido).
async function cycleCard() {
  const cy = (await db.get(`${P()}/settings/cycle`).catch(() => null)) || {};
  if (!cy.on) return `<div class="card"><div class="card-t">🩸 Mi ciclo <small class="muted">(opcional)</small></div><p class="small muted">Si quieres, anota cuándo empieza y termina tu periodo. Ayuda a entender subidas de peso por retención de líquido. Es privado: solo lo ve tu coach si tú lo activas.</p><button class="btn small" data-a="cyOn">Activar</button></div>`;
  const P0 = [...(cy.periods || [])].sort((a, b) => b.start.localeCompare(a.start)), open = P0.find((p) => !p.end);
  return `<div class="card"><div class="card-t">🩸 Mi ciclo</div>
  ${open ? `<p class="small">Periodo desde el ${fmtDate(open.start, true)}.</p><button class="btn small primary" data-a="cyEnd">Terminó hoy</button>` : `<button class="btn small primary" data-a="cyStart">Hoy empezó mi periodo</button>`}
  ${P0.length ? `<div class="small mt">${P0.slice(0, 6).map((p, k) => `<div class="li row between"><span>${fmtDate(p.start)}${p.end ? " – " + fmtDate(p.end) : " – …"}</span><button class="icon-btn" data-a="cyDel" data-s="${p.start}">🗑</button></div>`).join("")}</div>` : ""}
  <label class="chk small mt"><input type="checkbox" ${cy.share ? "checked" : ""} data-a-change="cyShare"> Compartir las fechas con mi coach (solo las ve junto a tu peso)</label>
  <button class="btn tiny ghost" data-a="cyOff">Desactivar y borrar todo</button></div>`;
}
const cyGet = async () => (await db.get(`${P()}/settings/cycle`).catch(() => null)) || {};
const cySet = (x) => db.set(`${P()}/settings/cycle`, x, false);
act("cyOn", async () => { await cySet({ ...(await cyGet()), on: true, share: false, periods: (await cyGet()).periods || [] }); refresh(); });
act("cyOff", async () => { if (!(await confirmBox("Se borran todas las fechas de tu ciclo. ¿Seguir?", "Borrar"))) return; await cySet({ on: false, share: false, periods: [] }); refresh(); });
act("cyStart", async () => { const c = await cyGet(); await cySet({ ...c, periods: [...(c.periods || []), { start: S.date }] }); refresh(); });
act("cyEnd", async () => { const c = await cyGet(); (c.periods || []).forEach((p) => { if (!p.end) p.end = S.date; }); await cySet(c); refresh(); });
act("cyDel", async (el) => { const c = await cyGet(); c.periods = (c.periods || []).filter((p) => p.start !== el.dataset.s); await cySet(c); refresh(); });
act("cyShare", async (el) => { const c = await cyGet(); await cySet({ ...c, share: el.checked }); toast(el.checked ? "Tu coach verá las fechas" : "Ya no se comparten"); });
async function newGuidesCard() {
  const all = ((await db.get("library/guides").catch(() => null))?.items || []).filter((g) => guideFor(g));
  let seen = +LS.get("ima-guides-seen-" + S.cid) || 0;
  if (!seen) { seen = Date.now(); if (!S.preview) LS.set("ima-guides-seen-" + S.cid, String(seen)); } // primera vez: no se avisa de las guías viejas
  const nw = all.filter((g) => (g.at || 0) > seen); if (!nw.length) return "";
  return `<a class="card fbmini" href="#guias"><div class="card-t">📘 ${nw.length > 1 ? `Tu coach compartió ${nw.length} guías nuevas` : "Tu coach compartió una guía nueva"}</div><div class="small muted">${nw.map((g) => esc(g.title)).join(" · ")} · toca para verla</div></a>`;
}
// Las guías en PDF (Drive) se leen dentro de la app, sin salir
act("guideOpen", async (el) => {
  const g = ((await db.get("library/guides"))?.items || [])[+el.dataset.k]; if (!g) return;
  sheet(g.title, `<div class="pdfview"><iframe src="${embedUrl(g.url)}" allow="autoplay"></iframe></div><a class="btn block" target="_blank" href="${esc(g.url)}">Abrir en Drive (para descargarla)</a>`, { full: true });
});
async function equipView() {
  const ph = await db.query(P() + "/photos", [["kind", "==", "equipo"]]);
  return `${head("Mi equipamiento", "mas")}<div class="card"><p class="muted small">Sube fotos de las máquinas y equipos que tienes disponibles. Así tu coach arma la rutina con lo que realmente hay.</p>
  <div class="thumbs big">${ph.map((p) => `<img loading="lazy" src="${mediaUrl(p.id || "", p.data)}" data-a="viewPhoto" data-id="${p.id}">`).join("")}<label class="padd">＋<input type="file" accept="image/*" multiple hidden data-a-change="equipUp"></label></div></div>`;
}
act("equipUp", async (el) => { for (const f of el.files) { let data; try { data = await compressImage(f, 900, 0.65); } catch (e) { toast(e.message || "No se pudo leer la foto", 6000); continue; } await db.set(`${P()}/photos/${uid()}`, { kind: "equipo", data, at: Date.now(), week: weekInfo(S.client).key }); } refresh(); });
async function infoView() {
  const c = S.client;
  const rows = [["Nombre", c.name], ["Fecha de nacimiento", c.birth ? fmtDate(c.birth) : ""], ["Sexo", { M: "Masculino", F: "Femenino" }[c.sex] || ""], ["Estatura", c.height ? c.height + " cm" : ""], ["Inicio de la asesoría", c.startDate ? fmtDate(c.startDate) : ""], ["Etapa actual", c.phase], ["Objetivo", c.goal]];
  return `${head("Información personal", "mas")}<div class="card">${rows.map(([l, v]) => `<div class="li row between"><span class="muted">${l}</span><b>${esc(v || "—")}</b></div>`).join("")}</div><p class="muted small center">Para cambiar algo, escríbele a tu coach.</p>`;
}
// iPhone: Safari solo permite avisos si la app está agregada a la pantalla de inicio (y abierta desde ahí)
const IOS_ADD = "En iPhone los avisos funcionan solo con la app instalada: en Safari toca Compartir → Agregar a inicio, y ábrela desde ese ícono.";
const isIos = () => document.documentElement.classList.contains("ios");
async function settingsView() {
  const theme = LS.get("theme") || "dark";
  const perm = "Notification" in window ? Notification.permission : "no";
  const r = remCfg(), on = r.on && perm === "granted";
  const sw = (k, v) => `<label class="sw"><input type="checkbox" ${v ? "checked" : ""} data-a-change="remSet" data-k="${k}"><i></i></label>`;
  const tm = (k, v) => `<input type="time" value="${v}" data-a-change="remSet" data-k="${k}" class="tm">`;
  const row = (t, sub, right) => `<div class="li row between remrow"><span><b>${t}</b>${sub ? `<small class="muted">${sub}</small>` : ""}</span><span class="row gap">${right}</span></div>`;
  return `${head("Ajustes", "mas")}<div class="card"><div class="card-t">Tema</div>${chips("t", [["dark", "Oscuro"], ["light", "Claro"]], theme, "theme")}</div>
  <div class="card"><div class="card-t">${I.bell}Recordatorios</div>
    ${perm === "no" ? `<p class="${isIos() ? "warn" : "muted"} small">${isIos() ? IOS_ADD : "Este navegador no permite notificaciones."}</p>` : perm === "denied" ? `<p class="warn small">Bloqueaste las notificaciones. ${isIos() ? "Actívalas en Ajustes del iPhone → Notificaciones → IMA." : "Actívalas en los ajustes de Chrome para esta app."}</p>` : ""}
    <div class="remsched"><b>Tu horario de todos los días</b><div class="remmeals"><span>Despierto a las${tm("sched.wake", r.sched.wake)}</span><span>Me duermo a las${tm("sched.bed", r.sched.bed)}</span></div></div>
    ${row("Activar recordatorios", on ? "Activados ✓" : "Te avisa solo si te falta registrar algo", sw("on", on))}
    ${!on ? `<p class="muted small">Al activarlos, la app te pide permiso para mandarte notificaciones. Estos son los que puedes usar:</p>` : ""}
    <div class="${on ? "" : "rem-off"}">
    ${row("Agua", "Si vas atrasado con tu meta", `<select data-a-change="remSet" data-k="water.every" class="tm">${[1, 2, 3].map((h) => `<option value="${h}" ${+r.water.every === h ? "selected" : ""}>cada ${h} h</option>`).join("")}</select>${sw("water.on", r.water.on)}`)}
    ${row("Comidas", "Si a esa hora no has registrado esa comida", sw("meals.on", r.meals.on))}
    ${r.meals.on ? `<div class="remmeals">${Object.entries(r.meals.times).map(([m, t]) => `<span>${m}${tm("meals.times." + m, t)}</span>`).join("")}</div>` : ""}
    ${row("¿Cuántos pasos llevas?", `A mediodía (${minTo(toMin(r.sched.wake) + 360)}) y en la tarde (${minTo(toMin(r.sched.bed) - 240)}): te dice cuánto te falta y te propone una caminata`, sw("steps.checks", r.steps.checks))}
    ${row("Pasos de ayer", "Al abrir la app un día nuevo, si no anotaste los pasos del día anterior te los pide", sw("steps.on", r.steps.on))}
    ${row("Peso", r.weight.learned && !r.weight.manual ? "A tu hora habitual de pesaje" : "En ayunas", `${tm("weight.at", r.weight.at)}${sw("weight.on", r.weight.on)}`)}
    ${row("Entrenamiento", "Los días que te toca", `${tm("train.at", r.train.at)}${sw("train.on", r.train.on)}`)}
    ${row("Check-in semanal", "Al final de tu semana", `${tm("checkin.at", r.checkin.at)}${sw("checkin.on", r.checkin.on)}`)}
    ${row("Tu racha 🔥", "En la noche, si aún no anotas nada de hoy y estás por perderla", sw("streak.on", r.streak.on))}
    ${row("Si te alejas de la app", "Un recordatorio amistoso si pasan 2 días sin entrar", sw("nudge.on", r.nudge.on))}
    <div class="li remrow"><span><b>Avisos con la app cerrada</b><small class="muted">${pushOn() ? "Activados en este celular ✓" : pushReady() ? "Te llegan como notificación aunque no abras la app" : isIos() ? "Disponibles cuando instales la app en tu pantalla de inicio" : "Tu coach aún está terminando de configurarlos"}</small></span>${pushReady() && !pushOn() ? `<button class="btn tiny primary" data-a="pushOn">Activar</button>` : ""}</div>
    <button class="btn block small mt" data-a="testNotif">🔔 Probar notificación</button>
    <p class="muted small mt">La campana de arriba a la derecha se mueve cuando tienes algo urgente.</p></div>
  </div>
  <div class="card"><div class="card-t">Unidades</div><p class="muted small">Kilogramos, litros y centímetros.</p></div>`;
}
const REM_DEF = { on: false, water: { on: true, every: 2, from: "09:00", to: "21:00" }, meals: { on: true, times: { "Comida 1": "09:30", "Comida 2": "13:30", "Comida 3": "17:30", "Comida 4": "21:00" } }, sched: { wake: "07:00", bed: "23:00" }, weight: { on: true, at: "07:20" }, steps: { on: true, checks: true }, train: { on: true, at: "17:00" }, checkin: { on: true, at: "10:00" }, streak: { on: true }, nudge: { on: true } };
function remCfg() {
  let c = {}; try { c = JSON.parse(LS.get("rem") || "{}"); } catch {}
  const out = JSON.parse(JSON.stringify(REM_DEF));
  for (const k of Object.keys(c)) out[k] = typeof c[k] === "object" ? { ...out[k], ...c[k], ...(k === "meals" ? { times: { ...out.meals.times, ...Object.fromEntries(Object.entries(c.meals.times || {}).filter(([m]) => m.startsWith("Comida "))) } } : {}) } : c[k];
  return out;
}
act("pushOn", async () => {
  try { await enablePush(S.cid); await db.set(`${P()}/settings/reminders`, { ...remCfg(), tz: Intl.DateTimeFormat().resolvedOptions().timeZone, at: Date.now() }, false); toast("Listo: te llegarán avisos con la app cerrada"); }
  catch (e) { toast(e.message === "denied" ? "Activa las notificaciones para esta app en los ajustes del celular" : "No se pudo activar: " + (e.code || e.message)); }
  refresh();
});
// v1.72: el recordatorio de pesaje aprende tu hora habitual (mediana de tus últimos pesajes, desde 4 en 3 semanas),
// salvo que hayas puesto la hora a mano en Ajustes (weight.manual).
async function learnWeighTime() {
  const c = remCfg(); if (c.weight?.manual) return;
  const days = await getDays(addDays(ymd(), -21), ymd()), ts = Object.values(days).map((d) => d.weightT).filter(Boolean).map(toMin).sort((a, b) => a - b);
  if (ts.length < 4) return;
  const med = ts[Math.floor(ts.length / 2)], at = minTo(Math.round(med / 5) * 5);
  if (c.weight.at === at) return;
  c.weight.at = at; c.weight.learned = true; LS.set("rem", JSON.stringify(c));
  if (S.cid && !S.preview) db.set(`${P()}/settings/reminders`, { ...c, tz: Intl.DateTimeFormat().resolvedOptions().timeZone, at: Date.now() }, false);
}
act("remSet", async (el) => {
  const c = remCfg(), path = el.dataset.k.split("."), v = el.type === "checkbox" ? el.checked : el.tagName === "SELECT" ? +el.value : el.value;
  if (path[0] === "on" && v && "Notification" in window && Notification.permission !== "granted") {
    const p = await Notification.requestPermission(); if (p !== "granted") { toast("Sin permiso no puedo avisarte"); return refresh(); }
  }
  let o = c; for (const k of path.slice(0, -1)) o = o[k]; o[path[path.length - 1]] = v;
  if (el.dataset.k === "sched.wake" && !c.weight.manual && !c.weight.learned) c.weight.at = minTo(toMin(v) + 20);
  if (el.dataset.k === "weight.at") c.weight.manual = true;
  if (S.cid) db.set(`${P()}/settings/reminders`, { ...c, tz: Intl.DateTimeFormat().resolvedOptions().timeZone, at: Date.now() }, false); // para avisos con la app cerrada (próximo paso)
  if (path[0] === "sched") refresh();
  LS.set("rem", JSON.stringify(c)); if (path[0] === "on" || path[1] === "on") refresh();
  checkReminders();
});
const minTo = (m) => { m = ((m % 1440) + 1440) % 1440; return `${pad(Math.floor(m / 60))}:${pad(m % 60)}`; };
const toMin = (t) => { const [h, m] = String(t || "0:0").split(":").map(Number); return h * 60 + (m || 0); };
// v1.84.0 (Joaquín): al entrar por primera vez en el día (6:00–15:00), si no ha registrado el sueño: "¡Buenos días! ¿Cómo dormiste?" casi a pantalla completa.
// Un toque lleva a registrar el sueño de hoy; "Más tarde" sigue con lo de siempre (pasos y resumen de ayer).
async function askSleep() {
  if (S.preview || !S.cid || !dayStarted() || new Date().getHours() >= 15 || !has("home_sleep")) return false;
  const today = ymd(), k = "gmsleep:" + S.cid + ":" + today;
  if (LS.get(k) || !LS.get("onb:" + S.cid) || document.querySelector(".sheet-bg, .gm-ov") || today < appStart(S.client)) return false;
  const d = await getDay(today); if (d.sleep?.bed) return false;
  LS.set(k, "1");
  const h = new Date().getHours(), name = (S.client?.name || "").trim().split(" ")[0];
  const o = document.createElement("div"); o.className = "gm-ov";
  o.innerHTML = `<div class="gm-box"><div class="gm-moon">${h < 12 ? "☀️" : "🌤️"}</div><h2>${h < 12 ? "¡Buenos días" : "¡Hola"}${name ? ", " + esc(name) : ""}!</h2>
    <p class="gm-q">Antes que nada,<br><b>¿cómo dormiste?</b></p>
    <p class="small muted">Anotarlo te toma menos de 30 segundos y me ayuda a entender tu energía, tu hambre y tu rendimiento de hoy.</p>
    <button class="btn primary big" data-gm="go">😴 Registrar mi sueño</button><button class="btn ghost block" data-gm="later">Más tarde</button></div>`;
  document.body.appendChild(o);
  return new Promise((res) => o.addEventListener("click", (e) => { const b = e.target.closest("[data-gm]"); if (!b) return; o.remove();
    if (b.dataset.gm === "go") { S.date = today; go("sueno"); res(true); } else { res(false); } }));
}
// Al entrar un día nuevo: 1) pide los pasos de ayer si faltan  2) muestra cómo te fue ayer
async function askYesterdaySteps() {
  if (S.preview) return; // el coach mirando la app de un cliente
  if (!dayStarted()) return; // lo de ayer se pregunta recién desde las 6:00 (de madrugada todavía puede estar anotando)
  const today = ymd(), k = "ystep:" + today;
  if (LS.get(k) || !S.cid || document.querySelector(".sheet-bg")) return;
  LS.set(k, "1");
  const y = addDays(today, -1);
  if (S.raw?.startDate && y < S.raw.startDate) return;
  const d = await getDay(y);
  if (d.steps || remCfg().steps.on === false) return yesterdayReport(y);
  const dt = parseYmd(y), dia = ["domingo", "lunes", "martes", "miércoles", "jueves", "viernes", "sábado"][dt.getDay()];
  const b = sheet("Pasos de ayer", `<div class="nightbox"><div class="nb-ic">👣</div><b>Antes de que se te olvide…</b><p>¿Cuántos pasos diste ayer <b>${dia} ${dt.getDate()}</b>? Revisa tu app de pasos o reloj y regístralo aquí.</p>
    <input id="yStepsI" type="number" inputmode="numeric" class="bignum" placeholder="Ej: 10.000"><button class="btn primary big" data-a="yStepsSave" data-d="${y}">Guardar pasos de ayer</button><button class="btn ghost block" data-a="ySkip" data-d="${y}">Ahora no</button></div>`);
  setTimeout(() => $("#yStepsI", b)?.focus(), 300);
}
act("yStepsSave", async (el) => {
  const st = num($("#yStepsI").value); if (!st) return toast("Escribe tus pasos");
  await setDay(el.dataset.d, { steps: st }); closeSheet(); refresh(); setTimeout(() => yesterdayReport(el.dataset.d), 400);
});
act("ySkip", (el) => { closeSheet(); setTimeout(() => yesterdayReport(el.dataset.d), 300); });

// ¿Cómo te fue ayer? Celebra lo cumplido (con confeti) y marca con cariño lo que faltó o se pasó
async function yesterdayReport(y, checked) {
  const d = await getDay(y), c = applyStage(S.raw || {}, y), tot = dayTotals(d);
  const water = sum(d.water || [], (x) => x.ml), ate = Object.values(d.meals || {}).some((m) => m.length);
  if (!ate && !water && !d.steps) return;
  // v1.59: antes del informe, revisar que el registro de ayer esté completo (lo más común es olvidar algo)
  if (!checked && has("food_log") && !d.foodOk) {
    const meals = Object.entries(d.meals || {}).filter(([, v]) => v.length);
    return sheet("¿Anotaste todo lo de ayer?", `<div class="nightbox"><div class="nb-ic">📝</div>
      <p>Antes de ver cómo te fue, revisa que esté <b>todo</b> lo que comiste y tomaste ayer: colaciones, bebidas, salsas, aceite, “una probadita”…</p>
      ${ate ? `<div class="ychk">${meals.map(([m, v]) => `<div class="li row between small"><span><b>${esc(m)}</b> · ${v.length} alimento${v.length > 1 ? "s" : ""}</span><span>${Math.round(v.reduce((t, it) => t + itemMacros(it).kcal, 0))} kcal</span></div>`).join("")}<div class="li row between"><b>Total</b><b>${Math.round(tot.kcal)} kcal</b></div></div>` : `<p class="warn">Ayer no registraste comidas.</p>`}
      <button class="btn primary big" data-a="yFoodOk" data-d="${y}">${ate ? "Sí, está todo" : "No comí / no lo voy a anotar"}</button>
      <button class="btn block" data-a="yFoodFix" data-d="${y}">${ate ? "Me faltó algo: revisar ayer" : "Anotar lo de ayer"}</button></div>`);
  }
  // ±5 % cumplido · 6–10 % "un pelito" · más de 10 % "hay que mejorar". Agua y pasos: pasarse está bien.
  const ok = [], near = [], bad = [], n = (v) => Math.round(v).toLocaleString("es-CL");
  const chk = (label, v, goal, unit, overOk) => {
    if (!goal) return; const dv = (v - goal) / goal, a = Math.abs(dv), line = `${label}: <b>${n(v)}</b> / ${n(goal)} ${unit}`;
    if (a <= 0.05 || (overOk && dv > 0)) return ok.push(line);
    const pct = `${dv > 0 ? "+" : "−"}${Math.round(a * 100)} %`;
    if (a <= 0.10) near.push(`${line} <span class="${dv < 0 ? "lo" : "hi"}">${dv < 0 ? "faltó un pelito" : "te pasaste un pelito"} (${pct})</span>`);
    else bad.push(`${line} <span class="${dv < 0 ? "lo" : "hi"}">${dv < 0 ? "faltó" : "te pasaste"} (${pct})</span>`);
  };
  chk("💧 Agua", water, c.water || 2500, "ml", true);
  if (d.steps != null) chk("👣 Pasos", d.steps || 0, c.steps || 8000, "", true);
  if (ate) {
    chk("🔥 Calorías", tot.kcal, c.kcal, "kcal");
    chk("🍗 Proteína", tot.prot, c.prot, "g");
    chk("🍚 Carbohidratos", tot.cho, c.cho, "g");
    chk("🥑 Grasas", tot.fat, c.fat, "g");
  } else bad.push(`🍽️ Comidas: <b>sin registrar</b> <span class="lo">faltó</span>`);
  const all = !bad.length && !near.length;
  sheet(all ? "¡Felicidades! 🎉" : "Así te fue ayer", `<div class="report">
    ${ok.length ? `<div class="rp ok"><b>${all ? "¡Cumpliste todo ayer! Enhorabuena 👏" : "Cumplido ✅"}</b><ul>${ok.map((x) => `<li>✅ ${x}</li>`).join("")}</ul></div>` : ""}
    ${near.length ? `<div class="rp near"><b>🤏 Casi, por un pelito</b><ul>${near.map((x) => `<li>${x}</li>`).join("")}</ul></div>` : ""}
    ${bad.length ? `<div class="rp warn"><b>👀 Hay que mejorar</b><ul>${bad.map((x) => `<li>${x}</li>`).join("")}</ul></div>` : ""}
    ${!all ? `<p class="small">No te preocupes si ayer no salió perfecto: <b>hoy intentemos hacerlo mejor</b> 💪</p>` : ""}
    <button class="btn primary big" data-a="closeSheet">${all ? "¡Vamos por otro día así!" : "¡Vamos con todo hoy!"}</button></div>`);
  if (ok.length) confetti(all ? 1 : 0.4);
}
act("yFoodOk", async (el) => { await setDay(el.dataset.d, { foodOk: true }); closeSheet(); setTimeout(() => yesterdayReport(el.dataset.d, true), 300); });
act("yFoodFix", (el) => { closeSheet(); S.date = el.dataset.d; go("comida"); toast("Estás en el registro de ayer: agrega lo que faltó"); });
// ---------- Avisos del coach a todos (v1.65): library/announcements, por tipo de asesoría y fechas; se pueden cerrar
async function annCards() {
  const L = (await db.get("library/announcements").catch(() => null))?.items || [], today = ymd(), svc = S.client?.service || "completa";
  const on = L.filter((a) => a.from <= today && a.until >= today && (a.svc || []).includes(svc) && !LS.get("ima-ann-" + a.id));
  return on.map((a) => `<div class="card annc"><div class="row between"><b>📣 Mensaje de tu coach</b><button class="icon-btn" data-a="annClose" data-id="${a.id}" title="Cerrar">✕</button></div><p class="small">${esc(a.text).replace(/\n/g, "<br>")}</p></div>`).join("");
}
act("annClose", (el) => { LS.set("ima-ann-" + el.dataset.id, 1); el.closest(".annc")?.remove(); });
// ---------- Racha de días registrando comida (v1.64, pedido de Joaquín): "🔥 N días seguidos" en el inicio, "mantén tu racha" si hoy
// aún no anota, y celebración (una vez, con confeti) cada vez que completa otra semana seguida registrando (7, 14, 21…).
// v1.72.5 (Joaquín): la racha cuenta cualquier registro del día (comida, peso, agua, pasos, sueño, cardio, digestión o entrenamiento), no solo comida.
// trained = Set de fechas con entrenamiento terminado.
const anyLog = (d, k, trained) => !!(hasFood(d) || d?.weight || (d?.water || []).length || d?.steps || d?.sleep?.bed || (d?.cardio || []).length || d?.depos != null || trained?.has(k));
export function streakOf(days, today = ymd(), trained = null) {
  const has = (k) => anyLog(days[k], k, trained);
  let n = 0, d = has(today) ? today : addDays(today, -1);
  while (has(d)) { n++; d = addDays(d, -1); }
  let best = 0, run = 0, prev = null; for (const k of [...new Set([...Object.keys(days), ...(trained || [])])].sort()) { run = has(k) ? (prev && prev === addDays(k, -1) && run ? run + 1 : 1) : 0; prev = has(k) ? k : null; best = Math.max(best, run); }
  return { n, best: Math.max(best, n) };
}
async function streakCard(todayDone) {
  // v1.78.2 (Joaquín): la racha cuenta TODO lo registrado, aunque se cambie la fecha de inicio (semana 1). Antes solo leía los días
  // desde el inicio y los entrenos de siempre: al mover el inicio al 4-dic, su racha bajó a 5 (solo seguían contando los entrenos).
  const today = ymd(), days = await getDays(addDays(today, -400), today), trained = new Set((await getSessions(S.cid)).filter((x) => x.status === "fin").map((x) => x.date)), { n, best } = streakOf(days, today, trained);
  const wk = Math.floor(n / 7), key = `ima-streak-${S.cid}-${wk}`;
  // v1.78.0 (Joaquín): premio a la constancia — cada 90 días seguidos registrando, una evaluación antropométrica gratis.
  // Se anota en settings/prize90 { wins: [{ id, date, n, done }] } para que al coach le salga el pendiente de coordinarla.
  let won = false;
  if (n >= PRIZE_N && !S.preview) {
    const last = todayDone ? today : addDays(today, -1), id = `${addDays(last, -(n - 1))}-${Math.floor(n / PRIZE_N)}`;
    const pz = (await db.get(`${P()}/settings/prize90`).catch(() => null)) || {}, wins = pz.wins || [];
    if (!wins.some((w) => w.id === id)) { db.set(`${P()}/settings/prize90`, { wins: [...wins, { id, date: today, n: Math.floor(n / PRIZE_N) * PRIZE_N, done: false }] }); won = true; setTimeout(() => prizeParty(n), 700); }
  }
  if (!won && wk >= 1 && n % 7 === 0 && todayDone && !S.preview && !LS.get(key)) { LS.set(key, 1); setTimeout(() => streakParty(wk), 700); }
  // v1.74.0 (Joaquín): sin racha también sale la tarjeta nueva (antes quedaba la antigua `.streak.off`)
  if (!n) return `<a class="streakc warn" data-a="streakInfo" data-n="0" data-best="${best}"><div class="sflame"><span class="fl">${flame()}</span><b>0</b></div>
  <div class="sbody"><div class="row between"><b>${best ? "Empieza una racha nueva" : "Empieza tu racha"}</b>${best ? `<small class="muted">mejor: ${best}</small>` : ""}</div>
  <div class="sdots">${Array.from({ length: 7 }, (_, k) => `<i class="${k === 0 ? "now" : ""}"></i>`).join("")}</div><small class="y">Anota algo hoy para empezarla</small></div></a>`;
  // v1.72.3: tarjeta de racha rediseñada (pedido de Joaquín: la anterior "no era estética"): llama con el número, 7 puntos de la semana en curso y la mejor racha
  const inW = n % 7 === 0 && todayDone ? 7 : n % 7, left = 7 - inW;
  const dots = Array.from({ length: 7 }, (_, k) => `<i class="${k < inW ? "on" : k === inW && !todayDone ? "now" : ""}"></i>`).join("");
  const sub = !todayDone ? "Anota lo de hoy para no cortarla" : inW === 7 ? "¡Semana completa! 🎉" : `${left} día${left === 1 ? "" : "s"} para ${wk ? "otra semana completa" : "tu primera semana completa"}`;
  return `<a class="streakc ${todayDone ? "" : "warn"}" data-a="streakInfo" data-n="${n}" data-best="${best}"><div class="sflame"><span class="fl">${flame("flick")}</span><b>${n}</b></div>
  <div class="sbody"><div class="row between"><b>${n === 1 ? "1 día registrando" : `Racha de ${n} días`}</b>${best > n ? `<small class="muted">mejor: ${best}</small>` : n >= 3 ? `<small class="g">¡tu mejor racha!</small>` : ""}</div>
  <div class="sdots">${dots}</div><small class="${todayDone ? "muted" : "y"}">${sub}</small></div></a>`;
}
// Al tocar la racha (no siempre a la vista, pedido de Joaquín): cómo funciona y el premio de los 90 días
const PRIZE_N = 90;
act("streakInfo", (el) => {
  const n = +el.dataset.n || 0, best = +el.dataset.best || 0, goal = (Math.floor(n / PRIZE_N) + 1) * PRIZE_N, left = goal - n, pct = Math.round(((n % PRIZE_N) / PRIZE_N) * 100), wonBefore = n >= PRIZE_N;
  sheet("Tu racha", `<div class="prz"><div class="party-n">🔥 ${n}</div><p class="small center">${n === 1 ? "1 día seguido registrando" : `${n} días seguidos registrando`}${best > n ? ` · tu mejor racha: ${best}` : ""}</p>
    <p class="muted small">Cuenta cualquier registro del día: comida, peso, agua, pasos, sueño, digestión o un entrenamiento.</p>
    <div class="card przc"><b>🎁 Premio a la constancia</b>
    <p class="small">Si llegas a <b>${PRIZE_N} días seguidos</b> registrando, te ganas una <b>evaluación antropométrica gratis</b> con Joacoach.</p>
    ${wonBefore ? `<p class="small g">¡Ya te ganaste ${Math.floor(n / PRIZE_N) > 1 ? Math.floor(n / PRIZE_N) + " evaluaciones" : "tu evaluación"}! Joacoach te va a escribir para coordinarla.</p>` : ""}
    <div class="przbar"><i style="width:${pct}%"></i></div><small class="muted">${n % PRIZE_N} de ${PRIZE_N} · ${left === 1 ? "te falta 1 día" : `te faltan ${left} días`}${wonBefore ? " para la siguiente" : ""}</small></div>
    <button class="btn primary big" data-a="streakGo">Anotar lo de hoy</button></div>`);
});
act("streakGo", () => { closeSheet(); go("comida"); });
function prizeParty(n) {
  sheet("", `<div class="party"><div class="party-n">🎁 ${n}</div><h3>¡${n} días seguidos registrando!</h3>
    <p class="small">Te ganaste una <b>evaluación antropométrica gratis</b>. Joacoach te va a escribir para coordinarla. ¡Eso es constancia de verdad! 💪</p>
    <button class="btn primary big" data-a="closeSheet">¡Vamos!</button></div>`);
  confetti(1.2);
}
function streakParty(wk) {
  const f = S.client?.sex === "F";
  sheet("", `<div class="party"><div class="party-n">🔥 ${wk * 7}</div><h3>${wk === 1 ? "¡Tu primera semana completa registrando!" : `¡${wk} semanas seguidas registrando!`}</h3>
    <p class="small">${wk === 1 ? `Registrar todos los días es lo que más ayuda a que tu coach pueda ajustar bien tu plan. ¡Sigue así!` : `Llevas ${wk * 7} días sin saltarte uno. Eso es constancia de verdad: estás ${f ? "comprometida" : "comprometido"} con tu proceso 💪`}</p>
    <button class="btn primary big" data-a="closeSheet">¡Vamos por otra semana!</button></div>`);
  confetti(wk === 1 ? 0.7 : 1);
}
// Confeti y serpentinas (sin librerías)
function confetti(power = 1) {
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  const cv = document.createElement("canvas"), g = cv.getContext("2d"), W = (cv.width = innerWidth), H = (cv.height = innerHeight);
  cv.className = "confetti"; document.body.appendChild(cv);
  const cols = ["#e0313b", "#ffffff", "#f59e0b", "#22c55e", "#3b82f6", "#ec4899"], N = Math.round(160 * power);
  const P = Array.from({ length: N }, (_, i) => ({ x: W / 2 + (Math.random() - 0.5) * 80, y: H * 0.35, vx: (Math.random() - 0.5) * 14, vy: -Math.random() * 16 - 6, r: Math.random() * 6.28, vr: (Math.random() - 0.5) * 0.4, w: 6 + Math.random() * 6, h: 10 + Math.random() * 8, c: cols[i % cols.length], s: i % 7 === 0 }));
  let t0 = performance.now();
  (function f(t) {
    const k = (t - t0) / 1000; g.clearRect(0, 0, W, H);
    for (const p of P) {
      p.vy += 0.45; p.vx *= 0.99; p.x += p.vx; p.y += p.vy; p.r += p.vr;
      g.save(); g.translate(p.x, p.y); g.rotate(p.r); g.globalAlpha = Math.max(0, 1 - k / 3.2);
      if (p.s) { g.strokeStyle = p.c; g.lineWidth = 3; g.beginPath(); for (let j = 0; j < 24; j++) g.lineTo(Math.sin(j / 2.5 + k * 6) * 6, j * 2.2); g.stroke(); }
      else { g.fillStyle = p.c; g.fillRect(-p.w / 2, -p.h / 2, p.w, p.h); }
      g.restore();
    }
    if (k < 3.3) requestAnimationFrame(f); else cv.remove();
  })(t0);
}
// Recuadro grande de cierre del día: pasos + pendientes
async function nightBox() {
  const day = await getDay(ymd()), pend = (S.pend || []).filter((p) => p.to !== "pasos");
  const b = sheet("Cierre del día", `<div class="nightbox"><div class="nb-ic">👣</div><b>Recuerda anotar tus pasos</b><p class="muted small">Revisa tu app de pasos o reloj y anótalos aquí.</p>
    <input id="stepsI" type="number" inputmode="numeric" class="bignum" value="${day.steps || ""}" placeholder="Ej: 10.000"><button class="btn primary big" data-a="stepsSave">Guardar pasos</button></div>
    ${pend.length ? `<div class="card-t mt">También te queda pendiente</div><div class="pendlist">${pend.map((p) => `<a class="pend ${p.c}" href="#${p.to}" data-a="closeSheet"><span class="dot"></span>${esc(p.t)}${I.chev}</a>`).join("")}</div>` : ""}`);
  setTimeout(() => $("#stepsI", b)?.focus(), 300);
}
// Revisa qué falta registrar y avisa una sola vez por recordatorio
let remSynced = false;
export async function checkReminders() {
  if (S.preview) return;
  try {
    // Mantiene al día la copia de tus recordatorios que usa el servidor de avisos
    if (!remSynced && S.cid && pushOn()) { remSynced = true; refreshPush(S.cid); db.set(`${P()}/settings/reminders`, { ...remCfg(), tz: Intl.DateTimeFormat().resolvedOptions().timeZone, at: Date.now() }, false); }
    const r = remCfg();
    if (!r.on || !S.cid || !("Notification" in window) || Notification.permission !== "granted") return;
    const today = ymd(), now = new Date(), nm = now.getHours() * 60 + now.getMinutes(), c = S.client || S.raw || {};
    const once = (id, title, body) => { const k = `rs:${id}:${today}`; if (LS.get(k)) return; LS.set(k, "1"); if (!document.hidden) toast(title); else if (!pushOn()) notify(title, body); };
    const day = await getDay(today);
    if (r.weight.on && nm >= toMin(r.weight.at) && !day.weight) once("peso", "Registra tu peso", "En ayunas, antes de comer 🙌");
    if (r.meals.on) for (const [m, t] of Object.entries(r.meals.times)) if (t && nm >= toMin(t) && nm < toMin(t) + 180 && !(day.meals?.[m] || []).length) once("m-" + m, "¿Te falta registrar alguna comida? 🍽️", "Anota lo que comiste ahora que lo tienes fresco (también puedes dictarlo)");
    if (r.water.on) {
      const f = toMin(r.water.from), t = toMin(r.water.to), every = (+r.water.every || 2) * 60;
      if (nm >= f + every && nm <= t) {
        const goal = c.water || 2500, done = sum(day.water || [], (x) => x.ml), exp = goal * Math.min(1, (nm - f) / (t - f));
        if (done < exp - 250) once("agua-" + Math.floor((nm - f) / every), "Toma agua 💧", `Llevas ${r1(done / 1000)} de ${r1(goal / 1000)} L`);
      }
    }
    if (r.steps.checks) [[toMin(r.sched.wake) + 360, 0.4, "medio"], [toMin(r.sched.bed) - 240, 0.75, "tarde"]].forEach(([t, need, id]) => {
      if (nm >= t && nm < t + 120 && (day.steps || 0) < (c.steps || 8000) * need) once("pasos-" + id, "¿Cuántos pasos llevas? 👟", "Anótalos y te digo cuánto te falta para tu meta");
    });
    if (r.train.on && nm >= toMin(r.train.at)) {
      const [routines, sessions] = await Promise.all([getRoutines(S.cid), getSessions(S.cid)]);
      const hoy = weekPlan(c, routines, sessions, today).slots.find((x) => x.date === today && x.status === "hoy");
      if (hoy) once("ent", `Hoy te toca ${hoy.name} 💪`, "Cuando termines, registra tu sesión");
    }
    if (r.checkin.on && nm >= toMin(r.checkin.at)) {
      const w = weekInfo(c, today);
      const cw = ciWeek(c, today);
      // v1.72 (Joaquín): fotos cada semana (en el check-in), medidas cada 4 semanas: la última semana de cada bloque de 4 (solo cuando las medidas estén activas)
  if (!MEASURES_SOON && has("prog_measures") && w?.n >= 4 && w.n % 4 === 0 && ymd() >= addDays(w.last, -1)) { const ms = await db.list(P() + "/measures").catch(() => []); if (!ms.some((m) => m.id >= w.first)) out.push({ t: "Toca medirte (cada 4 semanas)", to: "medidas", c: "y" }); }
  const ciT = ciTarget(S.client, cw);
  if (!S.client?.paused && ciT && !(await db.get(P() + "/checkins/" + ciT.w.key))) {
    if (ciDraftHas(ciT.w.key)) once("chkhalf-" + ciT.w.key, "Tu check-in quedó a medias", "Termínalo y envíalo para que tu coach lo revise");
    else if (!ciT.late) once("chk-" + ciT.w.key, "Completa tu check-in semanal", "Así tu coach puede ajustar tu plan");
  }
    }
  } catch (e) { console.error(e); }
}
setInterval(checkReminders, 60 * 1000);
document.addEventListener("visibilitychange", () => setTimeout(checkReminders, 1500));
act("testNotif", async () => {
  if (!("Notification" in window)) return toast(isIos() ? "Primero agrega la app a tu pantalla de inicio" : "Este navegador no permite notificaciones");
  if (Notification.permission !== "granted" && (await Notification.requestPermission()) !== "granted") return toast("Activa las notificaciones para IMA en los ajustes del celular");
  if (pushOn()) refreshPush(S.cid);
  await notify("Así te llegan los avisos de IMA ✓", "Si ves esto, las notificaciones funcionan en este celular");
  toast("Te mandé una notificación de prueba");
});
act("askNotif", async () => { await Notification.requestPermission(); refresh(); });

// ================================================================ TIMELINE (como la hoja Timeline)
export function weeksData(raw, days, routines, sessions, today = ymd()) {
  const cur = weekInfo(raw, today);
  const rows = [];
  let prevAvg = null;
  for (let n = 1; n <= cur.n; n++) {
    const w = weekInfo(raw, addDays(raw.startDate || today, (n - 1) * 7));
    const t = applyStage(raw, w.first);
    const D = w.days.map((d) => days[d] || {});
    const A = (f) => avg(D.map(f).filter((v) => v != null && v !== 0));
    const reg = D.filter((d) => Object.values(d.meals || {}).some((m) => m.length));
    const T = (k) => avg(reg.map((d) => dayTotals(d)[k]));
    const plan = weekPlan(raw, routines, sessions, w.first);
    const wAvg = A((d) => weightCorr(d));
    const rq = regSoFar(raw, w, Object.fromEntries(w.days.map((d) => [d, days[d] || {}])), hasFood, today);
    rows.push({ n, w, t, reg: rq.n ? `${rq.k}/${rq.n}` : "—", kcal: T("kcal"), cho: T("cho"), fat: T("fat"), prot: T("prot"), ses: `${plan.doneCount}/${plan.total}`, steps: A((d) => d.steps), water: A((d) => sum(d.water || [], (x) => x.ml)), cardio: sum(D.flatMap((d) => d.cardio || []), (x) => x.min), weight: wAvg, dW: wAvg && prevAvg ? wAvg - prevAvg : null, sleep: A((d) => sleepHours(d.sleep)), cur: n === cur.n });
    if (wAvg) prevAvg = wAvg;
  }
  return rows;
}
// v1.127.0: en el celular, cada semana en una fila (la tabla completa sigue debajo, plegada)
function weeksList(rows, noPh) {
  const f1 = (v) => String(r1(v)).replace(".", ",");
  return rows.slice().reverse().map((r) => `<div class="wrow ${r.cur ? "cur" : ""}"><div class="wr-t">${noPh ? "" : `<i style="background:${phaseColor(r.t.phase)}"></i>`}<b>Semana ${r.n}</b><small>${fmtDate(r.w.first).replace(/^\S+ /, "")} al ${fmtDate(r.w.last).replace(/^\S+ /, "")}</small>${r.cur ? '<span class="badge">en curso</span>' : ""}</div>
    <div class="wr-n">${[[r.kcal ? r0(r.kcal).toLocaleString("es-CL") : "—", "kcal"], [r.weight ? f1(r.weight) : "—", r.dW != null && Math.abs(r.dW) >= 0.05 ? `kg (${r.dW > 0 ? "+" : "−"}${f1(Math.abs(r.dW))})` : "kg"], [r.ses, "entrenos"], [r.steps ? kfmt(r0(r.steps)) : "—", "pasos"], [r.sleep ? f1(r.sleep) + " h" : "—", "sueño"], [r.reg, "días reg."]].map(([v, l]) => `<div><b>${v}</b><small>${l}</small></div>`).join("")}</div></div>`).join("");
}
export function weeksTable(raw, days, routines, sessions, today = ymd()) {
  const noPh = raw.service === "entrenamiento"; // solo entrenamiento: sin etapas nutricionales (muestra el objetivo de su calculadora)
  const rows = weeksData(raw, days, routines, sessions, today);
  let curPh = "";
  const cell = (v, goal, f = r0, k = "") => v == null || v === 0 ? `<td class="dim">—</td>` : `<td class="${judge(k, v, goal, curPh)}">${f(v)}</td>`;
  return `<div class="scroll-x wk-scroll"><table class="xl"><thead>
    <tr><th></th><th colspan="2">Coaching</th><th colspan="5">Nutrición (registro)</th><th colspan="6">Métricas diarias</th><th colspan="6">Metas</th></tr>
    <tr><th>Sem.</th><th>Fecha</th><th>${noPh ? "Objetivo" : "Etapa"}</th><th>Días reg.</th><th>Kcal</th><th>CHO</th><th>Lip</th><th>Prot</th><th>Sesiones</th><th>Pasos</th><th>Cardio</th><th>Agua</th><th>Peso prom.</th><th>Sueño</th><th>Kcal</th><th>CHO</th><th>Lip</th><th>Prot</th><th>Agua</th><th>Pasos</th></tr></thead>
    <tbody>${rows.map((r) => { curPh = r.t.phase || ""; return `<tr class="${r.cur ? "cur" : ""}"><td>${r.n}</td><td>${fmtDate(r.w.first)}</td><td>${noPh ? `<span class="muted small">${esc(r.t.selfGoal || "—")}</span>` : `<span class="ph" style="background:${phaseColor(r.t.phase)}">${esc(r.t.phase || "—")}</span>`}</td>
      <td>${r.reg}</td>${cell(r.kcal, r.t.kcal, r0, "kcal")}${cell(r.cho, r.t.cho, r0, "cho")}${cell(r.fat, r.t.fat, r0, "fat")}${cell(r.prot, r.t.prot, r0, "prot")}<td>${r.ses}</td>${cell(r.steps, r.t.steps, (v) => r0(v).toLocaleString("es-CL"), "steps")}<td>${r.cardio ? r.cardio + " min" : "—"}</td>${cell(r.water, r.t.water, (v) => r1(v / 1000) + " L", "water")}
      <td>${r.weight ? r1(r.weight) + (r.dW != null ? ` <small class="muted">(${r.dW > 0 ? "+" : ""}${r1(r.dW)})</small>` : "") : "—"}</td><td style="color:${sleepColor(r.sleep)}">${r.sleep ? r1(r.sleep) + " h" : "—"}</td>
      <td class="muted">${r.t.kcal || "—"}</td><td class="muted">${r.t.cho || "—"}</td><td class="muted">${r.t.fat || "—"}</td><td class="muted">${r.t.prot || "—"}</td><td class="muted">${r.t.water ? r1(r.t.water / 1000) + " L" : "—"}</td><td class="muted">${(r.t.steps || 0).toLocaleString("es-CL")}</td></tr>`; }).join("")}</tbody></table></div>
    <div class="legend small"><span><i class="okc"></i>en meta</span><span><i class="lowc"></i>ojo</span><span><i class="hic"></i>lejos de la meta</span></div>`;
}
// Mes que se ve en el calendario nutricional del Timeline (se puede avanzar o retroceder)
const TLM = { m: null };
act("tlMonthC", (el) => { TLM.m = el.dataset.m; refresh(); });
// v1.124.0 (Joaquín): tocar Calorías en el inicio abre cómo va la semana: cada día con sus calorías y macros y el promedio vs la meta
let WKN = 0; // semanas hacia atrás
async function weekNutView() {
  const raw = S.raw || {}, today = ymd(), base = weekInfo(raw, today), w = weekInfo(raw, addDays(base.first, -7 * WKN)), t = applyStage(raw, w.first);
  const days = await getDays(w.first, w.last), ph = t.phase || "";
  const D3 = ["Dom", "Lun", "Mar", "Mié", "Jue", "Vie", "Sáb"];
  const rows = w.days.map((d) => { const x = days[d] || {}, reg = Object.values(x.meals || {}).some((m) => m.length); return { d, reg, fut: d > today, T: reg ? dayTotals(x) : null }; });
  const R = rows.filter((r) => r.reg), av = (k) => (R.length ? R.reduce((a, r) => a + r.T[k], 0) / R.length : null);
  const goal = { kcal: t.kcal, cho: t.cho, fat: t.fat, prot: t.prot };
  const cell = (k, v) => (v == null ? `<td class="dim">—</td>` : `<td class="${judge(k, v, goal[k], ph)}">${r0(v).toLocaleString("es-CL")}</td>`);
  return `${head("Tu semana", "inicio")}
  <div class="card"><div class="row between"><button class="icon-btn" data-a="wkNav" data-n="1">‹</button><div class="center"><b>Semana ${w.n}</b><div class="muted small">${fmtDate(w.first)} – ${fmtDate(w.last)}${ph ? ` · ${esc(ph)}` : ""}</div></div><button class="icon-btn" data-a="wkNav" data-n="-1" ${WKN ? "" : "disabled"}>›</button></div>
  <div class="stats3 mt"><div><b>${R.length}/${rows.filter((r) => !r.fut).length || 0}</b><small>Días registrados</small></div><div><b>${av("kcal") != null ? r0(av("kcal")).toLocaleString("es-CL") : "—"}</b><small>Kcal promedio</small></div><div><b>${goal.kcal ? (+goal.kcal).toLocaleString("es-CL") : "—"}</b><small>Tu meta</small></div></div></div>
  <div class="card" style="padding:8px"><table class="xl wkn"><thead><tr><th></th><th>Kcal</th><th>CHO</th><th>Lip</th><th>Prot</th></tr></thead><tbody>
    ${rows.map((r) => `<tr class="${r.d === today ? "cur" : ""}" ${r.reg ? `data-a="wkDay" data-d="${r.d}" role="button"` : ""}><td><b>${D3[parseYmd(r.d).getDay()]}</b> <small class="muted">${parseYmd(r.d).getDate()}</small></td>${r.reg ? ["kcal", "cho", "fat", "prot"].map((k) => cell(k, r.T[k])).join("") : `<td colspan="4" class="dim small">${r.fut ? "" : "sin registro"}</td>`}</tr>`).join("")}
    <tr class="avgrow"><td><b>Promedio</b></td>${["kcal", "cho", "fat", "prot"].map((k) => cell(k, av(k))).join("")}</tr>
    <tr class="goalrow"><td><b>🎯 Meta</b></td>${["kcal", "cho", "fat", "prot"].map((k) => `<td>${goal[k] ? r0(goal[k]).toLocaleString("es-CL") : "—"}</td>`).join("")}</tr>
  </tbody></table>
  <div class="legend small"><span><i class="okc"></i>en meta</span><span><i class="lowc"></i>ojo</span><span><i class="hic"></i>lejos de la meta</span></div>
  <p class="muted small center">Toca un día para ver lo que comiste.</p></div>
  ${has("prog_timeline") ? `<a class="btn block" href="#timeline">Ver todas las semanas (Timeline)</a>` : ""}`;
}
act("wkNav", (el) => { WKN = Math.max(0, WKN + +el.dataset.n); refresh(); });
act("wkDay", (el) => { S.date = el.dataset.d; go("comida"); });
async function timelineView() {
  const raw = S.raw || {}, today = ymd(), cur = weekInfo(raw, today);
  const [days, routines, sessions] = await Promise.all([getDays(raw.startDate || addDays(today, -90), today), getRoutines(S.cid), getSessions(S.cid)]);
  const st = [...(raw.stages || [])].sort((a, b) => a.from - b.from);
  const next = st.find((s) => +s.from > cur.n), curStage = stageAt(raw, today);
  return `${head("Timeline", "progreso")}
  ${has("macro_guide") ? (() => { const sc = raw.selfCalc; return `<a class="card" href="#calc"><div class="card-t">Tu objetivo</div>${sc?.kcal ? `<b>${esc(sc.goalName || "")}</b> · ${(+sc.kcal).toLocaleString("es-CL")} kcal · P ${sc.prot} · G ${sc.fat} · C ${sc.cho} g<div class="muted small">Lo eliges tú en tu calculadora de macros · toca para ajustarlo</div>` : `<span class="muted small">Aún no calculas tus macros: toca para hacerlo.</span>`}</a>`; })()
  : `${curStage ? `<div class="card stagehero" style="--pc:${phaseColor(curStage.phase)}"><small>Tu etapa · semanas ${curStage.from} a ${curStage.to}</small><b>${esc(curStage.phase)}</b><div class="stdots">${Array.from({ length: Math.min(24, curStage.to - curStage.from + 1) }, (_, k) => `<i class="${+curStage.from + k < cur.n ? "ok" : +curStage.from + k === cur.n ? "now" : ""}"></i>`).join("")}</div><p>Vas en la semana ${cur.n}.${next ? ` Después viene ${esc(next.phase.toLowerCase())}, desde la semana ${next.from}.` : ""}${curStage.note ? ` ${esc(curStage.note)}` : ""}</p></div>` : ""}<div class="card"><div class="card-t">Calendario nutricional</div>${monthCal(raw, { month: TLM.m || today.slice(0, 7), nav: "tlMonthC" })}
  ${!curStage && next ? `<div class="small muted">Próxima etapa: <b style="color:${phaseColor(next.phase)}">${esc(next.phase)}</b> desde la semana ${next.from}</div>` : ""}</div>`}
  ${has("feedback") ? await fbHistoryCard() : ""}
  <div class="card wlist"><div class="card-t">Semana a semana <small class="muted">promedios</small></div>${weeksList(weeksData(raw, days, routines, sessions, today), has("macro_guide"))}</div>
  <details class="card wfull"><summary class="card-t">Ver la tabla completa con tus metas</summary>${weeksTable(raw, days, routines, sessions, today)}</details>
`;
}
// v1.108 (Joaquín): todas las retroalimentaciones que te mandó tu coach, semana a semana, para verlas aunque
// ya haya pasado la semana para la que eran (en el inicio solo aparece la de la semana en curso).
let FBH = [];
async function fbHistory() {
  const [fbs, reps] = await Promise.all([db.list(`${P()}/feedbacks`).catch(() => []), db.list(`${P()}/fbreplies`).catch(() => [])]);
  const R = Object.fromEntries(reps.map((r) => [r.id, r]));
  return (FBH = fbs.filter((f) => f.at && (f.videoUrl || f.points?.length || f.text || f.videoDeleted))
    .map((f) => { const r = R[f.id], v = Math.round(Math.max(+r?.viewed || 0, r?.rating || r?.duda || r?.falto ? 100 : 0)); return { ...f, week: f.week || f.id, forN: fbFor(f.week || f.id), v }; })
    .sort((a, b) => (b.forN || 0) - (a.forN || 0)));
}
async function fbHistoryCard() {
  const L = await fbHistory(); if (!L.length) return "";
  const n = nowN(S.raw || {}), pend = L.filter((f) => f.videoUrl && f.v < 90).length;
  return `<div class="card fbhist"><div class="card-t">${duo("retro")} Mi retroalimentación${pend ? ` <span class="badge r">${pend} sin ver</span>` : ""}</div>
    <p class="muted small">Los videos que te mandó tu coach, semana a semana. Si alguno no lo alcanzaste a ver, puedes verlo acá.</p>
    <div class="list">${L.map((f) => { const st = f.videoDeleted && !f.videoUrl ? "El video ya no está disponible" : !f.videoUrl ? "Toca para leerla" : f.v >= 90 ? "✓ Vista" : f.v ? `Llevas el ${f.v} %` : "Sin ver";
      return `<a role="button" tabindex="0" data-a="openFeedback" data-w="${esc(f.id)}"><span>${f.forN === n ? "Para esta semana" : "Semana " + f.forN} <small>${f.forN === n ? "Semana " + f.forN + " · " : ""}${fmtDate(ymd(new Date(f.at)))} · ${st}</small>${f.videoUrl && f.v < 90 ? `<div class="vbar"><i style="width:${Math.max(3, f.v)}%"></i></div>` : ""}</span>${f.videoUrl && f.v < 90 ? `<span class="badge ${f.v ? "y" : "r"}">${f.v ? "A medias" : "Nuevo"}</span>` : I.chev}</a>`; }).join("")}</div></div>`;
}
