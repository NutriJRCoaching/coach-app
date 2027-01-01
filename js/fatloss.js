// Pérdida de grasa (panel del coach): proyección a la meta, números de partida y seguimiento semanal.
// Reglas tomadas de un manual y una planilla de definición que usa Joaquín, cruzadas con los datos reales del cliente (rangos de ritmo por % de grasa, déficit 20 %, proteína 2,2–3,3 g/kg,
// grasa 15–30 %, fibra 14 g/1.000 kcal, pasos ≥ 7.000 y cardio suave bajo 10.000). Son puntos de partida: nada se aplica solo.
import { db } from "./db.js";
import { refresh } from "./state.js";
import { act, toast, lineChart, confirmBox } from "./ui.js";
import { esc, ymd, addDays, diffDays, fmtDate, weekInfo, dayTotals, num, sleepHours } from "./util.js";
import { getDays, getClient, weightCorr, foodCounts, progPhotos, stageAt, applyStage, getSessions, maintEstimate } from "./data.js";

export const minBf = (sex) => (sex === "F" ? 18 : 8);
export const fiberFor = (kcal) => Math.round((14 * kcal) / 1000);
// Ritmo semanal (% del peso): [suave, el de la planilla, rápido]. Las mujeres usan los mismos tramos 10 puntos más arriba.
export function rateBand(bf, sex) {
  const b = Math.round((sex === "F" ? bf - 10 : bf) * 1e4) / 1e4;
  return b >= 25 ? [1, 1.25, 1.5] : b >= 20 ? [1, 1, 1] : b > 15 ? [0.7, 1, 1] : b >= 10 ? [0.7, 0.7, 0.7] : [0.5, 0.6, 0.7];
}
const SPEED = { suave: 0, medio: 1, rapido: 2 };
// Semana a semana: el peso baja un % del peso actual y el ritmo cambia al cruzar un tramo (se supone que la masa libre de grasa se mantiene).
export function project(w0, bf0, bfGoal, sex, speed = "medio") {
  const ffm = w0 * (1 - bf0 / 100), target = ffm / (1 - bfGoal / 100), weeks = [w0], phases = [];
  let w = w0;
  while (w > target + 0.05 && weeks.length <= 104) {
    const r = rateBand((1 - ffm / w) * 100, sex)[SPEED[speed] ?? 1], next = Math.max(target, w * (1 - r / 100));
    const p = phases[phases.length - 1];
    if (p && p.rate === r) { p.to = next; p.n++; } else phases.push({ rate: r, from: w, to: next, n: 1 });
    weeks.push((w = next));
  }
  return { ffm, target, lose: Math.max(0, w0 - target), weeks, phases };
}

const n1 = (v) => (v == null ? "—" : String(Math.round(v * 10) / 10).replace(".", ","));
const n0 = (v) => (v == null ? "—" : Math.round(v).toLocaleString("es-CL"));
const mean = (v) => (v.length ? v.reduce((a, b) => a + b, 0) / v.length : null);
const range = (from, n) => Array.from({ length: n }, (_, i) => addDays(from, i));

const DEFICIT_PHASES = ["Déficit leve", "Déficit moderado", "Déficit agresivo", "Mini cut"];
const txt = (v) => (Array.isArray(v) ? v.join(", ") : v == null ? "" : String(v));

