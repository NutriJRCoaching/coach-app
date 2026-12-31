// Pendientes del coach por cliente: rojo = urgente · amarillo = pendiente · gris = informativo
import { db } from "./db.js";
import { S } from "./state.js";
import { ymd, addDays, weekInfo, diffDays, fmtDate, DAYS, emptyAnswer, sleepHours } from "./util.js";
import { getRoutines, getSessions, getDays } from "./data.js";
import { weekPlan, reviewWindow, payState, regSoFar, hasFood, appStart, isRotation, ciDueNow, ciSkip, ciDeadline, weightCorr, phaseAt, PHASE_PCT } from "./data.js";
import { GROUPS, pautaExtras, pautaMac } from "./foods.js";

export const SERVICES = { completa: "Coaching 1-1", entrenamiento: "Entrenamiento", nutricion: "Nutrición" };
export const SERVICE_GROUPS = [["completa", "Coaching 1-1"], ["entrenamiento", "Entrenamiento"], ["nutricion", "Nutrición"], ["", "Sin definir"]];
const trains = (c) => ["completa", "entrenamiento"].includes(c.service);
const eats = (c) => ["completa", "nutricion"].includes(c.service);
export const emailKey = (e) => String(e || "").trim().toLowerCase();

// Carga lo necesario para revisar a un cliente
export async function loadCtx(c) {
  const today = ymd();
  if (c.service === "entrenamiento" && c.selfCalc === undefined) c.selfCalc = await db.get(`clients/${c.id}/settings/calc`).catch(() => null);
  const [routines, sessions, days, checkins, feedbacks, fbreplies, access, onb, presence, sretros, pains, days28, prize] = await Promise.all([
    getRoutines(c.id), getSessions(c.id), getDays([addDays(today, -6), c.startDate ? weekInfo(c, today).first : today].sort()[0], today, c.id),
    db.list(`clients/${c.id}/checkins`), db.list(`clients/${c.id}/feedbacks`), db.list(`clients/${c.id}/fbreplies`),
    c.email ? db.get("access/" + emailKey(c.email)).catch(() => null) : null,
    db.get(`clients/${c.id}/settings/onboarding`).catch(() => null),
    db.get(`clients/${c.id}/settings/presence`).catch(() => null),
    db.list(`clients/${c.id}/sretros`).catch(() => []),
    db.list(`clients/${c.id}/pains`).catch(() => []),
    getDays(addDays(today, -28), today, c.id).catch(() => ({})),
    db.get(`clients/${c.id}/settings/prize90`).catch(() => null)
  ]);
  // v1.87.0: cuando por fin entra, ese día queda como su primer día en la app (appFrom) y se apaga la espera
  if (c.appFromFirstOpen && presence?.first) {
    const first = presence.first; Object.assign(c, { appFrom: first > (c.startDate || "") ? first : c.appFrom || null, firstOpen: first, appFromFirstOpen: null });
    db.set("clients/" + c.id, { appFrom: c.appFrom, firstOpen: first, appFromFirstOpen: null }).catch(() => {});
  }
  return { routines, sessions, days, checkins, feedbacks, fbreplies, access, onb, presence, sretros, pains, days28, prize };
}

