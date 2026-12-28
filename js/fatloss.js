// Pérdida de grasa (panel del coach): proyección a la meta, números de partida y seguimiento semanal.
// Reglas tomadas de un manual de definición que usa Joaquín (rangos de ritmo por % de grasa, déficit 20 %, proteína 2,2–3,3 g/kg,
// grasa 15–30 %, fibra 14 g/1.000 kcal, pasos ≥ 7.000 y cardio suave bajo 10.000). Son puntos de partida: nada se aplica solo.
import { db } from "./db.js";
import { refresh } from "./state.js";
import { act, toast, lineChart } from "./ui.js";
import { esc, ymd, addDays, diffDays, fmtDate, weekInfo, dayTotals, num } from "./util.js";
import { getDays, getClient, weightCorr, foodCounts, progPhotos, stageAt, applyStage } from "./data.js";

export const minBf = (sex) => (sex === "F" ? 18 : 8);
export const fiberFor = (kcal) => Math.round((14 * kcal) / 1000);
// Ritmo semanal (% del peso): [suave, el de los ejemplos del manual, rápido]. Las mujeres usan los mismos tramos 10 puntos más arriba.
export function rateBand(bf, sex) {
  const b = sex === "F" ? bf - 10 : bf;
  return b >= 25 ? [1, 1, 1.5] : b >= 20 ? [1, 1, 1] : b > 15 ? [0.7, 1, 1] : b > 10 ? [0.7, 0.7, 0.7] : [0.5, 0.6, 0.7];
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

export async function fatLossView(c, formulaKcal) {
  const cut = c.cut || {}, today = ymd(), sex = c.sex;
  const start = cut.start || today, bf0 = +cut.bfStart || +c.bodyFat || null, goal = +cut.bfGoal || null;
  const days = await getDays(addDays(start < today ? start : today, -45), today, c.id);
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
    <label class="span2">Ritmo${sel("speed", speed, [["suave", "Más suave (parte baja del rango)"], ["medio", "Como los ejemplos del manual"], ["rapido", "Más rápido (parte alta del rango)"]])}</label></div>`;

  let why = !sex ? "Falta el sexo." : !bf0 ? "Falta el % de grasa al partir (una estimación sirve; también lo puedes sacar de los pliegues en Progreso)." : !goal ? "Falta el % de grasa objetivo." : !w0 ? "Faltan pesajes." : "";
  if (!why && goal < minBf(sex)) why = `El objetivo mínimo es ${minBf(sex)} % (${sex === "F" ? "mujeres" : "hombres"}).`;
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
  const maint = +c.kcalMaint || formulaKcal || null, def = Math.min(30, Math.max(0, cut.def ?? 20)), mf = !!cut.maintFirst;
  const gkg = +cut.prot || 2.2, fatPct = +cut.fatPct || 25, kg = now || w0;
  let nums = `<p class="muted small">Falta la mantención: calcúlala en <a href="#coach/c/${c.id}/etapas">Etapas</a>.</p>`;
  if (maint && kg) {
    const kcal = Math.round(maint * (1 - (mf ? 0 : def) / 100)), prot = Math.round(gkg * kg), fat = Math.round(Math.max((kcal * fatPct) / 900, (sex === "F" ? 0.55 : 0.5) * kg));
    const cho = Math.max(0, Math.round((kcal - prot * 4 - fat * 9) / 4)), A = applyStage(c);
    const cell = (l, v, cur, u) => `<div><small>${l}</small><b>${n0(v)} ${u}</b>${+cur ? `<small class="muted">hoy tiene ${n0(+cur)}</small>` : ""}</div>`;
    nums = `<div class="req-out">${cell("Calorías", kcal, A.kcal, "kcal")}${cell("Proteína", prot, A.prot, "g")}${cell("Grasas", fat, A.fat, "g")}${cell("Carbohidratos", cho, A.cho, "g")}${cell("Fibra", fiberFor(kcal), null, "g")}</div>
      <p class="muted small">Mantención ${n0(maint)} kcal ${c.kcalMaint ? "(la de su ficha)" : "(por fórmula)"}${mf ? ", sin déficit mientras la asienta" : ` menos ${def} %`}. Proteína y grasa sobre ${n1(kg)} kg. Mismas metas en días de entrenamiento y descanso. Las metas del plan se cambian en <a href="#coach/c/${c.id}/plan">Plan alimentación</a>.</p>`;
  }
  const last7 = range(addDays(today, -7), 7).map((d) => +days[d]?.steps).filter(Boolean), avgSteps = mean(last7);
  const stepGoal = avgSteps == null ? null : Math.max(7000, Math.round(avgSteps / 500) * 500);
  const numCard = `<div class="card"><div class="card-t">2 · Números de partida</div><div class="grid4">
    <label>Déficit (%, máx. 30)${inp("def", def, "20")}</label><label>Proteína (g/kg, 2,2 a 3,3)${inp("prot", gkg, "2,2", "number", "0.1")}</label>
    <label>Grasas (% de kcal, 15 a 30)${inp("fatPct", fatPct, "25")}</label>
    <label>¿Mantención primero?${sel("maintFirst", mf ? "1" : "", [["", "No"], ["1", "Sí: viene de mucha dieta o come muy poco"]])}</label></div>${nums}
    <div class="req-out"><div><small>Pasos (promedio 7 días)</small><b>${n0(avgSteps)}</b><small class="muted">${last7.length} días anotados</small></div>
      <div><small>Meta de pasos para partir</small><b>${n0(stepGoal)}</b><small class="muted">mínimo 7.000</small></div>
      <div><small>Cardio suave extra</small><b>${stepGoal == null ? "—" : avgSteps < 10000 ? "2 × 15 min" : "No al inicio"}</b><small class="muted">a ritmo de poder conversar</small></div>
      ${stepGoal ? `<button class="btn small" data-a="flSteps" data-cid="${c.id}" data-v="${stepGoal}">Usar ${n0(stepGoal)} como meta de pasos</button>` : ""}</div></div>`;

  // ---- Punto de partida y 3 · seguimiento
  const [photos, checkins, measures] = await Promise.all([db.list(`clients/${c.id}/photos`), db.list(`clients/${c.id}/checkins`), db.list(`clients/${c.id}/measures`)]);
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
  const trackCard = `<div class="card scroll-x"><div class="card-t">3 · Cómo va respondiendo</div>${chart}${waistChart}
    ${shown.length ? `<table class="tbl"><tr><th>Semana</th><th>Peso esperado</th><th>Peso real</th><th>Cintura</th><th>Kcal</th><th>Pasos</th><th>Cardio</th><th>Hambre</th><th>Energía</th><th>Adherencia</th></tr>
    ${shown.map((r) => `<tr><td><b>${r.i}</b> <span class="muted small">${fmtDate(r.from)}</span></td><td>${n1(r.exp)}</td><td><b>${n1(r.w)}</b></td><td>${n1(r.waist)}</td><td>${n0(r.kcal)}${r.nk ? ` <span class="muted small">(${r.nk} d)</span>` : ""}</td><td>${n0(r.steps)}</td><td>${r.cardio || "—"}</td><td>${esc(r.hunger || "—")}</td><td>${esc(r.energy || "—")}</td><td>${esc(r.adh || "—")}</td></tr>`).join("")}</table>` : `<p class="muted small">La definición parte el ${fmtDate(start)}.</p>`}
    <p class="muted small">Antes de ajustar, mira todo junto: peso, cintura, fotos, lo que come, actividad, rendimiento (<a href="#coach/c/${c.id}/entrenos">Entrenamiento</a>), hambre y cansancio. Fotos comparadas en <a href="#coach/c/${c.id}/progreso">Progreso</a>.</p></div>`;
  return goalCard + startCard + numCard + trackCard;
}

act("flSet", async (el) => {
  const id = el.dataset.cid, k = el.dataset.k, v = el.value;
  if (k === "sex") await db.set("clients/" + id, { sex: v });
  else {
    const c = await getClient(id), cut = { start: ymd(), ...(c.cut || {}) };
    cut[k] = k === "start" ? v || ymd() : k === "speed" ? v : k === "maintFirst" ? !!v : v === "" ? null : num(String(v).replace(",", "."));
    if (k === "bfGoal" && !cut.bfStart && +c.bodyFat) cut.bfStart = +c.bodyFat; // queda fijo aunque después cambie su % actual
    await db.set("clients/" + id, { cut });
  }
  refresh();
});
act("flRate", async (el) => {
  const id = el.dataset.cid, c = await getClient(id), st = stageAt(c, ymd()); if (!st) return;
  await db.set("clients/" + id, { stages: c.stages.map((x) => (x.from === st.from && x.to === st.to ? { ...x, rate: +el.dataset.v } : x)) });
  toast("Ritmo puesto en la etapa actual"); refresh();
});
act("flSteps", async (el) => { await db.set("clients/" + el.dataset.cid, { steps: +el.dataset.v }); toast("Meta de pasos guardada (una etapa con pasos propios manda sobre esta)"); refresh(); });
