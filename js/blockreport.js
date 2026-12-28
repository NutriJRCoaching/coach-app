// v1.129.0 (Joaquín: "quiero que el informe se genere automático desde la aplicación"). INFORME DEL BLOQUE: arma solo, con lo que ya está
// registrado, un informe de varias páginas A4 y lo descarga como PDF con la impresión del navegador (sin librerías ni servidores).
//   blockData(...)  → cálculo puro (progreso, gimnasios, técnica, preparación, peso, hábitos, fotos)
//   openReport(...) → la pantalla: hojas dentro de un iframe, con textos que el coach puede escribir ahí mismo
// Lo que escribe el coach queda en client.blockNotes[desde] = { gen, ex: {clave: texto}, same: {clave: true}, hide: {nota: true} } (privado: ver PRIV en db.js).
// GIMNASIOS: dos gimnasios con distinto nombre son distintos, aunque los dos hayan sido "el de siempre". La primera y la última vez se
// comparan dentro del mismo gimnasio, salvo mancuernas, ejercicios marcados como "mismo equipo" en la sesión (otherGym.keep) o los que el coach
// marca en el informe como "es la misma máquina".
import { db } from "./db.js";
import { toast } from "./ui.js";
import { esc, ymd, addDays, parseYmd, weekInfo, dayTotals, sleepHours, sum, avg } from "./util.js";
import { getClient, getSessions, getDays, sameLift, applyStage, exCounts, exGroup, MUSCLES, isUniName, repsEff, e1rmB, weightCorr, foodCounts, revNo, progPhotos, PHOTO_TYPES, MEASURE_ZONES } from "./data.js";
import { readiness } from "./sessinfo.js";

const norm = (x) => String(x || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/\s+/g, " ").trim();
const n = (v, d = 1) => (v == null || isNaN(v) ? "–" : (Math.round(v * 10 ** d) / 10 ** d).toLocaleString("es-CL", { maximumFractionDigits: d }));
const sg = (v, d = 1) => { const t = n(Math.abs(v), d); return (t === "0" ? "" : v > 0 ? "+" : "−") + t; };
const MES = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"];
const dm = (s) => { const d = parseYmd(s); return `${d.getDate()} ${MES[d.getMonth()].slice(0, 3)}`; };
const dl = (s) => { const d = parseYmd(s); return `${d.getDate()} de ${MES[d.getMonth()]}`; };
const wkN = (k) => +String(k).slice(1), wkK = (k) => "S" + String(k).padStart(2, "0");
const plur = (k, a, b) => `${k} ${k === 1 ? a : b}`;
const and = (L) => (L.length < 2 ? L[0] || "" : L.slice(0, -1).join(", ") + (/^h?i/i.test(L[L.length - 1]) ? " e " : " y ") + L[L.length - 1]);
const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);

// ---------------------------------------------------------------- CÁLCULO
// Series como las usa el resto de la app: unilateral = un registro con los dos lados
function cellSets(x) {
  const S = x.sets || [];
  if (!x.sides) return S.map((a) => ({ w: a.w, r: a.r, rir: a.rir })).filter((y) => y.w !== "" || y.r !== "");
  const out = []; for (let j = 0; j < S.length; j += 2) { const a = S[j] || {}, b = S[j + 1] || {}; out.push({ w: a.w, r: a.r, rir: a.rir, w2: b.w, r2: b.r, rir2: b.rir }); }
  return out.filter((y) => y.w || y.r || y.w2 || y.r2);
}
// Lo que se muestra de una serie: en unilateral manda el lado más débil
const weak = (y) => (y.w2 === undefined || !(+y.r2 > 0) ? y : !(+y.r > 0) || +y.w2 < +y.w || (+y.w2 === +y.w && repsEff({ r: y.r2, rir: y.rir2 }) < repsEff(y)) ? { w: y.w2, r: y.r2, rir: y.rir2 } : { w: y.w, r: y.r, rir: y.rir });
const FREE = /mancuerna|\bdb\b|\bkb\b|kettlebell|peso corporal/i; // el mismo equipo en cualquier gimnasio

