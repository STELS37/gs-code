#!/bin/sh
# Pure-POSIX zero-libc seccomp-BPF sandbox verification gate for 4-region
# Zero-Copy Service Envelope ABI v1 (`std/frame-envelope.gs` -> `gs_frame_envelope.elf`).
# Zero python / node / awk / perl / ruby / /tmp runtime dependencies.
# Verifies byte-exact 256-byte `resp` region parity between raw execution and
# standalone zero-libc classic BPF seccomp execution (`gs_cap_bpf_run.elf`)
# across all 3 valid opcodes (32 unpacked fields) + all 7 fail-closed error codes (1..7).

set -eu

GATE_DIR="$(CDPATH= cd -- "$(dirname -- "$0")" && pwd)"
REPO_ROOT="$(CDPATH= cd -- "$GATE_DIR/../../.." && pwd)"
ELF="$GATE_DIR/gs_frame_envelope.elf"
GEN="$REPO_ROOT/scripts/gs-cap-bpf-gen.sh"
MANIFEST="$REPO_ROOT/examples/cap-io-service/manifest.json"
RUN_SRC="$REPO_ROOT/examples/cap-io-service/gs_cap_bpf_run.c"

for f in "$ELF" "$GEN" "$MANIFEST" "$RUN_SRC"; do
  [ -f "$f" ] || { echo "GS_FRAME_ENVELOPE_BPF_GATE=FAIL missing=$f" >&2; exit 1; }
done
command -v gcc >/dev/null 2>&1 || { echo "GS_FRAME_ENVELOPE_BPF_GATE=FAIL missing=gcc" >&2; exit 1; }

WORK="$REPO_ROOT/.gs-cache/.fenv_bpf.$$"
mkdir -p "$WORK"
trap 'rm -rf "$WORK"' EXIT HUP INT TERM

MAGIC=1196639540

now_ms() {
  _ns="$(date +%s%N 2>/dev/null || true)"
  case "$_ns" in
    *[!0-9]*|""|*N) printf '%s000\n' "$(date +%s)" ;;
    *) printf '%s\n' "$((_ns / 1000000))" ;;
  esac
}

emit_byte() {
  _oct="$(printf '%03o' "$1")"
  printf "\\$_oct"
}

emit_u64_le() {
  _v="$1"
  _i=0
  while [ "$_i" -lt 8 ]; do
    emit_byte $((_v & 255))
    _v=$((_v >> 8))
    _i=$((_i + 1))
  done
}

emit_i32_le() {
  _v="$1"
  if [ "$_v" -lt 0 ]; then
    _v=$((4294967296 + _v))
  fi
  emit_byte $((_v & 255))
  emit_byte $(((_v >> 8) & 255))
  emit_byte $(((_v >> 16) & 255))
  emit_byte $(((_v >> 24) & 255))
}

emit_padded_region() {
  _cap="$1"
  shift
  _cnt=0
  for _w in "$@"; do
    emit_i32_le "$_w"
    _cnt=$((_cnt + 1))
  done
  while [ "$_cnt" -lt "$_cap" ]; do
    emit_i32_le 0
    _cnt=$((_cnt + 1))
  done
}

pack_envelope() {
  _out="$1"
  _hdr="$2"
  _req="$3"
  _auth="$4"
  {
    emit_u64_le 64
    emit_u64_le 16
    emit_u64_le 64
    emit_u64_le 16
    emit_padded_region 64
    # shellcheck disable=SC2086
    emit_padded_region 16 $_hdr
    # shellcheck disable=SC2086
    emit_padded_region 64 $_req
    # shellcheck disable=SC2086
    emit_padded_region 16 $_auth
  } > "$_out"
}

read_i32_word() {
  _off=$(($2 * 4))
  od -An -td4 -j "$_off" -N 4 "$1" | tr -d ' \t\n\r'
}

check_zero_libc() {
  _bin="$1"
  _interp="$(readelf -l "$_bin" 2>/dev/null | grep -c 'INTERP' || true)"
  _dyn="$(readelf -S "$_bin" 2>/dev/null | grep -c 'DYNAMIC' || true)"
  _needed="$(readelf -d "$_bin" 2>/dev/null | grep -c 'NEEDED' || true)"
  if [ "$_interp" -ne 0 ] || [ "$_dyn" -ne 0 ] || [ "$_needed" -ne 0 ]; then
    echo "GS_FRAME_ENVELOPE_BPF_GATE=FAIL not_zero_libc=$_bin INTERP=$_interp DYN=$_dyn NEEDED=$_needed" >&2
    exit 1
  fi
}

# 1. Build standalone zero-libc pure-kv seccomp-BPF runner (--allow-stack-seccomp)
sh "$GEN" "$MANIFEST" "$WORK/gs_cap_bpf_gen.h" --profile pure-kv --allow-stack-seccomp
BPF_INSNS="$(sed -n 's/^#define GS_CAP_BPF_INSNS[[:space:]]*\([0-9][0-9]*\).*/\1/p' "$WORK/gs_cap_bpf_gen.h" | head -n 1)"
BPF_BYTES="$(sed -n 's/^#define GS_CAP_BPF_BYTES[[:space:]]*\([0-9][0-9]*\).*/\1/p' "$WORK/gs_cap_bpf_gen.h" | head -n 1)"
RUNNER="$WORK/gs_cap_bpf_run.elf"
gcc -nostdlib -static -Os -ffreestanding -fno-builtin -fno-stack-protector -fno-asynchronous-unwind-tables \
  -Wl,-Ttext-segment=0x1000000 -I"$WORK" "$RUN_SRC" -o "$RUNNER"
