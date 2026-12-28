import { LS } from "./util.js";
import { recoverDays } from "./journal.js";
// Arranque, inicio de sesión y navegación
import { CONFIG } from "./config.js";
import morphdom from "./vendor/morphdom.js";
import { db, DEMO } from "./db.js";
import { S, setRefresher, refresh, go } from "./state.js";
import { act, toast, closeSheet, $, actsSettled } from "./ui.js";
import { esc, ymd, addDays, parseYmd, weekKeyOf } from "./util.js";
const sha = async (t) => [...new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(t)))].map((b) => b.toString(16).padStart(2, "0")).join("");
const isCoachEmail = async (email) => !!email && (await sha(email.trim().toLowerCase())) === CONFIG.coachEmailHash;
import { clientView, clientTabs } from "./client.js";
// v1.127.0: el panel (≈ 600 KB de código) se carga solo si entra el coach: la app del cliente abre más rápido
let CO = null; const loadCoach = async () => (CO ||= await import("./coach.js"));

const root = document.getElementById("app");

// Tema claro / oscuro
const applyTheme = () => document.documentElement.dataset.theme = LS.get("theme") || "dark";
applyTheme();
act("theme", (el) => { LS.set("theme", el.dataset.v); applyTheme(); refresh(); });

// Indicador de conexión
function netBadge() {
  const b = $("#net"); if (!b) return;
  b.hidden = navigator.onLine; b.textContent = "Estás sin conexión · puedes seguir registrando: tus datos se guardan en el celular y se sincronizan cuando vuelva la señal";
}
addEventListener("online", async () => {
  netBadge(); toast("Conexión recuperada · sincronizando…");
  try { await Promise.race([db.whenSynced(), new Promise((_, r) => setTimeout(r, 20000))]); toast("✓ Tus datos se sincronizaron", 3000); } catch {}
});
addEventListener("offline", () => { netBadge(); toast("Sin conexión · tus registros quedan guardados", 3000); });

