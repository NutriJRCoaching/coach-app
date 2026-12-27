// Lector de códigos de barras para teléfonos cuyo navegador no trae uno (iPhone). Se carga recién al tocar "Escanear".
// Motor: ZXing (js/vendor/zxing, licencia MIT / Apache 2.0), ~1 MB. Todo se lee en el teléfono: la imagen no sale de ahí.
import { prepareZXingModule, readBarcodes } from "./vendor/zxing/reader.js";

const WASM = new URL("./vendor/zxing/zxing_reader.wasm", import.meta.url).href;
const OPT = { formats: ["EAN13", "EAN8", "UPCA", "UPCE"], tryHarder: true, tryRotate: true, tryInvert: false, tryDownscale: true, maxNumberOfSymbols: 1 };
const FMT = { EAN13: "ean_13", EAN8: "ean_8", UPCA: "upc_a", UPCE: "upc_e" };
const MAX = 1280;

export async function makeReader() {
  await prepareZXingModule({ overrides: { locateFile: (p, pre) => (p.endsWith(".wasm") ? WASM : pre + p) }, fireImmediately: true });
  const cv = document.createElement("canvas"), cx = cv.getContext("2d", { willReadFrequently: true });
  const read = async (src, w, h, crop, k) => {
    const sw = w * crop, sh = h * crop; cv.width = Math.round(sw * k); cv.height = Math.round(sh * k);
    cx.drawImage(src, (w - sw) / 2, (h - sh) / 2, sw, sh, 0, 0, cv.width, cv.height);
    const r = await readBarcodes(cx.getImageData(0, 0, cv.width, cv.height), OPT), W = cv.width, H = cv.height;
    // Un código cortado por el borde del recorte podría leerse como otro más corto: se descarta
    const inside = (q) => !q || ["topLeft", "topRight", "bottomLeft", "bottomRight"].every((c) => { const z = q[c]; return !z || (z.x > W * .03 && z.x < W * .97 && z.y > -1 && z.y < H + 1); });
    return r.filter((x) => x.isValid !== false && x.text && (crop === 1 || inside(x.position))).map((x) => ({ rawValue: x.text, format: FMT[String(x.format).replace(/[^A-Za-z0-9]/g, "").toUpperCase()] || "" }));
  };
  // Misma forma que BarcodeDetector: detect(video) → [{ rawValue, format }]. Primero la imagen entera; si no, el centro ampliado
  // al doble (con las fotos de prueba borrosas u oscuras pasó de 15 a 20 de 20).
  return { async detect(src) {
    const w = src.videoWidth || src.naturalWidth || src.width, h = src.videoHeight || src.naturalHeight || src.height; if (!w || !h) return [];
    const k = Math.min(1, MAX / Math.max(w, h)), r = await read(src, w, h, 1, k);
    return r.length ? r : read(src, w, h, .6, 2 * k);
  } };
}
