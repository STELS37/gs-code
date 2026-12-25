#!/bin/sh
# Zero-Copy 4-Region Service Envelope ABI v1 Gate (hdr, req, resp, auth)
# Zero python / node / awk / perl / ruby / /tmp runtime dependencies.
# Builds std/frame-envelope.gs (importing std/frame-abi via gs-build.sh --list-deps)
# into gs_frame_envelope.elf (--regions 4 --scalars 0 --geo 64,16,64,16,0,0,0,0 --region-result),
# verifies DET=true and zero-libc, and runs live binary 4-region envelope tests in `env -i PATH=""`
# across 32 unpacked request fields, 3 opcodes, and all 7 fail-closed error codes (1..7).

set -eu

GATE_DIR="$(CDPATH= cd -- "$(dirname -- "$0")" && pwd)"
REPO_ROOT="$(CDPATH= cd -- "$GATE_DIR/../../.." && pwd)"
COMPILER="$REPO_ROOT/scripts/gs-selfhost-compile.sh"
SRC="$REPO_ROOT/std/frame-envelope.gs"
ELF="$GATE_DIR/gs_frame_envelope.elf"

WORK="$REPO_ROOT/.gs-cache/.frame_env_gate.$$"
mkdir -p "$WORK"
trap 'rm -rf "$WORK"' EXIT HUP INT TERM

MAGIC=1196639540
PASS=0
TOTAL=0

