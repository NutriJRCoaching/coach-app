// ============================================================
//  Capa de datos: funciona sin conexión y sincroniza al volver
//  - Modo demo: todo en IndexedDB del navegador
//  - Modo Firebase: Firestore con caché persistente offline
//    (las escrituras quedan en cola y se suben solas al volver la señal)
// ============================================================
import { CONFIG } from "./config.js";

export const DEMO = !CONFIG.firebase.apiKey;
const FB = "https://www.gstatic.com/firebasejs/10.12.2/";

const clean = (o) => JSON.parse(JSON.stringify(o ?? null));
const parentOf = (p) => p.split("/").slice(0, -1).join("/");
const isMap = (v) => !!v && typeof v === "object" && !Array.isArray(v);
const lsGet = (k) => { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } };
const lsSet = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} };
const dayStr = (n = 0) => { const d = new Date(); d.setDate(d.getDate() + n); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; };

// v1.127.0 — Colecciones que crecen sin parar (un documento por día, sesión o foto). Antes cada pantalla las bajaba ENTERAS del
// servidor; ahora se baja todo una vez cada `fullEvery` horas y, entremedio, solo lo de los últimos RECENT días.
const HEAVY = { days: "__id", sessions: "date", photos: "date" }, RECENT = 10;
const heavyOf = (col) => { const p = col.split("/"); return p[0] === "clients" && p.length === 3 ? HEAVY[p[2]] || null : null; };
const matches = (d, w) => w.every(([f, op, v]) => { const x = f === "__id" ? d.id : d[f]; return op === "==" ? x === v : op === ">=" ? x >= v : op === "<=" ? x <= v : false; });

// v1.127.0 — Datos de la ficha que son SOLO del coach: viven en private/{cid} (las reglas no dejan que el cliente los lea).
// El resto del panel no se entera: al leer clients/{cid} se juntan y al guardar se separan solos.
export const PRIV = ["notes", "todo", "dismissed", "dates", "payLog", "nextBlock", "blockNotes"]; // nextBlock (v1.128.0): borrador del bloque siguiente · blockNotes (v1.129.0): lo que el coach escribe en el informe del bloque
const uniq = (L) => { const seen = new Set(); return L.filter((x) => { const k = JSON.stringify(x); return seen.has(k) ? false : seen.add(k); }); };
// Si los dos lados tienen algo (un panel con la versión anterior escribió en la ficha), se suman: nunca se pierde uno por el otro
export const joinPriv = (a, b) => (a == null || a === "" ? b ?? a : b == null || b === "" ? a : Array.isArray(a) && Array.isArray(b) ? uniq([...b, ...a]) : a === b ? a : typeof a === "string" && typeof b === "string" ? (b.includes(a) ? b : a.includes(b) ? a : b + "\n" + a) : a);

