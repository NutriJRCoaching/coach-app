// Grabador de retroalimentación tipo Loom: graba esta pestaña (o la pantalla) con la cara del coach en una burbuja,
// transcribe en vivo lo que dice (reconocimiento de voz de Chrome, gratis) y sube el video a su Google Drive.
import { CONFIG } from "./config.js";
import { act, toast, $, confirmBox } from "./ui.js";
import { esc, LS } from "./util.js";

let R = null; // grabación en curso
// v1.67.5: si recargas o cierras la pestaña mientras grabas, Chrome pregunta antes ("¿Salir del sitio?")
addEventListener("beforeunload", (e) => { if (R) { e.preventDefault(); e.returnValue = ""; } });
// ---------- v1.90.0: la grabación NO se pierde nunca (pedido de Joaquín: perdió 2 retros, la última de una semana 2)
// 1) Mientras grabas, cada segundo de video se guarda en el navegador (IndexedDB "ima-rec-live"). Si la pestaña se recarga,
//    se actualiza la app, se cierra Chrome o se cae el PC, al volver a abrir IMA aparece "Encontré una grabación…" para descargarla.
// 2) Al tocar Terminar, el video se DESCARGA SOLO al computador (carpeta Descargas), además de quedar listo para subir.
let LDBP = null;
const ldb = () => (LDBP ||= new Promise((res, rej) => { const q = indexedDB.open("ima-rec-live", 1); q.onupgradeneeded = () => q.result.createObjectStore("c"); q.onsuccess = () => res(q.result); q.onerror = () => rej(q.error); }));
const ltx = async (fn) => { try { const d = await ldb(); await new Promise((res) => { const t = d.transaction("c", "readwrite"); fn(t.objectStore("c")); t.oncomplete = t.onerror = t.onabort = () => res(); }); } catch (e) { console.warn("Respaldo de la grabación", e); } };
const lput = (k, v) => ltx((st) => st.put(v, k));
const lclear = (sid) => ltx((st) => st.delete(IDBKeyRange.bound(sid + "|", sid + "|\uffff")));
const stamp = () => { const d = new Date(), p = (n) => String(n).padStart(2, "0"); return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}.${p(d.getMinutes())}`; };
const cleanName = (n) => String(n || "Video IMA").replace(/[^\p{L}\p{N} ._-]+/gu, " ").replace(/\s+/g, " ").trim();
export function saveFile(blob, name) {
  const a = document.createElement("a"), u = URL.createObjectURL(blob); a.href = u; a.download = cleanName(name).replace(/\.webm$/i, "") + ".webm";
  document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 60000);
}
// Respaldo en vivo de una grabación: { sid, n } → trozos "sid|000001"…, y "sid|meta" con nombre, inicio y último latido
function liveStart(r) {
  r.sid = Date.now().toString(36) + Math.random().toString(36).slice(2, 6); r.n = 0;
  const beat = () => lput(r.sid + "|meta", { name: r.name, at: r.t0 || Date.now(), beat: Date.now() });
  beat(); clearInterval(r.hb); r.hb = setInterval(beat, 10000); // latido también en pausa: así otra pestaña no la toma por perdida
  r.rec.ondataavailable = (e) => { if (!e.data.size) return; r.chunks.push(e.data); lput(`${r.sid}|${String(++r.n).padStart(6, "0")}`, e.data); };
}
// Al abrir IMA: ¿quedó alguna grabación a medias (sin latido hace más de 30 s, o sea, de una pestaña que ya no está)?
async function lostRecordings() {
  const out = {};
  try {
    const d = await ldb();
    await new Promise((res) => { const q = d.transaction("c").objectStore("c").openCursor(); q.onsuccess = () => { const c = q.result; if (!c) return res(); const [sid, part] = String(c.key).split("|"); const o = (out[sid] ||= { sid, parts: [] }); if (part === "meta") o.meta = c.value; else o.parts.push(c.value); c.continue(); }; q.onerror = () => res(); });
  } catch { return []; }
  return Object.values(out).filter((o) => o.sid !== R?.sid && (!o.meta || Date.now() - (o.meta.beat || 0) > 30000));
}
let LOST_CHECKED = false;
export async function checkLostRecordings() {
  if (LOST_CHECKED || !window.indexedDB) return; LOST_CHECKED = true;
  for (const o of await lostRecordings()) {
    if (!o.parts.length) { await lclear(o.sid); continue; }
    const blob = new Blob(o.parts, { type: "video/webm" }), mins = Math.max(1, Math.round(o.parts.length / 60)), when = o.meta?.at ? new Date(o.meta.at).toLocaleString("es-CL", { dateStyle: "short", timeStyle: "short" }) : "";
    const name = o.meta?.name || `Grabación recuperada ${stamp()}`;
    if (await confirmBox(`Encontré una grabación que no alcanzó a guardarse: "${name}" (≈ ${mins} min${when ? ", " + when : ""}). ¿La descargo a tu computador?`, "Descargar")) {
      saveFile(blob, name + " (recuperada)"); await lclear(o.sid); toast("Descargada en tu carpeta Descargas ✓ · la puedes subir con \"⬆ Mandar un video\"", 6000);
    } else if (await confirmBox("¿Borrar esa grabación para siempre? (si no, te la vuelvo a ofrecer la próxima vez)", "Borrar")) await lclear(o.sid);
  }
}
setTimeout(() => checkLostRecordings(), 4000);

const fmt = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`;