// Lo que dicen sus datos de las últimas 4 semanas (hasta ayer) y su último check-in
function realData(c, days, sessions, checkins) {
  const today = ymd(), ds = range(addDays(today, -28), 28), E = maintEstimate(c, days, 4);
  const first = ds.find((d) => days[d]) || today, weeks = Math.max(1, Math.min(4, diffDays(today, first) / 7));
  const cardio = ds.flatMap((d) => days[d]?.cardio || []);
  const trained = sessions.filter((s) => s.status === "fin" && s.startedAt && ds.includes(ymd(new Date(s.startedAt)))).length;
  const ci = [...checkins].sort((a, b) => b.id.localeCompare(a.id))[0] || null;
  return { E, steps: mean(ds.map((d) => +days[d]?.steps).filter(Boolean)), sleep: mean(ds.map((d) => sleepHours(days[d]?.sleep)).filter(Boolean)),
    cardioWeek: cardio.length / weeks, cardioMin: cardio.reduce((a, x) => a + (+x.min || 0), 0) / weeks, trainWeek: trained / weeks, ci };
}
// Señales para revisar el déficit. Es un criterio propuesto (no viene de la planilla): el coach decide.
function signals(R, kcal, def) {
  const k = R.ci || {}, out = [];
  const hungry = +k.nHambre >= 7 || /hambriento/i.test(txt(k.hambre)), tired = !!+k.nEnergia && +k.nEnergia <= 2, slept = R.sleep != null && R.sleep < 6.5;
  const soft = [hungry && "hambre alta", tired && "energía baja", slept && `duerme ${n1(R.sleep)} h`].filter(Boolean);
  if (soft.length && def > 15) out.push({ t: `${soft.join(", ")}: parte con un déficit más suave (15 %).`, def: 15 });
  if ((+k.nAdh && +k.nAdh <= 6) || /menos del 50|50–70/i.test(txt(k.adhPlan))) out.push({ t: "Le está costando seguir el plan: resuelve eso antes de bajar más las calorías." });
  const E = R.E;
  if (kcal && E.kAvg && E.nK >= 10 && E.kAvg <= kcal && E.pctWeek != null && E.pctWeek > -0.2)
    out.push({ t: "Ya anota tanto o menos que la meta propuesta y el peso casi no baja: revisa cómo registra, o asienta la mantención primero." });
  return out;
}

