#!/bin/sh
set -eu

DIR=$(CDPATH= cd -- "$(dirname -- "$0")" && pwd)
ROOT=$(CDPATH= cd -- "$DIR/../.." && pwd)
SRC="$DIR/gs_verify_suite_contract_gate.gs"
OUT="$DIR/gs_verify_suite_contract_gate.elf"

cd "$ROOT"
GS_SELFHOST_GEN_DIR="$ROOT/selfhost-pure-gs/gen" \
  sh "$ROOT/scripts/gs-selfhost-compile.sh" "$SRC" "$OUT" \
  --ordinal -1 --regions 0 --scalars 16 --bool-mask 0 --scalar-result
chmod 0755 "$OUT"

if command -v readelf >/dev/null 2>&1; then
  READELF_OUT=$(readelf -l -d "$OUT" 2>&1)
  INTERP_CNT=$(printf '%s\n' "$READELF_OUT" | grep -c 'INTERP' || true)
  DYN_CNT=$(printf '%s\n' "$READELF_OUT" | grep -c 'DYNAMIC' || true)
  NEEDED_CNT=$(printf '%s\n' "$READELF_OUT" | grep -c '(NEEDED)' || true)
  echo "VERIFY_SUITE_ELF_CHECK INTERP=$INTERP_CNT DYN_SEC=$DYN_CNT NEEDED=$NEEDED_CNT"
  test "$INTERP_CNT" -eq 0
  test "$DYN_CNT" -eq 0
  test "$NEEDED_CNT" -eq 0
fi

cd "$DIR"
sha256sum gs_verify_suite_contract_gate.gs gs_verify_suite_contract_gate.elf build.sh verify_suite.sh > "$DIR/SHA256SUMS"
echo "VERIFY_SUITE_BUILD_OK size=$(wc -c < "$OUT")"
