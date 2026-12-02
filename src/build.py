#!/usr/bin/env python3
"""Data-driven builder for the multi-company Growth Portfolio (X).

Sources : /workspace/<company>/portfolio.json (+ media/, media/video/), templates in this folder.
Output  : /workspace/portfolio-site/  (index.html landing + <company>.html pages)
Edit COMPANIES below to add a company; edit HIGHLIGHTS to change the cross-company landing sections.
"""
import json, html, re, shutil
from pathlib import Path
from datetime import datetime
from PIL import Image

SRC = Path(__file__).resolve().parent
OUT = Path("/workspace/portfolio-site")

# ---------------------------------------------------------------- company / campaign map
COMPANIES = [
    {
        "id": "covalent", "root": "/workspace/covalent", "name": "Covalent", "handle": "Covalent_HQ",
        "handle_label": "@Covalent_HQ", "profile": "https://x.com/Covalent_HQ",
        "avatar": "media/avatar_covalent.jpg", "banner": "media/banner.jpg",
        "followers": ("profile.json", "followers_count", "metrics_as_of"),
        "top5": False, "covalent_extras": True,
        # X Community member count from the X API community lookup (get_communities_by_id), 2026-11-27.
        # The community link appears in a Covalent post, so it is the brand's own community.
        "community": {"id": "1958201715334975861", "name": "Covalent Twitter Community", "members": 2232,
                      "url": "https://x.com/i/communities/1958201715334975861", "as_of": "2026-11-27"},
        "campaigns": [
            ("speedrun", "SpeedRun", "SpeedRun"),
            ("wallchain", "Wallchain", "Wallchain"),
            ("engagement", "Engagement", "Engagement campaigns"),
            ("product_gtm", "Product GTM", "Product GTM"),
            ("rebrand", "Creative & Rebuild", "Creative branding & the rebuild"),
            ("strategic", "Strategic", "Strategic announcements"),
            ("integrations", "Integrations", "Integrations & partnerships"),
            ("educational", "Educational", "Educational"),
            ("community", "Community", "Community & events"),
        ],
    },
    {
        "id": "gpunet", "root": "/workspace/gpunet", "name": "GPUNET", "handle": "gpunet",
        "handle_label": "@gpunet", "profile": "https://x.com/gpunet",
        "avatar": "media/avatar.jpg", "banner": "media/banner.jpg",
        "followers": ("portfolio.json", "company.public_metrics.followers_count", "company.metrics_as_of"),
        "top5": True,
        "stage_campaigns": ["node_sale", "rebrand", "tge", "fundraising"],
        "notes": {"spaces": "Listener counts aren't available from X, so Spaces show the announcement post's metrics only."},
        "campaigns": [
            ("news_series", "News series", "Deep tech + AI x GPU news series"),
            ("node_sale", "Node sale", "Node sale: pre- and post-GTM"),
            ("fundraising", "Fundraising", "Fundraising"),
            ("revenue", "Revenue", "Revenue"),
            ("longform", "Long-form", "Deep tech articles & long-form writing"),
            ("rebrand", "Rebrand & launch films", "Rebranding week & launch films"),
            ("tge", "TGE", "TGE"),
            ("spaces", "X Spaces", "Top X Spaces"),
            ("partnerships", "Partnerships", "Partnerships"),
            ("other", "Other", "Everything else"),
        ],
    },
    {
        "id": "avitus", "root": "/workspace/avitus", "name": "Avitus", "handle": "avitusbet",
        "handle_label": "@avitusbet, formerly @avituslabsxyz", "profile": "https://x.com/avitusbet",
        "avatar": "media/avatar_avitus.jpg", "banner": "media/banner.jpg",
        "followers": ("portfolio.json", "company.followers_count", None),
        "followers_as_of": "2026-11-27",
        "top5": True,
        # X Community linked 7 times from Avitus posts; member count from the X API community search, 2026-11-27.
        "community": {"id": "1931408419195584923", "name": "WAGMI with waggers", "members": 358,
                      "url": "https://x.com/i/communities/1931408419195584923", "as_of": "2026-11-27"},
        "campaigns": [
            ("perp_dex_numbers", "Perp DEX numbers", "Perp DEX numbers"),
            ("rebrand", "Rebranding", "Rebranding: The Casino Chain"),
            ("portal_launch", "Portal launch", "Major launch: Portal"),
            ("portal_traction", "Portal traction", "Portal traction"),
            ("waitlist", "Waitlist", "Waitlist traction"),
            ("ugc_community", "UGC & community", "UGC campaigns & community building"),
            ("other", "Other", "Everything else"),
        ],
    },
]
STAGE_LABELS = {
    "pre-gtm": "Pre-GTM", "launch": "Launch", "results": "Results", "post-gtm": "Post-GTM",
    "post-gtm-solana-tease": "Solana · Tease", "post-gtm-solana-launch": "Solana · Launch",
    "post-gtm-solana-results": "Solana · Results", "tease": "Tease", "pre-tge": "Pre-TGE",
    "investor-buybacks": "Investor buybacks",
}