// Un "reloj" en un worker: sigue marcando aunque la pestaña quede en segundo plano (requestAnimationFrame se congela)
function ticker(ms, fn) {
  const w = new Worker(URL.createObjectURL(new Blob([`setInterval(() => postMessage(0), ${ms});`], { type: "text/javascript" })));
  w.onmessage = fn; return () => w.terminate();
}

// Mientras grabas: botones fijos a la izquierda, guion a la derecha (plegable) y al medio el "escenario".
// En Chrome el video se recorta solo al escenario (Region Capture), así que botones y guion NO salen en el video.
function stageUI(guideHtml) {
  const st = document.createElement("div"); st.id = "recstage"; st.className = "recstage"; document.body.appendChild(st);
  if (guideHtml) { const g = document.createElement("aside"); g.id = "recguide"; g.className = "recguide"; g.innerHTML = `<div class="row between"><b>Tu guion</b><button class="btn tiny ghost" data-a="guideTog">Ocultar ›</button></div>${guideHtml}`; document.body.appendChild(g); }
  document.body.classList.toggle("rec-guide", !!guideHtml && LS.get("recGuide") !== "0");
}
act("guideTog", () => { const on = !document.body.classList.contains("rec-guide"); document.body.classList.toggle("rec-guide", on); LS.set("recGuide", on ? "1" : "0"); if (R) bar(); keepBubbleIn(); });

