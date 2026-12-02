import asyncio, subprocess, time, sys
from playwright.async_api import async_playwright

ROOT = sys.argv[1] if len(sys.argv) > 1 else "/workspace/portfolio-site-lite"
OUT = "/workspace/portfolio-site-qa/r6/"
BASE = "http://localhost:8773/"
SKIP = "try{localStorage.setItem('pf-intro', String(Date.now()));document.documentElement.className+=' pf-intro-skip'}catch(e){}"
UA = "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36"

async def shot(pg, name, **kw):
    await pg.screenshot(path=f"{OUT}{name}", **kw)
    print("saved", name)

async def open_panel(pg):
    await pg.click("#contact-open")
    await pg.wait_for_selector(".cp-root.is-open .cp-sheet")
    await pg.wait_for_timeout(400)

async def fill_ok(pg):
    await pg.fill("#cp-name", "Asha Rao")
    await pg.select_option("#cp-role", "Head of Growth")
    await pg.fill("#cp-project", "Northwind Labs")
    await pg.fill("#cp-link", "https://northwind.example")
    await pg.check("#cp-t0")  # UGC
    await pg.check("#cp-t1")  # Social growth
    await pg.fill("#cp-looks", "A tight UGC run and a community that actually talks.")
    await pg.fill("#cp-email", "asha@northwind.example")
    await pg.fill("#cp-x", "@asharao")
    await pg.fill("#cp-tg", "@asha")
    # leave newsletter checked

async def main():
    import os
    os.makedirs(OUT, exist_ok=True)
    srv = subprocess.Popen(["python3","-m","http.server","8773","-d",ROOT], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    time.sleep(0.8)
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path="/usr/bin/google-chrome")
        errs_all = []
        for w,h,tag in [(1440,900,"desktop"),(390,844,"mobile")]:
            ctx = await b.new_context(viewport={"width":w,"height":h}, device_scale_factor=2, user_agent=UA)
            await ctx.add_init_script(SKIP)
            await ctx.add_init_script("Object.defineProperty(navigator,'webdriver',{get:()=>false})")
            pg = await ctx.new_page()
            errs = []
            pg.on("pageerror", lambda e: errs.append(str(e)))
            pg.on("console", lambda m: errs.append("console:"+m.text) if m.type=="error" else None)

            await pg.goto(BASE+"index.html", wait_until="domcontentloaded")
            await pg.wait_for_timeout(800)
            # closed nav
            await shot(pg, f"{tag}-index-nav.png", clip={"x":0,"y":0,"width":w,"height":120})
            # panel step 1 empty
            await open_panel(pg)
            print(tag, "step1 title", await pg.text_content("#cp-title"))
            await shot(pg, f"{tag}-index-step1.png")
            # validation
            await pg.click(".cp-go")
            await pg.wait_for_timeout(200)
            err = await pg.text_content("#cp-err")
            print(tag, "validation", err, "aria", await pg.get_attribute("#cp-name","aria-invalid"))
            await shot(pg, f"{tag}-index-validation.png")
            # fill and continue
            await fill_ok(pg)
            await pg.click(".cp-go")
            await pg.wait_for_selector('.cp-step[data-step="2"]:not([hidden])')
            # wait for calendly iframe
            try:
                await pg.wait_for_selector("#cp-cal iframe", timeout=25000)
                await pg.wait_for_timeout(9000)
                print(tag, "calendly iframe", True)
            except Exception as e:
                print(tag, "calendly wait failed", e)
            await shot(pg, f"{tag}-index-step2.png")
            # close, reopen (session restore)
            await pg.click(".cp-x")
            await pg.wait_for_timeout(400)
            await open_panel(pg)
            restored = await pg.input_value("#cp-name")
            print(tag, "restored name", restored)
            await pg.click(".cp-x")
            await pg.wait_for_timeout(300)

            # company page closed nav + panel
            await pg.goto(BASE+"covalent.html", wait_until="domcontentloaded")
            await pg.wait_for_timeout(800)
            await shot(pg, f"{tag}-covalent-nav.png", clip={"x":0,"y":0,"width":w,"height":120})
            await open_panel(pg)
            await shot(pg, f"{tag}-covalent-step1.png")
            await pg.keyboard.press("Escape")
            await pg.wait_for_timeout(300)
            opened = await pg.evaluate("document.querySelector('.cp-root').classList.contains('is-open')")
            print(tag, "esc closed", not opened, "nav contact", await pg.evaluate("!!document.querySelector('.nav-contact')"),
                  "brand name display", await pg.evaluate("getComputedStyle(document.querySelector('.brand-name')).display"))
            print(tag, "errors", errs[:6])
            errs_all.extend(errs)
            await ctx.close()

        # reduced motion still skips intro, button present
        ctx = await b.new_context(viewport={"width":1440,"height":900}, reduced_motion="reduce", user_agent=UA)
        await ctx.add_init_script(SKIP)
        pg = await ctx.new_page()
        await pg.goto(BASE+"index.html")
        await pg.wait_for_timeout(400)
        print("reduced contact btn", await pg.is_visible("#contact-open"))
        await b.close()
    srv.terminate()

asyncio.run(main())
