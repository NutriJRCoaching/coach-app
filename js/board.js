// v1.128.0 (Joaquín: "para diseñar entrenamiento se ocupa mucho espacio… una vista grande de todas sus rutinas en el mismo lugar,
// sin ir saltando de un lado a otro"). El TABLERO: todas las rutinas del cliente juntas, una fila por ejercicio
// (series · reps · RIR · kg), con sus días y las series por grupo muscular a la vista. Dos modos con la misma pantalla:
//   live  → las rutinas que el cliente usa hoy. Se guarda solo con saveRoutine (mismas reglas de "ajustes de la semana").
//   draft → borrador del bloque siguiente (client.nextBlock, privado del coach: ver PRIV en db.js). El cliente no ve nada hasta "Publicar".
// El kg es SUGERIDO: se calcula desde el último peso que usó (sugFor en data.js) y se recalcula al cambiar reps o RIR, salvo que lo escribas tú (e.wm).
import { db } from "./db.js";
import { S, refresh } from "./state.js";
import { act, toast, confirmBox, sheet, closeSheet } from "./ui.js";
import { esc, ymd, fmtDate, weekInfo, uid, r1 } from "./util.js";
import { getClient, getRoutines, getSessions, routinesInOrder, routineColor, isRotation, targetWeek, weekPlan, sugFor, isUniName, tempoTxt, limitsFor, LIMIT_MODE, blockNow } from "./data.js";
import { exTokens } from "./exnames.js";
import { ownVideo } from "./exvideos.js";
import { undoSource, forget, flush } from "./undo.js";
import { saveRoutine, exDiff, migrateWSug, muscleTotals, allTemplates, libSyncRoutine, resetAlerts, dropRE, endBlock } from "./coach.js";

let BD = null; // { cid, mode, rs: [{ cid, r, orig, origNote, origName, at, T }], open: Set }
const DL = [[1, "L"], [2, "M"], [3, "X"], [4, "J"], [5, "V"], [6, "S"], [0, "D"]];
const DN = ["domingo", "lunes", "martes", "miércoles", "jueves", "viernes", "sábado"];
const clone = (x) => JSON.parse(JSON.stringify(x));
const fK = (w) => String(w ?? "").replace(".", ",");
export const boardOpen = (cid) => BD?.cid === cid;
export const closeBoard = () => { flush(); BD = null; };

// ---------- Una sola casilla para todas las series: "8-10" (todas iguales) o "8 / 6" (una por serie)
const join = (L) => { const a = L.map((x) => String(x ?? "")); return new Set(a).size <= 1 ? a[0] ?? "" : a.map((x) => x || "–").join(" / "); };
const split = (v) => String(v).split(/[/;,]/).map((x) => x.trim()).filter(Boolean).map((x) => (x === "–" ? "" : x));
const rirV = (t) => (/^f/i.test(t) ? "F" : /^\d+$/.test(t) ? +t : "");
// "42,5" es un decimal; "42,5 / 40" y "42 40" son dos series. "40,35" (dos cifras que no son 25/75) también son dos.
export const kgList = (v) => String(v).replace(/(\d),(\d|25|75)(?!\d)/g, "$1.$2").split(/[/;,\s]+/).map((x) => x.trim()).filter(Boolean).map((x) => (x === "–" ? "" : x));
const each = (sets, L, fn) => { const last = sets[sets.length - 1] || { reps: "8-10", rir: 1 }; while (sets.length < L.length && sets.length < 10) sets.push({ ...last }); sets.forEach((x, j) => fn(x, L.length ? L[Math.min(j, L.length - 1)] : "")); };

// ---------- Kg sugeridos
const setW = (x, w) => { if (w === "" || w == null) delete x.w; else x.w = String(w); };
function autoKg(e, sessions) { if (e.wm) return; const s = sugFor(sessions, e); (e.sets || []).forEach((x, j) => setW(x, s?.kg[j])); }

