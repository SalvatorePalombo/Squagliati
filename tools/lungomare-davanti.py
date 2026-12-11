# the boardwalk's front railing cut out of the Lungomare painting, to draw over the characters
# python3 -I front.py lungomare.jpg out.webp preview.png
import sys
from PIL import Image, ImageDraw, ImageFilter
src = Image.open(sys.argv[1]).convert('RGB'); W, H = src.size; K = 4
m = Image.new('L', (W * K, H * K), 0); d = ImageDraw.Draw(m)
def post(x0, x1, y0, y1):  # a round-topped post
    r = (x1 - x0) / 2
    d.rounded_rectangle([x0 * K, y0 * K, x1 * K, y1 * K], radius=r * K, fill=255)
    d.rectangle([x0 * K, (y0 + r) * K, x1 * K, y1 * K], fill=255)
def ring(cx, cy, r): d.ellipse([(cx - r) * K, (cy - r) * K, (cx + r) * K, (cy + r) * K], fill=255)
def rope(*pts, w=7): d.line([(x * K, y * K) for x, y in pts], fill=255, width=w * K, joint='curve')
post(269, 295, 466, 526); post(453, 477, 466, 526)
rope((292, 481), (320, 489), (350, 494), (390, 494), (420, 490), (455, 482))
ring(458, 511, 33)
post(1016, 1041, 466, 512); ring(1035, 510, 33)
rope((1058, 487), (1100, 494), (1150, 493), (1195, 484))
post(1196, 1226, 466, 513); rope((1205, 478), (1225, 482), w=9)
post(1323, 1348, 466, 513); rope((1347, 482), (1385, 491), (1424, 484))
post(1421, 1451, 466, 513)
m = m.resize((W, H), Image.LANCZOS).filter(ImageFilter.GaussianBlur(0.6))
out = src.convert('RGBA'); out.putalpha(m)
out.save(sys.argv[2], quality=90, method=6)
prev = src.copy(); red = Image.new('RGB', (W, H), (255, 0, 0)); prev.paste(red, (0, 0), m.point(lambda v: v // 2))
prev.save(sys.argv[3])