// Si el servidor rechaza un guardado (permiso, documento muy grande…), se avisa en pantalla en vez de perderse en silencio
function writeError(path, e) { try { window.dispatchEvent(new CustomEvent("ima-write-error", { detail: { path, code: e?.code || "", msg: e?.message || String(e) } })); } catch {} }
// ---------------------------------------------------------- DEMO
const local = {
  mem: new Map(), watchers: new Set(), idb: null, authCbs: [],
  async init() {
    try {
      this.idb = await new Promise((res, rej) => {
        const r = indexedDB.open("coach-demo", 1);
        r.onupgradeneeded = () => r.result.createObjectStore("docs");
        r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error);
        setTimeout(() => rej(new Error("timeout")), 3000);
      });
      await new Promise((res) => {
        const tx = this.idb.transaction("docs").objectStore("docs").openCursor();
        tx.onsuccess = (e) => { const c = e.target.result; if (c) { this.mem.set(c.key, c.value); c.continue(); } else res(); };
        tx.onerror = () => res();
      });
    } catch { this.idb = null; } // sin IndexedDB: los datos viven solo en memoria
    if (!this.mem.has("meta/seeded")) { const { seedDemo } = await import("./demo.js"); await seedDemo(this); }
  },
  persist(path, val) {
    if (!this.idb) return;
    const st = this.idb.transaction("docs", "readwrite").objectStore("docs");
    val === undefined ? st.delete(path) : st.put(val, path);
  },
  notify(path) {
    for (const w of this.watchers) if (w.path === path || w.path === parentOf(path)) w.fire();
  },
  async get(path) { return clean(this.mem.get(path)) || null; },
  async list(col) {
    const out = [];
    for (const [k, v] of this.mem) if (parentOf(k) === col) out.push({ id: k.split("/").pop(), ...clean(v) });
    return out;
  },
  set(path, data, merge = true) {
    try { this.onWrite?.(path); } catch {}
    const prev = merge ? this.mem.get(path) || {} : {};
    // igual que Firestore: los mapas se mezclan campo a campo (antes el demo los reemplazaba y escondía errores)
    const mix = (a, b) => { const o = { ...a }; for (const k in b) if (b[k] !== undefined) o[k] = isMap(b[k]) && isMap(a?.[k]) ? mix(a[k], b[k]) : b[k]; return o; };
    const val = clean(merge ? mix(prev, data) : data);
    this.mem.set(path, val); this.persist(path, val); this.notify(path);
    return Promise.resolve();
  },
  del(path) { this.mem.delete(path); this.persist(path); this.notify(path); return Promise.resolve(); },
  watch(path, cb) {
    const isCol = path.split("/").length % 2 === 1;
    const w = { path, fire: async () => cb(isCol ? await this.list(path) : await this.get(path)) };
    this.watchers.add(w); w.fire();
    return () => this.watchers.delete(w);
  },
  async query(col, wheres) { return (await this.list(col)).filter((d) => matches(d, wheres)); },
  async exists(path) { return !!(await this.get(path)); },
  async getServer(path) { return this.get(path); },
  async listServer(col) { return this.list(col); },
  user: null,
  onAuth(cb) { this.authCbs.push(cb); cb(this.user); },
  async signIn(uid) {
    const u = this.mem.get("users/" + uid); if (!u) throw new Error("Usuario demo no existe");
    this.user = { uid, email: u.email }; try { localStorage.setItem("demo-uid", uid); } catch {}
    this.authCbs.forEach((c) => c(this.user));
  },
  async restore() { let id = null; try { id = localStorage.getItem("demo-uid"); } catch {} if (id && this.mem.has("users/" + id)) this.user = { uid: id, email: this.mem.get("users/" + id).email }; },
  async signOut() { this.user = null; try { localStorage.removeItem("demo-uid"); } catch {} this.authCbs.forEach((c) => c(null)); },
  async createClientAccount(email, pass, name) {
    const uid = "cli-" + Math.random().toString(36).slice(2, 8);
    this.set("users/" + uid, { role: "client", email, name }); return uid;
  },
  whenSynced() { return Promise.resolve(); },
  async signUp() { throw new Error("demo"); }, async sendVerify() {}, async reloadUser() {}, async freshToken() {},
  async resetData() { if (this.idb) this.idb.transaction("docs", "readwrite").objectStore("docs").clear(); try { localStorage.removeItem("demo-uid"); } catch {} }
};

