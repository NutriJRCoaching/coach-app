// v1.81.0 (Joaquín): leer la tabla nutricional desde una foto de la etiqueta.
// Lector de texto gratuito que corre en el mismo celular (Tesseract.js, desde jsdelivr): la foto no se sube a ningún servidor.
// La primera vez descarga el lector (~10 MB) y luego queda en el caché del navegador.
// parseLabel() es puro (sin navegador) para poder probarlo aparte.
// v1.126.0 (caja de bombones de Joaquín: 471 kcal leídas como 8): el texto corrido mezclaba filas y perdía comas y columnas. Ahora:
//  (1) se busca dónde está la tabla en la foto completa, (2) se recorta de la foto ORIGINAL (más grande y nítida) y se lee de varias
//  formas, usando la POSICIÓN de cada palabra para armar filas y columnas, (3) cada lectura "vota" por un número y se elige la
//  combinación que cuadra: 100 g × porción ≈ por porción, y 4·CHO + 4·prot + 9·lípidos ≈ kcal. Lo que no se puede confirmar NO se llena.

const TESS = "https://cdn.jsdelivr.net/npm/tesseract.js@5/dist/tesseract.min.js";
let loading = null;
function loadTesseract() {
  if (window.Tesseract) return Promise.resolve(window.Tesseract);
  return (loading ||= new Promise((ok, bad) => {
    const s = document.createElement("script"); s.src = TESS; s.async = true;
    s.onload = () => ok(window.Tesseract); s.onerror = () => { loading = null; bad(new Error("No se pudo descargar el lector de etiquetas")); };
    document.head.appendChild(s);
  }));
}

// ---------- Preparar la foto (también se usa desde node para probar: makeCanvas(w, h))
// Tamaño de la foto completa: el lado largo entre 1400 y 2200 px (achica las fotos enormes del celular y agranda las chicas).
const fitScale = (img) => { const m = Math.max(img.width, img.height); return Math.max(1400 / m, Math.min(1, 2200 / m)); };
// Dibuja la foto girada `rot` grados. Con `box` (en px de la foto completa ya girada) dibuja solo ese recorte, `zoom` veces más grande.
function drawPhoto(img, makeCanvas, rot = 0, box = null, zoom = 1) {
  const s = fitScale(img), w = Math.round(img.width * s), h = Math.round(img.height * s), side = Math.abs(Math.round(rot / 90)) % 2 === 1;
  const W = side ? h : w, H = side ? w : h, b = box || { x0: 0, y0: 0, x1: W, y1: H };
  const c = makeCanvas(Math.max(1, Math.round((b.x1 - b.x0) * zoom)), Math.max(1, Math.round((b.y1 - b.y0) * zoom))), x = c.getContext("2d");
  x.save(); x.scale(zoom, zoom); x.translate(W / 2 - b.x0, H / 2 - b.y0); x.rotate((rot * Math.PI) / 180); x.drawImage(img, -w / 2, -h / 2, w, h); x.restore();
  return c;
}
function grayOf(c) {
  const x = c.getContext("2d"), im = x.getImageData(0, 0, c.width, c.height), d = im.data, g = new Float32Array(c.width * c.height);
  for (let i = 0, p = 0; i < d.length; i += 4, p++) g[p] = 0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2];
  return { x, im, g, w: c.width, h: c.height };
}
// Umbral local (Bradley): cada punto se compara con el promedio de su alrededor → texto negro sobre blanco aunque haya sombra.
// Si la mayor parte queda negra (letras blancas sobre fondo oscuro), se invierte.
function binarize(c) {
  const { x, im, g, w, h } = grayOf(c), d = im.data, I = new Float64Array((w + 1) * (h + 1));
  for (let yy = 0; yy < h; yy++) { let row = 0; for (let xx = 0; xx < w; xx++) { row += g[yy * w + xx]; I[(yy + 1) * (w + 1) + xx + 1] = I[yy * (w + 1) + xx + 1] + row; } }
  const r = Math.max(8, Math.round(Math.max(w, h) / 40)), out = new Uint8Array(w * h); let dark = 0;
  for (let yy = 0; yy < h; yy++) {
    const y0 = Math.max(0, yy - r), y1 = Math.min(h, yy + r + 1);
    for (let xx = 0; xx < w; xx++) {
      const x0 = Math.max(0, xx - r), x1 = Math.min(w, xx + r + 1), n = (y1 - y0) * (x1 - x0);
      const sum = I[y1 * (w + 1) + x1] - I[y0 * (w + 1) + x1] - I[y1 * (w + 1) + x0] + I[y0 * (w + 1) + x0];
      const v = g[yy * w + xx] * n < sum * 0.85 ? 0 : 255; out[yy * w + xx] = v; if (!v) dark++;
    }
  }
  const inv = dark > w * h * 0.5;
  for (let p = 0, i = 0; p < out.length; p++, i += 4) { const v = inv ? 255 - out[p] : out[p]; d[i] = d[i + 1] = d[i + 2] = v; d[i + 3] = 255; }
  x.putImageData(im, 0, 0); return c;
}
// Canal más oscuro de cada punto: letras de color (rojas, azules) sobre fondo claro, o blancas sobre un color, quedan con más contraste.
// Si el fondo queda oscuro, se invierte (el lector prefiere letra oscura sobre claro).
function darkest(c) {
  const x = c.getContext("2d"), im = x.getImageData(0, 0, c.width, c.height), d = im.data, m = [];
  for (let i = 0; i < d.length; i += 4) { const v = Math.min(d[i], d[i + 1], d[i + 2]); d[i] = d[i + 1] = d[i + 2] = v; if (i % 116 === 0) m.push(v); }
  m.sort((a, b) => a - b);
  if ((m[m.length >> 1] || 255) < 90) for (let i = 0; i < d.length; i += 4) d[i] = d[i + 1] = d[i + 2] = 255 - d[i];
  x.putImageData(im, 0, 0); return c;
}
// Gris con contraste estirado, sin quemar las zonas claras/oscuras
function stretch(c) {
  const { x, im, g } = grayOf(c), d = im.data, s = Array.from(g.filter((_, i) => i % 7 === 0)).sort((a, b) => a - b);
  const lo = s[Math.floor(s.length * 0.02)] || 0, hi = s[Math.floor(s.length * 0.98)] || 255, k = 255 / Math.max(30, hi - lo);
  for (let p = 0, i = 0; p < g.length; p++, i += 4) { const v = Math.max(0, Math.min(255, (g[p] - lo) * k)); d[i] = d[i + 1] = d[i + 2] = v; }
  x.putImageData(im, 0, 0); return c;
}

