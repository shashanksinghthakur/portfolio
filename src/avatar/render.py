import asyncio, subprocess, time
from playwright.async_api import async_playwright
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(executable_path="/usr/bin/google-chrome")
        pg=await b.new_page(viewport={"width":512,"height":512}, device_scale_factor=2)
        await pg.goto("file://" + __import__("os").path.abspath("loop.html") + ""); await pg.wait_for_timeout(500)
        await pg.evaluate("document.getAnimations().forEach(a=>a.pause())")
        N=100
        for i in range(N):
            t=i*40
            await pg.evaluate(f"document.getAnimations().forEach(a=>a.currentTime={t})")
            await pg.screenshot(path=f"f{i:03d}.png", clip={"x":0,"y":0,"width":512,"height":512})
        await pg.evaluate("document.getElementById('c').classList.add('still')")
        await pg.screenshot(path="still.png", clip={"x":0,"y":0,"width":512,"height":512})
        await b.close()
asyncio.run(main())