// ---------- Abrir
async function openLive(cid) {
  const c = await getClient(cid), sessions = await getSessions(cid), rs = routinesInOrder(c, await getRoutines(cid));
  BD = { cid, mode: "live", open: new Set(), rs: rs.map((r0) => {
    const r = clone(r0), T = targetWeek(c, sessions, ymd(), r.id).key; migrateWSug(r);
    // Kg de una semana que ya pasó: no se arrastran (misma regla que wWeekCheck)
    if (r.wWeek && r.wWeek < T && sessions.some((s) => s.routineId === r.id && s.status === "fin")) r.exercises.forEach((e) => (e.sets || []).forEach((x) => delete x.w));
    return { cid, r, orig: JSON.stringify(r.exercises || []), origNote: r.note || "", origName: r.name, at: Date.now(), T };
  }) };
}
const cleanEx = (e, sessions) => { const { changed, weekNote, weekVideo, wSug, ...o } = clone(e); o.wm = false; o.sets = (o.sets || []).map(({ w, ...x }) => x); autoKg(o, sessions); return o; };
async function fromCurrent(c, sessions) {
  const sc = c.schedule || {};
  return routinesInOrder(c, await getRoutines(c.id)).map((r) => ({ id: uid(), src: r.id, name: r.name, note: "", color: r.color || null, days: [0, 1, 2, 3, 4, 5, 6].filter((d) => sc[d] === r.id), exercises: (r.exercises || []).map((e) => cleanEx(e, sessions)) }));
}
async function openDraft(cid) {
  const c = { ...(await getClient(cid)), id: cid }, sessions = await getSessions(cid);
  const rs = c.nextBlock?.routines ? clone(c.nextBlock.routines) : await fromCurrent(c, sessions);
  BD = { cid, mode: "draft", open: new Set(), rs: rs.map((r) => ({ cid, r })) };
  if (!c.nextBlock?.routines) await saveDraft(BD);
}
const saveDraft = (B) => db.set("clients/" + B.cid, { nextBlock: { routines: clone(B.rs.map((x) => x.r)), at: Date.now() } });
async function saveBoard(B) {
  if (B.mode === "draft") return saveDraft(B);
  for (const R of B.rs) {
    if (R.r.isNew && !R.r.exercises.length) continue;
    if (!R.r.isNew && !exDiff(R.r.exercises, R.orig) && (R.r.note || "") === R.origNote && R.r.name === R.origName) continue;
    await saveRoutine(R, true); R.origName = R.r.name;
  }
}
undoSource("tablero", {
  ctx: () => (BD && document.querySelector("[data-bd]") ? BD : null),
  key: (B) => `${B.cid}|${B.mode}`,
  snap: (B) => B.rs.map(({ r }) => ({ id: r.id, name: r.name, note: r.note || "", exercises: r.exercises, ...(B.mode === "draft" ? { days: r.days || [], src: r.src || "", color: r.color || null } : {}) })),
  apply: (B, L) => {
    if (B.mode === "draft") B.rs = clone(L).map((r) => ({ cid: B.cid, r }));
    else for (const x of clone(L)) { const R = B.rs.find((y) => y.r.id === x.id); if (R) Object.assign(R.r, { name: x.name, note: x.note, exercises: x.exercises }); }
    refresh();
  },
  save: saveBoard
});