MAX_VIDEO = 20 * 1024 * 1024  # keep every mp4 small enough for a <22MB zip part


def shrink_video(src, dst):
    """Re-encode an oversized clip (same resolution, lower bitrate) so it fits one zip part."""
    import subprocess
    dur = float(subprocess.run(["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", str(src)],
                               capture_output=True, text=True).stdout.strip() or 60)
    vk = max(300, int(18 * 8 * 1024 / dur) - 96)
    subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-i", str(src), "-c:v", "libx264", "-preset", "medium",
                    "-b:v", f"{vk}k", "-maxrate", f"{int(vk*1.3)}k", "-bufsize", f"{vk*2}k", "-c:a", "aac", "-b:a", "96k",
                    "-movflags", "+faststart", str(dst)], check=True)


def dig(obj, path):
    for k in path.split("."):
        obj = (obj or {}).get(k)
    return obj


class Builder:
    def __init__(self, cfg):
        self.cfg = cfg
        self.root = Path(cfg["root"])
        self.cid = cfg["id"]
        self.data = json.loads((self.root / "portfolio.json").read_text(encoding="utf-8"))
        self.img_out = OUT / "media" / self.cid / "img"
        self.vid_out = OUT / "media" / self.cid / "video"
        self.img_out.mkdir(parents=True, exist_ok=True)
        self.vid_out.mkdir(parents=True, exist_ok=True)
        self.rawt, self.extra = {}, {"media": {}, "articles": {}, "authors": {}}
        sl = self.root / "lists" / "space_links.json"
        self.spaces = json.loads(sl.read_text(encoding="utf-8")).get("space_links", {}) if sl.exists() else {}
        if cfg.get("covalent_extras"):
            raw = json.loads((self.root / "raw.json").read_text(encoding="utf-8"))
            for t in raw.get("data", []) + raw.get("includes", {}).get("tweets", []):
                self.rawt.setdefault(t["id"], t)
            ex = self.root / "lists" / "extra_media.json"
            if ex.exists():
                self.extra = json.loads(ex.read_text(encoding="utf-8"))

    # ---------- media
    def find_local(self, m):
        lp = m.get("local_path")
        if lp and Path(lp).is_file():
            return lp
        k = m.get("media_key") or ""
        if not k:
            return None
        media = self.root / "media"
        hits = sorted(media.glob(k + "_*")) + sorted((media / "quoted").glob(k + "*"))
        hits = [h for h in hits if h.suffix.lower() in (".jpg", ".jpeg", ".png", ".webp", ".gif")]
        return str(hits[0]) if hits else None

    def copy_img(self, local_path, maxdim=1400):
        if not local_path:
            return None
        p = Path(local_path)
        if not p.is_file():
            return None
        dst = self.img_out / (p.stem + ".jpg")
        if not dst.exists():
            try:
                im = Image.open(p)
                im.thumbnail((maxdim, maxdim))
                im.convert("RGB").save(dst, "JPEG", quality=82, optimize=True, progressive=True)
            except Exception:
                return None
        with Image.open(dst) as im:
            w, h = im.size
        return {"src": f"media/{self.cid}/img/{dst.name}", "w": w, "h": h}

    def copy_vid(self, m):
        cands = [m.get("video_path"), m.get("video_local_path"),
                 str(self.root / "media" / "video" / f"{m.get('media_key')}.mp4")]
        for c in cands:
            if c and Path(c).is_file() and Path(c).stat().st_size > 1000:
                s = Path(c)
                dst = self.vid_out / (str(m.get("media_key")) + ".mp4")
                if s.stat().st_size > MAX_VIDEO:
                    if not dst.exists() or dst.stat().st_size > MAX_VIDEO:
                        shrink_video(s, dst)
                elif not dst.exists() or dst.stat().st_size != s.stat().st_size:
                    shutil.copy(s, dst)
                return f"media/{self.cid}/video/{dst.name}"
        return None

    def media_list(self, ms):
        out = []
        for m in ms or []:
            img = self.copy_img(self.find_local(m))
            typ = m.get("type")
            if typ in (None, "N/A"):
                typ = (self.extra["media"].get(m.get("media_key")) or {}).get("type") or \
                      ("video" if str(m.get("media_key", "")).startswith(("13_", "7_")) else "photo")
            item = {"t": "photo" if typ == "photo" else ("gif" if typ == "animated_gif" else "video")}
            if img:
                item.update(img)
            if typ in ("video", "animated_gif"):
                v = self.copy_vid(m)
                if v:
                    item["video"] = v
            if img or item.get("video"):
                out.append(item)
        return out

    # ---------- text
    def article_of(self, p):
        a = p.get("article")
        text = p.get("text") or ""
        m = ARTICLE_RE.search(text)
        if isinstance(a, dict) and (a.get("title") or p.get("article_title") or a.get("cover_media")):
            cover = self.copy_img(self.find_local({"media_key": a.get("cover_media")})) if a.get("cover_media") else None
            if not cover and p.get("media"):
                cover = self.copy_img(self.find_local(p["media"][0]))
            prev = a.get("preview_text") or a.get("plain_text") or ""
            prev = re.sub(r"\s+", " ", prev).strip()
            if len(prev) > 240:
                prev = prev[:239].rsplit(" ", 1)[0] + "…"
            return {"url": m.group(0).replace("http://", "https://") if m else p.get("url"),
                    "title": a.get("title") or p.get("article_title") or None,
                    "cover": cover["src"] if cover else None, "preview": prev or None}
        if not m:
            return None
        title = ((self.rawt.get(p.get("id")) or {}).get("article") or {}).get("title")
        ea = self.extra["articles"].get(p.get("id")) or {}
        cover = self.copy_img(self.find_local({"media_key": ea.get("cover_media")})) if ea.get("cover_media") else None
        return {"url": m.group(0).replace("http://", "https://"), "title": title or None,
                "cover": cover["src"] if cover else None}

    def build_post(self, p, campaign=None, with_thread=True):
        q = p.get("quoted")
        art = self.article_of(p)
        med = [] if (art and isinstance(p.get("article"), dict)) else self.media_list(p.get("media"))
        txt = clean_text(p, q.get("url") if q else None, bool(med) or bool(art))
        if art and art.get("title") and txt.startswith(art["title"].strip()[:40]):
            txt = ""
        o = {"id": p["id"], "url": p["url"], "at": p.get("created_at"), "type": p.get("type"),
             "html": rich(txt), "plain": plain(txt), "m": metrics(p), "media": med, "article": art}
        if campaign:
            o["c"] = campaign
            if campaign in self.cfg.get("stage_campaigns", []) and p.get("arc_stage") in STAGE_LABELS:
                o["stage"] = STAGE_LABELS[p["arc_stage"]]
        if not o["plain"]:
            lm = re.search(r"https?://\S+", txt)
            if lm:
                o["link"] = display_url(lm.group(0))
        sp = SPACE_RE.search(p.get("text") or "")
        if sp:
            o["space"] = sp.group(0).replace("http://", "https://")
        elif p["id"] in self.spaces:
            o["space"] = self.spaces[p["id"]]
        if o.get("space") and not o["plain"]:
            o.pop("link", None)
        if q:
            qmed = self.media_list(q.get("media"))
            qtxt = clean_text(q, None, bool(qmed))
            au = self.extra["authors"].get(q.get("id")) or {}
            nm = q.get("author_name") if q.get("author_name") not in (None, "N/A") else au.get("name")
            hd = q.get("author_username") if q.get("author_username") not in (None, "N/A") else au.get("username")
            if not hd:
                mm = re.search(r"x\.com/(\w+)/status", q.get("url") or "")
                hd = mm.group(1) if mm and mm.group(1) not in ("i", "N") else None
            o["quoted"] = {"name": nm or hd or "Quoted post", "handle": hd, "url": q.get("url"),
                           "at": q.get("created_at"), "html": rich(qtxt), "media": qmed,
                           "article": self.article_of(q)}
        if with_thread and p.get("thread_replies"):
            o["thread"] = [self.build_post(r, None, False) for r in p["thread_replies"]]
        return o

    # ---------- company payload
    def build(self):
        cfg, d = self.cfg, self.data
        cats = {c["id"]: c for c in d["categories"]}
        posts, camps = [], []
        for cid, label, title in cfg["campaigns"]:
            c = cats.get(cid)
            if not c or not c.get("posts"):
                continue
            ps = [self.build_post(p, cid) for p in c["posts"]]
            posts.extend(ps)
            dates = sorted(p["at"] for p in ps)
            camp = {"id": cid, "label": label, "title": title, "start": dates[0][:10], "end": dates[-1][:10]}
            if cfg.get("top5") and cid != "other":
                t5 = [p for p in c["posts"] if p.get("featured_top5")]
                t5.sort(key=lambda p: -(p["metrics"].get("views") or 0))
                camp["top5"] = [p["id"] for p in t5[:5]]
            if c.get("highlighted"):
                camp["highlight"] = True
            note = (cfg.get("notes") or {}).get(cid)
            if note:
                camp["note"] = note
            camps.append(camp)

        # stats timeline (Avitus): attach each stat to the campaign containing its source post
        where = {p["id"]: p["c"] for p in posts}
        stats = []
        for s in d.get("stats") or []:
            stats.append({"date": s["date"], "metric": s["metric"], "value": s["value"],
                          "url": s.get("source_url"), "post": s.get("source_post_id"),
                          "c": where.get(s.get("source_post_id")) or (camps[0]["id"] if camps else None)})

        av = self.root / cfg["avatar"]
        shutil.copy(av, OUT / "media" / self.cid / "avatar.jpg")
        banner = None
        if (self.root / cfg["banner"]).is_file():
            b = self.copy_img(str(self.root / cfg["banner"]), 1500)
            banner = b["src"] if b else None

        fsrc, fkey, fdate = cfg["followers"]
        fobj = json.loads((self.root / fsrc).read_text(encoding="utf-8"))
        followers = dig(fobj, fkey)
        f_asof = dig(fobj, fdate) if fdate else cfg.get("followers_as_of")

        meta = d.get("meta") or {}
        per = (d.get("company") or {}).get("period") or {}
        start = per.get("start_inclusive") or per.get("start") or meta.get("window", {}).get("start_inclusive")
        end = per.get("end_inclusive") or per.get("end") or meta.get("window", {}).get("end_inclusive")
        company = {
            "id": self.cid, "name": cfg["name"], "handle": cfg["handle"], "handle_label": cfg["handle_label"],
            "profile": cfg["profile"], "avatar": f"media/{self.cid}/avatar.jpg", "banner": banner,
            "href": f"{self.cid}.html", "window": {"start": start, "end": end},
            "collected": meta.get("collected_at") or "2026-11-27",
            "followers": followers if isinstance(followers, int) else None,
            "followers_as_of": (f_asof or "")[:10] or None,
            "campaigns": camps, "posts": posts, "stats": stats,
            "community": cfg.get("community"),
        }
        return company


