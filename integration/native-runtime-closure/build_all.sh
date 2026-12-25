#!/usr/bin/env bash
set -euo pipefail
ROOT="$(cd "$(dirname "$0")" && pwd)"
REPO_ROOT="$(cd "$ROOT/../.." && pwd)"
COMPILE="$REPO_ROOT/scripts/gs-selfhost-compile.sh"
BUILD_DIR="$(mktemp -d)"
trap 'rm -rf "$BUILD_DIR"' EXIT

find "$ROOT" -name '*.mcpbackup.*' -delete
if [[ ! -f "$ROOT/src/gs_nr_table.h" ]]; then
  echo "MISSING src/gs_nr_table.h (run offline generator manually)" >&2
  exit 1
fi

for SPEC in "src:gs_native_runtime_closure" "gate:gs_native_runtime_closure_gate"; do
  SUB="${SPEC%%:*}"
  NAME="${SPEC##*:}"
  DIR="$ROOT/$SUB"
  "$COMPILE" "$DIR/$NAME.gs" "$DIR/$NAME.elf" --cli --regions 0 --scalars 1 --scalar-result
  "$COMPILE" "$DIR/$NAME.gs" "$BUILD_DIR/${NAME}_repro.elf" --cli --regions 0 --scalars 1 --scalar-result
  H1="$(sha256sum "$DIR/$NAME.elf" | awk '{print $1}')"
  H2="$(sha256sum "$BUILD_DIR/${NAME}_repro.elf" | awk '{print $1}')"
  if [[ "$H1" != "$H2" ]]; then echo "DET=false $NAME" >&2; exit 1; fi
  chmod 755 "$DIR/$NAME.elf"
  INTERP="$(readelf -l "$DIR/$NAME.elf" | grep -c INTERP || true)"
  DYN="$(readelf -S "$DIR/$NAME.elf" | grep -c DYNAMIC || true)"
  NEEDED="$(readelf -d "$DIR/$NAME.elf" 2>/dev/null | grep -c NEEDED || true)"
  SZ="$(stat -c %s "$DIR/$NAME.elf")"
  echo "BUILT $SUB/$NAME.elf bytes=$SZ sha8=${H1:0:8} DET=true INTERP=$INTERP DYN_SEC=$DYN NEEDED=$NEEDED"
done
