#!/usr/bin/env bash
#
# Local end-to-end check for the Python package.
# Not used by CI (the release workflow repeats these steps explicitly).
#
#   ./python/build-check.sh
#
# It builds the Node bundle, copies it into the Python package, installs
# the package in editable mode (preferring uv) and runs a real fixture
# through the bridge.

set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT"

echo "[build-check] building JS bundle"
node tools/build.mjs

echo "[build-check] copying dist assets"
mkdir -p python/src/shopdom/_dist
cp -f dist/shopdom.node.cjs dist/shopdom.iife.js python/src/shopdom/_dist/

VENV="$ROOT/python/.venv"
# Keep uv's cache inside the workspace so the script also works in
# sandboxed environments where the user cache directory is read-only.
export UV_CACHE_DIR="${UV_CACHE_DIR:-$ROOT/.uv-cache}"

if command -v uv >/dev/null 2>&1; then
  echo "[build-check] installing with uv into $VENV"
  if [ ! -x "$VENV/bin/python" ]; then
    uv venv --python "$(command -v python3)" "$VENV"
  fi
  VIRTUAL_ENV="$VENV" uv pip install -e "$ROOT/python"
else
  echo "[build-check] uv not found, falling back to python venv"
  if [ ! -x "$VENV/bin/python" ]; then
    python3 -m venv "$VENV"
  fi
  "$VENV/bin/python" -m pip install -e "$ROOT/python"
fi

echo "[build-check] running import and parser smoke tests"
"$VENV/bin/python" - <<'PY'
from pathlib import Path

import shopdom

assert shopdom.VERSION == "0.1.0", shopdom.VERSION
assert shopdom.__version__ == shopdom.VERSION
assert shopdom.is_available(), "node or bundled dist missing"

html = Path("tests/fixtures/test_detail.html").read_text(encoding="utf-8")
platform = shopdom.detect_platform(html)
assert platform == "alibaba", platform

detail = shopdom.parse_detail(html)
assert detail is not None, "parse_detail returned None"
assert detail.get("title"), "parsed title is empty"
assert detail.get("price_min") is not None

safe = shopdom.parse_detail_safe(html)
assert isinstance(safe, dict) and safe.get("detail"), safe

search_html = Path("tests/fixtures/test_search.html").read_text(encoding="utf-8")
rows = shopdom.parse_search(search_html)
assert isinstance(rows, list) and rows, "parse_search returned no rows"

print(
    f"[build-check] ok: version={shopdom.VERSION} "
    f"platform={platform} title={detail['title'][:24]!r} rows={len(rows)}"
)
PY