export function blockData({ c, from, to, sessions, days, photos = [], lib = [], checkins = [], measures = [], today = ymd() }) {
  const N = c.blockNotes?.[from] || {}, w1 = wkN(from), w2 = wkN(to), inB = (k) => k >= from && k <= to;
  const d0 = addDays(c.startDate, (w1 - 1) * 7), dEnd = addDays(c.startDate, w2 * 7 - 1), d1 = dEnd > today ? today : dEnd;
  const fin = sessions.filter((s) => s.status === "fin").sort((a, b) => (a.startedAt || 0) - (b.startedAt || 0)), ss = fin.filter((s) => inB(s.weekKey));
  // Gimnasio de cada sesión. Antes la app no guardaba el nombre del de siempre: esas sesiones toman el primero que aparece con nombre
  const first = fin.find((s) => s.gym && !s.otherGym)?.gym || ""; let home = first, assumed = false;
  const gymOf = new Map();
  for (const s of fin) { if (!s.otherGym && s.gym) home = s.gym; if (!s.otherGym && !s.gym && first && inB(s.weekKey)) assumed = true; gymOf.set(s.id, { home, at: s.otherGym ? s.otherGym.name || "Otro gimnasio" : home, away: !!s.otherGym }); }
  const homes = [...new Map(ss.filter((s) => !s.otherGym).map((s) => [norm(gymOf.get(s.id).home), gymOf.get(s.id).home])).values()].filter(Boolean);

  // Ejercicios: uno por rutina (las comparaciones son siempre dentro de la misma rutina)
  const M = new Map(), away = new Map();
  for (const s of ss) for (const x of s.exercises || []) {
    if (x.replaced || !x.exId) continue;
    const sets = cellSets(x); if (!sets.length || !(+weak(sets[0]).r > 0)) continue;
    const G = gymOf.get(s.id), tech = [x.tech, ...(x.sets || []).map((a) => a.tech)].filter(Boolean);
    const en = { date: s.date, wk: s.weekKey, sets, one: weak(sets[0]), sides: !!x.sides, tech, notes: (x.sets || []).map((a) => a.note).filter(Boolean), gym: G.at, cg: norm(G.away ? G.home : G.at) };
    if (!exCounts(s, x)) { const k = norm(G.at) + "|" + s.routineId + "|" + x.exId; if (!away.has(k)) away.set(k, { gym: G.at, name: x.name, routine: s.routineName, L: [] }); away.get(k).L.push(en); continue; }
    if (x.extra) continue;
    // v1.136.0: si en ese casillero se cambió de ejercicio, cada uno tiene su propia fila
    let k = `${s.routineId || "x"}_${x.exId}`; for (let n = 2; M.has(k) && !sameLift(M.get(k).lift, x); n++) k = `${s.routineId || "x"}_${x.exId}#${n}`;
    if (!M.has(k)) M.set(k, { k, name: x.name, routine: s.routineName || "Rutina", all: [] });
    const m = M.get(k); m.name = x.name; m.lift = x; m.all.push(en);
  }
  const exs = [...M.values()].map((m) => exercise(m, N, lib));
  const cmp = exs.filter((x) => x.v), cnt = (v) => cmp.filter((x) => x.v === v).length;
  const C = { total: cmp.length, up: cnt("up"), same: cnt("same"), down: cnt("down"), reset: cnt("reset") };

  // Semanas
  const weeks = []; for (let k = w1; k <= w2; k++) { const f = addDays(c.startDate, (k - 1) * 7); if (f > today) break; weeks.push({ n: k, key: wkK(k), first: f, days: Array.from({ length: 7 }, (_, i) => addDays(f, i)).filter((d) => d <= today) }); }
  const goal = (w, k) => +applyStage(c, w.days[w.days.length - 1])[k] || null;
  const wvals = (w, fn) => w.days.map((d) => (days[d] ? fn(days[d]) : null)).filter((x) => x != null && !isNaN(x));
  const food = (k) => (d) => (foodCounts(d) ? dayTotals(d)[k] : null);
  const H = [
    ["sleep", "Sueño", "horas", 1, (d) => (revNo(d, "sleep") ? null : sleepHours(d.sleep)), (w) => goal(w, "sleep") || 8],
    ["kcal", "Calorías", "kcal", 0, food("kcal"), (w) => goal(w, "kcal")], ["prot", "Proteína", "g", 0, food("prot"), (w) => goal(w, "prot")],
    ["cho", "Carbohidratos", "g", 0, food("cho"), (w) => goal(w, "cho")], ["fat", "Grasas", "g", 0, food("fat"), (w) => goal(w, "fat")],
    ["steps", "Pasos", "miles", 1, (d) => (d.steps > 0 && !revNo(d, "steps") ? d.steps / 1000 : null), (w) => (goal(w, "steps") ? goal(w, "steps") / 1000 : null)],
    ["water", "Agua", "litros", 1, (d) => (d.water?.length && !revNo(d, "water") ? sum(d.water, (x) => +x.ml || 0) / 1000 : null), (w) => (goal(w, "water") ? goal(w, "water") / 1000 : null)]
  ].map(([k, t, u, dec, fn, g]) => ({ k, t, u, dec, ...(() => { const L = weeks.map((w) => wvals(w, fn)); return { v: L.map((x) => (x.length ? avg(x) : null)), few: L.map((x) => x.length < 3) }; })(), g: weeks.map(g) })).filter((h) => h.v.some((v) => v != null));
  const cardio = weeks.map((w) => sum(w.days, (d) => (days[d]?.cardio || []).length));
  if (cardio.some(Boolean)) H.push({ k: "cardio", t: "Cardio", u: "sesiones", dec: 0, v: cardio, few: weeks.map((w) => w.days.length < 7), g: weeks.map(() => +c.cardio?.perWeek || null) });

  // Peso
  const wd = []; for (let d = d0; d <= d1; d = addDays(d, 1)) { const v = weightCorr(days[d]); if (v) wd.push({ d, v: +v }); }
  const wa = weeks.map((w) => { const v = wd.filter((x) => w.days.includes(x.d)).map((x) => x.v); return v.length ? { v: avg(v), n: v.length } : null; });

  // Preparación: solo donde contestó las preguntas de antes de entrenar (si no, el % quedaría armado con la mitad de los datos)
  const prep = ss.filter((s) => s.survey?.preComida || s.survey?.preAgua).map((s) => ({ date: s.date, R: readiness(c, s, days[s.date], days[addDays(s.date, -1)]) })).filter((x) => x.R.score != null);
  const items = {}; for (const p of prep) for (const it of p.R.items) if (it.st) { const q = (items[it.k] ||= { l: it.l, g: 0, y: 0, r: 0 }); q[it.st]++; }
  const wkS = (fn) => weeks.map((w) => { const v = ss.filter((s) => s.weekKey === w.key).map(fn).filter((x) => x != null && x !== "" && !isNaN(x)).map(Number); return v.length ? avg(v) : null; });
  const tq = weeks.map((w) => { const t = ss.filter((s) => s.weekKey === w.key).flatMap((s) => (s.exercises || []).map((x) => x.tech || (x.sets || []).map((a) => a.tech).find(Boolean))).filter(Boolean); return t.length ? (t.filter((x) => x === "mejor").length / t.length) * 100 : null; });
  const worse = exs.flatMap((x) => x.all.filter((e) => e.tech.includes("peor")).map((e) => ({ name: x.name, date: e.date }))).sort((a, b) => (a.date < b.date ? -1 : 1));

  // Fotos que subió el cliente: la primera y la última del bloque de cada ángulo
  const ph = progPhotos(photos).filter((p) => p.data && inB(p.week)).sort((a, b) => ((a.date || a.week) < (b.date || b.week) ? -1 : (a.date || a.week) > (b.date || b.week) ? 1 : (a.at || 0) - (b.at || 0)));
  const pairs = PHOTO_TYPES.map(([k, t]) => { const L = ph.filter((p) => p.kind === k); return L.length > 1 && L[0].week !== L[L.length - 1].week ? { t, a: L[0], b: L[L.length - 1] } : null; }).filter(Boolean);
  const ms = measures.filter((m) => m.id >= d0 && m.id <= d1).sort((a, b) => (a.id < b.id ? -1 : 1));
  const meas = ms.length > 1 ? MEASURE_ZONES.map(([k, t]) => ({ t, a: +ms[0][k], b: +ms[ms.length - 1][k] })).filter((x) => x.a && x.b) : [];
  const pride = checkins.filter((x) => inB(x.id) && String(x.orgullo || "").trim()).sort((a, b) => (a.id < b.id ? -1 : 1)).map((x) => ({ wk: wkN(x.id), t: String(x.orgullo).trim() }));

  return { c, N, from, to, d0, d1, ss, exs, C, weeks, H, wd, wa, prep, items, fz: wkS((s) => s.survey?.fuerza), en: wkS((s) => s.survey?.energia), tq, worse, pairs, meas, mDates: ms.length > 1 ? [ms[0].id, ms[ms.length - 1].id] : null, pride, homes, assumed, away: [...away.values()], cross: exs.filter((x) => x.cross) };
}

