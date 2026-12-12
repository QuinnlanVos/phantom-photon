# ---- Frozen Light v2 art: snow block, slow-ice tile, aurora boost ring, blizzard mist, snow chunk
import numpy as np, os, sys
from PIL import Image, ImageDraw, ImageFilter
_OUT = globals().get('OUT') or (sys.argv[1] if len(sys.argv) > 1 else '../project/assets')
SS = 2
def _save(rgb, a, name):
    Image.fromarray(np.dstack([np.clip(rgb, 0, 1) * 255, np.clip(a, 0, 1) * 255]).astype(np.uint8), 'RGBA').save(os.path.join(_OUT, name))
def _blur(a, r): return np.asarray(Image.fromarray((np.clip(a, 0, 1) * 255).astype(np.uint8), 'L').filter(ImageFilter.GaussianBlur(r))).astype(np.float32) / 255
rs = np.random.RandomState(11)
# snow block: 48x48 world px tile (drawn at 2x), fluffy rounded square, bright white with blue-shadowed underside, frost cracks & sparkle highlights
S = 48 * SS; yy, xx = np.mgrid[0:S, 0:S].astype(np.float32)
def rrect(inset, rad):
    dx = np.maximum(np.abs(xx - S / 2) - (S / 2 - inset - rad), 0); dy = np.maximum(np.abs(yy - S / 2) - (S / 2 - inset - rad), 0)
    return np.hypot(dx, dy) - rad
d = rrect(3 * SS, 9 * SS)
# lumpy outline
lump = 1.2 * SS * (np.sin(xx / SS * 0.45) * np.sin(yy / SS * 0.3) + 0.6 * np.sin(xx / SS * 0.9 + 1.7))
a = np.clip(-(d + lump) / SS + 0.5, 0, 1)
v = yy / S
top = np.array([1.0, 1.0, 1.0]); bot = np.array([0.62, 0.78, 0.97])
rgb = top * (1 - v[..., None] ** 1.6) + bot * v[..., None] ** 1.6
# soft inner shading from the edge
edge = np.clip((d + lump) / (7 * SS) + 1, 0, 1)
rgb = rgb * (1 - 0.25 * edge[..., None]) + np.array([0.55, 0.72, 0.95]) * 0.25 * edge[..., None]
# puffy highlights: a few soft blobs
for cx, cy, r in ((14, 13, 8), (31, 17, 7), (22, 30, 9), (36, 33, 6)):
    b = np.exp(-((xx / SS - cx) ** 2 + (yy / SS - cy) ** 2) / (2 * r * r))
    rgb = rgb + (1 - rgb) * b[..., None] * 0.35
# frost cracks
cr = Image.new('L', (S, S), 0); dr = ImageDraw.Draw(cr)
for k in range(3):
    x0, y0 = rs.uniform(10, 38) * SS, rs.uniform(10, 38) * SS; pts = [(x0, y0)]
    ang = rs.uniform(0, 6.28)
    for s in range(4): ang += rs.uniform(-0.7, 0.7); pts.append((pts[-1][0] + np.cos(ang) * 6 * SS, pts[-1][1] + np.sin(ang) * 6 * SS))
    dr.line(pts, fill=255, width=SS)
cra = np.asarray(cr).astype(np.float32) / 255
rgb = rgb * (1 - 0.35 * cra[..., None]) + np.array([0.45, 0.66, 0.92]) * 0.35 * cra[..., None]
# sparkle highlights
for k in range(7):
    cx, cy = rs.uniform(8, 40) * SS, rs.uniform(8, 40) * SS
    sp = np.exp(-((xx - cx) ** 2 + (yy - cy) ** 2) / (2 * (1.1 * SS) ** 2))
    rgb = rgb + (1 - rgb) * sp[..., None] * 0.9
# outline: pale blue rim
rim = np.clip(1 - np.abs(d + lump) / (1.3 * SS), 0, 1) * a
rgb = rgb * (1 - 0.55 * rim[..., None]) + np.array([0.55, 0.75, 0.98]) * 0.55 * rim[..., None]
_save(rgb, a, 'snow_block.png')
# slow ice tile: translucent gleaming ice with diagonal shine streaks and a frosty rim
S = 48 * SS; yy, xx = np.mgrid[0:S, 0:S].astype(np.float32)
d = rrect(1.5 * SS, 5 * SS); a = np.clip(-d / SS + 0.5, 0, 1) * 0.62
rgb = np.ones((S, S, 3)) * np.array([0.55, 0.85, 1.0])
diag = (xx + yy) / SS
streak = np.clip(np.sin(diag * 0.55) ** 12, 0, 1) * 0.8 + np.clip(np.sin(diag * 0.23 + 2.0) ** 30, 0, 1)
rgb = rgb + (1 - rgb) * streak[..., None] * 0.8
a = np.clip(a + streak * 0.3 * (d < 0), 0, 1)
rim = np.clip(1 - np.abs(d) / (1.6 * SS), 0, 1)
rgb = rgb * (1 - rim[..., None]) + np.array([0.85, 0.97, 1.0]) * rim[..., None]; a = np.maximum(a, rim * 0.9)
_save(rgb, a, 'slow_ice.png')
# aurora boost: glowing ring with chevrons (white, tinted at runtime), additive
S = 64 * SS; yy, xx = np.mgrid[0:S, 0:S].astype(np.float32); c = S / 2
r = np.hypot(xx - c, yy - c) / SS
ring = np.exp(-((r - 25) / 2.2) ** 2) + 0.35 * np.exp(-((r - 25) / 7) ** 2)
img = Image.new('L', (S, S), 0); dr = ImageDraw.Draw(img)
for k, oy in enumerate((-7, 5)):
    dr.line([((20) * SS, (32 + oy + 7) * SS), ((32) * SS, (32 + oy - 5) * SS), ((44) * SS, (32 + oy + 7) * SS)], fill=255, width=int(3.2 * SS), joint='curve')
ch = np.asarray(img).astype(np.float32) / 255
inten = np.clip(ring + ch + _blur(ch, 3 * SS) * 0.8, 0, 1)
_save(np.ones((S, S, 3)), inten, 'aurora_boost.png')
# blizzard mist: big soft white puff
S = 256; yy, xx = np.mgrid[0:S, 0:S].astype(np.float32); c = S / 2
r = np.hypot(xx - c, yy - c) / c
a = np.clip(1 - r, 0, 1) ** 1.6
_save(np.ones((S, S, 3)), a, 'mist.png')
# snow chunk: small irregular lump
S = 20 * SS; yy, xx = np.mgrid[0:S, 0:S].astype(np.float32); c = S / 2
ang = np.arctan2(yy - c, xx - c); rr = np.hypot(xx - c, yy - c) / SS
a = np.clip((7.5 + 1.2 * np.sin(ang * 5) - rr) / 1.0 + 0.5, 0, 1)
_save(np.ones((S, S, 3)) * np.array([0.93, 0.97, 1.0]), a, 'snow_chunk.png')
