// v1.74.0 (Joaquín): rutinas propias de los clientes de solo nutrición.
// Sin la biblioteca ni los tips del coach: el cliente crea sus ejercicios (nombre, grupo muscular, foto de la máquina,
// tips propios, unilateral, alternado, series, rango de reps y cercanía al fallo), los ordena y la app le revisa
// en verde/amarillo que la semana cumpla lo básico (frecuencia 2–3×, sin el mismo grupo dos días seguidos, 2–4 series
// por grupo por rutina, reps entre 4 y 12). Para no perderse, al elegir el grupo aparecen ejercicios típicos y sus variantes.
import { db } from "./db.js";
import { S, refresh } from "./state.js";
import { act, toast, sheet, closeSheet, confirmBox, $ } from "./ui.js";
import { esc, uid, D3, compressImage } from "./util.js";
import { getRoutines } from "./data.js";
import { I } from "./icons.js";

const P = () => "clients/" + S.cid;

// Grupos musculares: [clave, nombre, zona, ¿obligatorio 2×/semana?]
export const MG = [
  ["pecho", "Pecho", "sup", 1], ["espalda", "Espalda", "sup", 1], ["hombro", "Hombro", "sup", 1], ["biceps", "Bíceps", "sup", 1], ["triceps", "Tríceps", "sup", 1],
  ["cuadriceps", "Cuádriceps", "inf", 1], ["isquios", "Isquiotibiales", "inf", 1], ["gluteo", "Glúteo", "inf", 1], ["aductores", "Aductores", "inf", 0], ["pantorrilla", "Pantorrilla", "inf", 0],
  ["core", "Core / abdomen", "otro", 0], ["antebrazo", "Antebrazo", "otro", 0]
];
export const mgName = (k) => MG.find((g) => g[0] === k)?.[1] || "";