// Inclinación de la foto (grados): se prueba girar de −12° a 12° y gana el ángulo donde las filas de texto quedan más
// "marcadas" (máxima varianza de la cantidad de negro por fila). Con la foto chueca el lector se salta filas enteras.
function skewOf(c) {
  const { g, w, h } = grayOf(binarize(c)), st = Math.max(1, Math.round(Math.max(w, h) / 500)), pts = [];
  for (let y = 0; y < h; y += st) for (let x = 0; x < w; x += st) if (g[y * w + x] < 128) pts.push(x, y);
  if (pts.length < 200) return 0;
  let best = 0, bv = -1;
  const test = (a) => { const t = (a * Math.PI) / 180, sn = Math.sin(t), cs = Math.cos(t), bins = new Float64Array(Math.ceil((w + h) / st) + 2);
    for (let i = 0; i < pts.length; i += 2) bins[Math.round((pts[i + 1] * cs - pts[i] * sn + w) / st)]++;
    let m = 0; for (const b of bins) m += b; m /= bins.length; let v = 0; for (const b of bins) v += (b - m) ** 2; if (v > bv) { bv = v; best = a; } };
  for (let a = -12; a <= 12; a += 1) test(a);
  const a0 = best; for (let a = a0 - 0.9; a <= a0 + 0.9; a += 0.3) test(Math.round(a * 10) / 10);
  return -best; // si las filas suben hacia la derecha, hay que girar en sentido horario (hasta v1.125 giraba al revés y la dejaba el doble de chueca)
}

