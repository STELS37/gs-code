#!/bin/sh
set -eu
DIR=$(cd "$(dirname "$0")" && pwd)
cd "$DIR"

BUNDLE_GATE=/tmp/gs-locks/gs_bundle_gate/bin/gs_bundle_gate.elf
VERIFY_ALL_3=/tmp/gs-locks/gs_verify_all_3/bin/gs_verify_all_3.elf

pack8() {
  for v in "$@"; do
    n="$v"
    i=0
    while [ "$i" -lt 8 ]; do
      b=$(( n & 255 ))
      printf "\\$(printf '%03o' "$b")"
      n=$(( n >> 8 ))
      i=$(( i + 1 ))
    done
  done
}

run_gate() {
  elf="$1"; shift
  raw=$(pack8 "$@" | env -i PATH="" "$elf" | od -An -td8 | tr -d ' \n')
  printf '%s' "$raw"
}

ELF_COUNT=0
ZERO_LIBC=true
TOTAL_INTERP=0
TOTAL_DYN=0
TOTAL_NEEDED=0
HARDENING_OK=1
SMOKE_OK_CNT=0
OUT_LEN_OK=1
V_IDX=0
V1=0; V2=0; V3=0

for elf in bin/gs_typescript_fragments_core.elf bin/native_machine_linux_domain_core.elf bin/gs_coverage_catalog_core.elf; do
  V_IDX=$((V_IDX + 1))
  [ -x "$elf" ] && EXEC_FLAG=1 || EXEC_FLAG=0
  [ "$EXEC_FLAG" -eq 1 ] || { echo "MISSING_OR_NONEXEC=$elf"; exit 1; }
  SZ=$(stat -c '%s' "$elf")
  I=$(readelf -l "$elf" | grep -c INTERP || true)
  D=$(readelf -S "$elf" | grep -c DYNAMIC || true)
  N=$(readelf -d "$elf" 2>/dev/null | grep -c NEEDED || true)
  E_TYPE=$(readelf -h "$elf" | awk '/Type:/ {print ($2=="EXEC" ? 2 : 0)}')
  TOTAL_INTERP=$((TOTAL_INTERP + I))
  TOTAL_DYN=$((TOTAL_DYN + D))
  TOTAL_NEEDED=$((TOTAL_NEEDED + N))
  ZL=1
  if [ "$I" -ne 0 ] || [ "$D" -ne 0 ] || [ "$N" -ne 0 ]; then
    ZERO_LIBC=false
    ZL=0
  fi
  if dd if=/dev/zero bs=128 count=1 2>/dev/null | env -i PATH="" "./$elf" > /dev/null 2>&1; then
    SMOKE_RC=0
  else
    SMOKE_RC=1
  fi
  OUT_LEN=$(dd if=/dev/zero bs=128 count=1 2>/dev/null | env -i PATH="" "./$elf" | wc -c)
  [ "$OUT_LEN" -eq 8 ] || OUT_LEN_OK=0
  [ "$SMOKE_RC" -eq 0 ] && [ "$OUT_LEN" -eq 8 ] && SMOKE_OK_CNT=$((SMOKE_OK_CNT + 1))
  GH=$(run_gate "$BUNDLE_GATE" 0 "$E_TYPE" "$I" "$D" "$N" "$SZ" 1 "$EXEC_FLAG")
  [ "$GH" = "1" ] || HARDENING_OK=0
  SV=$(run_gate "$VERIFY_ALL_3" 0 1 "$ZL" "$D" "$I" "$SMOKE_RC" "$SZ" 16777216)
  [ "$V_IDX" -eq 1 ] && V1="$SV"
  [ "$V_IDX" -eq 2 ] && V2="$SV"
  [ "$V_IDX" -eq 3 ] && V3="$SV"
  echo "SMOKE_OK=$elf size=$SZ out_bytes=$OUT_LEN GH=$GH SV=$SV"
  ELF_COUNT=$((ELF_COUNT + 1))
done

SHA_OK=0
SHA_TOTAL=0
if [ -f SHA256SUMS ]; then
  SHA_TOTAL=$(wc -l < SHA256SUMS | tr -d ' ')
  if sha256sum -c SHA256SUMS; then
    SHA_OK="$SHA_TOTAL"
    SHA_PASS=1
  else
    SHA_PASS=0
  fi
else
  SHA_PASS=0
fi

JS_MJS_COUNT=$(find "$DIR" -type f \( -name '*.js' -o -name '*.mjs' \) | wc -l)
MCPBACKUP_COUNT=$(find "$DIR" -type f -name '*.mcpbackup*' | wc -l)

SA=$(run_gate "$BUNDLE_GATE" 1 "$ELF_COUNT" 3 "$SMOKE_OK_CNT" "$TOTAL_INTERP" "$TOTAL_DYN" "$TOTAL_NEEDED" "$OUT_LEN_OK")
HYG=$(run_gate "$VERIFY_ALL_3" 2 "$JS_MJS_COUNT" "$MCPBACKUP_COUNT" 0 0 0 0 0)
ALL3=$(run_gate "$VERIFY_ALL_3" 1 "$V1" "$V2" "$V3" "$SHA_OK" "$SHA_TOTAL" 0 0)
GATE_VERDICT=$(run_gate "$BUNDLE_GATE" 2 "$HARDENING_OK" "$SA" "$SHA_PASS" "$JS_MJS_COUNT" "$MCPBACKUP_COUNT" 1 1)

echo "ELF64_COUNT=${ELF_COUNT}/3"
echo "ZERO_LIBC=$ZERO_LIBC INTERP=$TOTAL_INTERP DYN_SEC=$TOTAL_DYN NEEDED=$TOTAL_NEEDED"
echo "JS_MJS_COUNT=$JS_MJS_COUNT MCPBACKUP_COUNT=$MCPBACKUP_COUNT"
echo "HARDENING_OK=$HARDENING_OK SMOKE_AGG=$SA HYG=$HYG ALL3=$ALL3 GATE_VERDICT=$GATE_VERDICT"
[ "$HYG" = "1" ] && [ "$ALL3" = "1" ] && [ "$GATE_VERDICT" = "1" ] || exit 1
echo "ALL_3_SMOKE=PASS"