// ---------- Pantalla
export async function boardView(c) {
  const sessions = await getSessions(c.id), lib = (await db.get("library/exercises"))?.items || [], draft = BD.mode === "draft";
  const rot = isRotation(c), sched = c.schedule || {}, L = BD.rs.map((x) => x.r), n = blockNow(c, sessions);
  const daysOf = (r) => (draft ? r.days || [] : [0, 1, 2, 3, 4, 5, 6].filter((d) => sched[d] === r.id));
  const per = +c.rotation?.perWeek || 3, times = (r) => (rot ? per / Math.max(1, L.length) : daysOf(r).length);
  const M = muscleTotals(L, lib, times), old = draft ? await getRoutines(c.id) : [], rotN = c.rotation?.order?.length || 1;
  const O = draft ? muscleTotals(old, lib, (r) => (rot ? (c.rotation.order.includes(r.id) ? per / rotN : 0) : [0, 1, 2, 3, 4, 5, 6].filter((d) => sched[d] === r.id).length)) : null;
  const f1 = (v) => fK(r1(v || 0)), first = esc((c.name || "").split(" ")[0]);
  const keys = [...new Set([...M.keys, ...(O?.keys || [])])];
  const col = (r) => (draft ? r.color || routineColor(L, r.id) : routineColor(L, r.id));
  const nx = n.hasData ? n.n + 1 : n.n;
  return `<section class="bd" data-bd="${BD.mode}">
  <div class="bd-top"><div class="row between wrap"><div><button class="btn tiny ghost" data-a="bdClose">← Volver</button> <b class="bd-t">${draft ? `Bloque ${nx} · borrador` : "Todas sus rutinas"}</b>
      <span class="muted small">${draft ? `${first} no ve nada de esto hasta que lo publiques.` : "Se guarda solo. Es lo que usa hoy."}</span></div>
    <div class="row gap wrap">${draft ? `<select data-a-change="bdFrom" data-f="from" aria-label="Partir de"><option value="">Partir de…</option><option value="cur">Sus rutinas actuales</option><option value="blank">En blanco</option><option value="tpl">Una plantilla</option></select><button class="btn small ghost" data-a="bdDrop">Descartar</button><button class="btn small primary" data-a="bdPub">Publicar bloque ${nx}</button>` : `<button class="btn small" data-a="bdFill" data-tip="Llena los kg vacíos con un peso calculado desde el último que usó. Los que ya escribiste no cambian.">Poner kg sugeridos</button>`}</div></div>
    ${keys.length ? `<div class="bd-mus"><small class="muted">Series por semana</small>${keys.map((g) => { const a = M.tot[g] || 0, b = O?.tot[g] || 0, d = O ? r1(a - b) : 0; return `<span data-tip="${esc([...new Set(M.who[g] || [])].join("\n") + (O ? `\nBloque anterior: ${f1(b)}` : ""))}">${esc(g)} <b>${f1(a)}</b>${d ? `<i class="${d > 0 ? "up" : "dn"}">${d > 0 ? "+" : "−"}${f1(Math.abs(d))}</i>` : ""}</span>`; }).join("")}</div>` : ""}</div>
  <div class="bd-grid">${BD.rs.map(({ r }, i) => routineCard(c, r, i, { draft, rot, days: daysOf(r), color: col(r), sessions, lib })).join("")}
    <button class="bd-new" data-a="bdNew">＋ Nueva rutina</button></div>
  <p class="muted small">Enter baja a la fila siguiente. En reps, RIR y kg pon un solo valor para todas las series o uno por serie: <b>8 / 6</b>. RIR <b>F</b> = al fallo. El kg en gris es una sugerencia que aún no está puesta.</p></section>`;
}
function routineCard(c, r, i, { draft, rot, days, color, sessions, lib }) {
  const ns = (r.exercises || []).reduce((a, e) => a + (e.sets || []).length, 0), un = !rot && !days.length;
  return `<div class="card bd-r" id="bdr-${r.id}" style="--rc:${color}"><div class="bd-h"><i class="rdot"></i><input class="bd-name" id="bdn-${r.id}" value="${esc(r.name)}" data-a-change="bdName" data-rid="${r.id}" data-f="name" aria-label="Nombre de la rutina">
      <small class="muted">${ns} series</small>${draft ? `<button class="icon-btn" data-a="bdMove" data-rid="${r.id}" data-n="-1" ${i ? "" : "disabled"} title="Mover antes">‹</button><button class="icon-btn" data-a="bdMove" data-rid="${r.id}" data-n="1" ${i < BD.rs.length - 1 ? "" : "disabled"} title="Mover después">›</button>` : ""}<button class="icon-btn" data-a="bdDelR" data-rid="${r.id}" title="Eliminar rutina">✕</button></div>
    <div class="bd-days">${rot ? `<small class="muted">Rotación${draft ? ` · ${i + 1}.ª` : ""}</small>` : DL.map(([d, l]) => `<button class="${days.includes(d) ? "on" : ""}" data-a="bdDay" data-rid="${r.id}" data-d="${d}" title="${DN[d]}" aria-pressed="${days.includes(d)}">${l}</button>`).join("") + (un ? `<small class="y">sin día</small>` : "")}</div>
    <div class="bd-row bd-hd"><span>Ejercicio</span><span>Series</span><span>Reps</span><span>RIR</span><span>Kg sugerido</span><span></span></div>
    ${(r.exercises || []).map((e, k) => exRow(c, r, e, k, { sessions, lib })).join("")}
    <div class="bd-row bd-add"><input id="bda-${r.id}" list="exlib" placeholder="＋ Agregar ejercicio" data-a-change="bdAdd" data-rid="${r.id}" data-k="new" data-f="name" data-c="name" aria-label="Agregar ejercicio"></div></div>`;
}
function exRow(c, r, e, k, { sessions, lib }) {
  const at = (f) => `id="bd-${r.id}-${e.id}-${f}" data-a-change="bdF" data-rid="${r.id}" data-k="${e.id}" data-f="${f}" data-c="${f}"`;
  const S0 = e.sets || [], sg = sugFor(sessions, e), lm = limitsFor(c, e.name, lib), hasW = S0.some((x) => x.w != null && x.w !== ""), op = BD.open.has(e.id);
  const tip = sg ? `Última vez (${fmtDate(sg.date)}): ${sg.sets.map((x) => `${fK(x.w) || "–"}×${x.r || "–"}${x.rir === "F" ? " fallo" : x.rir === "" || x.rir == null ? "" : " RIR " + x.rir}`).join(" · ")}${sg.kg.some((v) => v !== "") ? `\nSugerido: ${join(sg.kg.map(fK))} kg` : ""}` : "Aún no hace este ejercicio: no hay de dónde sugerir un peso";
  const more = e.weekNote || e.pair || (e.uni ?? isUniName(e.name));
  return `<div class="bd-ex ${op ? "op" : ""}" id="bdx-${r.id}-${e.id}"><div class="bd-row"><span class="bd-n">${lm.length ? `<i data-tip="${esc(lm.map((l) => `${LIMIT_MODE[l.mode]}: ${l.title || l.target}${l.notes ? " · " + l.notes : ""}`).join("\n"))}">🩹</i>` : k + 1}</span>
    <input ${at("name")} list="exlib" value="${esc(e.name)}" title="${esc(e.name)}" aria-label="Ejercicio">
    <input ${at("n")} type="number" min="0" max="10" value="${S0.length}" aria-label="Series">
    <input ${at("reps")} value="${esc(join(S0.map((x) => x.reps)))}" placeholder="8-10" aria-label="Repeticiones">
    <input ${at("rir")} value="${esc(join(S0.map((x) => x.rir)))}" placeholder="–" aria-label="RIR">
    <input ${at("w")} value="${esc(hasW ? join(S0.map((x) => fK(x.w))) : "")}" placeholder="${esc(sg ? join(sg.kg.map(fK)) : "kg")}" data-tip="${esc(tip)}" aria-label="Kg sugerido">
    <button class="icon-btn ${more ? "has" : ""}" data-a="bdOpen" data-k="${e.id}" title="Más: comentario, descanso, tempo, video, mover, quitar" aria-expanded="${op}">⋯</button></div>
    ${op ? `<div class="bd-more"><label class="wide">Comentario para el cliente<input ${at("weekNote")} value="${esc(e.weekNote || "")}" placeholder="Ej: controla la bajada"></label>
      <label>Descanso (s)<input ${at("rest")} type="number" min="0" value="${e.rest || ""}" placeholder="${c.rest || 180}"></label><label>Tempo<input ${at("tempo")} value="${esc(tempoTxt(e.tempo))}" placeholder="3-1-1"></label>
      <label class="wide">Link del video${ownVideo(e.name) ? " · 🎥 ya tiene tu video de la app" : ""}<input ${at("video")} value="${esc(e.video || "")}"></label>
      <label class="wide">Tips de ejecución (uno por línea)<textarea ${at("notes")} rows="3">${esc(String(e.notes || "").split(/\s*(?:\n|•)\s*/).filter(Boolean).join("\n"))}</textarea></label>
      <div class="wide row gap wrap"><label class="ck"><input type="checkbox" ${(e.uni ?? isUniName(e.name)) ? "checked" : ""} data-a-change="bdCk" data-rid="${r.id}" data-k="${e.id}" data-f="uni"> Unilateral</label><label class="ck"><input type="checkbox" ${e.pair ? "checked" : ""} data-a-change="bdCk" data-rid="${r.id}" data-k="${e.id}" data-f="pair"> Biserie con el siguiente</label><span class="grow"></span>
        <button class="btn tiny ghost" data-a="bdExMove" data-rid="${r.id}" data-k="${e.id}" data-n="-1" ${k ? "" : "disabled"}>↑ Subir</button><button class="btn tiny ghost" data-a="bdExMove" data-rid="${r.id}" data-k="${e.id}" data-n="1" ${k < r.exercises.length - 1 ? "" : "disabled"}>↓ Bajar</button>
        ${BD.rs.length > 1 ? `<select data-a-change="bdSend" data-rid="${r.id}" data-k="${e.id}" data-f="send" aria-label="Pasar a otra rutina"><option value="">Pasar a…</option>${BD.rs.filter((x) => x.r.id !== r.id).map((x) => `<option value="${x.r.id}">${esc(x.r.name)}</option>`).join("")}</select>` : ""}
        <button class="btn tiny danger" data-a="bdExDel" data-rid="${r.id}" data-k="${e.id}">Quitar</button></div></div>` : ""}</div>`;
}

