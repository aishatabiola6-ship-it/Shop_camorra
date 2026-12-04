# Makes the small product photos used by cards and the gallery: img/p/NAME.jpg -> img/t/NAME.webp (480px wide).
# Run from the mma/ folder after adding photos to img/p:  python3 scripts/thumbs.py
from PIL import Image
import glob, os
os.makedirs("img/t", exist_ok=True)
for f in sorted(glob.glob("img/p/*.jpg")):
    out = "img/t/" + os.path.basename(f)[:-4] + ".webp"
    if os.path.exists(out) and os.path.getmtime(out) >= os.path.getmtime(f):
        continue
    im = Image.open(f).convert("RGB")
    w, h = im.size
    if w > 480:
        im = im.resize((480, round(h * 480 / w)), Image.LANCZOS)
    im.save(out, "WEBP", quality=72, method=6)
    print("made", out)