def totals(c):
    ps = c["posts"]
    return {k: sum(p["m"][k] or 0 for p in ps) for k in ("views", "likes", "reposts", "replies")} | {"posts": len(ps)}


# ---------------------------------------------------------------- text helpers
ARTICLE_RE = re.compile(r"https?://(?:www\.)?x\.com/i/article/\d+")
SPACE_RE = re.compile(r"https?://(?:www\.)?(?:x|twitter)\.com/i/spaces/\w+")


def clean_text(p, quoted_url=None, has_media=False):
    t = p.get("text") or ""
    if t.strip() == "N/A":
        return ""
    t = re.sub(r"https?://(?:www\.)?(?:x|twitter)\.com/\w+/status/\d+/(?:video|photo)/\d*", "", t)
    if has_media:
        t = re.sub(r"https?://t\.co/\w+\s*$", "", t.strip())
    if quoted_url:
        qid = quoted_url.rstrip("/").split("/")[-1]
        t = re.sub(r"https?://(?:www\.)?(?:x|twitter)\.com/\w+/status/" + qid + r"\S*", "", t)
    t = ARTICLE_RE.sub("", t)
    return t.strip()


def display_url(u):
    d = re.sub(r"^https?://(www\.)?", "", u)
    return d if len(d) <= 32 else d[:31] + "…"


