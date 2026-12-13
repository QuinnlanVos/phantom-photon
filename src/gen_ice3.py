# ---- Frozen Light v3 art: angled snow-capped mountain wedges (4 orientations), cracked glacial ice, broken crevasse, powder snow, snow puff, snow spray
import numpy as np, os, sys
from PIL import Image, ImageDraw, ImageFilter
_OUT = globals().get('OUT') or (sys.argv[1] if len(sys.argv) > 1 else '../project/assets')
SS = 2
def _save(rgb, a, name):
    Image.fromarray(np.dstack([np.clip(rgb, 0, 1) * 255, np.clip(a, 0, 1) * 255]).astype(np.uint8), 'RGBA').save(os.path.join(_OUT, name))
def _blur(a, r): return np.asarray(Image.fromarray((np.clip(a, 0, 1) * 255).astype(np.uint8), 'L').filter(ImageFilter.GaussianBlur(r))).astype(np.float32) / 255
_TRI = {'a': ((1, 0), (1, 1), (0, 1)), 'b': ((0, 0), (1, 1), (0, 1)), 'c': ((0, 0), (1, 0), (0, 1)), 'd': ((0, 0), (1, 0), (1, 1))}
S = 48 * SS
for ch, tri in _TRI.items():
    rs = np.random.RandomState(40 + ord(ch))
    im = Image.new('L', (S, S), 0); dr = ImageDraw.Draw(im)
    pts = [(u * (S - 1), v * (S - 1)) for u, v in tri]
    dr.polygon(pts, fill=255)
    m = np.asarray(im).astype(np.float32) / 255
    m = np.asarray(Image.fromarray((m * 255).astype(np.uint8)).filter(ImageFilter.MinFilter(3))).astype(np.float32) / 255
    yy, xx = np.mgrid[0:S, 0:S].astype(np.float32)
    # distance inside from edge
    inner = _blur(m, 0.1)
    er = np.asarray(Image.fromarray((m * 255).astype(np.uint8)).filter(ImageFilter.MinFilter(9))).astype(np.float32) / 255
    edge = np.clip(m - _blur(er, 1.2), 0, 1)
    # crystalline body: deep glacier blue with facet streaks
    v = yy / S
    body = np.array([0.10, 0.30, 0.55]) * (1 - v[..., None]) + np.array([0.05, 0.16, 0.36]) * v[..., None]
    facet = (((xx * 1.0 + yy * 0.6) % (26 * SS)) < 2.2 * SS).astype(np.float32) * 0.22 + (((xx * -0.7 + yy) % (34 * SS)) < 1.6 * SS).astype(np.float32) * 0.16
    body = body + np.array([0.45, 0.75, 1.0]) * facet[..., None]
    spark = (_blur((rs.rand(S, S) < 0.01).astype(np.float32), 0.9) * 4).clip(0, 1)
    body = body + (1 - body) * spark[..., None] * 0.7
    # diagonal face = the hypotenuse: the two triangle vertices on the diagonal are the ones not the right-angle corner
    # highlight band along the whole boundary, brighter and white-blue on the diagonal side
    rgb = body
    # snow cap: along the diagonal face, a thick bright snow band with lumpy edge
    diagimg = Image.new('L', (S, S), 0); dd = ImageDraw.Draw(diagimg)
    # hypotenuse endpoints: vertices of tri that are NOT the corner where two axis-aligned sides meet
    P = [(u, v) for u, v in tri]
    corner = None
    for p in P:
        others = [q for q in P if q != p]
        if all(q[0] == p[0] or q[1] == p[1] for q in others): corner = p
    hyp = [p for p in P if p != corner]
    dd.line([(hyp[0][0] * (S - 1), hyp[0][1] * (S - 1)), (hyp[1][0] * (S - 1), hyp[1][1] * (S - 1))], fill=255, width=int(9 * SS))
    db = np.asarray(diagimg).astype(np.float32) / 255
    lump = 0.5 + 0.5 * np.sin((xx + yy) / SS * 0.35) * np.sin((xx - yy) / SS * 0.21 + 1.0)
    snow = np.clip(_blur(db, 1.0) * 1.3 + lump * 0.12 - 0.08, 0, 1) * m
    snow = np.clip((snow - 0.35) * 3, 0, 1)
    rgb = rgb * (1 - snow[..., None]) + np.array([0.98, 0.995, 1.0]) * snow[..., None]
    # crisp bright rim on all edges, cyan-white
    rim = np.clip(edge * 1.4, 0, 1) * m
    rgb = rgb * (1 - rim[..., None]) + np.array([0.75, 0.95, 1.0]) * rim[..., None]
    # diagonal face outline: bright icy line exactly on the slope
    dl = Image.new('L', (S, S), 0); dl_ = ImageDraw.Draw(dl)
    dl_.line([(hyp[0][0] * (S - 1), hyp[0][1] * (S - 1)), (hyp[1][0] * (S - 1), hyp[1][1] * (S - 1))], fill=255, width=int(2.2 * SS))
    dla = np.asarray(dl).astype(np.float32) / 255 * _blur(m, 1.5).clip(0, 1)
    rgb = rgb * (1 - dla[..., None]) + np.array([0.85, 0.98, 1.0]) * dla[..., None]
    a = np.clip(m + _blur(m, 2.5) * 0.35, 0, 1)
    glow = _blur(m, 4 * SS) * 0.45 * (1 - m)
    a = np.maximum(a, glow)
    rgb = np.where(m[..., None] > 0.5, rgb, np.array([0.55, 0.85, 1.0]))
    _save(rgb, a, f'mountain_{ch}.png')

