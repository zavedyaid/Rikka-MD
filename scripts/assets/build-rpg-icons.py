"""
Ikon item RPG (config/cards/rpg/*.png, 96x96) — satu-satunya aset gambar kartu yang tersisa.
Latar kartu TIDAK lagi berupa gambar: digambar kode di lib/cardbg.js.
Dijalankan SEKALI oleh developer:  python3 tools/build-rpg-icons.py
Butuh: pillow
"""
import math
from PIL import Image, ImageDraw

# ── ikon ───────────────────────────────────────────────────────────────────
def canvas(): return Image.new("RGBA", (256, 256), (0, 0, 0, 0))
def save(im, name): im.resize((96, 96), Image.LANCZOS).save(f"config/cards/rpg/{name}.png")
STEEL, WHITE = (214, 226, 244, 255), (255, 255, 255, 255)

def sword():
    im = canvas(); d = ImageDraw.Draw(im)
    d.polygon([(128, 6), (146, 32), (146, 150), (110, 150), (110, 32)], fill=STEEL, outline=WHITE)
    d.rectangle((126, 20, 130, 148), fill=(160, 180, 210, 255))
    d.rounded_rectangle((80, 150, 176, 170), 8, fill=(255, 200, 90, 255))
    d.rectangle((120, 170, 136, 214), fill=(150, 90, 60, 255)); d.ellipse((116, 212, 140, 236), fill=(255, 200, 90, 255))
    return im.rotate(-45, resample=Image.BICUBIC)
def shield():
    im = canvas(); d = ImageDraw.Draw(im)
    d.polygon([(52, 36), (204, 36), (204, 128), (128, 228), (52, 128)], fill=(96, 156, 245, 255), outline=WHITE)
    d.polygon([(72, 56), (184, 56), (184, 124), (128, 196), (72, 124)], fill=(60, 110, 205, 255))
    d.rectangle((120, 60, 136, 190), fill=(255, 215, 110, 255)); d.rectangle((76, 104, 180, 120), fill=(255, 215, 110, 255))
    return im
def potion():
    im = canvas(); d = ImageDraw.Draw(im)
    d.rectangle((104, 44, 152, 100), fill=(220, 235, 255, 230)); d.ellipse((58, 84, 198, 224), fill=(255, 92, 120, 255), outline=WHITE, width=5)
    d.ellipse((84, 120, 116, 152), fill=(255, 190, 205, 255)); d.rounded_rectangle((100, 24, 156, 50), 6, fill=(170, 110, 70, 255))
    return im
def ore():
    im = canvas(); d = ImageDraw.Draw(im)
    d.polygon([(36, 178), (66, 84), (130, 46), (202, 90), (222, 178), (150, 222)], fill=(150, 160, 184, 255), outline=WHITE)
    d.polygon([(66, 84), (130, 46), (120, 120), (80, 150)], fill=(196, 206, 228, 255)); d.polygon([(150, 222), (222, 178), (170, 130)], fill=(110, 118, 142, 255))
    return im
def gem():
    im = canvas(); d = ImageDraw.Draw(im)
    d.polygon([(128, 24), (212, 92), (128, 234), (44, 92)], fill=(92, 228, 255, 255), outline=WHITE)
    d.polygon([(128, 24), (170, 92), (128, 234), (86, 92)], fill=(150, 244, 255, 255))
    d.line((44, 92, 212, 92), fill=WHITE, width=4); d.line((86, 92, 128, 24, 170, 92), fill=WHITE, width=3)
    return im
def fish():
    im = canvas(); d = ImageDraw.Draw(im)
    d.ellipse((34, 92, 190, 172), fill=(255, 168, 92, 255), outline=WHITE, width=4)
    d.polygon([(184, 132), (236, 90), (236, 174)], fill=(255, 130, 70, 255)); d.ellipse((60, 116, 78, 134), fill=(30, 30, 50, 255))
    d.arc((92, 100, 150, 164), 250, 110, fill=(255, 220, 170, 255), width=5)
    return im
def leaf():
    im = canvas(); d = ImageDraw.Draw(im)
    d.polygon([(40, 218), (52, 112), (126, 40), (218, 38), (216, 130), (142, 204)], fill=(100, 216, 130, 255), outline=WHITE)
    d.line((44, 214, 196, 60), fill=(40, 130, 80, 255), width=7)
    return im
def bag():
    im = canvas(); d = ImageDraw.Draw(im)
    d.rounded_rectangle((50, 96, 206, 226), 34, fill=(214, 164, 104, 255), outline=WHITE, width=4)
    d.polygon([(96, 100), (160, 100), (180, 44), (76, 44)], fill=(190, 140, 86, 255)); d.rectangle((84, 92, 172, 108), fill=(255, 215, 110, 255))
    d.ellipse((112, 142, 144, 174), fill=(255, 215, 110, 255))
    return im
def coin():
    im = canvas(); d = ImageDraw.Draw(im)
    d.ellipse((30, 30, 226, 226), fill=(255, 200, 70, 255), outline=WHITE, width=5); d.ellipse((60, 60, 196, 196), outline=(200, 140, 20, 255), width=8)
    d.rectangle((120, 84, 136, 172), fill=(200, 140, 20, 255))
    return im
def star():
    im = canvas(); d = ImageDraw.Draw(im); pts = []
    for i in range(10):
        r = 108 if i % 2 == 0 else 46; a = -math.pi / 2 + i * math.pi / 5
        pts.append((128 + r * math.cos(a), 132 + r * math.sin(a)))
    d.polygon(pts, fill=(255, 214, 90, 255), outline=WHITE)
    return im
def fang():
    im = canvas(); d = ImageDraw.Draw(im)
    d.polygon([(86, 28), (176, 28), (152, 120), (128, 228), (104, 120)], fill=(244, 238, 220, 255), outline=WHITE)
    d.polygon([(128, 28), (176, 28), (152, 120), (128, 228)], fill=(214, 206, 184, 255))
    return im
def crate():
    im = canvas(); d = ImageDraw.Draw(im)
    d.rounded_rectangle((34, 110, 222, 220), 10, fill=(176, 118, 70, 255), outline=WHITE, width=4)
    d.rounded_rectangle((34, 62, 222, 124), 24, fill=(206, 146, 90, 255), outline=WHITE, width=4)
    d.rectangle((34, 118, 222, 132), fill=(255, 215, 110, 255)); d.rounded_rectangle((112, 112, 144, 156), 8, fill=(255, 215, 110, 255))
    return im
def heart():
    im = canvas(); d = ImageDraw.Draw(im)
    d.ellipse((34, 50, 138, 154), fill=(255, 92, 120, 255)); d.ellipse((118, 50, 222, 154), fill=(255, 92, 120, 255))
    d.polygon([(40, 120), (216, 120), (128, 226)], fill=(255, 92, 120, 255))
    return im
for n, f in dict(sword=sword, shield=shield, potion=potion, ore=ore, gem=gem, fish=fish, leaf=leaf, bag=bag, coin=coin, star=star, fang=fang, crate=crate, heart=heart).items(): save(f(), n)
