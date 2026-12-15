#!/usr/bin/env python3
"""Draws the site's original artwork. Run from the repository root.

Nothing here runs on the website. Replace any output file with your own art and
simply stop running this script for it. Every random source is seeded, so the
same script always produces the same files.
"""
import math
import random
from pathlib import Path

import numpy as np
from PIL import Image, ImageChops, ImageDraw, ImageFilter

ROOT = Path(__file__).resolve().parent.parent / "assets"
INK, CHALK, ACID = "#0A0A0C", "#EEEEE8", "#7DFA2C"
ULTRA, TEAL, FLARE, LILAC = "#2A1FD6", "#0B8C8A", "#F5260F", "#8C87F2"


def out(path):
    target = ROOT / path
    target.parent.mkdir(parents=True, exist_ok=True)
    return target


def svg(path, width, height, body):
    out(path).write_text(
        f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {width} {height}" '
        f'width="{width}" height="{height}">{body}</svg>\n'
    )


def rgb(value):
    return tuple(int(value[i : i + 2], 16) for i in (1, 3, 5))


# ---------------------------------------------------------------- textures
def textures():
    rng = np.random.default_rng(7)

    grain = rng.integers(0, 255, (256, 256), np.uint8)
    alpha = np.where(np.abs(grain.astype(int) - 128) > 80, 46, 0).astype(np.uint8)
    Image.fromarray(np.dstack([grain] * 3 + [alpha]), "RGBA").save(out("textures/grain.png"), optimize=True)

    lines = np.zeros((6, 4, 4), np.uint8)
    lines[0:2, :, 3] = 34
    Image.fromarray(lines, "RGBA").save(out("textures/scanlines.png"))

    # Photocopier dirt: toner specks, drum streaks, a soft dark edge.
    size = 640
    sheet = Image.new("RGBA", (size, size), (0, 0, 0, 0))
    draw = ImageDraw.Draw(sheet)
    r = random.Random(11)
    for _ in range(1500):
        x, y = r.random() * size, r.random() * size
        radius = r.choice([0.5, 0.5, 0.7, 1, 1, 1.6])
        draw.ellipse([x - radius, y - radius, x + radius, y + radius], fill=(10, 10, 12, r.randint(40, 150)))
    for _ in range(14):
        x = r.randrange(size)
        draw.line([x, 0, x + r.randint(-3, 3), size], fill=(10, 10, 12, r.randint(8, 26)), width=r.choice([1, 1, 2]))
    sheet.save(out("textures/photocopy.png"), optimize=True)

    dots = Image.new("RGBA", (64, 64), (0, 0, 0, 0))
    draw = ImageDraw.Draw(dots)
    for row in range(9):
        for col in range(9):
            x, y = col * 8 + (4 if row % 2 else 0), row * 8
            draw.ellipse([x - 2, y - 2, x + 2, y + 2], fill=(10, 10, 12, 255))
    dots.save(out("textures/halftone.png"), optimize=True)


# ---------------------------------------------------------------- backgrounds
def barrel(x, y, w, h, k):
    nx, ny = x / w * 2 - 1, y / h * 2 - 1
    bx = nx * (1 + k * (1 - ny * ny))
    by = ny * (1 + k * 1.6 * (1 - nx * nx))
    return (bx + 1) * w / 2, (by + 1) * h / 2


def curved(points):
    return " ".join(f"{'M' if i == 0 else 'L'}{x:.1f} {y:.1f}" for i, (x, y) in enumerate(points))


