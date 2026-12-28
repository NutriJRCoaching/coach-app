// v1.80 (pedido de Joaquín, 5-dic): orden real de los ejercicios, preguntas de antes de entrenar y "¿qué tan preparado llegó?" (este último SOLO lo ve el coach).
// Lo usan la app del cliente (sesión, resumen, calendario) y el panel del coach (Entrenamiento y Check-in).
import { esc, fmtDate, addDays, sleepHours, sum, dayTotals, pad } from "./util.js";
import { applyStage, exg } from "./data.js";

// ---------------------------------------------------------------- ORDEN
// v1.80.1 (Joaquín): el orden real lo indica el cliente al terminar. "¿Pudiste seguir el orden?" Sí → el planificado;
// No → ordena la lista (survey.realOrder = índices de s.exercises). Sin respuesta → no se sabe (null).
export function execOrder(s) {
  const sv = s?.survey || {}, E = s?.exercises || [];
  const done = (e) => (e.sets || []).some((x) => x.w !== "" || x.r !== "");
  if (sv.orden === "no" && (sv.realOrder || []).length) return sv.realOrder.filter((k) => E[k]).map((k) => ({ e: E[k], k }));
  if (sv.orden === "si") return E.map((e, k) => ({ e, k })).filter((x) => done(x.e));
  return null;
}
// Posición planificada (1, 2, 3… sin contar extras) de cada ejercicio de la sesión
const planPos = (s, k) => (s.exercises || []).slice(0, k + 1).filter((e) => !e.extra).length;
// { changed, seq: [{name, plan, real, extra}], moved: [nombres que se hicieron antes de lo que tocaba] }
export function orderInfo(s) {
  const O = execOrder(s); if (!O) return null;
  const seq = O.map((x, i) => ({ name: exg(x.e.name), plan: x.e.extra ? null : planPos(s, x.k), real: i + 1, extra: !!x.e.extra, k: x.k }));
  const P = seq.filter((x) => !x.extra).map((x) => x.plan);
  let changed = false; for (let i = 1; i < P.length; i++) if (P[i] < P[i - 1]) changed = true;
  // "movidos": los que se hicieron antes que alguno que en la rutina iba primero
  const moved = []; const main = seq.filter((x) => !x.extra);
  main.forEach((x, i) => { if (main.slice(0, i).some((y) => y.plan > x.plan)) return; if (main.slice(i + 1).some((y) => y.plan < x.plan)) moved.push(x.name); });
  return { changed, seq, moved };
}
// Lugar del ejercicio k hoy = el de la rutina (sin contar extras)
export function realPos(s, k) { const me = s.exercises[k]; return !me || me.extra ? null : planPos(s, k); }
// Última sesión terminada de la MISMA rutina con orden conocido
export function lastOrdered(sessions, s) {
  return (sessions || []).filter((x) => x.status === "fin" && x.id !== s.id && x.routineId && x.routineId === s.routineId && (x.startedAt || 0) < (s.startedAt || Infinity) && execOrder(x))
    .sort((a, b) => (b.startedAt || 0) - (a.startedAt || 0))[0] || null;
}
const ord = (n) => n + "°";
// Línea para la sesión de hoy: "La última vez (sáb 28) lo hiciste en 1° lugar · hoy va en 2°, después de Remo"
export function orderNote(sessions, s, k) {
  const ex = s.exercises[k]; if (!ex || ex.extra) return "";
  const L = lastOrdered(sessions, s); if (!L) return "";
  const oi = orderInfo(L), m = oi?.seq.find((x) => !x.extra && (L.exercises[x.k].exId === ex.exId || L.exercises[x.k].name === ex.name)); if (!m) return "";
  const lastPos = oi.seq.filter((x) => !x.extra && x.real < m.real).length + 1, now = realPos(s, k);
  if (!now || lastPos === now) return "";
  const before = oi.seq.filter((x) => !x.extra && x.real < m.real).map((x) => x.name);
  return `<div class="ordnote">🔀 La última vez (${fmtDate(L.date)}) lo hiciste en <b>${ord(lastPos)} lugar</b>${before.length ? `, después de ${esc(before.slice(-2).join(" y "))}` : ", al principio"} · en tu rutina va <b>${ord(now)}</b>. Puede cambiar tu rendimiento.</div>`;
}
// Aviso arriba de la sesión si la última vez de esta rutina cambió el orden
export function lastOrderCard(sessions, s) {
  const L = lastOrdered(sessions, s), oi = L && orderInfo(L); if (!oi?.changed) return "";
  return `<div class="ordcard"><b>🔀 La última vez (${fmtDate(L.date)}) cambiaste el orden</b><span>${oi.seq.filter((x) => !x.extra).map((x) => `${x.real}. ${esc(x.name)}`).join(" · ")}</span><small class="muted">Fíjate si te rinde distinto según qué haces primero.</small></div>`;
}
// Bloque para el resumen / panel: orden en que entrenó y si cambió
export function orderHtml(s, { coach = false } = {}) {
  const oi = orderInfo(s); if (!oi) return "";
  const main = oi.seq.filter((x) => !x.extra || coach);
  if (!oi.changed && !coach) return "";
  return `<div class="ordbox ${oi.changed ? "chg" : ""}"><b>${oi.changed ? "🔀 Cambió el orden de la rutina" : "Orden de la rutina: el planificado ✓"}</b>
    ${oi.changed ? `<ol>${main.map((x) => `<li>${esc(x.name)}${x.extra ? ' <small class="muted">(extra)</small>' : x.plan !== oi.seq.filter((y) => !y.extra && y.real <= x.real).length ? ` <small class="muted">· en la rutina iba ${ord(x.plan)}</small>` : ""}</li>`).join("")}</ol>` : ""}</div>`;
}