TOKEN_RE = re.compile(
    r"(?P<url>https?://[^\s<]+)"
    r"|(?<![\w/&])@(?P<mention>\w{1,15})"
    r"|(?<![\w&/])#(?P<tag>[A-Za-z]\w*)"
    r"|(?<![\w&/])\$(?P<cash>[A-Za-z]{2,10})\b"
)


def rich(t):
    esc = html.escape(t, quote=True)

    def rep(m):
        if m.group("url"):
            u, trail = m.group("url"), ""
            while u and u[-1] in ".,)!?;:":
                trail, u = u[-1] + trail, u[:-1]
            raw_u = html.unescape(u)
            return (f'<a href="{html.escape(raw_u)}" target="_blank" rel="noopener">'
                    f'{html.escape(display_url(raw_u))}</a>{trail}')
        if m.group("mention"):
            h = m.group("mention")
            return f'<a href="https://x.com/{h}" target="_blank" rel="noopener">@{h}</a>'
        if m.group("tag"):
            h = m.group("tag")
            return f'<a href="https://x.com/hashtag/{h}" target="_blank" rel="noopener">#{h}</a>'
        h = m.group("cash")
        return f'<a href="https://x.com/search?q=%24{h}" target="_blank" rel="noopener">${h}</a>'

    out = TOKEN_RE.sub(rep, esc)
    out = re.sub(r"\n{3,}", "\n\n", out)
    return out.replace("\n", "<br>")


