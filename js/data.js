// Acceso a datos del cliente + lógica de entrenamiento compartida (cliente y coach)
import { journal, watchSync } from "./journal.js";
import { db } from "./db.js";
import { S } from "./state.js";
import { ymd, addDays, weekInfo, e1rm, uid, esc, fmtDate, diffDays, parseYmd, pad } from "./util.js";
import { REAL_FOODS, realToFood } from "./realfoods.js";
import { GROUPS } from "./foods.js";
import { nkEx, sameEx as sameName, exTokens } from "./exnames.js";
import { ownVideo } from "./exvideos.js";

const C = (cid = S.cid) => "clients/" + cid;
export const dayPath = (date, cid) => `${C(cid)}/days/${date}`;
export const getDay = async (date, cid) => (await db.get(dayPath(date, cid))) || {};
// v1.127.0: de los mapas del día (comidas, notas, suplementos…) se guarda solo lo que cambió. Antes, al anotar la Comida 3 se volvían
// a escribir la 1 y la 2 tal como las tenía ESTE dispositivo, y podían pisar lo anotado en otro (celular y computador, o la vista del coach).
export async function setDay(date, data, cid) {
  const path = dayPath(date, cid), mine = !S.preview && (cid || S.cid) === S.cid; // solo lo que anota la persona en su propia app
  if (mine) journal(path, data); // antes de leer nada: con mala señal la lectura puede demorarse y la app cerrarse
  const prev = await getDay(date, cid);
  if (db.unread?.(path)) { if (mine) { db.addTo(path, data); return watchSync(); } return db.addTo(path, data); }
  const out = {}, nz = (x) => (Array.isArray(x) && !x.length ? null : x ?? null), same = (a, b) => JSON.stringify(nz(a)) === JSON.stringify(nz(b));
  for (const [k, v] of Object.entries(data)) {
    if (["meals", "mealNotes", "supps", "recDone", "rev"].includes(k) && v && typeof v === "object" && !Array.isArray(v)) {
      const ch = Object.fromEntries(Object.entries(v).filter(([x, y]) => !same(y, prev[k]?.[x]))); if (Object.keys(ch).length) out[k] = ch;
    } else out[k] = v;
  }
  if (!Object.keys(out).length) return;
  await db.set(path, out); if (mine) watchSync();
}
export async function getDays(from, to, cid) {
  // Semanas pasadas: se piden solo esos días. Lo reciente (10 días) y los tramos largos salen de la lista guardada en el dispositivo.
  const all = from < addDays(ymd(), -9) && diffDays(to, from) <= 14 ? await db.query(C(cid) + "/days", [["__id", ">=", from], ["__id", "<=", to]]) : await db.list(C(cid) + "/days");
  return Object.fromEntries(all.filter((d) => d.id >= from && d.id <= to).map((d) => [d.id, d]));
}
// Comidas del día: Comida 1…5 + las que agregue el cliente (+ nombres antiguos si tenían datos)
export function mealList(day = {}) {
  const has = (k) => (day.meals?.[k] || []).length || day.mealNotes?.[k];
  const nums = Object.keys(day.meals || {}).map((k) => +(k.match(/^Comida (\d+)$/) || [])[1] || 0);
  const n = Math.max(5, day.mealCount || 0, ...nums);
  const legacy = Object.keys(day.meals || {}).filter((k) => !/^Comida \d+$/.test(k) && has(k));
  return [...legacy, ...Array.from({ length: n }, (_, i) => "Comida " + (i + 1))];
}
export const getRoutines = async (cid) => (await db.list(C(cid) + "/routines")).sort((a, b) => (a.order ?? 0) - (b.order ?? 0) || a.name.localeCompare(b.name));
export const getSessions = async (cid) => (await db.list(C(cid) + "/sessions")).sort((a, b) => (b.startedAt || 0) - (a.startedAt || 0));
export const getClient = async (cid) => (await db.get(C(cid))) || {};

// ---------- Tipo de asesoría → qué ve el cliente
// completa (1-1): todo · entrenamiento: plan de entrenamiento + registro de comida con guía de macros (sin plan de alimentación)
// nutricion: plan de alimentación + diseña y registra su propio entrenamiento (sin videos, sin sugerencias de carga ni rangos)
export const svc = (c) => c?.service || "completa";
export const feat = (c) => { const s = svc(c); return { plan: s !== "entrenamiento", macroGuide: s === "entrenamiento", coachTrain: s !== "nutricion", selfTrain: s === "nutricion" }; };
// Guía de macros por kg de peso (solo entrenamiento). ranges = { prot: [1.6, 2.2], fat: [0.8, 1], cho: [3, 5] }
export const DEFAULT_RANGES = { prot: [1.6, 2.0], fat: [0.8, 1.2], cho: [3, 5] };
// ---------- Calculadora de requerimientos del cliente (solo entrenamiento): la maneja él (clients/{id}/settings/calc)
export const ACT_LEVELS = [[1.2, "Sedentario", "Trabajo sentado y menos de 5.000 pasos al día"], [1.375, "Ligero", "5.000–7.500 pasos o entrenas 1–3 días"], [1.55, "Moderado", "7.500–10.000 pasos y entrenas 3–5 días"], [1.725, "Alto", "Más de 10.000 pasos y entrenas 5–6 días"], [1.9, "Muy alto", "Trabajo físico pesado y entrenas casi todos los días"]];
// Objetivos que puede elegir solo (nada más agresivo que esto sin el coach)
export const SELF_GOALS = [["mant", "Mantención", 0, "Mantener tu peso y mejorar tu composición con el entrenamiento"], ["defL", "Déficit ligero", -10, "Bajar grasa de a poco (≈ 0,25–0,5 % de tu peso por semana)"], ["defM", "Déficit moderado", -20, "Bajar grasa más rápido (≈ 0,5–1 % de tu peso por semana)"], ["supL", "Superávit ligero", 10, "Ganar músculo con poca grasa (≈ 0,25–0,5 % de tu peso por semana)"]];
export const ageFrom = (b) => { if (!b) return null; const d = new Date(b + "T12:00"), n = new Date(); let a = n.getFullYear() - d.getFullYear(); if (n < new Date(n.getFullYear(), d.getMonth(), d.getDate())) a--; return a; };
// x = { sex, birth, height, kg, act, goal, protKg, fatKg } → mantención (Mifflin-St Jeor × actividad), calorías del objetivo y macros (CHO = el resto)
export function selfCalc(x) {
  const age = ageFrom(x.birth), kg = +x.kg, h = +x.height, act = +x.act || 1.375;
  const miss = [!x.sex && "sexo", !age && "fecha de nacimiento", !h && "estatura", !kg && "peso"].filter(Boolean);
  if (miss.length) return { miss };
  const bmr = 10 * kg + 6.25 * h - 5 * age + (x.sex === "F" ? -161 : 5), maint = Math.round((bmr * act) / 10) * 10;
  const G = SELF_GOALS.find((g) => g[0] === x.goal) || SELF_GOALS[0], kcal = Math.round((maint * (1 + G[2] / 100)) / 10) * 10;
  const prot = Math.round(kg * +x.protKg), fat = Math.round(kg * +x.fatKg), cho = Math.max(0, Math.round((kcal - prot * 4 - fat * 9) / 4));
  const pc = (v) => Math.round((v / kcal) * 100);
  return { age, bmr: Math.round(bmr), maint, kcal, prot, fat, cho, choKg: Math.round((cho / kg) * 10) / 10, pct: { prot: pc(prot * 4), fat: pc(fat * 9), cho: pc(cho * 4) }, goal: G, byGoal: SELF_GOALS.map((g) => [g[0], Math.round((maint * (1 + g[2] / 100)) / 10) * 10]) };
}
export function macroGuide(c, kg) {
  const R = { ...DEFAULT_RANGES, ...(c.ranges || {}) }, w = +kg || +c.weightStart || null;
  if (!w) return null;
  const g = (k) => [Math.round(R[k][0] * w), Math.round(R[k][1] * w)];
  const prot = g("prot"), fat = g("fat"), cho = g("cho");
  return { w, R, prot, fat, cho, kcal: [prot[0] * 4 + cho[0] * 4 + fat[0] * 9, prot[1] * 4 + cho[1] * 4 + fat[1] * 9].map((x) => Math.round(x / 50) * 50) };
}

// Base de alimentos: semilla + importados por el coach
let foodCache = null, libP = null, baseOnly = null;
const fkey = (s) => String(s).toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").trim();
function buildBase(lib) {
  const extra = (lib?.items || []).map((f, i) => ({ ...f, id: f.id || "l" + i, src: "base" }));
  // Si el coach sube un alimento con el mismo nombre que uno de la base, su versión reemplaza a la de la base
  const mine = new Set(extra.map((f) => fkey(f.name)));
  return [...extra, ...REAL_FOODS.map(realToFood).filter((f) => !mine.has(fkey(f.name)))];
}
// Registro con aporte REAL por 100 g (INTA/USDA en español) + alimentos que agregue el coach (library/foods).
// v1.102.2: la lista del coach se pide UNA vez y se espera máximo 1,5 s; si no llega, se usa al tiro la base sola y se completa
// sola cuando llegue. (En v1.99.3 se esperaban 4 s en CADA letra sin guardar nada: con señal mala un cliente nunca veía resultados.)
export async function getFoodBase() {
  if (foodCache) return foodCache;
  if (!libP) libP = Promise.resolve().then(() => db.get("library/foods")).catch(() => null).then((lib) => (foodCache = buildBase(lib)));
  if (baseOnly) return baseOnly;
  const r = await Promise.race([libP, new Promise((res) => setTimeout(() => res(null), 1500))]);
  return r || (baseOnly = buildBase(null));
}
export const resetFoodCache = () => { foodCache = null; libP = null; baseOnly = null; };
// Productos envasados de Chile (Open Food Facts): se cargan recién al buscar o escanear
let offCache = null;
export async function getOffCL() {
  if (offCache) return offCache;
  const [{ OFF_CL }, { OFF_POR }] = await Promise.all([import("./offchile.js"), import("./offporc.js").catch(() => ({ OFF_POR: {} }))]);
  // v1.108: productos simples (leches blancas, arroz, avena, atún…) con grupo, porción y medida casera del manual de intercambio
  return (offCache = OFF_CL.map(([code, name, brand, kcal, cho, fat, prot, sq]) => { const ip = OFF_POR[code];
    return { id: "cl-" + code, code, name, brand, kcal, cho, fat, prot, portion: ip ? ip[1] : null, ...(ip ? { cat: ip[0], icPor: true } : {}), medida: sq ? "1 porción (etiqueta)" : ip ? ip[2] : "", medidaG: sq || (ip ? ip[1] : null), ...(sq && ip ? { medida2: ip[2], medida2G: ip[1] } : {}), src: "offcl", fuente: "Open Food Facts (etiqueta)" }; }));
}
// ¿Los datos tienen sentido? Calorías vs macros y proteína razonable para el grupo
// Alimento sin datos: todo en 0 por 100 g (típico de un producto de Open Food Facts sin tabla nutricional). zeroOk = de verdad es 0 (agua, bebida zero)
export const foodEmpty = (f) => !!f && !(+f.kcal) && !(+f.cho) && !(+f.fat) && !(+f.prot) && !f.zeroOk;
export function foodCheck(f) {
  const k = +f.kcal || 0, calc = 4 * (+f.cho || 0) + 4 * (+f.prot || 0) + 9 * (+f.fat || 0), out = [];
  if (foodEmpty(f)) out.push("todos los valores están en 0 por 100 g: probablemente el producto quedó guardado sin su tabla nutricional");
  if (k > 40 && Math.abs(calc - k) / k > 0.2) out.push(`las calorías (${Math.round(k)}) no cuadran con los macros (≈${Math.round(calc)} kcal)`);
  const lim = { "Cereales": 14, "Frutas": 4, "Verduras generales": 6, "Verduras libre consumo": 5, "Azúcar": 2 }[f.cat];
  if (lim && +f.prot > lim) out.push(`${Math.round(f.prot * 10) / 10} g de proteína por 100 g es mucho para ${f.cat.toLowerCase()}`);
  if ((+f.prot || 0) + (+f.cho || 0) + (+f.fat || 0) > 102) out.push("los macros suman más de 100 g por cada 100 g");
  return out;
}