export async function startRecording({ onDone, guideHtml, name, focus }) {
  if (R) return;
  if (!navigator.mediaDevices?.getDisplayMedia) return toast("Este navegador no permite grabar la pantalla (usa Chrome en el computador)");
  document.body.classList.add("rec-on"); // oculta los otros clientes, tus pendientes y el preanálisis de la página
  stageUI(guideHtml);
  let screen, cam;
  try { cam = await navigator.mediaDevices.getUserMedia({ video: { width: { ideal: 720 }, height: { ideal: 720 }, facingMode: "user" }, audio: { channelCount: 1, echoCancellation: false, noiseSuppression: true, autoGainControl: true } }); }
  catch { endUI(); return toast("Necesito permiso para la cámara y el micrófono"); }
  bubble(cam); // tu cara aparece altiro, antes de elegir qué compartir
  try {
    screen = await navigator.mediaDevices.getDisplayMedia({ video: { frameRate: 30, height: { max: 1080 } }, audio: false, preferCurrentTab: true, selfBrowserSurface: "include", surfaceSwitching: "include" });
  } catch { cam.getTracks().forEach((t) => t.stop()); endUI(); return toast("Grabación cancelada"); }
  const vt = screen.getVideoTracks()[0], surface = vt.getSettings().displaySurface;
  let videoTrack, stopTick = () => {};
  if (surface === "browser") {
    // Grabando esta pestaña: la burbuja y los dibujos son parte de la página, así que salen tal cual los ves.
    // Se recorta al escenario para que tus botones y el guion no aparezcan.
    try { if (window.CropTarget && vt.cropTo) await vt.cropTo(await CropTarget.fromElement($("#recstage"))); } catch (e) { console.warn("Sin recorte", e); }
    try { await vt.applyConstraints({ height: { max: 1080 }, frameRate: 30 }); } catch {}
    videoTrack = vt;
  } else {
    // Grabando una ventana o la pantalla completa: se arma el video con la burbuja abajo a la izquierda
    const vs = Object.assign(document.createElement("video"), { muted: true, playsInline: true, srcObject: screen });
    const vc = Object.assign(document.createElement("video"), { muted: true, playsInline: true, srcObject: new MediaStream(cam.getVideoTracks()) });
    await Promise.all([vs.play(), vc.play()]);
    const st = vt.getSettings(), sc = Math.min(1, 1080 / (st.height || 1080));
    const W = Math.round((st.width || 1920) * sc / 2) * 2, H = Math.round((st.height || 1080) * sc / 2) * 2;
    const cv = Object.assign(document.createElement("canvas"), { width: W, height: H }), g = cv.getContext("2d");
    const D = Math.round(H * 0.26), X = Math.round(W * 0.025), Y = H - D - Math.round(H * 0.04);
    stopTick = ticker(33, () => {
      g.drawImage(vs, 0, 0, W, H);
      if (R?.camOff) return;
      const cw = vc.videoWidth || 480, ch = vc.videoHeight || 480, s2 = Math.min(cw, ch);
      g.save(); g.beginPath(); g.arc(X + D / 2, Y + D / 2, D / 2, 0, Math.PI * 2); g.clip(); if (R?.mirror !== false) { g.translate(X + D, Y); g.scale(-1, 1); } else g.translate(X, Y); g.drawImage(vc, (cw - s2) / 2, (ch - s2) / 2, s2, s2, 0, 0, D, D); g.restore();
    });
    videoTrack = cv.captureStream(30).getVideoTracks()[0];
  }
  const out = new MediaStream([videoTrack, ...cam.getAudioTracks()]);
  const mime = ["video/webm;codecs=vp9,opus", "video/webm;codecs=vp8,opus", "video/webm"].find((m) => MediaRecorder.isTypeSupported(m));
  const opts = { mimeType: mime, videoBitsPerSecond: 3_000_000, // v1.133.0 (Joaquín pidió más calidad): 1080p a 3 Mbps, ≈ 23 MB por minuto
    audioBitsPerSecond: 128_000 };
  const rec = new MediaRecorder(out, opts);
  const chunks = [];
  R = { name: cleanName(name || "Video IMA") + " " + stamp(), rec, chunks, out, opts, t0: Date.now(), paused: 0, pausedAt: 0, transcript: "", interim: "", cues: [], marks: [], qmarks: [], focus, uStart: null, mirror: LS.get("bubMirror") !== "0", onDone, cam, color: "#ef4444", stopAll: () => { stopTick(); screen.getTracks().forEach((t) => t.stop()); cam.getTracks().forEach((t) => t.stop()); } };
  vt.onended = () => stopRecording(); // si toca "Dejar de compartir" en Chrome
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (SR) {
    const sr = new SR(); sr.lang = "es-CL"; sr.continuous = true; sr.interimResults = true;
    sr.onresult = (e) => {
      let it = "";
      for (let i = e.resultIndex; i < e.results.length; i++) {
        const t = e.results[i][0].transcript.trim();
        if (R.uStart == null) R.uStart = Math.max(0, elapsed() - 0.6);
        if (e.results[i].isFinal) {
          if (t) { const txt = t.charAt(0).toUpperCase() + t.slice(1) + "."; R.transcript += (R.transcript ? " " : "") + txt; R.cues.push({ s: +R.uStart.toFixed(1), e: +elapsed().toFixed(1), t: txt }); }
          R.uStart = null;
        } else it += t;
      }
      R.interim = it;
    };
    sr.onend = () => { if (R && R.rec.state === "recording") try { sr.start(); } catch {} };
    try { sr.start(); R.sr = sr; } catch {}
  }
  drawLayer();
  if (!(await waitStart())) return; // v1.67.2: acomoda la burbuja tranquilo y parte cuando quieras
  await countdown(); if (!R) return;
  liveStart(R); rec.start(1000); R.t0 = Date.now(); R.started = true;
  bar();
}
// Antes de la cuenta regresiva: la burbuja se puede mover y agrandar; la grabación parte al tocar "● Empezar"
function waitStart() { return new Promise((res) => { if (!R) return res(false); R.waiting = res; bar(); }); }
act("recGo", () => { if (!R?.waiting) return; const f = R.waiting; R.waiting = null; bar(); f(true); });

