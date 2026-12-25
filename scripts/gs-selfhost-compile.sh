#!/bin/sh
# Zero-dependency self-hosted GS compiler driver.
# Compiles a .gs source file to a standalone zero-libc, seccomp-BPF Linux x86_64 ELF
# using ONLY GS's 5-stage zero-seed native ELF compiler chain (no Node.js, no npm,
# no Python, no C compiler, no libc).
#
# Usage:
#   scripts/gs-selfhost-compile.sh <source.gs> <output.elf> [options]
# Options:
#   --ordinal <n>        0-based function ordinal (-1 = last function, default: -1)
#   --regions <n>        Number of region inputs (default: 1)
#   --scalars <n>        Number of scalar inputs (default: 0)
#   --bool-mask <n>      Bitmask of boolean scalar inputs (default: 0)
#   --geo <g0..g7>       Resolver region geometry words (up to 8, default: 32,0,0)
#   --scalar-result      Entry returns scalar i64 (default: enabled)
#   --region-result      Entry returns region buffer
#   --zero-owned         Zero-initialize owned output region
#   --no-isolate         Disable seccomp-BPF isolation

set -eu

parse_geo() {
  old_ifs="$IFS"
  IFS=','
  set -- $1
  IFS="$old_ifs"
  GEO0="${1:-32}"; GEO1="${2:-0}"; GEO2="${3:-0}"; GEO3="${4:-0}"
  GEO4="${5:-0}"; GEO5="${6:-0}"; GEO6="${7:-0}"; GEO7="${8:-0}"
}

if [ "$#" -lt 2 ]; then
  echo "Usage: $0 <source.gs> <output.elf> [--ordinal -1] [--regions 1] [--scalars 0] [--geo 32,0,0] [--scalar-result|--region-result]" >&2
  exit 2
fi

SRC="$1"
OUT="$2"
shift 2

ORDINAL=-1
REGIONS=1
SCALARS=0
BOOL_MASK=0
GEO0=32
GEO1=0
GEO2=0
GEO3=0
GEO4=0
GEO5=0
GEO6=0
GEO7=0
RESULT_SCALAR=1
ZERO_OWNED=0
ISOLATE=1

while [ "$#" -gt 0 ]; do
  case "$1" in
    --ordinal) ORDINAL="$2"; shift 2 ;;
    --regions) REGIONS="$2"; shift 2 ;;
    --scalars) SCALARS="$2"; shift 2 ;;
    --bool-mask) BOOL_MASK="$2"; shift 2 ;;
    --geo)
      parse_geo "$2"
      shift 2
      ;;
    --scalar-result) RESULT_SCALAR=1; shift ;;
    --region-result) RESULT_SCALAR=0; shift ;;
    --zero-owned) ZERO_OWNED=1; shift ;;
    --no-isolate) ISOLATE=0; shift ;;
    *) echo "Unknown option: $1" >&2; exit 2 ;;
  esac
done

