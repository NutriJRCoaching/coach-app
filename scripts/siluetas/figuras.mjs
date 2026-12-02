// Genera las figuras RELLENAS (negro sobre blanco) que después trazar.py convierte en un solo contorno.
// Proporciones antropométricas (altura 94: cabeza 3–15,6, hombros 19,5, codo 37,8, muñeca 51, entrepierna 54, rodilla 70,5, tobillo 92,6).
// Uso: node scripts/siluetas/figuras.mjs > /tmp/figuras.json
const C = 37.5, r = (n) => +n.toFixed(2);
function seg([ax, ay], [bx, by], w1, wm, w2, t = 0.4, off = 0) {
  const dx = bx - ax, dy = by - ay, d = Math.hypot(dx, dy) || 1, nx = -dy / d, ny = dx / d, mx = ax + dx * t, my = ay + dy * t;
  const side = (s) => { const p0 = [ax + nx * s * w1 / 2, ay + ny * s * w1 / 2], p2 = [bx + nx * s * w2 / 2, by + ny * s * w2 / 2], h = wm / 2 + s * off, pm = [mx + nx * s * h, my + ny * s * h]; return { p0, p2, c: [2 * pm[0] - (p0[0] + p2[0]) / 2, 2 * pm[1] - (p0[1] + p2[1]) / 2] }; };
  const L = side(1), R = side(-1), P = (p) => `${r(p[0])},${r(p[1])}`;
  return `<path d="M${P(L.p0)} Q${P(L.c)} ${P(L.p2)} L${P(R.p2)} Q${P(R.c)} ${P(R.p0)} Z"/><circle cx="${r(ax)}" cy="${r(ay)}" r="${r(w1 / 2)}"/><circle cx="${r(bx)}" cy="${r(by)}" r="${r(w2 / 2)}"/>`;
}
const ell = (cx, cy, rx, ry, rot = 0) => `<ellipse cx="${r(cx)}" cy="${r(cy)}" rx="${rx}" ry="${ry}" transform="rotate(${r(rot)} ${r(cx)} ${r(cy)})"/>`;
const poly = (pts) => `<path d="M${pts.map(([x, y]) => `${r(x)},${r(y)}`).join(" L")} Z"/>`;
const sym = (half) => [...half.map(([x, y]) => [C - x, y]), ...half.slice().reverse().map(([x, y]) => [C + x, y])];

const P = {
  M: { hrx: 4.3, hry: 6.2, neck: 2.8, delt: [11, 22.4, 3.5, 4.4], sh: 10.6, ua: [6.6, 7.2, 5.2], fa: [5.2, 6, 3.4], hand: [1.9, 3.3],
    torso: [[2.8, 15.2], [6.6, 18.2], [10.2, 19.4], [10.6, 23], [9.8, 26.5], [10, 30], [9, 35], [7.6, 40], [8.2, 44.5], [9.4, 49], [9.2, 52], [5, 54.6], [0, 54]],
    hip: 5.5, th: [10.6, 10.6, 5.8], cf: [5.8, 6.9, 3.1], foot: [2.7, 1.7] },
  F: { hrx: 4, hry: 5.9, neck: 2.3, delt: [9.3, 22, 2.8, 3.6], sh: 9, ua: [5.2, 5.5, 4.2], fa: [4.2, 4.8, 2.8], hand: [1.6, 3],
    torso: [[2.3, 15.4], [5.8, 18.4], [8.6, 19.6], [8.8, 22.6], [8.2, 26], [8.7, 29.4], [7.8, 33], [6.1, 38.5], [7.2, 43], [9, 48.5], [9, 52], [5, 55], [0, 54.2]],
    hip: 5.2, th: [10.2, 10.4, 5.3], cf: [5.3, 6.3, 2.9], foot: [2.4, 1.6] },
};

function head(p, f, back) {
  let h = ell(C, 9.3, p.hrx, p.hry);
  if (f) h += back ? poly([[C - 4.6, 8], [C - 4.4, 13], [C - 3.6, 19.5], [C + 3.6, 19.5], [C + 4.4, 13], [C + 4.6, 8]]) + ell(C, 8, 4.6, 5.4)
    : ell(C, 7.6, 4.6, 5) + poly([[C - 4.6, 8], [C - 4.6, 14], [C - 4, 19], [C - 2.6, 19], [C - 3.4, 12], [C + 3.4, 12], [C + 2.6, 19], [C + 4, 19], [C + 4.6, 14], [C + 4.6, 8]]);
  return h;
}
function arm(p, s, el, wr, { flex = false, fist = false } = {}) {
  const X = (x) => C + s * x, sh = [X(p.sh), 21.6], E = [X(el[0]), el[1]], W = [X(wr[0]), wr[1]];
  const dx = W[0] - E[0], dy = W[1] - E[1], d = Math.hypot(dx, dy);
  const H = [W[0] + dx / d * (fist ? 1.6 : 2.8), W[1] + dy / d * (fist ? 1.6 : 2.8)];
  return ell(X(p.delt[0]), p.delt[1], p.delt[2], p.delt[3], s * -8)
    + seg(sh, E, p.ua[0], p.ua[1] * (flex ? 1.3 : 1), p.ua[2], flex ? 0.5 : 0.38, flex ? -s * 0 : 0)
    + seg(E, W, p.fa[0], p.fa[1], p.fa[2], 0.25)
    + (fist ? `<circle cx="${r(H[0])}" cy="${r(H[1])}" r="${r(p.fa[1] * 0.46)}"/>` : ell(H[0], H[1], p.hand[0], p.hand[1], Math.atan2(dy, dx) * 180 / Math.PI - 90));
}
function leg(p, s, knee = [0, 0], ank = [0, 0], back = false) {
  const X = (x) => C + s * x, H = [X(p.hip), 51], K = [X(p.hip - 0.5 + knee[0]), 70.5 + knee[1]], A = [X(p.hip - 0.7 + ank[0]), 92.6 + ank[1]];
  return seg(H, K, p.th[0], p.th[1], p.th[2], 0.25, 0.4) + seg(K, A, p.cf[0], p.cf[1], p.cf[2], 0.28, s * 0.6)
    + (back ? ell(A[0], 95, p.foot[0] * 0.85, p.foot[1] * 1.1) : ell(A[0] + s * 0.4, 95.2, p.foot[0], p.foot[1]));
}
const torso = (p, lat = 0) => poly(sym(p.torso.map(([x, y]) => [y > 27 && y < 38 ? x + lat * Math.sin(((y - 27) / 11) * Math.PI) : x, y])));
const neck = (p) => `<rect x="${C - p.neck}" y="13" width="${p.neck * 2}" height="7"/>`;
const relaxed = (p, s) => arm(p, s, [p.sh + 3.4, 37.4], [p.sh + 5.8, 50]);

