// v1.133.0 (Joaquín): la app lee la meta del foco ("en promedio más de 310 g de carbohidratos") y dice si la logró con lo registrado.
// Sin servicios externos. Si la redacción no se entiende con seguridad, devuelve null y se marca a mano: no adivinar.
import { dayTotals, sleepHours, sum, avg, r0, r1 } from "./util.js";
import { revNo, hasFood } from "./data.js";

const norm = (s) => String(s || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase()
  .replace(/(\d)\.(\d{3})(?!\d)/g, "$1$2").replace(/(\d),(\d)/g, "$1.$2").replace(/(\d+(?:\.\d+)?)\s*(?:mil\b|k\b)/g, (_, n) => n * 1000)
  .replace(/\b(una|dos|tres|cuatro|cinco|seis|siete)\b/g, (w) => ({ una: 1, dos: 2, tres: 3, cuatro: 4, cinco: 5, seis: 6, siete: 7 })[w]);
const METRICS = [
  ["cho", /carbohidrat|\bcarbos\b|\bcho\b|hidratos/], ["prot", /protei/], ["fat", /grasas?\b|lipid/], ["kcal", /calori|kcal/],
  ["steps", /\bpasos\b/], ["water", /\bagua\b/], ["sleep", /\bdorm|\bduerm|\bsueno|acost/], ["cardio", /cardio/],
  ["weigh", /pesarte|pesarse|pesaje|(registr|anot)\w* (tu |su |el )?peso/], ["food", /(registr|anot)\w* .*(comida|aliment|todo lo que)/],
  ["train", /entrenamient|\bentrenar\b|\bsesion|\brutinas?\b/]
];
// Condiciones que la app no sabe separar (momentos, días específicos, alimentos puntuales, varias cosas)
const HARD = /antes de entren|despues de entren|post.?entren|pre.?entren|desayuno|almuerzo|\bcena\b|\bonce\b|colacion|cada comida|por comida|fin(es)? de semana|lunes|martes|miercoles|jueves|viernes|sabado|domingo|dias? de (entren|pierna|descanso)|fruta|verdura|vasos|sin\b(?! pasar)|no saltar|calidad/;
const L = { cho: "g de CHO", prot: "g de proteína", fat: "g de grasa", kcal: "kcal", steps: "pasos", water: "ml de agua", sleep: "h de sueño" };

export function checkGoal(text, { client: c, days, dates, plan }) {
  const s = norm(text);
  const hit = METRICS.filter(([, rx]) => rx.test(s)).map(([k]) => k);
  if (hit.length !== 1 || HARD.test(s.replace(/antes de las/g, ""))) return null;
  const k = hit[0], D = dates.map((d) => days[d] || {});
  let rest = s, n = null;
  const dm = rest.match(/(\d)\s*(?:de 7\s*)?(?:dias|veces|noches|entrenamientos|sesiones|rutinas)|(\d) de 7/);
  if (dm) { n = +(dm[1] || dm[2]); rest = rest.replace(dm[0], " "); }
  else if (/todos los dias|todas las noches|cada dia/.test(s) && !/promedio/.test(s)) n = dates.length;
  rest = rest.replace(/a la semana|por semana|de 7/g, " ");
  const le = /menos de|\bbajo\b|no (pasar|superar)|maximo|sin pasar/.test(rest), ge = /mas de|al menos|minimo|sobre|llegar|superar|por lo menos/.test(rest) && !le;
  const res = (ratio, txt) => ({ r: ratio >= 1 ? "si" : ratio >= 0.9 ? "medias" : "no", txt });
  const count = (got, need, what) => res(got >= need ? 1 : got / need >= 0.7 ? 0.9 : 0, `${got} ${what} (meta ${need})`);
  const clock = rest.match(/antes de las?\s*(\d{1,2})(?::(\d{2}))?/);
  if (k === "sleep" && clock) {
    const mins = (h, m) => (h < 12 ? h + 24 : h) * 60 + m;
    let h = +clock[1]; if (h >= 8 && h <= 11) h += 12;
    const lim = mins(h % 24, +(clock[2] || 0)), B = D.map((d) => /^(\d{1,2}):(\d{2})/.exec(d.sleep?.bed || "")).filter(Boolean).map((m) => mins(+m[1], +m[2]));
    if (!B.length) return null;
    if (!n) { const a = avg(B), t = Math.round(a) % 1440; return res(a <= lim ? 1 : a <= lim + 20 ? 0.9 : 0, `se acostó en promedio a las ${Math.floor(t / 60)}:${String(t % 60).padStart(2, "0")} · ${B.length} noche${B.length === 1 ? "" : "s"}`); }
    return count(B.filter((v) => v <= lim).length, n, `noches a tiempo (registró ${B.length})`);
  }
  if (/antes de|despues de|\bentre\b/.test(rest)) return null;
  const nums = (rest.match(/\d+(?:\.\d+)?/g) || []).map(Number);
  if (nums.length > 1) return null;
  if (k === "train") {
    if (!plan || nums.length) return null;
    const need = n && n < dates.length ? n : /todos|todas|complet|cumpl/.test(s) ? plan.total : null;
    return need ? count(plan.doneCount, need, "entrenamientos") : null;
  }
  if (k === "food") return nums.length ? null : count(D.filter((d) => hasFood(d)).length, n || (/todos|todas/.test(s) ? 7 : 0) || 7, "días con comida registrada");
  if (k === "weigh") return nums.length || !n ? null : count(D.filter((d) => d.weight).length, n, "pesajes");
  if (k === "cardio") {
    const min = nums[0] || 1; if (!n) return null;
    return count(D.filter((d) => sum(d.cardio || [], (y) => y.min) >= min).length, n, "días de cardio");
  }
  let goal = nums[0];
  if (goal == null) { if (!/meta|objetivo|indicad|pauta/.test(s)) return null; goal = +c[k]; }
  if (!goal) return null;
  if (k === "water" && goal < 20) goal *= 1000;
  if ((k === "sleep" && (goal < 3 || goal > 14)) || (k === "steps" && goal < 1000) || (k === "water" && goal < 500)) return null;
  const val = (d) => k === "steps" ? +d.steps || null : k === "water" ? sum(d.water || [], (y) => y.ml) || null : k === "sleep" ? sleepHours(d.sleep) : hasFood(d) ? dayTotals(d)[k] : null;
  const rk = { cho: "cho", prot: "prot", fat: "fat", kcal: "kcal" }[k] || k;
  const V = D.filter((d) => !revNo(d, rk)).map(val).filter((v) => v != null);
  if (!V.length) return { r: null, txt: "sin registros esta semana" };
  const fmt = (v) => (k === "sleep" ? r1(v) : r0(v));
  const near = k === "kcal" && !le && !ge; // "comer 2.400 kcal" = cerca de la meta, no "lo que sea de más"
  const ok = (v) => (le ? v <= goal : near ? Math.abs(v - goal) <= goal * 0.05 : ge ? v >= goal : v >= goal * 0.97);
  if (n) return count(V.filter(ok).length, n, `días cumpliendo ${fmt(goal)} ${L[k]}`);
  const a = avg(V), ratio = ok(a) ? 1 : (le || near ? Math.abs(a - goal) / goal <= 0.08 : a >= goal * 0.9) ? 0.9 : 0;
  return res(ratio, `promedio ${fmt(a)} ${L[k]} (meta ${le ? "máx. " : ""}${fmt(goal)}) · ${V.length} día${V.length === 1 ? "" : "s"}`);
}