// Un ejercicio: elige qué sesiones se pueden comparar, su veredicto y las pistas de por qué no avanzó
function exercise(m, N, lib) {
  const x = { ...m, hide: N.hide || {}, group: exGroup(m.name, lib) || "Otro", same: !!N.same?.[m.k], why: N.ex?.[m.k] || "" };
  let L = m.all; const side = L[L.length - 1].sides;
  if (!isUniName(m.name) && L.some((e) => e.sides !== side)) { L = L.filter((e) => e.sides === side); x.sideChg = L[0].date; } // bilateral y a un lado no se comparan
  const G = new Map(); for (const e of L) G.set(e.cg, [...(G.get(e.cg) || []), e]);
  x.cross = G.size > 1 && !FREE.test(m.name);
  if (x.cross && !x.same) {
    const best = [...G.values()].sort((a, b) => b.length - a.length || (a[a.length - 1].date < b[b.length - 1].date ? 1 : -1))[0];
    x.other = L.filter((e) => !best.includes(e)); L = best;
  } else x.other = [];
  x.L = L; x.gyms = [...new Set(L.map((e) => e.gym).filter(Boolean))];
  const w = L.every((e) => +e.one.w > 0), rm = w && L.every((e) => e1rmB(e.one.w, e.one.r, e.one.rir));
  x.unit = w ? "kg" : "reps";
  x.vals = L.map((e) => (rm ? e1rmB(e.one.w, e.one.r, e.one.rir) : w ? +e.one.w * (1 + repsEff(e.one) / 30) : repsEff(e.one)));
  const a = L[0], b = L[L.length - 1]; x.a = a; x.b = b;
  if (L.length < 2) { x.v = null; return x; }
  x.pct = (x.vals[x.vals.length - 1] / x.vals[0] - 1) * 100;
  // Mismo criterio que el % que se muestra: ±2,5 % en la serie 1. Con el mismo peso, una repetición menos es "se mantuvo".
  // (blockVerdict mira peso y reps por separado: subir 1 kg perdiendo 2 reps le da "Progresó", y aquí quedaría al lado de un −6 %.)
  const one = x.pct < 0 && (+a.one.w || 0) === (+b.one.w || 0) && Math.abs(repsEff(b.one) - repsEff(a.one)) <= 1;
  x.v = one || Math.abs(x.pct) < 2.5 ? "same" : x.pct > 0 ? "up" : "down"; x.vt = LBL[x.v];
  // Reinicio: se bajó la carga de una vez (15 % o más) y desde ahí volvió a subir
  if (w && x.v === "down") for (let i = L.length - 1; i > 0; i--) if (+L[i].one.w <= +L[i - 1].one.w * 0.85 && i < L.length - 1 && x.vals[x.vals.length - 1] > x.vals[i] * 1.015) { x.v = "reset"; x.vt = LBL.reset; x.rs = i; break; }
  x.ev = x.v === "up" ? [] : evidence(x, w);
  return x;
}
function evidence(x, w) {
  const E = [], L = x.L;
  if (x.rs) E.push(`El ${dm(L[x.rs].date)} la carga bajó de ${n(+L[x.rs - 1].one.w)} a ${n(+L[x.rs].one.w)} kg. Desde ahí volvió a subir hasta ${setT(x.b.one)}.`);
  const bad = L.filter((e) => e.tech.includes("peor")); x.techBad = bad.length;
  if (bad.length) E.push(`Marcó peor técnica el ${and(bad.slice(0, 4).map((e) => dm(e.date)))}.`);
  if (w && !x.rs) { let j = null; for (let i = 1; i < L.length; i++) { const p = L[i - 1].one, q = L[i].one, up = +q.w / +p.w - 1; if (up >= 0.08 && repsEff(q) <= repsEff(p) - 2 && (!j || up > j.up)) j = { up, p, q, d: L[i].date }; } if (j) E.push(`El ${dm(j.d)} subió de ${n(+j.p.w)} a ${n(+j.q.w)} kg (${sg(j.up * 100, 0)} %) y pasó de ${j.p.r} a ${j.q.r} reps.`); }
  const nt = L.flatMap((e) => e.notes.map((t, i) => ({ d: e.date, t, k: `${x.k}_${e.date}_${i}` }))).filter((t) => !x.hide[t.k]).slice(-3); for (const t of nt) E.push(`<button class="hx" data-hide="${esc(t.k)}" title="No mostrar esta nota">✕</button>Nota del ${dm(t.d)}: “${esc(t.t.length > 110 ? t.t.slice(0, 107) + "…" : t.t)}”`);
  if (w && !E.length && new Set(L.map((e) => +e.one.w)).size === 1) E.push(`Usó siempre ${n(+L[0].one.w)} kg en la serie 1.`);
  if (L.length === 2) E.push("Solo hay dos sesiones para comparar.");
  return E;
}
const rirT = (v) => (v === "F" ? "al fallo" : v === "" || v == null ? "" : "RIR " + v);
const setT = (y) => (+y.w > 0 ? `${n(+y.w)} kg × ${y.r}` : `${y.r} reps`);

