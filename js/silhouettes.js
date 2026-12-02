// v1.73.0 (pedido de Joaquín): siluetas de guía para las fotos de progreso
// bodySvg(tipo, sexo) → SVG de una figura humana para cada toma (frente, espalda, perfil, pose).
// Se pinta con currentColor; los detalles (columna, omóplatos) con --sil-line.

// extremidad que se afina: de ancho w1 en (x1,y1) a ancho w2 en (x2,y2), con puntas redondeadas
const T = (x1, y1, w1, x2, y2, w2) => {
  const dx = x2 - x1, dy = y2 - y1, d = Math.hypot(dx, dy) || 1, nx = -dy / d, ny = dx / d, r = (n) => +n.toFixed(2);
  const a = w1 / 2, b = w2 / 2;
  return `<path d="M${r(x1 + nx * a)},${r(y1 + ny * a)} L${r(x2 + nx * b)},${r(y2 + ny * b)} L${r(x2 - nx * b)},${r(y2 - ny * b)} L${r(x1 - nx * a)},${r(y1 - ny * a)} Z"/><circle cx="${x1}" cy="${y1}" r="${a}"/><circle cx="${x2}" cy="${y2}" r="${b}"/>`;
};
const L = (x1, y1, x2, y2, w) => T(x1, y1, w, x2, y2, w * 0.82);
const mx = (x) => +(75 - x).toFixed(2); // espejo respecto al centro (37,5)

function frontBody(f, armsUp = false) {
  // f = mujer: hombros más angostos, cintura marcada, cadera más ancha
  const t = f
    ? "M31,21 Q37.5,19.5 44,21 L47.5,23.5 Q49,26 47.3,33 L44.2,46 Q47.5,52 47.8,57 Q37.5,62.5 27.2,57 Q27.5,52 30.8,46 L27.7,33 Q26,26 27.5,23.5 Z"
    : "M30,21 Q37.5,19 45,21 L49.5,23.5 Q51,26 49,34 L46,48 L47,57 Q37.5,62 28,57 L29,48 L26,34 Q24,26 25.5,23.5 Z";
  const sh = f ? 27.2 : 25.2, hipL = f ? 32.6 : 33, kn = f ? 33.6 : 32.6;
  let arms = `<circle cx="${f ? 28.2 : 26.4}" cy="24.6" r="${f ? 3 : 3.8}"/><circle cx="${mx(f ? 28.2 : 26.4)}" cy="24.6" r="${f ? 3 : 3.8}"/>`;
  if (armsUp) {
    // doble bíceps: brazo horizontal, antebrazo hacia arriba, bíceps marcado
    for (const s of [1, -1]) {
      const X = (x) => (s > 0 ? x : mx(x));
      arms += L(X(sh), 24.5, X(13.5), 21.5, f ? 5 : 6) + L(X(13.5), 21.5, X(12.5), 9, f ? 4 : 4.8)
        + `<circle cx="${X(12.3)}" cy="7.2" r="${f ? 2.6 : 3}"/><circle cx="${X(18.8)}" cy="${f ? 21.3 : 20.6}" r="${f ? 3.2 : 4.1}"/>`;
    }
  } else {
    for (const s of [1, -1]) {
      const X = (x) => (s > 0 ? x : mx(x));
      arms += L(X(sh - 0.6), 25, X(f ? 23.8 : 21.6), 42, f ? 4.6 : 5.6) + L(X(f ? 23.8 : 21.6), 42, X(f ? 22.6 : 20.2), 55.5, f ? 3.8 : 4.5)
        + `<circle cx="${X(f ? 22.4 : 19.9)}" cy="58.5" r="${f ? 2.3 : 2.6}"/>`;
    }
  }
  let legs = "";
  for (const s of [1, -1]) {
    const X = (x) => (s > 0 ? x : mx(x));
    legs += T(X(hipL), 58.5, f ? 9 : 8.6, X(kn), 77.5, f ? 4.8 : 5.2) + T(X(kn), 77.5, f ? 4.8 : 5.2, X(kn + (f ? 0.6 : 0.9)), 83, f ? 5.4 : 6.2) + T(X(kn + (f ? 0.6 : 0.9)), 83, f ? 5.4 : 6.2, X(kn + 0.2), 94, f ? 2.8 : 3)
      + `<ellipse cx="${X(kn - 0.3)}" cy="96" rx="3.4" ry="1.6"/>`;
  }
  const hair = f ? `<path d="M31.6,11 Q31,3.8 37.5,3.6 Q44,3.8 43.4,11 Q44.6,18 42,21 L33,21 Q30.4,18 31.6,11 Z"/>` : "";
  return `${hair}<ellipse cx="37.5" cy="11" rx="${f ? 4.8 : 5.2}" ry="6.4"/>${L(37.5, 15, 37.5, 22, f ? 4.2 : 5.2)}<path d="${t}"/>${arms}${legs}`;
}