// ---------------------------------------------------------- LOGIN
function loginView(msg = "") {
  root.className = "login";
  if (DEMO) {
    root.innerHTML = `<div class="login-box">
      <img class="logo-img" src="icons/logo.png?v=ima2" alt="IMA"><p class="muted">Modo demo: los datos se guardan solo en este navegador.</p>
      <button class="btn primary big" data-a="demoIn" data-uid="cli-demo">Entrar como cliente (celular)</button>
      <button class="btn big" data-a="demoIn" data-uid="coach-demo">Entrar como coach (escritorio)</button>
      <button class="btn ghost small" data-a="demoReset">Reiniciar datos de ejemplo</button><p class="ver">v${CONFIG.appVersion}</p></div>`;
    return;
  }
  root.innerHTML = `<form class="login-box" id="loginF">
    <img class="logo-img" src="icons/logo.png?v=ima2" alt="IMA">
    ${msg ? `<p class="err">${esc(msg)}</p>` : ""}
    <label>Correo<input name="email" type="email" autocomplete="username email" required value="${esc(LS.get("lastEmail") || "")}"></label>
    <label>Contraseña<input name="pass" type="password" autocomplete="current-password" required minlength="6"></label>
    <label class="chkrow"><input type="checkbox" name="remember" ${LS.get("lastEmail") !== null || LS.get("rememberEmail") !== "0" ? "checked" : ""}> Recordar mi correo</label>
    <button class="btn primary big">Entrar</button>
    <button type="button" class="btn ghost small" data-a="forgot">Olvidé mi contraseña</button>
    <div class="login-sep"><span>¿Primera vez?</span></div>
    <button type="button" class="btn big" data-a="signupView">Crear mi cuenta</button><p class="ver">v${CONFIG.appVersion}</p></form>`;
  $("#loginF").onsubmit = async (e) => {
    e.preventDefault(); const f = new FormData(e.target), email = f.get("email").trim();
    LS.set("keep", "1"); // v1.78.1: se quitó "Mantener sesión iniciada": la sesión siempre queda guardada
    if (f.get("remember")) { LS.set("lastEmail", email); LS.set("rememberEmail", "1"); } else { try { localStorage.removeItem("lastEmail"); } catch {} LS.set("rememberEmail", "0"); }
    try { await db.signIn(email, f.get("pass")); }
    catch (err) { loginView(navigator.onLine ? "Correo o contraseña incorrectos" : "Necesitas conexión para iniciar sesión la primera vez"); }
  };
}
// Primera vez: el cliente crea su contraseña con el correo que le dio a su coach.
// Solo puede entrar cuando el coach le dio acceso (y después de verificar su correo).
function signupView(msg = "") {
  root.className = "login";
  root.innerHTML = `<form class="login-box" id="signF">
    <img class="logo-img" src="icons/logo.png?v=ima2" alt="IMA"><h3>Crear mi cuenta</h3>
    <p class="muted small">Usa el <b>mismo correo que le diste a tu coach</b>. Te enviaremos un correo para verificarlo.</p>
    ${msg ? `<p class="err">${esc(msg)}</p>` : ""}
    <label>Correo<input name="email" type="email" autocomplete="username email" required></label>
    <label>Crea tu contraseña<input name="pass" type="password" autocomplete="new-password" required minlength="6"></label>
    <label>Repite la contraseña<input name="pass2" type="password" autocomplete="new-password" required minlength="6"></label>
    <button class="btn primary big">Crear cuenta</button>
    <button type="button" class="btn ghost small" data-a="loginBack">Ya tengo cuenta · Entrar</button></form>`;
  $("#signF").onsubmit = async (e) => {
    e.preventDefault(); const f = new FormData(e.target), email = f.get("email").trim().toLowerCase();
    if (f.get("pass") !== f.get("pass2")) return signupView("Las contraseñas no coinciden");
    try { LS.set("lastEmail", email); await db.signUp(email, f.get("pass")); }
    catch (err) { signupView(err.code === "auth/email-already-in-use" ? "Ese correo ya tiene cuenta: vuelve atrás y entra con tu contraseña (o usa “Olvidé mi contraseña”)" : err.code === "auth/weak-password" ? "La contraseña debe tener al menos 6 caracteres" : navigator.onLine ? "No se pudo crear la cuenta" : "Necesitas conexión para crear tu cuenta"); }
  };
}
act("signupView", () => signupView());
act("loginBack", () => loginView());
// Pantalla de espera: falta verificar el correo o que el coach dé acceso
function waitView(kind) {
  root.className = "login";
  const em = esc(S.user?.email || "");
  root.innerHTML = `<div class="login-box"><img class="logo-img" src="icons/logo.png?v=ima2" alt="IMA">
    ${kind === "verify" ? `<h3>Verifica tu correo</h3><p>Te enviamos un correo a <b>${em}</b>. Ábrelo y toca el enlace para confirmar que es tuyo (revisa también Spam o Promociones).</p>
      <button class="btn primary big" data-a="recheck">Ya lo verifiqué</button><button class="btn ghost small" data-a="resendVerify">Reenviar correo</button>`
    : `<h3>Tu cuenta está creada ✓</h3><p>Tu coach todavía no activa tu acceso para <b>${em}</b>. Avísale por WhatsApp y vuelve a entrar cuando te confirme.</p>
      <button class="btn primary big" data-a="recheck">Ya me dio acceso</button>`}
    <button class="btn ghost small" data-a="logout">Salir</button><p class="ver">v${CONFIG.appVersion}</p></div>`;
}
act("recheck", async () => { try { await db.reloadUser(); } catch {} onUser(db.user); });
act("resendVerify", async () => { try { await db.sendVerify(); toast("Te reenviamos el correo"); } catch { toast("Espera unos minutos antes de pedir otro"); } });
act("demoIn", (el) => db.signIn(el.dataset.uid));
act("demoReset", async () => { await db.resetData(); location.reload(); });
act("forgot", async () => {
  const email = $("#loginF [name=email]").value.trim(); if (!email) return toast("Escribe tu correo primero");
  try { await db.resetPass(email); toast("Te enviamos un correo para cambiar la contraseña"); } catch { toast("No se pudo enviar el correo"); }
});
act("logout", async () => { S.viewAs = null; await db.signOut(); try { ["driveTok", "driveOk", "driveHint", "lastRoute"].forEach((k) => localStorage.removeItem(k)); } catch {} location.hash = ""; });

