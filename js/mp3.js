// v1.78.0 (Joaquín): los audios grabados con MediaRecorder (m4a/webm) no traen la duración en el archivo, así que en WhatsApp
// salían como "de 1 segundo" y no se podían adelantar. Se pasan a MP3 (CBR, mono, 64 kbps): WhatsApp muestra cuánto dura y deja
// mover la barra. La velocidad 1,5x/2x de WhatsApp es solo para sus notas de voz propias: con un archivo no se puede.
let LJ = null;
function loadLame() {
  if (window.lamejs) return Promise.resolve(window.lamejs);
  return (LJ ||= new Promise((res, rej) => { const s = document.createElement("script"); s.src = "js/vendor/lame.min.js"; s.onload = () => res(window.lamejs); s.onerror = () => { LJ = null; rej(new Error("No se pudo cargar el codificador")); }; document.head.appendChild(s); }));
}
export const isMp3 = (b) => /mpeg|mp3/.test(b?.type || "");
export async function toMp3(blob, kbps = 64) {
  const [lame, buf] = await Promise.all([loadLame(), blob.arrayBuffer()]);
  const AC = window.AudioContext || window.webkitAudioContext, ac = new AC();
  let ab; try { ab = await ac.decodeAudioData(buf); } finally { ac.close?.(); }
  // mono a 44,1 kHz (OfflineAudioContext mezcla los canales y cambia la frecuencia)
  const rate = 44100, off = new OfflineAudioContext(1, Math.max(1, Math.ceil(ab.duration * rate)), rate), src = off.createBufferSource();
  src.buffer = ab; src.connect(off.destination); src.start();
  const pcm = (await off.startRendering()).getChannelData(0);
  const enc = new lame.Mp3Encoder(1, rate, kbps), out = [], N = 1152 * 32, i16 = new Int16Array(N);
  for (let i = 0, k = 0; i < pcm.length; i += N, k++) {
    const n = Math.min(N, pcm.length - i);
    for (let q = 0; q < n; q++) { const v = Math.max(-1, Math.min(1, pcm[i + q])); i16[q] = v < 0 ? v * 0x8000 : v * 0x7fff; }
    const b = enc.encodeBuffer(n === N ? i16 : i16.subarray(0, n)); if (b.length) out.push(b);
    if (k % 20 === 19) await new Promise((r) => setTimeout(r)); // no congelar la pantalla
  }
  const f = enc.flush(); if (f.length) out.push(f);
  return { blob: new Blob(out, { type: "audio/mpeg" }), secs: ab.duration };
}