// ---------- Editar
const find = (el) => { const R = BD?.rs.find((x) => x.r.id === el.dataset.rid), k = R?.r.exercises.findIndex((x) => x.id === el.dataset.k) ?? -1; return { R, r: R?.r, k, e: R?.r.exercises[k] }; };
const touchW = (R) => { if (BD.mode === "live" && R.T) R.r.wWeek = R.T; };
// Datos fijos del ejercicio desde la biblioteca (video, tips y reemplazos)
async function fromLib(e) {
  const l = ((await db.get("library/exercises"))?.items || []).find((x) => x.name === e.name);
  if (l) Object.assign(e, { libId: l.id, video: l.video || "", notes: l.tips || "", alts: (l.alts || []).map((a) => ({ name: a.name, video: a.video || "", tips: a.tips || "" })) });
  return e;
}
act("bdF", async (el) => {
  const { R, e, r, k } = find(el), f = el.dataset.f, v = el.value.trim(); if (!e) return;
  const sessions = await getSessions(BD.cid), auto = () => { if (BD.mode === "draft") autoKg(e, sessions); };
  if (f === "name") {
    if (!v || v === e.name) { refresh(); return; }
    // Otro ejercicio = ejercicio nuevo (si no, heredaría el último peso y el setup del anterior). Si solo se precisó el nombre, sigue siendo el mismo.
    const a = exTokens(e.name), b = exTokens(v), same = a.every((t) => b.includes(t)) || b.every((t) => a.includes(t));
    if (same) { e.name = v; const l = ((await db.get("library/exercises"))?.items || []).find((x) => x.name === v); if (l) e.libId = l.id; else delete e.libId; }
    else {
      const ne = await fromLib({ id: uid(), name: v, sets: (e.sets || []).map(({ w, ...x }) => x), alts: [], ...(e.rest ? { rest: e.rest } : {}), ...(e.pair ? { pair: true } : {}) }); r.exercises[k] = ne; if (BD.open.delete(e.id)) BD.open.add(ne.id); if (BD.mode === "draft") autoKg(ne, sessions); refresh(); return; }
    auto();
  } else if (f === "n") { const n = Math.max(0, Math.min(10, +v || 0)); e.sets ||= []; while (e.sets.length < n) e.sets.push({ ...(e.sets[e.sets.length - 1] || { reps: "8-10", rir: 1 }) }); e.sets.length = n; auto(); }
  else if (f === "reps") { each((e.sets ||= []), split(v), (x, t) => (x.reps = t)); auto(); }
  else if (f === "rir") { each((e.sets ||= []), split(v), (x, t) => (x.rir = rirV(t))); auto(); }
  else if (f === "w") {
    const L = kgList(v); if (L.some((x) => x && isNaN(+x))) { toast("Escribe el kg con números: 42,5 o 42,5 / 40"); el.value = el.defaultValue; return; }
    (e.sets || []).forEach((x, j) => setW(x, L.length ? L[Math.min(j, L.length - 1)] : "")); if (BD.mode === "draft") e.wm = true; touchW(R);
  } else if (f === "rest") e.rest = +v || null;
  else e[f] = v;
  refresh(); // sin await: render() espera a que termine esta acción (actsSettled)
});
act("bdCk", (el) => { const { e } = find(el); if (!e) return; e[el.dataset.f] = el.checked; refresh(); });
act("bdAdd", async (el) => {
  const { r } = find(el), v = el.value.trim(); if (!r || !v) return;
  const e = await fromLib({ id: uid(), name: v, sets: [{ reps: "8-10", rir: 1 }, { reps: "8-10", rir: 1 }], alts: [] });
  if (BD.mode === "draft") autoKg(e, await getSessions(BD.cid));
  r.exercises.push(e); el.value = ""; el.blur();
  document.addEventListener("rendered", () => { const n = document.getElementById(`bd-${r.id}-${e.id}-n`); n?.focus(); n?.select(); }, { once: true });
  refresh();
});
act("bdOpen", (el) => { const k = el.dataset.k; if (!BD.open.delete(k)) BD.open.add(k); refresh(); });
act("bdExMove", (el) => { const { r, k } = find(el), n = k + +el.dataset.n; if (k < 0 || n < 0 || n >= r.exercises.length) return; [r.exercises[k], r.exercises[n]] = [r.exercises[n], r.exercises[k]]; refresh(); });
act("bdExDel", (el) => { const { r, k } = find(el); if (k < 0) return; r.exercises.splice(k, 1); refresh(); });
act("bdSend", (el) => { const { r, k } = find(el), to = BD.rs.find((x) => x.r.id === el.value)?.r; if (k < 0 || !to) return; const [e] = r.exercises.splice(k, 1); to.exercises.push(e); toast(`${e.name} pasó a ${to.name}`); refresh(); });
act("bdName", (el) => { const { r } = find(el); if (r) r.name = el.value.trim() || r.name; refresh(); });
act("bdMove", (el) => { const i = BD.rs.findIndex((x) => x.r.id === el.dataset.rid), n = i + +el.dataset.n; if (i < 0 || n < 0 || n >= BD.rs.length) return; [BD.rs[i], BD.rs[n]] = [BD.rs[n], BD.rs[i]]; refresh(); });
act("bdNew", async () => {
  const r = { id: uid(), name: `Rutina ${BD.rs.length + 1}`, note: "", exercises: [] };
  if (BD.mode === "draft") BD.rs.push({ cid: BD.cid, r: { ...r, days: [] } });
  else BD.rs.push({ cid: BD.cid, r: { ...r, isNew: true, order: Math.max(0, ...BD.rs.map((x) => +x.r.order || 0)) + 1 }, orig: "[]", origNote: "", origName: r.name, at: Date.now(), T: targetWeek(await getClient(BD.cid), await getSessions(BD.cid), ymd(), r.id).key });
  document.addEventListener("rendered", () => { const n = document.getElementById("bdn-" + r.id); n?.focus(); n?.select(); }, { once: true });
  refresh();
});
act("bdDelR", async (el) => {
  const B = BD, { R, r } = find(el); if (!R) return;
  if (r.exercises.length && !(await confirmBox(`¿Eliminar la rutina ${r.name}?${B.mode === "live" ? " Los entrenamientos ya registrados se mantienen." : ""}`, "Eliminar"))) return;
  B.rs = B.rs.filter((x) => x !== R);
  if (B.mode === "live" && !r.isNew) { forget("tablero"); await db.del(`clients/${B.cid}/routines/${r.id}`); resetAlerts(); }
  refresh();
});
// Un día tiene una sola rutina: al marcarlo aquí se le quita a la que lo tenía
act("bdDay", async (el) => {
  const { r } = find(el), d = +el.dataset.d; if (!r) return;
  if (BD.mode === "draft") { const on = (r.days || []).includes(d); BD.rs.forEach((x) => (x.r.days = (x.r.days || []).filter((y) => y !== d))); if (!on) r.days.push(d); }
  else {
    if (r.isNew) { if (!r.exercises.length) return toast("Agrega primero un ejercicio"); await saveBoard(BD); }
    const c = await getClient(BD.cid), on = c.schedule?.[d] === r.id; await db.set("clients/" + BD.cid, { schedule: { ...(c.schedule || {}), [d]: on ? null : r.id } }); resetAlerts();
  }
  refresh();
});
act("bdFill", async () => {
  const sessions = await getSessions(BD.cid); let n = 0;
  for (const R of BD.rs) for (const e of R.r.exercises) { if ((e.sets || []).some((x) => x.w != null && x.w !== "")) continue; const s = sugFor(sessions, e); if (!s) continue; e.sets.forEach((x, j) => setW(x, s.kg[j])); if (e.sets.some((x) => x.w)) { n++; touchW(R); } }
  toast(n ? `Kg sugerido en ${n} ejercicio${n === 1 ? "" : "s"}` : "No hay kg vacíos con datos para sugerir"); refresh();
});
// Enter = misma columna, fila de abajo (como en una planilla)
document.addEventListener("keydown", (ev) => {
  const t = ev.target; if (ev.key !== "Enter" || !t.matches?.(".bd-row input[data-c]") || t.dataset.k === "new") return;
  ev.preventDefault();
  const L = [...t.closest(".bd-r").querySelectorAll(`.bd-row input[data-c="${t.dataset.c}"]`)], n = L[L.indexOf(t) + 1] || t.closest(".bd-r").querySelector(".bd-add input");
  n.focus(); n.select();
});