// ---------- ¿Algo no calza en los planes de alimentación? (planes de la etapa actual y de las que vienen)
// Revisa: pauta vs metas, cada opción vs su pauta y sus metas, metas vs requerimiento (mantención × % de la etapa)
// y si el peso cambió desde que se calcularon las metas.
const MK = [["kcal", "kcal", 0.05], ["cho", "CHO", 0.1], ["fat", "lípidos", 0.1], ["prot", "proteína", 0.1]];
const pMacA = (p) => { const t = { kcal: 0, cho: 0, fat: 0, prot: 0 }; for (const [g, n] of Object.entries(p || {})) { const G = GROUPS[g]; if (G) { t.kcal += n * G[0]; t.cho += n * G[1]; t.fat += n * G[2]; t.prot += n * G[3]; } } return t; };
function optTot(mn) {
  const t = { kcal: 0, cho: 0, fat: 0, prot: 0 }, por = {};
  for (const m of mn.meals || []) {
    const bud = m.free && +m.budget?.kcal > 0;
    if (bud) for (const k in t) t[k] += +m.budget[k] || 0;
    for (const it of m.items || []) {
      const G = GROUPS[it.cat];
      if (G && G[4]) { if (!it.por) continue; t.kcal += G[0] * it.por; t.cho += G[1] * it.por; t.fat += G[2] * it.por; t.prot += G[3] * it.por; por[it.cat] = (por[it.cat] || 0) + +it.por; }
      else if (!bud) for (const k in t) t[k] += +it[k] || 0;
    }
  }
  return { t, por };
}
const offTxt = (a, T) => MK.filter(([k, , tol]) => +T[k] && Math.abs(a[k] / T[k] - 1) > tol).map(([k, l]) => { const d = Math.round(a[k] - T[k]); return `${l} ${d > 0 ? "+" : ""}${d}`; });
function planChecks(c, x, plans, add) {
  const today = ymd(), n = c.startDate ? weekInfo(c, today).n : 1, cur = phaseAt(c, today);
  const live = Object.keys(plans).filter((ph) => ph === cur || (c.stages || []).some((st) => st.phase === ph && +st.to >= n && +st.from - n <= 3));
  const ws = Object.keys(x.days || {}).sort().map((d) => weightCorr(x.days[d])).filter(Boolean), kgNow = ws.length ? ws.reduce((a, b) => a + b, 0) / ws.length : null;
  for (const ph of live) {
    const P = plans[ph], T = P.targets || {}, tag = `Plan de ${ph}`;
    if (!+T.kcal) continue;
    // 1) Pauta vs metas
    if (Object.values(P.pauta || {}).some((v) => +v)) { const o = offTxt(pautaMac(P.pauta, pautaExtras(P.menus)), T); if (o.length) add("y", `${tag}: la pauta no calza con las metas (${o.join(" · ")})`, "plan"); }
    else add("y", `${tag}: falta la pauta por porciones`, "plan");
    // 2) Cada opción vs su pauta (porciones) y vs las metas (macros)
    const difOpts = []; // v1.116.1: las opciones con porciones distintas van en UN solo aviso (antes uno por opción: al descartar uno aparecía el siguiente)
    for (const mn of P.menus || []) {
      const { t, por } = optTot(mn), pz = mn.leg && Object.values(P.pautaLeg || {}).some((v) => +v) ? P.pautaLeg : P.pauta || {};
      const dif = Object.keys({ ...pz, ...por }).filter((g) => GROUPS[g]?.[4] && Math.abs((por[g] || 0) - (+pz[g] || 0)) >= 0.5);
      const o = offTxt(t, T);
      if (o.length) add("y", `${tag} · ${mn.name || "opción"}: ${o.join(" · ")} vs las metas`, "plan");
      else if (dif.length) difOpts.push(mn.name || "opción");
    }
    if (difOpts.length) add("i", `${tag}: ${difOpts.length === 1 ? `la opción ${difOpts[0]} tiene` : `${difOpts.length} opciones tienen`} porciones distintas a la pauta${difOpts.length > 1 ? ` (${difOpts.slice(0, 4).join(", ")}${difOpts.length > 4 ? "…" : ""})` : ""}`, "plan");
    if ((P.menus || []).length && !(P.menus || []).some((m) => m.leg)) add("i", `${tag}: falta el día con legumbres`, "plan");
    // 3) Metas vs requerimiento de la etapa (mantención × (1 + %))
    const maint = +P.calc?.maint || +c.kcalMaint || null;
    if (maint) { const pct = P.calc?.pct !== "" && P.calc?.pct != null ? +P.calc.pct : PHASE_PCT[ph] ?? 0, req = Math.round(maint * (1 + pct / 100));
      if (Math.abs(T.kcal / req - 1) > 0.08) add("y", `${tag}: sus metas (${T.kcal} kcal) no calzan con el requerimiento de la etapa (${req} kcal = mantención ${maint} ${pct >= 0 ? "+" : ""}${pct} %)`, "plan"); }
    // 4) El peso cambió desde que se calcularon las metas
    const kg0 = +P.calc?.kg;
    if (kg0 && kgNow && Math.abs(kgNow - kg0) >= Math.max(2, kg0 * 0.03)) { const d = Math.round((kgNow - kg0) * 10) / 10;
      add("i", `${tag}: su peso ${d > 0 ? "subió" : "bajó"} ${Math.abs(d).toString().replace(".", ",")} kg desde que calculaste las metas (${kg0} → ${Math.round(kgNow * 10) / 10} kg)`, "plan"); } // dato, no pendiente (pedido de Joaquín)
  }
}
export function alertsFor(c, x) {
  const A = [], add = (lvl, t, tab = "datos", links) => A.push({ c: lvl, t, tab, ...(links ? { links } : {}) });
  if (c.paused) { add("i", `En pausa desde el ${fmtDate(c.paused.since)}${c.paused.note ? " · " + c.paused.note : ""}`, "resumen"); return splitWho(hideDismissed(c, A)); } // v1.72: asesoría en pausa
  const today = ymd();
  const active = !!(x.access?.ok || c.id === S.user?.uid || c.example); // ya usa la app
  // ---------- Configuración
  if (!c.service) add("r", "Falta definir el tipo de asesoría");
  if (!c.email && !c.example) add("y", "Falta su correo (lo necesita para crear su cuenta)");
  else if (!active) add("i", "Aún no tiene acceso a la app");
  if (active && !c.example && !x.onb?.done) add("i", "Aún no completa la bienvenida a la app");
  // v1.78.0: premio de la racha (90 días seguidos registrando = evaluación antropométrica gratis)
  for (const w of (x.prize?.wins || []).filter((w) => !w.done)) add("y", `🎁 Llegó a ${w.n} días de racha el ${fmtDate(w.date)}: coordina su evaluación antropométrica gratis`);
  if (!c.startDate) add("y", "Falta la fecha de inicio (define sus semanas)");
  else if (c.appFromFirstOpen && !c.firstOpen) add("i", "Aún no entra a la app: su primer día en la app será el día que entre");
  else if (appStart(c) > today) add("i", `${c.appFrom > c.startDate ? "Empieza a usar la app" : "Empieza"} el ${fmtDate(appStart(c))}`);
  const miss = [["sex", "sexo"], ["birth", "fecha de nacimiento"], ["height", "estatura"]].filter(([k]) => !c[k]).map(([, l]) => l);
  if (miss.length) add("y", "Faltan datos: " + miss.join(", "));
  if (c.service === "nutricion" && active && !x.routines.length) add("i", "Aún no arma sus rutinas en la app", "entrenos");
  if (trains(c)) {
    if (!x.routines.length) add("r", "Falta su plan de entrenamiento (rutinas)", "entrenos");
    else if (!isRotation(c) && !Object.values(c.schedule || {}).some(Boolean)) add("y", "Falta el calendario semanal: qué rutina toca cada día", "entrenos");
    const rv = reviewWindow(c, x.routines, x.sessions);
    if (rv?.open && !rv.done) { const pend = (rv.list || []).filter((x) => !x.done).map((x) => x.r.name); add(today === rv.w.last ? "r" : "y", `Revisa ${pend.length ? pend.join(", ") : "su rutina"} para la semana ${rv.next.n} (parte el ${fmtDate(rv.next.first)})`, "entrenos"); }
  }
  if (eats(c)) {
    const plans = c.plans && Object.keys(c.plans).length ? c.plans : null;
    if (!plans) {
      if (!c.kcal || !c.prot) add("r", "Faltan los objetivos de calorías y macros");
      if (!(c.menus || []).length && !c.plan?.pdfUrl && !c.planPdf) add("r", "Falta su plan de alimentación", "plan");
      else if (!(c.menus || []).length) add("y", "Su plan está solo en PDF: pásalo a la app", "plan");
      if (!c.pauta || !Object.keys(c.pauta).length) add("y", "Falta la pauta por porciones", "plan");
    } else if (c.startDate) {
      // Cada etapa del Timeline necesita su plan: aviso cuando la etapa ya corre o parte en ≤ 2 semanas
      const n = weekInfo(c, today).n, seen = new Set();
      for (const st of [...(c.stages || [])].sort((a, b) => a.from - b.from)) {
        if (+st.to < n || plans[st.phase] || seen.has(st.phase)) continue; seen.add(st.phase);
        const d = +st.from - n;
        if (d <= 0) add("r", `Falta el plan de alimentación de ${st.phase} (etapa actual)`, "plan");
        else if (d <= 2) add("y", `En ${d} semana${d === 1 ? "" : "s"} parte ${st.phase}: arma su plan de alimentación`, "plan");
      }
      for (const [ph, P] of Object.entries(plans)) if (!+P.targets?.kcal && (c.stages || []).some((st) => st.phase === ph && +st.to >= n)) add("y", `El plan de ${ph} no tiene metas de calorías y macros`, "plan");
    }
    if (plans) planChecks(c, x, plans, add);
  }
  if (c.service === "entrenamiento" && c.selfCalc === null && c.startDate) add("i", "Aún no calcula sus macros en su calculadora");
  if (!c.steps) add("y", "Falta la meta de pasos");
  // Planificación (etapas / bloque)
  const w = c.startDate ? weekInfo(c, today) : null;
  if (w && w.n >= 1) {
    const st = c.stages || [], lastTo = st.length ? Math.max(...st.map((s) => +s.to || 0)) : 0;
    if (!st.length) add("i", "Sin planificación por etapas", "etapas");
    else if (w.n > lastTo) add("r", `Su planificación terminó en la semana ${lastTo}: define la siguiente`, "etapas");
    else if (lastTo - w.n <= 1) add("y", `Su planificación termina en la semana ${lastTo}`, "etapas");
  }
  if (c.endDate) {
    const d = diffDays(c.endDate, today);
    if (d < 0) add("r", `Su servicio terminó el ${fmtDate(c.endDate)}`);
    else if (d <= 7) add("y", `Su servicio termina el ${fmtDate(c.endDate)} (${d} días)`);
  }
  // Cumpleaños (aviso el día antes y el mismo día) y pagos
  if (c.birth) { const md = c.birth.slice(5), tm = addDays(today, 1).slice(5); if (md === today.slice(5)) add("y", "🎂 Hoy está de cumpleaños"); else if (md === tm) add("y", "🎂 Mañana está de cumpleaños"); }
  if (c.payDate) { const ps = payState(c, today); if (ps === "vencido") add("r", `Pago vencido desde el ${fmtDate(c.payDate)}${c.payGrace ? ` (plazo hasta el ${fmtDate(c.payGrace)})` : ""}`); else if (ps === "hoy") add("i", "Hoy le toca pagar"); else if (ps === "pronto") add("i", `Le toca pagar el ${fmtDate(c.payDate)}`); else if (ps === "pospuesto") add("i", `Pago del ${fmtDate(c.payDate)} pospuesto hasta el ${fmtDate(c.payGrace)}`); } // pago próximo u hoy: dato (gris); solo el vencido pide que hagas algo
  // Pendientes anotados a mano ("!" al inicio = urgente)
  (c.todo || []).forEach((t) => { const u = t.startsWith("!"); add(u ? "r" : "y", u ? t.slice(1).trim() : t); });

  // v1.69: alerta de recuperación entre check-ins (solo patrones de varios días, nunca una mala noche)
  if (active) for (const t of recoveryFlags(x)) add("y", t, "checkins");
  // v1.69: molestias que marcó en sus entrenamientos ("Este ejercicio me molestó")
  for (const p of (x.pains || []).filter((p) => !p.seen)) add(p.level === "fuerte" ? "r" : "y", `Le molestó ${p.exName} (${fmtDate(p.date)}${p.level ? ", " + p.level : ""})${p.note ? ": " + p.note : ""}`, "entrenos");
  // Respuestas a tus videos de retroalimentación
  for (const r0_ of x.fbreplies || []) if (!r0_.seen && (r0_.rating || r0_.duda || r0_.falto || r0_.answers?.length)) {
    const n = +r0_.id.slice(1);
    // v1.68: "ninguna duda, todo bien" no es una duda (ni "nada" algo que faltó)
    const r = { ...r0_, duda: r0_.dudaYN === "no" || emptyAnswer(r0_.duda) ? "" : r0_.duda, falto: r0_.faltoYN === "no" || emptyAnswer(r0_.falto) ? "" : r0_.falto };
    if (r.answers?.length) add("r", `Respondió tus preguntas de la retro de la semana ${n}`, "checkins");
    else if (!r.rating && !r.duda && !r.falto) add("i", `Vio tu retro de la semana ${n}: sin dudas`, "checkins");
    else if (r.duda) add("r", `Tiene una duda sobre tu retro de la semana ${n}`, "checkins");
    else if (r.falto) add("y", `Sintió que faltó algo en tu retro de la semana ${n}`, "checkins");
    else if (r.rating <= 3) add("y", `Calificó tu retro de la semana ${n} con ${r.rating}/5`, "checkins");
    else add("i", `Calificó tu retro de la semana ${n} con ${r.rating}/5`, "checkins");
  }
  // ---------- Semana en curso
  if (w && w.n >= 1) {
    const answered = (key) => x.feedbacks.some((f) => f.id === key && (f.at || f.answered));
    const ci = Object.fromEntries(x.checkins.map((k) => [k.id, k]));
    const prev = weekInfo(c, addDays(w.first, -7));
    for (const k of [w.key, prev.n >= 1 ? prev.key : null]) if (k && ci[k] && !answered(k)) { add("r", `Check-in de la semana ${+k.slice(1)} sin responder`, "checkins"); if (ci[k].llamada === "Sí") add("r", `📞 Pide una llamada rápida${ci[k].llamadaDet ? ": " + ci[k].llamadaDet : ""}`, "checkins"); }
    const due = ciDueNow(c, today); // v1.120.1: se avisa desde el mismo día de check-in
    // v1.110.0 (Joaquín): si ya mandó el de una semana posterior, o pasó el plazo de 3 días, el atrasado ya no se pide
    const later = x.checkins.some((k) => +String(k.id).slice(1) > due.n);
    if (active && !c.checkinForm && due.n >= 1 && due.last >= appStart(c) && !ciSkip(c, due) && !ci[due.key] && !later && today <= ciDeadline(c, due)) add("y", due.hoy ? `Hoy le toca enviar el check-in de la semana ${due.n} (aún no lo envía)` : `No ha enviado el check-in de la semana ${due.n}`, "checkins");
    if (c.checkinForm && c.checkinDay != null && new Date().getDay() === +c.checkinDay) add("i", "Hoy le toca el check-in por formulario", "checkins");
    if (active && trains(c)) {
      const plan = weekPlan(c, x.routines, x.sessions);
      const late = plan.slots.filter((s) => s.status === "atrasado").length;
      if (late) add("y", `${late} entrenamiento${late > 1 ? "s" : ""} atrasado${late > 1 ? "s" : ""} esta semana`, "entrenos");
      if (plan.rotation) { // en rotación no hay "atrasados": se avisa si ya no alcanzan los días o si no respetó el descanso
        if (plan.missing) add("y", `Le ${plan.missing > 1 ? "faltan" : "falta"} ${plan.missing} entrenamiento${plan.missing > 1 ? "s" : ""} esta semana y ya no alcanzan los días con descanso`, "entrenos");
        const gap = (+c.rotation.minRest || 1) + 1, ds = [...new Set(x.sessions.filter((s) => s.status === "fin" && s.date >= addDays(w.first, -1) && s.date <= today).map((s) => s.date))].sort();
        const pairs = ds.slice(1).filter((d, i) => diffDays(d, ds[i]) < gap);
        if (pairs.length) add("y", gap === 2 ? `Entrenó 2 días seguidos (${pairs.map((d) => fmtDate(addDays(d, -1)) + " y " + fmtDate(d)).join("; ")})` : `Entrenó sin los ${gap - 1} días de descanso (${pairs.map((d) => fmtDate(d)).join(", ")})`, "entrenos");
      }
      const wk = x.sessions.filter((s) => s.status === "fin" && s.weekKey === w.key);
      if (wk.some((s) => s.survey?.articular === "si")) add("r", "Reportó molestia articular", "entrenos");
      if (wk.some((s) => s.exercises?.some((e) => e.tech === "peor" || e.sets?.some((y) => y.tech === "peor")))) add("y", "Técnica peor en algún ejercicio", "entrenos");
      // Retro por entrenamiento (v1.47): cada entrenamiento terminado espera tu comentario (o "sin comentarios")
      const done = new Set((x.sretros || []).map((r) => r.id)), from = [appStart(c), addDays(today, -21)].sort()[1];
      const sinRetro = x.sessions.filter((s) => s.status === "fin" && !s.imported && s.date >= from && !done.has(s.id)).sort((a, b) => (a.date < b.date ? -1 : 1));
      if (sinRetro.length) add(sinRetro.some((s) => diffDays(today, s.date) >= 3) ? "r" : "y", `Responde por WhatsApp ${sinRetro.length === 1 ? "su entrenamiento" : sinRetro.length + " entrenamientos"}: ${sinRetro.slice(0, 3).map((s) => `${s.routineName} (${fmtDate(s.date)})`).join(", ")}${sinRetro.length > 3 ? "…" : ""}`, `entrenos/${sinRetro[0].date}`, sinRetro.slice(0, 3).map((s) => [`${s.routineName} (${fmtDate(s.date)})`, s.date]));
    }
    if (active) {
      // Proporcional a lo que va de su semana: avisa si ya le faltan 2 o más días sin registrar comida, o menos de 3 de cada 7 pesajes
      const F = regSoFar(c, w, x.days, hasFood, today), W = regSoFar(c, w, x.days, (d) => d.weight, today);
      // Son datos de adherencia (el coach no puede "arreglarlos"): van en gris, no en amarillo
      if (eats(c) && F.n - F.k >= 2) add("i", `Registró comida ${F.k} de ${F.n} días de esta semana`, "comida");
      if (W.n >= 3 && W.k < Math.ceil((W.n * 3) / 7)) add("i", `Se pesó ${W.k} de ${W.n} días de esta semana`, "timeline");
    }
  }
  const order = { r: 0, y: 1, i: 2 };
  return splitWho(hideDismissed(c, A.sort((a, b) => order[a.c] - order[b.c])));
}
// v1.116.0 (Joaquín: "sepárame lo que tengo que hacer yo de lo que tienen que hacer ellos; yo no puedo pagar ni enviar el check-in por
// ellos"): lo que depende del CLIENTE sale de los pendientes (Hoy, campana, chips) y queda en A.cli → mitad derecha del puntito
// y la línea "Le toca a él/ella" de la ficha. La mitad izquierda y los pendientes son solo trabajo del coach.
const CLIENT_TASK = [/^Aún no completa la bienvenida/, /^Aún no entra a la app/, /^Aún no arma sus rutinas/, /^Aún no calcula sus macros/,
  /^Pago vencido/, /^Hoy le toca pagar/, /^Le toca pagar/, /^Pago del .* pospuesto/, /^No ha enviado el check-in/, /^Hoy le toca enviar el check-in/, /^Hoy le toca el check-in/,
  /entrenamientos? atrasados? esta semana/, /^Le falta?n? \d+ entrenamiento/, /^Registró comida/, /^Se pesó/, /^(Empieza a usar la app|Empieza) el/];
