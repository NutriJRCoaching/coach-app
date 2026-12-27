// Recordatorios de Team JR con la app cerrada.
// GitHub Actions lo ejecuta cada 15 minutos: revisa a quién le toca un aviso y se lo manda por Firebase Cloud Messaging.
// Necesita el secreto FIREBASE_SERVICE_ACCOUNT (el JSON de la cuenta de servicio de Firebase).
import admin from "firebase-admin";

admin.initializeApp({ credential: admin.credential.cert(JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT)) });
const db = admin.firestore(), fcm = admin.messaging();
const toMin = (t) => { const [h, m] = String(t || "0:0").split(":").map(Number); return h * 60 + (m || 0); };
const sum = (a, f) => a.reduce((t, x) => t + (f(x) || 0), 0);
const fmt = (n) => Math.round(n).toLocaleString("es-CL");

function localNow(tz) {
  const p = Object.fromEntries(new Intl.DateTimeFormat("en-CA", { timeZone: tz, year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hour12: false, weekday: "short" }).formatToParts(new Date()).map((x) => [x.type, x.value]));
  const date = `${p.year}-${p.month}-${p.day}`;
  return { date, nm: (+p.hour % 24) * 60 + +p.minute, dow: new Date(date + "T12:00:00Z").getUTCDay() };
}
const addDays = (d, n) => { const x = new Date(d + "T12:00:00Z"); x.setUTCDate(x.getUTCDate() + n); return x.toISOString().slice(0, 10); };
// Código de la app: data.js usa cosas del navegador que aquí no existen, así que se le dan vacías
Object.assign(globalThis, { window: globalThis, localStorage: { getItem: () => null, setItem() {}, removeItem() {}, length: 0 }, addEventListener() {}, dispatchEvent() {}, location: { hash: "" } });
const APP = await import("../js/data.js");

// Racha (igual que en la app, js/client.js anyLog): cualquier registro del día o un entrenamiento terminado
const anyLog = (d) => !!(d && (Object.values(d.meals || {}).some((m) => (m || []).length) || d.weight || (d.water || []).length || d.steps || d.sleep?.bed || (d.cardio || []).length || d.depos != null));
async function trainedOn(cid, from, to) {
  const q = await db.collection(`clients/${cid}/sessions`).where("date", ">=", from).get();
  return new Set(q.docs.map((d) => d.data()).filter((x) => x.status === "fin" && x.date <= to).map((x) => x.date));
}
// Días seguidos con registro hasta `last` (incluido), leyendo de a 60 días
async function streakUpTo(cid, last) {
  let n = 0, d = last;
  for (let k = 0; k < 10; k++) {
    const from = addDays(d, -59), q = await db.collection(`clients/${cid}/days`).where(admin.firestore.FieldPath.documentId(), ">=", from).where(admin.firestore.FieldPath.documentId(), "<=", d).get();
    const days = Object.fromEntries(q.docs.map((x) => [x.id, x.data()])), tr = await trainedOn(cid, from, d);
    while (d >= from) { if (!(anyLog(days[d]) || tr.has(d))) return n; n++; d = addDays(d, -1); }
  }
  return n;
}