// El coach también puede usar la app como cliente (su propio registro)
async function enterClient() {
  const id = S.user.uid;
  let c = await db.get("clients/" + id);
  // v1.78.3: db.get devuelve null también cuando NO PUDO LEER (sin señal, recién iniciada la sesión). Antes eso se tomaba como
  // "no existe" y se escribía una ficha nueva encima de la de Joaquín (4-dic: inicio = hoy, sin días de entrenamiento, plan de ejemplo).
  // Ahora solo se crea si el servidor confirma que no existe.
  if (!c) {
    let ex; try { ex = await db.exists("clients/" + id); } catch { return toast("No se pudo abrir tu registro (¿sin señal?). Intenta de nuevo en un momento", 4000); }
    if (ex) { db.forget?.("clients/" + id); c = await db.get("clients/" + id); if (!c) return toast("No se pudo abrir tu registro. Intenta de nuevo", 4000); }
  }
  if (!c) { c = { name: "Joaquín Rojas", email: S.user.email || "", startDate: ymd(), kcal: 2400, cho: 280, fat: 70, prot: 160, steps: 9000, water: 2800, sleep: 8, phase: "Mantención", schedule: {} }; await db.set("clients/" + id, c); }
  // Primera vez: carga su rutina inicial (IMA) y el calendario semanal
  if (!c.seeded && !(await db.list(`clients/${id}/routines`)).length) {
    const { jrRoutines } = await import("./seed-jr.js");
    const { routines, schedule, lib } = jrRoutines();
    for (const [rid, r] of Object.entries(routines)) await db.set(`clients/${id}/routines/${rid}`, r);
    c = { ...c, schedule, rest: c.rest || 180, startDate: c.startDate && c.startDate <= ymd() ? c.startDate : ymd() };
    c.seeded = true;
    await db.set("clients/" + id, { schedule, rest: c.rest, startDate: c.startDate, seeded: true });
    const cur = (await db.get("library/exercises"))?.items || [];
    if (!cur.length) await db.set("library/exercises", { items: lib }, false);
    toast("Tu rutina quedó cargada ✓");
  }
  // v1.78.3: reparación única de lo que borró ese error el 4-dic: días de entrenamiento (según qué rutina hizo cada día de la
  // semana en sus últimas sesiones), inicio de la semana 1 (el lunes de su primera sesión) y la semana de las sesiones desde el 30-nov.
  if (!c.fix1204 && c.startDate === "2026-12-04" && !Object.keys(c.schedule || {}).length) {
    const [ss, rr] = await Promise.all([db.list(`clients/${id}/sessions`), db.list(`clients/${id}/routines`)]), rids = new Set(rr.map((r) => r.id));
    const fin = ss.filter((x) => x.status === "fin" && x.date && rids.has(x.routineId)).sort((a, b) => a.date.localeCompare(b.date));
    const schedule = {}; for (const x of fin.filter((x) => x.date >= addDays(ymd(), -21))) schedule[parseYmd(x.date).getDay()] = x.routineId;
    const first = fin[0]?.date || ss.map((x) => x.date).filter(Boolean).sort()[0];
    const startDate = first ? addDays(first, -((parseYmd(first).getDay() + 6) % 7)) : c.startDate; // lunes de esa semana
    c = { ...c, schedule, startDate, fix1204: true };
    db.set("clients/" + id, { schedule, startDate, fix1204: true });
    for (const x of ss.filter((x) => x.date >= "2026-11-30")) { const k = weekKeyOf(c, x.date); if (x.weekKey !== k) db.set(`clients/${id}/sessions/${x.id}`, { weekKey: k }); }
    toast("Recuperé tus días de entrenamiento y tu semana 1 ✓ Revísalos en Datos", 5000);
  }
  // Objetivos pedidos por Joaquín (16-nov-2026): P 120 · C 380 · G 60 · 10.000 pasos
  if (!c.goals1611) { c = { ...c, prot: 120, cho: 380, fat: 60, kcal: 120 * 4 + 380 * 4 + 60 * 9, steps: 10000, goals1611: true }; db.set("clients/" + id, { prot: 120, cho: 380, fat: 60, kcal: c.kcal, steps: 10000, goals1611: true }); }
  // Plan de ejemplo con 4 alternativas (19-nov-2026), solo si aún no tiene opciones: para ver cómo se ve "Mi plan"
  if (!c.menus?.length && !c.planDemo1911) {
    const { jrPlan } = await import("./seed-plan.js"), { menus, pauta } = jrPlan();
    c = { ...c, menus, pauta: c.pauta && Object.keys(c.pauta).length ? c.pauta : pauta, planDemo1911: true };
    db.set("clients/" + id, { menus, pauta: c.pauta, planDemo1911: true });
  }
  // 20-nov: la opción "Con legumbres" del plan de ejemplo se compara con la pauta del día con legumbres
  if (c.planDemo1911 && !c.planLeg2011) {
    const { JR_PAUTA_LEG } = await import("./seed-plan.js");
    const menus = (c.menus || []).map((m) => (m.id === "jr-ej-3" ? { ...m, leg: true } : m));
    c = { ...c, menus, pautaLeg: c.pautaLeg || JR_PAUTA_LEG, planLeg2011: true };
    db.set("clients/" + id, { menus, pautaLeg: c.pautaLeg, planLeg2011: true });
  }
  S.viewAs = "client"; S.cid = id; S.raw = c; LS.set("viewAs", "client");
  db.watch("clients/" + id, (x) => { if (x && S.cid === id) S.raw = x; });
  if (!location.hash) location.hash = resumeHash(id); else if (location.hash.startsWith("#coach")) location.hash = "inicio";
  render();
}
act("asClient", () => { S.preview = null; enterClient(); });
// Ver la app tal como la ve un cliente (no guarda nada en tu celular ni activa sus avisos)
export async function previewClient(cid) {
  const c = await db.get("clients/" + cid); if (!c) return toast("No se encontró el cliente");
  S.viewAs = "client"; S.preview = { cid, name: c.name || "Cliente" }; S.cid = cid; S.raw = c; S.date = ymd();
  db.watch("clients/" + cid, (x) => { if (x && S.cid === cid) S.raw = x; });
  location.hash = "inicio"; render();
}
act("previewClient", (el) => previewClient(el.dataset.id));
act("asCoach", () => { const back = S.preview ? `coach/c/${S.preview.cid}/resumen` : "coach"; S.viewAs = null; S.preview = null; LS.set("viewAs", "coach"); location.hash = back; });