// ---------------------------------------------------------------- ANTES DE ENTRENAR (preguntas al terminar)
// Lo ideal está definido aquí, en un solo lugar (Joaquín puede cambiarlo): g = al punto · y = a medias · r = lejos
// v1.112.0–1 (criterios de Joaquín, 14-dic): "comí más" sigue en amarillo (pudo rendirle o dejarlo hinchado); verde de 30 min a 2,5 h, amarillo desde 2,5 h;
// menos de 30 min en verde SOLO si comió lo que le tocaba (ej. un preentreno rápido o lo primero al despertar, si eso le indicaste),
// si no, amarillo (ver mealSt). Agua antes de entrenar: 600 ml es el mínimo.
export const PRE_MEAL = [["lt15", "Menos de 15 min", "y"], ["15_30", "15 a 30 min", "y"], ["30_60", "30 min a 1 h", "g"], ["1_2", "1 a 2 h", "g"], ["2_25", "2 a 2,5 h", "g"], ["25_3", "2,5 a 3 h", "y"], ["gt3", "Más de 3 h", "y"], ["ayuno", "No comí (en ayunas)", "r"]];
export const PRE_FOOD = [["todo", "Sí, lo que tocaba", "g"], ["menos", "Comí menos", "y"], ["mas", "Comí más", "y"], ["nada", "No comí", "r"]];
export const PRE_WATER = [["lt600", "Menos de 600 ml", "y"], ["600_1", "600 ml a 1 L", "g"], ["1_15", "1 a 1,5 L", "g"], ["gt15", "1,5 L o más", "g"]];
// Respuestas guardadas con las opciones antiguas de agua (antes de v1.112.0)
const OLD = [["lt500", "Menos de 500 ml", "y"], ["500_1", "500 ml a 1 L", "g"]], OLD_MEAL = [["2_3", "2 a 3 h", "y"]];
const lab = (L, v) => L.find((x) => x[0] === v) || (L === PRE_WATER ? OLD : L === PRE_MEAL ? OLD_MEAL : []).find((x) => x[0] === v);
const SHORT = ["lt15", "15_30"];
const mealSt = (m, food) => (!m ? "" : SHORT.includes(m[0]) ? (food === "todo" ? "g" : "y") : m[2]);