// ---------- Entrar y salir
act("bdLive", async () => { flush(); await openLive(S.route[2]); refresh(); window.scrollTo(0, 0); });
act("bdDraft", async () => { closeSheet(); flush(); await openDraft(S.route[2]); refresh(); window.scrollTo(0, 0); });
act("bdClose", async () => { const B = BD; if (!B) return; flush(); BD = null; dropRE(); if (B.mode === "live") await saveBoard(B); refresh(); });
act("bdDrop", async () => { if (!(await confirmBox("¿Descartar el borrador del bloque siguiente? Las rutinas que usa hoy no cambian.", "Descartar"))) return; forget("tablero"); await db.set("clients/" + BD.cid, { nextBlock: null }); BD = null; refresh(); });
act("bdFrom", async (el) => {
  const v = el.value; el.value = ""; if (!v) return; const B = BD, c = { ...(await getClient(B.cid)), id: B.cid }, sessions = await getSessions(B.cid);
  if (v === "tpl") { const T = await allTemplates(); sheet("Partir de una plantilla", `<p class="muted small">Reemplaza lo que hay en el borrador. Los kg se sugieren según lo último que usó en cada ejercicio.</p>${T.map((t) => `<div class="tplrow"><div class="grow"><b>${esc(t.name)}</b><div class="muted small">${esc(t.routines.map((r) => r.name).join(" · "))}</div></div><button class="btn small primary" data-a="bdTpl" data-id="${esc(t.id)}">Usar</button></div>`).join("")}`); return; }
  if (B.rs.some((x) => x.r.exercises.length) && !(await confirmBox("Se reemplaza lo que hay en el borrador. Puedes deshacerlo con Ctrl+Z.", "Reemplazar"))) return;
  B.rs = (v === "cur" ? await fromCurrent(c, sessions) : []).map((r) => ({ cid: B.cid, r })); refresh();
});
act("bdTpl", async (el) => {
  const t = (await allTemplates()).find((x) => x.id === el.dataset.id); if (!t || !BD) return; closeSheet(); const sessions = await getSessions(BD.cid), rs = [];
  for (const r of t.routines) { const ex = []; for (const e of r.exercises || []) { const x = await fromLib({ id: uid(), name: e.name, sets: [], alts: [] }); Object.assign(x, { sets: clone(e.sets || []), notes: e.notes || x.notes || "" }); for (const k of ["uni", "pair", "tempo", "rest"]) if (e[k] != null) x[k] = e[k]; autoKg(x, sessions); ex.push(x); }
    rs.push({ cid: BD.cid, r: { id: uid(), name: r.name, note: r.note || "", days: [...(r.days || [])], exercises: ex } }); }
  BD.rs = rs; refresh();
});