// Ejercicios típicos por grupo, con sus variantes (sin marcas de máquinas)
export const EX_SUGG = {
  pecho: ["Press banca con barra", "Press banca con mancuernas", "Press banca en Smith", "Press inclinado con barra", "Press inclinado con mancuernas", "Press inclinado en Smith", "Press de pecho en máquina", "Press inclinado en máquina", "Press banca agarre cerrado", "Aperturas con mancuernas", "Aperturas en polea", "Aperturas en polea desde abajo", "Pec deck", "Fondos en paralelas (pecho)", "Flexiones (push ups)"],
  espalda: ["Jalón al pecho", "Jalón al pecho agarre neutro", "Jalón unilateral en polea", "Dominadas (pull up)", "Dominadas supinas (chin up)", "Dominadas agarre neutro", "Dominadas asistidas en máquina", "Dominadas australianas", "Remo con barra", "Remo pendlay", "Remo T", "Remo con mancuerna unilateral", "Remo con pecho apoyado (mancuernas)", "Remo en polea baja", "Remo en polea unilateral", "Remo en máquina", "Remo unilateral en máquina", "Pullover en polea", "Pullover con mancuerna"],
  hombro: ["Press militar con barra", "Press de hombro con mancuernas", "Press de hombro con mancuernas de pie", "Press de hombro en máquina", "Press de hombro en Smith", "Press de hombro unilateral con mancuerna", "Elevaciones laterales con mancuernas", "Elevaciones laterales en polea", "Elevaciones laterales en máquina", "Elevaciones laterales unilaterales con mancuerna", "Elevaciones posteriores en banco", "Deltoides posterior en pec deck", "Deltoides posterior en polea", "Face pull", "Elevaciones Y"],
  biceps: ["Curl con barra", "Curl con barra Z", "Curl con mancuernas", "Curl con mancuernas alternado", "Curl en banco inclinado", "Curl martillo", "Curl martillo alternado", "Curl en polea", "Curl unilateral en polea", "Curl predicador (Scott)", "Curl predicador en máquina", "Curl araña", "Curl concentrado"],
  triceps: ["Extensión de tríceps en polea con cuerda", "Extensión de tríceps en polea con barra", "Extensión de tríceps unilateral en polea", "Extensión sobre la cabeza en polea", "Extensión sobre la cabeza con mancuerna", "Press francés (skullcrusher)", "Press francés con mancuernas", "JM press", "Extensión de tríceps en máquina", "Fondos en paralelas", "Fondos en banco", "Patada de tríceps con mancuerna"],
  cuadriceps: ["Sentadilla con barra", "Sentadilla frontal", "Sentadilla en Smith", "Sentadilla goblet", "Sentadilla hack", "Sentadilla pendular", "Prensa", "Prensa unilateral", "Extensión de cuádriceps", "Extensión de cuádriceps unilateral", "Sentadilla búlgara", "Sentadilla búlgara en Smith", "Estocada con mancuernas", "Estocada caminando", "Estocada en Smith", "Step up", "Sissy squat"],
  isquios: ["Curl femoral acostado", "Curl femoral sentado", "Curl femoral unilateral", "Curl nórdico", "Peso muerto rumano con barra", "Peso muerto rumano con mancuernas", "Peso muerto rumano en Smith", "Peso muerto rumano en máquina", "Peso muerto rumano unilateral", "Peso muerto rumano B-stance con barra", "Peso muerto rumano B-stance con mancuernas", "Peso muerto piernas rígidas (stiff)", "Peso muerto convencional", "Buenos días (good morning)"],
  gluteo: ["Hip thrust con barra", "Hip thrust en máquina", "Hip thrust en Smith", "Hip thrust con mancuerna", "Hip thrust a una pierna", "Hip thrust B-stance", "Puente de glúteo", "Patada de glúteo en polea", "Patada de glúteo en máquina", "Abducción en máquina", "Abducción en polea", "Abducción con banda", "Peso muerto sumo", "Sentadilla sumo con mancuerna", "Step up alto", "Hiperextensión (enfoque glúteo)"],
  aductores: ["Aducción en máquina", "Aducción en polea", "Aducción con banda", "Plancha Copenhague"],
  pantorrilla: ["Elevación de talones de pie en máquina", "Elevación de talones en prensa", "Elevación de talones en Smith", "Elevación de talones sentado", "Elevación de talones unilateral con mancuerna"],
  core: ["Plancha frontal", "Plancha lateral", "Crunch abdominal", "Crunch en polea", "Crunch en máquina", "Elevación de piernas colgado", "Elevación de piernas en silla romana", "Rueda abdominal", "Press Pallof", "Dead bug", "Bird dog"],
  antebrazo: ["Curl de muñeca con mancuerna", "Extensión de muñeca con mancuerna", "Paseo del granjero"]
};
const UNI_RX = /unilateral|a una pierna|b-stance|búlgara|estocada|step up|alternad/i;
const ALT_RX = /alternad|caminando/i;

