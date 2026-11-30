// Plantillas de rutinas (v1.65, pedido de Joaquín): punto de partida para un cliente nuevo. Las de fábrica usan los nombres de
// ejercicios de su propia rutina (así calzan con su biblioteca). Joaquín las ajusta (enfoque más maximalista o minimalista)
// cargándolas en un cliente, editándolas y guardándolas con "Guardar como plantilla" con el mismo nombre (reemplaza la de fábrica).
// Formato = el de "Importar rutinas": { name, desc, rotation?, routines: [{ name, days: [0–6, 0 = domingo], exercises: [{ name, sets: [{reps, rir}] }] }] }
const ex = (name, n = 2, reps = "6-8", rir = 1) => ({ name, sets: Array.from({ length: n }, () => ({ reps, rir })) });
const ABS = () => ex("Crunch Abdominal", 2, "8-12");
export const BUILTIN_TEMPLATES = [
  { id: "tpl-tp", name: "Torso / Pierna · 4 días", desc: "Lun Torso A · Mar Pierna A · Jue Torso B · Vie Pierna B", routines: [
    { name: "Torso A", days: [1], exercises: [ex("PL Press Inclinado"), ex("Jalón a Pecho Agarre Amplio"), ex("PecFly"), ex("Remo Espalda Completa"), ex("Elevaciones Laterales Polea"), ex("Preacher Curl Unilateral"), ex("Extensión de Tríceps Uni Polea")] },
    { name: "Pierna A", days: [2], exercises: [ex("Pendulum Squat"), ex("RDL"), ex("Leg Extension"), ex("Leg Curl Sentado"), ex("Aductores"), ex("Pantorrilla"), ABS()] },
    { name: "Torso B", days: [4], exercises: [ex("Press Militar Delt Ant"), ex("Remo T Espalda Completa"), ex("PecFly"), ex("Remo Foco Dorsal Uni PL"), ex("Elevaciones Laterales Polea"), ex("Curl Martillo"), ex("Extensión de Tríceps DB")] },
    { name: "Pierna B", days: [5], exercises: [ex("Prensa Foco Cuádriceps"), ex("Hip Thrust BB"), ex("Leg Curl Sentado"), ex("Leg Extension"), ex("Abductores"), ex("Pantorrilla"), ABS()] }] },
  { id: "tpl-ap", name: "Anterior / Posterior · 4 días", desc: "Lun Anterior A · Mar Posterior A · Jue Anterior B · Vie Posterior B", routines: [
    { name: "Anterior A", days: [1], exercises: [ex("Pendulum Squat"), ex("Leg Extension"), ex("PL Press Inclinado"), ex("PecFly"), ex("Elevaciones Laterales Polea"), ex("Preacher Curl Unilateral"), ABS()] },
    { name: "Posterior A", days: [2], exercises: [ex("RDL"), ex("Leg Curl Sentado"), ex("Jalón a Pecho Agarre Amplio"), ex("Remo Espalda Completa"), ex("Extensión de Tríceps Uni Polea"), ex("Aductores"), ex("Pantorrilla")] },
    { name: "Anterior B", days: [4], exercises: [ex("Prensa Foco Cuádriceps"), ex("Leg Extension"), ex("Press Militar Delt Ant"), ex("PecFly"), ex("Elevaciones Laterales Polea"), ex("Curl Martillo"), ABS()] },
    { name: "Posterior B", days: [5], exercises: [ex("SLDL o 45°"), ex("Leg Curl Sentado"), ex("Hip Thrust BB"), ex("Remo T Espalda Completa"), ex("Remo Foco Dorsal Uni PL"), ex("Extensión de Tríceps DB"), ex("Pantorrilla")] }] },
  { id: "tpl-fb", name: "Full body · 3 días", desc: "Lun Full body A · Mié Full body B · Vie Full body C", routines: [
    { name: "Full body A", days: [1], exercises: [ex("Pendulum Squat"), ex("Leg Curl Sentado"), ex("PL Press Inclinado"), ex("Jalón a Pecho Agarre Amplio"), ex("Elevaciones Laterales Polea"), ex("Preacher Curl Unilateral")] },
    { name: "Full body B", days: [3], exercises: [ex("RDL"), ex("Leg Extension"), ex("PecFly"), ex("Remo Espalda Completa"), ex("Extensión de Tríceps Uni Polea"), ex("Pantorrilla")] },
    { name: "Full body C", days: [5], exercises: [ex("Prensa Foco Cuádriceps"), ex("Hip Thrust BB"), ex("Press Militar Delt Ant"), ex("Remo T Espalda Completa"), ex("Curl Martillo"), ABS()] }] },
  { id: "tpl-s5", name: "Split 5 días · Empuje, Tracción, Pierna, Tren superior, Tren inferior", desc: "Lun Empuje · Mar Tracción · Mié Pierna · Vie Tren superior · Sáb Tren inferior", routines: [
    { name: "Empuje", days: [1], exercises: [ex("PL Press Inclinado"), ex("PecFly"), ex("Press Militar Delt Ant"), ex("Elevaciones Laterales Polea"), ex("Extensión de Tríceps Uni Polea"), ex("Extensión de Tríceps DB")] },
    { name: "Tracción", days: [2], exercises: [ex("Jalón a Pecho Agarre Amplio"), ex("Remo Espalda Completa"), ex("Remo Foco Dorsal Uni PL"), ex("Remo T Trapecio y DP"), ex("Preacher Curl Unilateral"), ex("Curl Martillo")] },
    { name: "Pierna", days: [3], exercises: [ex("Pendulum Squat"), ex("RDL"), ex("Leg Extension"), ex("Leg Curl Sentado"), ex("Aductores"), ex("Pantorrilla")] },
    { name: "Tren superior", days: [5], exercises: [ex("PecFly"), ex("Jalón a Pecho Agarre Amplio"), ex("Remo T Espalda Completa"), ex("Elevaciones Laterales Polea"), ex("Preacher Curl Unilateral"), ex("Extensión de Tríceps Uni Polea")] },
    { name: "Tren inferior", days: [6], exercises: [ex("Prensa Foco Cuádriceps"), ex("Hip Thrust BB"), ex("Leg Curl Sentado"), ex("Leg Extension"), ex("Abductores"), ex("Pantorrilla"), ABS()] }] }
];