def backgrounds():
    w, h = 1600, 1000
    paths = []
    for x in range(-160, w + 161, 74):
        heavy = 4 if (x + 160) % 296 == 0 else 1.3
        pts = [barrel(x, y, w, h, 0.07) for y in range(-100, h + 101, 50)]
        paths.append(f'<path d="{curved(pts)}" stroke-width="{heavy}"/>')
    for y in range(-100, h + 101, 58):
        heavy = 4 if (y + 100) % 348 == 0 else 1.3
        pts = [barrel(x, y, w, h, 0.07) for x in range(-160, w + 161, 64)]
        paths.append(f'<path d="{curved(pts)}" stroke-width="{heavy}"/>')
    svg("backgrounds/grid-curved.svg", w, h, f'<g fill="none" stroke="{INK}" stroke-opacity=".72">{"".join(paths)}</g>')

    rings = [
        f'<circle cx="400" cy="400" r="{r}" stroke-dasharray="{dash}"/>'
        for r, dash in [(398, "1750 750"), (270, "900 160 440 200"), (240, "none"), (92, "none")]
    ]
    rings.append('<path d="M0 400H800M400 0V800" stroke-opacity=".35"/>')
    svg("backgrounds/rings.svg", 800, 800, f'<g fill="none" stroke="{INK}" stroke-width="1.2">{"".join(rings)}</g>')

    lines = "".join(f'<path d="M{x} 0V420"/>' for x in (330, 368, 406, 640, 678))
    lines += "".join(f'<path d="M0 {y}H760"/>' for y in (152, 190, 228))
    svg("backgrounds/drafting.svg", 760, 620, f'<g fill="none" stroke="{INK}" stroke-width="1">{lines}</g>')

    # The lilac lens from the reference film: a horizon, a bloom and heavy grain.
    w, h = 1400, 900
    yy, xx = np.mgrid[0:h, 0:w].astype(np.float32)
    base = np.zeros((h, w, 3), np.float32) + np.array([22, 20, 30], np.float32)

    def bloom(cx, cy, rx, ry, colour, power):
        d = ((xx - cx) / rx) ** 2 + ((yy - cy) / ry) ** 2
        a = np.exp(-d * power)[..., None]
        return a, np.array(colour, np.float32)

    for args in [
        (700, 470, 620, 520, (92, 80, 128), 1.6),
        (700, 380, 330, 250, (120, 108, 232), 1.5),
        (700, 395, 190, 120, (238, 215, 255), 1.3),
        (700, 410, 90, 42, (255, 255, 255), 1.0),
    ]:
        a, c = bloom(*args)
        base = base * (1 - a) + c * a
    horizon = 418 + ((xx - 700) / 700) ** 2 * 34
    below = np.clip((yy - horizon) / 3, 0, 1)
    shade = 1 - below * (0.42 * np.exp(-((yy - horizon) / 230)))
    base *= shade[..., None]
    rim = np.exp(-((yy - horizon) / 2.2) ** 2) * np.exp(-((xx - 700) / 520) ** 2)
    base += rim[..., None] * np.array([200, 190, 255], np.float32)
    base += np.random.default_rng(3).normal(0, 13, (h, w))[..., None]
    Image.fromarray(np.clip(base, 0, 255).astype(np.uint8)).save(out("backgrounds/lens.webp"), quality=72)

    # Photocopied, inverted cloud plates.
    for name, seed, invert in [("clouds-a", 5, True), ("clouds-b", 21, False)]:
        rng = np.random.default_rng(seed)
        field = np.zeros((600, 600), np.float32)
        for octave, weight in zip((5, 10, 20, 40, 80, 160), (0.42, 0.26, 0.15, 0.09, 0.05, 0.03)):
            noise = Image.fromarray((rng.random((octave, octave)) * 255).astype(np.uint8))
            field += np.asarray(noise.resize((600, 600), Image.BICUBIC), np.float32) * weight
        field = np.clip((field - 118) * 3.1 + 128, 0, 255)
        if invert:
            field = 255 - field
        field += rng.normal(0, 16, field.shape)
        image = Image.fromarray(np.clip(field, 0, 255).astype(np.uint8))
        image.filter(ImageFilter.UnsharpMask(2, 130)).save(out(f"backgrounds/{name}.webp"), quality=70)


# ---------------------------------------------------------------- illustrations
def polygon(points, fill, extra=""):
    pts = " ".join(f"{x:.1f},{y:.1f}" for x, y in points)
    return f'<polygon points="{pts}" fill="{fill}" {extra}/>'


def splinter(seed, colour, name, spikes=15):
    r = random.Random(seed)
    body = []
    for i in range(spikes):
        angle = i / spikes * math.tau + r.uniform(-0.18, 0.18)
        length = r.uniform(110, 248)
        half = r.uniform(0.05, 0.16)
        body.append(
            polygon(
                [
                    (250 + math.cos(angle - half) * 34, 250 + math.sin(angle - half) * 34),
                    (250 + math.cos(angle) * length, 250 + math.sin(angle) * length),
                    (250 + math.cos(angle + half) * 46, 250 + math.sin(angle + half) * 46),
                    (250, 250),
                ],
                colour,
                'fill-opacity=".9"',
            )
        )
    svg(f"illustrations/{name}.svg", 500, 500, "".join(body))