// ---------- Burbuja con tu cara: se ve mientras grabas, se arrastra, se agranda o achica libremente (esquina o rueda del mouse)
const clampSize = (n) => Math.max(90, Math.min(460, Math.round(n)));
function stageRect() { const r = $("#recstage")?.getBoundingClientRect(); return r && r.width ? r : { left: 0, top: 0, right: innerWidth, bottom: innerHeight }; }
function keepBubbleIn() {
  const b = $("#recbub"); if (!b) return; const r = stageRect();
  b.style.left = Math.max(r.left, Math.min(r.right - b.offsetWidth, b.offsetLeft)) + "px"; b.style.top = Math.max(r.top, Math.min(r.bottom - b.offsetHeight, b.offsetTop)) + "px";
}
function bubble(cam) {
  cleanupUI(true);
  const b = document.createElement("div"); b.id = "recbub"; b.className = "recbub" + (LS.get("bubMirror") === "0" ? " nomirror" : "");
  const size = clampSize(+LS.get("bubPx") || 200); b.style.setProperty("--bs", size + "px");
  const pos = JSON.parse(LS.get("bubPos") || "null");
  b.style.left = (pos ? pos.x : 100) + "px"; b.style.top = (pos ? pos.y : innerHeight - size - 40) + "px";
  const v = Object.assign(document.createElement("video"), { muted: true, playsInline: true, autoplay: true, srcObject: new MediaStream(cam.getVideoTracks()) });
  const circle = document.createElement("div"); circle.className = "bc"; circle.appendChild(v);
  const rz = document.createElement("i"); rz.className = "rz"; rz.title = "Arrastra para cambiar el tamaño";
  b.append(circle, rz); document.body.appendChild(b); keepBubbleIn();
  let d = null;
  const save = () => { LS.set("bubPos", JSON.stringify({ x: b.offsetLeft, y: b.offsetTop })); LS.set("bubPx", b.offsetWidth); };
  b.addEventListener("pointerdown", (e) => { d = { rz: e.target === rz, x: e.clientX, y: e.clientY, l: b.offsetLeft, t: b.offsetTop, s: b.offsetWidth }; b.setPointerCapture(e.pointerId); e.preventDefault(); });
  b.addEventListener("pointermove", (e) => {
    if (!d) return; const r = stageRect();
    if (d.rz) { const n = clampSize(d.s + Math.max(e.clientX - d.x, e.clientY - d.y)); b.style.setProperty("--bs", n + "px"); }
    else { b.style.left = Math.max(r.left, Math.min(r.right - b.offsetWidth, d.l + e.clientX - d.x)) + "px"; b.style.top = Math.max(r.top, Math.min(r.bottom - b.offsetHeight, d.t + e.clientY - d.y)) + "px"; }
  });
  b.addEventListener("pointerup", () => { d = null; keepBubbleIn(); save(); });
  b.addEventListener("wheel", (e) => { e.preventDefault(); b.style.setProperty("--bs", clampSize(b.offsetWidth - Math.sign(e.deltaY) * 14) + "px"); keepBubbleIn(); save(); }, { passive: false });
}
act("bubMirror", () => { const b = $("#recbub"); if (!b) return; const on = b.classList.toggle("nomirror"); LS.set("bubMirror", on ? "0" : "1"); if (R) { R.mirror = !on; bar(); } });
act("bubHide", () => { const b = $("#recbub"); if (!b || !R) return; R.camOff = !R.camOff; b.hidden = R.camOff; bar(); });

