#!/usr/bin/env python3
"""Make the deployable lite copy of /workspace/portfolio-site.

Same files and data as the full build; media recompressed:
  video  -> H.264 max 854px wide (smaller stays), CRF 30, AAC 64k, +faststart
  images -> max 1000px, progressive JPEG q75
Media already compressed in an earlier lite build (same relative path, newer than its source) is reused.
"""
import shutil, subprocess, sys
from pathlib import Path
from PIL import Image

FULL = Path("/workspace/portfolio-site")
LITE = Path(sys.argv[1]) if len(sys.argv) > 1 else Path("/workspace/portfolio-site-lite")

def vid(src, dst):
    subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-i", str(src), "-vf", "scale='min(854,iw)':-2",
                    "-c:v", "libx264", "-preset", "medium", "-crf", "30", "-pix_fmt", "yuv420p",
                    "-c:a", "aac", "-b:a", "64k", "-movflags", "+faststart", str(dst)], check=True)

def img(src, dst):
    im = Image.open(src); im.thumbnail((1000, 1000))
    im.convert("RGB").save(dst, "JPEG", quality=75, optimize=True, progressive=True)

made = reused = 0
for f in FULL.rglob("*"):
    if f.is_dir():
        continue
    rel = f.relative_to(FULL); out = LITE / rel
    out.parent.mkdir(parents=True, exist_ok=True)
    is_media = rel.parts[0] == "media" and f.suffix.lower() in (".mp4", ".jpg", ".jpeg")
    if not is_media:
        shutil.copy2(f, out); continue
    if out.exists() and out.stat().st_mtime >= f.stat().st_mtime and out.stat().st_size > 0:
        reused += 1; continue
    (vid if f.suffix.lower() == ".mp4" else img)(f, out); made += 1
# drop files that no longer exist in the full build
for f in list(LITE.rglob("*")):
    if f.is_file() and not (FULL / f.relative_to(LITE)).exists():
        f.unlink(); print("removed stale", f.relative_to(LITE))
print("lite media: compressed", made, "reused", reused)