// ---------- Guía para diseñar tu entrenamiento (texto de Joaquín)
export function guideHtml() {
  return `<div class="dguide">
  <p class="small">Sigue estos pasos en orden. La app te va marcando en verde lo que ya cumple tu semana.</p>
  <ol>
    <li><b>Define cuántos días puedes entrenar como mínimo</b> en una semana normal. Arma tu semana con esa cantidad: si un día puedes ir de más, mejor, pero tu plan se sostiene con el mínimo.</li>
    <li><b>Entrena cada grupo muscular 2 a 3 veces por semana.</b> Es requisito: cada músculo, por lo menos 2 veces.</li>
    <li><b>No entrenes el mismo grupo muscular 2 días seguidos.</b> Deja al menos un día de descanso entremedio para ese músculo.</li>
    <li><b>Pon primero en cada rutina</b> los grupos musculares que más te interesa desarrollar o los movimientos que quieres hacer más fuertes: es cuando llegas con más energía.</li>
    <li><b>Haz entre 2 y 4 series por grupo muscular en cada rutina.</b></li>
    <li><b>Trabaja en un rango de repeticiones bajo a moderado, entre 4 y 12.</b>
      <ul><li>Más cerca de 12 en los ejercicios donde te cuesta mantener bien la técnica.</li>
      <li>Más cerca de 4 en los que puedes hacer con buena técnica sin importar el peso que uses.</li>
      <li>Lo ideal es un rango acotado, por ejemplo 5–7 o 6–8, pero siempre asegurándote primero de que la técnica está bien.</li></ul></li>
    <li><b>Estandariza todo:</b> el orden de la rutina, la ejecución de cada ejercicio y el tempo. Bajada (excéntrica) controlada, subida (concéntrica) a máxima potencia, y que cada repetición tarde lo mismo en la bajada. Así puedes comparar de verdad semana a semana.</li>
    <li><b>Cada serie tiene que quedar cerca del fallo.</b> Lo notas porque las últimas repeticiones se vuelven más lentas y porque ya no puedes hacer el mismo recorrido con la misma técnica.
      <ul><li><b>El fallo</b> es cuando ya no puedes hacer otra repetición manteniendo la técnica y el rango completo del movimiento.</li>
      <li><b>RIR</b> = repeticiones que te quedaron en reserva. RIR 1 = podrías haber hecho 1 más con buena técnica.</li></ul></li>
    <li><b>Registra tus pesos y repeticiones</b> cada vez: así sabes si estás progresando. Si quieres cambiar algo, edita la rutina desde aquí mismo.</li>
  </ol></div>`;
}
act("ownGuide", () => sheet("Cómo diseñar tu entrenamiento", guideHtml()));

// ---------- Revisión de la semana: frecuencia por grupo, días seguidos, series por rutina, rango de reps
const repsRange = (s) => { const m = String(s ?? "").match(/(\d+)\s*[-–]\s*(\d+)/); if (m) return [+m[1], +m[2]]; const n = parseInt(s); return isNaN(n) ? null : [n, n]; };
export function reviewWeek(routines) {
  const R = routines.filter((r) => (r.exercises || []).length), out = [];
  const noDays = R.filter((r) => !(r.days || []).length);
  // grupo → días de la semana (0–6) en que se entrena
  const byG = {};
  for (const r of R) for (const d of r.days || []) for (const e of r.exercises || []) if (e.cat) (byG[e.cat] ||= new Set()).add(d);
  const used = MG.filter((g) => byG[g[0]] || g[3]);
  const nDays = new Set(R.flatMap((r) => r.days || [])).size;
  if (!R.length) return [];
  out.push(nDays ? ["g", `Entrenas ${nDays} día${nDays > 1 ? "s" : ""} a la semana`] : ["y", "Elige qué días haces cada rutina para revisar tu semana"]);
  if (noDays.length && nDays) out.push(["y", `Sin días asignados: ${noDays.map((r) => esc(r.name)).join(", ")}`]);
  if (nDays) {
    const freq = used.map((g) => [g, byG[g[0]]?.size || 0]);
    const low = freq.filter(([g, n]) => n < 2 && (g[3] || n > 0)), hi = freq.filter(([, n]) => n > 3);
    out.push(low.length ? ["y", `Menos de 2 veces por semana: ${low.map(([g, n]) => `${g[1]} (${n})`).join(", ")}`] : ["g", "Cada grupo muscular se entrena 2 a 3 veces por semana"]);
    if (hi.length) out.push(["y", `Más de 3 veces por semana: ${hi.map(([g, n]) => `${g[1]} (${n})`).join(", ")}`]);
    const consec = [];
    for (const [k, ds] of Object.entries(byG)) for (const d of ds) if (ds.has((d + 1) % 7)) consec.push(`${mgName(k)} (${D3[d]}–${D3[(d + 1) % 7]})`);
    out.push(consec.length ? ["y", `Mismo grupo dos días seguidos: ${consec.join(", ")}`] : ["g", "Ningún grupo se entrena dos días seguidos"]);
  }
  const vol = [];
  for (const r of R) { const t = {}; for (const e of r.exercises || []) if (e.cat) t[e.cat] = (t[e.cat] || 0) + (e.sets || []).length; for (const [k, n] of Object.entries(t)) if (n < 2 || n > 4) vol.push(`${esc(r.name)}: ${mgName(k)} ${n} serie${n > 1 ? "s" : ""}`); }
  out.push(vol.length ? ["y", `Fuera de 2–4 series por grupo: ${vol.join(" · ")}`] : ["g", "Entre 2 y 4 series por grupo en cada rutina"]);
  const reps = [];
  for (const r of R) for (const e of r.exercises || []) { const rr = repsRange(e.sets?.[0]?.reps); if (rr && (rr[0] < 4 || rr[1] > 12)) reps.push(esc(e.name)); }
  out.push(reps.length ? ["y", `Reps fuera de 4–12: ${reps.join(", ")}`] : ["g", "Repeticiones entre 4 y 12"]);
  const noCat = R.flatMap((r) => (r.exercises || []).filter((e) => !e.cat).map((e) => esc(e.name)));
  if (noCat.length) out.push(["y", `Sin grupo muscular (no se revisan): ${noCat.join(", ")}`]);
  return out;
}
export const reviewHtml = (L) => (L.length ? `<div class="wkrev">${L.map(([c, t]) => `<div class="${c}">${c === "g" ? "✓" : "!"} ${t}</div>`).join("")}</div>` : "");

