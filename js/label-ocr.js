// v1.81.0 (Joaquín): leer la tabla nutricional desde una foto de la etiqueta.
// Lector de texto gratuito que corre en el mismo celular (Tesseract.js, desde jsdelivr): la foto no se sube a ningún servidor.
// La primera vez descarga el lector (~10 MB) y luego queda en el caché del navegador.
// parseLabel() es puro (sin navegador) para poder probarlo aparte.
// v1.123.0 (Joaquín: "le subí una foto súper clara y no la lee"): el lector partía la página en bloques y a veces se saltaba
// la tabla entera (con bordes y líneas la confunde con un dibujo). Ahora: (1) la foto se pasa a blanco y negro con un umbral
// LOCAL (aguanta sombras y luz dispareja), (2) se lee como un bloque de filas (PSM 6) y, si no salen los 4 datos, se prueba
// otra forma de leer y la foto girada (tablas impresas de lado), (3) se juntan los intentos y se queda lo que más cuadra.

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
// Tamaño: el lado largo entre 1400 y 2200 px (achica las fotos enormes del celular y agranda las chicas).
function drawScaled(img, makeCanvas, rot = 0) {
  const W = img.width, H = img.height, s = Math.max(1400 / Math.max(W, H), Math.min(1, 2200 / Math.max(W, H)));
  const w = Math.round(W * s), h = Math.round(H * s), side = rot % 180 !== 0;
  const c = makeCanvas(side ? h : w, side ? w : h), x = c.getContext("2d");
  x.save(); x.translate(c.width / 2, c.height / 2); x.rotate((rot * Math.PI) / 180); x.drawImage(img, -w / 2, -h / 2, w, h); x.restore();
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
// Gris con contraste estirado (lo que hacía antes, pero sin quemar las zonas claras/oscuras): segundo intento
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
  return best;
}

// Puntaje de un intento: datos encontrados + que las calorías cuadren con los macros + palabras de la tabla reconocidas
function score(r) {
  const v = r.vals, all = ["kcal", "cho", "fat", "prot"].every((k) => v[k] != null);
  let s = r.found * 10 + (r.kw || 0);
  if (all) { const calc = 4 * v.cho + 4 * v.prot + 9 * v.fat; s += Math.abs(calc - v.kcal) <= Math.max(15, 0.2 * v.kcal) ? 25 : -5; }
  return s;
}
// Lee la foto con un "worker" de Tesseract ya creado. Exportada para probarla en node (toInput: canvas → lo que acepta recognize).
// Cada intento se salta filas distintas, así que se interpretan TODOS los textos juntos (para cada dato vale la primera fila que
// lo trae, en el orden de los intentos).
export async function readWith(worker, img, makeCanvas, toInput = (c) => c, onProgress = () => {}) {
  const up = [
    { rot: 0, prep: binarize, psm: "6", t: "Leyendo la etiqueta…" },
    { rot: 0, prep: stretch, psm: "6", t: "Leyendo otra vez para confirmar…" },
    { rot: 0, prep: binarize, psm: "4", t: "Leyendo de otra forma…" },
    { rot: 0, prep: stretch, psm: "11", t: "Último intento…" },
  ];
  const side = [90, 270].map((rot) => ({ rot, prep: binarize, psm: "6", t: "Probando con la foto girada…" }));
  const read = async (T) => {
    onProgress(T.t);
    await worker.setParameters({ tessedit_pageseg_mode: T.psm, preserve_interword_spaces: "1" });
    const { data } = await worker.recognize(toInput(T.prep(drawScaled(img, makeCanvas, T.rot))));
    return data.text || "";
  };
  onProgress("Enderezando la foto…");
  const sk = skewOf(drawScaled(img, makeCanvas, 0));
  if (Math.abs(sk) >= 0.6) for (const T of up) T.rot = sk;
  const done = (r) => r.found === 4 && score(r) >= 60; // los 4 datos y las calorías cuadran con los macros
  let texts = [], r = null;
  for (const T of up) { texts.push(await read(T)); r = parseLabel(texts.join("\n")); if (done(r) && texts.length >= 2) break; }
  if (!done(r)) { // no salieron los 4 datos: puede que la tabla esté impresa de lado
    for (const T of side) {
      const t = await read(T); let q = parseLabel(t);
      if (q.kw >= 3 && !done(q)) { const t2 = await read({ ...T, prep: stretch, t: "Leyendo otra vez la foto girada…" }); q = parseLabel(t + "\n" + t2); if (score(q) > score(r)) { texts = [t, t2]; r = q; } }
      else if (score(q) > score(r)) { texts = [t]; r = q; }
      if (done(r) || q.kw >= 3) break;
    }
  }
  if (r.found === 4) r.warn = r.warn.filter((w) => !/todos los datos/.test(w));
  return { ...r, text: texts.join("\n-----\n") };
}

