# HUD sound icons (speaker / speaker with an X). exec'd from gen_art.py, or run standalone: python3 gen_ic_sound.py ../project/assets
import os, sys
if 'glow_sprite' not in globals():
    import sys
    _src = open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'gen_art.py')).read().split('\n')
    exec('\n'.join(_src[:36]))          # helpers only (arr/blur/save_rgba/glow_sprite/radial)
    def icon(draw_fn, name, s=96):
        im = Image.new('L', (s * SS, s * SS), 0); d = ImageDraw.Draw(im); draw_fn(d, s * SS); a = arr(im)
        glow_sprite(np.clip(a + blur(a, 3 * SS) * 0.6, 0, 1), WHITE, name, white_core=a * 0.5)
def _speaker(d, s):
    c = s / 2
    d.polygon([(c - 24 * SS, c - 9 * SS), (c - 12 * SS, c - 9 * SS), (c + 2 * SS, c - 21 * SS), (c + 2 * SS, c + 21 * SS), (c - 12 * SS, c + 9 * SS), (c - 24 * SS, c + 9 * SS)], fill=255)
def ic_sound(d, s):
    c = s / 2; _speaker(d, s)
    for R in (11, 20): d.arc([c + 4 * SS - R * SS, c - R * SS, c + 4 * SS + R * SS, c + R * SS], -45, 45, fill=255, width=5 * SS)
def ic_mute(d, s):
    c = s / 2; _speaker(d, s)
    d.line([(c + 10 * SS, c - 11 * SS), (c + 28 * SS, c + 11 * SS)], fill=255, width=5 * SS); d.line([(c + 28 * SS, c - 11 * SS), (c + 10 * SS, c + 11 * SS)], fill=255, width=5 * SS)
icon(ic_sound, 'ic_sound.png'); icon(ic_mute, 'ic_mute.png')
