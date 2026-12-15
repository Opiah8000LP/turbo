#!/usr/bin/env python3
"""Turns private originals into publishable copies with no metadata.

    python3 tools/import_images.py               screenshots from originals/memories
    python3 tools/import_images.py --art FOLDER  album art into assets/albums

Needs Pillow (pip install pillow). The originals folder is ignored by git.
"""
import argparse
import hashlib
from pathlib import Path

from PIL import Image, ImageOps

ROOT = Path(__file__).resolve().parent.parent
TYPES = {".png", ".jpg", ".jpeg", ".webp", ".bmp", ".gif"}


def clean_copy(source, target, limit):
    with Image.open(source) as image:
        image = ImageOps.exif_transpose(image).convert("RGB")
        image.thumbnail((limit, limit))
        # A new image carries over pixels only: no EXIF, GPS, text or profiles.
        fresh = Image.new("RGB", image.size)
        fresh.paste(image)
        target.parent.mkdir(parents=True, exist_ok=True)
        fresh.save(target, "WEBP", quality=82)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--art", type=Path, help="folder of cover images; names are kept so they match songs")
    args = parser.parse_args()
    folder = args.art or ROOT / "originals/memories"
    count = 0
    for source in sorted(p for p in folder.iterdir() if p.suffix.lower() in TYPES):
        if args.art:
            clean_copy(source, ROOT / "assets/albums" / f"{source.stem}.webp", 900)
        else:
            # Original names often hold dates and app names, so they are replaced.
            # Files sort by the original's time, newest shown first.
            stamp = int(source.stat().st_mtime)
            name = f"{stamp}-{hashlib.sha1(source.read_bytes()).hexdigest()[:8]}.webp"
            clean_copy(source, ROOT / "assets/memories/full" / name, 1920)
            clean_copy(source, ROOT / "assets/memories/thumbs" / name, 320)
        count += 1
    print(f"{count} image(s) imported. Now run tools/build.py")


if __name__ == "__main__":
    main()