// ---------- Dibujar sobre la pantalla (se borra solo a los 4 s, como en Loom)
function drawLayer() {
  const c = document.createElement("canvas"); c.id = "recdraw"; c.className = "recdraw"; c.width = innerWidth * devicePixelRatio; c.height = innerHeight * devicePixelRatio;
  document.body.appendChild(c);
  const g = c.getContext("2d"); g.scale(devicePixelRatio, devicePixelRatio); g.lineCap = g.lineJoin = "round";
  const strokes = []; let cur = null;
  c.addEventListener("pointerdown", (e) => { cur = { color: R.color, w: R.color === "rgba(250,204,21,.45)" ? 18 : 4, pts: [[e.clientX, e.clientY]], t: Date.now() }; strokes.push(cur); c.setPointerCapture(e.pointerId); });
  c.addEventListener("pointermove", (e) => { if (cur) { cur.pts.push([e.clientX, e.clientY]); cur.t = Date.now(); } });
  c.addEventListener("pointerup", () => (cur = null));
  const loop = () => {
    if (!document.getElementById("recdraw")) return;
    g.clearRect(0, 0, c.width, c.height);
    const now = Date.now();
    for (let i = strokes.length - 1; i >= 0; i--) {
      const s2 = strokes[i], age = s2 === cur ? 0 : now - s2.t;
      if (age > 4500) { strokes.splice(i, 1); continue; }
      g.globalAlpha = age > 3500 ? 1 - (age - 3500) / 1000 : 1; g.strokeStyle = s2.color; g.lineWidth = s2.w;
      g.beginPath(); s2.pts.forEach(([x, y], k) => (k ? g.lineTo(x, y) : g.moveTo(x, y))); g.stroke();
    }
    g.globalAlpha = 1; requestAnimationFrame(loop);
  };
  loop();
  R.clearDraw = () => (strokes.length = 0);
}
act("drawTog", () => { const c = $("#recdraw"); if (!c || !R) return; R.drawing = !R.drawing; c.classList.toggle("on", R.drawing); bar(); });
act("drawColor", (el) => { if (!R) return; R.color = el.dataset.c; R.drawing = true; $("#recdraw")?.classList.add("on"); bar(); });
act("drawClear", () => R?.clearDraw?.());
function countdown() {
  return new Promise((res) => { const d = document.createElement("div"); d.className = "reccount"; document.body.appendChild(d); let n = 5; const tick = () => { if (!n) { d.remove(); return res(); } d.textContent = n--; setTimeout(tick, 1000); }; tick(); }); // v1.67.1: 5 s para alcanzar a acomodarte
}
function cleanupUI(keepStage) { ["recbub", "recdraw", "recbar", "recfoco", ...(keepStage ? [] : ["recstage", "recguide"])].forEach((id) => document.getElementById(id)?.remove()); }
function endUI() { cleanupUI(); document.body.classList.remove("rec-on", "rec-guide"); }