function sideBody(f) {
  // de perfil mirando a la derecha
  const t = f
    ? "M33.5,21 Q40,19.5 42.5,22.5 Q46,27 45,33 L42.5,45 Q44,52 43,59 L32.5,59.5 Q28.5,53 31.5,45 Q30.8,35 31.6,27 Z"
    : "M32.5,21 Q40,18.8 43.5,22.5 Q47.2,28 45.6,36 L43.6,47 Q45,54 43.5,60 L32.6,60.5 Q28.6,54 31.4,46 Q29.6,35 30.6,27.5 Z";
  const hair = f ? `<path d="M33,9 Q33.5,3.6 38.8,3.7 Q43.6,4.2 43.6,8.6 L35.5,10.5 Z"/><path d="M33.6,8.4 Q29.8,10 30.2,16.5 Q30.6,21 32.4,24 Q33.6,18 34.6,12 Z"/>` : "";
  return `${hair}<ellipse cx="38.3" cy="11" rx="${f ? 5 : 5.4}" ry="6.4"/><path d="M43,10 L45,12.8 L43.2,13.4 Z"/>${L(37.4, 15, 37.4, 22, f ? 4.6 : 5.4)}<path d="${t}"/>
  ${T(38, 58, f ? 10.4 : 10.6, 38.6, 77.5, f ? 5.4 : 5.8)}${T(38.6, 77.5, f ? 5.4 : 5.8, 37, 84, f ? 6 : 6.8)}${T(37, 84, f ? 6 : 6.8, 37.8, 94, 3)}<ellipse cx="40.2" cy="96" rx="4.6" ry="1.7"/>
  ${L(37.6, 24.5, 37, 42, f ? 5 : 6)}${L(37, 42, 38.6, 55.5, f ? 4 : 4.8)}<circle cx="38.9" cy="58.4" r="${f ? 2.3 : 2.7}"/>`;
}

const backDetail = `<g class="sil-d"><path d="M37.5,22.5 L37.5,52"/><path d="M31,27 Q33.5,32 34.5,36"/><path d="M44,27 Q41.5,32 40.5,36"/><path d="M31.5,57.5 Q37.5,55 43.5,57.5"/></g>`;
const frontDetail = `<g class="sil-d"><path d="M30.5,33 Q34,35.5 37.5,33.5 Q41,35.5 44.5,33"/><circle cx="37.5" cy="47.5" r=".45"/></g>`;
const poseDetail = `<g class="sil-d"><path d="M30.5,33 Q34,35.5 37.5,33.5 Q41,35.5 44.5,33"/><path d="M37.5,37 L37.5,49"/></g>`;

export function bodySvg(kind, sex = "") {
  const f = sex === "F";
  const inner = kind === "espalda" ? frontBody(f) + backDetail
    : kind === "perfil" ? sideBody(f)
    : kind === "pose" ? frontBody(f, true) + poseDetail
    : frontBody(f) + frontDetail;
  return `<svg class="sil" viewBox="0 0 75 100" aria-hidden="true"><g fill="currentColor" stroke="currentColor" stroke-linecap="round">${inner}</g></svg>`;
}

// Cómo tomar cada foto (se muestra en la guía y bajo cada silueta)
export const PHOTO_TIPS = {
  frente: "De frente, brazos relajados al costado, pies al ancho de las caderas. Mira a la cámara.",
  espalda: "De espalda, misma postura que la de frente. Pelo tomado si es largo.",
  perfil: "De lado (siempre el mismo), brazos relajados y postura natural, sin meter la guata.",
  pose: "Doble bíceps de frente: brazos arriba, codos a la altura de los hombros, aprieta.",
  extra: "Una foto libre: otra pose o lo que quieras mostrarle a tu coach.",
};