// ---------- Editor de rutina
let MR = null, ME = null, OTHERS = [];
export async function openOwnRoutine(rid) {
  const all = await getRoutines(S.cid), r = rid ? all.find((x) => x.id === rid) : null;
  MR = r ? JSON.parse(JSON.stringify(r)) : { id: uid(), name: "", days: [], exercises: [], own: true, isNew: true };
  OTHERS = all.filter((x) => x.id !== MR.id); ME = null; drawMR();
}
act("myRoutine", (el) => openOwnRoutine(el.dataset.r));
const exLine = (e) => { const s = e.sets || [], t = s[0] || {}; return `${s.length} serie${s.length === 1 ? "" : "s"}${t.reps ? ` · ${esc(t.reps)} reps` : ""}${t.rir !== "" && t.rir != null ? ` · ${t.rir === "F" ? "al fallo" : "RIR " + esc(t.rir)}` : ""}`; };
function drawMR() {
  if (ME) return drawME();
  const rev = reviewWeek([...OTHERS, MR]);
  sheet(MR.isNew ? "Nueva rutina" : "Editar rutina", `<button class="btn ghost small" data-a="ownGuide">📘 Cómo diseñar tu entrenamiento</button>
  <label>Nombre<input id="mrN" value="${esc(MR.name)}" placeholder="Ej: Tren inferior A" data-a-input="mrName"></label>
  <div class="small muted">¿Qué días la haces?</div><div class="row gap wrap mt">${[1, 2, 3, 4, 5, 6, 0].map((d) => `<button class="chip ${MR.days.includes(d) ? "on" : ""}" data-a="mrDay" data-d="${d}">${D3[d]}</button>`).join("")}</div>
  <div class="card-t mt">Ejercicios <small class="muted">· en el orden en que los haces</small></div>
  ${MR.exercises.map((e, k) => `<div class="ownx"><b class="n">${k + 1}</b><span class="grow" data-a="mrEdit" data-k="${k}"><b>${esc(e.name)}</b><small>${e.cat ? `<i class="mgb">${mgName(e.cat)}</i>` : `<i class="mgb y">Sin grupo</i>`}${e.uni ? ` <i class="mgb b">${e.alt ? "Alternado" : "Unilateral"}</i>` : ""} ${exLine(e)}${e.photo ? " · 📷" : ""}</small></span>
    <span class="col"><button class="icon-btn" data-a="mrMove" data-k="${k}" data-n="-1" ${k ? "" : "disabled"} title="Subir">▲</button><button class="icon-btn" data-a="mrMove" data-k="${k}" data-n="1" ${k < MR.exercises.length - 1 ? "" : "disabled"} title="Bajar">▼</button></span></div>`).join("") || `<p class="muted small">Aún no agregas ejercicios.</p>`}
  <button class="btn block mt" data-a="mrNewEx">${I.plus} Agregar ejercicio</button>
  ${rev.length ? `<div class="card-t mt">Revisión de tu semana</div>${reviewHtml(rev)}` : ""}
  <button class="btn primary big" data-a="mrSave">Guardar rutina</button>${MR.isNew ? "" : `<button class="btn ghost block red" data-a="mrRemove">Eliminar rutina</button>`}`, { full: true });
}
act("mrName", (el) => { MR.name = el.value; });
act("mrDay", (el) => { const d = +el.dataset.d; MR.days = MR.days.includes(d) ? MR.days.filter((x) => x !== d) : [...MR.days, d]; drawMR(); });
act("mrMove", (el) => { const k = +el.dataset.k, j = k + +el.dataset.n; if (j < 0 || j >= MR.exercises.length) return; [MR.exercises[k], MR.exercises[j]] = [MR.exercises[j], MR.exercises[k]]; drawMR(); });
act("mrSave", async () => {
  if (!MR.name.trim()) return toast("Ponle un nombre a la rutina"); if (!MR.exercises.length) return toast("Agrega al menos un ejercicio");
  const { id, isNew, ...data } = MR;
  // la foto va aparte (exnotes) para no cargar la rutina: aquí solo queda la marca
  data.exercises = data.exercises.map(({ photoNew, ...e }) => e);
  await db.set(`${P()}/routines/${id}`, { ...data, name: MR.name.trim(), own: true, updatedAt: Date.now() }, false);
  closeSheet(); toast("Rutina guardada ✓"); refresh();
});
act("mrRemove", async () => { if (!(await confirmBox("¿Eliminar esta rutina? Tus entrenamientos ya registrados se mantienen."))) return drawMR(); await db.del(`${P()}/routines/${MR.id}`); closeSheet(); refresh(); });