// Segundos grabados sin contar las pausas
function elapsed() { if (!R || !R.started) return 0; return ((R.pausedAt || Date.now()) - R.t0 - R.paused) / 1000; }
act("recMark", () => { if (!R) return; R.marks.push(Math.round(elapsed())); toast(`Capítulo marcado en ${fmt(elapsed())}`); });
function bar() {
  let b = $("#recbar");
  if (!b) { b = document.createElement("div"); b.id = "recbar"; b.className = "recbar"; document.body.appendChild(b); }
  const secs = () => ((R.pausedAt || (R.started ? Date.now() : R.t0)) - R.t0 - R.paused) / 1000;
  const C = [["#ef4444", "Rojo"], ["#ffffff", "Blanco"], ["rgba(250,204,21,.45)", "Destacador"]];
  const guide = !!$("#recguide"), gOn = document.body.classList.contains("rec-guide");
  if (R.waiting) { b.innerHTML = `<span class="rwait">Acomoda tu cámara: arrástrala o agrándala desde la esquina (o con la rueda del mouse)</span>
    <button class="rb ${R.mirror !== false ? "on" : ""}" data-a="bubMirror" title="Cámara en espejo">⇋<small>Espejo</small></button>
    <button class="rb ${R.camOff ? "on" : ""}" data-a="bubHide" title="Ocultar cámara">${R.camOff ? "🙈" : "📷"}<small>Cámara</small></button>
    <span class="grow"></span><button class="rb" data-a="recCancel" title="Cancelar">🗑<small>Cancelar</small></button>
    <button class="rb go" data-a="recGo" title="Parte la cuenta regresiva de 5 s">●<small>Empezar</small></button>`; return; }
  b.innerHTML = `<span class="rdot ${R.pausedAt ? "p" : ""}"></span><b id="recT">${fmt(secs())}</b>
    <button class="rb big" data-a="recPause" title="${R.pausedAt ? "Seguir" : "Pausar"}">${R.pausedAt ? "▶" : "❚❚"}<small>${R.pausedAt ? "Seguir" : "Pausa"}</small></button>
    <button class="rb" data-a="recMark" title="Marcar un capítulo">🔖<small>Capítulo</small></button>
    ${R.focus ? `<button class="rb" data-a="recQ" title="Marca cuando le haces una pregunta">❓<small>Pregunta</small></button>
    <button class="rb ${$("#recfoco") ? "on" : ""}" data-a="recFoco" title="Mostrar en pantalla el foco de la próxima semana (sale en el video)">🎯<small>Foco</small></button>` : ""}
    <span class="rsep"></span>
    <button class="rb ${R.drawing ? "on" : ""}" data-a="drawTog" title="Dibujar (se borra solo)">✏️<small>${R.drawing ? "Lápiz ON" : "Lápiz"}</small></button>
    ${C.map(([c, l]) => `<button class="rb sw ${R.drawing && R.color === c ? "on" : ""}" data-a="drawColor" data-c="${c}" title="${l}"><i style="background:${c}"></i></button>`).join("")}
    <button class="rb" data-a="drawClear" title="Borrar dibujos">⌫</button>
    <span class="rsep"></span>
    <button class="rb ${R.mirror !== false ? "on" : ""}" data-a="bubMirror" title="Cámara en espejo">⇋<small>Espejo</small></button>
    <button class="rb ${R.camOff ? "on" : ""}" data-a="bubHide" title="Ocultar cámara">${R.camOff ? "🙈" : "📷"}<small>Cámara</small></button>
    ${guide ? `<button class="rb ${gOn ? "on" : ""}" data-a="guideTog" title="Mostrar u ocultar tu guion">📋<small>Guion</small></button>` : ""}
    <span class="grow"></span>
    <button class="rb" data-a="recRestart" title="Borra lo grabado y parte de nuevo (sin volver a elegir pantalla)">↺<small>Reiniciar</small></button>
    <button class="rb" data-a="recCancel" title="Descarta la grabación y cierra todo">🗑<small>Descartar</small></button>
    <button class="rb stop" data-a="recStop" title="Terminar">■<small>Terminar</small></button>`;
  clearInterval(R.iv); R.iv = setInterval(() => { const t = document.getElementById("recT"); if (t) t.textContent = fmt(secs()); }, 500);
}
act("recQ", () => { if (!R) return; R.qmarks.push(Math.round(elapsed())); toast("Pregunta marcada: queda para que la responda bajo el video"); });
act("recFoco", () => {
  if (!R) return; const old = $("#recfoco");
  if (old) old.remove(); else {
    const h = R.focus?.(); if (!h) return toast("Aún no escribes el foco (abajo, en Tu retro)");
    const r = stageRect(), d = document.createElement("div"); d.id = "recfoco"; d.className = "recfoco"; d.innerHTML = `<h3>Tu foco para esta semana</h3>${h}`;
    d.style.left = (r.left + r.right) / 2 + "px"; d.style.top = (r.top + r.bottom) / 2 + "px"; document.body.appendChild(d);
  }
  bar();
});
act("recPause", () => {
  if (!R) return;
  if (R.pausedAt) { R.paused += Date.now() - R.pausedAt; R.pausedAt = 0; R.rec.resume(); } else { R.pausedAt = Date.now(); R.rec.pause(); }
  bar();
});
act("recStop", () => stopRecording());
// v1.67.1: descartar y reiniciar mientras grabas. Reiniciar usa la misma pantalla y cámara (no vuelve a pedir permisos): borra lo grabado,
// los capítulos y la transcripción, y parte otra vez con la cuenta regresiva.
const killRec = (r) => { r.rec.ondataavailable = null; r.rec.onstop = null; try { if (r.rec.state !== "inactive") r.rec.stop(); } catch {} };
act("recRestart", async () => {
  if (!R || !R.started) return;
  if (!(await confirmBox("¿Borrar lo grabado y empezar de nuevo?", "Reiniciar"))) return;
  if (!R) return;
  killRec(R);
  clearInterval(R.hb); if (R.sid) lclear(R.sid);
  const rec = new MediaRecorder(R.out, R.opts); R.chunks = [];
  Object.assign(R, { rec, transcript: "", interim: "", cues: [], marks: [], qmarks: [], uStart: null, paused: 0, pausedAt: 0, started: false });
  R.clearDraw?.();
  if (!(await waitStart())) return;
  await countdown(); if (!R) return;
  liveStart(R); rec.start(1000); R.t0 = Date.now(); R.started = true; bar();
  try { R.sr?.start(); } catch {}
});
act("recCancel", async () => {
  if (!R) return;
  if (!(await confirmBox("¿Descartar esta grabación? No se guarda nada.", "Descartar"))) return;
  const r = R; if (!r) return; R = null; r.waiting?.(false);
  killRec(r); r.stopAll(); clearInterval(r.iv); try { r.sr?.stop(); } catch {} endUI(); clearInterval(r.hb); if (r.sid) lclear(r.sid); toast("Grabación descartada");
});
export function stopRecording() {
  if (!R || R.rec.state === "inactive") return;
  const r = R;
  r.rec.onstop = async () => {
    r.stopAll(); clearInterval(r.iv); endUI();
    try { r.sr?.stop(); } catch {}
    const secs = Math.round(((r.pausedAt || Date.now()) - r.t0 - r.paused) / 1000);
    let blob = new Blob(r.chunks, { type: "video/webm" });
    // v1.67.7: Chrome graba el webm SIN duración (por eso el video "iba cargando" y no se podía saltar al minuto que quieres).
    // Se escribe la duración en el archivo antes de guardarlo/subirlo, así sirve en el panel, en Drive y en la app del cliente.
    try { toast("Preparando el video…"); await import("./vendor/fix-webm-duration.js"); if (window.ysFixWebmDuration) blob = await window.ysFixWebmDuration(blob, secs * 1000, { logger: false }); } catch (e) { console.warn("Sin duración", e); }
    // v1.90.0: se descarga sola al computador, apenas terminas (respaldo aunque después no la subas)
    try { saveFile(blob, r.name); toast("Video descargado en tu carpeta Descargas ✓", 4000); } catch (e) { console.warn(e); }
    clearInterval(r.hb); if (r.sid) lclear(r.sid);
    R = null; r.onDone?.({ blob, secs, transcript: (r.transcript + (r.interim ? " " + r.interim : "")).trim(), cues: r.cues, marks: r.marks, qmarks: r.qmarks });
  };
  r.rec.stop();
}

// ---------- Google Drive (solo el coach): la app solo puede ver y tocar los archivos que ella misma sube (permiso drive.file)
// v1.134: el permiso se recordaba solo mientras la página seguía abierta y al volver pedía otra vez la pantalla de permiso completa.
// Ahora el pase de Google (dura 1 hora y solo sirve para archivos subidos por la app) queda guardado en este computador, y la cuenta
// se recuerda para que la renovación vaya siempre a la misma sin preguntar.
const DT = (() => { try { return JSON.parse(LS.get("driveTok") || "{}"); } catch { return {}; } })();
let tokenClient = null, token = DT.token || null, tokenExp = DT.exp || 0;
const forgetToken = () => { token = null; tokenExp = 0; try { localStorage.removeItem("driveTok"); } catch {} };
async function gis() {
  if (window.google?.accounts?.oauth2) return;
  await new Promise((res, rej) => { const s = document.createElement("script"); s.src = "https://accounts.google.com/gsi/client"; s.onload = res; s.onerror = rej; document.head.appendChild(s); });
}
async function getToken() {
  if (token && Date.now() < tokenExp - 5 * 60000) return token;
  await gis();
  return new Promise((res, rej) => {
    tokenClient = google.accounts.oauth2.initTokenClient({ client_id: CONFIG.googleClientId, scope: "https://www.googleapis.com/auth/drive.file", ...(LS.get("driveHint") ? { login_hint: LS.get("driveHint") } : {}),
      // si Chrome bloquea la ventana de permiso o la cierras, avisa en vez de quedarse esperando
      error_callback: (e) => rej(new Error(e?.type === "popup_failed_to_open" ? "Chrome bloqueó la ventana de permiso de Google Drive: permite ventanas emergentes para esta página (ícono a la derecha de la barra de direcciones) y vuelve a apretar Subir" : e?.type === "popup_closed" ? "Se cerró la ventana de permiso de Google Drive antes de terminar" : "Google Drive no dio permiso")),
      callback: (r) => {
        if (r.error) { try { localStorage.removeItem("driveOk"); } catch {} return rej(new Error("Google Drive no dio permiso: vuelve a apretar Subir")); }
        token = r.access_token; tokenExp = Date.now() + r.expires_in * 1000; LS.set("driveTok", JSON.stringify({ token, exp: tokenExp })); LS.set("driveOk", "1");
        if (!LS.get("driveHint")) fetch("https://www.googleapis.com/drive/v3/about?fields=user(emailAddress)", { headers: { Authorization: "Bearer " + token } }).then((x) => x.json()).then((x) => x.user?.emailAddress && LS.set("driveHint", x.user.emailAddress)).catch(() => {});
        res(token); } });
    tokenClient.requestAccessToken({ prompt: LS.get("driveOk") ? "" : "consent" });
  });
}
const api = async (url, opts = {}) => { const r = await fetch(url, { ...opts, headers: { Authorization: "Bearer " + (await getToken()), ...(opts.headers || {}) } }); if (r.status === 401) forgetToken(); if (!r.ok) throw new Error((await r.text()).slice(0, 200)); return r; };
// v1.97: además de la carpeta de las retros, otra para los documentos (guías y planes en PDF)
async function folderId(name = "IMA · Retroalimentaciones") {
  const key = name === "IMA · Retroalimentaciones" ? "driveFolder" : "driveFolder:" + name;
  const k = LS.get(key); if (k) return k;
  const f = await (await api("https://www.googleapis.com/drive/v3/files", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ name, mimeType: "application/vnd.google-apps.folder" }) })).json();
  LS.set(key, f.id); return f.id;
}
// v1.133.0 (Joaquín): barra de subida que no se pierde al cambiar de pantalla (va en el body, fuera de la vista)
let UPN = 0;
addEventListener("beforeunload", (e) => { if (UPN) { e.preventDefault(); e.returnValue = ""; } });
function upBar(name, size) {
  let box = $("#upbars"); if (!box) { box = document.createElement("div"); box.id = "upbars"; box.className = "upbars"; document.body.appendChild(box); }
  const d = document.createElement("div"); d.className = "upbar"; d.innerHTML = `<div class="small"><b></b><span></span></div><progress max="1" value="0"></progress>`;
  d.querySelector("b").textContent = name.replace(/\.\w+$/, ""); box.appendChild(d); UPN++;
  const t0 = Date.now(), mb = size / 1048576, sp = d.querySelector("span"); sp.textContent = "Preparando…";
  return {
    set(p) { d.querySelector("progress").value = p; const left = p > 0.03 ? Math.round(((Date.now() - t0) / p) * (1 - p) / 1000) : null; sp.textContent = p >= 1 ? "Terminando…" : `${Math.round(p * 100)} % · faltan ${Math.ceil(mb * (1 - p))} MB${left != null ? ` (≈ ${left < 60 ? left + " s" : Math.ceil(left / 60) + " min"})` : ""}`; },
    end(ok) { UPN--; sp.textContent = ok ? "Subido ✓" : "No se pudo subir"; setTimeout(() => d.remove(), ok ? 5000 : 10000); }
  };
}
// Sube el video (subida reanudable), lo deja visible para quien tenga el link y devuelve el link
export async function uploadToDrive(blob, name, onProgress, folder) {
  const ui = upBar(name, blob.size);
  try { const link = await driveUpload(blob, name, (p) => { ui.set(p); onProgress?.(p); }, folder); ui.end(true); return link; }
  catch (e) { ui.end(false); throw e; }
}
async function driveUpload(blob, name, onProgress, folder) {
  if (!CONFIG.googleClientId) throw new Error("Falta configurar el acceso a Google Drive");
  const parent = await folderId(folder);
  const init = await api("https://www.googleapis.com/upload/drive/v3/files?uploadType=resumable&fields=id,webViewLink", { method: "POST", headers: { "Content-Type": "application/json; charset=UTF-8", "X-Upload-Content-Type": blob.type || "video/webm", "X-Upload-Content-Length": blob.size }, body: JSON.stringify({ name, parents: [parent] }) });
  const url = init.headers.get("Location");
  const file = await new Promise((res, rej) => {
    const x = new XMLHttpRequest(); x.open("PUT", url); x.setRequestHeader("Content-Type", blob.type || "video/webm");
    x.upload.onprogress = (e) => e.lengthComputable && onProgress?.(e.loaded / e.total);
    x.onload = () => (x.status < 300 ? res(JSON.parse(x.responseText)) : rej(new Error("No se pudo subir (" + x.status + ")")));
    x.onerror = () => rej(new Error("Se cortó la conexión")); x.send(blob);
  });
  await api(`https://www.googleapis.com/drive/v3/files/${file.id}/permissions`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ role: "reader", type: "anyone" }) });
  return file.webViewLink || `https://drive.google.com/file/d/${file.id}/view`;
}
// v1.67.9: borra de tu Drive un video que subió la app (permiso drive.file: solo puede tocar lo que ella misma subió)
export async function deleteFromDrive(id) {
  const r = await fetch(`https://www.googleapis.com/drive/v3/files/${id}`, { method: "DELETE", headers: { Authorization: "Bearer " + (await getToken()) } });
  if (r.status === 401) forgetToken();
  if (!r.ok && r.status !== 404) throw new Error((await r.text()).slice(0, 200));
}
export const driveReady = () => !!CONFIG.googleClientId;
export const recSupported = () => !!(navigator.mediaDevices?.getDisplayMedia && window.MediaRecorder);
export const transcriptHtml = (t) => esc(t);