// ---------- Semana de entrenamiento: qué toca y en qué estado está
// schedule: { "1": routineId, "2": routineId, ... } (0=domingo)
// Fecha desde la que el cliente usa la app (puede ser después del inicio de la semana 1, ej. semana dom–sáb y parte el lunes)
// v1.87.0 (Joaquín): con `appFromFirstOpen`, el primer día en la app es el día en que entra por primera vez (firstOpen);
// mientras no entre, nada de antes cuenta como "no llenado" (se toma como que aún no parte).
export const appStart = (c) => [c?.startDate || "", c?.appFrom || "", c?.appFromFirstOpen ? c.firstOpen || "9999-12-31" : ""].sort().pop() || "";
// Rotación (ej. Fullbody A/B sin días fijos): c.rotation = { on, order:[rid…], perWeek, days:[dow sugeridos], minRest }
export const isRotation = (c) => !!(c?.rotation?.on && (c.rotation.order || []).length);
export function nextInRotation(c, sessions) {
  const order = c.rotation.order, last = sessions.filter((s) => s.status === "fin" && order.includes(s.routineId) && (!c.startDate || s.date >= c.startDate)).sort((a, b) => (b.date || "").localeCompare(a.date || "") || (b.startedAt || 0) - (a.startedAt || 0))[0];
  return { rid: last ? order[(order.indexOf(last.routineId) + 1) % order.length] : order[0], lastDate: last?.date || null };
}
function rotationPlan(client, routines, sessions, w, today) {
  const R = client.rotation, order = R.order, per = +R.perWeek || 3, gap = (+R.minRest || 1) + 1, sug = (R.days || []).map(Number);
  const from = appStart(client), nameOf = (rid) => routines.find((x) => x.id === rid)?.name || "Rutina";
  const done = sessions.filter((s) => s.status === "fin" && s.weekKey === w.key).sort((a, b) => (a.date || "").localeCompare(b.date || ""));
  const byDate = {}; for (const s of done) (byDate[s.date] ||= []).push(s);
  const { rid: next, lastDate } = nextInRotation(client, sessions);
  // Días posibles desde hoy (o desde el inicio): respetan el descanso mínimo desde el último entreno
  const start = [today, w.first, from].sort().pop(), left = Math.max(0, per - done.length), pick = [];
  let prev = lastDate, ri = order.indexOf(next);
  const ok = (d) => d >= start && d <= w.last && !byDate[d] && (!prev || diffDays(d, prev) >= gap);
  const cand = w.days.filter((d) => d >= start);
  // "Día por medio" (R.everyOther): sin días fijos; cada entreno sugerido al primer día que cumple el descanso, y una vez
  // cumplido el objetivo de la semana (perWeek = mínimo) siguen sugerencias OPCIONALES día por medio (extra: true)
  if (R.everyOther) for (const d of cand) { if (!ok(d)) continue; pick.push({ d, rid: order[ri % order.length], sug: true, extra: pick.length >= left }); ri++; prev = d; }
  else for (let i = 0; i < cand.length && pick.length < left; i++) {
    const d = cand[i]; if (!ok(d)) continue;
    const isSug = sug.includes(new Date(d + "T12:00").getDay());
    // ¿Alcanzan los días que quedan si no entrena este día? (cada entreno necesita "gap" días)
    const restDays = diffDays(w.last, d), need = left - pick.length;
    const fitsLater = (restDays >= 1 ? Math.floor((restDays - 1) / gap) + 1 : 0) >= need;
    if (isSug || !fitsLater || (d === today && !sug.length)) { pick.push({ d, rid: order[ri % order.length], sug: isSug }); ri++; prev = d; }
  }
  const missing = w.last < from ? 0 : Math.max(0, left - pick.filter((x) => !x.extra).length);
  const pmap = Object.fromEntries(pick.map((x) => [x.d, x]));
  const slots = w.days.map((d) => {
    if (byDate[d]) { const s = byDate[d][0]; return { date: d, rid: s.routineId, name: s.routineName || nameOf(s.routineId), status: "hecho", session: s }; }
    const p = pmap[d]; if (!p) return { date: d, rest: true, freeToday: d === today && left > 0 && ok(d) };
    return { date: d, rid: p.rid, name: nameOf(p.rid), status: d === today ? "hoy" : "proximo", sug: p.sug, rot: true, ...(p.extra ? { extra: true } : {}) };
  });
  const planned = slots.filter((s) => !s.rest);
  return { week: w, slots, planned, doneCount: done.length, rotation: true, perWeek: per, missing, next: { rid: next, name: nameOf(next) }, total: per };
}
// ---------- Adherencia proporcional a lo que va de la semana (pedido de Joaquín: el martes, 2 de 2 está perfecto, no "2/7")
// Días que cuentan: desde el inicio de la semana (o desde que usa la app) hasta ayer; hoy cuenta solo si ya lo registró.
export function regSoFar(c, w, dayMap, test, today = ymd()) {
  const from = [w.first, appStart(c) || w.first].sort().pop(), ds = w.days.filter((d) => d >= from && d <= today);
  const ok = (d) => !!(dayMap[d] && test(dayMap[d])), k = ds.filter(ok).length;
  return { k, n: ds.filter((d) => d < today).length + (ds.includes(today) && ok(today) ? 1 : 0) };
}
// Entrenamientos que ya correspondían: los del plan menos los que todavía quedan por delante (hoy incluido si no lo ha hecho)
export function trainSoFar(plan, today = ymd()) {
  const ahead = (plan.slots || []).filter((s) => !s.rest && !s.extra && s.status !== "hecho" && s.date >= today).length; // los opcionales no cuentan
  return { done: plan.doneCount || 0, due: Math.max(plan.doneCount || 0, (plan.total || 0) - ahead), total: plan.total || 0 };
}
export const hasFood = (d) => Object.values(d?.meals || {}).some((m) => m.length);
// v1.82.0 (Joaquín): revisión de la semana antes del check-in. day.rev = { food, water, steps, sleep, cardio } con "ok" (confirmó que está bien así)
// o "no" (no se acuerda / le faltó registrar: ese dato NO cuenta en los promedios del coach).
export const REV_GROUP = { kcal: "food", cho: "food", fat: "food", prot: "food", water: "water", steps: "steps", sleep: "sleep", cardio: "cardio" };
// v1.137.0 (Joaquín): además, el coach puede sacar un día de los promedios (o volver a contarlo): day.revC = { food: "no" | "si" } manda sobre rev
export const revNo = (x, k) => { const g = REV_GROUP[k] || k, co = x?.revC?.[g]; return co ? co === "no" : x?.rev?.[g] === "no"; };
export const revOk = (x, k) => x?.rev?.[REV_GROUP[k] || k] === "ok" && !revNo(x, k);
export const foodCounts = (d) => hasFood(d) && !revNo(d, "food");
export const ratioCls = (k, n) => (!n ? "" : k / n >= 0.7 ? "g" : k / n >= 0.4 ? "y" : "r");
// Calendario de una semana: el especial de esa semana (client.weekSched[S0N], ej. una semana con menos tiempo) o el de siempre
// v1.128.0: las semanas de un bloque ya cerrado usan el calendario de ESE bloque (blocks[].sched, se guarda al publicar el siguiente)
export const schedFor = (c, wkey) => c?.weekSched?.[wkey] || (c?.blocks || []).find((b) => b.sched && wkey >= b.from && wkey <= b.to)?.sched || c?.schedule || {};
const oldName = (c, rid) => (c?.blocks || []).map((b) => b.names?.[rid]).find(Boolean);
// Rutinas en el orden en que tocan en la semana del cliente (v1.53.1): días fijos según su semana (que puede partir cualquier día),
// rotación según su orden; las que no están en el calendario van al final.
// v1.124.0 (Joaquín): un color por rutina (en la semana, el calendario y el panel), para ver de un vistazo cuál hizo cada día
// aunque haya movido los días. r.color lo puede elegir el coach; si no, va por el orden de las rutinas.
export const RCOLORS = ["#3B82F6", "#F59E0B", "#10B981", "#A855F7", "#EC4899", "#06B6D4", "#F97316", "#84CC16"];
export function routineColor(ordered, rid) {
  const r = (ordered || []).find((x) => x.id === rid); if (!r) return "#8A8F98";
  if (r.color) return r.color;
  const used = new Set(ordered.filter((x) => x.color).map((x) => x.color)), free = RCOLORS.filter((c) => !used.has(c)), auto = ordered.filter((x) => !x.color);
  return (free.length ? free : RCOLORS)[auto.indexOf(r) % (free.length || RCOLORS.length)];
}
export function routinesInOrder(c, routines) {
  const pos = new Map();
  if (c?.rotation?.on) (c.rotation.order || []).forEach((id, i) => pos.has(id) || pos.set(id, i));
  else { const w = weekInfo(c, ymd()), sc = c?.schedule || {}; w.days.forEach((d, i) => { const id = sc[parseYmd(d).getDay()]; if (id && !pos.has(id)) pos.set(id, i); }); }
  return [...routines].map((r, k) => ({ r, k })).sort((a, b) => (pos.get(a.r.id) ?? 99) - (pos.get(b.r.id) ?? 99) || a.k - b.k).map((x) => x.r);
}
export function weekPlan(client, routines, sessions, date = ymd()) {
  const w = weekInfo(client, date);
  const today = ymd();
  if (isRotation(client)) return w.last < appStart(client) ? { week: w, slots: w.days.map((d) => ({ date: d, rest: true })), planned: [], total: 0, doneCount: 0, rotation: true, missing: 0 } : rotationPlan(client, routines, sessions, w, today);
  const special = !!client.weekSched?.[w.key];
  const sched = w.last < appStart(client) ? {} : schedFor(client, w.key); // semanas antes de partir: sin entrenamientos
  const done = sessions.filter((s) => s.weekKey === w.key && s.status === "fin");
  const used = new Set();
  const slots = w.days.map((d) => {
    const rid = d < appStart(client) ? null : sched[new Date(d + "T12:00").getDay()]; // días antes de que parta en la app: nada
    if (!rid) return { date: d, rest: true };
    const r = routines.find((x) => x.id === rid);
    // En una semana especial, si ese día hizo otra de sus rutinas (las de siempre siguen disponibles), también cuenta
    const s = done.find((x) => x.routineId === rid && !used.has(x.id)) || (special ? done.find((x) => x.date === d && !used.has(x.id)) : null);
    if (s) used.add(s.id);
    const status = s ? "hecho" : d === today ? "hoy" : d < today ? "atrasado" : "proximo";
    return { date: d, rid, name: r?.name || s?.routineName || oldName(client, rid) || "Rutina", status, session: s };
  });
  slots.forEach((x, i) => { x.ord = i; });
  // v1.103.5 (Joaquín): si la semana se salió del plan, se sigue el ORDEN de las rutinas, no el día fijo.
  // 1) Un entreno hecho queda en el día en que se hizo (si ese día tenía entreno pendiente): la rutina de ese día pasa al día del que vino.
  for (const x of slots) {
    if (x.rest || x.status !== "hecho" || !x.session || x.session.date === x.date) continue;
    const y = slots.find((z) => z.date === x.session.date && !z.rest && z.status !== "hecho"); if (!y) continue;
    [x.rid, x.name, x.ord, y.rid, y.name, y.ord] = [y.rid, y.name, y.ord, x.rid, x.name, x.ord];
    y.status = "hecho"; y.session = x.session; x.session = undefined; x.status = x.date === today ? "hoy" : x.date < today ? "atrasado" : "proximo";
  }
  // 2) Si quedó algo atrasado, las rutinas pendientes se corren en orden: hoy y los días que vienen toman las primeras que faltan;
  //    las que ya no alcanzan quedan en los días pasados (siguen "atrasado" para conteos y avisos; en Entreno se ven como "Pendiente", `queued`).
  const shift = () => {
    const pend = slots.filter((x) => !x.rest && x.status !== "hecho" && x.status !== "libre");
    if (!pend.some((x) => x.date < today)) return;
    // El orden es un CICLO que sigue desde el último entreno hecho de la semana (ej. Posterior el sáb → Anterior el dom →
    // Fullbody el mié, aunque su semana parta el miércoles). Sin nada hecho, desde el inicio de la semana.
    const last = slots.filter((x) => x.status === "hecho" && x.session && !x.sos).sort((a, b) => (b.session.date || "").localeCompare(a.session.date || "") || (b.session.startedAt || 0) - (a.session.startedAt || 0))[0];
    const n = slots.length, base = last ? last.ord : -1, dist = (o) => (o - base + n) % n || n;
    const R = pend.map((x) => ({ rid: x.rid, name: x.name, ord: x.ord })).sort((a, b) => dist(a.ord) - dist(b.ord));
    const F = pend.filter((x) => x.date >= today), P = pend.filter((x) => x.date < today);
    // v1.124.2 (Joaquín, caso real: hizo Anterior A el lunes, no hizo Posterior A el martes y hoy miércoles es descanso): si hoy no
    // hay entreno en el plan, lo siguiente en el orden (Posterior A) queda como pendiente para hacerlo ya, y los días que vienen siguen
    // con lo que corresponde después (jue Anterior B, vie Posterior B). Antes jueves tomaba Posterior A y Posterior B quedaba atrás.
    const todaySlot = F.some((x) => x.date === today);
    const order = todaySlot || !P.length ? [...F, ...P] : [P[0], ...F, ...P.slice(1)];
    order.forEach((x, i) => { const o = R[i]; if (x.rid !== o.rid) x.moved = true; Object.assign(x, o); if (x.date < today) x.queued = true; });
  };
  // v1.86.0 (Joaquín): rutinas SOS (nombre con "SOS" o r.sos) — p. ej. un fullbody para semanas en que solo puede entrenar 2 o 3 días.
  // Una sesión SOS cuenta como entrenado: ocupa un día de la semana (el mismo día; si no, el primero pendiente antes; si no, el primero pendiente).
  // Si la semana usó SOS, la meta deja de ser todos los días: es 2, o lo que haya hecho si fueron más (máx. los días del plan).
  // Los días que ya no hacen falta quedan "libre" (no se cuentan como atrasados).
  const isSOS = (s) => { const r = routines.find((x) => x.id === s.routineId); return !!(r?.sos || /\bsos\b/i.test(r?.name || s.routineName || "")); };
  let nSos = 0;
  for (const s of done.filter((x) => !used.has(x.id) && isSOS(x)).sort((a, b) => (a.date || "").localeCompare(b.date || ""))) {
    const free = slots.filter((x) => !x.rest && x.status !== "hecho"); if (!free.length) break;
    const slot = free.find((x) => x.date === s.date) || [...free].reverse().find((x) => x.date < s.date) || free[0];
    Object.assign(slot, { status: "hecho", session: s, sos: true, name: s.routineName || "Rutina SOS" }); used.add(s.id); nSos++;
  }
  // v1.137.1 (Joaquín, caso real: hizo el lunes el entreno que le tocaba el domingo anterior y aparecía tachado el domingo que viene):
  // si entrenó en un día de descanso, el entreno queda en el día en que lo hizo. Si era una sesión que debía de la semana pasada, el
  // día de esta semana sigue pendiente (es una sesión de más); si no, ese día queda libre porque lo adelantó o lo atrasó.
  const pSched = w.n > 1 ? schedFor(client, "S" + pad(w.n - 1)) : {}, pDays = Array.from({ length: 7 }, (_, i) => addDays(w.first, i - 7)).filter((d) => d >= appStart(client));
  // debe = esa rutina le tocaba la semana pasada en los 3 días previos a cuando la hizo, y la semana pasada quedó sin hacer
  const owes = (rid, date) => { const L = pDays.filter((d) => pSched[new Date(d + "T12:00").getDay()] === rid);
    return L.some((d) => d >= addDays(date, -3)) && L.length > sessions.filter((s) => s.status === "fin" && s.weekKey === "S" + pad(w.n - 1) && s.routineId === rid).length; };
  for (const x of slots) {
    const s = x.session; if (x.rest || x.status !== "hecho" || !s?.date || s.date === x.date) continue;
    const y = slots.find((z) => z.date === s.date && z.rest); if (!y || s.date < appStart(client)) continue;
    Object.assign(y, { rest: false, rid: x.rid, name: x.name, ord: x.ord, status: "hecho", session: s, sos: x.sos });
    if (!x.sos && owes(x.rid, s.date)) { y.makeup = true; x.session = undefined; x.status = x.date === today ? "hoy" : x.date < today ? "atrasado" : "proximo"; }
    else { for (const k of ["rid", "name", "status", "session", "sos"]) delete x[k]; x.rest = true; }
  }
  const planned = slots.filter((s) => !s.rest);
  let total = planned.length; const doneN = planned.filter((s) => s.status === "hecho").length;
  if (nSos) {
    total = Math.min(planned.length, Math.max(2, doneN));
    let need = total - doneN; const pend = planned.filter((s) => s.status !== "hecho");
    // se mantienen pendientes los que todavía se pueden hacer (hoy/próximos) y, si faltan, los atrasados más recientes
    const keep = new Set([...pend.filter((s) => s.status !== "atrasado"), ...pend.filter((s) => s.status === "atrasado").reverse()].slice(0, need));
    for (const s of pend) if (!keep.has(s)) s.status = "libre";
  }
  shift();
  return { week: w, slots, planned, total, doneCount: doneN, special, sos: nSos };
}

// Sesión de la semana anterior (misma rutina) para comparar
export function prevSession(sessions, s) {
  return sessions.filter((x) => x.routineId === s.routineId && x.status === "fin" && x.weekKey < s.weekKey).sort((a, b) => (b.startedAt || 0) - (a.startedAt || 0))[0] || null;
}
export const refSet = (prev, exId, j) => prev?.exercises?.find((e) => e.exId === exId)?.sets?.[j] || null;
// "Última vez" de cada ejercicio (v1.45): se busca la última sesión terminada en que se hizo ESE ejercicio.
// v1.66.1: solo la misma rutina (salvo reemplazos SOS, que buscan en cualquier rutina).
// · Ejercicio original: solo cuenta cuando se hizo el original (no un reemplazo SOS que quedó en su lugar).
// · Reemplazo SOS (e.replaced): la última vez que se hizo ese reemplazo (por nombre), aunque haya sido en otra semana o como extra.
const normN = (n) => String(n || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/\s+/g, " ").trim();
// v1.136.0 (Joaquín): CAMBIO DE EJERCICIO. Al cambiar un ejercicio en una rutina, el casillero (exId) podía quedar igual y heredaba los
// pesos y el progreso del anterior. Ahora el mismo exId solo cuenta si además es el mismo ejercicio (sameLift); un cambio de NOMBRE sí
// conserva su historial: por libId (renombrar en la biblioteca), por aka (nombres anteriores del ejercicio) o por esta lista.
const RENAMED = [
  ["Curl Martillo", "Curl Martillo con Mancuernas Bilateral Sentado"],
  ["Remo Foco Dorsal Uni PL", "Remo Unilateral Alto en Máquina con Discos Agarre Supino"],
  ["Remo T Trapecio y DP", "Remo T Agarre Neutro"],
  ["SLDL o 45°", "SLDL en Máquina"],
  ["PL Press Inclinado", "Press de Pecho Acostado en Máquina con Agarre Neutro"],
  ["Remo Espalda Completa", "Remo con Apoyo en Pecho en Máquina Agarre Neutro"],
  ["Hip Thrust BB", "Hip Thrust en Máquina con Peso Integrado"],
  ["Press Militar Delt Ant", "Press Militar 90° en Máquina con Discos"],
  ["Remo Foco Dorsal + Trapecio", "Remo Gironda Bilateral con Agarre Neutro 45° de Abducción de Codo"],
  ["Remo Espalda Completa Máquina", "Remo Gironda Bilateral con Agarre Neutro 45° de Abducción de Codo"],
  ["Extensión de Tríceps Trasnuca con Mancuernas", "Extensión de Tríceps Bilateral con Mancuernas Acostado"],
  ["Hip Thrust en Máquina Pausa Arriba", "Hip Thrust en Máquina con Discos"],
  ["Preacher Curl Unilateral DB", "Curl Predicador Unilateral con Mancuerna en Banco Scott"],
  ["DB RDL (Straps)", "V Stance RDL con Mancuernas"],
  ["DB Curl Sentada", "Curl de Bíceps con Mancuernas Bilateral Sentado"],
  ["Extensión de Tríceps Apoyada", "Extensión de Tríceps Bilateral en Polea con Espalda Apoyada"],
  ["Press Militar en Máquina/Smith", "Press Militar Recorrido Completo en Smith"],
  ["Abdomen en Polea", "Crunch Abdominal en Polea de Espaldas"],
  ["Pantorrilla Tempo 330 Prensa TG", "Pantorrilla en Prensa Technogym"],
  ["Chest Press Hammer", "Press de Pecho HS Sentado en Máquina con Discos"],
  ["Remo Unilateral en Banco Polea", "Remo Unilateral Alto en Polea Sentado"],
  ["Preacher Curl Bilateral Hammer", "Curl Predicador Bilateral en Máquina"],
  ["Pantorrilla Tempo 330 Parado", "Pantorrilla en Máquina Parado"],
  ["Dip Machine Hammer Strength", "Fondos en Máquina Hammer Strength"],
  ["Extensión de Tríceps en Polea Agarre V", "Extensión de Tríceps Bilateral en Polea con Espalda Apoyada"],
  ["Preacher Curl en Máquina Bilateral", "Curl Predicador Bilateral en Máquina"]
];
const RN = new Set(RENAMED.map(([a, b]) => nkEx(a) + "|" + nkEx(b)));
const renamed = (a, b) => nkEx(a) === nkEx(b) || RN.has(nkEx(a) + "|" + nkEx(b)) || RN.has(nkEx(b) + "|" + nkEx(a));
const sameNamed = (a, b) => renamed(a, b) || sameName(a, b) || (!!ownVideo(a) && ownVideo(a) === ownVideo(b));
const precise = (a, b) => { const x = exTokens(a || ""), y = exTokens(b || ""); return x.every((t) => y.includes(t)) || y.every((t) => x.includes(t)); };
const hadName = (o, n) => (o?.aka || []).some((a) => nkEx(a) === nkEx(n));
// ¿y (lo entrenado) y e (el ejercicio de ahora) son el mismo ejercicio, aunque se llamen distinto?
export function sameLift(y, e) {
  if (sameNamed(y.name, e.name) || hadName(e, y.name) || hadName(y, e.name)) return true;
  const a = !y.replaced && y.libId, b = !e.replaced && e.libId;
  return a && b ? a === b : precise(y.name, e.name);
}
// Lo que se planificó en un ejercicio de una sesión (si hubo reemplazo SOS, el original)
const planned = (q) => (q.replaced ? { name: q.replacedFrom || q.orig?.name || q.name, libId: q.libId, aka: q.aka } : q);
// El coach escribe otro nombre en un ejercicio de una rutina: true = es el mismo (queda con ese nombre y recuerda el anterior);
// false = es OTRO ejercicio (quien llama crea uno nuevo, para que no herede pesos, setup ni progreso). lib = ítems de la biblioteca.
export function renameLift(e, v, lib = []) {
  if (!String(e.name || "").trim()) { e.name = v; return true; }
  const l = lib.find((x) => nkEx(x.name) === nkEx(v));
  if (!(sameNamed(e.name, v) || (precise(e.name, v) && !(l && e.libId && l.id !== e.libId)))) return false;
  addAka(e, e.name); e.name = v; if (l) e.libId = l.id; else delete e.libId;
  return true;
}
export const addAka = (e, old) => { if (old && !hadName(e, old)) e.aka = [...(e.aka || []), old].slice(-6); };
const sameEx = (y, e) => (e.replaced ? renamed(y.name, e.name) : !y.replaced && ((y.exId === e.exId && sameLift(y, e)) || renamed(y.name, e.name)));
const hasData = (y) => (y?.sets || []).some((z) => z.w !== "" || z.r !== "");
// Entrenamiento en otro gimnasio (v1.57): session.otherGym = { name, keep: [exId…] }. Sus ejercicios NO sirven de referencia
// ni cuentan para el progreso, salvo los de `keep` (mismo equipo, ej. mancuernas).
export const exCounts = (s, y) => !s?.otherGym || (s.otherGym.keep || []).includes(y?.exId);
export function lastEx(sessions, s, e) {
  const t0 = s.startedAt || Infinity;
  const before = sessions.filter((x) => x.status === "fin" && x.id !== s.id && (x.startedAt || 0) < t0).sort((a, b) => (b.startedAt || 0) - (a.startedAt || 0));
  // v1.73.3: si el mismo ejercicio está DOS veces en la rutina (ej. Press banca pesado y después liviano), cada uno toma SU propia
  // serie de la última vez: primero por id; por nombre solo si ese ejercicio anterior no corresponde a otro ejercicio de la sesión de hoy.
  const ids = new Set((s.exercises || []).map((y) => y.exId).filter((id) => id && id !== e.exId));
  const ok = (x, y) => hasData(y) && exCounts(x, y);
  const pick = (list) => { for (const x of list) { const L = x.exercises || []; const m = (!e.replaced && L.find((y) => !y.replaced && y.exId === e.exId && sameLift(y, e) && ok(x, y))) || L.find((y) => sameEx(y, e) && !ids.has(y.exId) && ok(x, y)); if (m) return { ex: m, date: x.date, sid: x.id }; } return null; };
  // v1.65.2 (pedido de Joaquín): primero la última sesión de ESTA MISMA rutina (ej. el lunes pasado para "Posterior A");
  // solo si en esta rutina nunca se hizo el ejercicio, la última vez en cualquier rutina.
  // v1.66.1 (Joaquín: "las comparaciones son de una sesión vs otra"): un ejercicio original se compara SOLO con la sesión anterior de su
  // misma rutina — si en esta rutina es la primera vez, no hay comparación. Solo un reemplazo SOS busca su última vez en cualquier rutina.
  // v1.78.0 (Joaquín): entrenando en OTRO gimnasio con nombre (ej. "Melipilla"), la referencia son los pesos que hizo en ESE mismo
  // gimnasio: primero la misma rutina ahí, después el mismo ejercicio ahí en cualquier rutina. Si nunca entrenó ahí, sigue como siempre.
  const g = gymKey(s);
  if (g) {
    const here = before.filter((x) => gymKey(x) === g), okG = (x, y) => hasData(y);
    const pickG = (list) => { for (const x of list) { const L = x.exercises || []; const m = (!e.replaced && L.find((y) => !y.replaced && y.exId === e.exId && sameLift(y, e) && okG(x, y))) || L.find((y) => sameEx(y, e) && !ids.has(y.exId) && okG(x, y)); if (m) return { ex: m, date: x.date, sid: x.id, gym: x.otherGym.name, otherR: x.routineId !== s.routineId }; } return null; };
    const r = (s.routineId && pickG(here.filter((x) => x.routineId === s.routineId))) || pickG(here); if (r) return r;
  }
  if (s.routineId) { const same = pick(before.filter((x) => x.routineId === s.routineId)); if (same || !e.replaced) return same; }
  return pick(before);
}
// Gimnasio de una sesión: "" = el de siempre; si no, el nombre normalizado (sin tildes ni mayúsculas) de otherGym.name
export const gymKey = (s) => (s?.otherGym?.name ? normN(s.otherGym.name) : "");
// Gimnasios donde entrenó (fuera del de siempre), del más reciente al más antiguo: [{ name, date, n }]
export function gymList(sessions) {
  const m = new Map();
  for (const x of sessions || []) { const k = gymKey(x); if (!k || x.status !== "fin") continue; const o = m.get(k); if (!o) m.set(k, { name: x.otherGym.name.trim(), date: x.date, n: 1 }); else { o.n++; if (x.date > o.date) { o.date = x.date; o.name = x.otherGym.name.trim(); } } }
  return [...m.values()].sort((a, b) => (a.date < b.date ? 1 : -1));
}
// ---------- Récords personales (v1.64, pedido de Joaquín): "nuevo peso" = más kg que nunca en ese ejercicio;
// "rep extra" = más reps que nunca con ese peso (o con uno mayor). Sin importar el RIR. La primera vez no es récord.
// Historial = series de sesiones terminadas anteriores que cuentan (no otro gimnasio) + series anteriores de la misma sesión.
export function exHistory(sessions, s, e) {
  const t0 = s.startedAt || Infinity, out = [];
  for (const x of sessions || []) if (x.status === "fin" && x.id !== s.id && (x.startedAt || 0) < t0)
    for (const y of x.exercises || []) if (sameEx(y, e) && exCounts(x, y)) for (const z of y.sets || []) if (+z.w > 0 && +z.r > 0) out.push({ w: +z.w, r: +z.r });
  return out;
}
export function prCheck(hist, ex, j) {
  const x = ex.sets[j]; if (!x || !(+x.w > 0) || !(+x.r > 0)) return null;
  const H = [...hist, ...ex.sets.slice(0, j).filter((z) => +z.w > 0 && +z.r > 0).map((z) => ({ w: +z.w, r: +z.r }))];
  if (!hist.length) return null;
  const w = +x.w, r = +x.r, fmt = (v) => String(v).replace(".", ",");
  if (w > Math.max(...H.map((z) => z.w))) return { k: "peso", t: `Nuevo peso: ${fmt(w)} kg` };
  const atW = H.filter((z) => z.w >= w);
  if (atW.length && r > Math.max(...atW.map((z) => z.r))) return { k: "reps", t: `Récord: ${r} reps con ${fmt(w)} kg` };
  return null;
}
// Sesión "virtual" de referencia: por cada ejercicio de s, sus series de la última vez (se usa igual que prevSession con refSet)
export function prevFor(sessions, s) {
  if (!s) return null;
  return { virtual: true, exercises: (s.exercises || []).map((e) => { const L = lastEx(sessions, s, e); return { exId: e.exId, name: L?.ex.name || e.name, sets: L?.ex.sets || [], date: L?.date || null, tech: L?.ex.tech || "", gym: L?.gym || "", otherR: !!L?.otherR }; }) };
}
export const refInfo = (prev, exId) => prev?.exercises?.find((e) => e.exId === exId) || null;
// Qué intentar hoy según cómo salió la última vez (antes de anotar la serie de hoy). Técnica primero.
export function nextHint(ref, t = {}) {
  if (!ref || ref.w === "" || ref.r === "") return null;
  const rg = range(t.reps), tr = t.rir === "F" ? -1 : t.rir === "" || t.rir == null ? 1 : +t.rir, r = +ref.r, a = rirN(ref.rir);
  if (ref.tech === "peor") return { k: "y", t: "Técnica peor la última vez: mantén el peso y afírmala" };
  if (a === -1 && tr !== -1) return { k: "y", t: "Llegaste al fallo: mantén el peso y deja 1 rep en reserva" };
  if (rg && r < rg.lo - 1) return { k: "r", t: "Te faltaron reps: baja un poco el peso" };
  if (rg && (r > rg.hi || (r >= rg.hi && a != null && a > tr))) return { k: "g", t: "Te sobró margen: intenta subir el peso" };
  return null; // sin nada especial que cambiar: no se muestra sugerencia (menos ruido)
}

