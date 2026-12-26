#!/usr/bin/env bash
set -euo pipefail

DIR="$(cd "$(dirname "$0")" && pwd)"
ROOT="$(cd "$DIR/../.." && pwd)"
GATE="$DIR/gs_arena_dedup_gate.elf"
SCANNER="$DIR/gs_arena_dedup_scanner.elf"
BUILD_TMP="$(mktemp -d /tmp/agentic_arena_suite_build.XXXXXX)"
trap 'rm -rf "$BUILD_TMP"' EXIT

"$ROOT/scripts/gs-selfhost-compile.sh" "$DIR/gs_arena_suite_gate.gs" "$BUILD_TMP/g1.elf" --cli --no-isolate >/dev/null
"$ROOT/scripts/gs-selfhost-compile.sh" "$DIR/gs_arena_suite_gate.gs" "$BUILD_TMP/g2.elf" --cli --no-isolate >/dev/null

H1="$(sha256sum "$BUILD_TMP/g1.elf" | awk '{print $1}')"
H2="$(sha256sum "$BUILD_TMP/g2.elf" | awk '{print $1}')"
if [ "$H1" != "$H2" ]; then
  echo "DET=false ($H1 != $H2)"
  exit 1
fi
echo "DET=true"

cp "$BUILD_TMP/g1.elf" "$DIR/gs_arena_suite_gate.elf"
chmod 0755 "$DIR/gs_arena_suite_gate.elf"

INTERP="$(readelf -l "$DIR/gs_arena_suite_gate.elf" | grep -c 'INTERP' || true)"
DYN_SEC="$(readelf -S "$DIR/gs_arena_suite_gate.elf" | grep -c 'DYNAMIC' || true)"
NEEDED="$(readelf -d "$DIR/gs_arena_suite_gate.elf" 2>/dev/null | grep -c 'NEEDED' || true)"
echo "INTERP=$INTERP DYN_SEC=$DYN_SEC NEEDED=$NEEDED"
if [ "$INTERP" != "0" ] || [ "$DYN_SEC" != "0" ] || [ "$NEEDED" != "0" ]; then
  exit 1
fi

env -i PATH="" "$DIR/gs_arena_suite_gate.elf" verify-pins "$GATE" "$SCANNER"
ls -la "$DIR/gs_arena_suite_gate.elf"
sha256sum "$DIR/gs_arena_suite_gate.elf"
