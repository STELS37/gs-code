#!/bin/sh
# Pure-POSIX regression & benchmark gate for GS-SHIFT1-BITWISE-FRAME-ABI-FULL-CLOSURE.
# Verifies:
#   1. All 5 64-bit bitwise operators (&, |, ^, <<, >>) lower directly to single
#      native x86_64 instructions in S4 (and/or/xor/shl/shr) inside zero-libc ELF64.
#   2. Unboxed multi-word scalar frame loop (--regions 0, zero heap/region allocation)
#      compiles deterministically (double-build SHA-256) and passes differential parity.
#   3. Fast latency benchmark (n=100000) reported alongside exact ELF64 byte sizes.
# Zero node/python/awk dependencies.

set -eu

REPO_ROOT="$(CDPATH= cd -- "$(_dp="$0"; _dp="${_dp%/}"; case "$_dp" in "") printf '/\n' ;; */*) _dd="${_dp%/*}"; printf '%s\n' "${_dd:-/}" ;; *) printf '.\n' ;; esac)/.." && pwd)"
COMPILER="$REPO_ROOT/scripts/gs-selfhost-compile.sh"
BIN_DIR="$REPO_ROOT/selfhost-pure-gs/bin"
ENV_EXEC="$BIN_DIR/gs_env_exec.elf"
PACK_LE="$BIN_DIR/gs_pack_le.elf"
OD_READ="$BIN_DIR/gs_od_read.elf"
TMPDIR_S1="$(mktemp -d "/tmp/gs-shift1-bitwise.XXXXXX")"
trap 'rm -rf "$TMPDIR_S1"' EXIT HUP INT TERM

OPS_ORACLE="$REPO_ROOT/examples/zero-libc/ops_policy_oracle_gs.elf"
[ -x "$OPS_ORACLE" ] || { echo "FAIL: missing oracle $OPS_ORACLE" >&2; exit 1; }
_p32() { _v="$1"; printf "\\$(printf '%03o' $((_v & 255)))\\$(printf '%03o' $(((_v >> 8) & 255)))\\$(printf '%03o' $(((_v >> 16) & 255)))\\$(printf '%03o' $(((_v >> 24) & 255)))"; }
check_zero_libc() {
  _i="$(readelf -lW "$1" 2>/dev/null | grep -c 'INTERP' || true)"
  _d="$(readelf -SW "$1" 2>/dev/null | grep -c 'DYNAMIC' || true)"
  _n="$(readelf -dW "$1" 2>/dev/null | grep -c 'NEEDED' || true)"
  _res="$( { _p32 64; _p32 0; _p32 5; _p32 "$_i"; _p32 "$_d"; _p32 "$_n"; dd if=/dev/zero bs=240 count=1 2>/dev/null; } | env -i PATH="" "$OPS_ORACLE" | od -An -v -N 8 -t d4 | tr -s ' ' )"
  set -- $_res
  if [ "${1:-2}" != "0" ] || [ "${2:-0}" != "1" ]; then
    echo "FAIL: zero-libc oracle rejected $1 (rc=${1:-?} ok=${2:-?})" >&2
    exit 1
  fi
}

# 1. Compile bitwise kernel (all 5 operators: &, |, ^, <<, >>) twice for determinism
cat > "$TMPDIR_S1/bit_ops.gs" << 'EOF'
fn mix_bits(a: int, b: int, s: int) -> int =
  let x1 = a & b,
      x2 = a | b,
      x3 = a ^ b,
      x4 = (a << (s & 31)) >> (s & 7)
  in (x1 + x2 + x3 + x4);
EOF

sh "$COMPILER" "$TMPDIR_S1/bit_ops.gs" "$TMPDIR_S1/bit_a.elf" --ordinal 0 --regions 0 --scalars 3 --scalar-result >/dev/null
sh "$COMPILER" "$TMPDIR_S1/bit_ops.gs" "$TMPDIR_S1/bit_b.elf" --ordinal 0 --regions 0 --scalars 3 --scalar-result >/dev/null
check_zero_libc "$TMPDIR_S1/bit_a.elf"
h1="$("$REPO_ROOT/selfhost-pure-gs/bin/gs_env_exec.elf" "$REPO_ROOT/scripts/pure-gs/gs_release_seal.elf" --sha256 "$TMPDIR_S1/bit_a.elf")"
h2="$("$REPO_ROOT/selfhost-pure-gs/bin/gs_env_exec.elf" "$REPO_ROOT/scripts/pure-gs/gs_release_seal.elf" --sha256 "$TMPDIR_S1/bit_b.elf")"
[ "$h1" = "$h2" ] || { echo "FAIL: bit_ops.elf nondeterministic ($h1 != $h2)" >&2; exit 1; }
BIT_BYTES="$("$REPO_ROOT/scripts/pure-gs/gs_fsize.elf" "$TMPDIR_S1/bit_a.elf")"

# 2. Assert single-instruction x86_64 emission in S4 for all 5 bitwise ops
DIS="$TMPDIR_S1/bit_ops.dis"
objdump -D -b binary -m i386:x86-64 --start-address=0x78 "$TMPDIR_S1/bit_a.elf" > "$DIS"
for insn in 'and    %rcx,%rax' 'or     %rcx,%rax' 'xor    %rcx,%rax' 'shl    %cl,%rax' 'shr    %cl,%rax'; do
  _ok=0; while IFS= read -r _dl || [ -n "$_dl" ]; do case "$_dl" in *"$insn"*) _ok=1; break ;; esac; done < "$DIS"; [ "$_ok" -eq 1 ] || { echo "FAIL: missing native x86_64 instruction '$insn' in S4 output" >&2; exit 1; }
done

# 3. Differential parity for bitwise ops (multiple vectors + 64-bit high bits)
run_bit_ops() {
  {
    "$PACK_LE" u64 "$1"
    "$PACK_LE" u64 "$2"
    "$PACK_LE" u64 "$3"
  } | "$ENV_EXEC" "$TMPDIR_S1/bit_a.elf" | "$OD_READ" i64 | (read -r _f1 _rest; printf '%s\n' "$_f1")
}

[ "$(run_bit_ops 90 60 3)" = "342" ] || { echo "FAIL: bit_ops(90,60,3) != 342" >&2; exit 1; }
[ "$(run_bit_ops 255 170 2)" = "765" ] || { echo "FAIL: bit_ops(255,170,2) != 765" >&2; exit 1; }
[ "$(run_bit_ops 0 0 0)" = "0" ] || { echo "FAIL: bit_ops(0,0,0) != 0" >&2; exit 1; }
[ "$(run_bit_ops 42 42 4)" = "126" ] || { echo "FAIL: bit_ops(42,42,4) != 126" >&2; exit 1; }

# 4. XOR self-inverse + high-bit shift (1 << 40) parity
cat > "$TMPDIR_S1/hi_bits.gs" << 'EOF'
fn hi_xor(a: int, b: int) -> int = ((a ^ b) ^ b) + (1 << 40);
EOF
sh "$COMPILER" "$TMPDIR_S1/hi_bits.gs" "$TMPDIR_S1/hi.elf" --ordinal 0 --regions 0 --scalars 2 --scalar-result >/dev/null
check_zero_libc "$TMPDIR_S1/hi.elf"
HI_RES="$( { "$PACK_LE" u64 123456; "$PACK_LE" u64 987654; } | "$ENV_EXEC" "$TMPDIR_S1/hi.elf" | "$OD_READ" i64 )"; HI_RES=${HI_RES%% *}
# 123456 + 1099511627776 = 1099511751232
[ "$HI_RES" = "1099511751232" ] || { echo "FAIL: hi_xor(123456,987654) got $HI_RES != 1099511751232" >&2; exit 1; }

# 5. Unboxed multi-word scalar frame loop (--regions 0, zero heap/region allocation)
cat > "$TMPDIR_S1/hot_loop.gs" << 'EOF'
fn step(acc: int, i: int, a: int, b: int) -> int =
  ((acc ^ (a + i)) << 1) | ((b >> (i & 7)) & 255);
fn hot_loop(n: int, a: int, b: int, seed: int) -> int =
  iterate(step, n, seed, a, b);
EOF
sh "$COMPILER" "$TMPDIR_S1/hot_loop.gs" "$TMPDIR_S1/hot_a.elf" --ordinal 1 --regions 0 --scalars 4 --scalar-result >/dev/null
sh "$COMPILER" "$TMPDIR_S1/hot_loop.gs" "$TMPDIR_S1/hot_b.elf" --ordinal 1 --regions 0 --scalars 4 --scalar-result >/dev/null
check_zero_libc "$TMPDIR_S1/hot_a.elf"
hh1="$("$REPO_ROOT/selfhost-pure-gs/bin/gs_env_exec.elf" "$REPO_ROOT/scripts/pure-gs/gs_release_seal.elf" --sha256 "$TMPDIR_S1/hot_a.elf")"
hh2="$("$REPO_ROOT/selfhost-pure-gs/bin/gs_env_exec.elf" "$REPO_ROOT/scripts/pure-gs/gs_release_seal.elf" --sha256 "$TMPDIR_S1/hot_b.elf")"
[ "$hh1" = "$hh2" ] || { echo "FAIL: hot_loop.elf nondeterministic ($hh1 != $hh2)" >&2; exit 1; }
HOT_BYTES="$("$REPO_ROOT/scripts/pure-gs/gs_fsize.elf" "$TMPDIR_S1/hot_a.elf")"

HOT16="$( { "$PACK_LE" u64 16; "$PACK_LE" u64 1337; "$PACK_LE" u64 424242; "$PACK_LE" u64 7; } | "$ENV_EXEC" "$TMPDIR_S1/hot_a.elf" | "$OD_READ" i64 )"; HOT16=${HOT16%% *}
[ "$HOT16" = "103784954" ] || { echo "FAIL: hot_loop(16) got $HOT16 != 103784954" >&2; exit 1; }

# 6. Latency benchmark (n=100000 unboxed 0-region iterations)
T0="$(date +%s%3N)"
{ "$PACK_LE" u64 100000; "$PACK_LE" u64 1337; "$PACK_LE" u64 424242; "$PACK_LE" u64 7; } | "$ENV_EXEC" "$TMPDIR_S1/hot_a.elf" >/dev/null
T1="$(date +%s%3N)"
BENCH_MS=$((T1 - T0))

echo "GS_SHIFT1_BITWISE_FRAME_ABI=PASS ops=5/5 x86_64=single_insn bit_elf_bytes=$BIT_BYTES hot_elf_bytes=$HOT_BYTES regions=0 zero_libc=1 det=1 parity=5/5 hot100k_ms=$BENCH_MS"
