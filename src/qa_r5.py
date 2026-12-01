import asyncio, subprocess, time, sys
from playwright.async_api import async_playwright
ROOT = sys.argv[1] if len(sys.argv) > 1 else "/workspace/portfolio-site-lite"
OUT = "/workspace/portfolio-site-qa/r5/"
BASE = "http://localhost:8769/"
HOLD = "(()=>{const st=window.setTimeout;window.setTimeout=function(f,ms){if(ms===1600)return 0;return st.apply(this,arguments)}})()"
async def main():
    srv = subprocess.Popen(["python3","-m","http.server","8769","-d",ROOT],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL); time.sleep(1)
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path="/usr/bin/google-chrome")
        for w,h,tag in [(1440,900,"desktop"),(390,844,"mobile")]:
            ctx = await b.new_context(viewport={"width":w,"height":h}, device_scale_factor=2)
            errs=[]
            # intro frames (fresh session)
            await ctx.add_init_script(HOLD)
            pg = await ctx.new_page()
            pg.on("console", lambda m: errs.append(m.text) if m.type=="error" else None)
            pg.on("pageerror", lambda e: errs.append(str(e)))
            await pg.goto(BASE+"index.html", wait_until="domcontentloaded")
            await pg.evaluate("document.getAnimations().forEach(a=>a.pause())")
            await pg.wait_for_timeout(600)  # let image decode
            for t in [120, 400, 550, 700, 950, 1150, 1300, 1500]:
                await pg.evaluate(f"document.getAnimations().forEach(a=>{{a.currentTime={t}}})")
                await pg.wait_for_timeout(120)
                await pg.screenshot(path=f"{OUT}{tag}-intro-{t:04d}ms.png")
                if t in (400,550,700,950) and tag=="desktop":
                    r = await pg.evaluate("(()=>{const r=document.querySelector('.pfi-stage').getBoundingClientRect();return [r.x,r.y,r.width,r.height]})()")
                    await pg.screenshot(path=f"{OUT}{tag}-intro-zoom-{t:04d}ms.png", clip={"x":r[0]-10,"y":r[1]-10,"width":r[2]+20,"height":r[3]+20})
            await pg.close()
            # nav, real time (same session -> intro skipped; first-paint ring draw)
            pg = await ctx.new_page()
            pg.on("console", lambda m: errs.append(m.text) if m.type=="error" else None)
            for page in ["index.html","covalent.html","avitus.html"]:
                await pg.goto(BASE+page); await pg.wait_for_timeout(1500)
                has = await pg.evaluate("[document.documentElement.className, !!document.getElementById('pf-intro'), (()=>{const r=document.querySelector('.brand-mark').getBoundingClientRect();return [r.width,r.height]})(), getComputedStyle(document.querySelector('.brand-name')).display]")
                print(tag, page, has)
                await pg.screenshot(path=f"{OUT}{tag}-{page[:-5]}-nav.png", clip={"x":0,"y":0,"width":min(w,720),"height":120})
                if page=="index.html":
                    await pg.screenshot(path=f"{OUT}{tag}-{page[:-5]}-top.png")
                    # idle lens glint, frozen mid-sweep (delay 5s + 4.5% of 16s)
                    r = await pg.evaluate("(()=>{const g=document.querySelector('.pf-glint');g.getAnimations().forEach(a=>{a.pause();a.currentTime=5000+16000*0.055});const r=document.querySelector('.brand-mark').getBoundingClientRect();return [r.x,r.y,r.width,r.height]})()")
                    await pg.screenshot(path=f"{OUT}{tag}-nav-idle-glint.png", clip={"x":r[0]-6,"y":r[1]-6,"width":r[2]+12,"height":r[3]+12})
                    await pg.evaluate("document.querySelector('.pf-glint').getAnimations().forEach(a=>{a.currentTime=0})")
                    await pg.screenshot(path=f"{OUT}{tag}-nav-idle-rest.png", clip={"x":r[0]-6,"y":r[1]-6,"width":r[2]+12,"height":r[3]+12})
            await pg.close()
            print(tag,"errors",errs[:5])
            await ctx.close()
        # real-time first load timing check
        ctx = await b.new_context(viewport={"width":1440,"height":900})
        pg = await ctx.new_page(); await pg.goto(BASE+"covalent.html")
        t0=time.time()
        while await pg.evaluate("!!document.getElementById('pf-intro')"): await pg.wait_for_timeout(50)
        print("intro removed after ~%.2fs from load" % (time.time()-t0), await pg.evaluate("document.documentElement.className"))
        await ctx.close()
        # reduced motion
        ctx = await b.new_context(viewport={"width":1440,"height":900}, reduced_motion="reduce")
        pg = await ctx.new_page(); await pg.goto(BASE+"index.html"); await pg.wait_for_timeout(300)
        print("reduced:", await pg.evaluate("[document.documentElement.className, getComputedStyle(document.getElementById('pf-intro')).display, getComputedStyle(document.querySelector('.pf-ring')).animationName, getComputedStyle(document.querySelector('.pf-glint')).display, getComputedStyle(document.querySelector('.pf-ring')).backgroundImage.slice(0,30)]"))
        await pg.screenshot(path=f"{OUT}desktop-reduced-motion-nav.png", clip={"x":0,"y":0,"width":720,"height":120})
        await b.close()
    srv.terminate()
asyncio.run(main())