# cracked glacial ice: translucent glowing blue pane with spiderweb cracks
S = 48 * SS; yy, xx = np.mgrid[0:S, 0:S].astype(np.float32)
rs = np.random.RandomState(77)
def rrect(inset, rad, S):
    dx = np.maximum(np.abs(xx - S / 2) - (S / 2 - inset - rad), 0); dy = np.maximum(np.abs(yy - S / 2) - (S / 2 - inset - rad), 0)
    return np.hypot(dx, dy) - rad
d = rrect(1.5 * SS, 4 * SS, S); m = np.clip(-d / SS + 0.5, 0, 1)
rgb = np.ones((S, S, 3)) * np.array([0.30, 0.68, 0.95]); a = m * 0.55
streak = np.clip(np.sin((xx - yy) / SS * 0.35) ** 16, 0, 1)
rgb = rgb + (1 - rgb) * streak[..., None] * 0.5
cr = Image.new('L', (S, S), 0); dr = ImageDraw.Draw(cr)
cx0, cy0 = 24 * SS, 24 * SS
for k in range(9):
    ang = k * 2 * np.pi / 9 + rs.uniform(-0.2, 0.2); pts = [(cx0, cy0)]
    for s in range(3):
        ang += rs.uniform(-0.45, 0.45); L_ = rs.uniform(6, 10) * SS
        pts.append((pts[-1][0] + np.cos(ang) * L_, pts[-1][1] + np.sin(ang) * L_))
    dr.line(pts, fill=255, width=int(1.1 * SS))
    if k % 3 == 0:   # concentric ring segments between spokes
        pass
for rr in (8, 15):
    dr.ellipse([cx0 - rr * SS, cy0 - rr * SS * 0.9, cx0 + rr * SS, cy0 + rr * SS * 0.9], outline=200, width=SS)
cra = np.asarray(cr).astype(np.float32) / 255 * m
rgb = rgb * (1 - cra[..., None] * 0.15) + np.array([0.95, 1.0, 1.0]) * cra[..., None] * 0.95
a = np.clip(a + cra * 0.45, 0, 1)
rim = np.clip(1 - np.abs(d) / (1.5 * SS), 0, 1)
rgb = rgb * (1 - rim[..., None]) + np.array([0.7, 0.95, 1.0]) * rim[..., None]; a = np.maximum(a, rim * 0.95)
_save(rgb, a, 'cracked_ice.png')