async function run() {
  const clients = await db.collection("clients").get();
  const anns = ((await db.doc("library/announcements").get()).data()?.items || []).filter((a) => a.push);
  let sent = 0;
  for (const cdoc of clients.docs) {
    const cid = cdoc.id, c = cdoc.data();
    if (c.archived) continue; // v1.127.0: quien dejó la asesoría no recibe nada
    const [rs, ps] = await Promise.all([db.doc(`clients/${cid}/settings/reminders`).get(), db.doc(`clients/${cid}/settings/push`).get()]);
    const r = rs.data(), tokens = Object.values(ps.data()?.tokens || {});
    if (!tokens.length) continue;
    // Videos que le mandó el coach y aún no ve: un aviso por video (aunque no tenga los recordatorios activados), entre 8:00 y 22:00
    const vnow = localNow(r?.tz || "America/Santiago");
    if (vnow.nm >= 8 * 60 && vnow.nm < 22 * 60) {
      const vids = await db.collection(`clients/${cid}/videos`).where("seen", "==", false).get();
      for (const v of vids.docs) {
        if (v.data().notified) continue;
        let ok = false;
        for (const token of tokens) {
          try { await fcm.send({ token, data: { title: "🎥 Tu coach te mandó un video", body: v.data().title || "Ábrelo en la app", url: "#inicio", tag: "vid-" + v.id }, webpush: { headers: { Urgency: "high", TTL: "86400" } } }); ok = true; sent++; }
          catch (e) { console.log(cid, "video, token inválido:", e.code); }
        }
        if (ok) await v.ref.set({ notified: Date.now() }, { merge: true });
      }
    }
    // v1.65: avisos del coach a todos (library/announcements con push), una vez por cliente, entre 9:00 y 21:00 de su día "desde"
    if (anns.length && !c.archived && vnow.nm >= 9 * 60 && vnow.nm < 21 * 60) {
      const aRef = db.doc(`clients/${cid}/settings/annlog`), aDone = new Set((await aRef.get()).data()?.ids || []), svc = c.service || "completa", got = [];
      for (const a of anns) {
        if (aDone.has(a.id) || !(a.svc || []).includes(svc) || a.from > vnow.date || a.until < vnow.date) continue;
        let ok = false;
        for (const token of tokens) {
          try { await fcm.send({ token, data: { title: "📣 Mensaje de tu coach", body: a.text.slice(0, 180), url: "#inicio", tag: "ann-" + a.id }, webpush: { headers: { Urgency: "high", TTL: "86400" } } }); ok = true; sent++; }
          catch (e) { console.log(cid, "aviso, token inválido:", e.code); }
        }
        if (ok) got.push(a.id);
      }
      if (got.length) await aRef.set({ ids: [...aDone, ...got].slice(-50) });
    }
    if (!r?.on) continue;
    const tz = r.tz || "America/Santiago", { date, nm } = localNow(tz);
    process.env.TZ = tz; // "hoy" de js/data.js = el día del cliente (hay clientes en otro país)
    const logRef = db.doc(`clients/${cid}/settings/pushlog`), log = (await logRef.get()).data() || {};
    const done = new Set(log.date === date ? log.sent || [] : []);
    const day = (await db.doc(`clients/${cid}/days/${date}`).get()).data() || {};
    const out = [];
    const add = (id, title, body, url = "#inicio") => { if (!done.has(id)) { done.add(id); out.push({ id, title, body, url }); } };
    const within = (t, span = 120) => nm >= t && nm < t + span;
    const goalSteps = c.steps || 8000, st = day.steps || 0, sched = r.sched || { wake: "07:00", bed: "23:00" };

    if (r.weight?.on && within(toMin(r.weight.at)) && !day.weight) add("peso", "Registra tu peso ⚖️", "En ayunas, antes de comer", "#peso");
    if (r.meals?.on) for (const [m, t] of Object.entries(r.meals.times || {})) if (m.startsWith("Comida ") && t && within(toMin(t), 180) && !(day.meals?.[m] || []).length) add("m-" + m, "¿Te falta registrar alguna comida? 🍽️", "Anota lo que comiste ahora que lo tienes fresco (también puedes dictarlo)", "#comida");
    // v1.59: a media mañana, si ayer registró comida y no confirmó que estaba completo → "¿Anotaste todo lo de ayer?"
    if (r.meals?.on && within(toMin(sched.wake) + 120, 240)) {
      const yd = (await db.doc(`clients/${cid}/days/${addDays(date, -1)}`).get()).data() || {};
      if (Object.values(yd.meals || {}).some((m) => m.length) && !yd.foodOk) add("ayer", "¿Anotaste todo lo que comiste ayer? 📝", "Revísalo una vez más: colaciones, bebidas, salsas…", "#inicio");
    }
    if (r.water?.on) {
      const f = toMin(r.water.from || "09:00"), to = toMin(r.water.to || "21:00"), every = (+r.water.every || 2) * 60;
      if (nm >= f + every && nm <= to) {
        const goal = c.water || 2500, w = sum(day.water || [], (x) => x.ml), exp = goal * Math.min(1, (nm - f) / (to - f));
        if (w < exp - 200) add("agua-" + Math.floor((nm - f) / every), "Toma agua 💧", `Llevas ${(w / 1000).toFixed(1)} de ${(goal / 1000).toFixed(1)} L`, "#agua");
      }
    }
    if (r.steps?.checks) for (const [t, need, id] of [[toMin(sched.wake) + 360, 0.4, "medio"], [toMin(sched.bed) - 240, 0.75, "tarde"]])
      if (within(t) && st < goalSteps * need) add("pasos-" + id, "¿Cuántos pasos llevas? 👟", st ? `Llevas ${fmt(st)} de ${fmt(goalSteps)}. ¿Hacemos una caminata?` : "Anótalos y te digo cuánto te falta para tu meta", "#inicio");
    // v1.127.0: qué rutina toca y si falta el check-in se calculan con el MISMO código de la app (js/data.js). Antes este archivo tenía
    // su propia versión: nombraba la rutina del día fijo (sin rotación ni orden real) y pedía check-ins ya enviados.
    if (r.train?.on && !c.paused && within(toMin(r.train.at), 240) && !done.has("ent")) {
      const [rq, sq] = await Promise.all([db.collection(`clients/${cid}/routines`).get(), db.collection(`clients/${cid}/sessions`).where("date", ">=", addDays(date, -21)).get()]);
      const rts = rq.docs.map((d) => ({ id: d.id, ...d.data() })), ses = sq.docs.map((d) => ({ id: d.id, ...d.data() }));
      const c2 = c.service === "nutricion" ? { ...c, schedule: Object.fromEntries(rts.flatMap((x) => (x.days || []).map((d) => [d, x.id]))) } : c;
      const hoy = ses.some((x) => x.date === date && x.status === "fin") ? null : APP.weekPlan(c2, rts, ses, date).slots.find((x) => x.date === date && x.status === "hoy");
      if (hoy) add("ent", `Hoy te toca ${hoy.name} 💪`, "Cuando termines, registra tu sesión", "#entreno");
    }
    if (r.checkin?.on && !c.paused && !c.checkinForm && c.startDate && within(toMin(r.checkin.at), 360)) {
      const w = APP.ciDueNow(c, date);
      if (w.n >= 1 && w.last >= APP.appStart(c) && !APP.ciSkip(c, w) && date <= APP.ciDeadline(c, w) && (w.hoy || date === addDays(APP.ciDue(c, w), 1))) {
        const sent = (await db.doc(`clients/${cid}/checkins/${w.key}`).get()).exists;
        if (!sent && w.hoy) add("chk-" + w.key, "Completa tu check-in semanal 📋", "Así tu coach puede ajustar tu plan", "#checkin");
        else if (!sent) add("chk2-" + w.key, `Te falta tu check-in de la semana ${w.n} 📋`, "Tómate 5 minutos: así tu coach te responde a tiempo", "#checkin");
      }
    }

    // v1.105 (Joaquín): aviso de racha en peligro. En la noche (≈3 h antes de dormir, entre 19:00 y 23:30), si hoy no ha anotado nada
    // y ayer sí: "tu racha de N días está en juego". Mismo criterio que la racha de la app (cualquier registro del día o un entreno terminado).
    let keepLog = false;
    if (r.streak?.on !== false && !c.paused && !c.archived && !done.has("racha")) {
      const bed = toMin(sched.bed), b = bed < 360 ? bed + 1440 : bed, t = Math.min(Math.max(b - 180, 19 * 60), 21 * 60 + 30);
      if (nm >= t && nm < 23 * 60 + 30 && !anyLog(day) && !(await trainedOn(cid, date, date)).size) {
        const n = await streakUpTo(cid, addDays(date, -1));
        if (n >= 2) add("racha", `🔥 Tu racha de ${n} días está en juego`, `Te queda hasta medianoche: anota algo de hoy (una comida, tu agua o tu peso) y sigue sumando${n >= 75 && n < 90 ? `. ¡Vas camino a los 90 días!` : " 💪"}`, "#comida");
        else { done.add("racha"); keepLog = true; } // sin racha que cuidar: no se vuelve a revisar hoy
      }
    }
    // v1.105 (Joaquín): si pasan 2 días sin entrar a la app, UN mensaje amistoso (entre 11:00 y 20:00). No se repite hasta que vuelva a entrar.
    let nudgeAt = null;
    if (r.nudge?.on !== false && !c.paused && !c.archived && !(c.endDate && c.endDate < date) && nm >= 11 * 60 && nm < 20 * 60) {
      const pr = (await db.doc(`clients/${cid}/settings/presence`).get()).data();
      if (pr?.at && Date.now() - pr.at >= 48 * 3600e3 && !anyLog(day) && !anyLog((await db.doc(`clients/${cid}/days/${addDays(date, -1)}`).get()).data())) { // por si igual anotó algo (versión antigua de la app)
        const nRef = db.doc(`clients/${cid}/settings/nudges`), nd = (await nRef.get()).data() || {};
        if (nd.inactAt !== pr.at) {
          const name = String(c.name || "").trim().split(" ")[0], hi = name ? `, ${name}` : "";
          const M = [[`¡Hola${hi}! 👋`, "Hace un par de días que no pasas por la app. Sin presión: anotar una sola comida hoy ya cuenta 💪"],
            [`¿Cómo va todo${hi}? 🙂`, "Hace un par de días que no registras nada. Cuando puedas, anota algo de hoy y seguimos avanzando juntos."],
            [`${name || "Oye"}, ¿retomamos? 🌱`, "No importa cuántos días pasaron: lo que suma es volver. Abre la app y anota algo de hoy."]];
          const [tt, bb] = M[Math.floor(pr.at / 864e5) % M.length];
          add("inact", tt, bb, "#inicio"); nudgeAt = { ref: nRef, at: pr.at };
        }
      }
    }

    // Solo se marca como enviado si llegó a algún celular; los tokens caducados se borran
    const dead = new Set(), okIds = new Set(done);
    for (const n of out) {
      let ok = false;
      for (const token of tokens) {
        if (dead.has(token)) continue;
        try { await fcm.send({ token, data: { title: n.title, body: n.body, url: n.url, tag: n.id }, webpush: { headers: { Urgency: "high", TTL: "3600" } } }); sent++; ok = true; }
        catch (e) { console.log(cid, "token inválido:", e.code); if (/not-registered|invalid-registration|invalid-argument/.test(e.code || "")) dead.add(token); }
      }
      if (!ok) okIds.delete(n.id);
    }
    if (dead.size) {
      const all = ps.data()?.tokens || {}, keep = Object.fromEntries(Object.entries(all).filter(([, t]) => !dead.has(t)));
      await db.doc(`clients/${cid}/settings/push`).set({ tokens: keep, at: Date.now() });
      console.log(cid, "tokens caducados borrados:", dead.size);
    }
    if (out.length || keepLog) await logRef.set({ date, sent: [...okIds] });
    if (nudgeAt && okIds.has("inact")) await nudgeAt.ref.set({ inactAt: nudgeAt.at, sentAt: Date.now() });
  }
  console.log("Avisos enviados:", sent);
}
run().catch((e) => { console.error(e); process.exit(1); });
