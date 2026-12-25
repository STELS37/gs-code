#!/usr/bin/env bash
set -euo pipefail

DIR="$(cd "$(dirname "$0")" && pwd)"
ROOT="$(cd "$DIR/../../.." && pwd)"
SRC="$DIR/gs_greenchat_pow.gs"
OUT="$DIR/gs_greenchat_pow.elf"
BUILD_DIR="$(mktemp -d)"
trap 'rm -rf "$BUILD_DIR"' EXIT

"$ROOT/scripts/gs-selfhost-compile.sh" "$SRC" "$BUILD_DIR/a.elf" --cli --regions 0 --scalars 1 --scalar-result
"$ROOT/scripts/gs-selfhost-compile.sh" "$SRC" "$BUILD_DIR/b.elf" --cli --regions 0 --scalars 1 --scalar-result

H1="$(sha256sum "$BUILD_DIR/a.elf" | awk '{print $1}')"
H2="$(sha256sum "$BUILD_DIR/b.elf" | awk '{print $1}')"
if [[ "$H1" != "$H2" ]]; then
  echo "DET=false H1=$H1 H2=$H2" >&2
  exit 1
fi
cp -f "$BUILD_DIR/a.elf" "$OUT"
chmod 755 "$OUT"
rm -rf "$DIR/.gs-cache"
echo "DET=true SHA256=$H1"
(
  cd "$DIR"
  sha256sum build.sh gs_greenchat_pow.gs gs_greenchat_pow.elf > SHA256SUMS
)