def plain(t):
    t = re.sub(r"https?://\S+", "", t)
    return re.sub(r"[ \t]+", " ", t).strip()


def metrics(p):
    m = p.get("metrics") or {}
    return {k: (m.get(k) if isinstance(m.get(k), int) else None)
            for k in ("views", "likes", "reposts", "replies", "quotes", "bookmarks")}


def jsdump(name, obj):
    return f"window.{name} = " + json.dumps(obj, ensure_ascii=False, separators=(",", ":")) + ";\n"


# ---------------------------------------------------------------- cross-company highlights (landing)
# Every number below is quoted from the linked post; nothing is computed or estimated.
HIGHLIGHTS = {
    "films": [  # rebrand & creative films, ranked by views (two per brand max, so every brand shows)
        ("gpunet", "1881978024490602642", "The GRID film"),
        ("gpunet", "1828085152053858337", "GPUNET turns Planetary"),
        ("avitus", "1948085619760185466", "Avitus Casino teaser"),
        ("avitus", "1953139046223651072", "From perp DEX to Casino Chain"),
        ("covalent", "2055000388198367461", "Burned down. Rebuilt from zero."),
    ],
    "stories": [
        {"company": "covalent", "title": "SpeedRun", "tagline": "From a one-line provocation to a live Prompt-to-Earn platform on Base.",
         "chapters": [
             ("covalent", "1962428979333521831", "The seed", "Plant the idea before the product: slow infra kills products. Just speed run the chain."),
             ("covalent", "1969093779228672265", "The tease", "Name the enemy. The old system is collapsing, and something is coming very soon."),
             ("covalent", "1970201105553596469", "The reveal", "Creation is the new résumé. SpeedRun arrives as the answer to the problem we set up."),
             ("covalent", "1984002522751889787", "Launch", "Out of beta and live, only on Base."),
             ("covalent", "1985831674991767703", "The proof", "Over 1000 onchain apps vibe-coded in less than a week."),
         ]},
        {"company": "avitus", "title": "The Portal", "tagline": "A meme, a waitlist, a launch: building a world before opening the door.",
         "chapters": [
             ("avitus", "1922419082990596252", "The whisper", "A meme drops the name before anyone knows what it is."),
             ("avitus", "1923417593207243109", "The door opens", "The waitlist goes live as the beginning of a new era."),
             ("avitus", "1924858934600573112", "The rush", "100,000+ waggers locked in, four days after the waitlist opened."),
             ("avitus", "1929923573277438129", "Launch", "We're live. The Portal is open, with double rewards for 48 hours."),
             ("avitus", "1934751593242513497", "The proof", "105K+ verified users in about 15 days."),
         ]},
    ],
    "money": [  # fundraising + revenue (max 3)
        {"company": "gpunet", "post": "1876191298497224814", "value": "10M", "label": "in revenue, 500K in profit",
         "quote": "we have cracked 10M in revenue, 500k in profits and over 2000 dau on our dapp & nodes"},
        {"company": "gpunet", "post": "1778015013917098381", "value": "$5.25M", "label": "Series A backing announced",
         "quote": "We are proud to announce our backing of $5.25M as part of our Series-A raise!"},
        {"company": "covalent", "post": "1975613169449246779", "value": "8.4M CXT", "label": "bought back, with 95%+ paid API usage",
         "quote": "8.4M CXT bought back from the open market to date • 17.5B+ API calls processed overall, with 95%+ paid usage across 150+ chains"},
    ],
    "product": [  # product numbers
        {"company": "avitus", "post": "1934751593242513497", "value": "105K+", "label": "Portal verified users", "quote": "105K+ Verified Users"},
        {"company": "avitus", "post": "1924858934600573112", "value": "100,000+", "label": "waitlist signups (waggers)", "quote": "100,000+ waggers locked in."},
        {"company": "avitus", "post": "1923775062966149483", "value": "47,000+", "label": "on the waitlist in under a day", "quote": "Not even a day in, and already 47,000+ on board."},
        {"company": "gpunet", "post": "1876191298497224814", "value": "2,000+", "label": "daily active users (dapp & nodes)", "quote": "over 2000 dau on our dapp & nodes"},
        {"company": "gpunet", "post": "1776267945112387891", "value": "3:45", "label": "minutes to sell out the node sale", "quote": "selling out in mere 3:45 mins"},
        {"company": "gpunet", "post": "1883805001593806906", "value": "191,000", "label": "whitelists for 14,400 Barrels", "quote": "GUYS. WE GOT 191,000 WLs! For an auction of 14,400 BARRELS!!"},
        {"company": "covalent", "post": "1985831674991767703", "value": "1000+", "label": "onchain apps built in under a week", "quote": "In less than a week, Over 1000 onchain apps have been vibe-coded"},
        {"company": "avitus", "post": "1861034156056010942", "value": "$61.5M+", "label": "total value locked", "quote": "$61.5M+ Total Value Locked"},
        {"company": "covalent", "post": "1975613169449246779", "value": "17.5B+", "label": "API calls processed", "quote": "17.5B+ API calls processed overall"},
    ],
    "ugc": [  # UGC & community campaigns
        {"company": "avitus", "post": "1861034156056010942", "title": "Galxe quests",
         "nums": [("3.6M+", "Galxe participants"), ("264K+", "Discord members")]},
        {"company": "gpunet", "post": "1841210023843938551", "title": "Zealy Rebranding Sprint",
         "nums": [("14,500+", "participants"), ("3k+", "followers"), ("20%+", "Discord growth")]},
        {"company": "avitus", "post": "1957497126893810124", "title": "Avitus Utopia arena",
         "nums": [("432", "players for 120 slots"), ("188k", "live stream views"), ("1.25k", "peak concurrent viewers")]},
        {"company": "avitus", "post": "1934751593242513497", "title": "Portal WAGs",
         "nums": [("2k+", "WAGs created by waggers"), ("12.5K+", "Crash players"), ("95k+", "bets placed")]},
        {"company": "covalent", "post": "1990615284865175931", "title": "SpeedRun builders",
         "nums": [("~21", "apps on average from the top ~60 builders"), ("80", "seats in the first Prompt Alchemists cohort")]},
        {"company": "covalent", "post": "1981503328132747444", "title": "Wallchain × Covalent",
         "nums": [("Top 300", "leaderboard ranks paid in $CXT (Epoch 2)")]},
    ],
}