// Palabras con su posición (Tesseract entrega data.words)
const wordsOf = (data) => (data.words || []).filter((w) => w.text?.trim() && w.bbox).map((w) => ({ t: w.text.trim(), c: Math.max(0.2, (w.confidence || 0) / 100), ...w.bbox }));
const median = (a) => { const s = [...a].sort((x, y) => x - y); return s[s.length >> 1] || 0; };
const isKw = (w) => /[a-z]{4}/.test(fold(w.t)) && KW.test(fold(w.t));
// Dónde está la tabla: el rectángulo de las palabras conocidas (energía, proteínas, grasas…) + espacio a la derecha para las columnas
function tableBox(words, W, H) {
  let k = words.filter(isKw); if (k.length < 3) return null;
  const hh = median(k.map((w) => w.y1 - w.y0)), mx = median(k.map((w) => w.x0)), my = median(k.map((w) => w.y0));
  k = k.filter((w) => Math.abs(w.x0 - mx) < hh * 22 && Math.abs(w.y0 - my) < hh * 22); if (k.length < 3) return null;
  const x0 = Math.min(...k.map((w) => w.x0)), kx1 = Math.max(...k.map((w) => w.x1)), y0 = Math.min(...k.map((w) => w.y0)), y1 = Math.max(...k.map((w) => w.y1)), lw = kx1 - x0;
  const right = Math.max(kx1 + lw * 0.6, ...words.filter((w) => /\d/.test(w.t) && w.y0 > y0 - hh && w.y1 < y1 + hh && w.x0 > x0 && w.x0 < kx1 + lw * 1.5).map((w) => w.x1 + lw * 0.15));
  return { h: hh, x0: Math.max(0, x0 - hh * 2), y0: Math.max(0, y0 - hh * 3), x1: Math.min(W, right), y1: Math.min(H, y1 + hh * 3) };
}
// Lee la foto con un "worker" de Tesseract ya creado. Exportada para probarla en node (toInput: canvas → lo que acepta recognize).
export async function readWith(worker, img, makeCanvas, toInput = (c) => c, onProgress = () => {}) {
  const sets = [], texts = [];
  const read = async (canvas, psm) => {
    await worker.setParameters({ tessedit_pageseg_mode: psm, preserve_interword_spaces: "1" });
    const { data } = await worker.recognize(toInput(canvas));
    texts.push(data.text || ""); return { words: wordsOf(data), text: data.text || "" };
  };
  onProgress("Buscando la tabla…");
  const sk = skewOf(drawPhoto(img, makeCanvas)), rot0 = Math.abs(sk) >= 0.6 ? sk : 0;
  let rot = rot0, box = null, first = null;
  for (const [r, prep, psm] of [[rot0, binarize, "6"], [rot0, stretch, "11"], [90, binarize, "6"], [270, binarize, "6"]]) {
    const c = drawPhoto(img, makeCanvas, r), W = c.width, H = c.height, q = await read(prep(c), psm);
    first ||= q; box = tableBox(q.words, W, H);
    if (box) { rot = r; first = q; break; }
  }
  if (!box) return { ...solve([rowsOfText(first.text)]), text: texts.join("\n-----\n") };
  sets.push(rowsOfWords(first.words));
  // Recorte de la tabla, con letras de ~`px` de alto; se vuelve a enderezar porque la tabla puede ir más chueca que el resto de la foto
  const zoomFor = (px) => Math.min(px / box.h, 2400 / Math.max(box.x1 - box.x0, box.y1 - box.y0), 3 / fitScale(img));
  const extra = skewOf(drawPhoto(img, makeCanvas, rot, box, Math.min(1, zoomFor(30))));
  const crop = (px) => { // gira el recorte alrededor de su centro
    const z = zoomFor(px), c0 = drawPhoto(img, makeCanvas, rot, box, z); if (Math.abs(extra) < 0.4) return c0;
    const c = makeCanvas(c0.width, c0.height), x = c.getContext("2d");
    x.fillStyle = "#888"; x.fillRect(0, 0, c.width, c.height); x.translate(c.width / 2, c.height / 2); x.rotate((extra * Math.PI) / 180); x.drawImage(c0, -c0.width / 2, -c0.height / 2); return c;
  };
  // PSM 11 (texto suelto) lee cada número por separado y es el que menos se equivoca en las columnas; los otros confirman
  const tries = [[60, darkest, "11"], [42, darkest, "11"], [50, stretch, "11"], [60, darkest, "4"], [42, binarize, "6"], [75, stretch, "6"]];
  let r = null; const t0 = Date.now();
  for (let i = 0; i < tries.length; i++) {
    const [px, prep, psm] = tries[i]; onProgress(`Leyendo la tabla… (${i + 1})`);
    sets.push(rowsOfWords((await read(prep(crop(px)), psm)).words));
    r = solve(sets); if (i >= 1 && (r.sure || Date.now() - t0 > 25000)) break; // v1.140: en un celular lento no se hace esperar más
  }
  return { ...r, text: texts.join("\n-----\n") };
}