// ---------- Modificaciones de rutina que ve el cliente (v1.48, regla de Joaquín):
// SOLO cuentan series, reps, RIR, orden y cambio/alta/baja de ejercicios. NO cuentan peso sugerido, comentarios por ejercicio
// (esos se ven en la sesión, sobre el ejercicio), tips, descanso, tempo ni el comentario general de la rutina.
const rirT = (v) => (v === "F" ? "al fallo" : v === "" || v == null ? "sin RIR" : "RIR " + v);
export function setChanges(a, b) {
  const out = [];
  for (let j = 0; j < Math.max(a.length, b.length); j++) {
    const o = a[j], e = b[j];
    if (!o) out.push(`se agrega la serie ${j + 1} (${e.reps || "–"} reps, ${rirT(e.rir)})`);
    else if (!e) out.push(`se quita la serie ${j + 1}`);
    else { const t = []; if (String(o.reps ?? "") !== String(e.reps ?? "")) t.push(`${o.reps || "–"} → ${e.reps || "–"} reps`); if (String(o.rir ?? "") !== String(e.rir ?? "")) t.push(`${rirT(o.rir)} → ${rirT(e.rir)}`); if (t.length) out.push(`serie ${j + 1}: ${t.join(", ")}`); }
  }
  return out;
}
const fmtSets = (s) => (s || []).map((x) => String(x.reps ?? "") + "@" + String(x.rir ?? "")).join(",");
export function modsBetween(old, exercises) {
  const list = [], ids = new Set();
  (exercises || []).forEach((e, k) => {
    const o = old.find((x) => x.id === e.id);
    if (!o) { list.push(`Nuevo ejercicio: ${e.name}`); ids.add(e.id); return; }
    if (o.name !== e.name) { list.push(`${o.name} → ${e.name}`); ids.add(e.id); }
    if (fmtSets(o.sets) !== fmtSets(e.sets)) { setChanges(o.sets || [], e.sets || []).forEach((t) => list.push(`${e.name}: ${t}`)); ids.add(e.id); }
    if (old.indexOf(o) !== k) { list.push(`${e.name}: cambió de orden`); ids.add(e.id); }
  });
  old.filter((o) => !(exercises || []).find((e) => e.id === o.id)).forEach((o) => list.push(`Se quitó: ${o.name}`));
  return { list, ids };
}
// Lo que el cliente ve de una rutina modificada. Con `changes.base` se recalcula con la regla de arriba; los avisos antiguos
// guardados como texto (`pre`, o `list` sin base) se filtran: fuera peso sugerido, descanso, tempo, comentarios.
// Semana en que aplican los cambios: si cuando el coach los guardó el cliente YA había hecho esa rutina esa semana,
// son para la semana siguiente (pedido de Joaquín, 27-nov). Corrige también avisos guardados antes de esta regla.
export function changesWeek(r, sessions) {
  const ch = r?.changes; if (!ch?.week) return null;
  const done = (sessions || []).some((s) => s.routineId === r.id && s.status === "fin" && s.weekKey === ch.week && (s.endedAt || s.startedAt || 0) <= (ch.at || 0));
  return done ? "S" + String(+ch.week.slice(1) + 1).padStart(2, "0") : ch.week;
}
// Semana a la que van los ajustes del coach (v1.51, regla de Joaquín): si el cliente aún no entrena en su semana actual,
// los ajustes son para ESTA semana; si ya entrenó al menos una vez, esperan a la siguiente. Antes de partir: su semana 1.
// v1.124.0 (Joaquín: "estoy ajustando con la última sesión de referencia: es para la próxima vez que haga esa sesión"): con `rid`
// se mira solo ESA rutina: si todavía no la hace esta semana, los ajustes son para esta semana aunque ya haya hecho otras.
export function targetWeek(c, sessions, today = ymd(), rid = null) {
  const st = appStart(c);
  if (st && today < st) return weekInfo(c, st);
  const w = weekInfo(c, today);
  const trained = (sessions || []).some((s) => s.status === "fin" && !s.imported && s.weekKey === w.key && (!rid || s.routineId === rid));
  return trained ? weekInfo(c, addDays(w.last, 1)) : w;
}
// Estado de revisión de una rutina para la semana destino: ok (revisada: con ajustes o sin cambios) · due (tiene datos nuevos
// de la semana anterior y aún no la revisas) · wait (todavía no hay nada nuevo que revisar)
export function routineReview(r, T, sessions) {
  if (r.review?.week === T.key) return { k: "ok", same: !!r.review.same }; // solo cuenta la marca explícita del coach (v1.53)
  if (changesWeek(r, sessions) === T.key) return { k: "due", edited: true };
  const prevKey = "S" + String(+T.key.slice(1) - 1).padStart(2, "0");
  return (sessions || []).some((s) => s.routineId === r.id && s.status === "fin" && s.weekKey === prevKey) ? { k: "due" } : { k: "wait" };
}
// La rutina tal como corresponde a una semana (v1.50, regla de Joaquín: los cambios esperan a la semana siguiente).
// Si los cambios guardados son para una semana POSTERIOR a weekKey, esa semana se sigue con la versión anterior (changes.base).
export function routineFor(r, weekKey, sessions) {
  const ch = r?.changes; if (!ch || ch.base == null || !weekKey) return r;
  const wk = changesWeek(r, sessions); if (!wk || wk <= weekKey) return r;
  let ex; try { ex = JSON.parse(ch.base); } catch (e) { return r; }
  // Lo fijo del ejercicio (unilateral) se toma siempre de la versión actual
  // v1.111.4 (Joaquín: "le cambié el nombre al press de un cliente y en la vista cliente sigue el video anterior"): nombre, video,
  // tips, tempo, descanso y reemplazos son lo fijo del ejercicio → se ven al tiro; solo series/reps/RIR/kg esperan a la semana siguiente.
  const FIX = ["name", "libId", "aka", "video", "notes", "tempo", "rest", "alts"];
  ex = ex.map((o) => { const cur = (r.exercises || []).find((x) => x.id === o.id); if (!cur) return o; const fx = {}; for (const k of FIX) if (cur[k] !== undefined) fx[k] = cur[k];
    return { ...o, ...fx, ...(cur.uni != null ? { uni: cur.uni } : {}), pair: !!cur.pair }; });
  return { ...r, exercises: ex, note: ch.baseNote ?? r.note, changes: null, pending: wk };
}
export function routineMods(r, weekKey, sessions) {
  const ch = r?.changes; if (!ch || (weekKey && (sessions ? changesWeek(r, sessions) : ch.week) !== weekKey)) return { list: [], ids: new Set() };
  const notes = new Set((r.exercises || []).filter((e) => e.weekNote).map((e) => `${e.name}: ${e.weekNote}`));
  const okTxt = (t) => !notes.has(t) && !/^Comentario de la rutina:/.test(t) && !/: (descanso|tempo) /.test(t) && !/: peso sugerido [\d.,]+ kg$/.test(t) && !/: serie \d+: peso sugerido [\d.,]+ kg$/.test(t);
  const strip = (t) => t.replace(/, peso sugerido [\d.,]+ kg/g, "");
  const pre = (ch.base != null ? ch.pre || [] : ch.list || []).map(strip).filter(okTxt);
  // Sin base (avisos antiguos): "Modificado" solo para los ejercicios que siguen nombrados en la lista ya filtrada
  if (ch.base == null) return { list: pre, ids: new Set((r.exercises || []).filter((e) => pre.some((t) => t.startsWith(e.name + ":") || t.endsWith("→ " + e.name) || t === "Nuevo ejercicio: " + e.name)).map((e) => e.id)) };
  let old = []; try { old = JSON.parse(ch.base); } catch (e) {}
  const m = modsBetween(old, r.exercises);
  return { list: [...new Set([...pre, ...m.list])], ids: m.ids };
}

// v1.95 (Joaquín, cliente nuevo): si el cliente nunca ha terminado una sesión de esta rutina, es la primera vez que la ve:
// no hay "ajustes" que mostrarle (nada de Ajustada / Modificado / Ajuste de esta semana). Solo para la vista del cliente.
export const firstTimeRoutine = (r, sessions) => Array.isArray(sessions) && !sessions.some((s) => s.routineId === r?.id && s.status === "fin");
export const clientMods = (r, weekKey, sessions) => (firstTimeRoutine(r, sessions) ? { list: [], ids: new Set() } : routineMods(r, weekKey, sessions));
// Tempo para mostrar: "3-3-0-" → "3-3-0" (sin los tramos vacíos del final; un tramo vacío en medio cuenta como 0)
export const tempoTxt = (t) => { const a = String(t || "").split("-").map((x) => x.trim()); while (a.length && a[a.length - 1] === "") a.pop(); return a.length > 1 || (a[0] && /\D/.test(a[0])) ? a.map((x) => x || "0").join("-") : (a[0] || ""); };

// v1.63: los cambios de la semana separados por ejercicio (el cliente los ve en cada ejercicio al tocar Ver o Empezar,
// no en una lista larga en la pantalla de la semana). Devuelve { [exId]: ["Serie 1: 8-10 → 6-8 reps", …] } y los quitados.
export function exModMap(r, mods) {
  const map = {}, cap = (t) => t.charAt(0).toUpperCase() + t.slice(1);
  for (const e of r?.exercises || []) {
    const out = [];
    for (const t of mods.list) {
      if (t.startsWith(e.name + ": ")) out.push(cap(t.slice(e.name.length + 2)));
      else if (t === "Nuevo ejercicio: " + e.name) out.push("Ejercicio nuevo en tu rutina");
      else if (t.endsWith(" → " + e.name) && !t.includes(": ") && t.slice(0, -(e.name.length + 3)).trim()) out.push("Reemplaza a " + t.slice(0, -(e.name.length + 3)));
    }
    if (out.length) map[e.id] = out;
  }
  return { map, removed: mods.list.filter((t) => t.startsWith("Se quitó: ")).map((t) => t.slice(10)) };
}
// Crea una sesión nueva a partir de la rutina
// Ejercicios unilaterales: cada serie se anota por lado (izquierdo y derecho)
export const isUniName = (n) => /\buni(lateral)?\b/i.test(n || "");
export const splitSides = (arr, blank) => arr.flatMap((x) => [{ ...x, side: "I" }, { ...(blank ? blank() : x), side: "D" }]);
export const setLabel = (ex, j) => (ex.sides ? `Serie ${Math.floor(j / 2) + 1} ${ex.sets[j]?.side === "D" || j % 2 ? "derecha" : "izquierda"}` : `Serie ${j + 1}`);
const blankSet = () => ({ w: "", r: "", rir: "", note: "", done: false });
export function newSession(client, routine0, date = ymd(), sessions = null) {
  const wk = weekInfo(client, date).key, routine = routineFor(routine0, wk, sessions);
  const mods = clientMods(routine, wk, sessions), mx = exModMap(routine, mods).map;
  // v1.128.0: si nunca ha hecho la rutina (bloque recién publicado), el kg sugerido la espera aunque parta la semana siguiente
  const staleW = routine === routine0 && !!routine0.wWeek && routine0.wWeek !== wk && !firstTimeRoutine(routine0, sessions);
  return {
    id: uid(), routineId: routine.id, routineName: routine.name, date, weekKey: weekInfo(client, date).key,
    startedAt: Date.now(), status: "curso", coachNote: routine.note || "",
    exercises: routine.exercises.map((e) => {
      // v1.68: el kg sugerido es de una semana (routine.wWeek); si es de otra semana no se muestra
      const sides = e.uni ?? isUniName(e.name), tg = (e.sets || []).map((x) => (staleW && x.w != null ? (({ w, ...o }) => o)(x) : x));
      return {
        exId: e.id, name: e.name, ...(e.libId ? { libId: e.libId } : {}), ...(e.aka ? { aka: e.aka } : {}), ...(e.alt ? { alt: true } : {}), video: e.video || "", inc: e.inc || 2.5, rest: e.rest || null, notes: e.notes || "", tempo: e.tempo || "", weekNote: e.weekNote || "", wSug: e.wSug || "", weekVideo: e.weekVideo?.url ? e.weekVideo : null,
        target: sides ? splitSides(tg) : tg, alts: e.alts || [], changed: mods.ids.has(e.id), chg: mx[e.id] || [], sides, pair: !!e.pair,
        sets: sides ? splitSides(tg.map(blankSet), blankSet) : tg.map(blankSet), tech: ""
      };
    })
  };
}

// "8" → {lo:8,hi:8}; "6-8" → {lo:6,hi:8}
export function range(s) { const m = String(s ?? "").match(/(\d+)\s*[-–a]\s*(\d+)/); if (m) return { lo: +m[1], hi: +m[2] }; const n = parseInt(s); return isNaN(n) ? null : { lo: n, hi: n }; }

