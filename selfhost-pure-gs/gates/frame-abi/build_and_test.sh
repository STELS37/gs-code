#!/bin/sh
# Zero-Copy Frame/Slice ABI v1 Pure-GS Gate (Phase 3)
# Zero python / node / awk / perl / ruby / /tmp runtime dependencies.
# Builds std/frame-abi.gs into two zero-libc ELF64 binaries (region + scalar),
# verifies double-build SHA-256 determinism and zero-libc headers, and executes
# live binary frame tests in `env -i PATH=""` across 24 unpacked fields (>15
# scalar cap) + all 4 fail-closed header error codes (1..4).

set -eu

GATE_DIR="$(CDPATH= cd -- "$(dirname -- "$0")" && pwd)"
REPO_ROOT="$(CDPATH= cd -- "$GATE_DIR/../../.." && pwd)"
COMPILER="$REPO_ROOT/scripts/gs-selfhost-compile.sh"
SRC="$REPO_ROOT/std/frame-abi.gs"

ELF_REGION="$GATE_DIR/gs_frame_abi_region.elf"
ELF_SCALAR="$GATE_DIR/gs_frame_abi_scalar.elf"

WORK="$REPO_ROOT/.gs-cache/.frame_abi_gate.$$"
mkdir -p "$WORK"
trap 'rm -rf "$WORK"' EXIT HUP INT TERM

# --- Pure POSIX little-endian binary packers / unpackers (zero awk/python/node) ---

emit_byte() {
  b="$1"
  oct="$(printf '%03o' "$b")"
  printf "\\$oct"
}

emit_u64_le() {
  v="$1"
  i=0
  while [ "$i" -lt 8 ]; do
    emit_byte $((v & 255))
    v=$((v >> 8))
    i=$((i + 1))
  done
}

emit_i32_le() {
  v="$1"
  if [ "$v" -lt 0 ]; then
    v=$((4294967296 + v))
  fi
  emit_byte $((v & 255))
  emit_byte $(((v >> 8) & 255))
  emit_byte $(((v >> 16) & 255))
  emit_byte $(((v >> 24) & 255))
}

# pack_frame <out_file> <w0> <w1> ... (pads remaining words up to 64 with 0)
pack_frame() {
  out="$1"
  shift
  count=0
  {
    emit_u64_le 64
    for w in "$@"; do
      emit_i32_le "$w"
      count=$((count + 1))
    done
    while [ "$count" -lt 64 ]; do
      emit_i32_le 0
      count=$((count + 1))
    done
  } > "$out"
}

# read_i32_word <bin_file> <word_index> -> prints signed decimal i32
read_i32_word() {
  f="$1"
  idx="$2"
  off=$((idx * 4))
  od -An -td4 -j "$off" -N 4 "$f" | tr -d ' \t\n\r'
}

# read_i64_scalar <bin_file> -> prints signed decimal i64
read_i64_scalar() {
  f="$1"
  od -An -td8 -N 8 "$f" | tr -d ' \t\n\r'
}

check_zero_libc() {
  bin="$1"
  interp="$(readelf -l "$bin" 2>/dev/null | grep -c 'INTERP' || true)"
  dyn="$(readelf -S "$bin" 2>/dev/null | grep -c 'DYNAMIC' || true)"
  needed="$(readelf -d "$bin" 2>/dev/null | grep -c 'NEEDED' || true)"
  if [ "$interp" -ne 0 ] || [ "$dyn" -ne 0 ] || [ "$needed" -ne 0 ]; then
    echo "FAIL: zero-libc check failed on $bin (INTERP=$interp DYN=$dyn NEEDED=$needed)" >&2
    exit 1
  fi
}

