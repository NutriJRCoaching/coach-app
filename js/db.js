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
    const val = clean({ ...prev, ...data });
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
    this.db = f.initializeFirestore(this.app, { localCache: f.persistentLocalCache({ tabManager: f.persistentMultipleTabManager() }) });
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
        if (Array.isArray(v) && !v.length) throw 0; // lista vacía en el celular: mejor confirmar con el servidor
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
  async getServer(path) { const { doc, getDocFromServer } = this.m, s = await getDocFromServer(doc(this.db, path)); return s.exists() ? s.data() : null; },
  async listServer(col) { const { collection, getDocsFromServer } = this.m, s = await getDocsFromServer(collection(this.db, col)); return s.docs.map((d) => ({ id: d.id, ...d.data() })); },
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
  forget(path) { const n = Date.now(); for (const k of ["d:" + path, "c:" + parentOf(path)]) { this.memo.delete(k); this.forgotAt.set(k, n); } },
  get(path) {
    const { doc, getDoc, getDocFromCache } = this.m, ref = doc(this.db, path);
    return this.remember("d:" + path, () => this.read("d:" + path, () => getDoc(ref), () => getDocFromCache(ref), (s) => (s.exists() ? s.data() : null), null));
  },
  // v1.78.3: ¿existe de verdad? Pregunta SOLO al servidor; sin conexión lanza error (nunca dice "no existe" por no poder leer)
  async exists(path) { const { doc, getDocFromServer } = this.m; return (await getDocFromServer(doc(this.db, path))).exists(); },
  list(col) {
    const { collection, getDocs, getDocsFromCache } = this.m, ref = collection(this.db, col);
    return this.remember("c:" + col, () => this.read("c:" + col, () => getDocs(ref), () => getDocsFromCache(ref), (s) => s.docs.map((d) => ({ id: d.id, ...d.data() })), []));
  },
  // Importante: NO se espera la respuesta del servidor. Firestore guarda localmente
  // al instante y sube el cambio cuando haya conexión.
  set(path, data, merge = true) {
    const { doc, setDoc } = this.m;
    if (this.blocked(path, data, merge)) return Promise.resolve();
    this.forget(path); try { this.onWrite?.(path); } catch {}
    setDoc(doc(this.db, path), clean(data), { merge }).catch((e) => { console.error("set", path, e); writeError(path, e); });
    return Promise.resolve();
  },
  del(path) { this.forget(path); const { doc, deleteDoc } = this.m; deleteDoc(doc(this.db, path)).catch(console.error); return Promise.resolve(); },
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
