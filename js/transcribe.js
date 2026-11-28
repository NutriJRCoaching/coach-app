// ============================================================
// Transcripción de audios del cliente (v1.54) — Whisper corriendo DENTRO de Chrome (transformers.js), gratis y sin servidor.
// · El modelo se descarga una sola vez (queda en la caché del navegador del coach).
// · whisper-base (~100 MB): con WebGPU corre en la tarjeta de video (rápido); si no, en la CPU.
// · Corre en un Web Worker: el panel sigue usable mientras transcribe.
// Uso: const { text } = await transcribe(dataUrl, (msg) => …progreso…)
// ============================================================
const LIB = "https://cdn.jsdelivr.net/npm/@huggingface/transformers@3.8.1";
const WORKER_SRC = `
import { pipeline } from "${LIB}";
let asr = null, model = "";
async function load(id) {
  if (asr) return asr;
  let gpu = false;
  try { gpu = !!(self.navigator?.gpu && (await self.navigator.gpu.requestAdapter())); } catch (e) {}
  model = "onnx-community/whisper-base"; // small pesaba ~400 MB: demasiado para descargar en el panel
  const opts = gpu ? { device: "webgpu", dtype: { encoder_model: "fp32", decoder_model_merged: "q4" } } : { dtype: "q8" };
  let last = 0;
  opts.progress_callback = (p) => {
    if (p.status !== "progress" || !p.total) return;
    const pct = Math.round((p.loaded / p.total) * 100);
    if (pct !== last) { last = pct; self.postMessage({ id, progress: "Descargando el modelo (solo la primera vez): " + pct + " %" }); }
  };
  asr = await pipeline("automatic-speech-recognition", model, opts);
  return asr;
}
self.onmessage = async (e) => {
  const { id, audio } = e.data;
  try {
    await load(id);
    self.postMessage({ id, progress: "Transcribiendo…" });
    const out = await asr(audio, { language: "spanish", task: "transcribe", chunk_length_s: 30, stride_length_s: 5 });
    self.postMessage({ id, text: String(out?.text || "").trim(), model });
  } catch (err) { self.postMessage({ id, error: String(err?.message || err) }); }
};`;

let worker = null, seq = 0;
const jobs = new Map();
function getWorker() {
  if (worker) return worker;
  worker = new Worker(URL.createObjectURL(new Blob([WORKER_SRC], { type: "text/javascript" })), { type: "module" });
  worker.onmessage = (e) => {
    const { id, progress, text, error, model } = e.data, j = jobs.get(id); if (!j) return;
    if (progress) return j.onProgress?.(progress);
    jobs.delete(id);
    error ? j.reject(new Error(error)) : j.resolve({ text, model });
  };
  worker.onerror = (e) => { for (const j of jobs.values()) j.reject(new Error(e.message || "No se pudo cargar el transcriptor")); jobs.clear(); worker = null; };
  return worker;
}
// Audio (data URL o Blob) → muestras mono a 16 kHz, que es lo que espera Whisper
async function toPCM(src) {
  const buf = await (src instanceof Blob ? src : await (await fetch(src)).blob()).arrayBuffer();
  const ctx = new (window.AudioContext || window.webkitAudioContext)({ sampleRate: 16000 });
  try {
    const ab = await ctx.decodeAudioData(buf);
    if (ab.numberOfChannels === 1) return ab.getChannelData(0);
    const a = ab.getChannelData(0), b = ab.getChannelData(1), m = new Float32Array(a.length);
    for (let i = 0; i < a.length; i++) m[i] = (a[i] + b[i]) / 2;
    return m;
  } finally { ctx.close?.(); }
}
export async function transcribe(src, onProgress) {
  onProgress?.("Preparando el audio…");
  const audio = await toPCM(src);
  const id = ++seq, w = getWorker();
  return new Promise((resolve, reject) => { jobs.set(id, { resolve, reject, onProgress }); w.postMessage({ id, audio }, [audio.buffer]); });
}

// Frases del audio que vale la pena mirar en la retro (reglas simples por palabras clave; no "entiende" el sentido)
const KW = [
  ["r", "Dolor o molestia", /dol[oi]|duel[eo]|molest|lesi[oó]n|tir[oó]n|pinchazo|inflamad|hormigue/i],
  ["y", "Cansancio, sueño o estrés", /cansad|agotad|sin energ|poca energ|dorm[ií] mal|no dorm|estr[eé]s|fatiga|sin ganas/i],
  ["y", "Le costó", /no pude|no alcanc|me cost[oó]|dif[ií]cil|pesad[oa]|fall[eé]|no me sali/i],
  ["b", "Técnica o máquina", /t[eé]cnica|postura|rango|m[aá]quina|ocupad|reemplac|cambi[eé]/i],
  ["b", "Pregunta o duda", /\?|duda|pregunt|consulta|no s[eé] si|c[oó]mo hago/i],
  ["g", "Le fue bien", /bien|mejor|sub[ií]|r[eé]cord|f[aá]cil|fuerte|me gust/i]
];
export function keyPhrases(text) {
  const out = [];
  for (const s of String(text || "").split(/(?<=[.!?¿¡])\s+|\n+/).map((x) => x.trim()).filter((x) => x.length > 3)) {
    const k = KW.find(([, , re]) => re.test(s)); if (k) out.push({ c: k[0], tag: k[1], s });
  }
  return out;
}