// v1.140: el lector queda abierto entre una foto y otra (abrirlo es buena parte de la espera) y se empieza a abrir apenas se
// toca "Sacar foto", mientras la persona encuadra. Tras 3 minutos sin uso se cierra para liberar memoria.
let worker = null, idle = null, progress = () => {};
const closeLater = () => { clearTimeout(idle); idle = setTimeout(async () => { const w = worker; worker = null; (await w?.catch(() => null))?.terminate(); }, 180000); };
export function warmLabel() {
  clearTimeout(idle);
  return (worker ||= loadTesseract()
    .then((T) => T.createWorker("spa", 1, { logger: (m) => m.status === "recognizing text" && progress(`Leyendo la etiqueta… ${Math.round(m.progress * 100)}%`) }))
    .catch((e) => { worker = null; throw e; }));
}
let queue = Promise.resolve(); // una foto a la vez
export function readLabel(file, onProgress = () => {}) {
  const run = async () => {
    onProgress("Preparando la foto…");
    const opening = warmLabel(); opening.catch(() => {});
    const bmp = await createImageBitmap(file, { imageOrientation: "from-image" }).catch(() => createImageBitmap(file));
    onProgress("Abriendo el lector… (la primera vez tarda más)");
    const w = await opening; progress = onProgress;
    const mk = (a, b) => { const c = document.createElement("canvas"); c.width = a; c.height = b; return c; };
    try { return await readWith(w, bmp, mk, (c) => c, onProgress); }
    catch (e) { worker = null; w.terminate(); throw e; }
    finally { progress = () => {}; closeLater(); }
  };
  return (queue = queue.then(run, run));
}

