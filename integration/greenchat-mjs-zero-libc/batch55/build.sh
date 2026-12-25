#!/usr/bin/env bash
set -euo pipefail
DIR="$(cd "$(dirname "$0")" && pwd)"
ROOT="$(cd "$DIR/../../.." && pwd)"
BUILD_DIR="$(mktemp -d)"
trap 'rm -rf "$BUILD_DIR"' EXIT
NAME="gs_greenchat_mjs_unread"
"$ROOT/scripts/gs-selfhost-compile.sh" "$DIR/$NAME.gs" "$DIR/$NAME.elf" --cli --regions 0 --scalars 1 --scalar-result
"$ROOT/scripts/gs-selfhost-compile.sh" "$DIR/$NAME.gs" "$BUILD_DIR/${NAME}_repro.elf" --cli --regions 0 --scalars 1 --scalar-result
H1="$(sha256sum "$DIR/$NAME.elf" | awk '{print $1}')"
H2="$(sha256sum "$BUILD_DIR/${NAME}_repro.elf" | awk '{print $1}')"
if [[ "$H1" != "$H2" ]]; then echo "DET=false H1=$H1 H2=$H2" >&2; exit 1; fi
chmod 755 "$DIR/$NAME.elf"
echo "DET=true SHA256=$H1"