# --- 1. Build & double-build determinism check ---
sh "$COMPILER" "$SRC" "$ELF_REGION" --ordinal -1 --regions 1 --scalars 0 --geo 64,0,0 --region-result >/dev/null
sh "$COMPILER" "$SRC" "$WORK/region_b2.elf" --ordinal -1 --regions 1 --scalars 0 --geo 64,0,0 --region-result >/dev/null
H_REG_1="$(sha256sum "$ELF_REGION" | cut -d' ' -f1)"
H_REG_2="$(sha256sum "$WORK/region_b2.elf" | cut -d' ' -f1)"
[ "$H_REG_1" = "$H_REG_2" ] || { echo "FAIL: nondeterministic region ELF" >&2; exit 1; }
check_zero_libc "$ELF_REGION"

sh "$COMPILER" "$SRC" "$ELF_SCALAR" --ordinal 34 --regions 1 --scalars 0 --geo 64,0,0 --scalar-result >/dev/null
sh "$COMPILER" "$SRC" "$WORK/scalar_b2.elf" --ordinal 34 --regions 1 --scalars 0 --geo 64,0,0 --scalar-result >/dev/null
H_SCA_1="$(sha256sum "$ELF_SCALAR" | cut -d' ' -f1)"
H_SCA_2="$(sha256sum "$WORK/scalar_b2.elf" | cut -d' ' -f1)"
[ "$H_SCA_1" = "$H_SCA_2" ] || { echo "FAIL: nondeterministic scalar ELF" >&2; exit 1; }
check_zero_libc "$ELF_SCALAR"

# --- 2. Live binary execution matrix (env -i PATH="") ---
PASS=0
TOTAL=0

assert_eq() {
  label="$1"
  got="$2"
  exp="$3"
  TOTAL=$((TOTAL + 1))
  if [ "$got" != "$exp" ]; then
    echo "FAIL [$label]: got='$got' expected='$exp'" >&2
    exit 1
  fi
  PASS=$((PASS + 1))
}

MAGIC=1196639793

# 24 unpacked payload fields: 1..24
# sum(1..24) = 300
# weighted_sum = sum_{i=1..24} i*i = 24*25*49/6 = 4900
# checksum = 17 + sum_{i=0..23} ((i+1)*(i+3) + (i+1)) = 17 + sum_{k=1..24} (k*(k+2) + k)
#          = 17 + sum(k^2) + 3*sum(k) = 17 + 4900 + 900 = 5817
# split=12: sum_lo(1..12)=78, sum_hi(13..24)=222, delta=222-78=144

# Case 1: op=1 (SUM_AND_STATS, 24 fields)
pack_frame "$WORK/f_op1.bin" "$MAGIC" 1 1 24 \
  1 2 3 4 5 6 7 8 9 10 11 12 13 14 15 16 17 18 19 20 21 22 23 24
env -i PATH="" "$ELF_SCALAR" < "$WORK/f_op1.bin" > "$WORK/out_s1.bin"
assert_eq "op1_scalar_sum24" "$(read_i64_scalar "$WORK/out_s1.bin")" "300"

env -i PATH="" "$ELF_REGION" < "$WORK/f_op1.bin" > "$WORK/out_r1.bin"
assert_eq "op1_region_bytes" "$(wc -c < "$WORK/out_r1.bin" | tr -d ' ')" "256"
assert_eq "op1_region_magic" "$(read_i32_word "$WORK/out_r1.bin" 0)" "$MAGIC"
assert_eq "op1_region_status" "$(read_i32_word "$WORK/out_r1.bin" 1)" "0"
assert_eq "op1_region_out_len" "$(read_i32_word "$WORK/out_r1.bin" 2)" "4"
assert_eq "op1_region_csum" "$(read_i32_word "$WORK/out_r1.bin" 3)" "5817"
assert_eq "op1_region_sum" "$(read_i32_word "$WORK/out_r1.bin" 4)" "300"
assert_eq "op1_region_min" "$(read_i32_word "$WORK/out_r1.bin" 5)" "1"
assert_eq "op1_region_max" "$(read_i32_word "$WORK/out_r1.bin" 6)" "24"
assert_eq "op1_region_plen" "$(read_i32_word "$WORK/out_r1.bin" 7)" "24"

