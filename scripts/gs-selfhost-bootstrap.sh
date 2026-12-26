#!/bin/sh
set -eu
ROOT=$(CDPATH= cd -- "$(dirname -- "$0")/.." && pwd)
CAS_DIR="${GS_CAS_DIR:-$ROOT/.gs-cache/cas}"
for _c in "$CAS_DIR/gs_driver_p3.elf" "$ROOT/bootstrap/stages/gs_driver_p3.elf" "$ROOT/bootstrap/gs-seed.x86_64.elf"; do
  [ -x "$_c" ] && exec "$_c" --bootstrap "${GS_SELFHOST_SEED_DIR:-$ROOT/bootstrap/stages}"
done
echo "GS_SELFHOST_BOOTSTRAP=FAIL (no driver or seed found)" >&2
exit 1
