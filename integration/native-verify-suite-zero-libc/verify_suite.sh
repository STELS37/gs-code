#!/bin/sh
set -eu

DIR=$(CDPATH= cd -- "$(dirname -- "$0")" && pwd)
ROOT=$(CDPATH= cd -- "$DIR/../.." && pwd)
GATE="$DIR/gs_verify_suite_contract_gate.elf"
ZLG="$ROOT/scripts/zero-libc-generators"
GEN_DIR="${GS_SELFHOST_GEN_DIR:-$ROOT/selfhost-pure-gs/gen}"
PACK_BIN="$ROOT/selfhost-pure-gs/bin/gs_pack_le.elf"
UNPACK_BIN="$ROOT/selfhost-pure-gs/bin/gs_od_read.elf"
ENV_BIN="$ROOT/selfhost-pure-gs/bin/gs_env_exec.elf"

test -x "$GATE"
test -x "$PACK_BIN"
test -x "$UNPACK_BIN"
test -x "$ENV_BIN"

(cd "$DIR" && sha256sum -c SHA256SUMS >/dev/null)

# 1. Verify release gate + gen stack zero-libc ELF64 binaries
"$ENV_BIN" "$ZLG/gs_verify_release_gate.elf" --root "$ROOT" >/dev/null
"$ENV_BIN" "$ZLG/gs_verify_gen_stack.elf" --root "$ROOT" --gen-dir "$GEN_DIR" >/dev/null
"$ENV_BIN" "$ZLG/gs_verify_selfhost_smoke.elf" --check-elf64 "$ZLG/gs_verify_selfhost_smoke.elf" >/dev/null
if [ "${GS_RUN_SMOKE:-0}" = "1" ]; then
  "$ENV_BIN" "$ZLG/gs_verify_selfhost_smoke.elf" --root "$ROOT" --gen-dir "$GEN_DIR" >/dev/null
fi

# 2. Measure S1..S5 total bytes and verify zero dynamic deps on canonical gen stack
S1_S5_BYTES=0
S1_S5_COUNT=0
INTERP_TOT=0
DYN_TOT=0
NEEDED_TOT=0
for _elf in \
  native-source-inventory-builder-linux.elf \
  native-source-inventory-resolver-linux.elf \
  native-record-projector-linux.elf \
  native-record-emitter-linux.elf \
  native-record-elf-linker-linux.elf; do
  _p="$GEN_DIR/$_elf"
  test -x "$_p"
  _sz=$(wc -c < "$_p" | tr -d ' ')
  S1_S5_BYTES=$((S1_S5_BYTES + _sz))
  S1_S5_COUNT=$((S1_S5_COUNT + 1))
  if command -v readelf >/dev/null 2>&1; then
    _re=$(readelf -l -d "$_p" 2>&1)
    INTERP_TOT=$((INTERP_TOT + $(printf '%s\n' "$_re" | grep -c 'INTERP' || true)))
    DYN_TOT=$((DYN_TOT + $(printf '%s\n' "$_re" | grep -c 'DYNAMIC' || true)))
    NEEDED_TOT=$((NEEDED_TOT + $(printf '%s\n' "$_re" | grep -c '(NEEDED)' || true)))
  fi
done

run_case() {
  _out=$("$PACK_BIN" u64 "$@" | "$ENV_BIN" "$GATE" 2>/dev/null | "$UNPACK_BIN" i64)
  set -- $_out
  printf '%s' "$1"
}

# 3. Positive parity matrix (3 migration samples x 3 cases = 9/9)
#    feeBps: (1000,25)->25000, (0,25)->0, (-5,10)->0
#    clampScore: (50,0,100)->50, (-10,0,100)->0, (150,0,100)->100
#    abs_delta: (10,4)->6, (4,10)->6, (-3,7)->10
POS_OK=0
test "$(run_case "$S1_S5_COUNT" "$S1_S5_BYTES" "$INTERP_TOT" "$DYN_TOT" "$NEEDED_TOT" 1000 25 25000 50 0 100 50 10 4 6 1)" = "0" && POS_OK=$((POS_OK + 1))
test "$(run_case "$S1_S5_COUNT" "$S1_S5_BYTES" "$INTERP_TOT" "$DYN_TOT" "$NEEDED_TOT" 0 25 0 -10 0 100 0 4 10 6 1)" = "0" && POS_OK=$((POS_OK + 1))
test "$(run_case "$S1_S5_COUNT" "$S1_S5_BYTES" "$INTERP_TOT" "$DYN_TOT" "$NEEDED_TOT" -5 10 0 150 0 100 100 -3 7 10 1)" = "0" && POS_OK=$((POS_OK + 1))
test "$POS_OK" -eq 3

# 4. Negative fail-closed matrix (1301..1305, 1308)
test "$(run_case 4 "$S1_S5_BYTES" 0 0 0 1000 25 25000 50 0 100 50 10 4 6 1)" = "1301"
test "$(run_case 5 "$S1_S5_BYTES" 1 0 0 1000 25 25000 50 0 100 50 10 4 6 1)" = "1302"
test "$(run_case 5 "$S1_S5_BYTES" 0 0 0 1000 25 999 50 0 100 50 10 4 6 1)" = "1303"
test "$(run_case 5 "$S1_S5_BYTES" 0 0 0 1000 25 25000 50 0 100 99 10 4 6 1)" = "1304"
test "$(run_case 5 "$S1_S5_BYTES" 0 0 0 1000 25 25000 50 0 100 50 10 4 99 1)" = "1305"
test "$(run_case 5 "$S1_S5_BYTES" 0 0 0 1000 25 25000 50 0 100 50 10 4 6 0)" = "1308"

BENCH_COUNT=0
for _b in "$ROOT/scripts/benchmark-native-"*.mjs; do
  [ -f "$_b" ] && BENCH_COUNT=$((BENCH_COUNT + 1))
done

echo "GS_VERIFY_SUITE_ZERO_NODE=PASS samples=9/9 negatives=6/6 s1_s5=$S1_S5_COUNT/5 s1_s5_bytes=$S1_S5_BYTES bench_native_mjs=$BENCH_COUNT"
