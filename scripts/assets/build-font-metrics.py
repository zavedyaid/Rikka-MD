"""
Metrik lebar huruf Poppins (config/cards/metrics.json) agar lib/cards.js bisa memas teks tanpa library canvas.
Dijalankan SEKALI oleh developer:  python3 tools/build-font-metrics.py
Butuh: fonttools
"""
import json
from fontTools.ttLib import TTFont

OUT = "config/cards"
metrics = {}
for name, path in (("bold", "config/fonts/Poppins-Bold.ttf"), ("medium", "config/fonts/Poppins-Medium.ttf")):
    f = TTFont(path)
    upm = f["head"].unitsPerEm
    cmap = f.getBestCmap()
    hmtx = f["hmtx"]
    metrics[name] = {chr(c): hmtx[g][0] / upm for c, g in cmap.items() if c < 0x250}
json.dump(metrics, open(f"{OUT}/metrics.json", "w"), ensure_ascii=False, separators=(",", ":"))
print("selesai")
