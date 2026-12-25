#!/usr/bin/env bash
set -euo pipefail

DIR="$(cd "$(dirname "$0")" && pwd)"
ROOT="$(cd "$DIR/../../.." && pwd)"
SRC="$DIR/greenchat_suite_gate.gs"
OUT="$DIR/greenchat_suite_gate.elf"
REPRO="$(mktemp)"
trap 'rm -f "$REPRO"' EXIT

"$ROOT/scripts/gs-selfhost-compile.sh" "$SRC" "$OUT" --cli --no-isolate
"$ROOT/scripts/gs-selfhost-compile.sh" "$SRC" "$REPRO" --cli --no-isolate

H1="$(sha256sum "$OUT" | awk '{print $1}')"
H2="$(sha256sum "$REPRO" | awk '{print $1}')"
if [[ "$H1" != "$H2" ]]; then
  echo "DET=false H1=$H1 H2=$H2" >&2
  exit 1
fi
chmod 755 "$OUT"
echo "DET=true SHA256=$H1"
