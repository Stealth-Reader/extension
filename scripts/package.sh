#!/bin/zsh
# Đóng gói extension để upload lên Chrome Web Store: dist/stealth-reader-<version>.zip
set -euo pipefail
cd "$(dirname "$0")/.."

# Kiểm tra manifest + mọi file được tham chiếu đều tồn tại.
python3 - <<'PY'
import json, os, sys
m = json.load(open('manifest.json'))
refs = [m['background']['service_worker'], m['action']['default_popup'], *m['icons'].values(), *m['action']['default_icon'].values()]
for cs in m['content_scripts']: refs += cs['js']
bad = [r for r in refs if not os.path.exists(r)]
if bad: sys.exit(f'Thiếu file: {bad}')
if not os.path.exists(f"_locales/{m['default_locale']}/messages.json"): sys.exit('Thiếu default_locale')
for l in os.listdir('_locales'):
    d = json.load(open(f'_locales/{l}/messages.json'))
    if len(d['extDescription']['message']) > 132: sys.exit(f'Description {l} > 132 ký tự')
print('manifest OK, version', m['version'])
PY

VERSION=$(python3 -c "import json;print(json.load(open('manifest.json'))['version'])")
mkdir -p dist
OUT="dist/stealth-reader-$VERSION.zip"
rm -f "$OUT"
zip -r -X "$OUT" manifest.json background.js _locales content icons lib popup \
  -x '*.DS_Store' >/dev/null
echo "Đã tạo $OUT"
unzip -l "$OUT"