export async function readLabel(file, onProgress = () => {}) {
  onProgress("Preparando la foto…");
  const [T, bmp] = await Promise.all([loadTesseract(), createImageBitmap(file, { imageOrientation: "from-image" }).catch(() => createImageBitmap(file))]);
  onProgress("Abriendo el lector… (la primera vez tarda más)");
  const w = await T.createWorker("spa", 1, { logger: (m) => m.status === "recognizing text" && onProgress(`Leyendo la etiqueta… ${Math.round(m.progress * 100)}%`) });
  const mk = (a, b) => { const c = document.createElement("canvas"); c.width = a; c.height = b; return c; };
  try { return await readWith(w, bmp, mk, (c) => c, onProgress); }
  finally { w.terminate(); }
}

// ---------- Interpretar el texto ----------
const fold = (s) => s.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "");
// Errores típicos del lector dentro de números: O→0, l/I→1, coma decimal
function nums(s) {
  const t = s.replace(/(?<=\d)[oO]|[oO](?=[.,]?\d)/g, "0").replace(/(?<=\d)[lI|]|[lI|](?=\d)/g, "1");
  return [...t.matchAll(/<?\s*(\d{1,4}(?:[.,]\d{1,2})?)(?![\d/])/g)].map((m) => +m[1].replace(",", "."));
}
// Palabras de cada fila. El lector a veces se come el comienzo ("ere total (9)" = Grasa total, "FW de C. disp." = H. de C. disp.)
const ROWS = {
  kcal: (l) => /energ|calor|kcal|\bener/.test(l),
  prot: (l) => /prote|teina/.test(l),
  fat: (l) => ((/(grasa|grasas|lipido)/.test(l) || /\btotal\b/.test(l)) && !/satur|trans|mono|poli|colest|azuc/.test(l)),
  cho: (l) => /(h\.?\s*(de)?\s*c\b|\bde\s*c\b|hidrat|carbohid|h\.\s*c\.|\bdisp)/.test(l) && !/azuc/.test(l),
};
const KW = /nutricional|porci|energ|prote|grasa|lipid|hidrat|carbohid|azuc|sodio|disp|satur/;