check_zero_libc "$RUNNER"
check_zero_libc "$ELF"
RUNNER_BYTES="$(wc -c < "$RUNNER" | tr -d ' ')"

REQ32="1 2 3 4 5 6 7 8 9 10 11 12 13 14 15 16 17 18 19 20 21 22 23 24 25 26 27 28 29 30 31 32"
CASES=0
OK_CASES=0
FAIL_CASES=0

verify_case() {
  _name="$1"
  _exp_status="$2"
  _hdr="$3"
  _req="$4"
  _auth="$5"
  _in="$WORK/${_name}.in"
  _raw="$WORK/${_name}.raw.out"
  _bpf="$WORK/${_name}.bpf.out"

  pack_envelope "$_in" "$_hdr" "$_req" "$_auth"
  env -i PATH="" "$ELF" < "$_in" > "$_raw"
  env -i PATH="" "$RUNNER" "$ELF" < "$_in" > "$_bpf"

  _sz="$(wc -c < "$_bpf" | tr -d ' ')"
  if [ "$_sz" -ne 256 ]; then
    echo "GS_FRAME_ENVELOPE_BPF_GATE=FAIL case=$_name bad_resp_bytes=$_sz" >&2
    exit 1
  fi
  if ! cmp -s "$_raw" "$_bpf"; then
    echo "GS_FRAME_ENVELOPE_BPF_GATE=FAIL case=$_name raw_vs_bpf_mismatch" >&2
    exit 1
  fi
  _st="$(read_i32_word "$_bpf" 1)"
  if [ "$_st" != "$_exp_status" ]; then
    echo "GS_FRAME_ENVELOPE_BPF_GATE=FAIL case=$_name status=$_st expected=$_exp_status" >&2
    exit 1
  fi
  CASES=$((CASES + 1))
  if [ "$_exp_status" = "0" ]; then
    OK_CASES=$((OK_CASES + 1))
  else
    FAIL_CASES=$((FAIL_CASES + 1))
  fi
}

# 3 valid opcodes (32 unpacked fields)
verify_case "op1_ok" "0" "$MAGIC 1 1 32 5 5 7 2000" "$REQ32" "42 3 15 1000 14188"
verify_case "op2_ok" "0" "$MAGIC 1 2 32 5 5 7 2000" "$REQ32" "42 3 15 1000 14207"
verify_case "op3_ok" "0" "$MAGIC 1 3 32 5 5 7 2000" "$REQ32" "42 3 15 1000 14226"

# All 7 fail-closed error codes (1..7)
verify_case "err1_magic"   "1" "999999 1 1 32 5 5 7 2000"  "$REQ32" "42 3 15 1000 14188"
verify_case "err2_ver"     "2" "$MAGIC 2 1 32 5 5 7 2000"  "$REQ32" "42 3 15 1000 14188"
verify_case "err3_bounds"  "3" "$MAGIC 1 1 65 5 5 7 2000"  "$REQ32" "42 3 15 1000 14188"
verify_case "err4_opcode"  "4" "$MAGIC 1 9 32 5 5 7 2000"  "$REQ32" "42 3 15 1000 14188"
verify_case "err5_cap"     "5" "$MAGIC 1 1 32 5 21 7 2000" "$REQ32" "42 3 15 1000 14188"
verify_case "err6_expired" "6" "$MAGIC 1 1 32 5 5 7 2000"  "$REQ32" "42 3 15 2001 14188"
verify_case "err7_tag"     "7" "$MAGIC 1 1 32 5 5 7 2000"  "$REQ32" "42 3 15 1000 14189"

# 10x raw vs BPF latency comparison on op1_ok
RUNS=10
T0="$(now_ms)"
_k=0
while [ "$_k" -lt "$RUNS" ]; do
  env -i PATH="" "$ELF" < "$WORK/op1_ok.in" > /dev/null
  _k=$((_k + 1))
done
T1="$(now_ms)"
RAW_MS=$((T1 - T0))

T2="$(now_ms)"
_k=0
while [ "$_k" -lt "$RUNS" ]; do
  env -i PATH="" "$RUNNER" "$ELF" < "$WORK/op1_ok.in" > /dev/null
  _k=$((_k + 1))
done
T3="$(now_ms)"
BPF_MS=$((T3 - T2))

echo "GS_FRAME_ENVELOPE_BPF_GATE=PASS cases=$CASES/10 ok=$OK_CASES/3 fail_closed=$FAIL_CASES/7 resp_bytes=256 runner=${RUNNER_BYTES}B bpf=${BPF_INSNS}insns/${BPF_BYTES}B raw_10x_ms=${RAW_MS} bpf_10x_ms=${BPF_MS} zero_libc=1"