// ---------------------------------------------------------- FIREBASE
const fire = {
  m: {}, app: null, db: null, auth: null, user: null,
  async init() {
    const [a, f, au] = await Promise.all([import(FB + "firebase-app.js"), import(FB + "firebase-firestore.js"), import(FB + "firebase-auth.js")]);
    this.m = { ...a, ...f, ...au };
    this.app = a.initializeApp(CONFIG.firebase);
    this.db = f.initializeFirestore(this.app, { localCache: f.persistentLocalCache({ cacheSizeBytes: f.CACHE_SIZE_UNLIMITED, tabManager: f.persistentMultipleTabManager() }) });
    // La sesión queda guardada en el celular (IndexedDB y, de respaldo, localStorage)
    // v1.90.2: localStorage PRIMERO. En el Android de Joaquín la app "olvidó" la sesión pero sí recordaba su correo (que vive en
    // localStorage): si IndexedDB no abre a tiempo al iniciar, Firebase pasaba a la siguiente opción vacía y mostraba el login.
    // Firebase migra sola la sesión que ya estaba guardada en IndexedDB, así que nadie tiene que volver a entrar.
    this.auth = au.initializeAuth(this.app, { persistence: [au.browserLocalPersistence, au.indexedDBLocalPersistence] });
    try { navigator.storage?.persist?.(); } catch {} // pide al navegador no borrar los datos guardados
  },
  // Lectura rápida y segura:
  // - Si este celular ya descargó ese dato alguna vez, lo muestra al instante desde su copia
  //   local y revisa el servidor en segundo plano (si cambió, la pantalla se actualiza sola).
  // - Si nunca lo descargó, espera al servidor (así nunca muestra vacío algo que sí existe).
  snap: new Map(), lastStale: new Map(), onStale: null, _t: null,
  known(key) { if (this.snap.has(key)) return true; try { return localStorage.getItem("f:" + key) === "1"; } catch { return false; } },
  mark(key, v) { this.snap.set(key, JSON.stringify(v)); try { localStorage.setItem("f:" + key, "1"); } catch {} },
  // v1.105: pasa las claves que cambiaron (el panel recalcula los pendientes solo de esos clientes)
  _sk: new Set(),
  stale(key) {
    const now = Date.now(); this._sk.add(key); if (now - (this.lastStale.get(key) || 0) < 3000) return;
    this.lastStale.set(key, now); clearTimeout(this._t); this._t = setTimeout(() => { const k = [...this._sk]; this._sk.clear(); this.onStale?.(k); }, 150);
  },
  async read(key, server, cache, map, empty) {
    const t0 = Date.now();
    if (this.known(key)) {
      try {
        const v = map(await cache()), j = JSON.stringify(v);
        // lista vacía en el celular: se confirma con el servidor, salvo que ya la haya confirmado vacía desde que se abrió la app
        // (v1.134.1: antes la comida sin fotos esperaba al servidor en cada redibujo y registrar un alimento se sentía lento)
        if (Array.isArray(v) && !v.length && this.snap.get(key) !== "[]") throw 0;
        this.snap.set(key, j);
        server().then((r) => { if ((this.forgotAt.get(key) || 0) >= t0) return; // se guardó algo mientras tanto: manda lo local
          const nv = map(r), nj = JSON.stringify(nv); if (nj !== this.snap.get(key)) { this.snap.set(key, nj); this.memo.set(key, { at: Date.now(), p: Promise.resolve(nv) }); this.stale(key); } }).catch(() => {});
        return v;
      } catch {}
    }
    // v1.99.4: si el servidor no responde en 6 s (señal mala) y el celular tiene una copia, se muestra esa y la respuesta del
    // servidor actualiza la pantalla cuando llegue. Sin copia, se sigue esperando al servidor (nunca muestra vacío algo que existe).
    const srv = server();
    try {
      const r = await Promise.race([srv, new Promise((_, rej) => setTimeout(() => rej("lento"), 6000))]);
      const v = map(r); this.mark(key, v); this.failed.delete(key); return v;
    } catch (e) {
      if (e === "lento") {
        try {
          const v = map(await cache());
          if (!(Array.isArray(v) && !v.length)) {
            this.snap.set(key, JSON.stringify(v)); this.failed.delete(key);
            srv.then((r) => { if ((this.forgotAt.get(key) || 0) >= t0) return; const nv = map(r), nj = JSON.stringify(nv); this.mark(key, nv);
              if (nj !== JSON.stringify(v)) { this.memo.set(key, { at: Date.now(), p: Promise.resolve(nv) }); this.stale(key); } }).catch(() => {});
            return v;
          }
        } catch {}
        try { const v = map(await srv); this.mark(key, v); this.failed.delete(key); return v; } catch {}
      }
      try { const v = map(await cache()); this.failed.delete(key); return v; } catch { this.failed.set(key, Date.now()); return empty; }
    }
  },
  // v1.78.4 — PROTECCIÓN DE DATOS: si un documento importante NO se pudo leer (sin señal y sin copia en el celular), la app recibe
  // null/[] como si estuviera vacío. Escribir encima en ese estado puede borrar lo que hay en el servidor (pasó el 4-dic con la ficha
  // de Joaquín). Por eso, mientras no se logre leer, se BLOQUEAN las escrituras que reemplazan (merge=false o con listas) en:
  // la ficha del cliente, sus rutinas y ajustes, la biblioteca y los accesos. Los registros del día a día (días, sesiones, fotos…)
  // siguen guardándose sin señal como siempre.
  failed: new Map(),
  guarded(path) { const p = path.split("/"); return (p[0] === "clients" && (p.length === 2 || ["routines", "settings"].includes(p[2]))) || p[0] === "library" || p[0] === "access" || p[0] === "users"; },
  risky(data, merge) { if (merge === false) return true; const hasArr = (v) => Array.isArray(v) || (v && typeof v === "object" && !(v instanceof Date) && Object.values(v).some(hasArr)); return hasArr(data); },
  blocked(path, data, merge) {
    if (!this.guarded(path) || !this.failed.has("d:" + path) || !this.risky(data, merge)) return false;
    console.warn("[protección] no se guardó", path, "(no se pudo leer antes)");
    try { window.dispatchEvent(new CustomEvent("ima-blocked", { detail: path })); } catch {}
    return true;
  },
  // Lecturas SOLO del servidor (respaldo): sin conexión lanzan error, nunca devuelven algo incompleto
  async _getServer(path) { const { doc, getDocFromServer } = this.m, s = await getDocFromServer(doc(this.db, path)); return s.exists() ? s.data() : null; },
  async _listServer(col) { const { collection, getDocsFromServer } = this.m, s = await getDocsFromServer(collection(this.db, col)); return s.docs.map((d) => ({ id: d.id, ...d.data() })); },
  async getServer(path) { const id = this.privId(path); if (!id) return this._getServer(path); const [c, p] = await Promise.all([this._getServer(path), this._getServer("private/" + id)]); return this.joined(c, p); },
  async listServer(col) { if (col !== "clients" || !this.priv) return this._listServer(col); const [L, P] = await Promise.all([this._listServer("clients"), this._listServer("private")]), m = new Map(P.map((x) => [x.id, x])); return L.map((c) => this.joined(c, m.get(c.id))); },
  // ---------- Datos privados del coach (private/{cid}). `priv` se prende solo si las reglas nuevas ya están publicadas.
  priv: false,
  privId(path) { const p = path.split("/"); return this.priv && p[0] === "clients" && p.length === 2 ? p[1] : null; },
  joined(c, p) { if (!c || !p) return c; const o = { ...c }; for (const k of PRIV) { const v = joinPriv(c[k], p[k]); if (v !== undefined) o[k] = v; } return o; },
  async startCoach() {
    this.fullEvery = 6; this.priv = lsGet("privOk") === 1; // sin señal: lo último que se supo
    try { await this._getServer("private/_ok"); lsSet("privOk", 1); } catch (e) { if (e?.code === "permission-denied") lsSet("privOk", 0); }
    this.priv = lsGet("privOk") === 1;
    for (const c of ["clients", "library", ...(this.priv ? ["private"] : [])]) this.keepLive(c);
    if (this.priv) this.movePriv().catch((e) => console.warn("private", e));
    return this.priv;
  },
  // Pasa lo privado que siga en la ficha a private/{cid}. Primero se escribe la copia y se espera la confirmación del servidor;
  // recién entonces se borra de la ficha: si algo falla a medias, el dato queda en los dos lados, nunca en ninguno.
  async movePriv() {
    const { doc, setDoc, deleteField } = this.m, P = new Map((await this._listServer("private")).map((x) => [x.id, x])); let n = 0;
    for (const c of await this._listServer("clients")) {
      const ks = PRIV.filter((k) => c[k] !== undefined); if (!ks.length) continue;
      const d = {}; for (const k of ks) { const v = joinPriv(c[k], P.get(c.id)?.[k]); if (v != null) d[k] = v; }
      if (Object.keys(d).length) await setDoc(doc(this.db, "private/" + c.id), clean(d), { merge: true });
      await setDoc(doc(this.db, "clients/" + c.id), Object.fromEntries(ks.map((k) => [k, deleteField()])), { merge: true });
      for (const k of ["d:clients/" + c.id, "c:clients"]) this.memo.delete(k); n++;
    }
    return n;
  },
  // ---------- Colecciones en vivo (solo el panel): fichas y biblioteca siempre al día aunque las cambies desde otro dispositivo.
  // Antes el panel podía mostrar (y volver a guardar) una copia vieja. Con el oyente, además, leerlas ya no consulta al servidor.
  live: new Map(),
  keepLive(col) {
    if (this.live.has(col)) return; this.live.set(col, false);
    const { collection, onSnapshot } = this.m; let first = true;
    onSnapshot(collection(this.db, col), (s) => {
      if (s.metadata?.fromCache && first) return; // aún no confirma el servidor
      const ch = first ? [] : s.docChanges().filter((x) => !x.doc.metadata.hasPendingWrites).map((x) => x.doc.id); first = false; this.live.set(col, true);
      if (!ch.length) return; const c2 = col === "private" ? "clients" : col;
      for (const id of ch) { this.memo.delete(`d:${c2}/${id}`); this.memo.delete(`d:${col}/${id}`); } this.memo.delete("c:" + c2);
      for (const id of ch) this.stale(`d:${c2}/${id}`);
    }, (e) => { console.warn("live", col, e?.code); this.live.delete(col); });
  },
  // Memoria rápida: lo leído en los últimos 20 s se entrega al instante (sin volver a consultar la base),
  // y dos pantallas que piden lo mismo a la vez comparten una sola lectura. Al guardar algo se olvida lo afectado.
  memo: new Map(), forgotAt: new Map(), TTL: 20000,
  remember(key, fn) {
    const m = this.memo.get(key);
    if (m && Date.now() - m.at < this.TTL) return m.p.then(clean);
    const p = fn(); this.memo.set(key, { at: Date.now(), p });
    p.catch(() => this.memo.delete(key));
    return p.then(clean);
  },
  forget(path) {
    const n = Date.now(), col = parentOf(path), q = "q:" + col + "|";
    for (const k of ["d:" + path, "c:" + col, "q:" + col]) { this.memo.delete(k); this.forgotAt.set(k, n); }
    for (const k of [...this.memo.keys()]) if (k.startsWith(q)) this.memo.delete(k);
  },
  async get(path) {
    const id = this.privId(path); if (!id) return this._get(path);
    const [c, p] = await Promise.all([this._get(path), this._get("private/" + id)]); return this.joined(c, p);
  },
  async list(col) {
    if (col !== "clients" || !this.priv) return this._list(col);
    const [L, P] = await Promise.all([this._list("clients"), this._list("private")]), m = new Map(P.map((x) => [x.id, x])); return L.map((c) => this.joined(c, m.get(c.id)));
  },
  _get(path) {
    const { doc, getDoc, getDocFromCache } = this.m, ref = doc(this.db, path);
    if (this.live.get(parentOf(path)) === true) return getDocFromCache(ref).then((s) => (s.exists() ? clean(s.data()) : null), () => null);
    return this.remember("d:" + path, () => this.read("d:" + path, () => getDoc(ref).then((s) => { if (!s.metadata?.fromCache) this.setPartial(path, false); return s; }), () => getDocFromCache(ref), (s) => (s.exists() ? s.data() : null), null));
  },
  // v1.78.3: ¿existe de verdad? Pregunta SOLO al servidor; sin conexión lanza error (nunca dice "no existe" por no poder leer)
  async exists(path) { const { doc, getDocFromServer } = this.m; return (await getDocFromServer(doc(this.db, path))).exists(); },
  // Lista completa de una colección que crece: lo guardado en este dispositivo + lo reciente del servidor
  fullEvery: 24,
  async listHeavy(col, field) {
    const { collection, query, where, documentId, getDocs, getDocsFromCache } = this.m, ref = collection(this.db, col), key = "c:" + col, fk = "full:" + col, t0 = Date.now();
    const map = (s) => s.docs.map((d) => ({ id: d.id, ...d.data() }));
    // para saber si cambió algo: las fotos se comparan por id (compararlas enteras era lo más lento de la pantalla)
    const sig = (L) => (col.endsWith("/photos") ? L.map((x) => x.id + (x.at || "")).join() : JSON.stringify(L));
    const full = () => getDocs(ref).then((s) => { if (!s.metadata?.fromCache) lsSet(fk, { at: Date.now(), n: s.docs.length }); return s; });
    const st = lsGet(fk); let have = null; try { have = map(await getDocsFromCache(ref)); } catch {}
    const whole = st && have && have.length >= st.n;
    if (!whole) return this.read(key, full, () => getDocsFromCache(ref), map, []);
    const recent = Date.now() - st.at < this.fullEvery * 3600e3, cut = dayStr(-RECENT);
    (recent ? getDocs(query(ref, where(field === "__id" ? documentId() : field, ">=", cut))) : full()).then(async () => {
      if ((this.forgotAt.get(key) || 0) >= t0) return; // se guardó algo mientras tanto: manda lo local
      const nv = map(await getDocsFromCache(ref)); if (sig(nv) !== sig(have)) { this.memo.set(key, { at: Date.now(), p: Promise.resolve(nv) }); this.stale(key); }
    }).catch(() => {});
    this.failed.delete(key); return have;
  },
  // Solo los documentos que cumplen la condición: [["week", "==", "S05"]] o [["__id", ">=", "2026-12-21"], …]
  query(col, wheres) {
    const m = this.m, ref = m.query(m.collection(this.db, col), ...wheres.map(([f, op, v]) => m.where(f === "__id" ? m.documentId() : f, op, v))), key = "q:" + col + "|" + JSON.stringify(wheres);
    const map = (s) => s.docs.map((d) => ({ id: d.id, ...d.data() }));
    return this.remember(key, async () => {
      const t0 = Date.now(), st = lsGet("full:" + col), sig = (L) => (col.endsWith("/photos") ? L.map((x) => x.id + (x.at || "")).join() : JSON.stringify(L));
      if (st || this.known(key)) { // ya se bajó antes: se muestra al instante y se confirma por detrás
        try {
          const have = map(await m.getDocsFromCache(ref));
          if (have.length) { m.getDocs(ref).then((s) => { if ((this.forgotAt.get("q:" + col) || 0) >= t0) return; const nv = map(s); if (sig(nv) !== sig(have)) { this.memo.set(key, { at: Date.now(), p: Promise.resolve(nv) }); this.stale(key); } }).catch(() => {}); return have; }
        } catch {}
      }
      return this.read(key, () => m.getDocs(ref), () => m.getDocsFromCache(ref), map, []);
    });
  },
  _list(col) {
    const { collection, getDocs, getDocsFromCache } = this.m, ref = collection(this.db, col);
    if (this.live.get(col) === true) return getDocsFromCache(ref).then((s) => clean(s.docs.map((d) => ({ id: d.id, ...d.data() }))));
    const hf = heavyOf(col); if (hf) return this.remember("c:" + col, () => this.listHeavy(col, hf));
    return this.remember("c:" + col, () => this.read("c:" + col, () => getDocs(ref), () => getDocsFromCache(ref), (s) => s.docs.map((d) => ({ id: d.id, ...d.data() })), []));
  },
  // Importante: NO se espera la respuesta del servidor. Firestore guarda localmente
  // al instante y sube el cambio cuando haya conexión.
  set(path, data, merge = true) {
    const { doc, setDoc } = this.m;
    if (this.blocked(path, data, merge)) return Promise.resolve();
    const pid = this.privId(path);
    if (pid) { // lo privado de la ficha va a private/{cid}
      const pv = {}, pub = {}; for (const [k, v] of Object.entries(data || {})) (PRIV.includes(k) ? pv : pub)[k] = v;
      if (Object.keys(pv).length || merge === false) { this.forget(path); this.set("private/" + pid, pv, merge); if (!Object.keys(pub).length) { try { this.onWrite?.(path); } catch {} return Promise.resolve(); } data = pub; }
    }
    this.forget(path); try { this.onWrite?.(path); } catch {}
    setDoc(doc(this.db, path), clean(data), { merge }).catch((e) => { console.error("set", path, e); writeError(path, e); });
    return Promise.resolve();
  },
  // v1.127.0: si NO se pudo leer lo que había (sin señal y sin copia), una lista nueva se SUMA a la del servidor en vez de reemplazarla
  addTo(path, data) {
    const { doc, setDoc, arrayUnion } = this.m, wrap = (v) => (Array.isArray(v) ? (v.length ? arrayUnion(...v) : undefined) : isMap(v) ? Object.fromEntries(Object.entries(v).map(([k, x]) => [k, wrap(x)]).filter(([, x]) => x !== undefined)) : v);
    this.forget(path); this.setPartial(path, true); try { this.onWrite?.(path); } catch {}
    setDoc(doc(this.db, path), wrap(clean(data)), { merge: true }).catch((e) => { console.error("addTo", path, e); writeError(path, e); });
    return Promise.resolve();
  },
  // `partial`: aquí solo está lo anotado sin haber podido leer el resto; se sigue SUMANDO hasta que el servidor responda
  partial: new Set(lsGet("ima-partial") || []),
  setPartial(path, on) { if (this.partial.has(path) === on) return; on ? this.partial.add(path) : this.partial.delete(path); lsSet("ima-partial", [...this.partial]); },
  unread(path) { return this.failed.has("d:" + path) || this.partial.has(path); },
  del(path) { this.forget(path); const col = parentOf(path); if (heavyOf(col)) { const st = lsGet("full:" + col); if (st) lsSet("full:" + col, { ...st, n: Math.max(0, st.n - 1) }); } const { doc, deleteDoc } = this.m; deleteDoc(doc(this.db, path)).catch(console.error); return Promise.resolve(); },
  watch(path, cb) {
    const { doc, collection, onSnapshot } = this.m;
    const isCol = path.split("/").length % 2 === 1;
    const ref = isCol ? collection(this.db, path) : doc(this.db, path);
    return onSnapshot(ref, (s) => cb(isCol ? s.docs.map((d) => ({ id: d.id, ...d.data() })) : s.exists() ? s.data() : null), (e) => console.error(e));
  },
  whenSynced() { return this.m.waitForPendingWrites(this.db); },
  onAuth(cb) {
    this.m.onAuthStateChanged(this.auth, (u) => {
      this.user = u;
      // v1.78.1: quien entró antes con "Mantener sesión iniciada" desmarcado tenía la sesión guardada solo mientras la app
      // estuviera abierta (el celular cierra las apps instaladas seguido → pedía correo y clave a cada rato). Se pasa a guardada.
      if (u) { try { if (localStorage.getItem("keep") === "0") { localStorage.setItem("keep", "1"); this.m.setPersistence(this.auth, this.m.browserLocalPersistence).catch(() => {}); } } catch {} }
      // v1.90.2: diagnóstico. Si la sesión desaparece sin que nadie tocara "Cerrar sesión", se anota (el coach lo guarda en users/{uid}.lostSessions al volver a entrar, ver app.js onUser)
      try {
        if (u) localStorage.setItem("authUid", u.uid);
        else if (localStorage.getItem("authUid")) { localStorage.removeItem("authUid"); localStorage.setItem("lostSess", JSON.stringify({ at: Date.now(), ver: CONFIG.appVersion, standalone: matchMedia("(display-mode: standalone)").matches, ua: navigator.userAgent.slice(0, 160) })); }
      } catch {}
      cb(u);
    });
  },
  // La sesión SIEMPRE queda guardada en el celular (IndexedDB y, de respaldo, localStorage, como se configuró en init).
  async signIn(email, pass) { await this.m.signInWithEmailAndPassword(this.auth, email, pass); },
  // Cuenta nueva del cliente: queda creada y se le manda el correo de verificación
  async signUp(email, pass) {
    const cred = await this.m.createUserWithEmailAndPassword(this.auth, email, pass);
    try { this.auth.languageCode = "es"; await this.m.sendEmailVerification(cred.user); } catch (e) { console.warn(e); }
  },
  async sendVerify() { this.auth.languageCode = "es"; await this.m.sendEmailVerification(this.auth.currentUser); },
  async reloadUser() { await this.auth.currentUser?.reload(); this.user = this.auth.currentUser; },
  async freshToken() { await this.auth.currentUser?.getIdToken(true); },
  async resetPass(email) { await this.m.sendPasswordResetEmail(this.auth, email); },
  async signOut() { try { localStorage.removeItem("authUid"); } catch {} await this.m.signOut(this.auth); }, // cierre pedido: no cuenta como sesión perdida
  // Crea la cuenta del cliente sin cerrar la sesión del coach (usa una 2ª instancia)
  async createClientAccount(email, pass, name) {
    const sec = this.m.initializeApp(CONFIG.firebase, "sec-" + Date.now());
    const auth2 = this.m.getAuth(sec);
    const cred = await this.m.createUserWithEmailAndPassword(auth2, email, pass);
    const uid = cred.user.uid;
    await this.m.signOut(auth2);
    this.set("users/" + uid, { role: "client", email, name });
    return uid;
  }
};

export const db = DEMO ? local : fire;
export const online = () => navigator.onLine;