export function parseLabel(text) {
  const lines = text.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  const out = { per100: {}, perPor: {}, portion: null, warn: [] };
  const kw = lines.filter((l) => KW.test(fold(l))).length;
  // Porción: "Porción: 30 g (1 taza)" / "Porcion 1 unidad (45 g)"
  for (const l of lines) {
    const f = fold(l);
    // la línea de la porción (no la del encabezado "100 g | 1 porción"); el lector a veces lee la "g" como "y", "q" o "9"
    if (/porci[o0]n/.test(f) && !/porciones/.test(f) && !/100\s*(g|ml|9)\b.*porci|porci.*100\s*(g|ml|9)\b/.test(f)) {
      const g = f.match(/(\d+(?:[.,]\d+)?)\s*(g|gr|grs|ml|cc|y|q)\b/) || f.match(/(\d+(?:[.,]\d+)?)\s+9\b/);
      if (g && !out.portion && +g[1].replace(",", ".") > 0) out.portion = +g[1].replace(",", ".");
    }
  }
  // Orden de columnas: en Chile casi siempre "100 g" y después "1 porción"
  let first100 = true, only = null;
  const head = lines.map(fold).find((f) => /100\s*(g|ml|9)/.test(f) && /porci/.test(f) && !/porciones/.test(f));
  if (head) first100 = head.search(/100\s*(g|ml|9)/) < head.search(/porci/);
  else if (lines.some((l) => /100\s*(g|ml)/.test(fold(l)))) only = "100"; else only = "por";

  const got = {};
  for (const l of lines) {
    const f = fold(l);
    for (const [k, test] of Object.entries(ROWS)) {
      if (got[k] || !test(f)) continue;
      if (k === "fat" && ROWS.cho(f)) continue; // "H. de C. disp. totales" no es grasa
      // números después de la palabra clave, sin el "(g)" ni el "100" de un encabezado
      // (el lector a veces lee "(g)" como "(9)": se quitan todos los paréntesis cortos)
      let n = nums(l.replace(/\([^)]{0,9}\)/g, " "));
      if (k === "kcal") {
        // "Energía (kJ/kcal) 1590/380": quita los valores en kJ (≈ 4,18 × kcal)
        n = [...l.replace(/\([^)]{0,9}\)/g, " ").matchAll(/(\d{1,4}(?:[.,]\d{1,2})?)/g)].map((m) => +m[1].replace(",", "."));
        n = n.filter((v) => !n.some((u) => u > 0 && Math.abs(v / u - 4.184) < 0.12));
        const kj = /kj/.test(f) && !/kcal/.test(f); if (kj) n = n.map((v) => Math.round(v / 4.184));
      }
      if (!n.length) continue;
      got[k] = true;
      if (n.length >= 2) {
        // Con más de 2 números (basura del lector al lado), se elige el par seguido que cuadre con la porción; si no, los 2 primeros
        let i0 = 0;
        if (n.length > 2 && out.portion) for (let i = 0; i < n.length - 1; i++) { const a = first100 ? n[i] : n[i + 1], b = first100 ? n[i + 1] : n[i]; if (a && Math.abs((a * out.portion) / 100 - b) <= Math.max(0.6, 0.12 * b)) { i0 = i; break; } }
        const a = n[i0], b = n[i0 + 1]; out.per100[k] = first100 ? a : b; out.perPor[k] = first100 ? b : a;
      } else if (only === "por") out.perPor[k] = n[0]; else out.per100[k] = n[0];
    }
  }
  // Con la porción, las dos columnas tienen que cuadrar (por porción ≈ 100 g × porción / 100). Si una quedó ×10 (el lector se
  // comió la coma: "1,5" → "15"), se corrige.
  if (out.portion) for (const k of ["kcal", "cho", "fat", "prot"]) {
    const a = out.per100[k], b = out.perPor[k]; if (a == null || b == null || !a) continue;
    const e = (a * out.portion) / 100, ok = (x, y) => Math.abs(x - y) <= Math.max(0.6, 0.12 * y);
    if (ok(b, e)) continue;
    if (ok(b / 10, e)) out.perPor[k] = b / 10; else if (ok((a / 10) * out.portion / 100, b)) out.per100[k] = a / 10;
  }
  // Si hay porción y ambas columnas, revisa que cuadren entre sí (100 g × porción / 100 ≈ por porción)
  const pick = (o) => ["kcal", "cho", "fat", "prot"].every((k) => o[k] != null);
  let best = null, por = null;
  // Con las dos columnas y la porción: usa la columna "por porción" tal cual (es lo que el cliente ve en el envase) si cuadra con la de 100 g
  const agree = pick(out.per100) && pick(out.perPor) && out.portion && Math.abs((out.per100.kcal * out.portion) / 100 - out.perPor.kcal) <= Math.max(3, 0.1 * out.perPor.kcal);
  if (agree) { best = out.perPor; por = out.portion; }
  else if (pick(out.per100)) best = out.per100;
  else if (pick(out.perPor) && out.portion) { best = out.perPor; por = out.portion; }
  else if (pick(out.perPor)) { best = out.perPor; out.warn.push("No encontré el tamaño de la porción: revísalo."); }
  else {
    const any = Object.keys(out.per100).length >= Object.keys(out.perPor).length ? out.per100 : out.perPor;
    best = any; if (any === out.perPor && out.portion) por = out.portion; out.warn.push("No pude leer todos los datos: completa los que falten.");
  }
  const vals = { kcal: best.kcal ?? null, cho: best.cho ?? null, fat: best.fat ?? null, prot: best.prot ?? null };
  // Calorías que no cuadran: si los 3 macros están, una kcal ×10 o ÷10 (coma perdida) se corrige con la cuenta
  if (vals.kcal != null && vals.cho != null && vals.fat != null && vals.prot != null) {
    const calc = 4 * vals.cho + 4 * vals.prot + 9 * vals.fat, near = (x) => Math.abs(calc - x) <= Math.max(15, 0.2 * x);
    if (!near(vals.kcal)) out.warn.push("Las calorías no cuadran con los macros: revisa los números con la etiqueta.");
  }
  return { vals, base: por ? "porcion" : "100", portion: out.portion, warn: out.warn, kw, found: Object.values(vals).filter((v) => v != null).length };
}