export const isClientTask = (t) => CLIENT_TASK.some((r) => r.test(t));
function splitWho(A) {
  const mine = A.filter((a) => !isClientTask(a.t)), cli = A.filter((a) => isClientTask(a.t));
  mine.cli = cli; mine.hidden = (A.hidden || []).filter((a) => !isClientTask(a.t)); return mine;
}
// v1.110.0 (Joaquín: "dame la opción de descartar pendientes"): los descartados (c.dismissed = [{t, at}]) no se muestran,
// pero quedan en A.hidden para poder restaurarlos. Si el texto del pendiente cambia (ej. otra semana), vuelve a salir.
function hideDismissed(c, A) {
  const dis = new Set((c.dismissed || []).map((d) => d.t)), out = A.filter((a) => !dis.has(a.t));
  out.hidden = A.filter((a) => dis.has(a.t)); return out;
}
export const levelOf = (A) => (A.some((a) => a.c === "r") ? "r" : A.some((a) => a.c === "y") ? "y" : "g");
export const checkinDayTxt = (c) => (c.checkinDay != null && c.checkinDay !== "" ? DAYS[+c.checkinDay] : "—");

// Recuperación (v1.69): sueño corto repetido, sueño bajo su propio promedio, energía baja en las últimas sesiones
export function recoveryFlags(x, today = ymd()) {
  const out = [], D = x.days28 || {}, h = (d) => sleepHours(D[d]?.sleep);
  const last4 = [0, 1, 2, 3].map((i) => h(addDays(today, -i))).filter((v) => v != null);
  if (last4.length >= 3 && last4.filter((v) => v < 6).length >= 3) out.push(`Durmió menos de 6 h en ${last4.filter((v) => v < 6).length} de sus últimas ${last4.length} noches registradas`);
  else {
    const rec = [...Array(7)].map((_, i) => h(addDays(today, -i))).filter((v) => v != null), base = [...Array(21)].map((_, i) => h(addDays(today, -7 - i))).filter((v) => v != null);
    const av = (a) => a.reduce((p, q) => p + q, 0) / a.length;
    if (rec.length >= 4 && base.length >= 7 && av(rec) <= av(base) - 1) out.push(`Esta semana duerme ${String(Math.round((av(base) - av(rec)) * 10) / 10).replace(".", ",")} h menos que su promedio de las 4 semanas anteriores`);
  }
  const fin = (x.sessions || []).filter((s) => s.status === "fin" && !s.imported && s.survey?.energia != null).sort((a, b) => (b.startedAt || 0) - (a.startedAt || 0)).slice(0, 3);
  if (fin.length === 3 && fin.every((s) => +s.survey.energia <= 2) && (Date.now() - (fin[0].startedAt || 0)) < 10 * 864e5) out.push("Energía baja (1–2 de 5) en sus 3 últimos entrenamientos");
  return out;
}