export async function fatLossView(c, formulaKcal) {
  const cut = c.cut || {}, today = ymd(), sex = c.sex;
  const start = cut.start || today, bf0 = +cut.bfStart || +c.bodyFat || null, goal = +cut.bfGoal || null;
  const [days, sessions, photos, checkins, measures] = await Promise.all([getDays(addDays(start < today ? start : today, -45), today, c.id), getSessions(c.id),
    db.list(`clients/${c.id}/photos`), db.list(`clients/${c.id}/checkins`), db.list(`clients/${c.id}/measures`)]);
  const R = realData(c, days, sessions, checkins), E = R.E;
  const weights = (from, n) => range(from, n).map((d) => weightCorr(days[d])).filter(Boolean);
  const lastW = Object.keys(days).sort().map((d) => weightCorr(days[d])).filter(Boolean).pop() || +c.weightStart || null;
  const now = mean(weights(addDays(today, -6), 7)) || lastW;
  // Peso de partida: promedio de los 7 días previos al inicio; si no hay, de la primera semana
  const before = weights(addDays(start, -7), 7), first = weights(start, 7);
  const w0 = (start <= today && (mean(before) || mean(first))) || lastW;

  const inp = (k, v, ph = "", type = "number", step = "any") => `<input type="${type}" step="${step}" value="${esc(v ?? "")}" placeholder="${esc(ph)}" data-a-change="flSet" data-cid="${c.id}" data-k="${k}">`;
  const sel = (k, v, opts) => `<select data-a-change="flSet" data-cid="${c.id}" data-k="${k}">${opts.map(([o, l]) => `<option value="${o}" ${o === v ? "selected" : ""}>${l}</option>`).join("")}</select>`;
  const speed = cut.speed || "medio";
  const setup = `<div class="card"><div class="card-t">1 · La meta</div><div class="grid4">
    <label>Sexo${sel("sex", sex || "", [["", "—"], ["M", "Masculino"], ["F", "Femenino"]])}</label>
    <label>Inicio de la definición${inp("start", start, "", "date")}</label>
    <label>% de grasa al partir${inp("bfStart", cut.bfStart ?? c.bodyFat, "Ej: 20")}</label>
    <label>% de grasa objetivo${inp("bfGoal", cut.bfGoal, sex === "F" ? "Ej: 24" : "Ej: 13")}</label>
    <label class="span2">Ritmo${sel("speed", speed, [["suave", "Más suave (parte baja del rango)"], ["medio", "Como la planilla"], ["rapido", "Más rápido (parte alta del rango)"]])}</label></div>`;

  let why = !sex ? "Falta el sexo." : !bf0 ? "Falta el % de grasa al partir (una estimación sirve; también lo puedes sacar de los pliegues en Progreso)." : !goal ? "Falta el % de grasa objetivo." : !w0 ? "Faltan pesajes." : "";
  if (!why && goal < minBf(sex)) why = `El objetivo mínimo es ${minBf(sex)} % (${sex === "F" ? "mujeres" : "hombres"}).`;
  if (!why && c.birth && diffDays(today, c.birth) < 18 * 365.25) why = "La planilla es solo para adultos.";
  if (!why && goal >= bf0) why = "El objetivo tiene que ser menor que el % de partida.";
  const P = why ? null : project(w0, bf0, goal, sex, speed);
  const end = P ? addDays(start, (P.weeks.length - 1) * 7) : null;
  const st = stageAt(c, today), band = bf0 ? rateBand(P && now ? Math.max(goal, (1 - P.ffm / now) * 100) : bf0, sex || "M") : null;
  const rNow = band ? band[SPEED[speed]] : null;
  const goalCard = setup + (why ? `<p class="muted small">${why}</p></div>` : `<div class="req-out">
      <div><small>Peso de partida</small><b>${n1(w0)} kg</b></div><div><small>Masa libre de grasa</small><b>${n1(P.ffm)} kg</b></div>
      <div><small>Peso meta estimado</small><b>${n1(P.target)} kg</b></div><div><small>Por bajar</small><b>${n1(P.lose)} kg</b></div>
      <div><small>Duración</small><b>${P.weeks.length - 1} semanas</b><small class="muted">hasta ${fmtDate(end)}</small></div></div>
    <table class="tbl"><tr><th>Fase</th><th>Desde</th><th>Hasta</th><th>Ritmo semanal</th><th>Semanas</th></tr>
    ${P.phases.map((p, i) => `<tr><td>${i + 1}</td><td>${n1(p.from)} kg</td><td>${n1(p.to)} kg</td><td>${n1(p.rate)} % <span class="muted">(${n1((p.from * p.rate) / 100)} kg al partir)</span></td><td>${p.n}</td></tr>`).join("")}</table>
    ${st && rNow ? `<p class="small">Ritmo que toca ahora: <b>${n1(rNow)} % por semana</b>. <button class="btn tiny" data-a="flRate" data-cid="${c.id}" data-v="${-rNow}">Ponerlo en la etapa actual (${esc(st.phase)})</button></p>` : ""}
    <p class="muted small">Semanas seguidas de déficit: cada semana en mantención corre la fecha. Es una referencia, no una línea recta: unos gramos de diferencia en una semana no piden cambiar nada.${goal < (sex === "F" ? 24 : 13) ? ` Bajo ${sex === "F" ? 24 : 13} % es muy magro: solo si de verdad le conviene.` : ""}</p></div>`);

  // ---- 2 · Números de partida
  const srcs = { real: E.tdee && E.conf !== "baja" ? E.tdee : null, ficha: +c.kcalMaint || null, formula: formulaKcal || null };
  const SRC = { real: "real, según su peso y lo que come", ficha: "la de su ficha", formula: "por fórmula" };
  const src = srcs[cut.maintSrc] ? cut.maintSrc : ["real", "ficha", "formula"].find((x) => srcs[x]);
  const maint = srcs[src] || null, def = Math.min(30, Math.max(0, cut.def ?? 20)), mf = !!cut.maintFirst;
  const gkg = +cut.prot || 2.2, fatPct = +cut.fatPct || 25, kg = now || w0;
  let planKcal = null, setPlan = "";
  let nums = `<p class="muted small">Falta la mantención: calcúlala en <a href="#coach/c/${c.id}/etapas">Etapas</a>.</p>`;
  if (maint && kg) {
    const kcal = Math.round(maint * (1 - (mf ? 0 : def) / 100)), prot = Math.round(gkg * kg), fat = Math.ceil(Math.max((kcal * fatPct) / 900, (sex === "F" ? 0.55 : 0.5) * kg));
    const cho = Math.max(0, Math.round((kcal - prot * 4 - fat * 9) / 4)), A = applyStage(c);
    planKcal = kcal;
    const ph = cut.phase || (DEFICIT_PHASES.includes(st?.phase) ? st.phase : "Déficit moderado");
    if (!mf) setPlan = `<div class="row gap small">Plan de la etapa ${sel("phase", ph, DEFICIT_PHASES.map((p) => [p, p]))}
      <button class="btn primary" data-a="flPlan" data-cid="${c.id}" data-phase="${ph}" data-kcal="${kcal}" data-prot="${prot}" data-fat="${fat}" data-cho="${cho}" data-maint="${maint}" data-kg="${Math.round(kg * 10) / 10}">Poner estas metas en ese plan</button></div>`;
    const cell = (l, v, cur, u) => `<div><small>${l}</small><b>${n0(v)} ${u}</b>${+cur ? `<small class="muted">hoy tiene ${n0(+cur)}</small>` : ""}</div>`;
    nums = `<div class="req-out">${cell("Calorías", kcal, A.kcal, "kcal")}${cell("Proteína", prot, A.prot, "g")}${cell("Grasas", fat, A.fat, "g")}${cell("Carbohidratos", cho, A.cho, "g")}${cell("Fibra", fiberFor(kcal), null, "g")}</div>
      <p class="muted small">Mantención ${n0(maint)} kcal (${SRC[src]})${mf ? ", sin déficit mientras la asienta" : ` menos ${def} %`}. Proteína y grasa sobre ${n1(kg)} kg. Mismas metas en días de entrenamiento y descanso. Las porciones y comidas se arman en <a href="#coach/c/${c.id}/plan">Plan alimentación</a>.</p>`;
  }
  const last7 = range(addDays(today, -7), 7).map((d) => +days[d]?.steps).filter(Boolean), avgSteps = mean(last7);
  const stepGoal = avgSteps == null ? null : Math.max(7000, Math.round(avgSteps / 500) * 500);

  // ---- Lo que dicen sus datos
  const box = (l, v, s = "") => `<div><small>${l}</small><b>${v}</b>${s ? `<small class="muted">${s}</small>` : ""}</div>`;
  const k = R.ci || {}, per = +c.cardio?.perWeek || 0;
  const answers = [["Adherencia", k.nAdh ? `${txt(k.nAdh)} de 10` : txt(k.adhPlan)], ["Hambre", k.nHambre ? `${txt(k.nHambre)} de 10` : txt(k.hambre)], ["Energía", k.nEnergia ? `${txt(k.nEnergia)} de 5` : ""],
    ["Antojos", txt(k.nAntojos || k.antojos)], ["Comidas fuera del plan", txt(k.nFuera)], ["Calidad del sueño", txt(k.slCal)], ["Síntomas", txt(k.sintomas)], ["Lo más difícil", txt(k.nDificil || k.nutDificil)]].filter(([, v]) => v);
  const sig = signals(R, planKcal, mf ? 0 : def);
  const realCard = `<div class="card"><div class="card-t">2 · Lo que dicen sus datos <span class="muted">· últimas 4 semanas</span></div><div class="req-out">
    ${box("Mantención real", E.tdee ? `${n0(E.tdee)} kcal` : "—", E.tdee ? `confianza ${E.conf}` : "faltan pesajes o registro")}
    ${box("Por fórmula", formulaKcal ? `${n0(formulaKcal)} kcal` : "—", c.kcalMaint ? `en su ficha: ${n0(+c.kcalMaint)}` : "")}
    ${box("Come en promedio", E.kAvg ? `${n0(E.kAvg)} kcal` : "—", `${E.nK} días completos`)}
    ${box("Tendencia del peso", E.perWeek != null ? `${E.perWeek > 0 ? "+" : ""}${n1(E.perWeek)} kg/sem` : "—", `${E.nW} pesajes`)}
    ${box("Pasos", n0(R.steps), "promedio")}
    ${box("Cardio", `${n1(R.cardioWeek)} /sem`, `${n0(R.cardioMin)} min${per ? ` · pauta ${per} /sem` : ""}`)}
    ${box("Entrenamientos", `${n1(R.trainWeek)} /sem`)}
    ${box("Sueño", R.sleep != null ? `${n1(R.sleep)} h` : "—", "promedio")}</div>
    ${answers.length ? `<p class="small"><b>Último check-in</b> (semana ${+String(k.id).slice(1)}): ${answers.map(([l, v]) => `${l}: <b>${esc(v)}</b>`).join(" · ")}</p>` : `<p class="muted small">Sin check-in todavía.</p>`}
    ${sig.map((s) => `<div class="note warnbox row between"><span>${esc(s.t)}</span>${s.def ? `<button class="btn tiny" data-a="flDef" data-cid="${c.id}" data-v="${s.def}">Usar ${s.def} %</button>` : ""}</div>`).join("")}
    <p class="muted small">La mantención real ya incluye sus pasos, cardio y entrenamientos: no se suman aparte. Las sugerencias son un criterio de partida, tú decides.</p></div>`;
  const numCard = `<div class="card"><div class="card-t">3 · El plan de partida</div><div class="grid4">
    <label>Mantención a usar${sel("maintSrc", src || "", ["real", "ficha", "formula"].filter((x) => srcs[x]).map((x) => [x, `${n0(srcs[x])} · ${x === "real" ? "real" : x === "ficha" ? "ficha" : "fórmula"}`]))}</label>
    <label>Déficit (%, máx. 30)${inp("def", def, "20")}</label><label>Proteína (g/kg, 2,2 a 3,3)${inp("prot", gkg, "2,2", "number", "0.1")}</label>
    <label>Grasas (% de kcal, 15 a 30)${inp("fatPct", fatPct, "25")}</label>
    <label>¿Mantención primero?${sel("maintFirst", mf ? "1" : "", [["", "No"], ["1", "Sí: viene de mucha dieta o come muy poco"]])}</label></div>${nums}
    <div class="req-out"><div><small>Pasos (promedio 7 días)</small><b>${n0(avgSteps)}</b><small class="muted">${last7.length} días anotados</small></div>
      <div><small>Meta de pasos para partir</small><b>${n0(stepGoal)}</b><small class="muted">mínimo 7.000</small></div>
      <div><small>Cardio suave extra</small><b>${stepGoal == null ? "—" : avgSteps >= 10000 ? "No al inicio" : Math.round(R.cardioWeek * 10) >= 20 ? "Con el que hace basta" : "2 × 15 min"}</b><small class="muted">${Math.round(R.cardioWeek * 10) >= 20 && avgSteps < 10000 ? `ya hace ${n1(R.cardioWeek)} por semana` : "a ritmo de poder conversar"}</small></div>
      ${stepGoal ? `<button class="btn small" data-a="flSteps" data-cid="${c.id}" data-v="${stepGoal}">Usar ${n0(stepGoal)} como meta de pasos</button>` : ""}</div>${setPlan}</div>`;

  // ---- Punto de partida y 3 · seguimiento
  const ci = Object.fromEntries(checkins.map((x) => [x.id, x]));
  const waistIn = (from) => { const to = addDays(from, 6), m = measures.filter((x) => x.id >= from && x.id <= to && +x.cintura).map((x) => +x.cintura); if (m.length) return m[m.length - 1]; const k = c.startDate && to >= c.startDate ? ci[weekInfo(c, to).key] : null; return num(k?.nCintura) || null; };
  const near = progPhotos(photos).filter((p) => p.at && Math.abs(diffDays(ymd(new Date(p.at)), start)) <= 10);
  const poses = ["frente", "espalda", "perfil"].filter((k) => near.some((p) => p.kind === k)).length;
  const nBase = before.length || first.length, waist0 = waistIn(addDays(start, -7)) || waistIn(start);
  const chk = (ok, t) => `<div class="small">${ok ? '<span class="badge g">✓</span>' : '<span class="badge y">Falta</span>'} ${t}</div>`;
  const startCard = `<div class="card"><div class="card-t">Punto de partida</div>
    ${chk(nBase >= 7, `Peso de 7 días seguidos, en ayunas y después del baño: ${Math.min(7, nBase)} de 7`)}
    ${chk(poses === 3, `Fotos de frente, espalda y perfil, relajado y con la misma luz: ${poses} de 3`)}
    ${chk(!!waist0, `Cintura a la altura del ombligo${waist0 ? `: ${n1(waist0)} cm` : ""}`)}</div>`;

  const nWeeks = start <= today ? Math.floor(diffDays(today, start) / 7) + 1 : 0;
  const rows = Array.from({ length: Math.min(nWeeks, 104) }, (_, i) => {
    const from = addDays(start, i * 7), ds = range(from, 7).filter((d) => d <= today), x = ds.map((d) => days[d] || {});
    const k = ci[c.startDate ? weekInfo(c, addDays(from, 6)).key : ""] || {}, food = ds.filter((d) => d < today && foodCounts(days[d])).map((d) => dayTotals(days[d]).kcal);
    return { i: i + 1, from, exp: P ? P.weeks[Math.min(i + 1, P.weeks.length - 1)] : null, w: mean(x.map(weightCorr).filter(Boolean)), waist: waistIn(from), kcal: mean(food), nk: food.length,
      steps: mean(x.map((d) => +d.steps).filter(Boolean)), cardio: x.reduce((a, d) => a + (d.cardio?.length || 0), 0), hunger: k.nHambre || k.hambre, energy: k.nEnergia, adh: k.nAdh };
  });
  // Los días anteriores a lo cargado quedan vacíos en tramos muy largos: se muestran las últimas 16 semanas
  const shown = rows.slice(-16);
  let chart = "";
  if (P) {
    const len = Math.max(P.weeks.length, rows.length + 1), labels = Array.from({ length: len }, (_, i) => "S" + i);
    chart = lineChart(labels, [{ vals: labels.map((_, i) => Math.round(P.weeks[Math.min(i, P.weeks.length - 1)] * 10) / 10), color: "#94a3b8", dash: true },
      { vals: labels.map((_, i) => { const v = i === 0 ? w0 : rows[i - 1]?.w; return v ? Math.round(v * 10) / 10 : null; }), color: "#22c55e", dots: true }], { unit: " kg", h: 220, w: 1200 })
      + `<p class="muted small">Línea punteada: esperado. Verde: su promedio de cada semana.</p>`;
  }
  const waistRows = shown.filter((r) => r.waist);
  const waistChart = waistRows.length > 1 ? `<div class="card-t">Cintura (cm)</div>${lineChart(waistRows.map((r) => "S" + r.i), [{ vals: waistRows.map((r) => r.waist), color: "#3b82f6", dots: true }], { unit: " cm", h: 160, w: 1200 })}` : "";
  const trackCard = `<div class="card scroll-x"><div class="card-t">4 · Cómo va respondiendo</div>${chart}${waistChart}
    ${shown.length ? `<table class="tbl"><tr><th>Semana</th><th>Peso esperado</th><th>Peso real</th><th>Cintura</th><th>Kcal</th><th>Pasos</th><th>Cardio</th><th>Hambre</th><th>Energía</th><th>Adherencia</th></tr>
    ${shown.map((r) => `<tr><td><b>${r.i}</b> <span class="muted small">${fmtDate(r.from)}</span></td><td>${n1(r.exp)}</td><td><b>${n1(r.w)}</b></td><td>${n1(r.waist)}</td><td>${n0(r.kcal)}${r.nk ? ` <span class="muted small">(${r.nk} d)</span>` : ""}</td><td>${n0(r.steps)}</td><td>${r.cardio || "—"}</td><td>${esc(r.hunger || "—")}</td><td>${esc(r.energy || "—")}</td><td>${esc(r.adh || "—")}</td></tr>`).join("")}</table>` : `<p class="muted small">La definición parte el ${fmtDate(start)}.</p>`}
    <p class="muted small">Antes de ajustar, mira todo junto: peso, cintura, fotos, lo que come, actividad, rendimiento (<a href="#coach/c/${c.id}/entrenos">Entrenamiento</a>), hambre y cansancio. Fotos comparadas en <a href="#coach/c/${c.id}/progreso">Progreso</a>.</p></div>`;
  return goalCard + startCard + realCard + numCard + trackCard;
}

