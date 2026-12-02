# Genera los pantallazos del manual (icons/manual/*.webp) desde la app en MODO DEMO.
# Uso: copia la app con apiKey "" en js/config.js, sírvela en http://localhost:8765 y corre: python3 scripts/manual-shots.py <carpeta icons/manual>
import asyncio, sys, io
from playwright.async_api import async_playwright
from PIL import Image
OUT = sys.argv[1] if len(sys.argv) > 1 else "icons/manual"
SHOTS = [("inicio", "#inicio"), ("comida", "#comida"), ("plan", "#plan"), ("entreno", "#entreno"), ("peso", "#peso"), ("progreso", "#progreso"), ("checkin", "#checkin"), ("agua", "#agua"), ("sueno", "#sueno")]
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path="/usr/bin/google-chrome", args=["--no-sandbox"])
        pg = await b.new_page(viewport={"width": 390, "height": 760}, device_scale_factor=2)
        await pg.goto("http://localhost:8765/index.html")
        await pg.wait_for_selector('[data-uid="cli-demo"]', timeout=15000)
        await pg.click('[data-uid="cli-demo"]'); await pg.wait_for_timeout(2500)
        await pg.evaluate("(async()=>{const {db}=await import('./js/db.js'); const {S}=await import('./js/state.js'); await db.set(`clients/${S.cid}/settings/onboarding`,{done:true}); localStorage.setItem('ima-tm-later-'+S.cid, String(Date.now()+1e10));})()")
        async def snap(name):
            png = await pg.screenshot(clip={"x": 0, "y": 0, "width": 390, "height": 760})
            Image.open(io.BytesIO(png)).convert("RGB").resize((585, 1140)).save(f"{OUT}/{name}.webp", "WEBP", quality=72)
        for name, h in SHOTS:
            await pg.evaluate(f"location.hash='{h}'"); await pg.wait_for_timeout(1800)
            if await pg.locator('#sheet [data-a=closeSheet]').count(): await pg.locator('#sheet [data-a=closeSheet]').first.click(); await pg.wait_for_timeout(300)
            await snap(name)
        # sesión: empezar la rutina de hoy (o la primera) en el gimnasio de siempre
        await pg.evaluate("location.hash='#entreno'"); await pg.wait_for_timeout(1500)
        cur = pg.locator('a[href^="#sesion/"]')
        if await cur.count(): await cur.first.click()
        else:
            await pg.locator('[data-a=startRoutine]').first.click(); await pg.wait_for_timeout(600)
            if await pg.locator('#gaSame').count(): await pg.click('#gaSame')
        await pg.wait_for_timeout(2000); await snap("sesion")
        await b.close()
asyncio.run(main())