case "$0" in */*) _sd=${0%/*};; *) _sd=.;; esac
SCRIPT_DIR="$(cd "$_sd" && pwd)"
GEN_DIR="${GS_SELFHOST_GEN_DIR:-$SCRIPT_DIR/../src/generated}"

BUILDER="$GEN_DIR/native-source-inventory-builder-linux.elf"
RESOLVER="$GEN_DIR/native-source-inventory-resolver-linux.elf"
PROJECTOR="$GEN_DIR/native-record-projector-linux.elf"
EMITTER="$GEN_DIR/native-record-emitter-linux.elf"
LINKER="$GEN_DIR/native-record-elf-linker-linux.elf"
ATLAS="$GEN_DIR/native-record-instruction-atlas.s32"
U8_TO_I32="$SCRIPT_DIR/../selfhost-pure-gs/bin/gs_u8_to_i32le.elf"
U32_TO_U8="$SCRIPT_DIR/../selfhost-pure-gs/bin/gs_u32le_to_u8.elf"
OD_READ="$SCRIPT_DIR/../selfhost-pure-gs/bin/gs_od_read.elf"

for f in "$BUILDER" "$RESOLVER" "$PROJECTOR" "$EMITTER" "$LINKER" "$ATLAS" "$U8_TO_I32" "$U32_TO_U8" "$OD_READ" "$SRC"; do
  if [ ! -f "$f" ]; then
    echo "Missing required file: $f" >&2
    exit 1
  fi
done

FS_OPS="$SCRIPT_DIR/../selfhost-pure-gs/bin/gs_fs_ops.elf"
MKTEMP="$SCRIPT_DIR/../selfhost-pure-gs/bin/gs_mktemp.elf"
CORE_UTIL="$SCRIPT_DIR/../selfhost-pure-gs/bin/gs_core_util.elf"
WORK="$("$MKTEMP" -d "${TMPDIR:-/tmp}/gs-selfhost-XXXXXX")"
trap '"$FS_OPS" rm -rf "$WORK"' EXIT

u64le() {
  v="$1"
  printf "\\$(printf '%03o' $(( v & 255 )))"
  printf "\\$(printf '%03o' $(( (v >> 8) & 255 )))"
  printf "\\$(printf '%03o' $(( (v >> 16) & 255 )))"
  printf "\\$(printf '%03o' $(( (v >> 24) & 255 )))"
  printf "\\$(printf '%03o' $(( (v >> 32) & 255 )))"
  printf "\\$(printf '%03o' $(( (v >> 40) & 255 )))"
  printf "\\$(printf '%03o' $(( (v >> 48) & 255 )))"
  printf "\\$(printf '%03o' $(( (v >> 56) & 255 )))"
}

i32le() {
  v="$1"
  printf "\\$(printf '%03o' $(( v & 255 )))"
  printf "\\$(printf '%03o' $(( (v >> 8) & 255 )))"
  printf "\\$(printf '%03o' $(( (v >> 16) & 255 )))"
  printf "\\$(printf '%03o' $(( (v >> 24) & 255 )))"
}

file_size() {
  printf "%s\n" "$("$CORE_UTIL" size "$1")"; return 0
  printf '%s' "$5"
}

read_i32() {
  file="$1"
  word_idx="$2"
  set -- $("$OD_READ" i32 "$file" "$(( word_idx * 4 ))")
  printf '%s' "$1"
}

# Stage 1: native-source-inventory-builder-linux.elf
SRC_LEN="$(file_size "$SRC")"
{
  u64le 1048576
  u64le "$SRC_LEN"
  u64le "$SRC_LEN"
  u64le "$ORDINAL"
  env -i PATH="" "$U8_TO_I32" < "$SRC"
} > "$WORK/s1.in"

env -i "$BUILDER" < "$WORK/s1.in" > "$WORK/s1.out"
S1_STATUS="$(read_i32 "$WORK/s1.out" 0)"
S1_LEN="$(read_i32 "$WORK/s1.out" 1)"
if [ "$S1_STATUS" != "1" ] || [ "$S1_LEN" -le 0 ]; then
  echo "Stage 1 (builder) failed: status=$S1_STATUS len=$S1_LEN" >&2
  exit 1
fi
"$CORE_UTIL" dd if="$WORK/s1.out" of="$WORK/inv.s32" bs=4 skip=2048 count="$S1_LEN" status=none

# Stage 2: native-source-inventory-resolver-linux.elf
{
  u64le 1048576
  u64le "$S1_LEN"
  u64le "$GEO0"
  u64le "$GEO1"
  u64le "$GEO2"
  u64le "$GEO3"
  u64le "$GEO4"
  u64le "$GEO5"
  u64le "$GEO6"
  u64le "$GEO7"
  "$CORE_UTIL" cat "$WORK/inv.s32"
} > "$WORK/s2.in"

env -i "$RESOLVER" < "$WORK/s2.in" > "$WORK/s2.out"
S2_STATUS="$(read_i32 "$WORK/s2.out" 0)"
S2_LEN="$(read_i32 "$WORK/s2.out" 1)"
if [ "$S2_STATUS" != "1" ] || [ "$S2_LEN" -le 0 ] || [ "$S2_LEN" -gt 760000 ]; then
  echo "Stage 2 (resolver) failed: status=$S2_STATUS len=$S2_LEN" >&2
  exit 1
fi

# Stage 3: native-record-projector-linux.elf
{
  u64le 1048576
  u64le 760000
  "$CORE_UTIL" dd if="$WORK/s2.out" bs=4 skip=2048 count="$S2_LEN" status=none
  "$CORE_UTIL" dd if=/dev/zero bs=4 count=$(( 760000 - S2_LEN )) status=none
} > "$WORK/s3.in"

env -i "$PROJECTOR" < "$WORK/s3.in" > "$WORK/s3.out"
S3_MAGIC="$(read_i32 "$WORK/s3.out" 11004)"
S3_N="$(read_i32 "$WORK/s3.out" 11005)"
if [ "$S3_MAGIC" != "91001" ] || [ "$S3_N" -le 0 ]; then
  echo "Stage 3 (projector) failed: magic=$S3_MAGIC n=$S3_N" >&2
  exit 1
fi
IR_WORDS=$(( 4 + 5 * S3_N ))
"$CORE_UTIL" dd if="$WORK/s3.out" of="$WORK/ir.s32" bs=4 skip=11004 count="$IR_WORDS" status=none

# Stage 4: native-record-emitter-linux.elf
"$CORE_UTIL" cat "$WORK/ir.s32" "$ATLAS" > "$WORK/loan.s32"
LOAN_BYTES="$(file_size "$WORK/loan.s32")"
LOAN_WORDS=$(( LOAN_BYTES / 4 ))
{
  u64le 2097152
  u64le "$LOAN_WORDS"
  "$CORE_UTIL" cat "$WORK/loan.s32"
} > "$WORK/s4.in"

env -i "$EMITTER" < "$WORK/s4.in" > "$WORK/s4.out"
S4_STATUS="$(read_i32 "$WORK/s4.out" 0)"
S4_LEN="$(read_i32 "$WORK/s4.out" 1)"
S4_OFF="$(read_i32 "$WORK/s4.out" 2)"
S4_OK="$(read_i32 "$WORK/s4.out" 3)"
if [ "$S4_STATUS" != "1" ] || [ "$S4_OK" != "1" ] || [ "$S4_LEN" -le 0 ]; then
  echo "Stage 4 (emitter) failed: status=$S4_STATUS ok=$S4_OK len=$S4_LEN" >&2
  exit 1
fi
"$CORE_UTIL" dd if="$WORK/s4.out" of="$WORK/machine.s32" bs=4 skip=262144 count="$S4_LEN" status=none

# Stage 5: native-record-elf-linker-linux.elf
FLAGS=$(( (ZERO_OWNED * 1) + (RESULT_SCALAR * 2) + (ISOLATE * 4) ))
PAYLOAD_WORDS=$(( 8 + S4_LEN ))
{
  u64le 2097152
  u64le "$PAYLOAD_WORDS"
  i32le 92001
  i32le "$S4_LEN"
  i32le "$S4_OFF"
  i32le "$REGIONS"
  i32le "$SCALARS"
  i32le "$BOOL_MASK"
  i32le "$FLAGS"
  i32le 0
  "$CORE_UTIL" cat "$WORK/machine.s32"
} > "$WORK/s5.in"

env -i "$LINKER" < "$WORK/s5.in" > "$WORK/s5.out"
S5_STATUS="$(read_i32 "$WORK/s5.out" 0)"
S5_ELFLEN="$(read_i32 "$WORK/s5.out" 1)"
if [ "$S5_STATUS" != "1" ] || [ "$S5_ELFLEN" -le 176 ]; then
  echo "Stage 5 (linker) failed: status=$S5_STATUS elfLen=$S5_ELFLEN" >&2
  exit 1
fi

"$CORE_UTIL" dd if="$WORK/s5.out" bs=1 skip=256 count=$(( S5_ELFLEN * 4 )) status=none \
  | env -i PATH="" "$U32_TO_U8" > "$OUT"
"$FS_OPS" chmod 700 "$OUT"