// ---------------------------------------------------------------- GRÁFICOS (SVG)
const COL = { up: "#14a38b", same: "#8b8b94", down: "#e07b39", reset: "#5b8def" }, LBL = { up: "Progresó", same: "Se mantuvo", down: "Bajó", reset: "Reinicio de carga" }, SYM = { up: "↑", same: "=", down: "↓", reset: "↺" };
const T = (x, y, t, c = "", a = "start") => `<text x="${x}" y="${y}" class="${c}" text-anchor="${a}">${t}</text>`;
function spark(v, col, W = 190, H = 34) {
  if (v.length < 2) return ""; const lo = Math.min(...v), hi = Math.max(...v), r = hi - lo || 1, X = (i) => 5 + (i / (v.length - 1)) * (W - 10), Y = (q) => (hi === lo ? H / 2 : H - 6 - ((q - lo) / r) * (H - 12));
  return `<svg viewBox="0 0 ${W} ${H}"><polyline points="${v.map((q, i) => `${X(i)},${Y(q)}`).join(" ")}" fill="none" stroke="${col}" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/><circle cx="${X(0)}" cy="${Y(v[0])}" r="3" fill="#18181c" stroke="${col}" stroke-width="1.6"/><circle cx="${X(v.length - 1)}" cy="${Y(v[v.length - 1])}" r="4" fill="${col}"/></svg>`;
}
function bars(v, labels, { g = [], few = [], dec = 0, col = "#5b8def", W = 320, H = 118, max = 0 } = {}) {
  const top = Math.max(max, ...v.map((x) => x || 0), ...g.map((x) => x || 0)) || 1, bw = W / v.length, w = Math.min(34, bw * 0.62), Y = (q) => H - 18 - (q / top) * (H - 38);
  return `<svg viewBox="0 0 ${W} ${H}"><line x1="0" x2="${W}" y1="${H - 18}" y2="${H - 18}" class="ax"/>${v.map((q, i) => { const cx = bw * i + bw / 2; return (q != null ? `<path d="M${cx - w / 2} ${H - 18}V${Y(q) + Math.min(4, H - 18 - Y(q))}q0 -${Math.min(4, H - 18 - Y(q))} 4 -${Math.min(4, H - 18 - Y(q))}H${cx + w / 2 - 4}q4 0 4 ${Math.min(4, H - 18 - Y(q))}V${H - 18}Z" fill="${col}"${few[i] ? ' opacity=".4"' : ""}/>` : "") + (g[i] ? `<line x1="${bw * i + 2}" x2="${bw * (i + 1) - 2}" y1="${Y(g[i])}" y2="${Y(g[i])}" stroke="#c9c9d0" stroke-width="1.3" stroke-dasharray="4 3"/>` : "") + T(cx, q != null ? Y(q) - 6 : H - 24, q != null ? n(q, dec) : "–", v.length > 14 ? "m tv" : "tv", "middle") + T(cx, H - 4, labels[i], "m", "middle"); }).join("")}</svg>`;
}
function diverge(X) {
  const LIM = 40, x0 = 430, S = 4.1, rh = 19; let y = 6, o = "";
  for (const g of MUSCLES.concat([...new Set(X.map((x) => x.group))].filter((q) => !MUSCLES.includes(q)))) {
    const L = X.filter((x) => x.group === g).sort((a, b) => b.pct - a.pct); if (!L.length) continue;
    o += T(0, y + 12, esc(g), "th");
    for (const x of L) {
      const p = Math.max(-LIM, Math.min(LIM, x.pct)), wd = Math.max(1.5, Math.abs(p) * S), nm = x.name.length > 30 ? x.name.slice(0, 29) + "…" : x.name, L0 = p < 0 ? x0 - wd : x0, clip = Math.abs(x.pct) > LIM;
      o += T(262, y + 12, esc(nm), "nm", "end") + `<rect x="${L0}" y="${y + 3}" width="${wd}" height="11" rx="3" fill="${COL[x.v]}"/>` + T(p < 0 ? L0 - 5 : L0 + wd + 5, y + 12.5, `${SYM[x.v]} ${sg(x.pct, 0)} %${clip ? " (cortada)" : ""}`, "vl", p < 0 ? "end" : "start"); y += rh;
    }
    y += 7;
  }
  return `<svg viewBox="0 0 650 ${y}"><line x1="${x0}" x2="${x0}" y1="0" y2="${y - 4}" class="ax"/>${o}</svg>`;
}
function weightChart(D) {
  const W = 650, H = 220, all = D.wd.map((x) => x.v), lo = Math.floor(Math.min(...all) - 0.3), hi = Math.ceil(Math.max(...all) + 0.3), span = Math.max(6, (parseYmd(D.weeks[D.weeks.length - 1].days.slice(-1)[0]) - parseYmd(D.d0)) / 864e5);
  const X = (d) => 40 + ((parseYmd(d) - parseYmd(D.d0)) / 864e5 / span) * (W - 62), Y = (v) => H - 28 - ((v - lo) / (hi - lo)) * (H - 48), st = Math.max(1, Math.ceil((hi - lo) / 5)); let o = "";
  for (let v = lo; v <= hi; v += st) o += `<line x1="34" x2="${W}" y1="${Y(v)}" y2="${Y(v)}" class="gl"/>` + T(26, Y(v) + 3, n(v, 0), "m", "end");
  for (const p of D.wd) o += `<circle cx="${X(p.d)}" cy="${Y(p.v)}" r="2.8" fill="#8b8b94"/>`;
  const q = D.weeks.map((w, i) => (D.wa[i] ? { x: X(w.days[Math.floor((w.days.length - 1) / 2)]), y: Y(D.wa[i].v), v: D.wa[i].v, n: w.n } : null)).filter(Boolean), few = Math.ceil(q.length / 12);
  o += `<polyline points="${q.map((p) => `${p.x},${p.y}`).join(" ")}" fill="none" stroke="#5b8def" stroke-width="2.5" stroke-linejoin="round"/>`;
  q.forEach((p, i) => { const s = i % few === 0 || i === q.length - 1; o += `<circle cx="${p.x}" cy="${p.y}" r="4.5" fill="#5b8def" stroke="#131316" stroke-width="2"/>` + (s ? T(p.x, p.y - 11, n(p.v), "tv", "middle") + T(p.x, H - 8, "Sem " + p.n, "m", "middle") : ""); });
  return `<svg viewBox="0 0 ${W} ${H}">${o}</svg>`;
}

// ---------------------------------------------------------------- HOJAS
const CSS = `@page{size:794px 1123px;margin:0}*{box-sizing:border-box}html{background:#000}body{margin:0;color:#f4f4f5;font:12.5px/1.5 "Plus Jakarta Sans",Inter,system-ui,sans-serif;-webkit-print-color-adjust:exact;print-color-adjust:exact}
.pg{width:794px;height:1123px;padding:46px 52px 0;position:relative;overflow:hidden;background:#09090b;break-after:page;margin:0 auto}.pg:last-child{break-after:auto}.in{height:1020px}
@media screen{body{padding:18px 0}.pg{margin-bottom:18px;border-radius:6px}}
h1{font-size:46px;line-height:1.06;letter-spacing:-.035em;margin:0;font-weight:800;overflow-wrap:anywhere}h1 span{color:#ff5a62}h2{font-size:27px;line-height:1.15;letter-spacing:-.025em;margin:0 0 8px;font-weight:800;text-wrap:balance}h3{font-size:14px;margin:0;padding:13px 0 7px;font-weight:700}
p{margin:0 0 9px}.lead{color:#b4b4bd;max-width:620px;font-size:13px;margin-bottom:14px}.foot{position:absolute;left:52px;right:52px;bottom:20px;display:flex;justify-content:space-between;color:#8b8b94;font-size:10px}
.a{padding-bottom:12px;display:flow-root}.sec{padding-top:26px}.box{background:#131316;border-radius:16px;padding:16px 18px}.g2{display:grid;grid-template-columns:1fr 1fr;gap:12px}.cards{display:grid;grid-template-columns:repeat(3,1fr);gap:9px}
svg{display:block;width:100%;height:auto;overflow:visible}svg text{fill:#e4e4e7;font-size:11px}svg .m{fill:#8b8b94;font-size:9.5px}svg .th{font-weight:700;font-size:11.5px}svg .nm{font-size:10px;fill:#c9c9d0}svg .vl{font-size:10px;font-weight:650}svg .tv{paint-order:stroke;stroke:#131316;stroke-width:4px;stroke-linejoin:round;font-weight:700;font-size:10.5px}svg .m.tv{font-size:8.5px;fill:#e4e4e7}
.gl{stroke:#232329}.ax{stroke:#4a4a53}.ex{background:#18181c;border-radius:14px;padding:10px 12px 9px;min-width:0}.exh{display:flex;justify-content:space-between;gap:6px;align-items:flex-start;min-height:31px}.exh b{font-size:11.5px;line-height:1.3;overflow-wrap:anywhere}.big{font-size:16px;font-weight:800;white-space:nowrap;line-height:1.1}.sub{color:#8b8b94;font-size:9.8px;margin-bottom:3px}
.fl{display:flex;justify-content:space-between;gap:6px;font-size:10.8px;font-weight:650;margin-top:4px;line-height:1.35}.fl small{display:block;color:#8b8b94;font-weight:400;font-size:9.5px}.fl div+div{text-align:right}.vd{font-size:10px;color:#c9c9d0;margin-top:5px}s{display:inline-block;width:8px;height:8px;border-radius:3px;margin-right:6px;text-decoration:none}
.leg{display:flex;flex-wrap:wrap;gap:6px 18px;font-size:11px;color:#c9c9d0}.ct{font-weight:700;font-size:12.5px}.cs{color:#9a9aa3;font-size:10.8px;margin-bottom:6px;line-height:1.4}ul{margin:0;padding-left:17px}li{margin-bottom:7px}li::marker{color:#e0343d}.mut{color:#9a9aa3;font-size:11px}
table{width:100%;border-collapse:collapse;font-size:11.5px}th{text-align:left;color:#8b8b94;font-weight:500;font-size:10.5px;padding:0 10px 7px 0}td{padding:7px 10px 7px 0;border-top:1px solid #232329;vertical-align:top;line-height:1.42}td.n{white-space:nowrap}
.k{display:grid;grid-template-columns:repeat(4,1fr);gap:20px;margin:34px 0 24px}.k b{display:block;font-size:35px;letter-spacing:-.04em;line-height:1.1;font-weight:800;white-space:nowrap}.k span{color:#b4b4bd;font-size:11.5px;display:block;line-height:1.4}
.st{display:grid;grid-template-columns:190px 1fr;gap:18px}.st ul{color:#d4d4d8;font-size:12px}.st li{margin-bottom:4px}.co{margin-top:6px;font-size:12px;white-space:pre-wrap;overflow-wrap:anywhere;border-radius:8px;outline:none}.co::before{content:"Joaco: ";font-weight:700;color:#ff5a62}.co.g::before{content:none}
.edit .co{border:1px dashed #4a4a53;padding:6px 9px;cursor:text}.edit .co:focus{border-color:#ff5a62}.edit .co:empty::after{content:attr(data-ph);color:#8b8b94}label.sm{display:flex;gap:6px;align-items:center;font-size:10px;color:#c9c9d0;margin-top:6px;cursor:pointer}label.sm input{accent-color:#e0343d;margin:0}
.hx{float:right;border:0;background:none;color:#8b8b94;font:inherit;font-size:11px;cursor:pointer;padding:0 0 0 8px}.hx:hover{color:#ff5a62}body:not(.edit) .hx{display:none}
.ph{display:grid;grid-template-columns:1fr 1fr;gap:4px;border-radius:14px;overflow:hidden}.ph div{aspect-ratio:3/4;background:#131316;overflow:hidden;position:relative}.ph img{width:100%;height:100%;object-fit:cover;display:block}.ph i{position:absolute;left:8px;bottom:8px;background:#000b;border-radius:6px;padding:2px 7px;font-size:10px;font-style:normal}`;

