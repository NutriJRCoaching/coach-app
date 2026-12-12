// Videos de ejecución de Joaquín, alojados en la misma app (carpeta videos/, servida por GitHub Pages).
// Se comprimen con scripts/videos/comprimir.sh (MP4 H.264, 540 px de ancho, ~1 MB por video, inicio rápido)
// y se agregan aquí: el cliente los ve directo en "Tips de ejecución" de cada ejercicio, sin links externos.
// Se enlazan por NOMBRE del ejercicio (mismo criterio que "Posibles repetidos": tildes, orden, plurales y
// errores de una letra no importan), así no hay que tocar la biblioteca ni las rutinas de cada cliente.
// Los videos NO están en el caché de la app (sw.js los deja pasar): se bajan solo al tocar ▶ (preload="none").
import { sameEx } from "./exnames.js";

// { name: nombre del ejercicio, file: "videos/xxx.mp4", poster: "videos/xxx.jpg", secs: duración, also?: [otros nombres] }
export const EX_VIDEOS = [];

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
  return `<video class="exvid" data-mid="exvid-${url}" src="${url}"${poster} controls playsinline loop preload="none" controlslist="nodownload" aria-label="Video de ejecución${name ? ": " + String(name).replace(/"/g, "") : ""}"></video>`;
}
export { isFile as isVideoFile };
