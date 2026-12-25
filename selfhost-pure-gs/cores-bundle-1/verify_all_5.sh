#!/bin/sh
set -eu
DIR=$(CDPATH= cd -- "$(dirname -- "$0")" && pwd)
REPO=$(CDPATH= cd -- "$DIR/../.." && pwd)
GEN="$REPO/selfhost-pure-gs/gen"
COMP="$REPO/scripts/gs-selfhost-compile.sh"
SHA256_ELF="$REPO/selfhost-pure-gs/bin/gs_sha256.elf"

gs_hash() {
  out=$(env -i PATH="" "$SHA256_ELF" < "$1")
  set -- $out
  printf '%s' "$1"
}

check_one() {
  name="$1"
  geo="$2"
  gs="$DIR/src/${name}.gs"
  elf="$DIR/bin/${name}.elf"
  tmp="$DIR/.det_${name}.elf"
  interp=$(readelf -lW "$elf" 2>/dev/null | grep -c INTERP || true)
  dyn=$(readelf -d "$elf" 2>/dev/null | grep -c DYNAMIC || true)
  if [ "$interp" -ne 0 ] || [ "$dyn" -ne 0 ]; then
    echo "FAIL=$name ZERO_LIBC_INTERP=$interp DYN_SEC=$dyn"
    exit 1
  fi
  GS_SELFHOST_GEN_DIR="$GEN" "$COMP" "$gs" "$tmp" --ordinal -1 --regions 1 --scalars 0 --geo "$geo" --scalar-result >/dev/null
  h1=$(gs_hash "$elf")
  h2=$(gs_hash "$tmp")
  rm -f "$tmp"
  if [ "$h1" != "$h2" ]; then
    echo "FAIL=$name DET=false h1=$h1 h2=$h2"
    exit 1
  fi
  echo "OK=$name INTERP=0 DYN_SEC=0 DET=true SHA256=$h1"
}

check_one gs_pub_verify_core 20,0,0
check_one gs_frontend_verify_core 24,0,0
check_one gs_binary_store_core 16,0,0
check_one gs_machine_feedback_core 16,0,0
check_one gs_native_deployment_core 16,0,0

# Verify SHA256SUMS using pure-GS gs_sha256.elf
SUM_OK=0
SUM_TOTAL=0
while read -r exp rel || [ -n "${exp:-}" ]; do
  if [ -z "${exp:-}" ]; then continue; fi
  SUM_TOTAL=$((SUM_TOTAL + 1))
  got=$(gs_hash "$DIR/$rel")
  if [ "$got" != "$exp" ]; then
    echo "SHA256_FAIL=$rel exp=$exp got=$got"
    exit 1
  fi
  SUM_OK=$((SUM_OK + 1))
done < "$DIR/SHA256SUMS"

JS_COUNT=$(find "$DIR" -maxdepth 3 \( -name '*.js' -o -name '*.mjs' \) | wc -l)
BAK_COUNT=$(find "$DIR" -maxdepth 3 -name '*.mcpbackup.*' | wc -l)

echo "ELF64_COUNT=5/5 ZERO_LIBC=true DYN_SEC=0 DET=true"
echo "SHA256SUMS=${SUM_OK}/${SUM_TOTAL}_OK"
echo "JS_MJS_COUNT=$JS_COUNT MCPBACKUP_COUNT=$BAK_COUNT"
[ "$JS_COUNT" -eq 0 ] && [ "$BAK_COUNT" -eq 0 ]