const box = (t, s, b) => `<div class="box"><div class="ct">${t}</div>${s ? `<div class="cs">${s}</div>` : ""}${b}</div>`;
const head = (t, l) => `<h2>${t}</h2>${l ? `<p class="lead">${l}</p>` : ""}`;
const pairsOf = (L, k) => { const o = []; for (let i = 0; i < L.length; i += k) o.push(L.slice(i, i + k)); return o; };
const co = (k, v, edit, ph, cls = "") => (edit ? `<div class="co ${cls}" contenteditable="plaintext-only" data-k="${esc(k)}" data-ph="${esc(ph)}">${esc(v)}</div>` : v ? `<div class="co ${cls}">${esc(v)}</div>` : "");

function card(x, multi, edit) {
  const g = (e) => (multi && e.gym ? ` · ${esc(e.gym)}` : ""), ps = `<div class="sub">${esc(x.routine)} · ${plur(x.L.length, "sesión", "sesiones")}${x.b.sides ? " · por lado" : ""}</div>`;
  const oth = x.other.length ? `<div class="vd">En ${esc(x.other[x.other.length - 1].gym || "otro gimnasio")}: ${setT(x.other[x.other.length - 1].one)} (${dm(x.other[x.other.length - 1].date)}).</div>` : "";
  const chk = x.cross && edit ? `<label class="sm"><input type="checkbox" data-same="${esc(x.k)}" ${x.same ? "checked" : ""}>Es la misma máquina en ambos gimnasios</label>` : "";
  if (!x.v) return `<div class="ex"><div class="exh"><b>${esc(x.name)}</b></div>${ps}<div class="fl"><div>${setT(x.b.one)}<small>${dm(x.b.date)}${g(x.b)}</small></div></div><div class="vd">${x.other.length ? "Una sola vez en cada gimnasio, no se compara." : "Una sola vez, queda como referencia."}</div>${oth}${chk}</div>`;
  return `<div class="ex"><div class="exh"><b>${esc(x.name)}</b><span class="big">${sg(x.pct, 0)} %</span></div>${ps}${spark(x.vals, COL[x.v])}
  <div class="fl"><div>${setT(x.a.one)}<small>${[rirT(x.a.one.rir), dm(x.a.date)].filter(Boolean).join(" · ")}${g(x.a)}</small></div><div>${setT(x.b.one)}<small>${[rirT(x.b.one.rir), dm(x.b.date)].filter(Boolean).join(" · ")}${g(x.b)}</small></div></div>
  <div class="vd"><s style="background:${COL[x.v]}"></s>${SYM[x.v]} ${x.vt}${x.sideChg ? `. Por lado desde el ${dm(x.sideChg)}` : ""}</div>${oth}${chk}</div>`;
}

// Lo principal, en frases simples
function takeaways(D) {
  const o = [], C = D.C, cmp = D.exs.filter((x) => x.v), gs = [...new Set(cmp.map((x) => x.group))].map((g) => { const L = cmp.filter((x) => x.group === g); return { g, n: L.length, up: L.filter((x) => x.v === "up").length }; });
  if (C.total) { const good = gs.filter((g) => g.up && g.up / g.n >= 0.6).sort((a, b) => b.up - a.up).slice(0, 4).map((g) => g.g.toLowerCase()), bad = gs.filter((g) => !g.up).map((g) => g.g.toLowerCase()).slice(0, 4);
    o.push(`<b>Progresaron ${C.up} de ${C.total} ejercicios.</b>${good.length ? ` Donde más avanzó: ${and(good)}.` : ""}`); if (bad.length) o.push(`<b>Costó más en ${and(bad)}.</b> Más adelante está lo que muestran los registros.`); }
  const rs = cmp.filter((x) => x.v === "reset"); if (rs.length) o.push(`<b>En ${and([...new Set(rs.map((x) => esc(x.name)))])} se bajó la carga</b> durante el bloque y desde ahí volvió a subir.`);
  const w = D.wa.filter(Boolean); if (w.length > 1) { const d = w[w.length - 1].v - w[0].v; o.push(Math.abs(d) < 0.3 ? `<b>El peso se mantuvo</b> cerca de ${n(w[w.length - 1].v)} kg.` : `<b>El peso ${d > 0 ? "subió" : "bajó"} ${n(Math.abs(d))} kg</b>, de ${n(w[0].v)} a ${n(w[w.length - 1].v)} kg de promedio semanal.`); }
  const h = D.H.filter((x) => x.k !== "kcal" && x.k !== "fat").map((x) => { const i = x.v.map((v, j) => (v != null && x.g[j] && !x.few[j] ? j : -1)).filter((j) => j >= 0); return i.length > 1 ? { x, r: avg(i.map((j) => Math.min(1.2, x.v[j] / x.g[j]))) } : null; }).filter(Boolean).sort((a, b) => b.r - a.r);
  if (h.length > 1) { const b = h[0], z = h[h.length - 1]; o.push(`<b>El hábito más firme fue ${b.x.t.toLowerCase()}</b>${z.r < 0.95 ? ` y el que quedó más lejos de la meta fue ${z.x.t.toLowerCase()} (${n(z.r * 100, 0)} % en promedio)` : ""}.`); }
  return o;
}

