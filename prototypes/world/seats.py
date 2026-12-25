"""The six starting seats on the world map, as one picture. Usage: python prototypes/world/seats.py OUT.png (needs Pillow)"""
import json, pathlib, sys
from PIL import Image, ImageDraw, ImageFont

HERE = pathlib.Path(__file__).parent
SEATS = [  # home, first two lands, share of 5,000 seasons won
    ("Neon Grid, west", ["signal-hill", "switchyard"], "13.9%", "#4aa3ff"), ("Neon Grid, east", ["arclight", "lowtown"], "16.6%", "#b98cff"),
    ("Geothermal", ["blackvent", "ember-coast"], "18.1%", "#ff6a4d"), ("Canopy, coast", ["greywater", "high-bough"], "16.9%", "#5fd38a"),
    ("Canopy, inland", ["rootway", "thornmere"], "15.2%", "#e8f26b"), ("Solar Dunes", ["saltgate", "long-noon"], "19.4%", "#ffb648")]
K, KEY = 3, 250
land = {t["key"]: t for t in json.loads((HERE / "layout.json").read_text())["territories"]}
world = Image.open(HERE / "map.png").convert("RGB")
if world.width != 300 * K:
    world = world.resize((300 * K, 380 * K), Image.NEAREST)
out = Image.new("RGB", (300 * K, 380 * K + KEY), "#17141f")
out.paste(world, (0, 0))
d = ImageDraw.Draw(out)
big, small = ImageFont.load_default(34), ImageFont.load_default(28)
for i, (name, keys, share, colour) in enumerate(SEATS):
    for k in keys:
        x, y = (v * K for v in land[k].get("centre", land[k]["at"]))
        d.ellipse((x - 27, y - 27, x + 27, y + 27), fill=colour, outline="#17141f", width=5)
        d.text((x, y), str(i + 1), fill="#17141f", font=big, anchor="mm")
    x, y = 24 + (i % 2) * 440, 380 * K + 62 + (i // 2) * 60
    d.ellipse((x, y, x + 42, y + 42), fill=colour)
    d.text((x + 21, y + 21), str(i + 1), fill="#17141f", font=small, anchor="mm")
    d.text((x + 56, y + 21), f"{name}  {share}", fill="#f4efe2", font=small, anchor="lm")
d.text((24, 380 * K + 30), "Six starts, and how often each wins (fair is 16.7%)", fill="#f4efe2", font=small, anchor="lm")
out.save(sys.argv[1])
