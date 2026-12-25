#!/bin/sh
set -eu

DIR="$(CDPATH= cd -- "$(dirname -- "$0")" && pwd)"
ROOT="${GS_CODE_ROOT:-$(CDPATH= cd -- "$DIR/../.." && pwd)}"
GS="$ROOT/scripts/gs"
OUT="$DIR/std-service-pilot.elf"

"$GS" build "$DIR/main.gs" "$OUT" --regions 0 --scalars 2 --scalar-result
echo "STD_SERVICE_PILOT_BUILD=OK elf=$OUT bytes=$(wc -c < "$OUT")"
