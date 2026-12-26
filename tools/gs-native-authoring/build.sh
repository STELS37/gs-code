#!/bin/sh
set -eu
DIR=$(CDPATH= cd -- "$(dirname -- "$0")" && pwd)
ROOT=$(CDPATH= cd -- "$DIR/../.." && pwd)
DRIVER="$ROOT/.gs-cache/cas/gs_driver_p3.elf"
[ -x "$DRIVER" ] || DRIVER="$ROOT/bootstrap/gs-seed.x86_64.elf"
"$DRIVER" \
  --det-compile "$DIR/gs_autofix.gs" "$DIR/gs_autofix.elf" \
  --cli --no-isolate --regions 0 --scalars 0
chmod 755 "$DIR/gs_autofix.elf"
