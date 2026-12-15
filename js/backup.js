// v1.78.4 — Respaldo completo de IMA (pedido de Joaquín tras el error del 4-dic: "que los datos estén siempre protegidos").
// Firestore en el plan gratis no guarda historial, así que el respaldo es un archivo .json que Joaquín descarga (computador o
// celular) con TODO: fichas de clientes con todos sus registros, accesos y biblioteca. Se lee SOLO del servidor (sin señal no se
// hace: nunca queda un respaldo incompleto). Restaurar nunca borra nada: vuelve a escribir los documentos del respaldo.
import { db } from "./db.js";
import { CONFIG } from "./config.js";
import { act, toast, sheet, closeSheet, $ } from "./ui.js";
import { esc, ymd, fmtDate } from "./util.js";
import { refresh } from "./state.js";

const SUBS = ["routines", "settings", "days", "sessions", "checkins", "feedbacks", "fbreplies", "sretros", "pains", "photos", "measures", "skinfolds", "exnotes", "prenotes", "foods", "transcripts", "videos", "audios"];
const strip = ({ id, ...rest }) => rest;
let INFO = null; // library/backup = { at, size, clients }
export async function loadBackupInfo() { INFO = (await db.get("library/backup").catch(() => null)) || {}; return INFO; }
// Aviso en "Hoy" si el último respaldo tiene más de 7 días
export function backupNote() {
  if (!INFO) return "";
  const days = INFO.at ? Math.floor((Date.now() - INFO.at) / 864e5) : null;
  if (days !== null && days < 7) return "";
  return `<div class="bkn"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3 5 6v6c0 4 3 7 7 9 4-2 7-5 7-9V6z"/></svg><span>${days === null ? "Aún no tienes un respaldo de IMA." : `Tu último respaldo fue hace ${days} días.`} <span class="small">Descárgalo una vez a la semana: si algo falla, con él se recupera todo.</span></span><button class="bknb" data-a="bkOpen">Respaldar ahora</button></div>`;
}

async function buildBackup(prog) {
  const out = { type: "ima-backup", ver: CONFIG.appVersion, at: Date.now(), library: {}, access: {}, users: {}, clients: {} };
  for (const d of await db.listServer("library")) out.library[d.id] = strip(d);
  for (const d of await db.listServer("access")) out.access[d.id] = strip(d);
  for (const d of await db.listServer("users").catch(() => [])) out.users[d.id] = strip(d);
  const cs = await db.listServer("clients");
  let k = 0;
  for (const c of cs) {
    prog(`${++k} de ${cs.length}: ${c.name || c.id}`);
    const e = (out.clients[c.id] = { doc: strip(c), subs: {} });
    const L = await Promise.all(SUBS.map((s) => db.listServer(`clients/${c.id}/${s}`)));
    SUBS.forEach((s, i) => { if (L[i].length) e.subs[s] = Object.fromEntries(L[i].map((d) => [d.id, strip(d)])); });
  }
  return out;
}
const countDocs = (e) => Object.values(e.subs || {}).reduce((t, x) => t + Object.keys(x).length, 0);

act("bkOpen", () => {
  sheet("Respaldo de IMA", `<p class="small">Descarga un archivo con <b>todo</b>: tus clientes con todos sus registros (días, entrenamientos, check-ins, fotos, audios…), accesos y biblioteca. Guárdalo en tu computador o en Drive.</p>
  ${INFO?.at ? `<p class="muted small">Último respaldo: ${fmtDate(ymd(new Date(INFO.at)))} · ${INFO.clients || "?"} clientes</p>` : ""}
  <button class="btn primary big block" data-a="bkGo">⬇ Descargar respaldo ahora</button><p class="muted small" id="bkSt"></p>
  <hr><p class="small"><b>Recuperar un cliente</b> desde un respaldo (no borra nada: vuelve a poner lo que había en el archivo).</p>
  <input type="file" id="bkF" accept=".json,application/json"><div id="bkR"></div>`);
  $("#bkF").onchange = async (ev) => {
    const f = ev.target.files[0]; if (!f) return;
    let data; try { data = JSON.parse(await f.text()); } catch { return toast("No se pudo leer el archivo"); }
    if (data.type !== "ima-backup") return toast("Este archivo no es un respaldo de IMA");
    BK = data;
    $("#bkR").innerHTML = `<p class="muted small">Respaldo del ${fmtDate(ymd(new Date(data.at)))} (v${esc(data.ver || "")})</p>
      <label>Cliente<select id="bkC">${Object.entries(data.clients).map(([id, e]) => `<option value="${esc(id)}">${esc(e.doc.name || id)} · ${countDocs(e)} registros</option>`).join("")}</select></label>
      <label class="chkrow"><input type="checkbox" id="bkD" checked> Su ficha como estaba (datos, metas, plan de alimentación, calendario de entrenamiento, etapas)</label>
      <label class="chkrow"><input type="checkbox" id="bkS" checked> Los registros que ya no están (días, entrenamientos, rutinas, check-ins, fotos…). Los que existen no se tocan.</label>
      <label>Para confirmar, escribe su nombre<input id="bkN"></label><button class="btn danger block" data-a="bkRestore">Recuperar</button>`;
  };
});
let BK = null;
act("bkGo", async (el) => {
  el.disabled = true; const st = $("#bkSt");
  try {
    const data = await buildBackup((t) => (st.textContent = "Leyendo " + t));
    const json = JSON.stringify(data), blob = new Blob([json], { type: "application/json" }), a = document.createElement("a");
    a.href = URL.createObjectURL(blob); a.download = `IMA-respaldo-${ymd()}.json`; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 60000);
    const n = Object.keys(data.clients).length; INFO = { at: data.at, size: blob.size, clients: n };
    db.set("library/backup", INFO);
    st.textContent = `Listo ✓ ${n} clientes · ${(blob.size / 1048576).toFixed(1)} MB. Revisa tus Descargas.`;
  } catch (e) { console.error(e); st.textContent = "No se pudo hacer el respaldo (¿sin señal?). No se descargó nada incompleto: inténtalo de nuevo con conexión."; }
  el.disabled = false;
});
act("bkRestore", async () => {
  const id = $("#bkC").value, e = BK?.clients?.[id]; if (!e) return;
  const first = (e.doc.name || "").split(" ")[0].toLowerCase();
  if (($("#bkN").value || "").trim().toLowerCase() !== first) return toast(`Escribe "${(e.doc.name || "").split(" ")[0]}" para confirmar`);
  const wDoc = $("#bkD").checked, wSubs = $("#bkS").checked; if (!wDoc && !wSubs) return toast("Marca qué quieres recuperar");
  let k = 0;
  try {
    if (wDoc) { await db.set("clients/" + id, e.doc); k++; }
    if (wSubs) for (const [s, docs] of Object.entries(e.subs || {})) {
      const now = new Set((await db.listServer(`clients/${id}/${s}`)).map((d) => d.id)); // sin señal: error y no se escribe nada a ciegas
      for (const [did, d] of Object.entries(docs)) if (!now.has(did)) { await db.set(`clients/${id}/${s}/${did}`, d, false); k++; }
    }
  } catch (err) { console.error(err); return toast("No se pudo recuperar (¿sin señal?). Inténtalo de nuevo con conexión."); }
  closeSheet(); toast(`Recuperado ✓ ${e.doc.name}: ${k} documentos`, 5000); refresh();
});