def illustrations():
    splinter(4, TEAL, "splinter-teal")
    splinter(9, ULTRA, "splinter-ultra", 11)
    splinter(2, FLARE, "splinter-flare", 9)

    svg("illustrations/arrow-red.svg", 300, 260,
        polygon([(12, 232), (122, 72), (140, 102), (258, 14), (290, 66), (172, 152), (196, 190)], FLARE))

    # The mark: an R and a D that share a spine, drawn as cut paper with a hole.
    sigil = (
        polygon([(18, 12), (112, 8), (164, 34), (188, 96), (170, 158), (116, 188), (20, 192)], INK)
        + polygon([(52, 46), (104, 44), (136, 62), (150, 98), (138, 134), (106, 154), (54, 156)], ACID)
        + polygon([(54, 48), (108, 56), (116, 94), (92, 108), (128, 154), (92, 154), (70, 116), (70, 154), (54, 154)], INK)
        + polygon([(70, 70), (92, 72), (96, 88), (70, 94)], ACID)
    )
    svg("illustrations/sigil.svg", 200, 200, sigil)

    r = random.Random(31)
    bars, x = [], 8
    while x < 292:
        width = r.choice([1.5, 2, 3, 5, 7])
        bars.append(f'<rect x="{x}" y="6" width="{width}" height="{r.choice([78, 78, 78, 88])}"/>')
        x += width + r.choice([2, 3, 4])
    svg("illustrations/barcode.svg", 300, 100, f'<g fill="{INK}">{"".join(bars)}</g>')

    # Torn tape.
    for index, (seed, colour) in enumerate([(1, (232, 226, 190)), (6, (245, 38, 15)), (8, (200, 205, 215))], 1):
        r = random.Random(seed)
        image = Image.new("RGBA", (260, 70), (0, 0, 0, 0))
        draw = ImageDraw.Draw(image)
        left = [(r.uniform(2, 16), y) for y in range(68, 1, -8)]
        right = [(r.uniform(244, 258), y) for y in range(4, 70, 8)]
        draw.polygon([(14, 4)] + right + [(248, 66)] + left, fill=colour + (200,))
        for _ in range(700):
            px, py = r.randrange(20, 240), r.randrange(6, 64)
            draw.point((px, py), fill=(255, 255, 255, r.randint(30, 120)))
        image.save(out(f"illustrations/tape-{index}.png"), optimize=True)

    # Pixel art, scaled with hard edges.
    cursor = [
        "X..........", "XX.........", "XoX........", "XooX.......", "XoooX......", "XooooX.....",
        "XoooooX....", "XooooooX...", "XoooooooX..", "XooooooooX.", "XoooooXXXXX", "XooXooX....",
        "XoX.XooX...", "XX..XooX...", "X....XooX..", ".....XooX..", "......XX...",
    ]
    pixel_art(cursor, {"X": (238, 238, 232), "o": (10, 10, 12)}, 10, "illustrations/cursor.png")
    size = 21
    cross = [["."] * size for _ in range(size)]
    for i in range(size):
        for off, mark in [(-3, "o"), (3, "o"), (-2, "X"), (-1, "X"), (0, "X"), (1, "X"), (2, "X")]:
            for x, y in [(i + off, i), (size - 1 - i + off, i)]:
                if 0 <= x < size and (mark == "X" or cross[y][x] == "."):
                    cross[y][x] = mark
    pixel_art(["".join(row) for row in cross], {"X": (10, 10, 12), "o": (238, 238, 232)}, 10, "illustrations/pixel-cross.png")

    # A tower of broken cursors, after the glitch stack in the references.
    r = random.Random(77)
    tower = Image.new("RGBA", (380, 460), (0, 0, 0, 0))
    glyph = Image.open(out("illustrations/cursor.png")).resize((17, 26), Image.NEAREST)
    for row in range(22):
        half = 1 + int(row ** 1.35 / 6)
        for col in range(-half, half + 1):
            if row > 17 and abs(col) < 3:
                continue
            tint = r.choice([(255, 255, 255)] * 5 + [rgb(ACID), rgb(FLARE), rgb(ULTRA), rgb(LILAC)])
            piece = ImageChops.multiply(glyph, Image.new("RGBA", glyph.size, tint + (255,)))
            tower.alpha_composite(piece, (181 + col * 15 + r.randint(-3, 3), 6 + row * 19 + r.randint(-2, 2)))
    for _ in range(46):
        x, y = r.randrange(60, 320), r.randrange(30, 440)
        strip = tower.crop((x - 40, y, x + 40, y + r.choice([2, 3, 5])))
        tower.paste(strip, (x - 40 + r.randint(-14, 14), y), strip)
    tower.save(out("illustrations/cursor-tower.png"), optimize=True)

    # Compact disc with a printed label area.
    size = 700
    yy, xx = np.mgrid[0:size, 0:size].astype(np.float32) - size / 2
    radius = np.hypot(xx, yy)
    angle = np.arctan2(yy, xx)
    base = 168 + 46 * np.sin(angle * 2 + 0.7) + 26 * np.sin(angle * 6) + 7 * np.sin(radius * 1.7)
    disc = np.dstack([base - 14 + 24 * np.sin(angle * 3), base - 6, base + 26 * np.cos(angle * 2)])
    disc += np.random.default_rng(1).normal(0, 7, radius.shape)[..., None]
    alpha = np.clip(348 - radius, 0, 1) * np.clip(radius - 52, 0, 1) * 255
    disc[radius < 118] = (226, 226, 220)
    disc[(radius > 116) & (radius < 121)] = (10, 10, 12)
    Image.fromarray(np.dstack([np.clip(disc, 0, 255), alpha]).astype(np.uint8), "RGBA").save(out("illustrations/disc.webp"), quality=80)

    # Placeholder sleeve for songs without artwork.
    cover = Image.new("RGB", (600, 600), rgb(LILAC))
    draw = ImageDraw.Draw(cover)
    for i in range(24, 0, -1):
        draw.ellipse([300 - i * 20, 250 - i * 20, 300 + i * 20, 250 + i * 20], outline=rgb(INK), width=3)
    draw.polygon([(0, 430), (600, 370), (600, 600), (0, 600)], fill=rgb(ULTRA))
    draw.polygon([(210, 190), (420, 250), (250, 400)], fill=rgb(CHALK))
    noise = Image.effect_noise((600, 600), 46).convert("RGB")
    ImageChops.overlay(cover, noise).save(out("albums/_default.webp"), quality=78)

    # An eye made of pooled ink for the About page specimen.
    size = 520
    image = Image.new("RGBA", (size, size), (0, 0, 0, 0))
    draw = ImageDraw.Draw(image)
    r = random.Random(13)
    outline = [(260 + math.cos(a / 26 * math.tau) * r.uniform(150, 232), 260 + math.sin(a / 26 * math.tau) * r.uniform(110, 190)) for a in range(26)]
    draw.polygon(outline, fill=(24, 22, 14, 255), outline=(238, 238, 232, 255), width=6)
    for i in range(46):
        rx, ry = r.uniform(40, 170), r.uniform(30, 130)
        start = r.uniform(0, 360)
        draw.arc([260 - rx, 255 - ry, 260 + rx, 255 + ry], start, start + r.uniform(30, 190), fill=r.choice([(120, 112, 80), (200, 196, 170), (6, 6, 4)]), width=r.choice([2, 4, 9]))
    draw.ellipse([214, 210, 306, 302], fill=(238, 236, 224))
    draw.ellipse([244, 240, 284, 280], fill=(10, 10, 12))
    draw.ellipse([262, 244, 276, 258], fill=(255, 255, 255))
    image.save(out("illustrations/ink-eye.webp"), quality=86)