// Sugerencia para la siguiente serie. La técnica va antes que el peso.
// Qué hacer con una serie según cómo salió (técnica primero, después reps/RIR)
export function setVerdict(ex, j) {
  const s = ex.sets[j]; if (!s || s.w === "" || s.r === "") return null;
  const t = ex.target[j] || ex.target[ex.target.length - 1] || {};
  // v1.127.0: si el plan PIDE fallo, llegar al fallo es cumplir (antes decía "baja el peso"); dejar reps en reserva arriba del rango = subir
  const askF = t.rir === "F", rg = range(t.reps), tr = askF ? 0 : t.rir === "" || t.rir == null ? 1 : +t.rir;
  const r = +s.r, rir = s.rir === "" ? null : s.rir;
  if (s.tech === "peor") return { a: "mant", why: "la técnica empeoró: primero afírmala" };
  if ((rir === "F" && !askF) || (rg && r < rg.lo - 1)) return { a: "baja", why: rir === "F" && !askF ? "llegaste al fallo" : "te faltaron 2 o más reps" };
  if (rg && ((r >= rg.hi && rir != null && rir !== "F" && +rir > tr) || r > rg.hi)) return { a: "sube", why: "te sobró margen" };
  return { a: "mant", why: "" };
}
// Mensaje bajo el ejercicio: durante la sesión habla de la serie siguiente;
// al completar la última, resume qué hacer la próxima semana serie por serie.
export function suggest(ex, j) {
  if (ex.sides) return suggestSides(ex, j);
  const v = setVerdict(ex, j); if (!v) return null;
  const last = j >= ex.sets.length - 1;
  if (!last) {
    const t = ex.target[j] || {}, nt = ex.target[j + 1] || t, s = ex.sets[j];
    const heavier = range(nt.reps) && range(t.reps) && range(nt.reps).hi < range(t.reps).lo; // la siguiente pide menos reps
    let a = v.a;
    if (a === "mant" && heavier && s.tech !== "peor") a = "sube";
    const txt = { sube: "sube el peso (salto mínimo)", mant: "mantén el peso", baja: "baja el peso" }[a];
    return { a, last: false, text: `${setLabel(ex, j + 1)}: ${txt}`, why: v.why };
  }
  const per = ex.sets.map((_, k) => setVerdict(ex, k));
  const words = { sube: "sube (salto mínimo)", mant: "mantén", baja: "baja" };
  const items = per.map((x, k) => (x ? `${setLabel(ex, k)}: ${words[x.a]}` : null)).filter(Boolean);
  const worst = per.some((x) => x?.a === "baja") ? "baja" : per.some((x) => x?.a === "sube") ? "sube" : "mant";
  const tech = ex.sets.some((x) => x.tech === "peor");
  return { a: worst, last: true, text: "Próxima semana", items, why: tech ? "Alguna serie salió con peor técnica: no subas peso ahí hasta afirmarla." : "" };
}
// Unilaterales: los dos lados van siempre con el MISMO peso; manda el lado más débil
const RANK = { baja: 0, mant: 1, sube: 2 };
const pairVerdict = (ex, p) => {
  const a = setVerdict(ex, p * 2), b = setVerdict(ex, p * 2 + 1); if (!a || !b) return null;
  const w = RANK[a.a] <= RANK[b.a] ? a : b;
  return { a: w.a, why: w.why ? `${RANK[a.a] <= RANK[b.a] ? "lado izquierdo" : "lado derecho"}: ${w.why}` : "" };
};
function suggestSides(ex, j) {
  const pairs = ex.sets.length / 2, p = Math.floor(j / 2);
  if (j % 2 === 0) return { a: "mant", last: false, text: `Serie ${p + 1} derecha: mismo peso que la izquierda`, why: "en unilaterales ambos lados usan el mismo peso; si un lado cuesta más, descansa un poco más entre lados" };
  const v = pairVerdict(ex, p); if (!v) return null;
  if (p < pairs - 1) {
    const t = ex.target[j] || {}, nt = ex.target[j + 1] || t;
    const heavier = range(nt.reps) && range(t.reps) && range(nt.reps).hi < range(t.reps).lo;
    let a = v.a; if (a === "mant" && heavier && !ex.sets.slice(j - 1, j + 1).some((x) => x.tech === "peor")) a = "sube";
    return { a, last: false, text: `Serie ${p + 2} (ambos lados): ${{ sube: "sube el peso (salto mínimo)", mant: "mantén el peso", baja: "baja el peso" }[a]}`, why: v.why };
  }
  const per = [...Array(pairs)].map((_, k) => pairVerdict(ex, k));
  const words = { sube: "sube (salto mínimo)", mant: "mantén", baja: "baja" };
  const worst = per.some((x) => x?.a === "baja") ? "baja" : per.some((x) => x?.a === "sube") ? "sube" : "mant";
  return { a: worst, last: true, text: "Próxima semana (mismo peso en ambos lados)", items: per.map((x, k) => (x ? `Serie ${k + 1}: ${words[x.a]}` : null)).filter(Boolean), why: per.find((x) => x?.why)?.why || "" };
}

// Reps "efectivas" = reps hechas + RIR (las que te quedaban en reserva). 7 reps RIR 1 = 8; 7 reps RIR 7 = 14; al fallo = las reps hechas.
// Es la forma justa de comparar dos series (lados izq/der, o semana vs semana). Sin RIR anotado se usan las reps tal cual.
const rirN = (v) => (v === "F" ? -1 : v === "" || v == null ? null : +v);
export const repsEff = (x) => { const r = +x.r, a = rirN(x.rir); return a == null ? r : r + Math.max(0, a); };
// ¿Cómo salió esta serie vs la misma serie de la vez anterior? Texto en palabras simples (sin "reps + RIR").
// k: up / same / down / bad (técnica peor) / new. t = frase larga, s = frase corta (imagen para compartir).
const nRep = (n) => `${n} rep${n === 1 ? "" : "s"}`;
const plusMinus = (n, what) => (n > 0 ? `${n} ${what} más` : `${-n} ${what} menos`);
export function perfText(x, ref) {
  const dw = Math.round((x.w - ref.w) * 10) / 10, dr = +x.r - +ref.r;
  // El fallo NO es un RIR (rep incompleta, fatiga variable): solo se compara la reserva entre dos RIR numéricos
  const a = rirN(x.rir), b = rirN(ref.rir), both = a != null && b != null && a !== -1 && b !== -1;
  const da = both ? a - b : 0, de = dr + da; // de = cambio de reps contando las que quedaron en reserva
  const fallo = a === -1 && b !== -1 ? " y al fallo" : b === -1 && a != null && a !== -1 ? " y sin llegar al fallo" : "";
  const res = da ? `${Math.abs(da)} ${da > 0 ? "más" : "menos"} en reserva` : "";
  if (dw > 0) return { k: "up", t: `Subió ${dw} kg${dr ? ` (${plusMinus(dr, dr === 1 || dr === -1 ? "rep" : "reps")})` : ""}`, s: `+${dw} kg` };
  if (dw < 0) return { k: de > 0 ? "same" : "down", t: `Bajó ${-dw} kg${dr > 0 ? ` e hizo ${nRep(dr)} más` : dr < 0 ? ` e hizo ${nRep(-dr)} menos` : ""}`, s: `−${-dw} kg` };
  // mismo peso
  const k = de > 0 ? "up" : de < 0 ? "down" : "same";
  let t;
  if (!dr && !da) t = a === -1 && b !== -1 ? "Mismas reps, pero al fallo" : b === -1 && a != null && a !== -1 ? "Mismas reps, sin llegar al fallo" : "Igual que la vez anterior";
  else if (!dr) t = `Mismas reps, con ${res}${fallo}`;
  else if (!da) t = `${dr > 0 ? "+" : "−"}${nRep(Math.abs(dr))}${fallo}`;
  else t = `${dr > 0 ? "+" : "−"}${nRep(Math.abs(dr))}${(dr > 0) === (da > 0) ? " y" : ", pero"} con ${res}${fallo}`;
  if (dr && da && !de) t += " (equivale a lo mismo)";
  const sh = !dr && !da ? "Igual" : !dr ? `${da > 0 ? "+" : "−"}${Math.abs(da)} en reserva` : `${dr > 0 ? "+" : "−"}${nRep(Math.abs(dr))}${da ? `, ${da > 0 ? "+" : "−"}${Math.abs(da)} RIR` : ""}`;
  return { k, t, s: sh };
}
export function setProgress(x, ref) {
  if (x.w === "" || x.r === "") return null;
  if (!ref || ref.w === "" || ref.r === "") return { k: "new", t: "Primera vez", s: "Primera vez" };
  const p = perfText(x, ref);
  if (x.tech === "peor") return { k: "bad", perf: p.k, t: `Técnica peor · ${p.t.charAt(0).toLowerCase() + p.t.slice(1)}`, s: "Técnica peor" };
  return p;
}
// Veredicto del ejercicio completo vs la última vez. Manda la PRIMERA serie (regla de Joaquín), pero la técnica nunca se pierde "normal":
// · una serie con técnica peor y otra bien → mixto (bien la que salió bien, ajusta la técnica de la otra) · todas con técnica peor → bad
// · la 1ª progresa → up (si la 2ª bajó en reps, se avisa: es normal que cueste más después de progresar en la primera)
// · progresa otra serie pero la 1ª bajó → part · solo bajas → down · nada cambia → same
export function exProgress(e, prevS) {
  const all = e.sets.map((x, j) => ({ j, p: setProgress(x, refSet(prevS, e.exId, j)) })).filter((o) => o.p);
  const cmp = all.filter((o) => o.p.k !== "new"); if (!all.length) return null; if (!cmp.length) return { k: "new", t: "Primera vez" };
  const isFirst = (o) => (e.sides ? o.j < 2 : o.j === 0);
  const sn = (o) => (e.sides ? Math.floor(o.j / 2) + 1 : o.j + 1);
  const lst = (arr) => [...new Set(arr.map(sn))].join(" y ");
  const first = cmp.filter(isFirst), rest = cmp.filter((o) => !isFirst(o));
  const has = (arr, k) => arr.some((o) => o.p.k === k);
  const bad = cmp.filter((o) => o.p.k === "bad"), okT = cmp.filter((o) => o.p.k !== "bad");
  if (bad.length && !okT.length) return { k: "bad", t: "Técnica peor" };
  if (bad.length) return { k: "mix", t: `Mixto · técnica peor en la serie ${lst(bad)}`, note: `Bien la serie ${lst(okT)}; ajusta tu técnica para que la serie ${lst(bad)} también salga bien.` };
  const dn = rest.filter((o) => o.p.k === "down"), upRest = rest.filter((o) => o.p.k === "up");
  if (has(first, "up") && !has(first, "down"))
    return { k: "up", t: "Progresó", note: dn.length ? `La serie ${lst(dn)} bajó: es normal que cueste más después de progresar en la primera.` : "" };
  if (has(first, "down")) return upRest.length ? { k: "part", t: `Progresó en la serie ${lst(upRest)}, bajó en la 1` } : { k: "down", t: "Bajó" };
  if (upRest.length) return dn.length ? { k: "part", t: `Progresó en la serie ${lst(upRest)}` } : { k: "up", t: "Progresó" };
  if (dn.length) return { k: "same", t: "Se mantuvo", note: `La serie ${lst(dn)} bajó.` };
  return { k: "same", t: "Se mantuvo" };
}
// Resumen de la sesión por ejercicio
export function sessionProgress(s, prevS) {
  const v = s.exercises.filter((e) => exCounts(s, e)).map((e) => ({ e, p: exProgress(e, prevS) })).filter((x) => x.p && x.p.k !== "new");
  const c = (k) => v.filter((x) => x.p.k === k);
  return { comp: v.length, up: c("up"), part: c("part"), mix: c("mix"), same: c("same"), down: c("down"), bad: c("bad") };
}

export const MEASURE_ZONES = [
  ["cuello", "Cuello", "Bajo la nuez, cinta horizontal."],
  ["hombros", "Hombros", "En la parte más ancha de los hombros, brazos relajados a los lados."],
  ["pecho", "Pecho", "A la altura de los pezones, al final de una espiración normal."],
  ["brazo", "Brazo (relajado)", "En el punto medio entre hombro y codo, brazo colgando relajado."],
  ["cintura", "Cintura", "En la parte más angosta del abdomen, entre costillas y ombligo."],
  ["abdomen", "Abdomen (ombligo)", "A la altura del ombligo, sin meter la guata."],
  ["cadera", "Cadera", "En la parte más prominente de los glúteos, pies juntos."],
  ["muslo", "Muslo", "Justo bajo el pliegue del glúteo, peso repartido en ambas piernas."],
  ["pantorrilla", "Pantorrilla", "En la parte más ancha, de pie y relajado."]
];
export const PHOTO_TYPES = [["frente", "Frente"], ["espalda", "Espalda"], ["perfil", "Perfil"], ["pose", "Pose libre"]];
// v1.73.1: "Pose" y "Extra" se juntaron en "Pose libre" (varias fotos); las fotos antiguas "extra" se leen como pose
export const progPhotos = (l) => l.filter((p) => !["comida", "equipo"].includes(p.kind)).map((p) => (p.kind === "extra" ? { ...p, kind: "pose" } : p));

// ---------- Etapas nutricionales (calendario por semanas)
// client.stages = [{ phase, from, to, kcal, cho, fat, prot, steps, water, note }]  (from/to = n° de semana)
export const PHASE_PCT = { "Break de dieta": 0, "Déficit leve": -10, "Déficit moderado": -20, "Déficit agresivo": -25, "Mini cut": -30, "Mantención": 0, "Recomposición corporal": -5, "Dieta reversa": 5, "Superávit / Volumen": 10 };
export const PHASES = { "Break de dieta": "#a855f7", "Déficit leve": "#e0484e", "Déficit moderado": "#c3242b", "Déficit agresivo": "#8e1b1f", "Mini cut": "#b0263a", "Mantención": "#7d7d86", "Recomposición corporal": "#3b82f6", "Dieta reversa": "#d6a21e", "Superávit / Volumen": "#22a35a" };
export const phaseColor = (p) => PHASES[p] || "#6b6b72";
export function stageAt(c, date) {
  const n = weekInfo(c, date).n;
  return (c.stages || []).find((s) => +s.from >= 1 && n >= +s.from && n <= +s.to) || null;
}
// Objetivos vigentes en una fecha: los de la etapa (si hay) sobre los generales del cliente
// Cada etapa puede ajustar porciones por grupo (s.adj = { "Cereales": -1, "Aceites y grasas": -0.5 }):
// la pauta cambia y los alimentos de ese grupo en las opciones del plan se achican (o agrandan) en la misma proporción.
// Si la etapa no fija calorías/macros, se recalculan con los macros de las porciones de intercambio.
// Planes de alimentación por etapa (20-nov): c.plans = { "Mantención": { menus, pauta, pautaLeg, targets: {kcal, cho, fat, prot}, calc }, … }.
// La app muestra el plan de la etapa marcada en el Timeline para esa semana. Si esa etapa no tiene plan, queda el plan general (c.menus…).
export const phaseAt = (c, date = ymd()) => stageAt(c, date)?.phase || c.phase || null;
export const hasPlans = (c) => !!c.plans && Object.keys(c.plans).length > 0;
// Solo entrenamiento: las metas salen de la calculadora del cliente (c.selfCalc = settings/calc, se adjunta al cargar)
export function applyStage(c, date = ymd()) {
  const o = applyStage0(c, date), sc = c?.service === "entrenamiento" ? c.selfCalc : null;
  if (sc && +sc.kcal) { for (const k of ["kcal", "cho", "fat", "prot"]) o[k] = +sc[k]; o.selfGoal = sc.goalName || ""; }
  return o;
}
function applyStage0(c, date = ymd()) {
  const s = stageAt(c, date), ph = s?.phase || c.phase || null, P = ph ? c.plans?.[ph] : null;
  let o = { ...c, phase: ph || c.phase };
  if (P) { o = { ...o, menus: P.menus || [], pauta: P.pauta || {}, pautaLeg: P.pautaLeg || {}, planPhase: ph }; for (const k of ["kcal", "cho", "fat", "prot"]) if (+P.targets?.[k]) o[k] = +P.targets[k]; }
  if (!s) return o;
  o.stage = s;
  const adj = P ? [] : Object.entries(s.adj || {}).filter(([, d]) => +d); // con plan propio de la etapa, el ajuste ya está en su pauta
  if (adj.length && o.pauta) {
    const pauta = { ...o.pauta }, f = {}, dm = { kcal: 0, cho: 0, fat: 0, prot: 0 };
    for (const [g, d] of adj) {
      const old = +pauta[g] || 0, nu = Math.max(0, old + +d); pauta[g] = nu;
      if (old > 0) f[g] = nu / old;
      const G = GROUPS[g]; if (G) { const real = nu - old; dm.kcal += real * G[0]; dm.cho += real * G[1]; dm.fat += real * G[2]; dm.prot += real * G[3]; }
    }
    o.pauta = pauta;
    if (o.pautaLeg) { o.pautaLeg = { ...o.pautaLeg }; for (const [g, d] of adj) if (o.pautaLeg[g] != null) o.pautaLeg[g] = Math.max(0, +o.pautaLeg[g] + +d); }
    if (o.menus) o.menus = o.menus.map((m) => ({ ...m, meals: m.meals.map((ml) => ({ ...ml, items: ml.items.map((it) => (f[it.cat] != null && f[it.cat] !== 1 ? { ...it, por: it.por != null ? Math.round(it.por * f[it.cat] * 100) / 100 : it.por, g: it.g != null ? Math.round(it.g * f[it.cat]) : it.g, adj: true } : it)).filter((it) => !(it.adj && !it.g)) })) }));
    for (const k of ["kcal", "cho", "fat", "prot"]) if ((s[k] === "" || s[k] == null) && c[k]) o[k] = Math.round(c[k] + dm[k]);
  }
  const fixed = (k) => P && +P.targets?.[k]; // las metas del plan de la etapa mandan
  for (const k of ["kcal", "cho", "fat", "prot", "water"]) if (!fixed(k) && (s[k] === "" || s[k] == null) && s.auto?.[k] != null) o[k] = +s.auto[k];
  for (const k of ["kcal", "cho", "fat", "prot", "steps", "water"]) if (!fixed(k) && s[k] !== "" && s[k] != null) o[k] = +s[k];
  return o;
}
export const adjTxt = (adj) => Object.entries(adj || {}).filter(([, d]) => +d).map(([g, d]) => `${g} ${+d > 0 ? "+" : "−"}${String(Math.abs(+d)).replace(".", ",")}`).join(" · ");
// Barra de calendario de etapas
export function stagesBar(c, curN) {
  const st = [...(c.stages || [])].sort((a, b) => a.from - b.from);
  if (!st.length) return `<p class="muted small">Aún no hay etapas definidas.</p>`;
  const last = Math.max(curN + 2, ...st.map((s) => +s.to));
  const cells = [];
  for (let n = 1; n <= last; n++) { const s = st.find((x) => n >= +x.from && n <= +x.to); cells.push({ n, s }); }
  const segs = []; for (const c2 of cells) { const l = segs[segs.length - 1]; if (l && l.s === c2.s) l.to = c2.n; else segs.push({ s: c2.s, from: c2.n, to: c2.n }); }
  return `<div class="stagebar">${segs.map((g) => `<div class="seg-st ${g.s ? "" : "empty"}" style="flex:${g.to - g.from + 1};${g.s ? `background:${phaseColor(g.s.phase)}` : ""}" title="${g.s ? g.s.phase : "Sin etapa"}">
    <b>${g.s ? g.s.phase : "—"}</b><small>S${g.from}${g.to > g.from ? "–" + g.to : ""}${g.s?.kcal ? " · " + g.s.kcal + " kcal" : ""}</small></div>`).join("")}
    <i class="now" style="left:calc(${((curN - 0.5) / last) * 100}% - 1px)"><span>Hoy</span></i></div>`;
}


