#!/usr/bin/env python3
"""Data-driven builder for the multi-company X campaign portfolio.

Sources : /workspace/<company>/portfolio.json (+ media/, media/video/), templates in this folder.
Output  : /workspace/portfolio-site/  (index.html landing + <company>.html pages)
Edit COMPANIES below to add a company; edit communities.json to fill the Communities section.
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
                                              "banner", "href", "window", "followers", "followers_as_of")}
                         | {"totals": t, "campaigns": len(c["campaigns"])})
    comm = json.loads((SRC / "communities.json").read_text(encoding="utf-8"))

    tpl = (SRC / "company.html").read_text(encoding="utf-8")
    for c in companies:
        payload = {"companies": [c], "directory": directory}
        (OUT / "data" / f"{c['id']}.js").write_text(jsdump("PORTFOLIO", payload), encoding="utf-8")
        page = tpl.replace("{{TITLE}}", html.escape(f"Campaign Portfolio · {c['name']} on X")) \
                  .replace("{{DESC}}", html.escape(f"X campaign portfolio: {c['name']} ({c['handle_label']})")) \
                  .replace("{{DATA}}", f"data/{c['id']}.js")
        (OUT / c["href"]).write_text(page, encoding="utf-8")
        t = totals(c)
        print(c["id"], t, "campaigns", len(c["campaigns"]), "followers", c["followers"], c["followers_as_of"])

    (OUT / "data" / "directory.js").write_text(jsdump("DIRECTORY", directory), encoding="utf-8")
    (OUT / "data" / "communities.js").write_text(
        "/* Communities: fill name/platform/url/stats per company, or edit communities.json and rebuild. */\n"
        + jsdump("COMMUNITIES", comm["communities"]), encoding="utf-8")
    shutil.copy(SRC / "index.html", OUT / "index.html")
    shutil.copy(SRC / "site.css", OUT / "css" / "site.css")
    shutil.copy(SRC / "app.js", OUT / "js" / "app.js")
    shutil.copy(SRC / "landing.js", OUT / "js" / "landing.js")
    for f in (SRC / "fonts").iterdir():
        shutil.copy(f, OUT / "fonts" / f.name)

    cov = next(c for c in companies if c["id"] == "covalent")
    t = totals(cov)
    assert t["posts"] == 184 and t["views"] == 1796638 and t["likes"] == 23165 and t["reposts"] == 3421, t


if __name__ == "__main__":
    main()
