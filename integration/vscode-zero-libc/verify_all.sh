#!/usr/bin/env bash
set -euo pipefail
DIR="$(cd "$(dirname "$0")" && pwd)"
cd "$DIR"

echo "=== SHA256SUMS ==="
sha256sum -c SHA256SUMS

echo "=== FORBIDDEN FILE CHECK ==="
JS_MJS_COUNT="$(find . -maxdepth 2 \( -name '*.js' -o -name '*.mjs' \) | wc -l)"
MCPBACKUP_COUNT="$(find . -maxdepth 2 -name '*.mcpbackup*' | wc -l)"
echo "JS_MJS_COUNT=$JS_MJS_COUNT"
echo "MCPBACKUP_COUNT=$MCPBACKUP_COUNT"
if [ "$JS_MJS_COUNT" -ne 0 ] || [ "$MCPBACKUP_COUNT" -ne 0 ]; then
  echo "FAIL: forbidden files present" >&2
  exit 1
fi

echo "=== ZERO-LIBC ELF64 AUDIT & SELFTESTS ==="
for bin in gs_vscode_view_guard.elf gs_vscode_translation_gate.elf gs_vscode_host_contract.elf; do
  interp="$(readelf -l "$bin" | grep -c INTERP || true)"
  dyn="$(readelf -S "$bin" | grep -c DYNAMIC || true)"
  needed="$(readelf -d "$bin" | grep -c NEEDED || true)"
  echo "$bin: INTERP=$interp DYNAMIC=$dyn NEEDED=$needed"
  if [ "$interp" -ne 0 ] || [ "$dyn" -ne 0 ] || [ "$needed" -ne 0 ]; then
    echo "FAIL: $bin is not static zero-libc" >&2
    exit 1
  fi
  env -i PATH='' "./$bin" --selftest
done

echo "=== PARITY SUITES ==="
python3 -B verify_parity.py
python3 -B verify_translation_gate.py
python3 -B verify_host_contract.py

echo "VSCODE_ZERO_LIBC_ALL_PASS=3/3_ELFS_76/76_PARITY"
