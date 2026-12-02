// v1.73.1 (pedido de Joaquín): siluetas de guía para las fotos de progreso, con curvas y proporciones reales
// (figura de 8 cabezas: mentón 14, pezones 26, ombligo 38, entrepierna 50, rodilla 72, tobillo 93).
// bodySvg(tipo, sexo) → SVG de la toma (frente, espalda, perfil, pose); poseSvg(id, sexo) → ideas de pose libre.
// Se pinta con currentColor; los detalles (pecho, columna, omóplatos) con la clase .sil-d.

const r2 = (n) => +n.toFixed(2);
const M = (x) => r2(75 - x); // espejo respecto al centro (37,5)

// Segmento con bulto (músculo): de A (ancho w1) a B (ancho w2), con ancho máximo wm a la altura t; off corre el bulto hacia un lado
function seg([ax, ay], [bx, by], w1, wm, w2, t = 0.4, off = 0) {
  const dx = bx - ax, dy = by - ay, d = Math.hypot(dx, dy) || 1, nx = -dy / d, ny = dx / d;
  const mx = ax + dx * t, my = ay + dy * t;
  const side = (s) => {
    const p0 = [ax + nx * s * w1 / 2, ay + ny * s * w1 / 2], p2 = [bx + nx * s * w2 / 2, by + ny * s * w2 / 2];
    const h = wm / 2 + s * off, pm = [mx + nx * s * h, my + ny * s * h];
    return { p0, p2, c: [2 * pm[0] - (p0[0] + p2[0]) / 2, 2 * pm[1] - (p0[1] + p2[1]) / 2] };
  };
  const L = side(1), R = side(-1), P = (p) => `${r2(p[0])},${r2(p[1])}`;
  return `<path d="M${P(L.p0)} Q${P(L.c)} ${P(L.p2)} L${P(R.p2)} Q${P(R.c)} ${P(R.p0)} Z"/><circle cx="${r2(ax)}" cy="${r2(ay)}" r="${r2(w1 / 2)}"/><circle cx="${r2(bx)}" cy="${r2(by)}" r="${r2(w2 / 2)}"/>`;
}
const ell = (cx, cy, rx, ry, rot = 0) => `<ellipse cx="${r2(cx)}" cy="${r2(cy)}" rx="${r2(rx)}" ry="${r2(ry)}"${rot ? ` transform="rotate(${rot} ${r2(cx)} ${r2(cy)})"` : ""}/>`;

// Torso de frente/espalda (contorno con curvas, simétrico)
function torso(f, wide = 0) {
  // f = mujer: hombros más angostos, cintura marcada, cadera más ancha
  const s = f ? { sh: 8.6, ax: 7.6, lat: 7.2 + wide * 0.5, wa: 5.3, hip: 8.9, nk: 2.5 } : { sh: 10.6, ax: 9.4, lat: 9.6 + wide, wa: 6.8, hip: 7.9, nk: 3.2 };
  const c = 37.5, pts = (k) => [r2(c - k), r2(c + k)];
  const [shL, shR] = pts(s.sh), [axL, axR] = pts(s.ax), [laL, laR] = pts(s.lat), [waL, waR] = pts(s.wa), [hiL, hiR] = pts(s.hip), [nkL, nkR] = pts(s.nk);
  const wy = f ? 37 : 38.5, hy = f ? 44 : 45, by = 48.5, k = f ? 2.6 : 0.6;
  return `<path d="M${nkL},14.5 C${nkL},17 ${r2(shL + 3)},17 ${shL},18.6 C${r2(shL - 1.2)},20.5 ${r2(axL - 0.4)},23 ${axL},26 C${laL},29 ${r2(laL + 0.6)},31 ${waL},${wy} C${r2(waL - k)},${wy + 4} ${hiL},${hy} ${r2(hiL + 0.2)},${by} C${r2(hiL + 1)},51 ${c - 3},52 ${c},51.6 C${c + 3},52 ${r2(hiR - 1)},51 ${r2(hiR - 0.2)},${by} C${hiR},${hy} ${r2(waR + k)},${wy + 4} ${waR},${wy} C${r2(laR - 0.6)},31 ${laR},29 ${axR},26 C${r2(axR + 0.4)},23 ${r2(shR + 1.2)},20.5 ${shR},18.6 C${r2(shR - 3)},17 ${nkR},17 ${nkR},14.5 Z"/>`;
}