# Case 2: op=2 (WEIGHTED_SUM, 24 fields)
pack_frame "$WORK/f_op2.bin" "$MAGIC" 1 2 24 \
  1 2 3 4 5 6 7 8 9 10 11 12 13 14 15 16 17 18 19 20 21 22 23 24
env -i PATH="" "$ELF_SCALAR" < "$WORK/f_op2.bin" > "$WORK/out_s2.bin"
assert_eq "op2_scalar_weighted24" "$(read_i64_scalar "$WORK/out_s2.bin")" "4900"

env -i PATH="" "$ELF_REGION" < "$WORK/f_op2.bin" > "$WORK/out_r2.bin"
assert_eq "op2_region_status" "$(read_i32_word "$WORK/out_r2.bin" 1)" "0"
assert_eq "op2_region_out_len" "$(read_i32_word "$WORK/out_r2.bin" 2)" "3"
assert_eq "op2_region_csum" "$(read_i32_word "$WORK/out_r2.bin" 3)" "5817"
assert_eq "op2_region_weighted" "$(read_i32_word "$WORK/out_r2.bin" 4)" "4900"
assert_eq "op2_region_sum" "$(read_i32_word "$WORK/out_r2.bin" 5)" "300"
assert_eq "op2_region_plen" "$(read_i32_word "$WORK/out_r2.bin" 6)" "24"

# Case 3: op=3 (SPLIT_HALVES multi-slice, 24 fields)
pack_frame "$WORK/f_op3.bin" "$MAGIC" 1 3 24 \
  1 2 3 4 5 6 7 8 9 10 11 12 13 14 15 16 17 18 19 20 21 22 23 24
env -i PATH="" "$ELF_SCALAR" < "$WORK/f_op3.bin" > "$WORK/out_s3.bin"
assert_eq "op3_scalar_delta24" "$(read_i64_scalar "$WORK/out_s3.bin")" "144"

env -i PATH="" "$ELF_REGION" < "$WORK/f_op3.bin" > "$WORK/out_r3.bin"
assert_eq "op3_region_status" "$(read_i32_word "$WORK/out_r3.bin" 1)" "0"
assert_eq "op3_region_out_len" "$(read_i32_word "$WORK/out_r3.bin" 2)" "4"
assert_eq "op3_region_sum_lo" "$(read_i32_word "$WORK/out_r3.bin" 4)" "78"
assert_eq "op3_region_sum_hi" "$(read_i32_word "$WORK/out_r3.bin" 5)" "222"
assert_eq "op3_region_delta" "$(read_i32_word "$WORK/out_r3.bin" 6)" "144"
assert_eq "op3_region_plen" "$(read_i32_word "$WORK/out_r3.bin" 7)" "24"

# Case 4: op=1 with negative values + empty payload (plen=0)
pack_frame "$WORK/f_neg.bin" "$MAGIC" 1 1 4 -50 10 -5 45
env -i PATH="" "$ELF_REGION" < "$WORK/f_neg.bin" > "$WORK/out_rneg.bin"
assert_eq "neg_region_status" "$(read_i32_word "$WORK/out_rneg.bin" 1)" "0"
assert_eq "neg_region_sum" "$(read_i32_word "$WORK/out_rneg.bin" 4)" "0"
assert_eq "neg_region_min" "$(read_i32_word "$WORK/out_rneg.bin" 5)" "-50"
assert_eq "neg_region_max" "$(read_i32_word "$WORK/out_rneg.bin" 6)" "45"

pack_frame "$WORK/f_zero.bin" "$MAGIC" 1 1 0
env -i PATH="" "$ELF_REGION" < "$WORK/f_zero.bin" > "$WORK/out_rzero.bin"
assert_eq "zero_region_status" "$(read_i32_word "$WORK/out_rzero.bin" 1)" "0"
assert_eq "zero_region_csum" "$(read_i32_word "$WORK/out_rzero.bin" 3)" "0"
assert_eq "zero_region_sum" "$(read_i32_word "$WORK/out_rzero.bin" 4)" "0"

