#!/bin/sh
set -eu
ROOT=$(CDPATH= cd -- "$(dirname -- "$0")/.." && pwd)
CAS_DIR="${GS_CAS_DIR:-$ROOT/.gs-cache/cas}"
SEED_DIR="${GS_SELFHOST_SEED_DIR:-$ROOT/bootstrap/stages}"
if [ ! -s "$SEED_DIR/native-record-instruction-atlas.s32" ]; then
  echo "GS_SELFHOST_BOOTSTRAP=FAIL (missing native-record-instruction-atlas.s32 in $SEED_DIR)" >&2
  exit 1
fi
if [ ! -s "$SEED_DIR/SHA256SUMS" ]; then
  echo "GS_SELFHOST_BOOTSTRAP=FAIL (missing SHA256SUMS in $SEED_DIR)" >&2
  exit 1
fi
if ! (cd "$SEED_DIR" && sha256sum -c SHA256SUMS >/dev/null 2>&1); then
  echo "GS_SELFHOST_BOOTSTRAP=FAIL (SHA256SUMS verification failed in $SEED_DIR)" >&2
  (cd "$SEED_DIR" && sha256sum -c SHA256SUMS) >&2 || true
  exit 1
fi
for _c in "$CAS_DIR/gs_driver_p3.elf" "$ROOT/bootstrap/stages/gs_driver_p3.elf" "$ROOT/bootstrap/gs-seed.x86_64.elf"; do
  [ -x "$_c" ] && exec "$_c" --bootstrap "$SEED_DIR"
done
echo "GS_SELFHOST_BOOTSTRAP=FAIL (no driver or seed found)" >&2
exit 1
