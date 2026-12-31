// v1.142.0 (Joaquín: "al sacarle fotos a los etiquetados no se logra identificar bien los números"): lee la tabla nutricional con
// la IA gratis de Google (Gemini, vía Firebase AI Logic). La foto SÍ sale del celular (va a Google). Sin señal, sin clave
// configurada, pasado el tope diario o ante cualquier error, client.js usa el lector local (label-ocr.js).
// Usa su propia app de Firebase (SDK más nuevo que el de db.js, que no trae la IA) protegida con App Check.
import { CONFIG } from "./config.js";

const FB = "https://www.gstatic.com/firebasejs/13.5.1/";
export const aiOn = () => !!(CONFIG.ai?.siteKey && CONFIG.firebase.apiKey && navigator.onLine);

let model = null;
function getModel() {
  return (model ||= (async () => {
    const [a, c, ai] = await Promise.all([import(FB + "firebase-app.js"), import(FB + "firebase-app-check.js"), import(FB + "firebase-ai.js")]);
    const app = a.initializeApp(CONFIG.firebase, "ia");
    c.initializeAppCheck(app, { provider: new c.ReCaptchaEnterpriseProvider(CONFIG.ai.siteKey), isTokenAutoRefreshEnabled: false });
    const S = ai.Schema, num = () => S.number({ nullable: true });
    const col = () => S.object({ properties: { kcal: num(), cho: num(), fat: num(), prot: num() } });
    return ai.getGenerativeModel(ai.getAI(app, { backend: new ai.GoogleAIBackend() }), { model: CONFIG.ai.model,
      generationConfig: { temperature: 0, responseMimeType: "application/json", responseSchema: S.object({ properties: { per100: col(), perPortion: col(), portion: num() } }) } });
  })().catch((e) => { model = null; throw e; }));
}

const PROMPT = `Foto de la tabla de información nutricional de un envase (normalmente de Chile). Copia los números exactamente como están impresos (coma decimal = punto). No calcules ni inventes: si un dato no se ve, pon null.
per100: columna "100 g" o "100 ml". perPortion: columna "1 porción". portion: gramos o ml de una porción.
kcal: energía en kcal (no kJ). cho: hidratos de carbono disponibles (o carbohidratos totales), no los azúcares. fat: grasas totales. prot: proteínas.`;

async function toJpeg(file) {
  const bmp = await createImageBitmap(file, { imageOrientation: "from-image" }).catch(() => createImageBitmap(file));
  const k = Math.min(1, 1600 / Math.max(bmp.width, bmp.height)), c = document.createElement("canvas");
  c.width = Math.round(bmp.width * k); c.height = Math.round(bmp.height * k); c.getContext("2d").drawImage(bmp, 0, 0, c.width, c.height);
  return c.toDataURL("image/jpeg", 0.85).split(",")[1];
}

// Respuesta de la IA → misma forma que readLabel (label-ocr.js). Puro, para poder probarlo aparte.
export function fromAI(j) {
  const KEYS = ["kcal", "cho", "fat", "prot"], clean = (o) => Object.fromEntries(KEYS.map((k) => { const v = o?.[k]; return [k, typeof v === "number" && v >= 0 && v <= (k === "kcal" ? 950 : 100) ? v : null]; }));
  const a = clean(j?.per100), b = clean(j?.perPortion), portion = j?.portion > 0 && j.portion <= 1000 ? j.portion : null;
  const n = (o) => KEYS.filter((k) => o[k] != null).length, usePor = !!portion && n(b) >= n(a) && n(b) > 0, vals = usePor ? b : a, warn = [];
  const found = n(vals);
  if (found && found < 4) warn.push("No pude leer todos los datos: completa los que falten.");
  if (found === 4) { const calc = 4 * vals.cho + 4 * vals.prot + 9 * vals.fat; if (Math.abs(calc - vals.kcal) > Math.max(15, 0.2 * vals.kcal)) warn.push("Las calorías no cuadran con los macros: revisa los números con la etiqueta."); }
  if (portion && KEYS.some((k) => a[k] != null && b[k] != null && Math.abs((a[k] * portion) / 100 - b[k]) > Math.max(1, 0.15 * b[k]))) warn.push("La columna de 100 g no cuadra con la de la porción: revisa los números.");
  return { vals, base: usePor ? "porcion" : "100", portion, warn, found };
}

export async function readLabelAI(file, onProgress = () => {}) {
  onProgress("Leyendo la etiqueta con IA…");
  const work = (async () => {
    const [m, data] = await Promise.all([getModel(), toJpeg(file)]);
    const r = await m.generateContent([PROMPT, { inlineData: { data, mimeType: "image/jpeg" } }]);
    return fromAI(JSON.parse(r.response.text()));
  })();
  let t; const limit = new Promise((_, no) => (t = setTimeout(() => no(new Error("La IA tardó demasiado")), 15000)));
  try { return await Promise.race([work, limit]); } finally { clearTimeout(t); }
}
