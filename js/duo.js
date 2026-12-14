// v1.107.0 · Íconos de color (rellenos, dos tonos) para los registros del día y los temas del foco.
// Cada uno va dentro de un cuadrito con el fondo de su color suave: <span class="duo agua">…</span> (colores en app.css, --i-*).
import { themeIcon } from "./data.js";

const W = 'fill="#fff" fill-opacity=".8"';
const G = {
  agua: '<path d="M12 2.5c3.3 4.1 6.5 7.9 6.5 11.6a6.5 6.5 0 0 1-13 0C5.5 10.4 8.7 6.6 12 2.5z" fill="currentColor"/><path d="M8.8 14.6a3.3 3.3 0 0 0 3.2 3.2" fill="none" stroke="#fff" stroke-opacity=".8" stroke-width="1.7" stroke-linecap="round"/>',
  kcal: '<path d="M12 2c1 3.6 5.6 5.7 5.6 11.2a5.6 5.6 0 0 1-11.2 0c0-2.7 1.3-4.3 2.6-5.4.2 2 1 3.1 2.3 3.4C11 8.6 11 5.3 12 2z" fill="currentColor"/><path d="M12 12.6c1.5 1.4 2.6 2.5 2.6 4.1a2.6 2.6 0 0 1-5.2 0c0-1.4.9-2.3 2.6-4.1z" fill="#FFD27A"/>',
  macros: '<path d="M12 3a9 9 0 1 0 9 9h-9z" fill="currentColor"/><path d="M14 2.2V10h7.8A8.9 8.9 0 0 0 14 2.2z" fill="currentColor" fill-opacity=".55"/>',
  pasos: '<path d="M3 15.2c0-1.1.9-2 2-2h2.6l2.1-4.1 2.6 1.6c1.2.7 2.6 1.1 4 1.1H18a3 3 0 0 1 3 3v1.4H3z" fill="currentColor"/><path d="M3 17.4h18v.9a1.2 1.2 0 0 1-1.2 1.2H4.2A1.2 1.2 0 0 1 3 18.3z" fill="currentColor" fill-opacity=".55"/><path d="M11 12.2l1-1.6M13.3 13l.9-1.5" stroke="#fff" stroke-width="1.4" stroke-linecap="round"/>',
  sueno: '<path d="M19.5 14.6A8 8 0 1 1 9.4 4.5a6.4 6.4 0 0 0 10.1 10.1z" fill="currentColor"/><path d="M16.5 3.5l.5 1.3 1.3.5-1.3.5-.5 1.3-.5-1.3-1.3-.5 1.3-.5zM20 8.2l.35.9.9.35-.9.35-.35.9-.35-.9-.9-.35.9-.35z" fill="currentColor" fill-opacity=".7"/>',
  peso: `<rect x="3.5" y="3.5" width="17" height="17" rx="4.5" fill="currentColor"/><path d="M7.5 10a4.5 4.5 0 0 1 9 0z" ${W}/><path d="M12 10l1.8-2.6" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/>`,
  cardio: '<path d="M12 20.5S3 15.3 3 9.2A4.7 4.7 0 0 1 12 7a4.7 4.7 0 0 1 9 2.2c0 6.1-9 11.3-9 11.3z" fill="currentColor"/><path d="M5.5 12h3l1.5-2.5 2.2 5 1.6-2.5h4.7" fill="none" stroke="#fff" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/>',
  digestion: '<path d="M10 3h2.6v4.4c1-.9 2.1-1.4 3.4-1.4 2.9 0 5 2.3 5 5.6 0 5.3-4.4 9.4-10.2 9.4C6.3 21 3 18.4 3 15c0-2.6 1.8-4.3 4.2-4.6 1.6-.2 2.8-1 2.8-2.6z" fill="currentColor"/><path d="M7.5 15.3c1.5 1.4 4.3 1.6 6.4.3" fill="none" stroke="#fff" stroke-opacity=".8" stroke-width="1.6" stroke-linecap="round"/>',
  foco: '<circle cx="12" cy="12" r="9" fill="currentColor" fill-opacity=".35"/><circle cx="12" cy="12" r="5.6" fill="currentColor" fill-opacity=".65"/><circle cx="12" cy="12" r="2.3" fill="currentColor"/>',
  retro: '<rect x="2.5" y="5" width="13" height="13" rx="3" fill="currentColor"/><path d="M16.5 10l5-3v10l-5-3z" fill="currentColor" fill-opacity=".7"/><path d="M7.5 9.2v4.6l3.8-2.3z" fill="#fff"/>',
  comida: '<path d="M3 11h18a9 9 0 0 1-18 0z" fill="currentColor"/><path d="M8 8.5c0-1.5 1-2 1-3.5M12 8.5c0-1.5 1-2 1-3.5M16 8.5c0-1.5 1-2 1-3.5" fill="none" stroke="currentColor" stroke-opacity=".6" stroke-width="1.6" stroke-linecap="round"/><path d="M7 14.5a5 5 0 0 0 3 3" fill="none" stroke="#fff" stroke-opacity=".75" stroke-width="1.6" stroke-linecap="round"/>',
  pesa: '<rect x="1.5" y="8" width="4" height="8" rx="1.5" fill="currentColor"/><rect x="18.5" y="8" width="4" height="8" rx="1.5" fill="currentColor"/><rect x="5" y="6" width="3" height="12" rx="1.3" fill="currentColor" fill-opacity=".7"/><rect x="16" y="6" width="3" height="12" rx="1.3" fill="currentColor" fill-opacity=".7"/><rect x="8" y="10.8" width="8" height="2.4" rx="1" fill="currentColor"/>',
  habito: '<circle cx="12" cy="12" r="9.5" fill="currentColor"/><path d="m7.5 12.3 3 3 6-6.3" fill="none" stroke="#fff" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/>',
  estres: '<path d="M12 21c-4.8-1.8-8-5.6-8-10.2V5.5C8 5.5 10.6 7 12 9.6 13.4 7 16 5.5 20 5.5v5.3c0 4.6-3.2 8.4-8 10.2z" fill="currentColor"/><path d="M12 10v10" stroke="#fff" stroke-opacity=".7" stroke-width="1.5" stroke-linecap="round"/>',
};
export const duo = (name, size = "") => `<span class="duo ${name} ${size}"><svg viewBox="0 0 24 24" aria-hidden="true">${G[name] || G.foco}</svg></span>`;
// Tema del foco de la semana → su ícono (los temas guardan un emoji; aquí se traduce a ícono de color)
const BY_EMOJI = { "🍽️": "comida", "😴": "sueno", "🏋️": "pesa", "💧": "agua", "🚶": "pasos", "✅": "habito", "🧘": "estres" };
export const themeDuo = (t, size = "") => duo(BY_EMOJI[themeIcon(t)] || (/digest/i.test(t || "") ? "digestion" : /peso/i.test(t || "") ? "peso" : /cardio/i.test(t || "") ? "cardio" : "foco"), size);
// Llama de la racha (la naranja con el centro amarillo)
export const flame = (cls = "") => `<svg class="${cls}" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 1.5c1.1 3.9 6.3 6.1 6.3 12.1a6.3 6.3 0 0 1-12.6 0c0-3 1.5-4.8 2.9-6 .2 2.2 1.1 3.4 2.6 3.8C11 7.9 11 4.4 12 1.5z" fill="var(--fire)"/><path d="M12 11.6c1.7 1.6 3 2.8 3 4.7a3 3 0 0 1-6 0c0-1.6 1-2.6 3-4.7z" fill="#FFD27A"/></svg>`;