def build_highlights(companies):
    byc = {c["id"]: c for c in companies}
    idx = {}
    for c in companies:
        for p in c["posts"]:
            idx.setdefault((c["id"], p["id"]), p)

    def co(cid):
        c = byc[cid]
        return {"id": cid, "name": c["name"], "avatar": c["avatar"], "href": c["href"], "handle": c["handle"]}

    def post(cid, pid):
        p = idx.get((cid, pid))
        assert p, ("highlight post missing from build", cid, pid)
        m0 = (p.get("media") or [None])[0]
        med = {k: m0[k] for k in ("t", "src", "w", "h", "video") if m0 and k in m0} if m0 else None
        return {"id": pid, "url": p["url"], "at": (p.get("at") or "")[:10], "plain": p.get("plain") or "",
                "m": p["m"], "media": med, "co": co(cid)}

    out = {"films": [], "stories": [], "money": [], "product": [], "ugc": []}
    for cid, pid, title in HIGHLIGHTS["films"]:
        out["films"].append(post(cid, pid) | {"title": title})
    out["films"].sort(key=lambda x: -(x["m"].get("views") or 0))
    for st in HIGHLIGHTS["stories"]:
        out["stories"].append({"co": co(st["company"]), "title": st["title"], "tagline": st["tagline"],
                               "chapters": [post(cid, pid) | {"label": lab, "beat": beat}
                                            for cid, pid, lab, beat in st["chapters"]]})
    for key in ("money", "product", "ugc"):
        for it in HIGHLIGHTS[key]:
            p = post(it["company"], it["post"])
            o = {k: v for k, v in it.items() if k not in ("company", "post")} | {"post": p}
            if "nums" in o:
                o["nums"] = [list(n) for n in o["nums"]]
            out[key].append(o)
    return out



