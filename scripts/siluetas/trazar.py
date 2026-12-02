# Convierte cada figura rellena en su contorno (una o más líneas cerradas, suavizadas) para dibujarlo punteado.
# Uso: node scripts/siluetas/figuras.mjs > /tmp/figuras.json && python3 scripts/siluetas/trazar.py /tmp/figuras.json > js/sil-paths.js
import json, sys, asyncio, cv2, numpy as np
from scipy.ndimage import gaussian_filter1d
from playwright.async_api import async_playwright
S = 10  # px por unidad del viewBox (75×100 → 750×1000)
figs = json.load(open(sys.argv[1]))
async def render():
    out = {}
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path="/usr/bin/google-chrome", args=["--no-sandbox"])
        pg = await b.new_page(viewport={"width": 750, "height": 1000})
        for k, v in figs.items():
            await pg.set_content(f'<html><body style="margin:0;background:#fff"><svg viewBox="0 0 75 100" width="750" height="1000" style="display:block"><g fill="#000">{v}</g></svg></body></html>')
            out[k] = await pg.screenshot()
        await b.close()
    return out
def path_of(png):
    img = cv2.imdecode(np.frombuffer(png, np.uint8), cv2.IMREAD_GRAYSCALE)
    _, bw = cv2.threshold(img, 128, 255, cv2.THRESH_BINARY_INV)
    cs, _ = cv2.findContours(bw, cv2.RETR_CCOMP, cv2.CHAIN_APPROX_NONE)
    parts = []
    for c in cs:
        if cv2.contourArea(c) < 400: continue
        pts = c[:, 0, :].astype(float)
        pts = np.stack([gaussian_filter1d(pts[:, 0], 7, mode="wrap"), gaussian_filter1d(pts[:, 1], 7, mode="wrap")], 1)
        ap = cv2.approxPolyDP(pts.astype(np.float32).reshape(-1, 1, 2), 1.8, True)[:, 0, :] / S
        n = len(ap); g = lambda v: (f"{v:.1f}".rstrip("0").rstrip(".")); f = lambda q: f"{g(q[0])},{g(q[1])}"
        d = f"M{f(ap[0])}"
        for i in range(n):  # Catmull-Rom → Bézier cúbica
            p0, p1, p2, p3 = ap[i - 1], ap[i], ap[(i + 1) % n], ap[(i + 2) % n]
            d += f"C{f(p1 + (p2 - p0) / 6)} {f(p2 - (p3 - p1) / 6)} {f(p2)}"
        parts.append(d + "Z")
    return "".join(parts)
pngs = asyncio.run(render())
res = {k: path_of(v) for k, v in pngs.items()}
print("// Generado por scripts/siluetas (figuras.mjs + trazar.py). No editar a mano.")
print("export const SIL_PATHS = " + json.dumps(res, ensure_ascii=False) + ";")
