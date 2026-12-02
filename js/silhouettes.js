// v1.73.2 (pedido de Joaquín): siluetas de guía para las fotos de progreso — SOLO el contorno, en línea punteada, sin relleno.
// Los contornos salen de scripts/siluetas (figuras.mjs arma la figura con proporciones antropométricas y trazar.py
// saca su borde como una línea suave) y quedan en js/sil-paths.js. Versión mujer si sex === "F".
import { SIL_PATHS } from "./sil-paths.js";

// Detalles interiores (también punteados, más tenues): columna y omóplatos en las de espalda
const BACK = `<path d="M37.5,19 V47"/><path d="M31.8,24 C33.4,27 34.2,29.4 34.4,32"/><path d="M43.2,24 C41.6,27 40.8,29.4 40.6,32"/>`;
const DETAIL = { espalda: BACK, bicepsEsp: BACK };
const HEAD = { M: `<ellipse class="sil-o" cx="37.5" cy="9.3" rx="4.3" ry="6.2"/>`, F: `<ellipse class="sil-o" cx="37.5" cy="9.1" rx="4.3" ry="6"/>` }; // en "abs" los brazos tapan la cabeza

function draw(key, sex) {
  const s = sex === "F" ? "F" : "M", d = SIL_PATHS[`${key}-${s}`] || SIL_PATHS[`frente-${s}`];
  return `<svg class="sil" viewBox="0 0 75 100" aria-hidden="true"><path class="sil-o" d="${d}"/>${key === "abs" ? HEAD[s] : ""}${DETAIL[key] ? `<g class="sil-d">${DETAIL[key]}</g>` : ""}</svg>`;
}

// Ideas para la "Pose libre"
export const POSES = [
  { id: "biceps", name: "Doble bíceps de frente", tip: "Brazos arriba, codos a la altura de los hombros y aprieta." },
  { id: "dorsales", name: "Dorsales de frente", tip: "Puños en la cintura y abre la espalda hacia los lados." },
  { id: "bicepsEsp", name: "Doble bíceps de espalda", tip: "De espalda, brazos arriba y aprieta la espalda completa." },
  { id: "abs", name: "Abdominales y muslo", tip: "Manos detrás de la cabeza, una pierna adelante y aprieta el abdomen." },
];

export const bodySvg = (kind, sex = "") => draw(kind === "pose" ? "biceps" : kind, sex);
export const poseSvg = (id, sex = "") => draw(id, sex);

// Cómo tomar cada foto
export const PHOTO_TIPS = {
  frente: "De frente, brazos relajados al costado, pies al ancho de las caderas. Mira a la cámara.",
  espalda: "De espalda, misma postura que la de frente. Pelo tomado si es largo.",
  perfil: "De lado (siempre el mismo), brazos relajados y postura natural, sin meter la guata.",
  pose: "Las poses que quieras (puedes subir varias). Algunas ideas:",
};