# Case 5: Fail-closed error codes 1..4 on BOTH scalar and region ELFs
# ERR_BAD_MAGIC = 1
pack_frame "$WORK/e_magic.bin" 12345 1 1 4 1 2 3 4
env -i PATH="" "$ELF_SCALAR" < "$WORK/e_magic.bin" > "$WORK/es1.bin"
env -i PATH="" "$ELF_REGION" < "$WORK/e_magic.bin" > "$WORK/er1.bin"
assert_eq "err_bad_magic_scalar" "$(read_i64_scalar "$WORK/es1.bin")" "-1"
assert_eq "err_bad_magic_region_status" "$(read_i32_word "$WORK/er1.bin" 1)" "1"
assert_eq "err_bad_magic_region_outlen" "$(read_i32_word "$WORK/er1.bin" 2)" "0"

# ERR_BAD_VERSION = 2
pack_frame "$WORK/e_ver.bin" "$MAGIC" 99 1 4 1 2 3 4
env -i PATH="" "$ELF_SCALAR" < "$WORK/e_ver.bin" > "$WORK/es2.bin"
env -i PATH="" "$ELF_REGION" < "$WORK/e_ver.bin" > "$WORK/er2.bin"
assert_eq "err_bad_ver_scalar" "$(read_i64_scalar "$WORK/es2.bin")" "-2"
assert_eq "err_bad_ver_region_status" "$(read_i32_word "$WORK/er2.bin" 1)" "2"

# ERR_LEN_BOUNDS = 3 (both plen > 60 and plen < 0)
pack_frame "$WORK/e_len_hi.bin" "$MAGIC" 1 1 61
env -i PATH="" "$ELF_SCALAR" < "$WORK/e_len_hi.bin" > "$WORK/es3a.bin"
env -i PATH="" "$ELF_REGION" < "$WORK/e_len_hi.bin" > "$WORK/er3a.bin"
assert_eq "err_len_hi_scalar" "$(read_i64_scalar "$WORK/es3a.bin")" "-3"
assert_eq "err_len_hi_region_status" "$(read_i32_word "$WORK/er3a.bin" 1)" "3"

pack_frame "$WORK/e_len_lo.bin" "$MAGIC" 1 1 -1
env -i PATH="" "$ELF_SCALAR" < "$WORK/e_len_lo.bin" > "$WORK/es3b.bin"
env -i PATH="" "$ELF_REGION" < "$WORK/e_len_lo.bin" > "$WORK/er3b.bin"
assert_eq "err_len_lo_scalar" "$(read_i64_scalar "$WORK/es3b.bin")" "-3"
assert_eq "err_len_lo_region_status" "$(read_i32_word "$WORK/er3b.bin" 1)" "3"

# ERR_BAD_OPCODE = 4
pack_frame "$WORK/e_op.bin" "$MAGIC" 1 9 4 1 2 3 4
env -i PATH="" "$ELF_SCALAR" < "$WORK/e_op.bin" > "$WORK/es4.bin"
env -i PATH="" "$ELF_REGION" < "$WORK/e_op.bin" > "$WORK/er4.bin"
assert_eq "err_bad_op_scalar" "$(read_i64_scalar "$WORK/es4.bin")" "-4"
assert_eq "err_bad_op_region_status" "$(read_i32_word "$WORK/er4.bin" 1)" "4"

SZ_REG="$(wc -c < "$ELF_REGION" | tr -d ' ')"
SZ_SCA="$(wc -c < "$ELF_SCALAR" | tr -d ' ')"

echo "GS_FRAME_ABI_GATE=PASS assertions=$PASS/$TOTAL region_elf=${SZ_REG}B scalar_elf=${SZ_SCA}B det=true zero_libc=1 fields_tested=24"