// ---------------------------------------------------------------- PREPARACIÓN
// Mira lo que anotó el día anterior (agua, pasos), su sueño de esa noche y lo que contestó al terminar (comida y agua antes de entrenar).
// Cada punto: g (al punto) / y (a medias) / r (lejos) / "" (sin dato). Nota = promedio de los que tienen dato.
const pct = (v, goal) => (goal ? v / goal : null);
const byPct = (p) => (p == null ? "" : p >= 0.95 ? "g" : p >= 0.8 ? "y" : "r");
const byPct90 = (p) => (p == null ? "" : p >= 0.9 ? "g" : p >= 0.8 ? "y" : "r"); // pasos (v1.112.0): 90 % ya está bien
export function readiness(c, s, day, yday) {
  const sv = s.survey || {}, it = [];
  const wY = sum(yday?.water || [], (x) => x.ml), wGoal = c.water || 2500;
  it.push({ k: "aguaY", l: "Agua del día anterior", v: yday?.water?.length ? `${(wY / 1000).toLocaleString("es-CL", { maximumFractionDigits: 1 })} de ${(wGoal / 1000).toLocaleString("es-CL", { maximumFractionDigits: 1 })} L` : "Sin registro", st: yday?.water?.length ? byPct(pct(wY, wGoal)) : "" });
  const stG = c.steps || 8000;
  it.push({ k: "pasosY", l: "Pasos del día anterior", v: yday?.steps != null ? `${(+yday.steps).toLocaleString("es-CL")} de ${stG.toLocaleString("es-CL")}` : "Sin registro", st: yday?.steps != null ? byPct90(pct(+yday.steps, stG)) : "" });
  // v1.105.4 (Joaquín): carbohidratos del día anterior vs su meta de ese día (la de su etapa). Al punto ≥ 90 %, a medias 75–89 %, lejos < 75 %
  const ate = Object.values(yday?.meals || {}).some((L) => (L || []).length), choG = s.date ? +applyStage(c, addDays(s.date, -1)).cho || 0 : 0, choY = ate ? Math.round(dayTotals(yday).cho || 0) : null;
  if (choG) it.push({ k: "choY", l: "Carbohidratos del día anterior", v: choY != null ? `${choY} de ${choG} g (${Math.round((choY / choG) * 100)} %)` : "Sin registro", st: choY == null ? "" : choY / choG >= 0.9 ? "g" : choY / choG >= 0.75 ? "y" : "r" });
  const sl = sleepHours(day?.sleep), slG = +c.sleep || 8;
  it.push({ k: "sueno", l: "Sueño de la noche anterior", v: sl != null ? `${Math.floor(sl)} h ${pad(Math.round((sl % 1) * 60))} min de ${slG} h` : "Sin registro", st: sl == null ? "" : sl >= slG - 0.5 ? "g" : sl >= slG - 1.5 ? "y" : "r" });
  const f = lab(PRE_FOOD, sv.preComida), m = lab(PRE_MEAL, sv.preHora), a = lab(PRE_WATER, sv.preAgua);
  it.push({ k: "comida", l: "Comida antes de entrenar", v: f ? f[1] : "Sin responder", st: f ? f[2] : "" });
  it.push({ k: "hora", l: "Cuánto antes comió", v: m ? m[1] : "Sin responder", st: mealSt(m, sv.preComida) });
  it.push({ k: "aguaH", l: "Agua antes de entrenar", v: a ? a[1] : "Sin responder", st: a ? a[2] : "" });
  const known = it.filter((x) => x.st), score = known.length ? Math.round((sum(known, (x) => (x.st === "g" ? 1 : x.st === "y" ? 0.5 : 0)) / known.length) * 100) : null;
  // Lo registrado en la app antes de la hora de inicio (solo como dato: a veces se anota más tarde de lo que se come)
  const t0 = s.startedAt ? new Date(s.startedAt) : null, hh = t0 ? `${pad(t0.getHours())}:${pad(t0.getMinutes())}` : null;
  let logged = null;
  if (day && hh) {
    const meals = {}; for (const [k, L] of Object.entries(day.meals || {})) { const b = (L || []).filter((x) => x.t && x.t <= hh); if (b.length) meals[k] = b; }
    const tt = dayTotals({ meals }), w = sum((day.water || []).filter((x) => x.t && x.t <= hh), (x) => x.ml);
    logged = { kcal: Math.round(tt.kcal || 0), cho: Math.round(tt.cho || 0), prot: Math.round(tt.prot || 0), water: w, hh };
  }
  return { items: it, score, n: known.length, logged };
}
const DOT = { g: "Al punto", y: "A medias", r: "Lejos", "": "Sin dato" };
export function readyHtml(R, { title = "¿Qué tan preparado llegaste?", client = false } = {}) {
  if (!R) return "";
  const lv = R.score == null ? "" : R.score >= 85 ? "g" : R.score >= 60 ? "y" : "r";
  return `<div class="ready"><div class="row between"><b>${esc(title)}</b>${R.score != null ? `<span class="rscore ${lv}">${R.score} %</span>` : ""}</div>
    ${R.items.map((x) => `<div class="rrow"><i class="rdot ${x.st}" title="${DOT[x.st]}"></i><span>${esc(x.l)}</span><b>${esc(x.v)}</b></div>`).join("")}
    ${R.logged && (R.logged.kcal || R.logged.water) ? `<small class="muted">Anotado en la app antes de las ${R.logged.hh}: ${R.logged.kcal} kcal · C ${R.logged.cho} g · P ${R.logged.prot} g · agua ${R.logged.water} ml (a veces se anota más tarde de lo que se come).</small>` : ""}
    ${critHtml(R, client)}</div>`;
}
// v1.80.3 (Joaquín): criterios del %, desplegable (se abre al tocar el % en el panel)
const PTS = { g: 1, y: 0.5, r: 0 };
const lst = (L) => ["g", "y", "r"].map((c) => { const o = L.filter((x) => x[2] === c).map((x) => x[1][0].toLowerCase() + x[1].slice(1)); return o.length ? `<span class="rdot ${c}"></span> ${o.join(", ")}` : ""; }).filter(Boolean).join("<br>");
function critHtml(R, client = false) {
  const C = [
    ["Agua del día anterior", `<span class="rdot g"></span> 95 % de su meta o más<br><span class="rdot y"></span> 80 a 94 %<br><span class="rdot r"></span> menos de 80 %`],
    ["Pasos del día anterior", `<span class="rdot g"></span> 90 % de su meta o más<br><span class="rdot y"></span> 80 a 89 %<br><span class="rdot r"></span> menos de 80 %`],
    ["Carbohidratos del día anterior", `<span class="rdot g"></span> 90 % de su meta o más<br><span class="rdot y"></span> 75 a 89 %<br><span class="rdot r"></span> menos de 75 %`],
    ["Sueño de la noche anterior", `<span class="rdot g"></span> hasta 30 min menos que su meta (o más)<br><span class="rdot y"></span> entre 30 min y 1 h 30 min menos<br><span class="rdot r"></span> más de 1 h 30 min menos`],
    ["Comida antes de entrenar", lst(PRE_FOOD)], ["Cuánto antes comió", `<span class="rdot g"></span> 30 min a 2,5 h; menos de 30 min si comió lo que le tocaba (ej. preentreno rápido)<br><span class="rdot y"></span> menos de 30 min sin comer lo que tocaba, 2,5 h o más<br><span class="rdot r"></span> no comió (en ayunas)`], ["Agua antes de entrenar", lst(PRE_WATER)],
  ];
  const K = R.items.filter((x) => x.st), cnt = (c) => K.filter((x) => x.st === c).length, pts = K.reduce((a, x) => a + PTS[x.st], 0);
  return `<details class="rcrit"><summary class="small">¿Cómo se calcula el %?</summary>
    <p class="small">Cada punto con dato vale: <span class="rdot g"></span> al punto = 1 · <span class="rdot y"></span> a medias = 0,5 · <span class="rdot r"></span> lejos = 0. El % es el promedio de los puntos <b>que tienen dato</b> (los "sin registro" o "sin responder" no cuentan).</p>
    ${K.length ? `<p class="small"><b>${client ? "Hoy" : "Esta sesión"}:</b> ${cnt("g")} al punto, ${cnt("y")} a medias, ${cnt("r")} lejos${R.items.length - K.length ? `, ${R.items.length - K.length} sin dato` : ""} → ${pts.toLocaleString("es-CL")} de ${K.length} = <b>${R.score} %</b>. Verde desde 85 %, amarillo 60 a 84 %, rojo bajo 60 %.</p>` : ""}
    <div class="rcl">${C.map(([t, d]) => `<div><b>${t}</b><div class="small">${d}</div></div>`).join("")}</div>
    ${client ? `<small class="muted">Las metas de agua, pasos, sueño y carbohidratos son las de tu plan.</small>` : `<small class="muted">Las metas de agua, pasos, sueño y carbohidratos (la de su etapa ese día) son las que le pusiste al cliente. Lo ideal de las 3 preguntas está en sessinfo.js (PRE_FOOD, PRE_MEAL, PRE_WATER): dime si quieres cambiarlo.</small>`}</details>`;
}
// Respuestas de la encuesta en texto corto (panel)
export function surveyPills(sv = {}) {
  const f = lab(PRE_FOOD, sv.preComida), m = lab(PRE_MEAL, sv.preHora), a = lab(PRE_WATER, sv.preAgua);
  return [f && `🍽️ ${f[1]}`, m && `⏱️ Comió ${m[0] === "ayuno" ? "nada (ayunas)" : m[1].toLowerCase() + " antes"}`, a && `💧 ${a[1]} antes`].filter(Boolean).map((t) => `<span class="pill">${esc(t)}</span>`).join("");
}
// Notas de un día para el calendario: { date, sessions }
export const dayKeyBefore = (d) => addDays(d, -1);
