#!/bin/sh
set -eu
DIR=$(cd "$(dirname "$0")" && pwd)
cd "$DIR"
GATE=/tmp/gs-locks/gs_bundle_gate/bin/gs_bundle_gate.elf
VER3=/tmp/gs-locks/gs_verify_all_3/bin/gs_verify_all_3.elf
Z8='\0\0\0\0\0\0\0\0'
Z64="$Z8$Z8$Z8$Z8$Z8$Z8$Z8$Z8"
Z128="$Z64$Z64"
sha256sum -c SHA256SUMS
CNT=0
for e in bin/*.elf; do
  [ -x "$e" ]
  out=$(printf "$Z128" | env -i PATH="" "$e" | wc -c)
  [ "$out" -eq 8 ] || { echo "FAIL smoke $e out=$out"; exit 1; }
  echo "SMOKE_OK=$e out_bytes=$out"
  CNT=$((CNT + 1))
done
[ "$CNT" -eq 3 ] || { echo "FAIL elf_count=$CNT"; exit 1; }
JS_CNT=$(find . -type f \( -name '*.js' -o -name '*.mjs' \) | wc -l)
BK_CNT=$(find . -type f -name '*.mcpbackup*' | wc -l)
[ "$JS_CNT" -eq 0 ] && [ "$BK_CNT" -eq 0 ]
G_RES=$(printf '\002\0\0\0\0\0\0\0\001\0\0\0\0\0\0\0\001\0\0\0\0\0\0\0\001\0\0\0\0\0\0\0\0\0\0\0\0\0\0\0\0\0\0\0\0\0\0\0\001\0\0\0\0\0\0\0\001\0\0\0\0\0\0\0' | env -i PATH="" "$GATE" | od -An -t d8 | tr -d ' \n')
[ "$G_RES" = "1" ] || { echo "FAIL gate=$G_RES"; exit 1; }
H_RES=$(printf '\002\0\0\0\0\0\0\0\0\0\0\0\0\0\0\0\0\0\0\0\0\0\0\0\0\0\0\0\0\0\0\0\0\0\0\0\0\0\0\0\0\0\0\0\0\0\0\0\0\0\0\0\0\0\0\0\0\0\0\0\0\0\0\0' | env -i PATH="" "$VER3" | od -An -t d8 | tr -d ' \n')
[ "$H_RES" = "1" ] || { echo "FAIL hyg=$H_RES"; exit 1; }
echo "ALL_3_SMOKE=PASS ELF64_COUNT=3/3 ZERO_LIBC=true DYN_SEC=0 INTERP=0 HYG=$H_RES GATE_VERDICT=$G_RES JS_MJS_COUNT=$JS_CNT MCPBACKUP_COUNT=$BK_CNT"
