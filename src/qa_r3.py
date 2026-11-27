import asyncio, subprocess, time, sys
from playwright.async_api import async_playwright
ROOT = sys.argv[1] if len(sys.argv) > 1 else "/workspace/portfolio-site"
OUT = sys.argv[2] if len(sys.argv) > 2 else "/workspace/portfolio-site-qa/r3/"
BASE = "http://localhost:8767/"
async def shot(pg, name, sel=None, offset=90, full=False):
    if sel:
        await pg.evaluate(f"(()=>{{const e=document.querySelector({sel!r}); if(e) window.scrollTo(0, e.getBoundingClientRect().top + scrollY - {offset});}})()")
    await pg.wait_for_timeout(1500)
    await pg.screenshot(path=OUT + name + ".png", full_page=full)
async def check(pg, tag):
    r = await pg.evaluate("""(()=>({h:document.documentElement.scrollWidth>window.innerWidth, u:document.body.innerText.includes('\\\\u'),
       broken:[...document.images].filter(i=>i.complete&&i.naturalWidth===0&&i.getAttribute('src')).map(i=>i.src).slice(0,5),
       vids:[...document.querySelectorAll('video')].filter(v=>v.error).map(v=>v.src).slice(0,5),
       icons:[...document.querySelectorAll('link[rel*=icon]')].map(l=>l.getAttribute('href')),
       title:document.title, brand:(document.querySelector('.brand-name')||{}).textContent}))()""")
    print(tag, r)
async def main():
    srv = subprocess.Popen(["python3","-m","http.server","8767","-d",ROOT],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL)
    time.sleep(1)
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path="/usr/bin/google-chrome", args=["--autoplay-policy=no-user-gesture-required"])
        for w,h,tag in [(1440,900,"desktop"),(390,844,"mobile")]:
            ctx = await b.new_context(viewport={"width":w,"height":h}, device_scale_factor=1 if w>1000 else 2)
            pg = await ctx.new_page(); errs=[]; bad=[]
            pg.on("pageerror", lambda e: errs.append(str(e)))
            pg.on("console", lambda m: errs.append(m.text) if m.type=="error" else None)
            pg.on("response", lambda r: bad.append((r.status, r.url)) if r.status >= 400 else None)
            async def go(u):
                await pg.goto(BASE+u); await pg.add_style_tag(content="html{scroll-behavior:auto!important}"); await pg.wait_for_timeout(1500)
            await go("index.html")
            await shot(pg, f"{tag}-landing-hero")
            await shot(pg, f"{tag}-landing-brands", "#brands")
            await shot(pg, f"{tag}-landing-films", "#films")
            print(tag, "films playing", await pg.evaluate("[...document.querySelectorAll('.film video')].map(v=>[!v.paused, +v.currentTime.toFixed(1), v.muted, v.readyState])"))
            await shot(pg, f"{tag}-landing-launches", "#launches")
            await pg.evaluate("window.scrollBy(0, 640)"); await shot(pg, f"{tag}-landing-launches-2")
            if tag == "mobile":
                for i in range(3):
                    await pg.evaluate("window.scrollBy(0, 760)"); await shot(pg, f"{tag}-landing-launches-{i+3}")
            await shot(pg, f"{tag}-landing-money", "#money")
            await shot(pg, f"{tag}-landing-product", "#product")
            if tag == "mobile":
                await pg.evaluate("window.scrollBy(0, 700)"); await shot(pg, f"{tag}-landing-product-2")
            await shot(pg, f"{tag}-landing-ugc", "#ugc")
            await pg.evaluate("window.scrollBy(0, 700)"); await shot(pg, f"{tag}-landing-ugc-2")
            await check(pg, tag+" landing")
            for co in ["covalent","avitus","gpunet"]:
                await go(co+".html")
                await shot(pg, f"{tag}-{co}-hero")
                await check(pg, tag+" "+co)
            print(tag, "errors", errs[:5], "bad", bad[:8])
            await ctx.close()
        # favicon preview
        ctx = await b.new_context(viewport={"width":720,"height":260})
        pg = await ctx.new_page()
        await pg.set_content(f"""<html><body style="margin:0;background:#202124;font:14px Inter,sans-serif;color:#e8eaed">
        <div style="display:flex;gap:0;padding:14px 14px 0;background:#35363a">
          <div style="display:flex;align-items:center;gap:8px;background:#202124;border-radius:10px 10px 0 0;padding:9px 16px;width:300px">
            <img src="{BASE}favicon.ico" width=16 height=16><span>Growth Portfolio · Brands grown on X</span></div></div>
        <div style="display:flex;gap:28px;align-items:flex-end;padding:28px">
          <img src="{BASE}icons/favicon-16.png"><img src="{BASE}icons/favicon-32.png"><img src="{BASE}icons/favicon-48.png">
          <img src="{BASE}icons/apple-touch-icon.png" width=120 style="border-radius:26px"><img src="{BASE}icons/favicon-192.png" width=96 style="border-radius:50%"></div></body></html>""")
        await pg.wait_for_timeout(800)
        await pg.screenshot(path=OUT+"favicon-preview.png")
        await b.close()
    srv.terminate()
asyncio.run(main())
