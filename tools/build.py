#!/usr/bin/env python3
"""Writes config/manifest.json and checks the content files.

Run from anywhere after adding or changing files:  python3 tools/build.py
The GitHub Pages workflow runs it for you on every push. Standard library only.
"""
import hashlib
import json
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
FOLDERS = ["assets", "content", "config"]
IGNORE = {"manifest.json", ".DS_Store", ".gitkeep", "Thumbs.db"}


def has_exif(path):
    """True when an image still carries EXIF or XMP metadata."""
    data = path.read_bytes()
    suffix = path.suffix.lower()
    if suffix in (".jpg", ".jpeg"):
        return b"Exif\x00\x00" in data[:131072] or b"ns.adobe.com/xap" in data[:131072]
    if suffix == ".png":
        return any(tag in data for tag in (b"eXIf", b"XML:com.adobe.xmp"))
    if suffix == ".webp":
        return any(tag in data[:64] or tag in data[-65536:] for tag in (b"EXIF", b"XMP "))
    return False


def main():
    problems, files = [], []
    for folder in FOLDERS:
        for path in sorted((ROOT / folder).rglob("*")):
            if not path.is_file() or path.name in IGNORE or path.name.startswith(("LICENSE", ".")):
                continue
            relative = path.relative_to(ROOT).as_posix()
            data = path.read_bytes()
            files.append({"path": relative, "size": len(data), "hash": hashlib.sha1(data).hexdigest()[:10]})
            if path.suffix == ".json":
                try:
                    json.loads(data)
                except ValueError as error:
                    problems.append(f"{relative}: {error}")
            if folder == "assets" and has_exif(path):
                problems.append(f"{relative}: contains EXIF/XMP metadata. Run tools/import_images.py to strip it.")

    (ROOT / "config/manifest.json").write_text(json.dumps({"files": files}, separators=(",", ":")) + "\n")
    total = sum(file["size"] for file in files)
    print(f"manifest: {len(files)} files, {total / 1048576:.1f} MB")

    music = {Path(f["path"]).stem for f in files if f["path"].startswith("assets/music/")}
    for f in files:
        if f["path"].startswith("assets/lyrics/") and Path(f["path"]).stem not in music:
            print(f"note: {f['path']} has no song with the same name")
    for problem in problems:
        print(f"problem: {problem}", file=sys.stderr)
    return 1 if problems else 0


if __name__ == "__main__":
    sys.exit(main())