// ---------- Editor de un ejercicio
act("mrNewEx", () => { ME = { k: -1, e: { id: "x-" + uid(), name: "", cat: "", uni: false, alt: false, notes: "", sets: [], inc: 2.5 }, n: 2, lo: 6, hi: 8, rir: "1", q: "" }; drawME(); });
act("mrEdit", (el) => {
  const k = +el.dataset.k, e = JSON.parse(JSON.stringify(MR.exercises[k])), t = e.sets?.[0] || {}, rr = repsRange(t.reps) || [6, 8];
  ME = { k, e, n: (e.sets || []).length || 2, lo: rr[0], hi: rr[1], rir: t.rir ?? "1", q: "" }; drawME();
});
async function drawME() {
  const { e } = ME, sug = e.cat ? EX_SUGG[e.cat] || [] : [], q = (ME.q || "").toLowerCase();
  const list = sug.filter((x) => !q || x.toLowerCase().includes(q));
  const photos = (await db.get(`${P()}/exnotes/${e.id}`).catch(() => null))?.photos || [];
  sheet(ME.k < 0 ? "Nuevo ejercicio" : "Editar ejercicio", `<button class="btn ghost small" data-a="meBack">‹ Volver a la rutina</button>
  <div class="card-t mt">1. Grupo muscular</div>
  <div class="mgpick">${[["sup", "Tren superior"], ["inf", "Pierna"], ["otro", "Otros"]].map(([z, l]) => `<small class="muted">${l}</small><div class="row gap wrap">${MG.filter((g) => g[2] === z).map((g) => `<button class="chip ${e.cat === g[0] ? "on" : ""}" data-a="meCat" data-c="${g[0]}">${g[1]}</button>`).join("")}</div>`).join("")}</div>
  <div class="card-t mt">2. Ejercicio</div>
  <label>Nombre<input id="meN" value="${esc(e.name)}" placeholder="${e.cat ? "Elige de la lista o escribe el tuyo" : "Escribe el nombre"}" data-a-input="meName"></label>
  ${e.cat ? `<div class="exsug" id="meSug">${list.map((x) => `<button class="chip ${x === e.name ? "on" : ""}" data-a="mePick" data-v="${esc(x)}">${esc(x)}</button>`).join("") || `<small class="muted">Sin coincidencias: deja tu nombre tal cual.</small>`}</div>` : `<p class="muted small">Elige el grupo muscular para ver los ejercicios más típicos y sus variantes.</p>`}
  <div class="card-t mt">3. Cómo lo haces</div>
  <label class="tgl"><input type="checkbox" ${e.uni ? "checked" : ""} data-a-change="meUni"> <span><b>Unilateral</b><small class="muted">Un brazo o una pierna a la vez: al entrenar anotas izquierda y derecha por separado.</small></span></label>
  ${e.uni ? `<label class="tgl"><input type="checkbox" ${e.alt ? "checked" : ""} data-a-change="meAlt"> <span><b>Alternado</b><small class="muted">Vas cambiando de lado en cada repetición (ej. curl alternado, estocada caminando).</small></span></label>` : ""}
  <div class="row between mt"><span><b>Series</b></span><span class="stepper-s"><button data-a="meN" data-n="-1">−</button><b>${ME.n}</b><button data-a="meN" data-n="1">+</button></span></div>
  <div class="row gap mt"><label class="grow">Reps mínimas<input type="number" inputmode="numeric" value="${ME.lo}" data-a-input="meLo"></label><label class="grow">Reps máximas<input type="number" inputmode="numeric" value="${ME.hi}" data-a-input="meHi"></label></div>
  <small class="muted" id="meRw">${repsWarn()}</small>
  <div class="small mt"><b>Cercanía al fallo</b></div><div class="row gap wrap">${[["3", "RIR 3"], ["2", "RIR 2"], ["1", "RIR 1"], ["0", "RIR 0"], ["F", "Fallo"]].map(([v, l]) => `<button class="chip ${String(ME.rir) === v ? "on" : ""}" data-a="meRir" data-v="${v}">${l}</button>`).join("")}</div>
  <small class="muted">RIR = repeticiones que te quedan en reserva. RIR 0 = no podrías hacer otra con buena técnica.</small>
  <div class="card-t mt">4. Tus tips de ejecución <small class="muted">(opcional)</small></div>
  <textarea id="meT" rows="3" placeholder="Ej: codos pegados, bajar en 3 segundos, asiento en el 4" data-a-input="meTips">${esc(e.notes || "")}</textarea>
  <div class="small mt"><b>Foto de la máquina</b> <small class="muted">(opcional · también la ves al entrenar, en Tips)</small></div>
  <div class="thumbs">${photos.map((p, k) => `<span class="thw"><img src="${p}" data-zoom alt=""><button class="thx" data-a="mePhotoDel" data-k="${k}" aria-label="Eliminar foto">✕</button></span>`).join("")}<label class="padd">📷<input type="file" accept="image/*" capture="environment" hidden data-a-change="mePhoto"></label></div>
  <div class="row gap mt">${ME.k >= 0 ? `<button class="btn danger" data-a="mrExDel">Quitar</button>` : ""}<button class="btn primary big grow" data-a="meOk">${ME.k < 0 ? "Agregar a la rutina" : "Listo"}</button></div>`, { full: true });
}
const repsWarn = () => (ME.lo < 4 || ME.hi > 12 ? "⚠ Lo recomendado es entre 4 y 12 repeticiones." : ME.hi - ME.lo > 4 ? "Tip: un rango más acotado (ej. 6–8) te ayuda a saber cuándo subir el peso." : "");
act("meBack", () => { ME = null; drawMR(); });
act("meCat", (el) => { ME.e.cat = el.dataset.c; ME.q = ""; drawME(); });
act("meName", (el) => {
  ME.e.name = el.value; ME.q = el.value; const box = $("#meSug"); if (!box) return;
  const q = el.value.toLowerCase(), L = (EX_SUGG[ME.e.cat] || []).filter((x) => x.toLowerCase().includes(q));
  box.innerHTML = L.map((x) => `<button class="chip" data-a="mePick" data-v="${esc(x)}">${esc(x)}</button>`).join("") || `<small class="muted">Sin coincidencias: deja tu nombre tal cual.</small>`;
});
act("mePick", (el) => { const v = el.dataset.v; ME.e.name = v; ME.q = ""; if (UNI_RX.test(v)) { ME.e.uni = true; ME.e.alt = ALT_RX.test(v); } else { ME.e.uni = false; ME.e.alt = false; } drawME(); });
act("meUni", (el) => { ME.e.uni = el.checked; if (!el.checked) ME.e.alt = false; drawME(); });
act("meAlt", (el) => { ME.e.alt = el.checked; });
act("meN", (el) => { ME.n = Math.max(1, Math.min(8, ME.n + +el.dataset.n)); drawME(); });
act("meLo", (el) => { ME.lo = +el.value || 0; const w = $("#meRw"); if (w) w.textContent = repsWarn(); });
act("meHi", (el) => { ME.hi = +el.value || 0; const w = $("#meRw"); if (w) w.textContent = repsWarn(); });
act("meRir", (el) => { ME.rir = el.dataset.v; drawME(); });
act("meTips", (el) => { ME.e.notes = el.value; });
act("mePhoto", async (el) => {
  const f = el.files[0]; if (!f) return; let img; try { img = await compressImage(f, 1280, 0.7); } catch (err) { return toast(err.message || "No se pudo leer la foto"); }
  const n = (await db.get(`${P()}/exnotes/${ME.e.id}`).catch(() => null)) || {};
  await db.set(`${P()}/exnotes/${ME.e.id}`, { text: n.text || "", photos: [...(n.photos || []), img] }); ME.e.photo = true; toast("Foto guardada"); drawME();
});
act("mePhotoDel", async (el) => {
  if (!(await confirmBox("¿Borrar esta foto?", "Borrar"))) return drawME();
  const n = (await db.get(`${P()}/exnotes/${ME.e.id}`).catch(() => null)) || {}, ph = [...(n.photos || [])]; ph.splice(+el.dataset.k, 1);
  await db.set(`${P()}/exnotes/${ME.e.id}`, { photos: ph }); ME.e.photo = ph.length > 0; drawME();
});
act("mrExDel", () => { MR.exercises.splice(ME.k, 1); ME = null; drawMR(); });
act("meOk", () => {
  const e = ME.e; e.name = ($("#meN")?.value || e.name).trim(); e.notes = $("#meT")?.value ?? e.notes;
  if (!e.name) return toast("Ponle nombre al ejercicio"); if (!e.cat) return toast("Elige el grupo muscular");
  if (!ME.lo || !ME.hi || ME.lo > ME.hi) return toast("Revisa el rango de repeticiones");
  e.sets = Array.from({ length: ME.n }, () => ({ reps: ME.lo === ME.hi ? String(ME.lo) : `${ME.lo}-${ME.hi}`, rir: ME.rir }));
  if (ME.k < 0) MR.exercises.push(e); else MR.exercises[ME.k] = e;
  ME = null; drawMR();
});
