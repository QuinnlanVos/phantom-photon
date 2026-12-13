#!/bin/bash
# Regenerate art + project, check levels, export HTML5.  Usage: src/rebuild.sh [--art]
set -e
cd "$(dirname "$0")"
node solve.js > /dev/null || { echo "level check failed"; node solve.js; exit 1; }
if [ "$1" == "--art" ]; then python3 gen_art.py ../project/assets; fi
# re-render level images whose level definition / theme changed (hash guard), or whose size no longer matches the grid
PP_STALE=1 python3 gen_art.py ../project/assets
python3 build_project.py
[ -d /workspace/tools/gdexp/node_modules ] || (cd /workspace/tools/gdexp && npm ci >/dev/null 2>&1)   # box rebuilt? reinstall the exporter
rm -rf ../html5
(cd /workspace/tools/gdexp && npx gdexport -p /workspace/phantom-photon/project/game.json -o /workspace/phantom-photon/html5 -v v5.6.285 >/dev/null)
python3 patch_html.py ../html5      # also ships src/sfx.js + src/sfx/*.mp3 (python3 make_sfx.py rebuilds the mp3s from ../sfx_raw)
echo built