function head(f, back = false) {
  const hair = f ? (back
    ? `<path d="M31.8,8 C31.8,2.6 43.2,2.6 43.2,8 C43.6,12 42.6,16 41.2,19.5 L33.8,19.5 C32.4,16 31.4,12 31.8,8 Z"/>`
    : `<path d="M31.9,8.5 C31.6,2.8 43.4,2.8 43.1,8.5 C43.4,12.5 42.8,16 41.6,18.6 L40.6,12 L34.4,12 L33.4,18.6 C32.2,16 31.6,12.5 31.9,8.5 Z"/>`) : "";
  return `${hair}${ell(37.5, 8.4, f ? 4.4 : 4.6, 5.6)}`;
}

// Piernas de frente/espalda; stance = separación extra de los pies
function legs(f, stance = 0, front = true) {
  let o = "";
  for (const s of [1, -1]) {
    const X = (x) => (s > 0 ? x : M(x));
    const hip = [X(f ? 33 : 33.4), 47], knee = [X((f ? 33.4 : 33.2) - stance * 0.5), 72], ank = [X((f ? 34 : 33.6) - stance), 93.2];
    o += seg(hip, knee, f ? 10 : 9.6, f ? 10.6 : 10.4, f ? 5.2 : 5.6, 0.28, s * (f ? 0.5 : 0.2));
    o += seg(knee, ank, f ? 5.2 : 5.6, f ? 6 : 6.8, f ? 2.6 : 2.8, 0.3, s * 0.5);
    o += front ? ell(X((f ? 34 : 33.6) - stance - 0.4), 95.4, 2.4, 1.5) : ell(X((f ? 34 : 33.6) - stance), 95, 2.2, 1.8);
  }
  return o;
}

// Brazo: hombro → codo → muñeca (+ mano o puño); flex = bíceps marcado
function arm(sh, el, wr, f, { flex = false, fist = false } = {}) {
  const k = f ? 0.82 : 1;
  const dx = wr[0] - el[0], dy = wr[1] - el[1], d = Math.hypot(dx, dy) || 1;
  const hand = [wr[0] + dx / d * 2.4, wr[1] + dy / d * 2.4];
  return ell(sh[0], sh[1] + 1.2, 3.6 * k, 4.2 * k)
    + seg(sh, el, 6 * k, (flex ? 8.4 : 6.8) * k, 4.6 * k, flex ? 0.55 : 0.4, 0)
    + seg(el, wr, 4.8 * k, 5.6 * k, 3.2 * k, 0.28, 0)
    + (fist ? `<circle cx="${r2(hand[0])}" cy="${r2(hand[1])}" r="${r2(2.3 * k)}"/>` : ell(hand[0], hand[1], 1.8 * k, 2.8 * k, r2(Math.atan2(dy, dx) * 180 / Math.PI - 90)));
}
const mir = (pts) => pts.map(([x, y]) => [M(x), y]);
const arms = (f, P, opt) => arm(...P, f, opt) + arm(...mir(P), f, opt);
const shX = (f) => (f ? 29.4 : 27.4);
const relaxed = (f) => [[shX(f), 19.6], [shX(f) - (f ? 2.4 : 3), 35.2], [shX(f) - (f ? 3.8 : 4.6), 48]];

const D = (d) => `<g class="sil-d">${d}</g>`;
const chestD = (f) => f ? D(`<path d="M32.2,27.6 C34,29.6 36,29.2 37,27.8"/><path d="M42.8,27.6 C41,29.6 39,29.2 38,27.8"/><circle cx="37.5" cy="38.6" r=".4"/>`)
  : D(`<path d="M30.4,27.4 C33,29.8 36,29.4 37.5,27.6 C39,29.4 42,29.8 44.6,27.4"/><path d="M37.5,31 L37.5,44"/><circle cx="37.5" cy="39.2" r=".4"/>`);
const backD = D(`<path d="M37.5,17 L37.5,46"/><path d="M31.6,22.5 C33.4,26 34.4,28.6 34.6,31"/><path d="M43.4,22.5 C41.6,26 40.6,28.6 40.4,31"/><path d="M32.4,48.6 C35,47.4 37.5,48 37.5,51.2 C37.5,48 40,47.4 42.6,48.6"/>`);

