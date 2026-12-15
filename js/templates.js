// Plantillas de rutinas (v1.65, pedido de Joaquín): punto de partida para un cliente nuevo. Las de fábrica usan los nombres de
// ejercicios de su propia rutina (así calzan con su biblioteca). Joaquín las ajusta (enfoque más maximalista o minimalista)
// cargándolas en un cliente, editándolas y guardándolas con "Guardar como plantilla" con el mismo nombre (reemplaza la de fábrica).
// Formato = el de "Importar rutinas": { name, desc, rotation?, routines: [{ name, days: [0–6, 0 = domingo], exercises: [{ name, sets: [{reps, rir}] }] }] }
const ex = (name, n = 2, reps = "6-8", rir = 1) => ({ name, sets: Array.from({ length: n }, () => ({ reps, rir })) });
const ABS = () => ex("Crunch Abdominal", 2, "8-12");
export const BUILTIN_TEMPLATES = [
  { id: "tpl-tp", name: "Torso / Pierna · 4 días", desc: "Lun Torso A · Mar Pierna A · Jue Torso B · Vie Pierna B", routines: [
    { name: "Torso A", days: [1], exercises: [ex("Press de Pecho Acostado en Máquina con Agarre Neutro"), ex("Jalón a Pecho Agarre Amplio"), ex("PecFly Sentado"), ex("Remo con Apoyo en Pecho en Máquina Agarre Neutro"), ex("Elevación Lateral Unilateral en Polea"), ex("Preacher Curl Unilateral"), ex("Extensión de Tríceps Uni Polea")] },
    { name: "Pierna A", days: [2], exercises: [ex("Pendulum Squat"), ex("RDL"), ex("Leg Extension"), ex("Leg Curl Sentado"), ex("Aductores"), ex("Pantorrilla"), ABS()] },
    { name: "Torso B", days: [4], exercises: [ex("Press Militar 90° en Máquina con Discos"), ex("Remo T Agarre Neutro"), ex("PecFly Sentado"), ex("Remo Unilateral Alto en Máquina con Discos Agarre Supino"), ex("Elevación Lateral Unilateral en Polea"), ex("Curl Martillo"), ex("Extensión de Tríceps DB")] },
    { name: "Pierna B", days: [5], exercises: [ex("Prensa Foco Cuádriceps"), ex("Hip Thrust BB"), ex("Leg Curl Sentado"), ex("Leg Extension"), ex("Abductores"), ex("Pantorrilla"), ABS()] }] },
  { id: "tpl-ap", name: "Anterior / Posterior · 4 días", desc: "Lun Anterior A · Mar Posterior A · Jue Anterior B · Vie Posterior B", routines: [
    { name: "Anterior A", days: [1], exercises: [ex("Pendulum Squat"), ex("Leg Extension"), ex("Press de Pecho Acostado en Máquina con Agarre Neutro"), ex("PecFly Sentado"), ex("Elevación Lateral Unilateral en Polea"), ex("Preacher Curl Unilateral"), ABS()] },
    { name: "Posterior A", days: [2], exercises: [ex("RDL"), ex("Leg Curl Sentado"), ex("Jalón a Pecho Agarre Amplio"), ex("Remo con Apoyo en Pecho en Máquina Agarre Neutro"), ex("Extensión de Tríceps Uni Polea"), ex("Aductores"), ex("Pantorrilla")] },
    { name: "Anterior B", days: [4], exercises: [ex("Prensa Foco Cuádriceps"), ex("Leg Extension"), ex("Press Militar 90° en Máquina con Discos"), ex("PecFly Sentado"), ex("Elevación Lateral Unilateral en Polea"), ex("Curl Martillo"), ABS()] },
    { name: "Posterior B", days: [5], exercises: [ex("SLDL o 45°"), ex("Leg Curl Sentado"), ex("Hip Thrust BB"), ex("Remo T Agarre Neutro"), ex("Remo Unilateral Alto en Máquina con Discos Agarre Supino"), ex("Extensión de Tríceps DB"), ex("Pantorrilla")] }] },
  { id: "tpl-fb", name: "Full body · 3 días", desc: "Lun Full body A · Mié Full body B · Vie Full body C", routines: [
    { name: "Full body A", days: [1], exercises: [ex("Pendulum Squat"), ex("Leg Curl Sentado"), ex("Press de Pecho Acostado en Máquina con Agarre Neutro"), ex("Jalón a Pecho Agarre Amplio"), ex("Elevación Lateral Unilateral en Polea"), ex("Preacher Curl Unilateral")] },
    { name: "Full body B", days: [3], exercises: [ex("RDL"), ex("Leg Extension"), ex("PecFly Sentado"), ex("Remo con Apoyo en Pecho en Máquina Agarre Neutro"), ex("Extensión de Tríceps Uni Polea"), ex("Pantorrilla")] },
    { name: "Full body C", days: [5], exercises: [ex("Prensa Foco Cuádriceps"), ex("Hip Thrust BB"), ex("Press Militar 90° en Máquina con Discos"), ex("Remo T Agarre Neutro"), ex("Curl Martillo"), ABS()] }] },
  { id: "tpl-s5", name: "Split 5 días · Empuje, Tracción, Pierna, Tren superior, Tren inferior", desc: "Lun Empuje · Mar Tracción · Mié Pierna · Vie Tren superior · Sáb Tren inferior", routines: [
    { name: "Empuje", days: [1], exercises: [ex("Press de Pecho Acostado en Máquina con Agarre Neutro"), ex("PecFly Sentado"), ex("Press Militar 90° en Máquina con Discos"), ex("Elevación Lateral Unilateral en Polea"), ex("Extensión de Tríceps Uni Polea"), ex("Extensión de Tríceps DB")] },
    { name: "Tracción", days: [2], exercises: [ex("Jalón a Pecho Agarre Amplio"), ex("Remo con Apoyo en Pecho en Máquina Agarre Neutro"), ex("Remo Unilateral Alto en Máquina con Discos Agarre Supino"), ex("Remo T Trapecio y DP"), ex("Preacher Curl Unilateral"), ex("Curl Martillo")] },
    { name: "Pierna", days: [3], exercises: [ex("Pendulum Squat"), ex("RDL"), ex("Leg Extension"), ex("Leg Curl Sentado"), ex("Aductores"), ex("Pantorrilla")] },
    { name: "Tren superior", days: [5], exercises: [ex("PecFly Sentado"), ex("Jalón a Pecho Agarre Amplio"), ex("Remo T Agarre Neutro"), ex("Elevación Lateral Unilateral en Polea"), ex("Preacher Curl Unilateral"), ex("Extensión de Tríceps Uni Polea")] },
    { name: "Tren inferior", days: [6], exercises: [ex("Prensa Foco Cuádriceps"), ex("Hip Thrust BB"), ex("Leg Curl Sentado"), ex("Leg Extension"), ex("Abductores"), ex("Pantorrilla"), ABS()] }] }
];
