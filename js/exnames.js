// v1.94.0 (Joaquín): nombres de ejercicios casi iguales ("Press de pecho en máquina" / "Press de pecho máquina").
// Se comparan por palabras: sin tildes, mayúsculas, signos ni palabras de relleno (de, en, con…), con plurales simples
// y abreviaturas comunes (DB = mancuerna). Son "posibles repetidos": siempre decide el coach.
const STOP = new Set(["de", "del", "en", "con", "a", "al", "la", "el", "los", "las", "y", "e", "para", "un", "una", "por", "sobre", "tipo"]);
const SYN = { db: "mancuerna", dumbbell: "mancuerna", mancuernas: "mancuerna", bb: "barra", maq: "maquina", mq: "maquina", machine: "maquina", cable: "polea", poleas: "polea", uni: "unilateral", unilat: "unilateral", sm: "smith" };

export const nkEx = (x) => String(x || "").normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/\s+/g, " ").trim().toLowerCase();

const stem = (t) => t.length > 5 && t.endsWith("iones") ? t.slice(0, -2) : t.length > 3 && t.endsWith("s") ? t.slice(0, -1) : t;

export function exTokens(name) {
  return nkEx(name).replace(/[^a-z0-9°ñ]+/g, " ").split(" ").filter(Boolean).map((t) => SYN[t] || t).filter((t) => !STOP.has(t)).map(stem).sort();
}

function lev(a, b) {
  if (Math.abs(a.length - b.length) > 1) return 9;
  const d = Array.from({ length: a.length + 1 }, (_, i) => [i, ...Array(b.length).fill(0)]);
  for (let j = 1; j <= b.length; j++) d[0][j] = j;
  for (let i = 1; i <= a.length; i++) for (let j = 1; j <= b.length; j++) d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
  return d[a.length][b.length];
}

// ¿Son probablemente el mismo ejercicio? Mismas palabras (en cualquier orden), las mismas pegadas ("hipthrust"),
// o una sola palabra distinta por un error de tipeo (una letra, en palabras de 4+ letras: "maquna", "alta/alto").
const OPUESTOS = [["abduc", "aduc"]];
export function sameEx(a, b) {
  const ta = exTokens(a), tb = exTokens(b);
  if (!ta.length || !tb.length) return false;
  if (ta.join(" ") === tb.join(" ") || ta.join("") === tb.join("")) return true;
  const ca = {}, cb = {}; ta.forEach((t) => (ca[t] = (ca[t] || 0) + 1)); tb.forEach((t) => (cb[t] = (cb[t] || 0) + 1));
  const onlyA = ta.filter((t) => !(cb[t] > 0 && cb[t]--)), onlyB = tb.filter((t) => !(ca[t] > 0 && ca[t]--));
  if (onlyA.length !== 1 || onlyB.length !== 1) return false;
  // Palabras que se escriben casi igual pero son ejercicios opuestos (abductores ≠ aductores)
  if (OPUESTOS.some(([x, y]) => (onlyA[0].startsWith(x) && onlyB[0].startsWith(y)) || (onlyA[0].startsWith(y) && onlyB[0].startsWith(x)))) return false;
  return Math.min(onlyA[0].length, onlyB[0].length) >= 4 && lev(onlyA[0], onlyB[0]) <= 1;
}

// Grupos de posibles repetidos entre los ítems de la biblioteca ([{id, name, notDup?}]). notDup = ids que el coach dijo que NO son el mismo.
export function dupGroups(items) {
  const p = items.map((_, i) => i), f = (i) => (p[i] === i ? i : (p[i] = f(p[i])));
  for (let i = 0; i < items.length; i++) for (let j = i + 1; j < items.length; j++) {
    const a = items[i], b = items[j];
    if ((a.notDup || []).includes(b.id) || (b.notDup || []).includes(a.id)) continue;
    if (sameEx(a.name, b.name)) p[f(i)] = f(j);
  }
  const g = {}; items.forEach((x, i) => (g[f(i)] = g[f(i)] || []).push(x));
  return Object.values(g).filter((x) => x.length > 1);
}