// Lista de secciones; cada sección parte en una hoja nueva y cada pieza no se corta entre hojas
export function sections(D, num, edit) {
  const S = [], C = D.C, multi = D.homes.length > 1 || D.cross.length > 0, W = D.weeks, wl = W.map((w) => String(w.n)), cmp = D.exs.filter((x) => x.v), wa = D.wa.filter(Boolean);
  const sl = D.H.find((h) => h.k === "sleep"), slA = sl && avg(sl.v.filter((v) => v != null)), rts = [...new Set(D.ss.map((s) => s.routineName).filter(Boolean))];
  const K = [[D.ss.length, `entrenamientos en ${plur(W.length, "semana", "semanas")}`], ...(C.total ? [[`${C.up} de ${C.total}`, "ejercicios progresaron"]] : []), ...(wa.length > 1 ? [[`${sg(wa[wa.length - 1].v - wa[0].v)} kg`, "de peso promedio semanal"]] : []), ...(slA ? [[`${n(slA)} h`, "de sueño promedio por noche"]] : [])];
  S.push([`<img src="${new URL("icons/logo.png?v=ima2", document.baseURI).href}" alt="IMA" style="height:54px;margin-bottom:90px;display:block"><h1>${esc(D.c.name || "Cliente")}<br><span>Informe del bloque ${num}</span></h1><p style="font-size:15px;color:#b4b4bd;margin-top:16px">${cap(dl(D.d0))} al ${dl(D.d1)} de ${D.d1.slice(0, 4)}${rts.length ? ` · ${esc(rts.join(", "))}` : ""}</p><div class="k">${K.map(([a, b]) => `<div><b>${a}</b><span>${b}</span></div>`).join("")}</div>`,
    `<div class="box" style="padding:20px 24px"><h2 style="font-size:20px;margin-bottom:12px">Lo que deja este bloque</h2><ul style="font-size:13px">${takeaways(D).map((t) => `<li>${t}</li>`).join("")}</ul>${co("gen", D.N.gen || "", edit, "Tu comentario del bloque (opcional)", "g")}</div>`]);
  if (cmp.length) S.push([head("Cuánto avanzó en cada grupo muscular", "Cambio de la serie 1 entre la primera y la última vez del bloque, juntando kilos, repeticiones y RIR en un solo número (fuerza estimada). Cada barra es un ejercicio dentro de su rutina.") + `<div class="leg">${["up", "same", "down", "reset"].filter((k) => C[k]).map((k) => `<span><s style="background:${COL[k]}"></s>${SYM[k]} ${LBL[k]} (${C[k]})</span>`).join("")}</div>`,
    ...chunkGroups(cmp).map((L) => `<div class="box">${diverge(L)}</div>`)]);
  if (D.exs.length) { const A = [head("Ejercicio por ejercicio", `La línea muestra la serie 1 en cada sesión del bloque${multi ? ", comparando dentro del mismo gimnasio" : ""}.`)];
    for (const g of MUSCLES.concat([...new Set(D.exs.map((x) => x.group))].filter((q) => !MUSCLES.includes(q)))) { const L = D.exs.filter((x) => x.group === g); pairsOf(L, 3).forEach((r, i) => A.push(`${i ? "" : `<h3>${esc(g)}</h3>`}<div class="cards">${r.map((x) => card(x, multi, edit)).join("")}</div>`)); }
    S.push(A); }
  const st = cmp.filter((x) => x.v !== "up");
  if (st.length) S.push([head("Dónde costó avanzar, y qué muestran los registros", "Lo que quedó anotado en las sesiones de cada ejercicio que no progresó. Muestra coincidencias, no prueba la causa."), ...st.map((x) => `<div class="box st"><div><div class="ct">${esc(x.name)}</div><div class="cs">${esc(x.routine)}</div><div style="font-size:12px">${setT(x.a.one)} → ${setT(x.b.one)}</div><div class="vd"><s style="background:${COL[x.v]}"></s>${SYM[x.v]} ${x.vt}</div></div><div>${x.ev.length ? `<ul>${x.ev.map((t) => `<li>${t}</li>`).join("")}</ul>` : `<p class="mut" style="margin:0">Sin explicación en los registros.</p>`}${x.techBad ? "" : x.ev.length ? `<p class="mut" style="margin:4px 0 0">Sin señales de peor técnica.</p>` : ""}${co("ex:" + x.k, x.why, edit, "¿Por qué crees que fue? (opcional)")}</div></div>`)]);
  // Preparación, técnica y sensaciones
  const P = []; const lab = D.prep.map((p) => dm(p.date).split(" ")[0]);
  if (D.prep.length) { const v = D.prep.map((p) => p.R.score), h = Math.floor(v.length / 2), a = h ? avg(v.slice(0, h)) : null, b = h ? avg(v.slice(-h)) : null;
    P.push(box("Preparación por entrenamiento (%)", `Agua, pasos y carbohidratos del día anterior, sueño, y comida y agua antes de entrenar. Del ${dm(D.prep[0].date)} al ${dm(D.prep[D.prep.length - 1].date)}; abajo, el día del mes.${v.length >= 6 ? ` ${Math.abs(b - a) < 5 ? `Se mantuvo parecida en las dos mitades (${n(a, 0)} y ${n(b, 0)} %).` : `Pasó de ${n(a, 0)} % en la primera mitad a ${n(b, 0)} % en la segunda.`}` : ""}`, bars(v, lab, { W: 650, H: 140, max: 100 })));
    const it = Object.values(D.items); P.push(box("Qué estuvo al punto", "Veces que cada cosa estuvo al punto, sobre los entrenamientos con ese dato.", `<table>${it.sort((x, y) => y.g / (y.g + y.y + y.r) - x.g / (x.g + x.y + x.r)).map((q) => { const t = q.g + q.y + q.r; return `<tr><td>${esc(q.l)}</td><td style="width:240px"><svg viewBox="0 0 240 10"><rect width="240" height="8" y="2" rx="4" fill="#232329"/><rect width="${(q.g / t) * 240}" height="8" y="2" rx="4" fill="#14a38b"/></svg></td><td class="n">${q.g} de ${t}</td></tr>`; }).join("")}</table>`)); }
  const sens = [["Energía (1 a 5)", D.en, 1, 5], ["Fuerza (1 a 5)", D.fz, 1, 5], ["Técnica “mejor” (%)", D.tq, 0, 100]].filter((q) => q[1].some((v) => v != null));
  if (sens.length) P.push(`<div class="g2" style="grid-template-columns:repeat(${sens.length},1fr)">${sens.map(([t, v, d, max]) => box(t, "Promedio por semana.", bars(v, wl, { dec: d, max, col: "#14a38b", W: sens.length > 2 ? 200 : 320 }))).join("")}</div>`);
  if (D.worse.length) P.push(box("Sesiones con peor técnica", "Lo marca el cliente comparando con la vez anterior.", `<ul>${D.worse.slice(-10).map((q) => `<li>${dm(q.date)}: ${esc(q.name)}</li>`).join("")}</ul>`));
  if (P.length) S.push([head("Cómo llegó a entrenar, técnica y sensaciones", D.prep.length && D.prep.length < D.ss.length ? `Las preguntas de antes de entrenar están contestadas en ${D.prep.length} de ${D.ss.length} entrenamientos. Del resto no se estimó nada.` : ""), ...P]);
  // Cambio físico
  const F = []; if (D.wd.length > 1) F.push(box("Peso corporal (kg)", `<s style="background:#5b8def;border-radius:50%"></s>Promedio semanal &nbsp; <s style="background:#8b8b94;border-radius:50%"></s>Cada pesaje`, weightChart(D)));
  if (D.meas.length) F.push(box("Medidas (cm)", `${dm(D.mDates[0])} contra ${dm(D.mDates[1])}`, `<table>${D.meas.map((m) => `<tr><td>${esc(m.t)}</td><td class="n">${n(m.a)}</td><td class="n">${n(m.b)}</td><td class="n"><b>${sg(m.b - m.a)}</b></td></tr>`).join("")}</table>`));
  const tf = (p) => (p.adj ? ` style="transform:translate(${+p.adj.x || 0}%,${+p.adj.y || 0}%) scale(${+p.adj.s || 1})"` : ""), fig = (p) => `<div><img src="${esc(p.data)}"${tf(p)} alt=""><i>${p.date ? dm(p.date) : "Semana " + wkN(p.week)}</i></div>`;
  for (const r of pairsOf(D.pairs, 2)) F.push(`<div class="g2">${r.map((p) => `<div><h3>${p.t}</h3><div class="ph">${fig(p.a)}${fig(p.b)}</div></div>`).join("")}</div>`);
  if (F.length) S.push([head("Cambio físico", D.pairs.length ? "Las fotos son la primera y la última que subió en el bloque. La luz, la distancia y la hora influyen en cómo se ven." : ""), ...F]);
  // Hábitos
  if (D.H.length) { const A = [head("Hábitos semana a semana", "Promedio diario de los días con registro. La línea punteada es la meta de esa semana. Las semanas con menos de 3 días de datos (o sin terminar, en cardio) van más claras y no cuentan."), ...pairsOf(D.H, 2).map((r) => `<div class="g2">${r.map((h) => { const v = h.v.map((q, i) => (q != null && !h.few[i] ? i : -1)).filter((i) => i >= 0), ok = v.filter((i) => h.g[i] && (h.k === "fat" || h.k === "kcal" ? Math.abs(h.v[i] / h.g[i] - 1) <= 0.1 : h.v[i] >= h.g[i] * 0.95)).length, cg = v.filter((i) => h.g[i]).length; return box(`${h.t} (${h.u})`, cg ? `${h.k === "fat" || h.k === "kcal" ? "A menos de 10 % de la meta" : "Meta cumplida"} en ${ok} de ${plur(cg, "semana", "semanas")}.` : "Sin meta definida.", bars(h.v, wl, { g: h.g, dec: h.dec, few: h.few })); }).join("")}</div>`)];
    S.push(A); }
  if (D.pride.length) { const q = D.pride.length > 4 ? [D.pride[0], ...D.pride.slice(-3)] : D.pride, B = box("En sus palabras", "Lo que más le enorgulleció, según sus check-ins.", `<ul>${q.map((p) => `<li><b>Semana ${p.wk}:</b> “${esc(p.t.length > 220 ? p.t.slice(0, 217) + "…" : p.t)}”</li>`).join("")}</ul>`); D.H.length ? S[S.length - 1].push(B) : S.push([head("Sus check-ins"), B]); }
  // Otros gimnasios + método
  const Z = []; if (D.away.length) { const G = [...new Set(D.away.map((a) => a.gym))]; for (const g of G) { const L = D.away.filter((a) => a.gym === g), rows = L.map((a) => { const p = a.L[0], q = a.L[a.L.length - 1]; return `<tr><td><b>${esc(a.name)}</b><br><span class="mut">${esc(a.routine || "")}</span></td><td class="n">${setT(p.one)}<br><span class="mut">${dm(p.date)}</span></td><td class="n">${a.L.length > 1 ? `${setT(q.one)}<br><span class="mut">${dm(q.date)}</span>` : `<span class="mut">Una sola vez</span>`}</td></tr>`; }); pairsOf(rows, Math.ceil(rows.length / Math.ceil(rows.length / 9))).forEach((r, i) => Z.push(box(esc(g) + (i ? " (sigue)" : ""), "Serie 1, primera y última vez ahí.", `<table>${r.join("")}</table>`))); } }
  const Q = [`<b>Progreso:</b> manda la serie 1 y cuenta el RIR. “Progresó” es 2,5 % o más y “bajó”, −2,5 % o menos; una repetición menos con el mismo peso es “se mantuvo”. En ejercicios a un lado se muestra el lado más débil. El porcentaje es la fuerza estimada con Brzycki más RIR; con más de 12 repeticiones efectivas usa Epley, y sin kilos compara repeticiones.`,
    ...(multi ? [`<b>Gimnasios:</b> ${D.homes.length > 1 ? `${esc(and(D.homes))} se tratan como gimnasios distintos. ` : ""}La primera y la última vez son del mismo gimnasio, salvo mancuernas y ejercicios marcados como misma máquina.`] : []), ...(D.assumed ? [`<b>Sesiones sin nombre de gimnasio:</b> son de antes de que la app lo guardara y se asumen en ${esc(D.exs.length ? firstHome(D) : "")}.`] : []),
    `<b>Reemplazos y extras:</b> los ejercicios que se hicieron en lugar del planificado y los agregados no entran en la comparación.`, `<b>Datos:</b> solo lo registrado en la app entre el ${dl(D.d0)} y el ${dl(D.d1)}. Generado el ${dl(ymd())}.`];
  const met = box("Cómo se hizo este informe", "", `<ul style="margin-top:8px;color:#c9c9d0">${Q.map((q) => `<li>${q}</li>`).join("")}</ul>`);
  S.push(Z.length ? [head("Entrenamientos en otros gimnasios", "Las máquinas y poleas cambian, así que van aparte y no entran en el progreso."), ...Z, met] : [met]);
  return S;
}
const firstHome = (D) => D.homes[0] || "su gimnasio de siempre";
// El gráfico por grupo no cabe en una hoja si hay muchos ejercicios: se corta entre grupos
function chunkGroups(X) { const out = [[]]; let h = 0; for (const g of [...MUSCLES, ...new Set(X.map((x) => x.group).filter((q) => !MUSCLES.includes(q)))]) { const L = X.filter((x) => x.group === g); if (!L.length) continue; const k = L.length * 19 + 7; if (h + k > 740 && h) { out.push([]); h = 0; } out[out.length - 1].push(...L); h += k; } return out; }

