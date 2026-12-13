"""Post-export tweak: block browser pan/zoom/scroll gestures, dark page background, favicon."""
import sys, os
from PIL import Image
d = sys.argv[1]; p = d + '/index.html'; s = open(p).read()
tag = ('<style id="mobile-fix">html,body{margin:0;background:#04060f;overflow:hidden;position:fixed;inset:0}'
       'html,body,canvas{touch-action:none;-webkit-user-select:none;user-select:none;-webkit-touch-callout:none;overscroll-behavior:none;-webkit-tap-highlight-color:transparent}</style>')
if 'mobile-fix' not in s: s = s.replace('</head>', tag + '\n</head>', 1)
s = s.replace('<title>', '<meta name="theme-color" content="#04060f">\n<title>', 1) if 'theme-color' not in s else s
if 'rel="icon"' not in s: s = s.replace('</head>', '<link rel="icon" type="image/png" href="favicon.png">\n</head>', 1)

# cache-busting: version the game's own scripts by content hash so phones never run a stale build
import re, hashlib, glob as _g
_d = os.path.dirname(p); _h = hashlib.md5()
for _f in sorted(_g.glob(os.path.join(_d, 'code*.js'))) + [os.path.join(_d, 'data.js')]: _h.update(open(_f, 'rb').read())
_v = _h.hexdigest()[:10]
s = re.sub(r'src="((?:code\d+|data)\.js)(?:\?v=\w+)?"', lambda m: 'src="%s?v=%s"' % (m.group(1), _v), s)
open(p, 'w').write(s)
src = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'project', 'assets', 'orb.png')
bg = Image.new('RGBA', (128, 128), (4, 6, 15, 255)); o = Image.open(src).convert('RGBA')
bg.alpha_composite(o, ((128 - o.width) // 2, (128 - o.height) // 2)); bg.resize((64, 64), Image.LANCZOS).save(d + '/favicon.png')
print('patched', p)

# cache-busting for level wall art: phones may keep an old level_N.png cached; point each resource at level_N.png?v=<content hash>
_dp = os.path.join(_d, 'data.js')
if os.path.exists(_dp):
    _s = open(_dp).read()
    def _lv(m):
        _f = os.path.join(_d, m.group(1))
        if not os.path.exists(_f): return m.group(0)
        return '"file":"%s?v=%s"' % (m.group(1), hashlib.md5(open(_f, 'rb').read()).hexdigest()[:8])
    _s2 = re.sub(r'"file":"(level_\d+\.png)(?:\?v=\w+)?"', _lv, _s)
    if _s2 != _s: open(_dp, 'w').write(_s2)
    # script versions must follow the patched data.js
    _h = hashlib.md5()
    for _f in sorted(_g.glob(os.path.join(_d, 'code*.js'))) + [_dp]: _h.update(open(_f, 'rb').read())
    _v = _h.hexdigest()[:10]
    s = open(p).read()
    s = re.sub(r'src="((?:code\d+|data)\.js)(?:\?v=\w+)?"', lambda m: 'src="%s?v=%s"' % (m.group(1), _v), s)
    open(p, 'w').write(s)
