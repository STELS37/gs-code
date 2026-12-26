#!/usr/bin/env bash
set -euo pipefail

DIR="$(cd "$(dirname "$0")" && pwd)"
REPO_ROOT="$(cd "$DIR/../../.." && pwd)"
COMPILER="$REPO_ROOT/scripts/gs-selfhost-compile.sh"
ORACLE="$REPO_ROOT/examples/zero-libc/ops_policy_oracle_gs.elf"
SRC="$DIR/native_proof_record_preport.gs"
OUT="$DIR/native_proof_record_preport.elf"
TMP_A="$(mktemp /tmp/npr_build_a.XXXXXX.elf)"
TMP_B="$(mktemp /tmp/npr_build_b.XXXXXX.elf)"
TMP_IN="$(mktemp /tmp/npr_oracle_in.XXXXXX)"
trap 'rm -f "$TMP_A" "$TMP_B" "$TMP_IN"' EXIT

"$COMPILER" "$SRC" "$TMP_A" --regions 0 --scalars 8 --scalar-result
"$COMPILER" "$SRC" "$TMP_B" --regions 0 --scalars 8 --scalar-result

HASH_A="$(sha256sum "$TMP_A" | awk '{print $1}')"
HASH_B="$(sha256sum "$TMP_B" | awk '{print $1}')"
if [[ "$HASH_A" != "$HASH_B" ]]; then
  echo "DET=false HASH_A=$HASH_A HASH_B=$HASH_B" >&2
  exit 1
fi
cp "$TMP_A" "$OUT"
chmod +x "$OUT"

_p32() {
  local v="$1"
  printf "\\x$(printf '%02x' $(( v & 255 )))\\x$(printf '%02x' $(( (v >> 8) & 255 )))\\x$(printf '%02x' $(( (v >> 16) & 255 )))\\x$(printf '%02x' $(( (v >> 24) & 255 )))"
}

{
  _p32 5; _p32 0; _p32 0; _p32 0; _p32 0; _p32 0; _p32 0; _p32 0
  printf '\0%.0s' {1..232}
} > "$TMP_IN"
ELF_OUT="$(env -i PATH="" "$ORACLE" < "$TMP_IN" | od -An -v -N 8 -t d4 | tr -s ' ')"
echo "ORACLE_CHECK=$ELF_OUT"

(
  cd "$DIR"
  sha256sum native_proof_record_preport.gs native_proof_record_preport.elf build.sh verify_parity.py README.md > SHA256SUMS
  sha256sum -c SHA256SUMS
)

SIZE="$(stat -c %s "$OUT")"
echo "DET=true ELF_SIZE=$SIZE SHA256=$HASH_A"