# ---------------------------------------------------------------- analytics (PostHog, US cloud)
# Public client-side project key (phc_...), meant to live in site code. Loads only over http(s), so the
# offline / file:// copy stays network-free.
POSTHOG_KEY = "phc_LyDGtUmo9xPp6j0qmc5cGsH6fttG57pVofV1FdFwHfV"
POSTHOG_HOST = "https://us.i.posthog.com"
POSTHOG_UI = "https://us.posthog.com"
POSTHOG_SNIPPET = """<script>
if (/^https?:$/.test(location.protocol)) {
!function(t,e){var o,n,p,r;e.__SV||(window.posthog=e,e._i=[],e.init=function(i,s,a){function g(t,e){var o=e.split(".");2==o.length&&(t=t[o[0]],e=o[1]),t[e]=function(){t.push([e].concat(Array.prototype.slice.call(arguments,0)))}}(p=t.createElement("script")).type="text/javascript",p.crossOrigin="anonymous",p.async=!0,p.src=s.api_host.replace(".i.posthog.com","-assets.i.posthog.com")+"/static/array.js",(r=t.getElementsByTagName("script")[0]).parentNode.insertBefore(p,r);var u=e;for(void 0!==a?u=e[a]=[]:a="posthog",u.people=u.people||[],u.toString=function(t){var e="posthog";return"posthog"!==a&&(e+="."+a),t||(e+=" (stub)"),e},u.people.toString=function(){return u.toString(1)+".people (stub)"},o="init capture register register_once register_for_session unregister unregister_for_session getFeatureFlag getFeatureFlagPayload isFeatureEnabled reloadFeatureFlags updateEarlyAccessFeatureEnrollment getEarlyAccessFeatures on onFeatureFlags onSessionId getSurveys getActiveMatchingSurveys renderSurvey canRenderSurvey getNextSurveyStep identify setPersonProperties group resetGroups setPersonPropertiesForFlags resetPersonPropertiesForFlags setGroupPropertiesForFlags resetGroupPropertiesForFlags reset get_distinct_id getGroups get_session_id get_session_replay_url alias set_config startSessionRecording stopSessionRecording sessionRecordingStarted captureException loadToolbar get_property getSessionProperty createPersonProfile opt_in_capturing opt_out_capturing has_opted_in_capturing has_opted_out_capturing clear_opt_in_out_capturing debug".split(" "),n=0;n<o.length;n++)g(u,o[n]);e._i.push([i,s,a])},e.__SV=1)}(document,window.posthog||[]);
posthog.init("%(key)s", {
  api_host: "%(host)s",
  ui_host: "%(ui)s",
  person_profiles: "always",
  autocapture: true,
  capture_pageview: true,
  capture_pageleave: true,
  enable_heatmaps: true,
  disable_session_recording: false,
  session_recording: { maskAllInputs: true }
});
posthog.register({ site: "growth-portfolio", page_brand: "%(brand)s" });
}
</script>
<script src="js/analytics.js" defer></script>
"""


