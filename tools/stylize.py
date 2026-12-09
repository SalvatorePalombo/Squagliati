# One "hand" over every AI picture, like cel animation: each colour keeps its hue, but light and
# shade fall into a few flat steps; warm ink outlines with a slight brush wobble; a paper grain.
# Usage: python3 stylize.py IN OUT [light_steps]
import sys, cv2, numpy as np
src, out = sys.argv[1], sys.argv[2]
STEPS = int(sys.argv[3]) if len(sys.argv) > 3 else 5
img = cv2.imread(src); h, w = img.shape[:2]
rng = np.random.default_rng(3)
# 1. smooth away gloss, bokeh and fine noise, keeping the edges of shapes
flat = img.copy()
for _ in range(3): flat = cv2.bilateralFilter(flat, 9, 45, 7)
flat = cv2.pyrMeanShiftFiltering(flat, 7, 16)
# 2. cel shading: lightness in a few flat steps; colour (a, b) slightly simplified, hue kept
lab = cv2.cvtColor(flat, cv2.COLOR_BGR2LAB).astype(np.float32)
L = lab[..., 0]
step = 255 / STEPS
lab[..., 0] = np.clip((np.floor(L / step) + 0.5) * step * 1.04, 0, 255)
lab[..., 1:] = np.round((lab[..., 1:] - 128) / 6) * 6 + 128
lab[..., 1:] = 128 + (lab[..., 1:] - 128) * 1.12          # a touch more saturated, like gouache
cel = cv2.cvtColor(np.clip(lab, 0, 255).astype(np.uint8), cv2.COLOR_LAB2BGR)
cel = cv2.medianBlur(cel, 5)
# 3. ink on the edges of shapes (from the smoothed picture, not the steps, so no contour lines)
gray = cv2.cvtColor(flat, cv2.COLOR_BGR2GRAY)
edges = cv2.Canny(cv2.GaussianBlur(gray, (5, 5), 0), 35, 95)
nx = cv2.GaussianBlur(rng.standard_normal((h, w)).astype(np.float32), (0, 0), 12) * 22
ny = cv2.GaussianBlur(rng.standard_normal((h, w)).astype(np.float32), (0, 0), 12) * 22
gx, gy = np.meshgrid(np.arange(w, dtype=np.float32), np.arange(h, dtype=np.float32))
edges = cv2.remap(edges, gx + nx, gy + ny, cv2.INTER_LINEAR)
ink = cv2.GaussianBlur((edges > 60).astype(np.float32), (3, 3), 0) * 0.8
INK = np.array([52, 30, 58], np.float32)                  # warm dark plum, not black (BGR)
res = cel.astype(np.float32) * (1 - ink[..., None]) + INK * ink[..., None]
# 4. paper: fine grain plus soft fibres, and a faint warm tint
grain = cv2.GaussianBlur(rng.standard_normal((h, w)).astype(np.float32), (0, 0), 1.0) * 6
fibre = cv2.GaussianBlur(rng.standard_normal((h, w)).astype(np.float32), (0, 0), 5) * 5
res += (grain + fibre)[..., None]
res = res * 0.97 + np.array([228, 238, 250], np.float32) * 0.03
cv2.imwrite(out, np.clip(res, 0, 255).astype(np.uint8))
