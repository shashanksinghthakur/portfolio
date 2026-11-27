import asyncio, subprocess, time, sys
from playwright.async_api import async_playwright
OUT = "/workspace/portfolio-site-qa/"
BASE = "http://localhost:8766/"
ONLY = sys.argv[1:] or None
async def shot(pg, name, sel=None, offset=90):
    if sel:
        await pg.evaluate(f"(()=>{{const e=document.querySelector({sel!r}); if(e) window.scrollTo(0, e.getBoundingClientRect().top + scrollY - {offset});}})()")
    await pg.wait_for_timeout(1300)
    await pg.screenshot(path=OUT + name + ".png")
async def check(pg, tag):
    r = await pg.evaluate("""(()=>({h:document.documentElement.scrollWidth>window.innerWidth, u:document.body.innerText.includes('\\\\u'),
       broken:[...document.images].filter(i=>i.complete&&i.naturalWidth===0&&i.getAttribute('src')).map(i=>i.src).slice(0,5)}))()""")
    print(tag, r)
async def main():
    srv = subprocess.Popen(["python3","-m","http.server","8766","-d","/workspace/portfolio-site"],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL)
    time.sleep(1)
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path="/usr/bin/google-chrome", args=["--autoplay-policy=no-user-gesture-required"])
        for w,h,tag in [(1440,900,"desktop"),(390,844,"mobile")]:
            ctx = await b.new_context(viewport={"width":w,"height":h}, device_scale_factor=1 if w>1000 else 2)
            pg = await ctx.new_page(); errs=[]
            pg.on("pageerror", lambda e: errs.append(str(e)))
            pg.on("console", lambda m: errs.append(m.text) if m.type=="error" else None)
            async def go(u):
                await pg.goto(BASE+u); await pg.add_style_tag(content="html{scroll-behavior:auto!important}"); await pg.wait_for_timeout(1200)
            if not ONLY or "landing" in ONLY:
                await go("index.html")
                await shot(pg, f"{tag}-landing-hero")
                await shot(pg, f"{tag}-landing-companies", "#companies")
                await pg.evaluate("window.scrollBy(0, 500)"); await shot(pg, f"{tag}-landing-companies-2")
                await shot(pg, f"{tag}-landing-communities", "#communities")
                await pg.evaluate("window.scrollTo(0,0)"); await pg.click("#company-btn"); await shot(pg, f"{tag}-landing-switcher")
                await check(pg, tag+" landing")
            for co in ["covalent","gpunet","avitus"]:
                if ONLY and co not in ONLY: continue
                await go(co+".html")
                await shot(pg, f"{tag}-{co}-hero")
                await shot(pg, f"{tag}-{co}-carousel", "#showcase", 70)
                await shot(pg, f"{tag}-{co}-traction", "#traction", 70)
                await shot(pg, f"{tag}-{co}-feed", "#feed", 70)
                if co=="gpunet":
                    await pg.click('.tab[data-c="node_sale"]'); await pg.wait_for_timeout(800)
                    await shot(pg, f"{tag}-gpunet-top5", '.camp-sec[data-c="node_sale"] .camp-head', 120)
                    await shot(pg, f"{tag}-gpunet-carousel-nodesale", "#showcase", 70)
                    await pg.click('.tab[data-c="spaces"]'); await pg.wait_for_timeout(800)
                    await shot(pg, f"{tag}-gpunet-spaces", '.camp-sec[data-c="spaces"] .camp-head', 120)
                    await pg.click('.tab[data-c="other"]'); await pg.wait_for_timeout(800)
                    await shot(pg, f"{tag}-gpunet-other-more", '.more-btn', 500)
                if co=="avitus":
                    await pg.click('.tab[data-c="perp_dex_numbers"]'); await pg.wait_for_timeout(800)
                    await shot(pg, f"{tag}-avitus-numbers", '.numbers', 120)
                    await pg.click('.tab[data-c="rebrand"]'); await pg.wait_for_timeout(800)
                    await shot(pg, f"{tag}-avitus-rebrand-highlight", '.camp-sec[data-c="rebrand"] .camp-head', 120)
                    print("hl playing", await pg.evaluate("[...document.querySelectorAll('.hl-media video')].filter(v=>!v.paused).length"))
                    await shot(pg, f"{tag}-avitus-carousel-rebrand", "#showcase", 70)
                    print("cf playing", await pg.evaluate("(()=>{const v=document.querySelector('.cf-card.is-active video');return v?v.currentTime:null})()"))
                if co=="covalent":
                    await pg.evaluate("window.scrollTo(0,0)"); await pg.click("#company-btn"); await shot(pg, f"{tag}-covalent-switcher")
                    await pg.keyboard.press("Escape")
                    await pg.evaluate("window.scrollTo(0, 3000)"); await shot(pg, f"{tag}-covalent-navbar-scrolled")
                await check(pg, tag+" "+co)
            print(tag, "errors", errs[:5])
            await ctx.close()
        await b.close()
    srv.terminate()
asyncio.run(main())