def with_analytics(page_html, brand):
    assert "</head>" in page_html and "posthog.init" not in page_html
    snip = POSTHOG_SNIPPET % {"key": POSTHOG_KEY, "host": POSTHOG_HOST, "ui": POSTHOG_UI, "brand": brand}
    return page_html.replace("</head>", snip + "</head>", 1)


# ---------------------------------------------------------------- main
def main():
    for sub in ("css", "js", "data", "fonts", "media"):
        (OUT / sub).mkdir(parents=True, exist_ok=True)
    companies = []
    for cfg in COMPANIES:
        (OUT / "media" / cfg["id"]).mkdir(parents=True, exist_ok=True)
        companies.append(Builder(cfg).build())

    directory = []
    for c in companies:
        t = totals(c)
        directory.append({k: c[k] for k in ("id", "name", "handle", "handle_label", "profile", "avatar",
                                              "banner", "href", "window", "followers", "followers_as_of", "community")}
                         | {"totals": t, "campaigns": len(c["campaigns"])})

    tpl = (SRC / "company.html").read_text(encoding="utf-8")
    for c in companies:
        payload = {"companies": [c], "directory": directory}
        (OUT / "data" / f"{c['id']}.js").write_text(jsdump("PORTFOLIO", payload), encoding="utf-8")
        page = tpl.replace("{{TITLE}}", html.escape(f"Growth Portfolio · {c['name']} on X")) \
                  .replace("{{DESC}}", html.escape(f"Growth Portfolio: {c['name']} on X ({c['handle_label']})")) \
                  .replace("{{DATA}}", f"data/{c['id']}.js")
        (OUT / c["href"]).write_text(with_analytics(page, c["id"]), encoding="utf-8")
        t = totals(c)
        print(c["id"], t, "campaigns", len(c["campaigns"]), "followers", c["followers"], c["followers_as_of"])

    (OUT / "data" / "directory.js").write_text(jsdump("DIRECTORY", directory), encoding="utf-8")
    (OUT / "data" / "highlights.js").write_text(jsdump("HIGHLIGHTS", build_highlights(companies)), encoding="utf-8")
    stale = OUT / "data" / "communities.js"
    if stale.exists():
        stale.unlink()
    (OUT / "icons").mkdir(exist_ok=True)
    for f in (SRC / "icons").iterdir():
        shutil.copy(f, OUT / "icons" / f.name)
    shutil.copy(SRC / "icons" / "favicon.ico", OUT / "favicon.ico")
    (OUT / "index.html").write_text(with_analytics((SRC / "index.html").read_text(encoding="utf-8"), "landing"),
                                    encoding="utf-8")
    shutil.copy(SRC / "analytics.js", OUT / "js" / "analytics.js")
    shutil.copy(SRC / "site.css", OUT / "css" / "site.css")
    shutil.copy(SRC / "app.js", OUT / "js" / "app.js")
    shutil.copy(SRC / "landing.js", OUT / "js" / "landing.js")
    shutil.copy(SRC / "contact.js", OUT / "js" / "contact.js")
    for f in (SRC / "fonts").iterdir():
        shutil.copy(f, OUT / "fonts" / f.name)

    cov = next(c for c in companies if c["id"] == "covalent")
    t = totals(cov)
    assert t["posts"] == 184 and t["views"] == 1796638 and t["likes"] == 23165 and t["reposts"] == 3421, t


if __name__ == "__main__":
    main()
