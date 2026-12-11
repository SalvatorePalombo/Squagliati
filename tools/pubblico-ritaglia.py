# Cuts the spectators out of a Gemini row on green (design/riferimento-pubblico*.jpg) and packs
# them in one atlas for src/crowd3d.ts; prints the cells (x, y, w, h) to paste there.
#   python3 -I tools/pubblico-ritaglia.py design/riferimento-pubblico.jpg assets/pubblico/atlante.webp
import json, sys
import numpy as np
from PIL import Image
from scipy import ndimage
src = np.array(Image.open(sys.argv[1]).convert('RGB')).astype(float)
r, g, b = src[..., 0], src[..., 1], src[..., 2]
alpha = np.clip(1 - (g - np.maximum(r, b) - 90) / 80, 0, 1)   # a soft key on the green (the mint scoop is greenish too)
rim = ~ndimage.binary_erosion(alpha > 0.99, iterations=3)       # spill removed only at the rim,
out = src.copy()                                                # so the mint scoop keeps its green
out[..., 1] = np.where(rim, np.minimum(g, np.maximum(r, b) + 8), g)
rgba = np.dstack([out, alpha * 255]).clip(0, 255).astype(np.uint8)
lab, _ = ndimage.label(ndimage.binary_opening(alpha > 0.5, iterations=2))
boxes = sorted([s for s in ndimage.find_objects(lab) if (s[0].stop - s[0].start) * (s[1].stop - s[1].start) > 3000], key=lambda s: s[1].start)
crops = [Image.fromarray(rgba[s[0].start - 3:s[0].stop + 3, s[1].start - 3:s[1].stop + 3]) for s in boxes]
H = max(c.height for c in crops) + 4; W = sum(c.width + 4 for c in crops)
atlas = Image.new('RGBA', (W, H), (0, 0, 0, 0)); cells = []; x = 0
for c in crops: atlas.paste(c, (x, H - c.height)); cells.append([x, H - c.height, c.width, c.height]); x += c.width + 4
atlas.save(sys.argv[2], quality=90, method=6)
print(len(crops), W, H, json.dumps(cells))