// ---------- Check-in semanal (mismo contenido que la hoja "Check-In Semanal" de COACHING LIVIANA)
const L5 = ["Muy bajo", "Bajo", "Normal", "Alto", "Muy alto"];
const Q5 = ["Muy malo", "Malo", "Regular", "Bueno", "Muy bueno"];
const FREQ = ["0 veces", "1 vez a la semana", "2 veces a la semana", "3 veces a la semana", "4 veces a la semana", "5 veces a la semana", "6 veces a la semana", "Todos los días"];
// Check-in v1.18: primero las preguntas abiertas que dan algo con qué trabajar (progreso, barreras, lo que viene,
// un foco concreto); después las escalas rápidas. Lo que la app ya sabe (entrenos hechos, días registrados) no se pregunta.
// Cada pregunta: [clave, texto, tipo, detalle, placeholder]. Tipo: "text", "line", "num", lista de opciones o { multi }.
// Detalle: texto (siempre se pide) o { when: [respuestas], ph } → el campo para explicar aparece solo con esas respuestas.
const why = (when, ph = "¿Por qué?") => ({ when, ph });
export const CHECKIN = [
  { t: "Lo más importante de tu semana", open: true, q: [
    ["facil", "¿Qué se te hace más fácil ahora que hace un mes? (en el gimnasio, al comer, en tu día a día)", "text"],
    ["barrera", "¿Qué hizo más fácil o más difícil seguir tu plan esta semana?", "text"],
    ["orgullo", "¿De qué te sientes orgulloso esta semana?", "text"],
    ["proxSemana", "¿Pasa algo la próxima semana que debamos planificar? (viajes, pruebas, turnos, panoramas, poco sueño…)", "text"],
    ["foco", "¿En qué cosa en particular quieres enfocarte de aquí al próximo check-in? Que sea concreta y realista", "line", null, "Ej: llevar almuerzo a la pega 4 días"]
  ] },
  { t: "Entrenamiento", q: [
    ["otroDeporte", "¿Hiciste otro deporte o actividad física aparte de lo planificado?", ["No", "Sí"], why(["Sí"], "¿Cuál y cuánto?")],
    ["motivEnt", "Disposición a entrenar / motivación", ["Muy baja", "Baja", "Normal", "Alta", "Muy alta"], why(["Muy baja", "Baja"])],
    ["entAcotar", "Arriba está lo que anotaste al terminar cada sesión (fuerza, energía, DOMS, molestias). ¿Algún comentario o algo que acotar? Si se te pasó anotar algo, cuéntamelo aquí", "text"],
    ["confianza", "¿Qué ejercicio sientes que ya dominas y harías bien sin mí? ¿Y en cuál todavía no te sientes seguro?", "text"],
    ["top", "Top 3 series o ejercicios de la semana", "list3"],
    ["peor", "El ejercicio o la serie que más te costó", "line", null, "Ej: sentadilla hack, la segunda serie"]
  ] },
  { t: "Nutrición", q: [
    ["adhPlan", "¿Qué tanto pudiste seguir el plan de alimentación?", ["Menos del 50%", "50–70%", "70–90%", "Más del 90%"]],
    ["nutDificil", "¿Qué fue lo que más te costó de seguir el plan de alimentación?", "text"],
    ["nutFacil", "¿Qué fue lo más fácil de seguir en el plan de alimentación?", "text"],
    ["nutMejorar", "¿Qué crees que podría mejorar para seguir tu plan de alimentación?", "text"],
    ["hambre", "Hambre durante la semana", ["Sin hambre", "Poca hambre", "Lo normal", "Hambriento", "Muy hambriento"]],
    ["saciedad", "Saciedad después de comer", ["Poca", "Satisfecho", "Muy satisfecho", "Incómodamente satisfecho"]],
    ["antojos", "Antojos durante la semana", ["No tuve", "Pocos", "Varios", "Muchos"]],
    ["fueraPlan", "Si tuviste comidas fuera de plan, ¿en qué contexto fueron? (cumpleaños, viaje, salida, ansiedad…)", "text"]
  ] },
  { t: "Encuesta de tendencia de consumo", freq: true, q: ["Frutas", "Verduras", "Lácteos", "Carne/Pollo/Cerdo", "Pescado/Mariscos", "Legumbres", "Huevo", "Frutos secos", "Semillas", "Ultraprocesados", "Mayo/Mantequilla/Margarina", "Azúcar de mesa", "Embutidos", "Alcohol"].map((f) => ["f_" + f, f, FREQ]) },
  { t: "Digestión", q: [
    ["bristol", "¿Cómo fueron tus deposiciones?", ["Duras", "Normales", "Blandas", "Pastosas (entre blandas y líquidas)", "Líquidas"]],
    ["digest", "Digestión en general", ["Muy mala", "Mala", "Regular", "Buena", "Muy buena"]],
    ["digAcotar", "Arriba están tus deposiciones y molestias de cada día. ¿Algo que acotar? (un día que no anotaste, una molestia que no registraste…)", "text"]
  ] },
  { t: "Recuperación, rendimiento y energía", sleep: true, q: [
    ["enerFuera", "Energía fuera de las sesiones", ["Muy baja", "Baja", "Normal", "Alta", "Muy alta"]],
    ["recup", "¿Te sientes lo suficientemente recuperado de una sesión a otra?", ["Sí", "Más o menos", "No"]],
    ["salud", "¿Cómo te sentiste de salud en general?", ["Terrible", "Mal", "Regular", "Bien", "Muy bien", "Excelente"]],
    ["resfrio", "¿Hubo algún signo de resfrío o enfermedad esta semana?", ["Todo bien", "Síntomas leves", "Me enfermé"]],
    ["recAcotar", "Arriba está tu sueño registrado y cómo se compara con la semana anterior. ¿Algún comentario o algo que no alcanzaste a anotar?", "text"]
  ] },
  { t: "Estrés y ánimo", q: [
    ["estEmo", "Estrés emocional", L5], ["estFis", "Estrés físico", L5], ["estLab", "Estrés laboral/profesional", L5], ["estGen", "Estrés en general", L5],
    ["animo", "Ánimo en general", Q5], ["comEst", "¿Algo que quieras contarme de cómo estuviste?", "text"]
  ] },
  { t: "Sintomatología", q: [
    ["sintomas", "¿Has tenido alguno de estos síntomas durante la última semana?", { multi: ["Dolores de cabeza", "Debilidad/fatiga sin motivo aparente", "Mareos o visión borrosa", "Adormecimiento de extremidades", "Calambres", "Disnea (falta de aire)", "Náuseas o vómitos", "Diarrea", "Estreñimiento", "Distensión abdominal (hinchazón)", "Flatulencias (gases excesivos)", "Pérdida de apetito", "Cambios de ánimo", "Insomnio", "Dificultad para concentrarse", "Irritabilidad excesiva", "Alergias", "Acné", "Picazón"] }],
    ["comSin", "Comentarios", "text"]
  ] },
  { t: "Experiencia con la asesoría", q: [
    ["expProg", "¿Cómo te sientes con el progreso que hemos tenido?", ["No he visto progreso", "Podría ser mejor", "Satisfecho", "Muy satisfecho", "Increíble"]],
    ["expRetro", "¿Qué tan útil te fue mi retroalimentación durante esta semana?", ["No la vi", "No me sirvió", "No la apliqué", "Útil", "Muy útil"]],
    ["sugerencia", "¿Tienes alguna sugerencia sobre qué podría hacer yo para facilitar tu proceso?", "text"],
    ["llamada", "¿Sientes que necesitas agendar una llamada rápida durante la semana para ponernos al día con algo en específico?", ["No", "Sí"], why(["Sí"], "¿Sobre qué?")]
  ] },
  { t: "Consultas / dudas", q: [
    ["consultas", "¿Necesitas algo en particular de mí esta semana? ¿Tienes dudas o consultas sobre tu plan de entrenamiento o de alimentación?", "text"]
  ] }
];
// v1.99.0 (Joaquín): ya no se preguntan en el check-in porque la app las registra (encuesta de cada sesión, sueño diario,
// deposiciones y molestias diarias): entGeneral, fuerza, doms, articular, enerSes, suenoVs, depos, comDig. En su lugar el cliente
// ve "según lo que registraste" y un campo para acotar. Los check-ins antiguos que las tienen se siguen mostrando (CHECKIN_OLD).
// Preguntas de versiones anteriores: se siguen mostrando en el panel si un check-in antiguo las tiene
// Preguntas que solo tienen sentido con un plan de alimentación (solo entrenamiento no tiene plan: registra y compara con sus macros)
export const PLAN_Q = new Set(["adhPlan", "nutDificil", "nutFacil", "nutMejorar", "fueraPlan"]);
export const CHECKIN_OLD = { entGeneral: "¿Cómo estuvieron los entrenamientos en general?", fuerza: "Fuerza y rendimiento", doms: "DOMS / dolor muscular post entrenamiento", articular: "¿Hubo dolor articular durante los entrenamientos?", enerSes: "Energía durante las sesiones", suenoVs: "Sueño comparado con la semana anterior", depos: "Deposiciones por día (promedio de la semana)", comDig: "Molestias o síntomas intestinales", cintura: "Circunferencia de cintura (cm)", momentoDificil: "¿Qué comida o momento del día te costó más?", todos: "¿Hiciste todos los entrenamientos?", progCarga: "¿Hubo progreso de carga/repeticiones?", progTec: "¿Hubo progreso de técnica?", comEnt: "Comentarios de entrenamiento", motivNut: "Motivación para tomar buenas decisiones alimentarias", contribuyen: "¿Las decisiones que tomaste contribuyen a tus objetivos?", comNut: "Comentarios de nutrición", comFreq: "Comentarios de consumo", comRec: "Comentarios de recuperación", dificil: "¿Algo que se te haya dificultado más?", mejorar: "¿Algo que desees mejorar para la semana que viene?", expResp: "Tiempo de respuesta", expServ: "Servicio en general" };