// Reparte las piezas en hojas midiendo su alto real
function paginate(doc, S, foot) {
  const B = doc.body; B.querySelectorAll(".pg").forEach((p) => p.remove()); let k = 0;
  const page = () => { const p = doc.createElement("section"); p.className = "pg"; p.innerHTML = `<div class="in"></div><div class="foot"><span>${foot}</span><span>${++k}</span></div>`; B.appendChild(p); return p.firstChild; };
  const used = (q) => { const l = q.lastElementChild; return l ? l.offsetTop + l.offsetHeight - q.offsetTop : 0; };
  let q; const put = (html) => { const d = doc.createElement("div"); d.className = "a"; d.innerHTML = html; q.appendChild(d); return d; };
  S.forEach((A, si) => {
    // Portada y gráfico general parten en hoja nueva. Las demás siguen en la misma si cabe el título con su primera pieza
    let from = 0;
    if (si > 1) { const d = [put(A[0]), ...(A[1] ? [put(A[1])] : [])]; d[0].classList.add("sec"); if (used(q) > 1026) { d.forEach((x) => x.remove()); q = page(); } else from = d.length; } else q = page();
    A.slice(from).forEach((html) => { const d = put(html); if (used(q) > 1026 && q.children.length > 1) { d.remove(); q = page(); q.appendChild(d); } });
  });
}

