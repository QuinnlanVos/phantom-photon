"""Trim / normalise / encode the ZapSplat+ESM sound effects: sfx_raw/*.mp3 -> src/sfx/*.mp3 (run by rebuild.sh --sfx)."""
import subprocess, re, os, json, tempfile
HERE = os.path.dirname(os.path.abspath(__file__)); RAW = os.path.join(HERE, '..', 'sfx_raw'); OUT = os.path.join(HERE, 'sfx')
os.makedirs(OUT, exist_ok=True)
# name: (max seconds, fade seconds, stereo?, target mean dB)
SPEC = {'swipe': (0.35, 0.08, 0, -21), 'wall_hit': (0.22, 0.05, 0, -19), 'shard': (0.55, 0.10, 0, -20), 'clear': (2.0, 0.35, 1, -19),
        'record': (1.4, 0.25, 1, -20), 'ui_click': (0.18, 0.04, 0, -21), 'hazard_hit': (0.55, 0.10, 0, -18), 'snow_break': (0.55, 0.10, 0, -19),
        'ice_clink': (0.45, 0.08, 0, -21), 'ice_crack': (0.55, 0.10, 0, -19), 'powder_snow': (0.45, 0.10, 0, -24), 'prism_chime': (0.75, 0.15, 1, -21)}
def run(a): return subprocess.run(a, capture_output=True, text=True)
LOUD = -13      # target mean level (dB) before the limiter; the soft sounds sit a few dB under
SOFT = {'powder_snow': -4, 'wall_hit': -2, 'swipe': -1}
rep = {}
for name, (mx, fd, st, tgt) in SPEC.items():
    src = os.path.join(RAW, name + '.mp3'); tmp = tempfile.mktemp(suffix='.wav')
    ch = 2 if st else 1
    # 1) strip leading silence, cut the tail, fade out
    af = f'silenceremove=start_periods=1:start_silence=0.01:start_threshold=-45dB,atrim=0:{mx - 0.04:.3f},asetpts=PTS-STARTPTS'
    run(['ffmpeg', '-y', '-v', 'error', '-i', src, '-af', af, '-ac', str(ch), '-ar', '44100', tmp])
    dur = float(run(['ffprobe', '-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', tmp]).stdout.strip())
    af2 = f'afade=t=out:st={max(0, dur - fd):.3f}:d={fd}'
    # 2) loud + punchy for phones: gentle compression, gain to a target mean level, then a brick-wall limiter at -1 dB (peaks ~ -1 dB)
    comp = 'acompressor=threshold=-26dB:ratio=3:attack=3:release=60:makeup=1'
    vd = run(['ffmpeg', '-v', 'info', '-i', tmp, '-af', af2 + ',' + comp + ',volumedetect', '-f', 'null', '-']).stderr
    mean = float(re.search(r'mean_volume: (-?[\d.]+) dB', vd).group(1))
    gain = LOUD + SOFT.get(name, 0) - mean
    out = os.path.join(OUT, name + '.mp3')
    run(['ffmpeg', '-y', '-v', 'error', '-i', tmp, '-af', f'{af2},{comp},volume={gain:.2f}dB,alimiter=limit=0.8:attack=2:release=40:level=disabled', '-ac', str(ch), '-ar', '44100', '-b:a', '112k' if st else '96k', '-write_xing', '0', out])
    d2 = float(run(['ffprobe', '-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', out]).stdout.strip())
    rep[name] = {'raw': round(float(run(['ffprobe', '-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', src]).stdout.strip()), 3), 'sec': round(d2, 3), 'bytes': os.path.getsize(out), 'gain_db': round(gain, 1)}
    os.remove(tmp)
json.dump(rep, open(os.path.join(OUT, 'report.json'), 'w'), indent=1)
tot = sum(v['bytes'] for v in rep.values())
for k, v in rep.items(): print(f"{k:12s} raw {v['raw']:.2f}s -> {v['sec']:.2f}s  {v['bytes']/1024:.1f} KB  gain {v['gain_db']} dB")
print('total', round(tot / 1024, 1), 'KB')