// ---------- v1.75.0 (Joaquín): check-in de los clientes de SOLO NUTRICIÓN = su formulario de Google,
// con un bloque de "metas de la semana" que el coach edita por cliente y por semana (client.ciGoals = { S03: [meta…] }).
// Meta: { id, q (pregunta), obj (objetivo que ve el cliente), type: "dias" (0–7) | "veces" (0–3 o más) | "num" | "texto" }.
// Tipos nuevos de pregunta: { sc: n, lo, hi } escala 1..n con etiquetas en los extremos · { d8: 1 } días 0–7 · { urine: 1 } color de orina 1–8.
export const isNutCi = (c) => c?.service === "nutricion";
export const ciGoalsFor = (c, wkey) => (c?.ciGoals || {})[wkey] || [];
export const GOAL_TYPES = [["dias", "Días (0–7)"], ["veces", "Veces (0–3 o más)"], ["num", "Número"], ["texto", "Texto corto"]];
export const VECES = ["0", "1", "2", "3 o más"];
// Número de días/veces que pide el objetivo ("4 días", "5 de 7", "al menos 1 vez", "diarios") → para pintar el resultado
const NUMW = { un: 1, una: 1, uno: 1, dos: 2, tres: 3, cuatro: 4, cinco: 5, seis: 6, siete: 7 };
export function goalTarget(g) {
  // v1.76.3: el objetivo es la meta redactada ("Desayunar antes de empezar a trabajar 3 de 7 días"); acepta números en palabras
  const o = String(g?.obj || "").toLowerCase().replace(/\b(un|una|uno|dos|tres|cuatro|cinco|seis|siete)\b/g, (w) => NUMW[w]);
  if (g?.type === "veces") { const m = o.match(/(\d+)\s*(vez|veces|d[ií]as?|noches?)/); return m ? +m[1] : null; }
  if (g?.type !== "dias") return null;
  let m = o.match(/(\d)\s*de\s*(los\s*)?7/); if (m) return +m[1];
  m = o.match(/(\d)\s*(días|dias|día|dia|noches?|veces|vez|d\b)/); if (m) return +m[1];
  if (/diari|todos los días|cada día|todas las noches/.test(o)) return 7;
  return null;
}
export const goalVal = (g, v) => (v == null || v === "" ? null : g.type === "veces" ? (v === "3 o más" ? 3 : +v) : g.type === "dias" ? +v : null);
export const goalColor = (g, v) => { const t = goalTarget(g), n = goalVal(g, v); if (t == null || n == null || isNaN(n)) return ""; return n >= t ? "g" : t >= 3 && n >= t - 1 ? "y" : "r"; };
// ---------- v1.100.0 (Joaquín): cada meta se muestra comparada con la semana anterior: meta de la semana pasada · lo que hizo · meta de esta semana.
// La meta de la semana pasada se encuentra por `from` (id de la meta de la que viene) o, si no, por la misma pregunta.
export const wkPrev = (wkey) => "S" + String(+String(wkey).slice(1) - 1).padStart(2, "0");
const gNorm = (s) => String(s || "").toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9]+/g, " ").trim();
export const goalPrev = (g, prevGoals = []) => prevGoals.find((p) => g.from && p.id === g.from) || prevGoals.find((p) => gNorm(p.q) && gNorm(p.q) === gNorm(g.q)) || null;
const gUnit = (g, n) => (g.type === "veces" || /\b(vez|veces)\b/.test(String(g.obj || "").toLowerCase()) ? (n === 1 ? "vez" : "veces") : /noche/.test(String(g.obj || g.q || "").toLowerCase()) ? (n === 1 ? "noche" : "noches") : n === 1 ? "día" : "días");
const gNum = (g) => { const m = String(g?.obj || "").match(/\d{1,3}(?:\.\d{3})+|\d+(?:,\d+)?/); return m ? +m[0].replace(/\./g, "").replace(",", ".") : null; };
// Meta en corto ("4 de 7 días", "1 vez", "7.000 pasos"); si no tiene número, la meta completa
export const goalShort = (g) => {
  const t = goalTarget(g);
  if (t != null) return g.type === "veces" || gUnit(g, 2) === "veces" ? `${t} ${gUnit(g, t)}` : t === 7 ? (/noche/.test(String(g.obj || "").toLowerCase()) ? "todas las noches" : "todos los días") : `${t} de 7 ${gUnit(g, 7)}`;
  if (g.type === "num") { const m = String(g.obj || "").match(/(\d{1,3}(?:\.\d{3})+|\d+(?:,\d+)?)\s*([a-záéíóúñ]+)?/i); if (m) return m[1] + (m[2] ? " " + m[2] : ""); }
  return g.obj || g.q || "";
};
export const goalValTxt = (g, v) => (v == null || v === "" ? "sin respuesta" : g.type === "dias" ? `${v} ${gUnit(g, +v)}` : g.type === "veces" ? (v === "3 o más" ? "3 o más veces" : `${v} ${gUnit(g, +v)}`) : String(v));
// ↑ sube · = se mantiene · ↓ se ajusta (baja) · ≠ cambia (metas de texto)
export function goalTrend(prev, g) {
  const a = goalTarget(prev) ?? (prev.type === "num" ? gNum(prev) : null), b = goalTarget(g) ?? (g.type === "num" ? gNum(g) : null);
  if (a != null && b != null) return b > a ? ["up", "↑ Sube"] : b < a ? ["down", "↓ Se ajusta"] : ["eq", "= Se mantiene"];
  return gNorm(prev.obj) === gNorm(g.obj) ? ["eq", "= Se mantiene"] : ["ch", "≠ Cambia"];
}
// HTML de la comparación. prevGoals = metas de la semana anterior; prevCi = check-in de la semana anterior (con sus respuestas m_<id>)
export function goalCmpHtml(g, wn, prevGoals, prevCi, who = "Hiciste") {
  const p = goalPrev(g, prevGoals || []);
  if (!p) return wn > 1 ? `<div class="gcmp"><em class="gtr new">🆕 Meta nueva esta semana</em></div>` : "";
  const v = prevCi ? prevCi["m_" + p.id] : null, col = goalColor(p, v) || "a", [tc, tt] = goalTrend(p, g);
  return `<div class="gcmp"><span><i>Semana ${wn - 1}</i><b>${goalShort(p).replace(/[&<>"]/g, (ch) => "&#" + ch.charCodeAt(0) + ";")}</b></span><span><i>${who}</i><b class="mv ${prevCi ? col : "a"}">${prevCi ? goalValTxt(p, v) : "sin check-in"}</b></span><span><i>Semana ${wn}</i><b>${goalShort(g).replace(/[&<>"]/g, (ch) => "&#" + ch.charCodeAt(0) + ";")}</b></span><em class="gtr ${tc}">${tt}</em></div>`;
}
// ---------- v1.101.0: tabla de 4 columnas del check-in (Meta · Semana N objetivo · Logrado · Semana N+1 ajuste)
// Nombre de la meta sin su número ("Desayunar antes de empezar a trabajar 3 de 7 días de la semana" → "Desayunar antes de empezar a trabajar")
export function goalLabel(g) {
  if (g?.label) return g.label;
  let o = String(g?.obj || g?.q || "");
  if (g?.type === "texto") return o;
  o = o.replace(/\s*\b\d+\s*de\s*(los\s*)?7\s*(días|dias|noches)?(\s*de\s*la\s*semana)?/i, "")
    .replace(/\s*\bal menos\s+(un|una|uno|dos|tres|cuatro|cinco|seis|siete|\d+)\s+(vez|veces|días?|dias?|noches?)(\s+(a|de)\s+la\s+semana|\s+del\s+fin\s+de\s+semana)?/i, "")
    .replace(/\s*\b\d+\s+(días|dias|noches|veces|vez)(\s+(a|de)\s+la\s+semana)?/i, "")
    .replace(/\s*\b(diarios|diarias|todos los días|cada día)\b(?=[\s,.]*$)/i, g?.type === "num" ? " $1" : "");
  if (g?.type === "num") o = o.replace(/\s*\b(\d{1,3}(?:\.\d{3})+|\d+(?:,\d+)?)\s*/, " ");
  o = o.replace(/\s+([,.])/g, "$1").replace(/[\s,;:]+$/, "").replace(/\s{2,}/g, " ").trim();
  return o || g?.obj || g?.q || "";
}
// Cambia el número del objetivo dentro de la meta redactada (lo que el coach ajusta a mano en la tabla)
export function goalWithTarget(g, n) {
  let o = String(g.obj || "");
  const fixU = (s) => s.replace(/\b1 veces\b/g, "1 vez").replace(/\b([2-9]) vez\b/g, "$1 veces").replace(/\b1 días\b/g, "1 día").replace(/\b1 noches\b/g, "1 noche").replace(/\b([2-9]) día\b/g, "$1 días").replace(/\b([2-9]) noche\b/g, "$1 noches");
  if (g.type === "num") { const m = o.match(/\d{1,3}(?:\.\d{3})+|\d+(?:,\d+)?/); const t = Number(n).toLocaleString("es-CL"); return { ...g, obj: m ? o.replace(m[0], t) : `${o} ${t}`.trim() }; }
  o = o.replace(/\b(un|una|uno|dos|tres|cuatro|cinco|seis|siete)\b(?=\s+(vez|veces|días?|dias?|noches?)\b)/gi, (w) => NUMW[w.toLowerCase()]);
  let out;
  if (/\d\s*de\s*(los\s*)?7/i.test(o)) out = o.replace(/(\d)(\s*de\s*(los\s*)?7)/i, `${n}$2`);
  else if (/\d+\s*(días|dias|día|dia|noches?|veces|vez)\b/i.test(o)) out = o.replace(/\d+(\s*(días|dias|día|dia|noches?|veces|vez)\b)/i, `${n}$1`);
  else if (/\b(diarios|diarias|todos los días|cada día)\b/i.test(o)) out = +n === 7 ? o : o.replace(/\b(diarios|diarias|todos los días|cada día)\b/i, `${n} de los 7 días de la semana`);
  else out = `${o} ${n} ${g.type === "veces" ? "veces" : "días"} a la semana`.trim();
  return { ...g, obj: fixU(out) };
}
export const SC = (n, lo, hi) => ({ sc: n, lo, hi });
export const scOpts = (t) => Array.from({ length: t.sc }, (_, i) => String(i + 1));
export const CHECKIN_NUT = [
  { t: "Tus metas de la semana", metas: true, open: true, q: [
    ["nEnergia", "¿Cómo estuvo tu energía esta semana?", SC(5, "Muy baja", "Muy alta")],
    ["nMetaCosto", "¿Qué meta te costó más esta semana y por qué?", "text"]
  ] },
  { t: "Peso y medidas", body: true, q: [
    ["nCintura", "Circunferencia de cintura (cm) · a la altura del ombligo, en ayunas", "num"]
  ] },
  { t: "Alimentación", q: [
    ["nAdh", "Del 1 al 10, ¿qué tanto pudiste seguir el plan de alimentación esta semana?", SC(10, "Nada", "Completamente")],
    ["nFuera", "¿Cuántas comidas fuera del plan tuviste esta semana?", ["0", "1–2", "3–4", "5 o más"]],
    ["nHambre", "Del 1 al 10, ¿cómo estuvo tu hambre esta semana?", SC(10, "Casi sin hambre", "Mucha hambre todo el día")],
    ["nSaciedad", "Del 1 al 10, ¿qué tan satisfecho quedabas después de comer?", SC(10, "Seguía con hambre", "Demasiado lleno")],
    ["nAntojos", "¿Tuviste antojos? ¿En qué momento?", { multi: ["No tuve antojos", "En la mañana", "En la tarde", "En la noche", "El fin de semana"] }],
    ["nDistrib", "¿Sientes que la distribución de tus tiempos de comida se adapta bien a ti y a tu rutina?", "text"],
    ["nAjustes", "Si no se adapta del todo, ¿has hecho ajustes por tu cuenta para cumplir tus requerimientos? ¿Cuáles?", "text"],
    ["nPorcionar", "¿Tuviste dificultades para porcionar algún alimento? ¿Cuál?", "text"],
    ["nFacil", "¿Qué se te hizo más fácil con la alimentación esta semana?", "text"],
    ["nDificil", "¿Qué se te hizo más difícil con la alimentación esta semana y por qué?", "text"]
  ] },
  { t: "Tendencia de consumo", freq: true, q: ["Lácteos", "Carnes rojas", "Carnes blancas", "Pescados y mariscos", "Huevos", "Frutos secos", "Semillas", "Mayo/Mantequilla/Margarina", "Ultraprocesados", "Embutidos", "Azúcar", "Miel", "Bebidas y jugos azucarados", "Comidas fuera de casa o delivery"].map((f) => ["f_" + f, f, { d8: 1 }]) },
  { t: "Hidratación", q: [["nOrina", "¿De qué color fue tu orina la mayor parte de la semana?", { urine: 1 }]] },
  { t: "Actividad física", q: [
    ["nDiasEnt", "¿Cuántos días entrenaste o hiciste deporte esta semana?", { d8: 1 }],
    ["nIntens", "Intensidad promedio de tus entrenamientos", SC(10, "Muy suave", "Esfuerzo máximo")],
    ["nPreEnt", "¿Comiste algo antes de entrenar? ¿Qué y cuánto tiempo antes?", "text"],
    ["nRend", "¿Cómo estuvo tu rendimiento entrenando esta semana?", SC(5, "Mucho peor de lo habitual", "Mucho mejor de lo habitual")],
    ["nCambioRend", "¿Notaste algún cambio en tu rendimiento deportivo o en tu recuperación? Cuéntame.", "text"]
  ] },
  { t: "Sueño, bienestar y digestión", sleep: true, q: [
    ["nHoras", "Horas de sueño promedio por noche", ["Menos de 5", "5–6", "6–7", "7–8", "Más de 8"]],
    ["nCalSueno", "Calidad del sueño", SC(5, "Muy mala", "Excelente")],
    ["nHorario", "Hora promedio de dormir y de despertar", "line", null, "Ej: 0:30 y 8:00"],
    ["nAnimo", "Ánimo esta semana", SC(5, "Muy bajo", "Muy alto")],
    ["nEstres", "Estrés esta semana", SC(5, "Muy bajo", "Muy alto")],
    ["nComEst", "Si quieres, cuéntame más sobre tu energía, ánimo o estrés esta semana", "text"],
    ["nDepos", "¿Cuántas veces fuiste al baño (deposiciones) esta semana?", ["Menos de 3", "3–6", "1 al día", "Más de 1 al día"]],
    ["nBristol", "¿Cómo fueron tus deposiciones la mayor parte de la semana? (escala de Bristol)", ["Tipo 1: trozos duros separados, como nueces", "Tipo 2: forma de salchicha, con grumos", "Tipo 3: salchicha con grietas en la superficie", "Tipo 4: salchicha lisa y blanda", "Tipo 5: trozos blandos con bordes definidos", "Tipo 6: trozos blandos con bordes irregulares, pastosa", "Tipo 7: líquida, sin trozos sólidos"]]
  ] },
  { t: "Ciclo menstrual", fem: true, q: [
    ["nMenst", "¿Tuviste tu menstruación esta semana?", ["Sí", "No", "No aplica"]],
    ["nCiclo", "¿Notaste cambios por tu ciclo?", { multi: ["Más hambre o antojos", "Menos energía", "Hinchazón o retención", "Cambios en la digestión", "Cambios de ánimo", "Ninguno"] }]
  ] },
  { t: "Síntomas", q: [
    ["nSint", "¿Tuviste alguno de estos síntomas esta semana?", { multi: ["Dolores de cabeza", "Debilidad o fatiga sin motivo aparente", "Mareos o visión borrosa", "Adormecimiento de alguna parte del cuerpo", "Calambres", "Falta de aire (disnea)", "Sed excesiva", "Ganas de orinar frecuentemente", "Orina oscura o turbia", "Apetito muy aumentado", "Pérdida de apetito", "Pitido en el oído", "Piel pálida", "Caída de cabello abundante", "Uñas quebradizas o muy blandas", "Acné", "Picazón", "Alergias", "Cicatrización lenta", "Náuseas y/o vómitos", "Diarrea", "Estreñimiento", "Distensión abdominal (hinchazón)", "Gases excesivos", "Reflujo", "Acidez", "Cambios de ánimo", "Irritabilidad excesiva", "Insomnio", "Dificultad para concentrarse", "Ninguno"] }],
    ["nSintOtro", "Otro síntoma o comentario", "line", null, "Opcional"]
  ] },
  { t: "Cierre de la semana", q: [
    ["nProg", "¿Cómo te sientes con el progreso que tuviste esta semana?", SC(5, "Nada conforme", "Muy conforme")],
    ["nOrgullo", "Menciona 3 cosas de las que te sientes orgulloso esta semana", "text"],
    ["nMejorar", "¿Qué te gustaría mejorar para la próxima semana?", "text"],
    ["nDudas", "¿Tienes dudas o consultas sobre tu plan de alimentación o sobre nutrición en general?", "text"],
    ["nNecesita", "¿Necesitas algo en específico de mí esta semana?", "text"],
    ["nSuger", "¿Tienes alguna sugerencia para mejorar tu experiencia con la asesoría?", "text"],
    ["nOtro", "¿Hay algo más que quieras comentarme?", "text"]
  ] }
];
// v1.96 (Joaquín): el check-in de la SEMANA 1 no puede preguntar como si llevara meses ("hace un mes", "progreso que hemos
// tenido", "mi retroalimentación", top 3 de la semana). Mismas secciones, mismas claves donde el sentido es el mismo (así el panel
// y el preanálisis las leen igual) y preguntas propias de partida: qué no entendió, ejercicios que no pudo hacer, claridad del inicio.
const W1_TXT = {
  facil: "¿Qué te resultó más fácil de lo que esperabas en esta primera semana?",
  barrera: "¿Qué te costó más o te generó dudas? (registrar, entender tu plan, los ejercicios, el gimnasio…)",
  orgullo: "¿De qué te sientes orgulloso de esta primera semana?",
  confianza: "¿Con qué ejercicios te sentiste cómodo? ¿En cuáles no te sentiste seguro con la técnica?",
  nutDificil: "¿Qué fue lo que más te costó al empezar con el plan de alimentación?",
  nutFacil: "¿Qué fue lo más fácil de incorporar?",
  nutMejorar: "¿Qué crees que te ayudaría a seguirlo mejor la próxima semana?",
  recAcotar: "Arriba está tu sueño registrado. ¿Algún comentario o algo que no alcanzaste a anotar?"
};
const W1_DROP = new Set(); // v1.96.1: Joaquín quiere top 3, "el que más te costó" y fuerza también en la semana 1 (sirven de punto de comparación)
const W1_ADD = {
  Entrenamiento: [["noPudo", "¿Hubo algún ejercicio que no pudiste hacer, que no encontraste en tu gimnasio o que no supiste cómo hacer?", ["No", "Sí"], why(["Sí"], "¿Cuál y qué pasó?")]],
  "Nutrición": [["planClaro", "¿Te quedó claro cómo usar tu plan de alimentación (opciones, reemplazos y registro en la app)?", ["Sí", "Más o menos", "No"], why(["Más o menos", "No"], "¿Qué parte no te quedó clara?")]]
};
const W1_REPLACE = {
  expProg: ["expInicio", "¿Cómo te sentiste en esta primera semana de asesoría?", ["Perdido", "Me costó un poco", "Bien", "Muy bien", "Increíble"], why(["Perdido", "Me costó un poco"], "¿Qué te haría sentir más cómodo?")],
  expRetro: ["expClaro", "¿Te quedaron claras las indicaciones de la reunión de inicio y cómo usar la app?", ["No me quedaron claras", "Más o menos", "Sí, claras", "Muy claras"], why(["No me quedaron claras", "Más o menos"], "¿Qué te gustaría que te explique de nuevo?")]
};
export const CHECKIN_W1 = CHECKIN.map((sec) => ({ ...sec, ...(sec.open ? { t: "Tu primera semana" } : {}), q: (sec.freq ? sec.q : [...sec.q.filter((x) => !W1_DROP.has(x[0])).map((x) => W1_REPLACE[x[0]] || (W1_TXT[x[0]] ? [x[0], W1_TXT[x[0]], ...x.slice(2)] : x)), ...(W1_ADD[sec.t] || [])]) }));
export const W1_LABELS = { noPudo: "Ejercicio que no pudo hacer", planClaro: "¿Le quedó claro cómo usar el plan?", expInicio: "Cómo se sintió la primera semana", expClaro: "Claridad de la reunión de inicio y la app" };
// ci (o la semana del check-in) decide: ci.w1 = true se guarda al enviar el check-in de la semana 1
export const ciFormFor = (c, ci) => (isNutCi(c) ? CHECKIN_NUT : ci?.w1 ? CHECKIN_W1 : CHECKIN);

// ---------- v1.96: foco de la semana ordenado por tema (Sueño, Alimentación, Entrenamiento…). Se guarda igual que antes
// (client.weeklyGoals = líneas): "Tema:" y debajo "- meta". Se leen también los textos libres ("Sueño:" / "- …" / línea sin guion).
export const GOAL_THEMES = [["Alimentación", "🍽️"], ["Sueño", "😴"], ["Entrenamiento", "🏋️"], ["Hidratación", "💧"], ["Pasos y actividad", "🚶"], ["Hábitos", "✅"], ["Estrés y descanso", "🧘"]];
export const themeIcon = (t) => { const k = String(t || "").toLowerCase(); const m = GOAL_THEMES.find(([n]) => k && (n.toLowerCase().startsWith(k.slice(0, 5)) || k.startsWith(n.toLowerCase().slice(0, 5)))) || (/nutri|comida|alimen/.test(k) ? GOAL_THEMES[0] : /agua|hidrat/.test(k) ? GOAL_THEMES[3] : /paso|activ|cardio/.test(k) ? GOAL_THEMES[4] : /entren|gim/.test(k) ? GOAL_THEMES[2] : null); return m ? m[1] : "🎯"; };
const isItemLine = (l) => /^\s*[-•*–]\s*/.test(l);
export function goalGroups(lines) {
  const L = (lines || []).map((x) => String(x).trim()).filter(Boolean), out = [];
  L.forEach((l, i) => {
    if (isItemLine(l)) { const it = l.replace(/^\s*[-•*–]\s*/, "").trim(); if (!out.length) out.push({ t: "", items: [] }); if (it) out[out.length - 1].items.push(it); return; }
    const header = /:$/.test(l) || (L[i + 1] && isItemLine(L[i + 1]));
    if (header) out.push({ t: l.replace(/:\s*$/, "").trim(), items: [] });
    else { const last = out[out.length - 1]; if (last && !last.t) last.items.push(l); else out.push({ t: "", items: [l] }); }
  });
  return out.filter((g) => g.t || g.items.length);
}
export const goalLines = (groups) => groups.filter((g) => g.items.some((x) => x.trim()) || g.t.trim()).flatMap((g) => (g.t.trim() ? [g.t.trim() + ":", ...g.items.filter((x) => x.trim()).map((x) => "- " + x.trim())] : g.items.filter((x) => x.trim())));
export const goalItems = (lines) => goalGroups(lines).flatMap((g) => g.items.map((it) => ({ t: g.t, it })));
export const goalItemTxt = (x) => (x.t ? `${x.t}: ${x.it}` : x.it);


// ---------- Calendario del mes con las etapas (lu–do), como un calendario normal
const MES = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"];
// opts: { month: "AAAA-MM", selWeek: n, act: "acción al tocar un día", nav: "acción ‹ ›", paint: true }
export function monthCal(c, opts = {}) {
  const today = ymd(), [y, m] = (opts.month || today.slice(0, 7)).split("-").map(Number);
  const first = new Date(y, m - 1, 1), startDow = (first.getDay() + 6) % 7, nDays = new Date(y, m, 0).getDate();
  const cells = [];
  for (let i = 0; i < startDow; i++) cells.push(null);
  for (let d = 1; d <= nDays; d++) cells.push(`${y}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}`);
  while (cells.length % 7) cells.push(null);
  const used = new Set();
  const cell = (d) => {
    if (!d) return `<span class="mc-d empty"></span>`;
    const st = c.startDate && d >= c.startDate ? stageAt(c, d) : null, wn = c.startDate && d >= c.startDate ? weekInfo(c, d).n : null;
    if (st) used.add(st.phase);
    const sel = opts.selWeek && wn === opts.selWeek;
    return `<button type="button" class="mc-d ${st ? "st" : ""} ${d === today ? "today" : ""} ${sel ? "sel" : ""}" ${st ? `style="--pc:${phaseColor(st.phase)}"` : ""} ${opts.act && wn ? `data-a="${opts.act}" data-w="${wn}"` : ""} title="${wn ? "Semana " + wn + (st ? " · " + st.phase : "") : ""}">${+d.slice(8)}</button>`;
  };
  const prev = `${m === 1 ? y - 1 : y}-${String(m === 1 ? 12 : m - 1).padStart(2, "0")}`, next = `${m === 12 ? y + 1 : y}-${String(m === 12 ? 1 : m + 1).padStart(2, "0")}`;
  return `<div class="mcal"><div class="mc-h">${opts.nav ? `<button class="icon-btn" data-a="${opts.nav}" data-m="${prev}">‹</button>` : ""}<b>${MES[m - 1][0].toUpperCase() + MES[m - 1].slice(1)} ${y}</b>${opts.nav ? `<button class="icon-btn" data-a="${opts.nav}" data-m="${next}">›</button>` : ""}</div>
  <div class="mc-g">${["lu", "ma", "mi", "ju", "vi", "sá", "do"].map((x) => `<span class="mc-w">${x}</span>`).join("")}${cells.map(cell).join("")}</div>
  <div class="mc-l">${[...used].map((p) => `<span><i style="background:${phaseColor(p)}"></i>${p}</span>`).join("") || '<span class="muted">Sin etapas en este mes</span>'}</div></div>`;
}

// ---------- ¿Qué tan bien está una métrica? (con criterio según el objetivo)
// devuelve "okc" (bien), "lowc" (ojo) o "hic" (lejos); "" si no hay meta
export function judge(metric, v, goal, phase = "") {
  if (v == null || v === 0 || !goal) return "";
  const d = (v - goal) / goal, cut = /Déficit|Mini cut|Mantención|Recomposición|Break/.test(phase), bulk = /Superávit|reversa/.test(phase);
  if (metric === "kcal") { if (Math.abs(d) <= 0.1) return "okc"; if (d > 0) return cut ? "hic" : "lowc"; return bulk ? "hic" : d < -0.25 ? "hic" : "lowc"; }
  if (metric === "cho" || metric === "fat") return Math.abs(d) <= 0.15 ? "okc" : Math.abs(d) <= 0.3 ? "lowc" : "hic";
  if (metric === "prot") return d >= -0.1 ? "okc" : d >= -0.25 ? "lowc" : "hic"; // pasarse en proteína no es malo
  // pasos, agua, sueño: más es mejor
  return d >= -0.1 ? "okc" : d >= -0.3 ? "lowc" : "hic";
}
// Peso corregido: si se pesó sin ir al baño se le resta una deposición promedio (~0,12 kg; mediana 128 g/día y 1,1 deposiciones/día, Rose et al. 2015)
export const STOOL_KG = 0.12;
export const weightCorr = (d) => (d?.weight ? (d.weightBath === false ? d.weight - STOOL_KG : d.weight) : null);
// Agua automática: 40 ml por kg del último peso registrado (redondeado a 100 ml)
export const waterAuto = (kg) => (kg ? Math.round((kg * 40) / 100) * 100 : null);