// ---------- Interpretar lo leído (puro, sin navegador) ----------
const fold = (s) => s.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
const KW = /nutricional|porci|energ|prote|grasa|lipid|hidrat|carbohid|azuc|sodio|disp|satur/;
const KEYS = ["kcal", "cho", "fat", "prot"];
// Qué dato trae cada fila (0 = ninguno). El lector a veces se come el comienzo ("FW de C. disp." = H. de C. disp.)
const ROWS = {
  kcal: (l) => (/energ|calor|kcal|\bener/.test(l) && !/grasa/.test(l) ? 1 : 0),
  prot: (l) => (/prote|teina/.test(l) ? 1 : 0),
  fat: (l) => (/satu|trans|mono|poli|insat|colest|azuc|carb|hidra|disp/.test(l) ? 0 : /grasa|lipid/.test(l) ? (/tot/.test(l) ? 1 : 0.6) : /\btotal\b/.test(l) ? 0.3 : 0),
  cho: (l) => (/azuc|fibra/.test(l) ? 0 : /disp/.test(l) ? 1 : /h\.?\s*(de)?\s*c\b|\bde\s*c\b|hidrat|carbohid/.test(l) ? 0.8 : 0),
};
// Número de una casilla → lecturas posibles [{v, w}]. w < 1 = hubo que suponer algo (coma perdida, la "g" leída como 9)
function numOpts(t) {
  const s = t.replace(/(?<=[\d.,])[oO]|^[oO](?=[.,]?\d)/g, "0").replace(/(?<=[\d.,])[lI|]|^[lI|](?=[.,]?\d)/g, "1").replace(/^[<~"'“”*.,:;—-]+|(?<=\d)(g|gr|grs|mg|ml|kcal|kj)?[*.,:;"'“”—-]*$/gi, "");
  const m = s.match(/^(\d{1,4})(?:[.,](\d{1,2}))?$/); if (!m) return [];
  const [, a, d] = m;
  if (d == null && /^0\d/.test(a)) return [{ v: +("0." + a.slice(1)), w: 0.8, rep: true }]; // "075" = 0,75
  const cut = /\d[.,]$/.test(t), o = [{ v: +(a + (d ? "." + d : "")), w: cut ? 0.4 : 1 }]; // "4," = se cortó el decimal
  if (d == null && a.length >= 2 && !cut) o.push({ v: +a / 10, w: 0.7, rep: true });
  if (d == null && a.length >= 3 && a.endsWith("9")) o.push({ v: +a.slice(0, -1), w: 0.3, rep: true });
  if (d?.length === 2 && d[1] === "9") { // "5,79" casi siempre es "5,7 g"; bajo 1 sí hay etiquetas con 2 decimales (0,19)
    if (+a >= 1) { o[0].w = 0.4; o.push({ v: +`${a}.${d[0]}`, w: 0.9 }); } else o.push({ v: +`${a}.${d[0]}`, w: 0.5, rep: true });
  }
  return o;
}
// Junta las palabras en filas siguiendo la línea de texto (aguanta que la tabla suba o baje un poco hacia la derecha)
function rowsOfWords(words) {
  const ws = words.filter((w) => /[a-z0-9]/i.test(w.t)), H = median(ws.filter(isKw).map((w) => w.y1 - w.y0)) || median(ws.map((w) => w.y1 - w.y0)) || 1, rows = [];
  const mid = (w) => (w.y0 + w.y1) / 2;
  for (const w of ws.filter((w) => w.y1 - w.y0 > H * 0.35 && w.y1 - w.y0 < H * 2.2).sort((a, b) => a.x0 - b.x0)) {
    let best = null, bd = H * 0.55;
    for (const r of rows) { const l = r[r.length - 1]; if (w.x0 < l.x1 - H * 0.4) continue; const d = Math.abs(mid(w) - mid(l)); if (d < bd) { bd = d; best = r; } }
    if (best) best.push(w); else rows.push([w]);
  }
  return rows.sort((a, b) => mid(a[0]) - mid(b[0]));
}
const rowsOfText = (text) => text.split(/\r?\n/).filter((l) => l.trim()).map((l) => [...l.matchAll(/\S+/g)].map((m) => ({ t: m[0], c: 0.8, x0: m.index, x1: m.index + m[0].length })));

// Una lectura → tamaño de porción, orden de las columnas y números de cada fila
function readRows(rows) {
  const out = { portions: [], order: null, any100: false, cells: [], kw: 0 };
  for (const r of rows) {
    const line = r.map((w) => w.t).join(" "), f = fold(line);
    if (KW.test(f)) out.kw++;
    const h100 = r.find((w) => /^100(g|ml|9|0|q)?$/i.test(w.t)), hPor = r.find((w) => /^\(?porci/.test(fold(w.t)));
    if (h100) out.any100 = true;
    if (h100 && hPor && !/porciones/.test(f)) { out.order = h100.x0 < hPor.x0 ? "100" : "por"; continue; }
    if (hPor && !/porciones/.test(f)) { // "Porción: 30 g (1 taza)", "Porción: 1 bombón (17,9g)"; la "g" a veces sale como 9, q, y o 0
      for (const m of f.matchAll(/(\d+(?:[.,]\d+)?)\s*(?:g|gr|grs|ml|cc|y|q)\b/g)) out.portions.push([+m[1].replace(",", "."), 1]);
      const p = f.match(/\((\d+(?:[.,]\d+)?)\s*[90]\)/); // "(17,99)" = (17,9g); "(1790)" = (17,9g) sin la coma
      if (p) { const v = p[1].replace(/[.,]$/, "").replace(",", "."); out.portions.push([+v, 0.8]); if (!/[.,]/.test(v) && v.length > 2) out.portions.push([+v / 10, 0.5]); }
      const q = f.match(/(\d+(?:[.,]\d+)?)\s+9\b/); if (q) out.portions.push([+q[1].replace(",", "."), 0.7]);
      continue;
    }
    // números a la derecha del nombre, sin lo que va entre paréntesis "(g)" (a veces leído "(9)", "lo)", "(9") ni los %
    let open = 0; const n = [];
    for (const w of r) {
      const t = w.t; if (/[([]/.test(t) && !/[)\]]/.test(t)) { open = /^[([]\w{1,2}$/.test(t) ? 0 : 2; continue; }
      if (/[)\]]/.test(t)) { open = 0; continue; } if (/%/.test(t)) continue;
      const sub = /^\d+([.,]\d+)?\/\d+/.test(t) ? t.split("/") : [t]; if (open && sub.length < 2) { open--; continue; }
      for (const s of sub) { const o = numOpts(s); if (o.length) n.push({ o, c: w.c, x: (w.x0 + w.x1) / 2 }); }
    }
    for (const k of KEYS) {
      const wt = ROWS[k](f); if (!wt || !n.length || (k !== "kcal" && ROWS.kcal(f) && /energ|kcal/.test(f))) continue;
      let m = n;
      if (k === "kcal") { // "1590/380" (kJ/kcal): fuera los kJ (≈ 4,18 × kcal); si la fila es solo de kJ, se pasa a kcal
        m = n.filter((a) => !n.some((b) => b !== a && b.o[0].v > 0 && Math.abs(a.o[0].v / b.o[0].v - 4.184) < 0.12));
        if (/kj/.test(f) && !/kcal/.test(f)) m = m.map((a) => ({ ...a, o: [{ v: Math.round(a.o[0].v / 4.184), w: 0.8 }] }));
      }
      out.cells.push({ k, wt, n: m });
    }
  }
  // Columnas: con las filas que traen 2 números se sabe dónde va cada una, y así se ubica el número de una fila incompleta
  const two = out.cells.filter((c) => c.n.length >= 2), xa = median(two.map((c) => c.n[0].x)), xb = median(two.map((c) => c.n[1].x));
  for (const c of out.cells) {
    if (!two.length) c.cols = [c.n, []];
    else if (c.n.length === 1) c.cols = Math.abs(c.n[0].x - xa) <= Math.abs(c.n[0].x - xb) ? [c.n, []] : [[], c.n];
    else { const lim = (xa + xb) / 2, far = xb + (xb - xa) * 0.6; c.cols = [c.n.filter((v) => v.x < lim), c.n.filter((v) => v.x >= lim && v.x < far)]; if (!c.cols[0].length && !c.cols[1].length) c.cols = [[c.n[0]], [c.n[1]]]; }
  }
  out.twoCols = two.length > 0;
  return out;
}

// Junta todas las lecturas y elige los números que cuadran entre sí
function solve(sets) {
  const R = sets.map(readRows), kw = Math.max(0, ...R.map((r) => r.kw)), twoCols = R.some((r) => r.twoCols);
  const add = (M, v, w, rep) => { const e = M.get(v) || { v, w: 0, rep: true }; e.w += w; if (!rep) e.rep = false; M.set(v, e); };
  const col = Object.fromEntries(KEYS.map((k) => [k, [new Map(), new Map()]])), pm = new Map();
  for (const r of R) {
    for (const [v, w] of r.portions) if (v > 0 && v <= 1000) add(pm, v, w);
    for (const c of r.cells) c.cols.forEach((L, i) => L.forEach((n) => n.o.forEach((o) => { if (c.k === "kcal" ? o.v <= 950 : o.v <= 100) add(col[c.k][i], o.v, o.w * n.c * c.wt, o.rep); })));
  }
  const top = (M, n) => [...M.values()].sort((a, b) => b.w - a.w).slice(0, n);
  const ports = [...top(pm, 4), null], ord = R.reduce((a, r) => a + (r.order === "100" ? 1 : r.order === "por" ? -1 : 0), 0);
  const any100 = R.some((r) => r.any100 || r.order);
  // Qué es la primera columna: lo que dice el encabezado; sin encabezado se prueban las dos (en Chile casi siempre 100 g primero)
  const orders = !twoCols ? [any100 ? 0 : 1] : ord > 0 ? [0] : ord < 0 ? [1] : [0, 1];
  // ¿100 g × porción / 100 = por porción? Se tolera solo el redondeo de la etiqueta
  const dec = (v) => (Number.isInteger(v) ? 0.5 : Number.isInteger(Math.round(v * 1000) / 100) ? 0.05 : 0.005);
  const agree = (a, b, p) => Math.abs((a * p) / 100 - b) <= dec(b) * 1.3 + (dec(a) * p) / 100 + 0.015 * b;
  let best = null; const all = [];
  for (const p of ports) for (const o of orders) {
    const L = KEYS.map((k) => {
      const A = [...top(col[k][o], 7), null], B = twoCols || o ? [...top(col[k][1 - o], 7), null] : [null], P = [];
      for (const a of A) for (const b of B) {
        if (!a && !b) continue; const ok = !!(a && b && p && (a.v || b.v || a.v === b.v) && agree(a.v, b.v, p.v));
        if (a && b && p && !ok) continue; // las dos columnas se contradicen: una está mal leída
        P.push({ a, b, ok, rep: !!((a?.rep ?? true) && (b?.rep ?? true)), s: Math.min(3, a?.w || 0) + Math.min(3, b?.w || 0) + (ok ? 2 : 0), v: a ? a.v : p ? (b.v / p.v) * 100 : b.v });
      }
      return P.sort((x, y) => y.s - x.s).slice(0, 9);
    });
    const base = (p ? Math.min(2, p.w) : 0) + (o === 0 ? 0.5 : 0);
    const go = (i, sel, s) => {
      if (i < 4) { for (const c of L[i]) go(i + 1, [...sel, c], s + c.s); if (!L[i].length) go(i + 1, [...sel, null], s); return; }
      let err = null;
      if (sel.every(Boolean)) {
        const [k, c, f, pr] = sel.map((x) => x.v), calc = 4 * c + 9 * f + 4 * pr, mix = !p && sel.some((x) => !x.a) && sel.some((x) => x.a);
        err = mix || c + f + pr > 105 && sel.every((x) => x.a) ? 9 : Math.abs(calc - k) / Math.max(k, 60);
        s += err <= 0.03 ? 5 : err <= 0.08 ? 4 : err <= 0.2 ? 2 : -4;
      }
      const T = { sel, s, err, p, o }; all.push(T); if (!best || s > best.s) best = T;
    };
    go(0, [], base);
  }
  const none = { vals: { kcal: null, cho: null, fat: null, prot: null }, base: "100", portion: null, warn: [], kw, found: 0, sure: false };
  if (!best) return none;
  const { sel, err, p } = best, rep = sel.some((x) => x?.rep && !x.ok), oks = sel.filter((x) => x?.ok).length;
  const kcalOk = err != null && err <= (rep ? 0.08 : 0.2), full = kcalOk || oks === 4;
  const portion = p ? p.v : null, warn = [], NAME = { kcal: "calorías", cho: "CHO", fat: "lípidos", prot: "proteína" };
  // Sin las 4 confirmadas se dejan solo los datos en que las dos columnas cuadran, se leyeron con su coma (mejor vacío que malo)
  // y cada número salió igual en más de una lectura
  const firm = (x) => x.ok && !x.a.rep && !x.b.rep && x.a.w >= 1.2 && x.b.w >= 1.2 && Math.abs((x.a.v * p.v) / 100 - x.b.v) <= Math.max(0.06, 0.06 * x.b.v);
  const use = sel.map((x) => (x && (full || firm(x)) ? x : null));
  const got = use.filter(Boolean).length;
  if (!got) return { ...none, portion };
  // Otro número casi igual de probable para el mismo dato, que también cuadra: se avisa cuál mirar
  const doubt = full ? KEYS.filter((k, i) => !sel[i].ok && all.some((T) => T !== best && T.sel[i] && T.sel[i].v !== sel[i].v && T.err != null && T.err <= 0.2 && T.s >= best.s - 1.2)) : [];
  if (doubt.length) warn.push(`Mira bien ${doubt.map((k) => NAME[k]).join(" y ")}: en la foto no se distingue del todo.`);
  if (got < 4) warn.push(`No pude leer con seguridad: ${KEYS.filter((_, i) => !use[i]).map((k) => NAME[k]).join(", ")}. Cópialo a mano.`);
  else if (!kcalOk) warn.push("Las calorías no cuadran con los macros (pasa con fibra, polialcoholes o alcohol): revisa los números con la etiqueta.");
  const allPor = p && use.every((x) => !x || x.b), only = !p && use.every((x) => !x || !x.a);
  if (only) warn.push("No encontré el tamaño de la porción: revísalo.");
  const vals = Object.fromEntries(KEYS.map((k, i) => { const x = use[i]; return [k, !x ? null : allPor || only ? x.b.v : Math.round(x.v * 100) / 100]; }));
  return { vals, base: allPor ? "porcion" : "100", portion, warn, kw, found: got, sure: full && err != null && err <= 0.08 && !doubt.length && (oks >= 3 || (!twoCols && !rep)) };
}
// Texto corrido → datos (sin posiciones)
export const parseLabel = (text) => solve([rowsOfText(text)]);
