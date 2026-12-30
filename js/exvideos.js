// Videos de ejecución de Joaquín, alojados en la misma app (carpeta videos/, servida por GitHub Pages).
// Se comprimen con scripts/videos/comprimir.sh (MP4 H.264, 540 px de ancho, sin audio, recortados a posición de inicio + 3 repeticiones: 70–500 KB por video)
// y se agregan aquí: el cliente los ve directo en "Tips de ejecución" de cada ejercicio, sin links externos.
// Se enlazan por NOMBRE del ejercicio (mismo criterio que "Posibles repetidos": tildes, orden, plurales y
// errores de una letra no importan), así no hay que tocar la biblioteca ni las rutinas de cada cliente.
// Sin conexión (v1.139): js/offline.js guarda en el celular los de las rutinas del cliente. Si cambias un video, usa OTRO nombre
// de archivo (ej. "-2"): uno ya guardado no se vuelve a bajar.
import { sameEx } from "./exnames.js";

// { name: nombre del ejercicio, file: "videos/xxx.mp4", poster: "videos/xxx.jpg", secs: duración, also?: [otros nombres] }
export const EX_VIDEOS = [
  { name: "Jalón a Pecho Agarre Amplio", file: "videos/jalon-pecho-agarre-amplio.mp4", poster: "videos/jalon-pecho-agarre-amplio.jpg", secs: 11, also: ["Jalón al pecho", "Jalón a pecho", "Jalón al pecho agarre abierto", "Lat pulldown"] },
  { name: "Leg Extension Bilateral", file: "videos/leg-extension-bilateral.mp4", poster: "videos/leg-extension-bilateral.jpg", secs: 13, also: ["Leg Extension Bilateral Pausado", "Leg Extension", "Leg Extesion Bilateral", "Extensión de cuádriceps", "Extensión de rodilla", "Extensión de piernas", "Leg Extension en máquina"] },
  { name: "Abducción de Cadera en Máquina Sentado con Cadera Flexionada", file: "videos/abductores-maquina-2.mp4", poster: "videos/abductores-maquina-2.jpg", secs: 9, also: ["Abductores en Máquina", "Abductores con Torso Inclinado", "Abductores", "Abductor"] },
  { name: "Aducción de Cadera en Máquina Sentado", file: "videos/aductores.mp4", poster: "videos/aductores.jpg", secs: 15, also: ["Aductores en Máquina", "Aductores Doble Pausa", "Aductores", "Aducción de cadera", "Aducción de cadera en máquina"] },
  { name: "Prensa 45° Bilateral Foco Cuádriceps", file: "videos/prensa-45-foco-cuadriceps.mp4", poster: "videos/prensa-45-foco-cuadriceps.jpg", secs: 16, also: ["Prensa Foco Cuádriceps HS", "Prensa 45° Foco Cuádriceps", "Prensa Foco Cuádriceps", "Prensa 45 Foco Cuadriceps", "Prensa (Quad)", "Prensa 45°"] },
  { name: "PecFly Sentado", file: "videos/pecfly.mp4", poster: "videos/pecfly.jpg", secs: 17, also: ["PecFly", "Pec Fly Sentado", "Pec Deck", "Aperturas en máquina", "Aperturas de pecho en máquina"] },
  { name: "Crunch Abdominal en Polea de Frente", file: "videos/crunch-abdominal-polea.mp4", poster: "videos/crunch-abdominal-polea.jpg", secs: 17, also: ["Crunch Abdominal en Polea", "Crunch Abdominal", "Crunch en Polea", "Crunch abdominal polea alta", "Cable Crunch"] },
  { name: "Curl de Bíceps con Mancuernas Bilateral Sentado", file: "videos/curl-biceps-sentado-2.mp4", poster: "videos/curl-biceps-sentado-2.jpg", secs: 18, also: ["Curl de Bíceps con Mancuernas Sentado", "Curl de bíceps sentado con mancuernas", "Curl de Bíceps Bilateral Sentado"] },
  { name: "Curl Martillo con Mancuernas Bilateral Sentado", file: "videos/curl-martillo-sentado-2.mp4", poster: "videos/curl-martillo-sentado-2.jpg", secs: 14, also: ["Curl Martillo con Mancuernas Sentado", "Curl martillo sentado", "Curl Martillo Bilateral con Mancuernas", "Curl Martillo Bilateral Sentado", "Curl Martillo Inclinado"] },
  { name: "Hip Thrust en Máquina con Peso Integrado", file: "videos/hip-thrust-maquina.mp4", poster: "videos/hip-thrust-maquina.jpg", secs: 13, also: ["Hip Thrust en Máquina", "Hip Thrust con Peso Integrado", "Hip Thrust Máquina", "Empuje de cadera en máquina"] },
  // v1.111.5 (Joaquín): abductores.mp4 (VID_20261023) era OTRA toma de leg curl sentado → quedó sin enlazar como videos/leg-curl-sentado-otra-toma-sin-uso.mp4;
  // el de Abductores es el clip de la máquina "Piernas 04" inclinado hacia adelante (antes mal puesto como Leg Curl).
  { name: "Leg Curl Sentado", file: "videos/leg-curl-sentado-2.mp4", poster: "videos/leg-curl-sentado-2.jpg", secs: 20, also: ["Curl femoral sentado", "Curl de isquios sentado", "Leg Curl Sentado en máquina"] },
  { name: "Remo Unilateral Alto en Polea Arrodillado", file: "videos/remo-unilateral-polea-arrodillado.mp4", poster: "videos/remo-unilateral-polea-arrodillado.jpg", secs: 18, also: ["Remo Unilateral en Polea Arrodillado", "Remo unilateral arrodillado en polea", "Remo Uni Polea Arrodillado", "Jalón Unilateral Arrodillado en Polea", "Jalón unilateral en polea", "Remo foco dorsal unilateral polea"] },
  { name: "Extensión Katana Unilateral en Polea", file: "videos/extension-katana-polea.mp4", poster: "videos/extension-katana-polea.jpg", secs: 19, also: ["Extensión Katana en Polea", "Extensión Katana Uni Polea", "Extensión de tríceps katana en polea", "Katana en polea"] },
  { name: "Extensión de Tríceps Unilateral en Polea", file: "videos/extension-triceps-unilateral-polea.mp4", poster: "videos/extension-triceps-unilateral-polea.jpg", secs: 16, also: ["Extensión de Tríceps Uni Polea", "Extensión de tríceps unilateral polea", "Pushdown unilateral en polea", "Extensión de tríceps en polea a una mano"] },
  { name: "Pantorrilla en Prensa Horizontal", file: "videos/pantorrilla-prensa-horizontal.mp4", poster: "videos/pantorrilla-prensa-horizontal.jpg", secs: 25, also: ["Pantorrilla", "Pantorrilla Prensa Horizontal", "Pantorrilla en Prensa", "Calf press en prensa horizontal"] },
  { name: "Remo T Agarre Neutro", file: "videos/remo-t-apoyo-pecho.mp4", poster: "videos/remo-t-apoyo-pecho.jpg", secs: 15, also: ["Remo T con Apoyo de Pecho", "Remo T apoyo pecho", "Remo T Espalda Completa", "Remo T con apoyo", "Remo en T con apoyo de pecho", "T-Bar Row"] },
  { name: "Press Militar con Mancuernas Recorrido Completo", file: "videos/press-militar-mancuernas-frente-perfil.mp4", poster: "videos/press-militar-mancuernas-frente-perfil.jpg", secs: 33, also: ["Press Militar con Mancuernas", "Press Militar con Mancuernas Sentado", "Press de hombros con mancuernas", "Press militar mancuernas", "Press Militar DB"] },
  { name: "Peso Muerto Piernas Rígidas con Mancuernas", file: "videos/peso-muerto-piernas-rigidas-mancuernas.mp4", poster: "videos/peso-muerto-piernas-rigidas-mancuernas.jpg", secs: 28, also: ["SLDL con Mancuernas", "Peso muerto piernas rígidas mancuernas"] },
  { name: "Press de Pecho Sentado en Máquina con Peso Integrado", file: "videos/press-pecho-maquina-sentado.mp4", poster: "videos/press-pecho-maquina-sentado.jpg", secs: 13, also: ["Press de Pecho en Máquina Sentado", "Press de Pecho Sentado en Máquina", "Press de pecho en máquina con peso integrado"] },
  { name: "Curl de Bíceps Bilateral en Polea de Espaldas", file: "videos/curl-biceps-polea-espaldas.mp4", poster: "videos/curl-biceps-polea-espaldas.jpg", secs: 18, also: ["Curl de Bíceps en Polea de Espaldas", "Curl de bíceps de espaldas a la polea"] },
  { name: "Extensión de Tríceps Bilateral en Polea", file: "videos/extension-triceps-bilateral-polea.mp4", poster: "videos/extension-triceps-bilateral-polea.jpg", secs: 15, also: ["Extensión de Tríceps en Polea", "Pushdown en polea", "Extensión de tríceps polea alta"] },
  { name: "Curl de Bíceps Bilateral en Polea de Frente", file: "videos/curl-biceps-polea-de-frente.mp4", poster: "videos/curl-biceps-polea-de-frente.jpg", secs: 19, also: ["Curl de Bíceps en Polea de Frente", "Curl de bíceps de frente a la polea"] },
  { name: "Curl Martillo con Mancuernas Bilateral Parado", file: "videos/curl-martillo-parado.mp4", poster: "videos/curl-martillo-parado.jpg", secs: 13, also: ["Curl Martillo Bilateral con Mancuernas Parado", "Curl Martillo con Mancuernas", "Curl Martillo con Mancuernas de Pie", "Curl Martillo de Pie", "Curl martillo parado"] },
  { name: "Curl Alternado con Supinación Parado", file: "videos/curl-alternado-supinacion-parado.mp4", poster: "videos/curl-alternado-supinacion-parado.jpg", secs: 22, also: ["Curl de Bíceps Alternado Parado", "Curl Alternado con Supinación de Pie", "Curl alternado con supinación"] },
  { name: "Curl de Bíceps Bilateral con Mancuernas Parado", file: "videos/curl-biceps-parado.mp4", poster: "videos/curl-biceps-parado.jpg", secs: 17, also: ["Curl de Bíceps con Mancuernas de Pie", "Curl de bíceps parado"] },
  { name: "Press de Pecho Sentado en Máquina con Discos", file: "videos/press-pecho-maquina-discos.mp4", poster: "videos/press-pecho-maquina-discos.jpg", secs: 10, also: ["Press de Pecho en Máquina con Discos"] },
  { name: "Press Clavicular Sentado en Máquina con Discos", file: "videos/press-clavicular-maquina-discos.mp4", poster: "videos/press-clavicular-maquina-discos.jpg", secs: 15, also: ["Press Clavicular en Máquina con Discos", "Press clavicular en máquina"] },
  { name: "Curl Predicador Unilateral en Máquina", file: "videos/curl-predicador-unilateral-maquina.mp4", poster: "videos/curl-predicador-unilateral-maquina.jpg", secs: 16, also: ["Preacher Curl Unilateral", "Curl Predicador Unilateral Máquina", "Curl Scott Unilateral en Máquina"] },
  { name: "Leg Extension Unilateral", file: "videos/leg-extension-unilateral.mp4", poster: "videos/leg-extension-unilateral.jpg", secs: 15, also: ["Extensión de cuádriceps unilateral"] },
  { name: "Leg Extension Unilateral Alternado", file: "videos/leg-extension-unilateral-alternado.mp4", poster: "videos/leg-extension-unilateral-alternado.jpg", secs: 30, also: ["Extensión de cuádriceps unilateral alternada", "Leg Extension Alternado"] },
  { name: "Extensión de Tríceps Bilateral en Polea con Espalda Apoyada", file: "videos/extension-triceps-espalda-apoyada.mp4", poster: "videos/extension-triceps-espalda-apoyada.jpg", secs: 12, also: ["Extensión de Tríceps Bilateral Agarre V", "Extensión Bilateral Agarre V", "Extensión de Tríceps con Espalda Apoyada"] },
  { name: "Elevación Lateral Unilateral en Polea", file: "videos/elevacion-lateral-unilateral-polea.mp4", poster: "videos/elevacion-lateral-unilateral-polea.jpg", secs: 15, also: ["Elevaciones Laterales en Polea", "Elevación Lateral en Polea", "Elevaciones Laterales Unilaterales en Polea"] },
  // v1.131.0: el RDL con mancuernas NO usa el video de Peso Muerto Piernas Rígidas (son ejercicios distintos, Joaquín).
  // v1.118.0 (15-dic): Joaquín juntó los Remo T en "Remo T Agarre Neutro" y eligió el video remo-t-apoyo-pecho; este otro (remo-t-agarre-neutro.mp4) queda sin enlazar.
];

const isFile = (u) => /\.(mp4|webm|m4v|mov)(\?|#|$)/i.test(u || "") || /^blob:|firebasestorage/i.test(u || "");

// Video propio para un ejercicio (o null)
export function ownVideo(name) {
  if (!name) return null;
  return EX_VIDEOS.find((v) => [v.name, ...(v.also || [])].some((n) => sameEx(n, name))) || null;
}

// Link que se usa para un ejercicio: primero el video propio de la app; si no hay, el link que tenga cargado.
export const exVideoUrl = (name, link) => ownVideo(name)?.file || link || "";

// Reproductor liviano para archivos de video (no baja nada hasta que se toca ▶)
export function videoTag(url, name) {
  if (!isFile(url)) return "";
  const v = EX_VIDEOS.find((x) => x.file === url);
  const poster = v?.poster ? ` poster="${v.poster}"` : "";
  return `<video class="exvideo" data-mid="exvid-${url}" src="${url}"${poster} controls playsinline loop preload="none" controlslist="nodownload" aria-label="Video de ejecución${name ? ": " + String(name).replace(/"/g, "") : ""}"></video>`;
}
export { isFile as isVideoFile };
