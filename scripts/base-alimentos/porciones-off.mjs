// Porciones del MANUAL de intercambio de Joaquín → productos envasados de Open Food Facts (js/offchile.js).
// Solo productos "simples" que se reconocen sin dudas por el nombre (leches blancas, quesillo, pavo, aceites, arroz,
// fideos secos, avena, atún, mantequilla, azúcar, huevos, legumbres secas, frutos secos naturales, pan de molde)
// Y cuyo aporte calza con el grupo: el macro que define el grupo, en los gramos del manual, debe quedar entre
// 65 % y 140 % del valor del grupo, y las kcal entre 60 % y 150 %. Lo que no calza se deja sin grupo.
// Uso: node scripts/base-alimentos/porciones-off.mjs  → escribe js/offporc.js
import { writeFileSync } from "node:fs";
import { OFF_CL } from "../../js/offchile.js";
import { INTERCAMBIO } from "../../js/intercambio.js";
const IC = Object.fromEntries(INTERCAMBIO.map((r) => [r[0], r]));
const G = { // macro que define el grupo y su valor por porción (igual que gen.py) + kcal del grupo
  "Cereales": ["cho", 30, 140], "Lácteos altos en grasa": ["cho", 9, 110], "Lácteos medios en grasa": ["cho", 9, 85],
  "Lácteos bajos en grasa": ["cho", 10, 70], "Carnes magras": ["prot", 11, 65], "Carnes grasas": ["prot", 11, 120],
  "Huevo": ["prot", 6, 75], "Legumbres": ["cho", 30, 170], "Aceites y grasas": ["fat", 20, 180],
  "Alimentos ricos en lípidos": ["fat", 15, 175], "Azúcar": ["cho", 5, 20],
};
const n = (s) => String(s || "").toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/\s+/g, " ").trim();
const NOT = /sabor|chocolate|cacao|frutilla|vainilla|platano|manjar|cafe|protein|polvo|instantanea|condensada|evaporada|batido|postre|con |light ?mix/;
const RULES = [ // [regex sobre el nombre, alimento del manual, exclusiones extra]
  [/^leche (liquida )?(semi ?descremada)\b/, "Leche larga vida semidescremada", NOT],
  [/^leche (liquida )?descremada\b/, "Leche Descremada", NOT],
  [/^leche (liquida )?entera\b/, "Leche entera pasteurizada", NOT],
  [/^quesillo\b.*(light|0 ?%|sin grasa|reducido)/, "Quesillo light", /sabor|con /],
  [/^quesillo\b/, "Quesillo", /sabor|con /],
  [/^(jamon (de )?pavo|pechuga (de )?pavo)\b/, "Jamón de pavo", /molida|bistec|corte|cruda|filete/],
  [/^aceite (de )?(oliva|maravilla|canola|vegetal|maiz|soya|pepita|palta|coco|girasol|sesamo|linaza)\b/, "Aceite de maravilla", /spray|aerosol/],
  [/^arroz\b/, "Arroz crudo", /leche|con |sabor|chaufa|preparad|listo|galleta|inflad|harina|cocid|bebida|take a break|microond/],
  [/^(fideos|spaghetti|espagueti|tallarines?|corbatas|tornillos|quifaros|cabello de angel|penne|rigatoni|espirales|mostacholes|caracoles|rigatti)\b/, "Fideos crudos", /instant|ramen|cocid|sopa|salsa|con |arroz|listo/],
  [/^avena\b/, "Avena", /bebida|liquida|leche|galleta|barra|con |sabor|chocolate|cereal|crunch/],
  [/^atun\b.*(agua|natural)/, "Atún en agua", /aceite|salsa|con /],
  [/^atun\b.*aceite/, "Atún en aceite", /salsa|con (?!aceite)/],
  [/^mantequilla\b/, "Mantequilla/margarina", /mani|almendra|cacahuate|cacao|galleta|con /],
  [/^azucar\b/, "Azúcar", /flor|light|stevia|sucralosa|sin azucar/],
  [/^huevos?\b/, "Huevo entero", /chocolate|pascua|codorniz|relleno|3d|polvo/],
  [/^(porotos?|lentejas?|garbanzos?)\b/, "LEG", /cocid|conserva|lata|listo|listas|preparad|con |guiso|salsa|harina|snack|sazon|sin sal/],
  [/^(mani|almendras|nueces|pistachos?|avellanas)\b/, "NUT", /chocolate|confitad|banad|japones|crema|mantequilla|miel|caramel|cubiert|sabor|pasas|crocante|cacao|pasta/],
  [/^pan (de )?molde\b.*(integral|multigrano|semillas|centeno)/, "Pan integral molde", /sin gluten/],
  [/^pan (de )?molde\b/, "PANMOLDE", /sin gluten/],
];
const LEG = (nm) => /lenteja/.test(nm) ? "Lenteja cruda" : /garbanzo/.test(nm) ? "Garbanzo crudo" : "Poroto crudo";
const NUT = (nm) => /^mani/.test(nm) ? "Maní/salado" : /^almendra/.test(nm) ? "Almendras/saladas" : /^nuez|^nueces/.test(nm) ? "Nueces" : /^pistach/.test(nm) ? "Pistacho" : "Avellanas";
const EXTRA = { PANMOLDE: ["Pan de molde blanco", "Cereales", "2 rebanadas", 60] };
const out = {}, kept = {}, rej = {};
for (const r of OFF_CL) {
  const [code, name, brand, kcal, cho, fat, prot] = r, nm = n(name);
  for (const [re, key0, not] of RULES) {
    if (!re.test(nm)) continue;
    if (not && not.test(nm)) break;
    const key = key0 === "LEG" ? LEG(nm) : key0 === "NUT" ? NUT(nm) : key0;
    const [, cat, med, g] = EXTRA[key] || IC[key];
    const [mac, val, kc] = G[cat], v = ({ cho, fat, prot })[mac] * g / 100, k = kcal * g / 100;
    const ok = v >= 0.65 * val && v <= 1.4 * val && k >= 0.6 * kc && k <= 1.5 * kc;
    (ok ? kept : rej)[key] = ((ok ? kept : rej)[key] || 0) + 1;
    if (ok) out[code] = [cat, g, med];
    break;
  }
}
const lines = Object.entries(out).map(([c, v]) => `"${c}":${JSON.stringify(v)}`);
writeFileSync(new URL("../../js/offporc.js", import.meta.url), `// Grupo, gramos de 1 porción y medida casera del MANUAL de porciones de intercambio para productos envasados de
// Open Food Facts (js/offchile.js) que se reconocen sin dudas y cuyo aporte calza con el grupo.
// Generado con scripts/base-alimentos/porciones-off.mjs (v1.108, dic 2026). ${lines.length} productos.
export const OFF_POR = {\n${lines.join(",\n")}\n};\n`);
console.log("asignados", lines.length, kept, "\nrechazados por aporte", rej);
