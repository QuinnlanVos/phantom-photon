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

# sound effects: ship src/sfx/*.mp3 -> <html5>/sfx/, src/sfx.js -> <html5>/sfx.js, load it before the game code with a content-hash ?v= (the same hash busts the mp3 URLs)
import shutil
_here = os.path.dirname(os.path.abspath(__file__)); _sd = os.path.join(_here, 'sfx')
os.makedirs(os.path.join(_d, 'sfx'), exist_ok=True)
_sh = hashlib.md5(open(os.path.join(_here, 'sfx.js'), 'rb').read())
for _f in sorted(_g.glob(os.path.join(_sd, '*.mp3'))):
    shutil.copy(_f, os.path.join(_d, 'sfx', os.path.basename(_f))); _sh.update(open(_f, 'rb').read())
shutil.copy(os.path.join(_here, 'sfx.js'), os.path.join(_d, 'sfx.js'))
_sv = _sh.hexdigest()[:10]
s = open(p).read()
s = re.sub(r'\s*<script src="sfx\.js[^"]*"[^>]*></script>', '', s)
s = re.sub(r'(\s*)(<script src="code0\.js)', lambda m: '%s<script src="sfx.js?v=%s" crossorigin="anonymous"></script>%s%s' % (m.group(1), _sv, m.group(1), m.group(2)), s, count=1)
open(p, 'w').write(s)
print('sfx', len(os.listdir(os.path.join(_d, "sfx"))), 'files, v=' + _sv)

# iOS/WebKit has no screen.orientation.unlock(): the engine logs a console error about it on every start. A no-op shim keeps the console clean.
s = open(p).read()
if 'pp-orient-shim' not in s:
    s = s.replace('</head>', '<script id="pp-orient-shim">try{var o=window.screen&&window.screen.orientation;if(o&&typeof o.unlock!=="function")o.unlock=function(){};if(o&&typeof o.lock!=="function")o.lock=function(){return Promise.resolve()}}catch(e){}</script>\n</head>', 1)
    open(p, 'w').write(s)