// ---------------------------------------------------------------- PANTALLA
export async function openReport(cid, from, to, num) {
  toast("Armando el informe…");
  const c0 = await getClient(cid), d0 = addDays(c0.startDate, (wkN(from) - 1) * 7 - 1), col = (k) => db.list(`clients/${cid}/${k}`).catch(() => []);
  const [sessions, days, photos, lib, checkins, measures] = await Promise.all([getSessions(cid), getDays(d0, addDays(c0.startDate, wkN(to) * 7 - 1), cid), col("photos"), db.get("library/exercises").catch(() => null), col("checkins"), col("measures")]);
  if (!sessions.some((s) => s.status === "fin" && s.weekKey >= from && s.weekKey <= to)) return toast("Este bloque aún no tiene entrenamientos");
  const raw = { sessions, days, photos, lib: lib?.items || [], checkins, measures, from, to }, all = JSON.parse(JSON.stringify(c0.blockNotes || {})), N = (all[from] ||= {}); N.ex ||= {}; N.same ||= {};
  const c = { ...c0, blockNotes: all }, title = `Informe del bloque ${num} - ${c.name || "Cliente"}`;
  document.getElementById("brep")?.remove();
  const o = document.createElement("div"); o.id = "brep"; o.className = "brep";
  o.innerHTML = `<div class="brep-h"><button class="btn small ghost" id="brX">← Volver</button><b>${esc(title)}</b><span class="grow"></span><button class="btn small ghost" id="brS" hidden></button><button class="btn small primary" id="brP">Descargar PDF</button></div><p class="brep-t muted small">Los recuadros punteados son para escribir tu explicación: se guardan solos y, si quedan vacíos, no salen en el PDF. En la ventana de impresión elige <b>Guardar como PDF</b>.</p><iframe title="${esc(title)}"></iframe>`;
  document.body.appendChild(o); document.body.classList.add("brep-on");
  const $ = (q) => o.querySelector(q), fr = $("iframe");
  await new Promise((r) => { fr.onload = r; fr.srcdoc = `<!DOCTYPE html><html lang="es"><head><meta charset="utf-8"><title>${esc(title)}</title><link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@400;500;600;700;800&display=swap" media="print" onload="this.media='all'"><style>${CSS}</style></head><body></body></html>`; });
  const doc = fr.contentDocument, W = fr.contentWindow;
  const ready = async () => { const im = [...doc.images].map((i) => i.decode().catch(() => {})); await Promise.race([Promise.all([...["400", "700", "800"].map((w) => doc.fonts.load(w + ' 12px "Plus Jakarta Sans"').catch(() => {})), ...im]), new Promise((r) => setTimeout(r, 2500))]); };
  let D; const draw = (edit) => { const y = W.scrollY; D = blockData({ c, ...raw }); doc.body.classList.toggle("edit", edit); paginate(doc, sections(D, num, edit), `IMA · Informe del bloque ${num} · ${esc(c.name || "")}`); W.scrollTo(0, y);
    const b = $("#brS"), left = D.cross.filter((x) => !x.same).length; b.hidden = !D.cross.length; b.textContent = left ? `Tratar todas las máquinas como iguales (${left})` : "Volver a separar por gimnasio"; };
  const save = () => { db.set("clients/" + cid, { blockNotes: all }); };
  await ready(); draw(true);
  // La fuente puede llegar después (primera vez con mala señal): se vuelve a repartir
  doc.fonts.ready.then(() => { if (o.isConnected && !doc.activeElement?.dataset?.k) draw(true); });
  doc.addEventListener("focusout", (e) => { const k = e.target.dataset?.k; if (!k) return; const v = e.target.innerText.trim(), old = k === "gen" ? N.gen || "" : N.ex[k.slice(3)] || ""; if (v === old) return; if (k === "gen") N.gen = v; else N.ex[k.slice(3)] = v; save(); toast("Guardado ✓"); if (!e.relatedTarget?.dataset?.k) setTimeout(() => o.isConnected && !doc.activeElement?.dataset?.k && draw(true), 0); });
  doc.addEventListener("change", (e) => { const k = e.target.dataset?.same; if (!k) return; N.same[k] = e.target.checked; save(); draw(true); });
  doc.addEventListener("click", (e) => { const k = e.target.closest?.("[data-hide]")?.dataset.hide; if (!k) return; (N.hide ||= {})[k] = true; save(); draw(true); });
  $("#brS").onclick = () => { const on = D.cross.some((x) => !x.same); for (const x of D.cross) N.same[x.k] = on; save(); draw(true); };
  const old = document.title, close = () => { doc.activeElement?.blur?.(); document.title = old; o.remove(); document.body.classList.remove("brep-on"); removeEventListener("hashchange", close); removeEventListener("keydown", key); };
  const key = (e) => { if (e.key === "Escape") close(); };
  addEventListener("hashchange", close); addEventListener("keydown", key); $("#brX").onclick = close;
  $("#brP").onclick = async () => {
    doc.activeElement?.blur?.(); draw(false); await ready(); document.title = title; // el nombre del archivo sale del título
    let done = false; const back = () => { if (done) return; done = true; document.title = old; draw(true); };
    W.addEventListener("afterprint", back, { once: true }); W.focus(); W.print();
  };
}
