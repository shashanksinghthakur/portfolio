#!/usr/bin/env python3
"""Split /workspace/portfolio-site into <22MB zips (Python zipfile), all under portfolio-site/ paths.
part01 = the site itself (html, css, js, data, fonts, avatars, banners) plus images that fit;
next parts = remaining images; last parts = mp4 videos. Unzip every part into the same folder."""
import zipfile
from pathlib import Path
SITE = Path("/workspace/portfolio-site"); OUT = Path("/workspace/portfolio-zips"); LIMIT = 21 * 1024 * 1024
OUT.mkdir(exist_ok=True)
for z in OUT.glob("*.zip"):
    z.unlink()
files = [p for p in sorted(SITE.rglob("*")) if p.is_file()]
core = [p for p in files if "/img/" not in str(p) and p.suffix != ".mp4"]
imgs = [p for p in files if "/img/" in str(p)]
imgs.sort(key=lambda p: (0 if "/covalent/" in str(p) else 1 if "/avitus/" in str(p) else 2, str(p)))
vids = [p for p in files if p.suffix == ".mp4"]
parts = []
def pack(items, first=None):
    """First-fit decreasing bin packing so we use as few parts as possible."""
    bins = [[list(first), sum(p.stat().st_size for p in first)]] if first else []
    for p in sorted(items, key=lambda p: -p.stat().st_size):
        s = p.stat().st_size
        for b in bins:
            if b[1] + s <= LIMIT:
                b[0].append(p); b[1] += s; break
        else:
            bins.append([[p], s])
    return [b[0] for b in bins]
img_groups = pack(imgs, core)
for g in img_groups:
    parts.append(("site" if not parts else "images", g))
for g in pack(vids):
    parts.append(("videos", g))
n = len(parts)
for i, (kind, items) in enumerate(parts, 1):
    name = f"portfolio-site-part{i:02d}of{n:02d}-{kind}.zip"
    with zipfile.ZipFile(OUT / name, "w", zipfile.ZIP_DEFLATED) as z:
        for p in items:
            z.write(p, "portfolio-site/" + str(p.relative_to(SITE)),
                    compress_type=zipfile.ZIP_STORED if p.suffix in (".mp4", ".jpg", ".woff2") else zipfile.ZIP_DEFLATED)
    print(name, round((OUT / name).stat().st_size / 1048576, 1), "MB", len(items), "files")