// ---------------------------------------------------------- ÚLTIMA VEZ QUE ABRIÓ LA APP
// Solo clientes reales (no el coach ni la vista previa). Se guarda al abrir y cada vez que vuelve a la app
// (como máximo una vez cada 3 min). Sin señal queda en cola con la hora real y se sube al volver.
let openCid = null;
function markOpen(cid, every = 3 * 60 * 1000) {
  openCid = cid;
  if (S.role !== "client" || S.preview || DEMO) return;
  const k = "openAt:" + cid, last = +(LS.get(k) || 0);
  if (Date.now() - last < every) return;
  LS.set(k, String(Date.now()));
  const pr = { at: Date.now(), ver: CONFIG.appVersion, ua: /iPhone|iPad/.test(navigator.userAgent) ? "iPhone" : /Android/.test(navigator.userAgent) ? "Android" : "Otro" };
  // v1.87.0: primer día que abre la app (se guarda una sola vez; el coach lo usa como su primer día en la app si así lo marcó)
  const fk = "firstOpen:" + cid;
  if (!LS.get(fk)) { LS.set(fk, ymd()); db.get(`clients/${cid}/settings/presence`).then((p) => { if (p?.first) LS.set(fk, p.first); else db.set(`clients/${cid}/settings/presence`, { first: ymd() }); }).catch(() => {}); }
  db.set(`clients/${cid}/settings/presence`, pr);
}
document.addEventListener("visibilitychange", () => { if (!document.hidden && openCid && S.role === "client") markOpen(openCid); });
// v1.105 (Joaquín: "la hora de última vez no se actualiza seguido"): también cuenta como "en la app" cada registro que guarda
// (como máximo 1 vez por minuto) y tenerla abierta en pantalla (cada 3 min). Antes solo al abrirla o volver a ella.
db.onWrite = (path) => {
  if (S.role === "coach") { const id = (path.match(/^clients\/([^/]+)/) || [])[1]; if (id) window.dispatchEvent(new CustomEvent("ima-alerts", { detail: id })); return; } // lo que guardas en el panel actualiza los pendientes de ese cliente
  if (S.role === "client" && openCid && !S.preview && path.startsWith(`clients/${openCid}/`) && !path.endsWith("/settings/presence")) markOpen(openCid, 60 * 1000);
};
setInterval(() => { if (!document.hidden && openCid && S.role === "client") markOpen(openCid); }, 3 * 60 * 1000 + 5000);