// ---------- Publicar el bloque nuevo
// Rutinas con id NUEVO: así el cliente parte sin "la última vez" del bloque anterior (solo ve el kg sugerido) y la tabla semana a semana
// arranca limpia. Los ejercicios conservan su id: mantienen el setup que anotó y sus récords. Las rutinas anteriores se guardan en
// settings/blk-N y el resumen de cada bloque sale de sus entrenamientos (blockRoutines en data.js), no de las rutinas vigentes.
act("bdPub", async () => {
  const B = BD, cid = B.cid, c = { ...(await getClient(cid)), id: cid }, sessions = await getSessions(cid), old = await getRoutines(cid), rot = isRotation(c), w = weekInfo(c, ymd());
  const L = B.rs.map((x) => x.r).filter((r) => r.exercises.length); if (!L.length) return toast("El borrador aún no tiene ejercicios");
  const N = blockNow(c, sessions), nx = N.hasData ? N.n + 1 : N.n, first = (c.name || "").split(" ")[0];
  const left = weekPlan(c, old, sessions).slots.filter((s) => !s.rest && !s.extra && s.status !== "hecho" && s.status !== "libre" && s.date >= ymd()).length;
  const noDay = rot ? [] : L.filter((r) => !(r.days || []).length);
  const msg = [`${first} verá las rutinas del bloque ${nx} desde ahora.`, N.hasData ? `El bloque ${N.n} se cierra en la semana ${N.to} y sus entrenamientos quedan guardados.` : "", left && old.length ? `Ojo: esta semana todavía le ${left === 1 ? "queda 1 entrenamiento" : `quedan ${left} entrenamientos`} y los haría con las rutinas nuevas.` : "", noDay.length ? `Sin día asignado: ${noDay.map((r) => r.name).join(", ")}.` : ""].filter(Boolean).join(" ");
  if (!(await confirmBox(msg, `Publicar bloque ${nx}`))) return;
  forget("tablero"); forget("rutina");
  const blocks = endBlock(c, N), ids = {};
  if (old.length) await db.set(`clients/${cid}/settings/blk-${nx - 1}`, { routines: old, schedule: c.schedule || {}, rotation: c.rotation || null, at: Date.now() }, false);
  const wk = targetWeek(c, sessions, ymd(), "nuevo").key;
  for (const [i, r] of L.entries()) {
    const id = uid(), exercises = r.exercises.map(({ wm, ...e }) => e); if (r.src) ids[r.src] = id; r.pid = id;
    await libSyncRoutine(exercises).catch(console.error);
    await db.set(`clients/${cid}/routines/${id}`, { name: r.name, note: r.note || "", order: i, exercises, updatedAt: Date.now(), wWeek: wk, block: nx, ...(r.color ? { color: r.color } : {}) }, false);
  }
  const D = [0, 1, 2, 3, 4, 5, 6], schedule = Object.fromEntries(D.map((d) => [d, L.find((r) => (r.days || []).includes(d))?.pid || null]));
  // Las excepciones de semanas que vienen pasan a la rutina que reemplaza a la anterior. En ESTA semana lo ya entrenado sigue contando
  // en su día y los días que pasaron no aparecen atrasados por rutinas que recién nacen.
  const lastB = blocks[blocks.length - 1]; // las semanas del bloque cerrado se siguen leyendo con el calendario que tenían (schedFor)
  if (lastB && !lastB.sched && !rot) Object.assign(lastB, { sched: c.schedule || {}, names: Object.fromEntries(old.map((r) => [r.id, r.name])) });
  const weekSched = {}; for (const [k, x] of Object.entries(c.weekSched || {})) if (x && k >= w.key) weekSched[k] = Object.fromEntries(D.map((d) => [d, ids[x[d]] || null]));
  const done = sessions.filter((s) => s.weekKey === w.key && s.status === "fin");
  if (!rot && (ymd() > w.first || done.length)) {
    const base = weekSched[w.key] || schedule;
    weekSched[w.key] = Object.fromEntries(w.days.map((day) => { const d = new Date(day + "T12:00").getDay(), s = done.find((x) => x.date === day); return [d, s ? s.routineId : day < ymd() ? null : base[d] || null]; }));
  }
  await db.set("clients/" + cid, { schedule, blocks, rutReview: null, nextBlock: null, ...(Object.keys(weekSched).length ? { weekSched } : {}), ...(c.rotation ? { rotation: { ...c.rotation, order: L.map((r) => r.pid) } } : {}) });
  for (const r of old) await db.del(`clients/${cid}/routines/${r.id}`);
  BD = null; dropRE(); resetAlerts(); toast(`Bloque ${nx} publicado ✓`, 4000); refresh(); window.scrollTo(0, 0);
});