emit_byte() {
  oct="$(printf '%03o' "$1")"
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

emit_padded_region() {
  cap="$1"
  shift
  cnt=0
  for w in "$@"; do
    emit_i32_le "$w"
    cnt=$((cnt + 1))
  done
  while [ "$cnt" -lt "$cap" ]; do
    emit_i32_le 0
    cnt=$((cnt + 1))
  done
}

# pack_envelope <out_file> <hdr_words_str> <req_words_str> <auth_words_str>
pack_envelope() {
  out="$1"
  hdr_s="$2"
  req_s="$3"
  auth_s="$4"
  {
    emit_u64_le 64
    emit_u64_le 16
    emit_u64_le 64
    emit_u64_le 16
    emit_padded_region 64
    # shellcheck disable=SC2086
    emit_padded_region 16 $hdr_s
    # shellcheck disable=SC2086
    emit_padded_region 64 $req_s
    # shellcheck disable=SC2086
    emit_padded_region 16 $auth_s
  } > "$out"
}

read_i32_word() {
  off=$(($2 * 4))
  od -An -td4 -j "$off" -N 4 "$1" | tr -d ' \t\n\r'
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

# --- 1. Resolve `import std/frame-abi` and compile with DET=true ---
DEP_LIST="$WORK/deps.txt"
FLAT_GS="$WORK/frame_envelope_flat.gs"
sh "$REPO_ROOT/scripts/gs-build.sh" --list-deps "$SRC" > "$DEP_LIST"
: > "$FLAT_GS"
while IFS= read -r dep_path; do
  [ -n "$dep_path" ] || continue
  grep -v '^import ' "$dep_path" >> "$FLAT_GS"
  printf '\n' >> "$FLAT_GS"
done < "$DEP_LIST"
grep -v '^import ' "$SRC" >> "$FLAT_GS"

sh "$COMPILER" "$FLAT_GS" "$ELF" --ordinal -1 --regions 4 --scalars 0 --geo 64,16,64,16,0,0,0,0 --region-result >/dev/null
sh "$COMPILER" "$FLAT_GS" "$WORK/b2.elf" --ordinal -1 --regions 4 --scalars 0 --geo 64,16,64,16,0,0,0,0 --region-result >/dev/null
H1="$(sha256sum "$ELF" | cut -d' ' -f1)"
H2="$(sha256sum "$WORK/b2.elf" | cut -d' ' -f1)"
assert_eq "det_build" "$H1" "$H2"
check_zero_libc "$ELF"

# --- 2. Live 4-region binary execution tests (32 unpacked fields in req) ---
# req = 1..32:
#   sum(1..32) = 528
#   weighted = sum_{k=1..32} k^2 = 32*33*65/6 = 11440
#   fabi_slice_checksum(req, 0, 32) = 17 + sum_{k=1..32}(k*(k+2) + k) = 17 + 11440 + 3*528 = 13041
#   split=16: sum_lo(1..16)=136, sum_hi(17..32)=392, delta=256
# auth: pid=42, role=3, gcap=15 (0b1111), now=1000; hdr: rcap=5 (0b0101), nonce=7, deadline=2000
# tag(op) = 131 + 42*17 + 3*29 + 15*7 + 7*13 + op*19 + 13041
#         = 131 + 714 + 87 + 105 + 91 + 13041 + op*19 = 14169 + op*19
#   op=1 -> tag=14188
#   op=2 -> tag=14207
#   op=3 -> tag=14226
# resp_csum = 13041 + 42 = 13083

REQ32="1 2 3 4 5 6 7 8 9 10 11 12 13 14 15 16 17 18 19 20 21 22 23 24 25 26 27 28 29 30 31 32"

# Case 1: op=1 (REDUCE_STATS, 32 fields)
pack_envelope "$WORK/e_op1.bin" "$MAGIC 1 1 32 5 5 7 2000" "$REQ32" "42 3 15 1000 14188"
env -i PATH="" "$ELF" < "$WORK/e_op1.bin" > "$WORK/o_op1.bin"
assert_eq "op1_bytes" "$(wc -c < "$WORK/o_op1.bin" | tr -d ' ')" "256"
assert_eq "op1_magic" "$(read_i32_word "$WORK/o_op1.bin" 0)" "$MAGIC"
assert_eq "op1_status" "$(read_i32_word "$WORK/o_op1.bin" 1)" "0"
assert_eq "op1_outlen" "$(read_i32_word "$WORK/o_op1.bin" 2)" "4"
assert_eq "op1_csum" "$(read_i32_word "$WORK/o_op1.bin" 3)" "13083"
assert_eq "op1_sum" "$(read_i32_word "$WORK/o_op1.bin" 4)" "528"
assert_eq "op1_min" "$(read_i32_word "$WORK/o_op1.bin" 5)" "1"
assert_eq "op1_max" "$(read_i32_word "$WORK/o_op1.bin" 6)" "32"
assert_eq "op1_rlen" "$(read_i32_word "$WORK/o_op1.bin" 7)" "32"

# Case 2: op=2 (WEIGHTED_AUDIT, 32 fields)
pack_envelope "$WORK/e_op2.bin" "$MAGIC 1 2 32 5 5 7 2000" "$REQ32" "42 3 15 1000 14207"
env -i PATH="" "$ELF" < "$WORK/e_op2.bin" > "$WORK/o_op2.bin"
assert_eq "op2_status" "$(read_i32_word "$WORK/o_op2.bin" 1)" "0"
assert_eq "op2_weighted" "$(read_i32_word "$WORK/o_op2.bin" 4)" "11440"
assert_eq "op2_sum" "$(read_i32_word "$WORK/o_op2.bin" 5)" "528"
assert_eq "op2_pid" "$(read_i32_word "$WORK/o_op2.bin" 6)" "42"
assert_eq "op2_rcap" "$(read_i32_word "$WORK/o_op2.bin" 7)" "5"

# Case 3: op=3 (DUAL_SLICE, 32 fields)
pack_envelope "$WORK/e_op3.bin" "$MAGIC 1 3 32 5 5 7 2000" "$REQ32" "42 3 15 1000 14226"
env -i PATH="" "$ELF" < "$WORK/e_op3.bin" > "$WORK/o_op3.bin"
assert_eq "op3_status" "$(read_i32_word "$WORK/o_op3.bin" 1)" "0"
assert_eq "op3_sum_lo" "$(read_i32_word "$WORK/o_op3.bin" 4)" "136"
assert_eq "op3_sum_hi" "$(read_i32_word "$WORK/o_op3.bin" 5)" "392"
assert_eq "op3_delta" "$(read_i32_word "$WORK/o_op3.bin" 6)" "256"
assert_eq "op3_rlen" "$(read_i32_word "$WORK/o_op3.bin" 7)" "32"

# Case 4: All 7 fail-closed error codes (1..7)
# 1 = BAD_MAGIC
pack_envelope "$WORK/err1.bin" "99999 1 1 32 5 5 7 2000" "$REQ32" "42 3 15 1000 14188"
env -i PATH="" "$ELF" < "$WORK/err1.bin" > "$WORK/o_err1.bin"
assert_eq "err_magic" "$(read_i32_word "$WORK/o_err1.bin" 1)" "1"
assert_eq "err_magic_outlen" "$(read_i32_word "$WORK/o_err1.bin" 2)" "0"

# 2 = BAD_VERSION
pack_envelope "$WORK/err2.bin" "$MAGIC 2 1 32 5 5 7 2000" "$REQ32" "42 3 15 1000 14188"
env -i PATH="" "$ELF" < "$WORK/err2.bin" > "$WORK/o_err2.bin"
assert_eq "err_ver" "$(read_i32_word "$WORK/o_err2.bin" 1)" "2"

# 3 = BOUNDS (rlen=65 and alen=4)
pack_envelope "$WORK/err3a.bin" "$MAGIC 1 1 65 5 5 7 2000" "$REQ32" "42 3 15 1000 14188"
env -i PATH="" "$ELF" < "$WORK/err3a.bin" > "$WORK/o_err3a.bin"
assert_eq "err_bounds_req" "$(read_i32_word "$WORK/o_err3a.bin" 1)" "3"

pack_envelope "$WORK/err3b.bin" "$MAGIC 1 1 32 4 5 7 2000" "$REQ32" "42 3 15 1000 14188"
env -i PATH="" "$ELF" < "$WORK/err3b.bin" > "$WORK/o_err3b.bin"
assert_eq "err_bounds_auth" "$(read_i32_word "$WORK/o_err3b.bin" 1)" "3"

# 4 = BAD_OPCODE
pack_envelope "$WORK/err4.bin" "$MAGIC 1 9 32 5 5 7 2000" "$REQ32" "42 3 15 1000 14188"
env -i PATH="" "$ELF" < "$WORK/err4.bin" > "$WORK/o_err4.bin"
assert_eq "err_opcode" "$(read_i32_word "$WORK/o_err4.bin" 1)" "4"

# 5 = CAP_DENIED (rcap=0b10101=21 not subset of gcap=0b01111=15)
pack_envelope "$WORK/err5.bin" "$MAGIC 1 1 32 5 21 7 2000" "$REQ32" "42 3 15 1000 14188"
env -i PATH="" "$ELF" < "$WORK/err5.bin" > "$WORK/o_err5.bin"
assert_eq "err_cap_denied" "$(read_i32_word "$WORK/o_err5.bin" 1)" "5"

# 6 = EXPIRED (now=2001 > deadline=2000)
pack_envelope "$WORK/err6.bin" "$MAGIC 1 1 32 5 5 7 2000" "$REQ32" "42 3 15 2001 14188"
env -i PATH="" "$ELF" < "$WORK/err6.bin" > "$WORK/o_err6.bin"
assert_eq "err_expired" "$(read_i32_word "$WORK/o_err6.bin" 1)" "6"

# 7 = AUTH_TAG mismatch (tag=14189 != 14188)
pack_envelope "$WORK/err7.bin" "$MAGIC 1 1 32 5 5 7 2000" "$REQ32" "42 3 15 1000 14189"
env -i PATH="" "$ELF" < "$WORK/err7.bin" > "$WORK/o_err7.bin"
assert_eq "err_auth_tag" "$(read_i32_word "$WORK/o_err7.bin" 1)" "7"

SZ="$(wc -c < "$ELF" | tr -d ' ')"
echo "GS_FRAME_ENVELOPE_GATE=PASS assertions=$PASS/$TOTAL elf=${SZ}B regions=4 fields_tested=32 det=true zero_libc=1"