// Perfil (mirando a la derecha)
function side(f) {
  const body = f
    ? `<path d="M35.6,14.6 C35.4,17.4 33.6,18.6 33.4,21.5 C33,25 33.2,28.5 33.8,32 C34.2,35 33,38 32.4,41 C31.6,44 31.8,48 33.4,51 C35,53 38.8,53 40.2,50.5 C41,48 41.2,44 40.8,41.5 C40.4,39 41,36.5 41.2,33.5 C41.6,31.5 42.6,29 42.4,26 C42.2,23 41,21 39.8,19.8 C39,18.6 39,16.8 39,14.6 Z"/>`
    : `<path d="M35.4,14.6 C35,17.4 33,18.6 32.6,21.6 C32.2,25 32.6,28.5 33.2,32 C33.6,35.4 32.8,38.6 32.6,41.5 C32.2,44.6 32.2,48 33.6,51 C35.2,53 39.4,53 40.6,50.5 C41.4,48 41.4,44.4 41,42 C40.6,39.4 41.4,36.5 41.8,33.8 C42.4,31 43.4,28.6 43.2,25.6 C43,22.6 41.6,20.6 40,19.6 C39,18.6 39,16.8 39,14.6 Z"/>`;
  const hair = f ? `<path d="M32.4,7.4 C32.6,2.4 42.2,2.4 42.4,7 C40,6.4 37.4,7.4 36.4,10 C35.6,12 34.4,13 33.2,13.6 C32.4,11.6 32.2,9.4 32.4,7.4 Z"/><path d="M33,8.6 C30.6,10.6 30.6,15.6 32.4,20.4 C33.4,16.6 34.6,13 34.4,10 Z"/>` : "";
  const k = f ? 0.82 : 1;
  return `${hair}${ell(37.6, 8.4, f ? 4.6 : 4.9, 5.6)}<path d="M41.8,7.6 L43.4,10.4 L41.6,10.8 Z"/><g transform="translate(37.5 0) scale(${f ? 1.12 : 1.22} 1) translate(-37.5 0)">${body}</g>
  ${seg([37.4, 49], [37.8, 72], f ? 11 : 10.8, f ? 11.6 : 11.4, f ? 5.4 : 5.8, 0.3, 0.6)}${seg([37.8, 72], [37.2, 93.2], f ? 5.4 : 5.8, f ? 6.6 : 7.2, 2.8, 0.3, -1)}${ell(38.8, 95.4, 3.8, 1.5)}
  ${ell(37.2, 20.8, 3.4 * k, 4 * k)}${seg([37.2, 20], [36.6, 35.5], 5.8 * k, 6.4 * k, 4.6 * k, 0.4)}${seg([36.6, 35.5], [37.8, 48.2], 4.8 * k, 5.4 * k, 3.2 * k, 0.3)}${ell(38.2, 51, 1.8 * k, 2.8 * k)}`;
}

// Ideas para la "Pose libre"
const up = (f) => [[shX(f), 19.6], [15.6, 17.6], [14.8, 6.4]];
export const POSES = [
  { id: "biceps", name: "Doble bíceps de frente", tip: "Brazos arriba, codos a la altura de los hombros y aprieta.",
    draw: (f) => head(f) + torso(f, 0.6) + arms(f, up(f), { flex: true, fist: true }) + legs(f, 1.2) + chestD(f) },
  { id: "dorsales", name: "Dorsales de frente", tip: "Manos en la cintura y abre la espalda hacia los lados.",
    draw: (f) => head(f) + torso(f, 2.2) + arms(f, [[shX(f), 19.6], [20.6, 31], [29.6, 38.2]], { fist: true }) + legs(f, 1.2) + chestD(f) },
  { id: "bicepsEsp", name: "Doble bíceps de espalda", tip: "De espalda, brazos arriba y aprieta la espalda completa.",
    draw: (f) => head(f, true) + torso(f, 0.6) + arms(f, up(f), { flex: true, fist: true }) + legs(f, 1.2, false) + backD },
  { id: "abs", name: "Abdominales y muslo", tip: "Manos detrás de la cabeza, una pierna adelante y aprieta el abdomen.",
    draw: (f) => torso(f) + arms(f, [[shX(f), 19.6], [21.6, 6.8], [33.2, 4.8]], { fist: true }) + head(f) + legs(f, 0.4) + chestD(f) },
];

const svg = (inner) => `<svg class="sil" viewBox="0 0 75 100" aria-hidden="true"><g fill="currentColor">${inner}</g></svg>`;
export function bodySvg(kind, sex = "") {
  const f = sex === "F";
  if (kind === "perfil") return svg(side(f));
  if (kind === "pose") return svg(POSES[0].draw(f));
  return svg(head(f, kind === "espalda") + torso(f) + arms(f, relaxed(f)) + legs(f) + (kind === "espalda" ? backD : chestD(f)));
}
export const poseSvg = (id, sex = "") => svg((POSES.find((p) => p.id === id) || POSES[0]).draw(sex === "F"));

// Cómo tomar cada foto
export const PHOTO_TIPS = {
  frente: "De frente, brazos relajados al costado, pies al ancho de las caderas. Mira a la cámara.",
  espalda: "De espalda, misma postura que la de frente. Pelo tomado si es largo.",
  perfil: "De lado (siempre el mismo), brazos relajados y postura natural, sin meter la guata.",
  pose: "Las poses que quieras (puedes subir varias). Algunas ideas:",
};