function front(f, back = false) { const p = P[f ? "F" : "M"]; return head(p, f, back) + neck(p) + torso(p) + relaxed(p, -1) + relaxed(p, 1) + leg(p, -1, [0, 0], [0, 0], back) + leg(p, 1, [0, 0], [0, 0], back); }
function side(f) {
  const p = P[f ? "F" : "M"], k = f ? 0.86 : 1;
  const body = f
    ? [[35.6, 15], [33.8, 20.5], [33.4, 27], [34, 34], [33, 41], [31.8, 47], [32.4, 52.5], [35, 55.5], [41.2, 54], [41.6, 46], [40.6, 40], [41.4, 35], [43.2, 30], [43.2, 26], [41.8, 21.5], [39.8, 16.8]]
    : [[35.4, 15], [33.2, 21], [32.8, 27.5], [33.8, 35], [33.2, 42], [32.4, 47.5], [33, 52.5], [35.2, 55.4], [41.8, 54], [42.2, 46], [41.6, 40], [42.4, 34.5], [44, 29], [43.6, 23.5], [41.6, 19.5], [40, 16.5]];
  let o = ell(37.6, 9.3, p.hrx + 0.5, p.hry) + poly([[41.6, 8.6], [43.3, 11.4], [41.4, 11.8]]) + `<rect x="35.4" y="13" width="${f ? 4.2 : 4.8}" height="6"/>` + poly(body);
  if (f) o += ell(37.2, 7.8, 4.8, 4.9) + poly([[33.6, 7.6], [31.2, 12], [31.4, 19], [33, 22], [34.8, 14]]);
  o += seg([37.6, 51], [38.4, 70.5], p.th[0] + 1.4, p.th[1] + 1.4, p.th[2] + 0.4, 0.3, 0.6) + seg([38.4, 70.5], [37.6, 92.6], p.cf[0] + 0.4, p.cf[1] + 0.6, p.cf[2] + 0.2, 0.3, -1) + ell(39.6, 95.2, 4.4, 1.7);
  o += seg([37.4, 21.8], [36.6, 37.8], 6 * k, 6.6 * k, 5 * k, 0.4) + seg([36.6, 37.8], [37.8, 50.6], 5 * k, 5.6 * k, 3.2 * k, 0.25) + ell(38.3, 53.6, 1.8 * k, 3.1 * k, -8);
  return o;
}
const POSES = {
  biceps: (f, back) => { const p = P[f ? "F" : "M"]; return head(p, f, back) + neck(p) + torso(p, 0.6) + [-1, 1].map((s) => arm(p, s, [22.8, 19.2], [21.4, 7.4], { flex: true, fist: true })).join("") + leg(p, -1, [0.8, 0], [1.6, 0], back) + leg(p, 1, [0.8, 0], [1.6, 0], back); },
  dorsales: (f) => { const p = P[f ? "F" : "M"]; return head(p, f) + neck(p) + torso(p, 1.8) + [-1, 1].map((s) => arm(p, s, [19.4, 32.8], [9.6, 40.2], { fist: true })).join("") + leg(p, -1, [0.8, 0], [1.6, 0]) + leg(p, 1, [0.8, 0], [1.6, 0]); },
  abs: (f) => { const p = P[f ? "F" : "M"]; return [-1, 1].map((s) => arm(p, s, [14.2, 5.2], [3.4, 3.2], { fist: true })).join("") + head(p, f) + neck(p) + torso(p) + leg(p, -1, [-0.6, 0], [-0.4, 0]) + leg(p, 1, [1.6, -0.6], [3.6, -0.8]); },
};
const out = {};
for (const sx of ["M", "F"]) {
  const f = sx === "F";
  out[`frente-${sx}`] = front(f); out[`espalda-${sx}`] = front(f, true); out[`perfil-${sx}`] = side(f);
  out[`biceps-${sx}`] = POSES.biceps(f); out[`bicepsEsp-${sx}`] = POSES.biceps(f, true); out[`dorsales-${sx}`] = POSES.dorsales(f); out[`abs-${sx}`] = POSES.abs(f);
}
console.log(JSON.stringify(out));
