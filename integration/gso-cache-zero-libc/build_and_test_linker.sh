#!/usr/bin/env bash
set -euo pipefail

DIR="$(cd "$(dirname "$0")" && pwd)"
REPO="$DIR/../.."
BUILD_TMP="$(mktemp -d /tmp/gso_linker_build.XXXXXX)"
trap 'rm -rf "$BUILD_TMP"' EXIT

cd "$REPO"
./scripts/gs-selfhost-compile.sh "$DIR/gs_gso_linker_core.gs" "$BUILD_TMP/b1.elf" --cli --no-isolate
./scripts/gs-selfhost-compile.sh "$DIR/gs_gso_linker_core.gs" "$BUILD_TMP/b2.elf" --cli --no-isolate

H1="$(sha256sum "$BUILD_TMP/b1.elf" | awk '{print $1}')"
H2="$(sha256sum "$BUILD_TMP/b2.elf" | awk '{print $1}')"
if [ "$H1" != "$H2" ]; then
  echo "DET=false ($H1 != $H2)"
  exit 1
fi
echo "DET=true"

cp "$BUILD_TMP/b1.elf" "$DIR/gs_gso_linker_core.elf"
chmod 0755 "$DIR/gs_gso_linker_core.elf"

INTERP="$(readelf -l "$DIR/gs_gso_linker_core.elf" | grep -c 'INTERP' || true)"
DYN_SEC="$(readelf -S "$DIR/gs_gso_linker_core.elf" | grep -c 'DYNAMIC' || true)"
NEEDED="$(readelf -d "$DIR/gs_gso_linker_core.elf" 2>/dev/null | grep -c 'NEEDED' || true)"
echo "INTERP=$INTERP DYN_SEC=$DYN_SEC NEEDED=$NEEDED"
if [ "$INTERP" != "0" ] || [ "$DYN_SEC" != "0" ] || [ "$NEEDED" != "0" ]; then
  exit 1
fi

env -i PATH="" "$DIR/gs_gso_test_runner.elf" --linker "$DIR/gs_gso_linker_core.elf" "$BUILD_TMP"
echo "LINKER_BUILD_OK"