// Recordatorio de pago que ve el cliente (mismo texto en el panel, para revisarlo antes)
// Recordatorio de pago (inicio del cliente). Los datos para transferir viven en library/payment (los edita el coach en Biblioteca, no van en el código)
// Estado del pago: la fecha de pago es FIJA (payDate, ej. el 9 de cada mes). "Posponer" no la mueve: guarda payGrace
// (plazo acordado) y hasta ese día no se avisa. Devuelve null | "pronto" (≤ 3 días, solo coach) | "hoy" | "vencido" | "pospuesto".
export function payState(c, today = ymd()) {
  if (!c?.payDate) return null;
  const d = diffDays(c.payDate, today);
  if (d > 0) return d <= 3 ? "pronto" : null;
  if (c.payGrace && today < c.payGrace) return "pospuesto";
  return d === 0 ? "hoy" : "vencido";
}
export const PAY_FIELDS = [["name", "Nombre"], ["rut", "RUT"], ["bank", "Banco"], ["type", "Tipo de cuenta"], ["number", "N° de cuenta"], ["email", "Correo"]];
const MONTHS_L = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"];
const longDate = (s) => { const d = parseYmd(s); return `${["domingo", "lunes", "martes", "miércoles", "jueves", "viernes", "sábado"][d.getDay()]} ${d.getDate()} de ${MONTHS_L[d.getMonth()]}`; };
function payData(pay) {
  if (!pay || !PAY_FIELDS.some(([k]) => pay[k])) return "";
  const line2 = [pay.bank, pay.type, pay.number ? "N° " + pay.number : ""].filter(Boolean).join(" · ");
  return `<div class="paydata"><b>Datos para transferir:</b><br>${[pay.name, line2, pay.rut ? "RUT " + pay.rut : "", pay.email].filter(Boolean).map(esc).join("<br>")}</div>`;
}
export function payMsg(c, pay, late = false) {
  const first = (c.name || "").split(" ")[0], hi = `Hola${first ? " " + esc(first) : ""} 👋`;
  return late
    ? `<b>Pago pendiente</b><br>${hi}<br>Tu asesoría se renovaba el ${longDate(c.payDate)} y aún no tengo registrado el pago.${payData(pay)}<p>Una vez transferido recuerda enviarme el comprobante. Si ya pagaste, ignora este mensaje. Si tienes alguna dificultad, escríbeme por WhatsApp y lo vemos.</p>`
    : `${hi}<br>Hoy, ${longDate(c.payDate)}, se renueva tu asesoría.${payData(pay)}<p>Una vez transferido recuerda enviarme el comprobante. Cualquier duda o consulta puedes escribirme por WhatsApp.</p>`;
}

// ---------- Textos en femenino si la clienta es mujer (c.sex === "F"). Las respuestas se guardan igual (en masculino) para no romper comparaciones; solo cambia lo que se muestra.
const FEM = { cansado: "cansada", descansado: "descansada", lleno: "llena", orgulloso: "orgullosa", adolorido: "adolorida", seguro: "segura", hambriento: "hambrienta", satisfecho: "satisfecha", recuperado: "recuperada", relajado: "relajada", despierto: "despierta", perdido: "perdida", "cómodo": "cómoda" };
export const isFem = (c = S.client) => c?.sex === "F";
// v1.83.0 (Joaquín): si registró el sueño menos de la mitad de las noches, el check-in le explica por qué importa y le pregunta por su sueño de la semana
export const SLEEP_Q = [
  ["slH", "¿Cuántas horas dormías por noche, más o menos?", ["Menos de 5 h", "5 a 6 h", "6 a 7 h", "7 a 8 h", "8 a 9 h", "Más de 9 h"]],
  ["slCal", "Calidad de tu sueño en general", ["Muy mala", "Mala", "Regular", "Buena", "Muy buena"]],
  ["slBed", "¿A qué hora te dormías, más o menos?", ["Antes de las 22:00", "22:00 a 23:00", "23:00 a 00:00", "00:00 a 01:00", "Después de la 01:00"]],
  ["slWake", "¿A qué hora despertabas, más o menos?", ["Antes de las 6:00", "6:00 a 7:00", "7:00 a 8:00", "8:00 a 9:00", "Después de las 9:00"]],
  ["slDesp", "¿Cuántas veces despertabas en la noche?", ["Ninguna", "1", "2", "3 o más"]],
  ["slDesc", "¿Cómo te sentías al despertar?", ["Muy cansado", "Cansado", "Normal", "Descansado", "Muy descansado"]],
  ["slCom", "¿Algo afectó tu sueño? (ruido, pantallas, estrés, cafeína, niños…)", "text"],
];
export function gtxt(s, c = S.client) {
  if (!isFem(c) || !s) return s;
  return String(s).replace(/\b(lleno|orgulloso|adolorido|seguro|hambriento|satisfecho|recuperado|relajado|despierto|cansado|descansado|perdido|cómodo)(?![\wáéíóúñ])/gi, (w) => { const f = FEM[w.toLowerCase()]; return w[0] === w[0].toUpperCase() ? f[0].toUpperCase() + f.slice(1) : f; });
}

// v1.131.0 (Joaquín): nombres y tips de ejercicios en femenino para las clientas ("Leg Curl Sentada", "mantente erguida"). Solo cambia lo que
// se MUESTRA: en la rutina y la biblioteca el ejercicio tiene un solo nombre (así calzan el video, el historial y las series por grupo).
// "Torso/pecho erguido" habla del cuerpo, no de ella: queda igual.
const EXF = { sentado: "sentada", parado: "parada", acostado: "acostada", arrodillado: "arrodillada", erguido: "erguida" };
export function exg(s, c = S.client) {
  if (!isFem(c) || !s) return s;
  return String(s).replace(/((?:torso|tronco|cuerpo|pecho|cuello)\s+)?\b(sentado|parado|acostado|arrodillado|erguido)(?![\wáéíóúñ])/gi, (all, body, w) => {
    if (body && /^erguido$/i.test(w)) return all;
    const f = EXF[w.toLowerCase()]; return (body || "") + (w[0] === w[0].toUpperCase() ? f[0].toUpperCase() + f.slice(1) : f);
  }).replace(/(párate alt)o(?![\wáéíóúñ])/gi, "$1a");
}

// ---------- Check-in: a qué semana corresponde
// Si su día de check-in cae al inicio de la semana (≤ 2 días después de que parte, ej. domingo con semanas dom–sáb),
// el check-in de ese día es el de la SEMANA ANTERIOR. ciOff = días desde el inicio de la semana hasta el día de check-in.
export const ciOff = (c) => (c?.checkinDay == null || c.checkinDay === "" || !c.startDate ? null : (+c.checkinDay - parseYmd(c.startDate).getDay() + 7) % 7);
export const ciLate = (c) => { const o = ciOff(c); return o != null && o <= 2; };
// Semana que cubre un check-in hecho hoy. open = es el momento de pedirlo (los 2 últimos días de la semana;
// si es "atrasado": el último día de la semana, el día de check-in y el siguiente).
// v1.98 (Joaquín): si el cliente entró a la app con menos de 4 días de esa semana por delante, esa semana
// NO tiene check-in (no se le pide, no se avisa como atrasado y el coach no la ve como faltante): el primero es el de la
// semana siguiente, en su día de check-in. Ese primer check-in es el que usa las preguntas de partida (CHECKIN_W1).
export const CI_MIN_DAYS = 4;
export const ciSkip = (c, w) => { const from = appStart(c); return !!w && (w.n < 1 || (!!from && diffDays(w.last, from) + 1 < CI_MIN_DAYS)); };
export const ciFirst = (c, w) => { for (let k = 1; k < w.n; k++) if (!ciSkip(c, weekInfo(c, addDays(w.first, -7 * (w.n - k))))) return false; return true; };
export function ciWeek(c, date = ymd()) {
  const r = ciWeek0(c, date), from = appStart(c);
  if (r.open && ciSkip(c, r.w) && r.w.n >= 1) return { w: r.w, open: false };
  // Antes de su primera semana en la app (ej. el domingo antes de partir): se muestra el check-in de la semana en que parte, sin pedirlo
  if (r.w.n < 1 || (from && r.w.last < from)) return { w: weekInfo(c, [date, from].sort().pop()), open: false };
  return r;
}
function ciWeek0(c, date) {
  const w = weekInfo(c, date);
  if (!ciLate(c)) return { w, open: date >= addDays(w.last, -1) };
  const k = diffDays(date, w.first), off = ciOff(c);
  if (k === 6) return { w, open: true }; // último día: ya puede mandar el de esta semana
  return { w: weekInfo(c, addDays(w.first, -7)), open: k <= off + 1 };
}
// v1.99.1 (Joaquín): un check-in atrasado se puede responder hasta CI_LATE_DAYS días después de su día de check-in
// (sin día de check-in definido: desde el último día de la semana). Pasado ese plazo ya no se pide.
export const CI_LATE_DAYS = 3;
export const ciDue = (c, w) => { const o = ciOff(c); return o == null ? w.last : ciLate(c) ? addDays(w.last, o + 1) : addDays(w.first, o); };
export const ciDeadline = (c, w) => addDays(ciDue(c, w), CI_LATE_DAYS);
// v1.120.1 (Joaquín: "no me aparece que mis clientes tengan pendiente enviar sus check-in"): la semana cuyo check-in ya
// tocaba (desde el MISMO día de check-in, antes se esperaba a que pasara ese día). hoy = true si hoy es justo ese día.
export function ciDueNow(c, date = ymd()) {
  const w = weekInfo(c, date);
  for (let i = 0; i <= 2; i++) { const x = weekInfo(c, addDays(w.first, -7 * i)); if (x.n >= 1 && ciDue(c, x) <= date) return { ...x, hoy: ciDue(c, x) === date }; }
  return weekInfo(c, addDays(w.first, -7));
}
// Semana cuyo check-in ya debió llegar (para avisarle al coach). Sin día de check-in: la semana pasada.
export function ciOverdue(c, date = ymd()) {
  const w = weekInfo(c, date), prev = weekInfo(c, addDays(w.first, -7));
  if (!ciLate(c)) return prev;
  return diffDays(date, w.first) > ciOff(c) + 1 ? prev : weekInfo(c, addDays(w.first, -14));
}

// Revisión semanal de la rutina: la ventana parte el día del último entrenamiento de la semana
// (o 2 días antes de que termine si no hay calendario) y dura hasta que empieza la semana siguiente.
export function reviewWindow(c, routines, sessions, today = ymd()) {
  if (!c.startDate || !routines.length || today < appStart(c)) return null; // aún no empieza a usar la app: no hay semana que revisar
  const w = weekInfo(c, today), plan = weekPlan(c, routines, sessions, today);
  const lastTrain = plan.planned.length ? plan.planned[plan.planned.length - 1].date : addDays(w.last, -1);
  const next = weekInfo(c, addDays(w.last, 1));
  // Cada rutina se revisa por separado (r.review = {week, same}); la semana queda revisada si lo están todas (o se marcó todo igual)
  const inUse = isRotation(c) ? c.rotation.order : Object.values(c.schedule || {});
  const scheduled = routines.filter((r) => inUse.includes(r.id));
  const list = (scheduled.length ? scheduled : routines).map((r) => ({ r, done: r.review?.week === next.key, same: r.review?.week === next.key && r.review.same }));
  return { open: today >= lastTrain, next, w, lastTrain, list, done: c.rutReview?.week === next.key || list.every((x) => x.done) };
}

// ---------- Bloque de una rutina semana a semana (coach: Rutinas y Progreso)
// Por cada semana con la rutina terminada toma su último entrenamiento: lo indicado (target) y lo hecho por serie.
// Los unilaterales juntan izquierda y derecha en la misma serie (w/r = izquierda, w2/r2 = derecha).
export function routineBlock(routine, sessions) {
  const fin = sessions.filter((x) => x.routineId === routine.id && x.status === "fin").sort((a, b) => a.startedAt - b.startedAt);
  const byWeek = new Map(); for (const s of fin) byWeek.set(s.weekKey, [...(byWeek.get(s.weekKey) || []), s]); // todas las de la semana, en orden
  const weeks = [...byWeek.keys()].sort();
  const exs = (routine.exercises || []).map((e) => {
    const cells = {};
    // v1.139.1: antes de v1.136 cambiar de ejercicio dejaba el kg sugerido del anterior. En la primera sesión tras un cambio así, ese
    // kg no se muestra (era del otro ejercicio).
    const stale = new Set(); let prevQ = null;
    for (const ss of fin) { const q = (ss.exercises || []).find((y) => y.exId === e.id); if (!q) continue; if (prevQ && !sameLift(planned(prevQ), planned(q))) stale.add(ss.id); prevQ = q; }
    for (const wk of weeks) {
      // la última sesión de esa semana donde el ejercicio cuenta (las de otro gimnasio no, salvo los ejercicios que se mantienen)
      let s = null, x = null;
      for (const ss of [...byWeek.get(wk)].reverse()) { const y = ss.exercises.find((q) => q.exId === e.id && sameLift(planned(q), e)) || ss.exercises.find((q) => renamed(q.name, e.name)); if (y && exCounts(ss, y)) { s = ss; x = y; break; } }
      if (!x) continue;
      const tg0 = x.sides ? (x.target || []).filter((_, k) => k % 2 === 0) : x.target || [], tg = stale.has(s.id) ? tg0.map(({ w, ...o }) => o) : tg0;
      const sets = [];
      if (x.sides) for (let j = 0; j * 2 < x.sets.length; j++) { const a = x.sets[2 * j] || {}, b = x.sets[2 * j + 1] || {}; sets.push({ w: a.w, r: a.r, rir: a.rir, w2: b.w, r2: b.r, rir2: b.rir }); }
      else for (const a of x.sets || []) sets.push({ w: a.w, r: a.r, rir: a.rir });
      const notes = (x.sets || []).map((a, k) => (a.note ? `S${(x.sides ? Math.floor(k / 2) : k) + 1}: ${a.note}` : "")).filter(Boolean);
      cells[wk] = { plan: tg, sets: sets.filter((y) => y.w !== "" || y.r !== ""), date: s.date, name: x.name, tech: x.tech || (x.sets || []).map((a) => a.tech).find(Boolean) || "", notes, replaced: x.replaced ? x.replacedFrom : "" };
    }
    return { e, cells };
  });
  return { weeks, exs, byWeek };
}
// v1.68 (reglas de Joaquín) — Tabla semana a semana del coach.
// Color de cada serie vs la misma serie de la semana anterior, contando el RIR (16×9 RIR 0 = 16×8 RIR 1 → neutro).
// Unilateral: se miran los dos lados (sube si alguno sube y ninguno baja).
const sideOf = (y, k) => (k ? { w: y.w2, r: y.r2, rir: y.rir2 ?? y.rir } : { w: y.w, r: y.r, rir: y.rir });
const hasWR = (x) => x && x.w !== "" && x.w != null && x.r !== "" && x.r != null;
export function blockSetK(y, p) {
  if (!y || !p) return "";
  const ks = [];
  for (const k of y.w2 !== undefined && p.w2 !== undefined ? [0, 1] : [0]) {
    const a = sideOf(y, k), b = sideOf(p, k);
    if (hasWR(a) && hasWR(b)) ks.push(perfText({ ...a, w: +a.w }, { ...b, w: +b.w }).k);
  }
  const up = ks.includes("up"), dn = ks.includes("down");
  return up && !dn ? "up" : dn && !up ? "down" : "";
}
// Cambio de reps contando la reserva (el fallo no es RIR: solo se suma entre dos RIR numéricos)
export function repsDelta(y, p) {
  const a = rirN(y.rir), b = rirN(p.rir), both = a != null && b != null && a !== -1 && b !== -1;
  return (+y.r || 0) - (+p.r || 0) + (both ? a - b : 0);
}
// Señales de alerta para el coach (no las ve el cliente): por serie, lista de textos.
// · Unilateral con lados muy distintos (mismo peso y 3+ reps de diferencia contando el RIR).
// · Una serie con MÁS peso y más reps que la serie anterior (la anterior era más liviana): ¿falta de foco, técnica distinta, sin calentar?
export function setFlags(sets) {
  return (sets || []).map((y, j) => {
    const out = [];
    if (y.w2 !== undefined && hasWR(y) && hasWR(sideOf(y, 1)) && +y.w === +y.w2) {
      const l = repsEff(y), r = repsEff(sideOf(y, 1));
      if (Math.abs(l - r) >= 3) out.push(`Lados muy distintos: izquierda ${l} vs derecha ${r} reps (contando el RIR)`);
    }
    const p = sets[j - 1];
    if (p) for (const k of y.w2 !== undefined ? [0, 1] : [0]) {
      const a = sideOf(y, k), b = sideOf(p, k);
      if (!hasWR(a) || !hasWR(b) || !(+a.w > +b.w)) continue;
      if (+a.r > +b.r || repsEff(a) > repsEff(b)) out.push(`Serie ${j + 1}${y.w2 !== undefined ? (k ? " derecha" : " izquierda") : ""}: más peso y más reps que la serie ${j} (${b.w}×${b.r} → ${a.w}×${a.r}). ¿Le faltó calentar, cambió la técnica o no estaba concentrado en la anterior?`);
    }
    return out;
  });
}
export const planStr = (tg) => (tg?.length ? `${tg.length}×${[...new Set(tg.map((t) => t.reps || "–"))].join("/")}${tg.some((t) => t.rir !== "" && t.rir != null) ? ` RIR ${[...new Set(tg.map((t) => (t.rir === "F" ? "Fallo" : t.rir === "" || t.rir == null ? "–" : t.rir)))].join("/")}` : ""}` : "");
export const setStr = (y) => (y ? `${y.w || "–"}×${y.r || "–"}${y.w2 !== undefined ? ` | ${y.w2 || "–"}×${y.r2 || "–"}` : ""}` : "–");