# broken crevasse: gaping dark icy chasm with frosted rim, jagged inner edge, faint depth glow
d = rrect(1.0 * SS, 3 * SS, S); m = np.clip(-d / SS + 0.5, 0, 1)
jag = 2.0 * SS * np.sin(xx / SS * 0.5) * np.sin(yy / SS * 0.37 + 1) + 1.2 * SS * np.sin((xx + yy) / SS * 0.8)
innerd = d - 5 * SS + jag
hole = np.clip(-innerd / SS + 0.5, 0, 1)
depth = np.clip(-innerd / (16 * SS), 0, 1)
rgb = np.array([0.10, 0.20, 0.36]) * (1 - depth[..., None]) + np.array([0.005, 0.01, 0.03]) * depth[..., None]
# frosted rim band between outer edge and hole
band = np.clip(m - hole, 0, 1)
frost = np.array([0.80, 0.93, 1.0])
rgb = rgb * (1 - band[..., None]) + frost * band[..., None]
# icy cracks radiating outward on the rim
cr = Image.new('L', (S, S), 0); dr = ImageDraw.Draw(cr)
for k in range(10):
    ang = rs.uniform(0, 6.28); r0 = rs.uniform(15, 18) * SS
    dr.line([(24 * SS + np.cos(ang) * r0, 24 * SS + np.sin(ang) * r0), (24 * SS + np.cos(ang + 0.2) * 24 * SS, 24 * SS + np.sin(ang + 0.2) * 24 * SS)], fill=160, width=SS)
cra = np.asarray(cr).astype(np.float32) / 255 * band
rgb = rgb * (1 - cra[..., None] * 0.5)
# inner lip highlight
lip = np.clip(1 - np.abs(innerd) / (1.2 * SS), 0, 1)
rgb = rgb * (1 - lip[..., None] * 0.6) + np.array([0.55, 0.85, 1.0]) * lip[..., None] * 0.6
a = m * 0.97
_save(rgb, a, 'crevasse.png')

# powder snow patch: soft packed snow field with lumpy drifts, tileable-ish
S = 48 * SS; yy, xx = np.mgrid[0:S, 0:S].astype(np.float32)
rs = np.random.RandomState(5)
n = _blur(rs.rand(S, S).astype(np.float32), 4 * SS); n = (n - n.min()) / (n.max() - n.min() + 1e-6)
rgb = np.array([0.62, 0.80, 0.98]) * (1 - n[..., None]) + np.array([0.86, 0.93, 1.0]) * n[..., None]
sp = (_blur((rs.rand(S, S) < 0.02).astype(np.float32), 0.8) * 3).clip(0, 1)
rgb = rgb + (1 - rgb) * sp[..., None]
a = np.full((S, S), 0.16)
_save(rgb, a, 'powder.png')

# snow puff: soft billowy cloud for the spray wake
S = 96; yy, xx = np.mgrid[0:S, 0:S].astype(np.float32); c = S / 2
rs = np.random.RandomState(9)
a = np.zeros((S, S))
for k in range(7):
    ox, oy, r = rs.uniform(-16, 16), rs.uniform(-16, 16), rs.uniform(16, 26)
    a = np.maximum(a, np.clip(1 - np.hypot(xx - c - ox, yy - c - oy) / r, 0, 1) ** 1.3)
a = _blur(a, 2.0)
_save(np.ones((S, S, 3)), a, 'snow_puff.png')

# snow spray: small bright flake cluster
S = 24 * SS; yy, xx = np.mgrid[0:S, 0:S].astype(np.float32); c = S / 2
ang = np.arctan2(yy - c, xx - c); rr = np.hypot(xx - c, yy - c) / SS
star = 6.5 + 2.2 * np.cos(ang * 6)
a = np.clip((star - rr) / 1.0 + 0.5, 0, 1)
_save(np.ones((S, S, 3)), a, 'snow_spray.png')
print('ice3 art ok')
