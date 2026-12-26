#!/bin/sh
set -eu
DIR=$(CDPATH= cd -- "$(dirname -- "$0")" && pwd)
ROOT=$(CDPATH= cd -- "$DIR/../.." && pwd)
"$ROOT/selfhost-pure-gs/bin/gs_driver_p3.elf" \
  --det-compile "$DIR/gs_autofix.gs" "$DIR/gs_autofix.elf" \
  --cli --no-isolate --regions 0 --scalars 0
chmod 755 "$DIR/gs_autofix.elf"