def pixel_art(rows, palette, scale, path):
    image = Image.new("RGBA", (len(rows[0]), len(rows)), (0, 0, 0, 0))
    for y, row in enumerate(rows):
        for x, key in enumerate(row):
            if key in palette:
                image.putpixel((x, y), palette[key] + (255,))
    image.resize((image.width * scale, image.height * scale), Image.NEAREST).save(out(path), optimize=True)


# ---------------------------------------------------------------- icons
ICONS = {
    "play": '<path d="M5 3l15 9.4-14.4 8.8z"/>',
    "pause": '<path d="M5 3l5 .4-.3 17.4-4.9.2zM14 3.4l5.2-.2-.3 17.8-5-.3z"/>',
    "next": '<path d="M3 4l11 8.2L3.4 20zM16 4h4.6l-.4 16.2-4.4-.2z"/>',
    "previous": '<path d="M21 4l-11 8.2 10.6 7.8zM8 4H3.4l.4 16.2 4.4-.2z"/>',
    "shuffle": '<path d="M2 6l6-.3 9 10.3h1v-3.4l5 4.6-5 4.3v-3l-3 .2L6 8.6l-4 .2zM2 16l4-.3 2.5-2.6 2.2 2.6-3.200 3.400-5.500.3zM13 8l3-2.800 2 .2V2.500l5 4.400-5 4.400v-3h-1l-2 2.300z"/>',
    "repeat": '<path d="M5 6h11V2.500l6 5-6 5V9H8v4H5zM19 18H8v3.500l-6-5 6-5V15h8v-4h3z"/>',
    "volume": '<path d="M2 8.500h5L13 3v18l-6-5.500H2zM15 8l1.700-1.500c3 3.200 3 7.800 0 11L15 16c2-2.500 2-5.500 0-8zM18.500 4.600L20.200 3c4.200 5 4.300 12.800 0 18l-1.700-1.600c3.400-4.200 3.300-10.600 0-14.800z"/>',
    "muted": '<path d="M2 8.500h5L13 3v18l-6-5.500H2zM15 9.200L16.800 7.500 19 10l2.400-2.600L23 9l-2.500 2.800 2.600 3-1.800 1.600-2.400-2.800-2.400 2.700-1.6-1.6 2.5-2.9z"/>',
    "upload": '<path d="M12 2l7 7.500h-4.300V16H9.500V9.500H5zM3 17h3v2.500h12V17h3.200v5.500H3z"/>',
    "close": '<path d="M5 2.500l7 7.200 7.200-6.900 2.500 2.700-7.200 6.600 7 7.400-2.700 2.500-6.900-7.200-6.8 7-2.600-2.400 7-7.200-7.200-7z"/>',
    "map": '<path d="M12 1l1.4 8.200L21 4l-5.4 7.200 7.800 1.6-8 1.300 4 7.400-6.300-5.400-1.900 7.300-.7-8-7.700 3.300 5.7-5.500L1 9.800l8.3.6z"/>',
    "trash": '<path d="M9 2h6l.6 2.500H21V7H3V4.500h5.4zM5 9h14l-1.3 13H6.200zm4 2.500l.5 8h1.700l-.3-8zm4.200 0l-.3 8h1.700l.6-8z"/>',
    "settings": '<path d="M3 4h9V2h4v2h5v2.500h-5v2h-4v-2H3zM3 11h3V9h4v2h11v2.500H10v2H6v-2H3zM3 18h11v-2h4v2h3v2.500h-3v2h-4v-2H3z"/>',
    "expand": '<path d="M3 3h7v2.700H7.6L11 9.100 9.1 11 5.700 7.600V10H3zM21 21h-7v-2.700h2.4L13 14.900l1.9-1.9 3.400 3.4V14H21z"/>',
    "list": '<path d="M3 4h3v3H3zM8 4.200l13-.4V7H8zM3 10.500h3v3H3zM8 10.500h13v3.200l-13-.3zM3 17h3v3H3zM8 17.200l13-.4V20H8z"/>',
    "send": '<path d="M2 3l21 9-21 9 3.500-7.600L15 12 5.500 10.6z"/>',
    "link": '<path d="M9 5h11v11h-3V10.1L7 20l-2.1-2.100L14.800 8H9z"/>',
    "restart": '<path d="M12 3a9 9 0 1 1-8.800 11l2.900-.6A6 6 0 1 0 8 7.600L11 10H3V2.500L5.800 5.400A9 9 0 0 1 12 3z"/>',
}