// ---------- Mantención real (v1.62): cuánto gasta de verdad según cómo se mueve su peso con lo que anota que come.
// Balance de energía: mantención ≈ calorías promedio − (cambio de peso por día × 7.700 kcal/kg).
// · Peso: el corregido (weightCorr) y la tendencia por regresión lineal de TODOS los pesajes de la ventana (no solo primero vs último),
//   con su error estándar → rango "entre A y B".
// · Calorías: solo días con registro completo: confirmó "Sí, está todo" (foodOk) o anotó ≥ 50 % de su meta (800 kcal si no hay meta).
//   Los días incompletos no cuentan (se asume que esos días comió como el promedio de los que sí registró).
// · Por semana de asesoría: kcal promedio, peso promedio, cambio vs la semana anterior y la mantención de esa semana (orientativa).
export const KCAL_KG = 7700;
export function maintEstimate(c, days, nWeeks = 4, today = ymd()) {
  const end = addDays(today, -1), from0 = addDays(end, -(nWeeks * 7) + 1), start = [from0, appStart(c) || from0].sort().pop();
  const goal = +applyStage(c).kcal || +c.kcal || 0, minK = goal ? goal * 0.5 : 800;
  const dayInfo = (d) => {
    const x = days[d] || {}, k = foodCounts(x) ? dayTotals0(x) : 0, w = weightCorr(x);
    const ok = k > 0 && (x.foodOk === true || revOk(x, "food") || k >= minK);
    return { d, k, ok, low: k > 0 && !ok, w };
  };
  const span = []; for (let d = start; d <= end; d = addDays(d, 1)) span.push(dayInfo(d));
  const K = span.filter((x) => x.ok), W = span.filter((x) => x.w), low = span.filter((x) => x.low).length;
  const kAvg = K.length ? K.reduce((a, x) => a + x.k, 0) / K.length : null;
  // Regresión lineal del peso (x = días desde el inicio)
  let slope = null, se = null, wSpan = 0;
  if (W.length >= 2) {
    const xs = W.map((x) => diffDays(x.d, start)), ys = W.map((x) => x.w), n = xs.length, mx = xs.reduce((a, b) => a + b, 0) / n, my = ys.reduce((a, b) => a + b, 0) / n;
    const sxx = xs.reduce((a, x) => a + (x - mx) ** 2, 0); wSpan = xs[n - 1] - xs[0];
    if (sxx > 0) { slope = xs.reduce((a, x, i) => a + (x - mx) * (ys[i] - my), 0) / sxx;
      if (n > 2) { const ss = ys.reduce((a, y, i) => a + (y - (my + slope * (xs[i] - mx))) ** 2, 0); se = Math.sqrt(ss / (n - 2) / sxx); } }
  }
  const nDays = span.length, canEst = kAvg != null && slope != null && W.length >= 4 && wSpan >= 7 && K.length >= 5;
  const tdee = canEst ? Math.round((kAvg - slope * KCAL_KG) / 10) * 10 : null;
  const pm = canEst && se != null ? Math.round((se * KCAL_KG) / 10) * 10 : null;
  const conf = !canEst ? "sin datos" : wSpan >= 20 && W.length >= 12 && K.length >= 14 && K.length / nDays >= 0.7 ? "alta" : wSpan >= 13 && W.length >= 7 && K.length >= 10 ? "media" : "baja";
  const lastW = W.length ? W[W.length - 1].w : null;
  // Semanas de asesoría que tocan la ventana (+ la anterior para comparar el peso)
  const wk = []; for (let d = weekInfo(c, addDays(start, -7)).first; d <= end; d = addDays(d, 7)) wk.push(weekInfo(c, d));
  let prevW = null;
  const weeks = wk.map((w) => {
    const ds = w.days.filter((d) => d <= end).map(dayInfo), k = ds.filter((x) => x.ok), ws = ds.filter((x) => x.w);
    const kA = k.length ? k.reduce((a, x) => a + x.k, 0) / k.length : null, wA = ws.length >= 2 ? ws.reduce((a, x) => a + x.w, 0) / ws.length : null;
    const dW = wA != null && prevW != null ? wA - prevW : null;
    const m = dW != null && kA != null && k.length >= 4 && ws.length >= 3 ? Math.round((kA - (dW * KCAL_KG) / 7) / 10) * 10 : null;
    const row = { key: w.key, n: w.n, first: w.first, last: w.last, nd: ds.length, kOk: k.length, low: ds.filter((x) => x.low).length, nW: ws.length, kAvg: kA, wAvg: wA, dW, maint: m };
    if (wA != null) prevW = wA;
    return row;
  }).filter((r) => r.last >= start);
  return { start, end, nDays, nK: K.length, low, nW: W.length, wSpan, kAvg, slope, perWeek: slope != null ? slope * 7 : null, pctWeek: slope != null && lastW ? (slope * 7 * 100) / lastW : null, tdee, pm, conf, goal, lastW, weeks };
}
const dayTotals0 = (x) => { let k = 0; for (const items of Object.values(x?.meals || {})) for (const it of items) k += it.per100 === false ? +it.kcal || 0 : ((+it.kcal || 0) * (+it.g || 0)) / 100; return k; };

// ---------- Grupos musculares (movidos desde coach.js en v1.69 para usarlos también en la app del cliente)
// v1.89.0: color de cada grupo muscular (biblioteca)
export const MUSCLE_COLORS = { Pecho: "#e11d48", Espalda: "#2563eb", Hombros: "#f59e0b", "Bíceps": "#8b5cf6", "Tríceps": "#ec4899", Antebrazos: "#a16207", "Cuádriceps": "#16a34a", Isquiotibiales: "#0d9488", "Glúteos": "#ea580c", Aductores: "#65a30d", Abductores: "#0891b2", Pantorrillas: "#6366f1", Abdomen: "#ca8a04", Cardio: "#dc2626", Otro: "#6b7280" };
export const MUSCLES = ["Pecho", "Espalda", "Hombros", "Bíceps", "Tríceps", "Antebrazos", "Cuádriceps", "Isquiotibiales", "Glúteos", "Aductores", "Pantorrillas", "Abdomen", "Cardio", "Otro"];
export const GUESS = [[/pantorr|gemel|calf/i, "Pantorrillas"], [/abduct|abducci[oó]n de cadera/i, "Glúteos"], [/aduct|aducci[oó]n de cadera|copenhag/i, "Aductores"], [/abdom|crunch|plancha|core|leg raise|rotaci[oó]n de torso/i, "Abdomen"], [/hip thrust|\brdl|rumano|gl[uú]te|patada|kickback/i, "Glúteos"], [/leg curl|curl femoral|femoral|srdl|sldl|piernas r[ií]gidas|isquio|nordic/i, "Isquiotibiales"], [/leg ext|extensi[oó]n de cu[aá]d|sentadilla|squat|prensa|hack|zancada|estocada|bulgar/i, "Cuádriceps"], [/tr[ií]cep|katana|dip|fondos|press franc/i, "Tríceps"], [/b[ií]cep|curl|preacher|martillo/i, "Bíceps"], [/elevaci|lateral|militar|deltoid|face pull|hombro|overhead/i, "Hombros"], [/jal[oó]n|remo|dominad|pull ?up|pull ?over|espalda|row/i, "Espalda"], [/press|pec ?fly|pecfly|apertura|pecho|chest|banca|cruce/i, "Pecho"], [/bici|trote|cinta|el[ií]ptic|cardio/i, "Cardio"]];
export const guessMuscle = (n) => (GUESS.find(([re]) => re.test(n || "")) || [])[1] || "";

// ---------- Lesiones y limitaciones (v1.69, idea de tracked.gg): client.limits = [{ id, title, notes, kind: "ex"|"mus", target, mode: "evitar"|"precaucion", status: "activa"|"recuperacion"|"resuelta", at }]
// No es un diagnóstico: es lo que el coach decidió cuidar al planificar. Coincide por ejercicio exacto o por grupo muscular.
export const LIMIT_MODE = { evitar: "Evitar", precaucion: "Con precaución" };
export const LIMIT_ST = { activa: "Activa", recuperacion: "En recuperación", resuelta: "Resuelta" };
const nkL = (x) => String(x || "").normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/\s+/g, " ").trim().toLowerCase();
export const exGroup = (name, lib = []) => lib.find((l) => nkL(l.name) === nkL(name))?.group || guessMuscle(name) || "";
export function limitsFor(c, name, lib = []) {
  const L = (c?.limits || []).filter((l) => l.status !== "resuelta" && l.target);
  if (!L.length || !name) return [];
  const g = exGroup(name, lib);
  return L.filter((l) => (l.kind === "mus" ? l.target === g : nkL(l.target) === nkL(name)))
    .sort((a, b) => (a.mode === "evitar" ? -1 : 1) - (b.mode === "evitar" ? -1 : 1));
}

// ---------- Resumen de un bloque (v1.69): el coach decide cuándo termina (no hay bloques de duración fija).
// Por ejercicio: primera semana del bloque con datos vs la última. Manda la serie 1 (regla de Joaquín), contando el RIR.
export function blockVerdict(first, last) {
  const ks = last.map((y, j) => (first[j] ? blockSetK(y, first[j]) || "same" : null)).filter((k, j) => k && last[j]);
  if (!ks.length) return null;
  const f = ks[0], rest = ks.slice(1), up = rest.includes("up"), dn = rest.includes("down");
  if (f === "up") return { k: "up", t: "Progresó" };
  if (f === "down") return up ? { k: "part", t: "Progresó en otra serie, bajó la 1" } : { k: "down", t: "Bajó" };
  if (up && !dn) return { k: "up", t: "Progresó" };
  if (up) return { k: "part", t: "Mixto" };
  return dn ? { k: "same", t: "Se mantuvo (bajó otra serie)" } : { k: "same", t: "Se mantuvo" };
}
// v1.128.0: las rutinas de un bloque TERMINADO se arman desde sus propios entrenamientos. Antes se usaban las rutinas vigentes, y al
// cambiarlas en el bloque siguiente el resumen del anterior quedaba vacío.
export function blockRoutines(sessions, from, to) {
  const M = new Map();
  for (const s of sessions.filter((x) => x.status === "fin" && x.routineId && x.weekKey >= from && x.weekKey <= to).sort((a, b) => (b.startedAt || 0) - (a.startedAt || 0))) {
    if (!M.has(s.routineId)) M.set(s.routineId, { id: s.routineId, name: s.routineName || "Rutina", exercises: [] });
    const r = M.get(s.routineId);
    for (const e of s.exercises || []) if (!e.extra && e.exId && !r.exercises.some((y) => y.id === e.exId && sameLift(planned(e), y))) r.exercises.push({ id: e.exId, ...planned(e) });
  }
  return [...M.values()].reverse();
}
// Bloque en curso: número, desde qué semana y si ya tiene entrenamientos. `to` = semana en que se cerraría hoy (si esta semana aún no entrena, la pasada)
export function blockNow(c, sessions, today = ymd()) {
  const B = c?.blocks || [], from = B.length ? +B[B.length - 1].to.slice(1) + 1 : 1, cur = weekInfo(c, today), k = (n) => "S" + String(n).padStart(2, "0");
  const fin = (sessions || []).filter((s) => s.status === "fin" && s.weekKey >= k(from));
  // Terminó el bloque pero sigue unos días con las rutinas de antes mientras se diseña el siguiente (wait): eso es parte del bloque que
  // se cerró, no un bloque nuevo. Pasadas 2 semanas se entiende que siguió con las mismas rutinas a propósito.
  const late = !!B[B.length - 1]?.wait && cur.n - from < 2;
  return { n: B.length + 1, from, to: fin.some((s) => s.weekKey === cur.key) ? cur.n : Math.max(from, cur.n - 1), hasData: fin.length > 0 && !late, extend: late && fin.length > 0 };
}

// ---------- Kg sugerido desde el último peso usado (v1.128.0, Joaquín: "que no aparezca el último peso, sino un peso sugerido en base a ese")
// Última vez que hizo ese ejercicio en CUALQUIER rutina de su gimnasio de siempre (las sesiones en otro gimnasio no cuentan, salvo `keep`).
export function lastDone(sessions, e) {
  const n = normN(e?.name); if (!n) return null;
  for (const s of (sessions || []).filter((x) => x.status === "fin").sort((a, b) => (b.startedAt || 0) - (a.startedAt || 0))) {
    const L = (s.exercises || []).filter((y) => hasData(y) && exCounts(s, y));
    const y = L.find((q) => q.exId === e.id && !q.replaced && sameLift(q, e)) || L.find((q) => renamed(q.name, e.name));
    if (y) return { ex: y, date: s.date };
  }
  return null;
}
// Lleva la serie que hizo (kg × reps con su reserva) al rango y RIR que se piden ahora, con la fórmula de Epley, apuntando al medio del rango.
// Prudente: al subir se redondea hacia abajo, los saltos parten del peso real de su máquina, no baja si ya cumplía el rango con la
// reserva pedida, sube al menos un salto si le sobró margen y nunca sube si la técnica salió peor.
export function sugKg(ref, t = {}, { tech = "", inc = 0 } = {}) {
  const W = +ref?.w, r = +ref?.r; if (!(W > 0) || !(r > 0)) return "";
  const rg = range(t.reps); if (!rg) return W;
  const res = (v, d) => (v === "F" ? 0 : v === "" || v == null ? d : Math.max(0, +v)), ra = res(ref.rir, 0), tr = res(t.rir, 1), step = +inc || (W < 12 ? 1 : 2.5);
  const x = (W * (1 + (r + ra) / 30)) / (1 + ((rg.lo + rg.hi) / 2 + tr) / 30), d = (x - W) / step;
  let k = d > 0 ? Math.floor(d + 1e-9) : -Math.round(-d);
  if (k < 0 && r >= rg.lo && ra >= tr) k = 0;
  if (k === 0 && ((r >= rg.hi && ra > tr) || r > rg.hi)) k = 1;
  if (k > 0 && tech === "peor") k = 0;
  return Math.round(Math.max(step, W + k * step) * 100) / 100;
}
// { date, sets (lo que hizo), kg: [uno por serie del plan] } o null si nunca lo ha hecho. Unilateral: manda el lado más débil.
export function sugFor(sessions, e) {
  const L = lastDone(sessions, e); if (!L) return null;
  const x = L.ex, raw = x.sets || [], sets = [];
  if (x.sides) for (let j = 0; j < raw.length; j += 2) { const P = [raw[j], raw[j + 1]].filter((y) => y && +y.w > 0 && +y.r > 0).sort((a, b) => a.w - b.w || repsEff(a) - repsEff(b)); if (P[0]) sets.push(P[0]); }
  else sets.push(...raw.filter((y) => y.w !== "" || y.r !== ""));
  if (!sets.length) return null;
  return { date: L.date, sets, kg: (e.sets || []).map((t, j) => { const s = sets[Math.min(j, sets.length - 1)]; return sugKg(s, t, { tech: s.tech || x.tech, inc: e.inc }); }) };
}
export function blockSummary(routines, sessions, from, to) {
  const ss = sessions.filter((s) => s.weekKey >= from && s.weekKey <= to);
  const out = [];
  for (const r of routines) {
    const B = routineBlock(r, ss); if (!B.weeks.length) continue;
    const ex = B.exs.map(({ e, cells }) => {
      const ks = B.weeks.filter((w) => cells[w]?.sets?.length && !cells[w].replaced); if (ks.length < 2) return { e, v: null, n: ks.length };
      const a = cells[ks[0]], b = cells[ks[ks.length - 1]];
      return { e, a, b, wa: ks[0], wb: ks[ks.length - 1], v: blockVerdict(a.sets, b.sets) };
    });
    out.push({ r, weeks: B.weeks, ex });
  }
  const all = out.flatMap((x) => x.ex.filter((y) => y.v)), cnt = (k) => all.filter((y) => y.v.k === k).length;
  return { routines: out, total: all.length, up: cnt("up"), part: cnt("part"), same: cnt("same"), down: cnt("down"), sessions: ss.filter((s) => s.status === "fin").length };
}

// ---------- Ritmo del peso por etapa (v1.69, idea de tracked.gg). % del peso por semana esperado; el coach lo cambia por etapa (stage.rate).
// Se compara el promedio de 7 días (peso corregido) que termina en "end" con el de los 7 días anteriores. Banda de ±0,25 %/semana.
export const PHASE_RATE = { "Break de dieta": 0, "Déficit leve": -0.5, "Déficit moderado": -0.75, "Déficit agresivo": -1, "Mini cut": -1, "Mantención": 0, "Recomposición corporal": 0, "Dieta reversa": 0.1, "Superávit / Volumen": 0.25 };
export const stageRate = (st) => (!st ? null : st.rate !== "" && st.rate != null && !isNaN(+st.rate) ? +st.rate : PHASE_RATE[st.phase] ?? null);
export function weightPace(c, days, end) {
  const avg = (from, to) => { const v = []; for (let d = from; d <= to; d = addDays(d, 1)) { const w = weightCorr(days[d]); if (w) v.push(w); } return v.length >= 2 ? v.reduce((a, b) => a + b, 0) / v.length : null; };
  const a = avg(addDays(end, -6), end), b = avg(addDays(end, -13), addDays(end, -7));
  const st = stageAt(c, end), exp = stageRate(st);
  if (a == null || b == null) return { a, b, exp, phase: st?.phase || "", pct: null, k: "nodata" };
  const pct = ((a - b) / b) * 100, kg = a - b;
  let k = "nogoal";
  if (exp != null) k = Math.abs(pct - exp) <= 0.25 ? "ok" : pct < exp ? "below" : "above"; // below = bajó más (o subió menos) de lo esperado
  return { a, b, exp, phase: st?.phase || "", pct, kg, k };
}
export function paceTxt(p) {
  if (!p || p.k === "nodata") return "Ritmo del peso: faltan pesajes (al menos 2 en cada una de las últimas 2 semanas).";
  const f = (x, d = 2) => (x > 0 ? "+" : "") + String(Math.round(x * 10 ** d) / 10 ** d).replace(".", ",");
  const real = `${f(p.kg, 1)} kg (${f(p.pct)} % por semana)`;
  if (p.k === "nogoal") return `Ritmo del peso: ${real}.`;
  const exp = `${f(p.exp)} %`;
  if (p.k === "ok") return `Ritmo del peso: ${real} · va al ritmo de su etapa (${p.phase}: ${exp}).`;
  const dir = p.k === "below" ? (p.exp > 0 ? "sube más lento de lo esperado" : p.exp < 0 ? "baja más rápido de lo esperado" : "está bajando") : p.exp > 0 ? "sube más rápido de lo esperado" : p.exp < 0 ? "baja más lento de lo esperado" : "está subiendo";
  return `Ritmo del peso: ${real} · ${dir} (${p.phase}: ${exp}).`;
}

// ---------- Progreso de un ejercicio (v1.72, opción A aprobada por Joaquín): 1RM estimado con Brzycki sumando el RIR (como tracked.gg):
// 1RM = kg × 36 / (37 − (reps + RIR)). Fallo o sin RIR = RIR 0. Se descartan series con reps + RIR > 12 (las fórmulas fallan más ahí)
// y las de otro gimnasio. Solo sesiones de la MISMA rutina (regla de Joaquín: se compara sesión vs sesión de la misma rutina).
export function e1rmB(w, r, rir) { const W = +w, eff = (+r || 0) + (rir === "F" || rir === "" || rir == null ? 0 : +rir); if (!(W > 0) || !(+r > 0) || eff > 12) return null; return (W * 36) / (37 - eff); }
export function exTrend(sessions, routineId, exId, name, lift = {}) {
  const out = [];
  for (const s of sessions.filter((x) => x.status === "fin" && (!routineId || x.routineId === routineId)).sort((a, b) => (a.startedAt || 0) - (b.startedAt || 0))) {
    const e = (s.exercises || []).find((q) => (exId && q.exId === exId && !q.replaced && sameLift(q, { ...lift, name })) || renamed(q.name, name)); if (!e || !exCounts(s, e)) continue;
    let best = null; for (const t of e.sets || []) { const v = e1rmB(t.w, t.r, t.rir); if (v && (!best || v > best.v)) best = { v, w: t.w, r: t.r, rir: t.rir }; }
    if (best) out.push({ date: s.date, ...best });
  }
  return out;
}
// v1.124.0 (Joaquín): series o ejercicios que no se hicieron en una sesión (para el resumen del cliente y el panel)
export function skippedList(s) {
  const out = [];
  for (const e of s.exercises || []) {
    if (e.extra) continue;
    const empty = (x) => (x.w === "" || x.w == null) && (x.r === "" || x.r == null) && !x.done;
    const n = e.sides ? Math.ceil(e.sets.length / 2) : e.sets.length, miss = [];
    for (let k = 0; k < n; k++) { const xs = e.sides ? [e.sets[2 * k], e.sets[2 * k + 1]].filter(Boolean) : [e.sets[k]]; if (xs.every(empty)) miss.push(k + 1); }
    if (!miss.length) continue;
    out.push({ name: e.name, all: miss.length === n, miss });
  }
  return out;
}

