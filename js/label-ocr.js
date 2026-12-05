// v1.81.0 (Joaquín): leer la tabla nutricional desde una foto de la etiqueta.
// Lector de texto gratuito que corre en el mismo celular (Tesseract.js, desde jsdelivr): la foto no se sube a ningún servidor.
// La primera vez descarga el lector (~10 MB) y luego queda en el caché del navegador.
// parseLabel() es puro (sin navegador) para poder probarlo aparte.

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

// Achica la foto (las del celular pesan mucho), pasa a gris y sube el contraste: el lector acierta más.
async function prepImage(file) {
  const bmp = await createImageBitmap(file);
  const scale = Math.min(1, 1800 / Math.max(bmp.width, bmp.height));
  const c = document.createElement("canvas"); c.width = Math.round(bmp.width * scale); c.height = Math.round(bmp.height * scale);
  const x = c.getContext("2d"); x.drawImage(bmp, 0, 0, c.width, c.height);
  const im = x.getImageData(0, 0, c.width, c.height), d = im.data;
  for (let i = 0; i < d.length; i += 4) {
    const g = 0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2];
    const v = Math.max(0, Math.min(255, (g - 128) * 1.6 + 128));
    d[i] = d[i + 1] = d[i + 2] = v;
  }
  x.putImageData(im, 0, 0);
  return c;
}

export async function readLabel(file, onProgress = () => {}) {
  onProgress("Preparando la foto…");
  const [T, img] = await Promise.all([loadTesseract(), prepImage(file)]);
  onProgress("Leyendo la etiqueta… (la primera vez tarda más)");
  const w = await T.createWorker("spa", 1, { logger: (m) => m.status === "recognizing text" && onProgress(`Leyendo la etiqueta… ${Math.round(m.progress * 100)}%`) });
  try {
    const { data } = await w.recognize(img);
    return { ...parseLabel(data.text || ""), text: data.text || "" };
  } finally { w.terminate(); }
}

// ---------- Interpretar el texto ----------
const fold = (s) => s.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "");
// Errores típicos del lector dentro de números: O→0, l/I→1, coma decimal
function nums(s) {
  const t = s.replace(/(?<=\d)[oO]|[oO](?=[.,]?\d)/g, "0").replace(/(?<=\d)[lI|]|[lI|](?=\d)/g, "1");
  return [...t.matchAll(/<?\s*(\d{1,4}(?:[.,]\d{1,2})?)/g)].map((m) => +m[1].replace(",", "."));
}
const ROWS = {
  kcal: (l) => /energ|calor|kcal/.test(l),
  prot: (l) => /prote/.test(l),
  fat: (l) => /(grasa|lipido)/.test(l) && !/satur|trans|mono|poli|colest/.test(l),
  cho: (l) => /(h\.?\s*(de)?\s*c\b|h\.?\s*de\s*c|hidrat|carbohid|h\.\s*c\.)/.test(l) && !/azuc/.test(l),
};

export function parseLabel(text) {
  const lines = text.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  const out = { per100: {}, perPor: {}, portion: null, warn: [] };
  // Porción: "Porción: 30 g (1 taza)" / "Porcion 1 unidad (45 g)"
  for (const l of lines) {
    const f = fold(l);
    // la línea de la porción (no la del encabezado "100 g | 1 porción"); el lector a veces lee la "g" como "y", "q" o "9"
    if (/porci[o0]n/.test(f) && !/porciones/.test(f) && !/100\s*(g|ml)\b.*porci|porci.*100\s*(g|ml)\b/.test(f)) {
      const g = f.match(/(\d+(?:[.,]\d+)?)\s*(g|gr|grs|ml|cc|y|q)\b/); if (g && !out.portion) out.portion = +g[1].replace(",", ".");
    }
  }
  // Orden de columnas: en Chile casi siempre "100 g" y después "1 porción"
  let first100 = true, only = null;
  const head = lines.map(fold).find((f) => /100\s*(g|ml)/.test(f) && /porci/.test(f) && !/porciones/.test(f));
  if (head) first100 = head.search(/100\s*(g|ml)/) < head.search(/porci/);
  else if (lines.some((l) => /100\s*(g|ml)/.test(fold(l)))) only = "100"; else only = "por";

  const got = {};
  for (const l of lines) {
    const f = fold(l);
    for (const [k, test] of Object.entries(ROWS)) {
      if (got[k] || !test(f)) continue;
      // números después de la palabra clave, sin el "(g)" ni el "100" de un encabezado
      // (el lector a veces lee "(g)" como "(9)": se quitan todos los paréntesis cortos)
      let n = nums(l.replace(/\([^)]{0,9}\)/g, " "));
      if (k === "kcal") {
        // "Energía (kJ/kcal) 1590/380": quita los valores en kJ (≈ 4,18 × kcal)
        n = n.filter((v) => !n.some((u) => u > 0 && Math.abs(v / u - 4.184) < 0.12));
        const kj = /kj/.test(f) && !/kcal/.test(f); if (kj) n = n.map((v) => Math.round(v / 4.184));
      }
      if (!n.length) continue;
      got[k] = true;
      if (n.length >= 2) {
        const [a, b] = n; out.per100[k] = first100 ? a : b; out.perPor[k] = first100 ? b : a;
      } else if (only === "por") out.perPor[k] = n[0]; else out.per100[k] = n[0];
    }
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
    const any = Object.keys(out.per100).length ? out.per100 : out.perPor;
    best = any; out.warn.push("No pude leer todos los datos: completa los que falten.");
  }
  const vals = { kcal: best.kcal ?? null, cho: best.cho ?? null, fat: best.fat ?? null, prot: best.prot ?? null };
  if (vals.kcal != null && vals.cho != null && vals.fat != null && vals.prot != null) {
    const calc = 4 * vals.cho + 4 * vals.prot + 9 * vals.fat;
    if (Math.abs(calc - vals.kcal) > Math.max(15, 0.2 * vals.kcal)) out.warn.push("Las calorías no cuadran con los macros: revisa los números con la etiqueta.");
  }
  return { vals, base: por ? "porcion" : "100", portion: out.portion, warn: out.warn, found: Object.values(vals).filter((v) => v != null).length };
}