// v1.134 (caso real): si el celular cerraba la app en pleno entrenamiento, al volver partía en el inicio. Se recuerda dónde estaba
// el cliente y al abrir de nuevo vuelve ahí (entrenamiento: hasta 4 horas; comida: hasta 15 minutos).
const keepRoute = () => { if (S.cid && !S.preview && root.classList.contains("client")) LS.set("lastRoute", JSON.stringify({ cid: S.cid, h: location.hash, t: Date.now() })); };
document.addEventListener("visibilitychange", () => { if (document.hidden) keepRoute(); });
// v1.135.1: repone lo anotado en el día que no haya llegado al servidor (al abrir, al volver y al recuperar la señal)
addEventListener("ima-toast", (e) => toast(e.detail, 7000));
const recover = () => { if (!document.hidden && S.cid && !S.preview && root.classList.contains("client")) recoverDays(S.cid).then((n) => n && render()); };
document.addEventListener("visibilitychange", () => setTimeout(recover, 2500));
addEventListener("online", () => setTimeout(recover, 3000));
setTimeout(recover, 6000); setInterval(recover, 5 * 60e3);
function resumeHash(cid) {
  try {
    const x = JSON.parse(LS.get("lastRoute") || "{}"), age = Date.now() - x.t;
    if (x.cid === cid && ((/^#sesion\//.test(x.h) && age < 4 * 3600e3) || (x.h === "#comida" && age < 15 * 60e3))) return x.h.slice(1);
  } catch {}
  return "inicio";
}

// ---------------------------------------------------------- AUTH
export async function onUser(u) {
  S.user = u;
  if (!u) { S.role = null; return loginView(); }
  const isCoach = DEMO ? u.uid === "coach-demo" : await isCoachEmail(u.email);
  S.role = isCoach ? "coach" : "client";
  if (isCoach) { if (!DEMO) await Promise.race([db.startCoach().catch((e) => console.warn("startCoach", e)), new Promise((r) => setTimeout(r, 5000))]); await loadCoach(); }
  if (isCoach) {
    db.set("users/" + u.uid, { role: "coach", email: u.email, name: "Coach" });
    try { const lost = localStorage.getItem("lostSess"); if (lost) { localStorage.removeItem("lostSess"); db.set("users/" + u.uid, { lostSessions: { [Date.now()]: JSON.parse(lost) } }); } } catch {} // v1.90.2: sesión perdida sin tocar "Cerrar sesión"
  }
  else {
    // Cliente: su ficha se busca por su correo en "access" (la creó el coach antes de que tuviera cuenta)
    let cid = null;
    if (DEMO) cid = u.uid;
    else {
      const own = await db.get("clients/" + u.uid).catch(() => null); // clientes creados con el sistema antiguo
      if (own) cid = u.uid;
      else {
        if (!u.emailVerified) return waitView("verify");
        await db.freshToken().catch(() => {});
        const acc = await db.get("access/" + u.email.trim().toLowerCase()).catch(() => null);
        if (!acc?.ok || !acc.cid) return waitView("access");
        cid = acc.cid;
      }
    }
    S.cid = cid;
    S.raw = (await db.get("clients/" + cid)) || {}; S.client = S.raw;
    db.watch("clients/" + cid, (c) => { if (c && S.cid === cid) { S.raw = c; } });
    markOpen(cid);
  }
  if (isCoach && LS.get("viewAs") === "client" && !location.hash.startsWith("#coach")) return enterClient();
  const coachHash = location.hash.startsWith("#coach");
  if (!location.hash || isCoach !== coachHash) location.hash = isCoach ? "coach" : !location.hash ? resumeHash(S.cid) : "inicio";
  render();
}

// ---------------------------------------------------------- RENDER
let rendering = false, pending = false;
let BG = false; // ¿el redibujo llegó solo (datos nuevos del servidor) y no por algo que tocaste?
// v1.54: re-dibujo por diferencias (morphdom) en vez de reemplazar todo el HTML: solo cambia lo que cambió.
// Se mantienen el scroll, el campo donde estás escribiendo, los audios/videos que suenan y las imágenes ya cargadas.
let painted = false;
let PAINT_SAME = false, LAST_VK = ""; // ¿se está redibujando la MISMA pantalla (mismo cliente y pestaña)?
function paint(html) {
  if (!painted || root.classList.contains("login") || !root.firstElementChild) { root.innerHTML = html; painted = true; return; }
  const next = document.createElement(root.tagName); next.innerHTML = html;
  morphdom(root, next, {
    childrenOnly: true,
    getNodeKey: (n) => (n.nodeType === 1 ? n.id || n.dataset?.mid || undefined : undefined),
    onBeforeElUpdated: (from, to) => {
      // v1.105.3: un desplegable (<details>) queda como lo dejaste: abierto o cerrado. Desde v1.105 el panel se redibuja solo (pendientes
      // en vivo) y eso cerraba "Preparación" y otros desplegables a los segundos de abrirlos.
      if (from.tagName === "DETAILS" && from.open !== to.hasAttribute("open")) { if (from.open) to.setAttribute("open", ""); else to.removeAttribute("open"); }
      // v1.116.3: "igual" compara el HTML, no lo escrito en los campos. Al cambiar de cliente/pantalla los campos SIEMPRE se reemplazan.
      if (from.isEqualNode(to) && (PAINT_SAME || !(/^(INPUT|TEXTAREA|SELECT)$/.test(from.tagName) || from.querySelector?.("input,textarea,select")))) return false;
      // v1.107.0 (Joaquín: "se me borró lo que había anotado"): en el panel, un campo que editaste y aún no se guarda no se pisa al
      // redibujar (pendientes en vivo), mientras lo guardado en el servidor no haya cambiado. Antes solo se protegía el campo con el cursor.
      // v1.116.3 (15-dic, fichas mezcladas): SOLO en la misma pantalla del mismo cliente. Antes también al pasar a OTRO cliente: el
      // pendiente o pago que escribiste en un cliente quedaba en el formulario de otro y se guardaba en su ficha al cambiar algo.
      // v1.127.0: también en la app del cliente, pero solo cuando el redibujo llega solo (ej. estaba anotando su sueño y entraban datos nuevos).
      if (PAINT_SAME && (BG || root.classList.contains("coach")) && /^(INPUT|TEXTAREA)$/.test(from.tagName) && !/^(checkbox|radio|file|range|button|submit|hidden)$/.test(from.type) && from.value !== from.defaultValue) {
        const sameField = from.id ? from.id === to.id : ["rid", "k", "j", "f", "aChange", "aInput"].every((k) => from.dataset[k] === to.dataset[k]);
        const toDefault = to.tagName === "TEXTAREA" ? to.textContent : to.getAttribute("value") || "";
        if (sameField && toDefault === from.defaultValue) return false;
      }
      if ((from.tagName === "AUDIO" || from.tagName === "VIDEO") && !from.paused && from.getAttribute("src") === to.getAttribute("src")) return false;
      // El campo donde se escribe no se toca… salvo que ahora sea otro campo (otra rutina u otro dato): ahí se actualiza (v1.68)
      if (PAINT_SAME && from === document.activeElement && /^(INPUT|TEXTAREA|SELECT)$/.test(from.tagName) && from.type !== "checkbox" && from.type !== "radio") {
        const same = ["rid", "k", "j", "f", "aChange", "aInput"].every((k) => from.dataset[k] === to.dataset[k]);
        if (same) return false;
        from.blur();
      }
      return true;
    }
  });
}
async function render() {
  if (!S.user) return;
  if (rendering) { pending = true; return; }
  rendering = true;
  try {
    await actsSettled(); // v1.116.3: no cambiar de cliente mientras una acción del anterior sigue guardando
    S.route = (location.hash.slice(1) || "").split("/");
    const sameRoute = root.dataset.route === location.hash; let scrollY = 0;
    if (S.role === "coach" && location.hash.startsWith("#coach")) S.viewAs = null;
    if (S.role === "coach" && S.viewAs !== "client") {
      root.className = "coach";
      const html = CO.decorateCoach(await CO.coachView()); scrollY = window.scrollY; { const vk = location.hash + "|" + (window.IMA_VIEW_KEY || ""); PAINT_SAME = sameRoute && root.dataset.route === location.hash && vk === LAST_VK; LAST_VK = vk; } // v1.116.1: la posición se toma JUSTO antes de pintar (no antes de cargar)
      paint(`<div id="net" class="net" hidden></div>${html}`);
    } else {
      root.className = "client";
      const main = await clientView(); scrollY = window.scrollY; { const vk = location.hash + "|" + (window.IMA_VIEW_KEY || ""); PAINT_SAME = sameRoute && root.dataset.route === location.hash && vk === LAST_VK; LAST_VK = vk; }
      paint(`<div id="net" class="net" hidden></div>${S.preview ? `<div class="pvbar"><span>Viendo como <b>${esc(S.preview.name)}</b> · lo que toques se guarda en su cuenta</span><span class="row gap"><button class="btn tiny" data-a="recFree" title="Graba la pantalla mostrándole la app (con tu cara) y mándaselo">🎥 Grabar</button><button class="btn tiny" data-a="asCoach">Volver al panel</button></span></div>` : ""}<main class="cmain">${main}<p class="ver">${esc(CONFIG.appName)} · v${CONFIG.appVersion}</p></main>${clientTabs()}`);
    }
    if (!sameRoute) root.querySelector(".cmain, .cpanel")?.classList.add("enter");
    root.dataset.route = location.hash;
    keepRoute();
    netBadge();
    // v1.116.1 (Joaquín: "la pantalla se mueve sola mientras me deslizo"): antes se guardaba la posición al EMPEZAR a cargar y se volvía
    // a ella al terminar, aunque ya te hubieras movido. Ahora solo se corrige si el redibujo la cambió.
    if (sameRoute) { if (Math.abs(window.scrollY - scrollY) > 1) window.scrollTo(0, scrollY); } else window.scrollTo(0, 0);
    document.dispatchEvent(new Event("rendered"));
  } catch (e) { console.error(e); root.innerHTML = `<div class="pad"><p class="err">Ocurrió un error: ${esc(e.message)}</p><button class="btn" data-a="logout">Salir</button></div>`; }
  rendering = false;
  BG = false;
  if (pending) { pending = false; render(); }
}
setRefresher(render);
// v1.105: si el servidor trajo algo nuevo de un cliente, el panel recalcula al tiro los pendientes de ESE cliente (antes quedaban viejos hasta recargar)
db.onStale = (keys = []) => {
  if (S.role === "coach") { const ids = new Set(keys.map((k) => (k.match(/^[dc]:clients\/([^/]+)\//) || [])[1]).filter(Boolean)); for (const id of ids) window.dispatchEvent(new CustomEvent("ima-alerts", { detail: id })); }
  if (!document.querySelector(".sheet-bg") && !document.activeElement?.matches?.("input,textarea,select") && !document.body.classList.contains("rec-on")) renderWhenStill();
};
// v1.116.1: los redibujos que llegan solos (datos nuevos del servidor) esperan a que dejes de deslizarte
let LAST_MOVE = 0, RWS = null;
["scroll", "wheel", "touchmove", "touchstart"].forEach((ev) => window.addEventListener(ev, () => (LAST_MOVE = Date.now()), { passive: true }));
window.imaMoving = () => Date.now() - LAST_MOVE < 1500;
function renderWhenStill() { clearTimeout(RWS); if (window.imaMoving()) RWS = setTimeout(renderWhenStill, 800); else { if (!rendering) BG = true; render(); } }
// v1.127.0 · CAMBIO DE DÍA. Si la app quedaba abierta de un día para otro seguía en el día anterior y se anotaba ahí. Al volver a la
// app (o al minuto, si está a la vista sin usarse) pasa sola al día nuevo; si estás usándola justo a medianoche se queda donde estás
// y avisa arriba "Estás registrando el …", para no cortarte lo que anotas.
let DAY0 = ymd(), LAST_USE = Date.now();
["pointerdown", "keydown"].forEach((ev) => addEventListener(ev, () => (LAST_USE = Date.now()), { passive: true, capture: true }));
function dayTick(back) {
  const t = ymd(); if (t === DAY0 || document.hidden) return;
  const busy = document.querySelector(".sheet-bg") || document.activeElement?.matches?.("input,textarea,select") || document.body.classList.contains("rec-on");
  if (busy) return; // se reintenta en el próximo minuto
  const was = DAY0; DAY0 = t; if (S.date === was && (back || Date.now() - LAST_USE > 5 * 60e3)) S.date = t;
  if (S.user) render();
}
document.addEventListener("visibilitychange", () => { if (!document.hidden) dayTick(true); });
addEventListener("pageshow", () => dayTick(true));
setInterval(() => dayTick(false), 60 * 1000);
// v1.127.0 · LO QUE ESTÁS ESCRIBIENDO. Un campo se guarda al salir de él; si cerrabas la app o la pestaña con el cursor adentro (ej.
// las reps de la última serie), ese dato se perdía. Al ocultarse la app se guarda como si hubieras salido del campo.
let FV = null; addEventListener("focusin", (e) => (FV = e.target?.matches?.("input,textarea") ? { el: e.target, v: e.target.value } : null));
const saveTyping = () => {
  const el = document.activeElement; if (!el?.matches?.("input,textarea") || /^(checkbox|radio|file)$/.test(el.type) || FV?.el !== el || FV.v === el.value || !el.closest("[data-a-change]")) return;
  FV.v = el.value; el.dispatchEvent(new Event("change", { bubbles: true }));
};
document.addEventListener("visibilitychange", () => { if (document.hidden) saveTyping(); });
addEventListener("pagehide", saveTyping);
// v1.107.0 (Joaquín: "me movía dentro del panel y me llevaba a otro lado mientras grababa la retro"): mientras grabas no se puede salir
// de la ficha del cliente (sí moverse entre sus pestañas). Un gesto de "atrás" del navegador o del trackpad queda anulado.
let REC_BASE = null;
addEventListener("hashchange", () => {
  const recOn = document.body.classList.contains("rec-on");
  if (!recOn) REC_BASE = null;
  else {
    if (!REC_BASE) { const m = (root.dataset.route || "").match(/^#coach\/c\/[^/]+/); REC_BASE = m ? m[0] : root.dataset.route || ""; }
    if (REC_BASE && !location.hash.startsWith(REC_BASE)) { history.replaceState(null, "", root.dataset.route || REC_BASE); toast("Estás grabando: termina la grabación para salir de este cliente"); return; }
  }
  if (document.querySelector(".sheet-bg")) closeSheet(); render();
});

// ---------------------------------------------------------- BOOT
(async () => {
  try {
    await db.init();
    if (DEMO) await db.restore();
    db.onAuth(onUser);
  } catch (e) {
    console.error(e);
    root.innerHTML = `<div class="pad"><p class="err">No se pudo iniciar la app. Si es la primera vez, necesitas conexión.</p><p class="small muted">${esc(e.message)}</p></div>`;
  }
  if ("serviceWorker" in navigator && location.protocol === "https:") registerSW();
})();

// ---------------------------------------------------------- ACTUALIZACIONES
function registerSW() {
  let reg = null, updating = false;
  const reload = () => location.reload();
  navigator.serviceWorker.addEventListener("controllerchange", () => { if (updating && !document.body.classList.contains("rec-on")) reload(); });
  const recOn = () => document.body.classList.contains("rec-on"); // v1.90.0: nunca recargar en medio de una grabación
  const update = async () => {
    if (updating) return;
    if (recOn()) return toast("Termina la grabación primero; después actualizas", 4000);
    updating = true;
    try { sessionStorage.setItem("justUpdated", "1"); } catch {}
    const btn = document.querySelector("#upd button"); if (btn) btn.textContent = "Actualizando…";
    try { (reg?.waiting || reg?.installing)?.postMessage("skip"); } catch {}
    // Respaldo: si en 1,5 s no se activó, se reinstala desde cero (la app siempre baja el código nuevo con conexión)
    setTimeout(async () => { try { await reg?.unregister(); } catch {} reload(); }, 1500);
  };
  const ask = () => {
    try { if (sessionStorage.getItem("justUpdated")) return; } catch {}
    if (document.getElementById("upd")) return;
    if (recOn()) return setTimeout(ask, 30000); // el aviso espera a que termines de grabar
    const d = document.createElement("div");
    d.id = "upd"; d.className = "upd";
    d.innerHTML = `<span><b>Nueva versión disponible</b><small>Toca para actualizar la app</small></span><button class="btn small">Actualizar</button>`;
    d.addEventListener("click", update);
    document.body.appendChild(d);
  };
  try { setTimeout(() => sessionStorage.removeItem("justUpdated"), 10000); } catch {}
  navigator.serviceWorker.register("sw.js", { updateViaCache: "none" }).then((r) => {
    reg = r;
    if (r.waiting && navigator.serviceWorker.controller) ask();
    r.addEventListener("updatefound", () => {
      const w = r.installing;
      w?.addEventListener("statechange", () => { if (w.state === "installed" && navigator.serviceWorker.controller) ask(); });
    });
    const check = () => r.update().catch(() => {});
    document.addEventListener("visibilitychange", () => { if (!document.hidden) check(); });
    setInterval(check, 15 * 60 * 1000);
  }).catch(() => {});
}

// Guardados rechazados por el servidor (permiso, tamaño…): se muestran en vez de perderse en silencio
window.addEventListener("ima-write-error", (e) => {
  const { path, code, msg } = e.detail || {}, what = /\/photos\//.test(path) ? "la foto" : "un cambio";
  toast(code === "permission-denied" ? `No se pudo guardar ${what}: sin permiso. Avísale a tu coach.` : /size|exceeds|too large/i.test(msg) ? `No se pudo guardar ${what}: es demasiado grande.` : `No se pudo guardar ${what} (${code || "error"}). Intenta de nuevo.`, 6000);
});
// v1.78.4: protección de datos (db.js → blocked): un cambio que podía borrar datos no se guardó porque antes no se pudo leer
let blkAt = 0;
window.addEventListener("ima-blocked", () => { if (Date.now() - blkAt < 4000) return; blkAt = Date.now(); toast("Sin conexión: este cambio no se guardó para no borrar datos. Inténtalo de nuevo con señal.", 5000); });