def icons():
    for name, body in ICONS.items():
        svg(f"icons/{name}.svg", 24, 24, body)
    svg("icons/favicon.svg", 24, 24, f'<rect width="24" height="24" fill="{ACID}"/><path d="M4 3h10l6 5v9l-6 4H4zm4 4v10h5l3-2v-5l-3-3z" fill="{INK}"/>')


# ---------------------------------------------------------------- MOCK BOT
# A dented desk speaker with one heavy eye, a bent aerial and a safety pin.
K, W, U, D, R, G = (10, 10, 12), (238, 238, 232), (42, 31, 214), (27, 20, 140), (245, 38, 15), (125, 250, 44)


def bot(eye="open", mouth="flat", lift=0, brow=0, pin=0):
    image = Image.new("RGBA", (64, 72), (0, 0, 0, 0))
    d = ImageDraw.Draw(image)
    y = 6 - lift
    d.line([(40, y + 14), (44, y + 5), (52, y + 3)], fill=K, width=2)
    d.rectangle([51, y + 1, 55, y + 5], fill=R, outline=K)
    d.polygon([(10, y + 14), (52, y + 12), (57, y + 20), (55, y + 56), (48, y + 60), (12, y + 59), (7, y + 50), (8, y + 20)], fill=U, outline=K)
    d.polygon([(48, y + 15), (55, y + 21), (53, y + 55), (48, y + 58)], fill=D)
    d.line([(9, y + 21), (12, y + 16)], fill=W)
    d.ellipse([17, y + 19, 43, y + 39], fill=W, outline=K, width=2)
    if eye == "closed":
        d.rectangle([17, y + 19, 43, y + 39], fill=U)
        d.line([(19, y + 30), (30, y + 32), (41, y + 30)], fill=K, width=2)
    else:
        px = {"open": 30, "left": 25, "right": 35, "wide": 30}[eye]
        size = 3 if eye == "wide" else 4
        d.ellipse([px - size, y + 27, px + size, y + 27 + size * 2], fill=K)
        d.point((px + 1, y + 29), fill=W)
        if eye != "wide":
            d.polygon([(16, y + 18), (44, y + 18), (44, y + 27 - brow), (16, y + 27 + brow)], fill=U)
            d.line([(17, y + 27 + brow), (43, y + 27 - brow)], fill=K, width=2)
    my = y + 48
    if mouth == "flat":
        d.line([(21, my + 1), (38, my - 1)], fill=K, width=2)
    elif mouth == "smirk":
        d.line([(21, my + 1), (32, my + 1), (39, my - 3)], fill=K, width=2)
    elif mouth == "frown":
        d.line([(21, my + 3), (26, my - 1), (34, my - 1), (39, my + 3)], fill=K, width=2)
    else:
        height = {"a": 8, "o": 7, "e": 4}[mouth]
        width = {"a": 9, "o": 5, "e": 11}[mouth]
        d.ellipse([30 - width, my - height // 2 - 1, 30 + width, my + height // 2 + 1], fill=K)
        if mouth != "o":
            d.rectangle([30 - width + 4, my - height // 2, 30 + width - 4, my - height // 2 + 1], fill=W)
        d.point([(30, my + height // 2 - 1), (29, my + height // 2 - 1)], fill=R)
    for x in (13, 16, 19):
        for offset in (43, 46):
            d.point((x - 2, y + offset + 8), fill=K)
    d.line([(44, y + 44 + pin), (51, y + 50 + pin)], fill=W)
    d.ellipse([42, y + 42 + pin, 45, y + 45 + pin], outline=W)
    d.rectangle([17, y + 60, 23, min(71, y + 64)], fill=K)
    d.rectangle([40, y + 60, 46, min(71, y + 64)], fill=K)
    return image.resize((256, 288), Image.NEAREST)


def mockbot():
    sets = {
        "idle": [bot(), bot(lift=1), bot(eye="left", lift=1), bot(mouth="flat", pin=1)],
        "blink": [bot(eye="closed"), bot(brow=3)],
        "talk": [bot(mouth="e"), bot(mouth="a", lift=1), bot(mouth="flat"), bot(mouth="o")],
        "sing": [bot(mouth="a", lift=2, eye="closed"), bot(mouth="o", eye="closed", pin=1), bot(mouth="e", lift=1, brow=-2), bot(mouth="a", lift=3, eye="closed", pin=1)],
        "annoyed": [bot(mouth="frown", brow=4, eye="right"), bot(mouth="frown", brow=4), bot(mouth="smirk", brow=3, eye="left")],
    }
    for name, frames in sets.items():
        for index, frame in enumerate(frames):
            frame.save(out(f"animations/mockbot/{name}/{index:02d}.png"), optimize=True)


# ---------------------------------------------------------------- effects
def effects():
    r = random.Random(5)
    for index in range(4):
        image = Image.new("RGBA", (320, 180), (0, 0, 0, 0))
        d = ImageDraw.Draw(image)
        for _ in range(26):
            y, x = r.randrange(180), r.randrange(-60, 320)
            colour = r.choice([rgb(ACID), rgb(FLARE), rgb(ULTRA), rgb(CHALK), rgb(INK)])
            d.rectangle([x, y, x + r.randrange(20, 190), y + r.choice([1, 1, 2, 3, 9])], fill=colour + (r.randint(120, 235),))
        image.save(out(f"animations/effects/static/{index:02d}.png"), optimize=True)
    for index in range(5):
        image = Image.new("RGBA", (200, 200), (0, 0, 0, 0))
        d = ImageDraw.Draw(image)
        for spoke in range(11):
            angle = spoke / 11 * math.tau + index * 0.2
            inner, outer = 14 + index * 15, 44 + index * 14
            width = max(1, 9 - index * 2)
            d.line([100 + math.cos(angle) * inner, 100 + math.sin(angle) * inner, 100 + math.cos(angle) * outer, 100 + math.sin(angle) * outer], fill=rgb(ACID) + (255,), width=width)
        image.save(out(f"animations/effects/burst/{index:02d}.png"), optimize=True)
    # Entry sequence: an aperture of rings and shards opening, one file a frame.
    for index in range(12):
        r2 = random.Random(100 + index // 3)
        image = Image.new("RGBA", (360, 360), (0, 0, 0, 0))
        d = ImageDraw.Draw(image)
        t = index / 11
        for ring in range(1, 7):
            radius = ring * 27 * (0.45 + 0.55 * t)
            start = index * (11 if ring % 2 else -17) + ring * 40
            d.arc([180 - radius, 180 - radius, 180 + radius, 180 + radius], start, start + 150 + 190 * t, fill=rgb(CHALK) + (255,), width=1 if ring % 3 else 3)
        for _ in range(9):
            a = r2.random() * math.tau
            length = 40 + 130 * t * r2.random()
            d.polygon([(180, 180), (180 + math.cos(a) * length, 180 + math.sin(a) * length), (180 + math.cos(a + 0.12) * 30, 180 + math.sin(a + 0.12) * 30)], fill=rgb(ACID) + (230,))
        d.ellipse([170, 170, 190, 190], fill=rgb(FLARE) + (255,))
        image.save(out(f"animations/introduction/{index:02d}.png"), optimize=True)


# ---------------------------------------------------------------- collage scraps
def scraps():
    size = 640

    def noise(seed, shape):
        return np.random.default_rng(seed).random(shape)

    # A street of poles, wires and blocks, posterised to two inks.
    for name, seed, ink, paper in [("street-blue", 3, ULTRA, CHALK), ("street-acid", 8, INK, ACID), ("street-flare", 12, INK, FLARE)]:
        r = random.Random(seed)
        image = Image.new("RGB", (size, 800), rgb(paper))
        d = ImageDraw.Draw(image)
        x = 0
        while x < size:
            w, top = r.randint(50, 150), r.randint(300, 620)
            d.polygon([(x, 800), (x, top + r.randint(-30, 30)), (x + w, top), (x + w, 800)], fill=rgb(ink))
            for wy in range(top + 16, 790, r.choice([18, 26, 34])):
                for wx in range(x + 8, x + w - 12, r.choice([14, 22])):
                    if r.random() < 0.55:
                        d.rectangle([wx, wy, wx + 6, wy + 9], fill=rgb(paper))
            x += w + r.randint(-10, 14)
        for _ in range(3):
            px, py = r.randint(60, size - 60), r.randint(40, 260)
            d.line([px, py, px + r.randint(-20, 20), 800], fill=rgb(ink), width=14)
            for arm in range(3):
                d.line([px - 70, py + arm * 26 + 10, px + 70, py + arm * 26], fill=rgb(ink), width=6)
            d.ellipse([px + 40, py - 20, px + 110, py + 14], fill=rgb(ink))
        for _ in range(16):
            y1 = r.randint(0, 420)
            d.line([0, y1, size, y1 + r.randint(-160, 160)], fill=rgb(ink), width=r.choice([1, 2, 3]))
        data = np.asarray(image).copy()
        for _ in range(26):
            y, h_ = r.randrange(0, 780), r.randrange(3, 26)
            data[y : y + h_] = np.roll(data[y : y + h_], r.randint(-60, 60), axis=1)
        data = np.clip(data.astype(np.int16) + ((noise(seed, (800, size)) - 0.5) * 70)[..., None], 0, 255)
        Image.fromarray(data.astype(np.uint8)).save(out(f"illustrations/{name}.webp"), quality=62)

    # Datamosh: smeared rows and displaced blocks, like a corrupted frame.
    for name, seed in [("mosh-a", 41), ("mosh-b", 57)]:
        r = random.Random(seed)
        data = np.zeros((420, 640, 3), np.uint8) + np.array(rgb(ULTRA), np.uint8)
        colours = [rgb(c) for c in (ACID, FLARE, ULTRA, LILAC, TEAL, CHALK, INK)]
        for _ in range(230):
            x, y = r.randrange(640), r.randrange(420)
            data[y : y + r.choice([2, 4, 8, 8, 16, 48]), x : x + r.randrange(8, 220)] = r.choice(colours)
        for _ in range(60):
            y, h_ = r.randrange(400), r.randrange(2, 30)
            x = r.randrange(600)
            data[y : y + h_, x:] = data[y : y + h_, x : x + 1]
        for _ in range(40):
            y, x = r.randrange(360), r.randrange(560)
            data[y : y + 40, x : x + 64] = np.roll(data[y : y + 40, x : x + 64], r.randrange(64), axis=1)
        Image.fromarray(data).save(out(f"illustrations/{name}.webp"), quality=70)

    # Concentric rings of many inks, dripping.
    r = random.Random(19)
    body = []
    colours = [FLARE, ULTRA, ACID, INK, LILAC, CHALK, TEAL, "#FF6BD6", "#FF9A1F"]
    for i in range(22, 0, -1):
        body.append(f'<circle cx="200" cy="200" r="{i * 8.4:.1f}" fill="{r.choice(colours)}"/>')
    for _ in range(30):
        x = r.uniform(40, 360)
        body.append(f'<rect x="{x:.0f}" y="{r.uniform(150, 260):.0f}" width="{r.choice([3, 5, 8, 12])}" height="{r.uniform(80, 380):.0f}" fill="{r.choice(colours)}"/>')
    svg("illustrations/drip-rings.svg", 400, 640, "".join(body))

    # Fingerprint swirl.
    yy, xx = np.mgrid[0:700, 0:700].astype(np.float32) - 350
    warp = sum(np.sin(xx * a + yy * b + c) * d for a, b, c, d in [(0.021, 0.009, 1, 16), (-0.012, 0.027, 2, 11), (0.05, 0.04, 4, 4)])
    radius = np.hypot(xx, yy) + warp
    stripes = (np.sin(radius * 0.62) > 0.1) & (radius < 335) & (radius > 118)
    Image.fromarray(np.dstack([np.zeros_like(xx)] * 3 + [stripes * 255.0]).astype(np.uint8), "RGBA").save(out("illustrations/swirl.png"), optimize=True)

    # A crowd walking at you, flat black.
    r = random.Random(23)
    crowd = Image.new("RGBA", (900, 520), (0, 0, 0, 0))
    d = ImageDraw.Draw(crowd)
    for depth in sorted(r.uniform(0.2, 1) for _ in range(24)):
        h_ = 90 + depth * 340
        x, foot = r.uniform(20, 880), 250 + depth * 260
        head = h_ * 0.075
        top = foot - h_
        stride = r.uniform(0.05, 0.16) * h_
        fill = (10, 10, 12, 255)
        d.ellipse([x - head, top, x + head, top + head * 2.3], fill=fill)
        d.polygon([(x - h_ * 0.13, top + head * 2.5), (x + h_ * 0.13, top + head * 2.5), (x + h_ * 0.07, top + h_ * 0.55), (x - h_ * 0.07, top + h_ * 0.55)], fill=fill)
        for side in (-1, 1):
            d.line([x + side * h_ * 0.035, top + h_ * 0.53, x + side * stride, foot], fill=fill, width=max(3, int(h_ * 0.06)))
            d.line([x + side * h_ * 0.11, top + head * 3, x + side * h_ * 0.17, top + h_ * 0.5], fill=fill, width=max(2, int(h_ * 0.038)))
    crowd.save(out("illustrations/crowd.png"), optimize=True)

    # An original scribble creature, drawn with a shaky pen.
    r = random.Random(29)
    def pen(points, width=4):
        d_ = "M" + " L".join(f"{x + r.uniform(-3, 3):.1f} {y + r.uniform(-3, 3):.1f}" for x, y in points)
        return f'<path d="{d_}" fill="none" stroke="{INK}" stroke-width="{width}" stroke-linecap="round" stroke-linejoin="round"/>'
    blob = [(150 + math.cos(a / 30 * math.tau) * (110 + 18 * math.sin(a)), 170 + math.sin(a / 30 * math.tau) * 130) for a in range(31)]
    body = f'<path d="M{" L".join(f"{x:.0f} {y:.0f}" for x, y in blob)}Z" fill="#fff" stroke="#fff" stroke-width="18"/>' + pen(blob, 5)
    for cx, cy, rad in [(108, 138, 30), (192, 128, 40)]:
        body += pen([(cx + math.cos(a / 14 * math.tau) * rad, cy + math.sin(a / 14 * math.tau) * rad) for a in range(16)])
        body += f'<circle cx="{cx + 6}" cy="{cy + 4}" r="{rad / 5:.0f}" fill="{INK}"/>'
        body += pen([(cx - rad, cy + rad + 8), (cx - 4, cy + rad + 70)], 3)
    body += pen([(100, 236), (122, 220), (140, 242), (162, 218), (180, 244), (206, 224)], 5)
    body += pen([(130, 40), (122, 6)]) + pen([(150, 40), (158, 2)]) + pen([(170, 44), (196, 12)])
    svg("illustrations/scribble.svg", 300, 320, body)

    # A starburst sticker and a warning blob for labels.
    pts = [(200 + math.cos(i / 36 * math.tau) * (196 if i % 2 else 138), 200 + math.sin(i / 36 * math.tau) * (196 if i % 2 else 138)) for i in range(36)]
    for name, colour in [("burst-acid", ACID), ("burst-flare", FLARE)]:
        svg(f"illustrations/{name}.svg", 400, 400, polygon(pts, colour, f'stroke="{INK}" stroke-width="7"'))

    # Small cursor used as the pointer.
    Image.open(out("illustrations/cursor.png")).resize((22, 34), Image.NEAREST).save(out("icons/pointer.png"))

    # Torn paper, used as a mask for panels.
    r = random.Random(61)
    pts = [(x, r.uniform(0, 14)) for x in range(0, 1001, 22)] + [(1000 - r.uniform(0, 8), y) for y in range(20, 1000, 40)]
    pts += [(x, 1000 - r.uniform(0, 14)) for x in range(1000, -1, -22)] + [(r.uniform(0, 8), y) for y in range(980, 0, -40)]
    out("textures/torn.svg").write_text(
        '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1000 1000" preserveAspectRatio="none">'
        + polygon(pts, "#000") + "</svg>\n"
    )


if __name__ == "__main__":
    for step in (textures, backgrounds, illustrations, icons, mockbot, effects, scraps):
        step()
    print("art written to", ROOT)
