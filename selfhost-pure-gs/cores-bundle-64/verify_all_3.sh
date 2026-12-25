#!/bin/sh
set -eu
DIR=$(cd "$(dirname "$0")" && pwd)
cd "$DIR"

ELF_COUNT=0
ZERO_LIBC=true
TOTAL_INTERP=0
TOTAL_DYN=0
TOTAL_NEEDED=0

for elf in bin/gs_language_checkpoint_core.elf bin/native_raster_png_decode_core.elf bin/gs_context_membership_machine_core.elf; do
  [ -x "$elf" ] || { echo "MISSING_OR_NONEXEC=$elf"; exit 1; }
  I=$(readelf -l "$elf" | grep -c INTERP || true)
  D=$(readelf -S "$elf" | grep -c DYNAMIC || true)
  N=$(readelf -d "$elf" 2>/dev/null | grep -c NEEDED || true)
  TOTAL_INTERP=$((TOTAL_INTERP + I))
  TOTAL_DYN=$((TOTAL_DYN + D))
  TOTAL_NEEDED=$((TOTAL_NEEDED + N))
  if [ "$I" -ne 0 ] || [ "$D" -ne 0 ] || [ "$N" -ne 0 ]; then
    ZERO_LIBC=false
  fi
  OUT_LEN=$(dd if=/dev/zero bs=128 count=1 2>/dev/null | env -i PATH="" "./$elf" | wc -c)
  [ "$OUT_LEN" -eq 8 ] || { echo "SMOKE_FAIL=$elf out_len=$OUT_LEN"; exit 1; }
  echo "SMOKE_OK=$elf out_bytes=$OUT_LEN"
  ELF_COUNT=$((ELF_COUNT + 1))
done

echo "ELF64_COUNT=${ELF_COUNT}/3"
echo "ZERO_LIBC=$ZERO_LIBC INTERP=$TOTAL_INTERP DYN_SEC=$TOTAL_DYN NEEDED=$TOTAL_NEEDED"
[ "$ZERO_LIBC" = "true" ] || exit 1
[ "$ELF_COUNT" -eq 3 ] || exit 1

if [ -f SHA256SUMS ]; then
  sha256sum -c SHA256SUMS
fi

JS_MJS_COUNT=$(find "$DIR" -type f \( -name '*.js' -o -name '*.mjs' \) | wc -l)
MCPBACKUP_COUNT=$(find "$DIR" -type f -name '*.mcpbackup*' | wc -l)
echo "JS_MJS_COUNT=$JS_MJS_COUNT MCPBACKUP_COUNT=$MCPBACKUP_COUNT"
[ "$JS_MJS_COUNT" -eq 0 ] && [ "$MCPBACKUP_COUNT" -eq 0 ] || exit 1
echo "ALL_3_SMOKE=PASS"