act("flSet", async (el) => {
  const id = el.dataset.cid, k = el.dataset.k, v = el.value;
  if (k === "sex") await db.set("clients/" + id, { sex: v });
  else {
    const c = await getClient(id), cut = { start: ymd(), ...(c.cut || {}) };
    cut[k] = k === "start" ? v || ymd() : k === "speed" || k === "maintSrc" || k === "phase" ? v : k === "maintFirst" ? !!v : v === "" ? null : num(String(v).replace(",", "."));
    if (k === "bfGoal" && !cut.bfStart && +c.bodyFat) cut.bfStart = +c.bodyFat; // queda fijo aunque después cambie su % actual
    await db.set("clients/" + id, { cut });
  }
  refresh();
});
act("flDef", async (el) => { const id = el.dataset.cid, c = await getClient(id); await db.set("clients/" + id, { cut: { start: ymd(), ...(c.cut || {}), def: +el.dataset.v } }); refresh(); });
// Escribe las metas en el plan de esa etapa (las comidas no cambian; si la etapa no tenía plan, parte como copia del que ve hoy)
act("flPlan", async (el) => {
  const d = el.dataset, id = d.cid, ph = d.phase, kcal = +d.kcal, prot = +d.prot, fat = +d.fat, cho = +d.cho, kg = +d.kg, maint = +d.maint;
  if (!(await confirmBox(`¿Poner ${n0(kcal)} kcal · P ${prot} · C ${cho} · G ${fat} en el plan de ${ph}? El cliente las ve cuando esa etapa esté activa.`, "Poner metas"))) return;
  const c = await getClient(id), A = applyStage(c), old = c.plans?.[ph] || { menus: A.menus || [], pauta: A.pauta || {}, pautaLeg: A.pautaLeg || {} };
  const plan = { ...old, targets: { kcal, prot, fat, cho }, calc: { maint, pct: Math.round((kcal / maint - 1) * 1000) / 10, kg, protKg: Math.round((prot / kg) * 100) / 100, fatKg: Math.round((fat / kg) * 100) / 100 }, at: Date.now() };
  await db.set("clients/" + id, { plans: { [ph]: plan } });
  toast(stageAt(c, ymd())?.phase === ph ? "Metas puestas en el plan de esta etapa" : `Guardadas en el plan de ${ph}. Marca esa etapa en Etapas para activarlas`, 5000); refresh();
});
act("flRate", async (el) => {
  const id = el.dataset.cid, c = await getClient(id), st = stageAt(c, ymd()); if (!st) return;
  await db.set("clients/" + id, { stages: c.stages.map((x) => (x.from === st.from && x.to === st.to ? { ...x, rate: +el.dataset.v } : x)) });
  toast("Ritmo puesto en la etapa actual"); refresh();
});
act("flSteps", async (el) => { await db.set("clients/" + el.dataset.cid, { steps: +el.dataset.v }); toast("Meta de pasos guardada (una etapa con pasos propios manda sobre esta)"); refresh(); });
