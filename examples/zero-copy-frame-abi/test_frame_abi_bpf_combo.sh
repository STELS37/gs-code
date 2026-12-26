#!/bin/sh
# Runs all 6/6 Zero-Copy Frame ABI v1 wrapped apps/pure-gs/* under the standalone
# zero-libc pure-kv seccomp-BPF runner (gs_cap_bpf_run.elf with --allow-stack-seccomp).
# Verifies 6/6 exact raw-vs-BPF parity (valid frame + 4/4 negative header codes) and latency.
set -eu

REPO_ROOT="$(CDPATH= cd -- "$(dirname -- "$0")/../.." && pwd)"
COMPILER="$REPO_ROOT/scripts/gs-selfhost-compile.sh"
BIN_DIR="$REPO_ROOT/selfhost-pure-gs/bin"
ENV_EXEC="$BIN_DIR/gs_env_exec.elf"
PACK_LE="$BIN_DIR/gs_pack_le.elf"
GEN="$REPO_ROOT/scripts/gs-cap-bpf-gen.sh"
MANIFEST="$REPO_ROOT/examples/cap-io-service/manifest.json"
RUN_SRC="$REPO_ROOT/examples/cap-io-service/gs_cap_bpf_run.c"
FABI_DIR="$REPO_ROOT/examples/zero-copy-frame-abi"

for f in "$ENV_EXEC" "$PACK_LE" "$GEN" "$MANIFEST" "$RUN_SRC"; do
  [ -f "$f" ] || { echo "GS_FRAME_ABI_BPF_COMBO=FAIL missing=$f" >&2; exit 1; }
done
if ! command -v gcc >/dev/null 2>&1; then
  echo "GS_FRAME_ABI_BPF_COMBO=FAIL reason=missing_gcc" >&2
  exit 1
fi

now_ms() {
  ns=$(date +%s%N 2>/dev/null || true)
  case "$ns" in
    *[!0-9]*|""|*N) printf '%s000\n' "$(date +%s)" ;;
    *) printf '%s\n' "$((ns / 1000000))" ;;
  esac
}

mkdir -p "$REPO_ROOT/.gs-cache"
WORK="$REPO_ROOT/.gs-cache/.fabi-bpf-combo-$$"
rm -rf "$WORK"
mkdir -p "$WORK"
trap 'rm -rf "$WORK"' EXIT HUP INT TERM

hdr_u32() {
  sed -n "s/^#define $2[[:space:]]*\([0-9][0-9]*\)U*.*/\1/p" "$1" | head -n 1
}

OPS_ORACLE="$REPO_ROOT/examples/zero-libc/ops_policy_oracle_gs.elf"
[ -x "$OPS_ORACLE" ] || { echo "GS_FRAME_ABI_BPF_COMBO=FAIL missing=$OPS_ORACLE" >&2; exit 1; }
_p32() {
  _v="$1"
  printf "\\$(printf '%03o' $((_v & 255)))\\$(printf '%03o' $(((_v >> 8) & 255)))\\$(printf '%03o' $(((_v >> 16) & 255)))\\$(printf '%03o' $(((_v >> 24) & 255)))"
}
check_zero_libc() {
  _i="$(readelf -lW "$1" 2>/dev/null | grep -c 'INTERP' || true)"
  _d="$(readelf -SW "$1" 2>/dev/null | grep -c 'DYNAMIC' || true)"
  _n="$(readelf -dW "$1" 2>/dev/null | grep -c 'NEEDED' || true)"
  _res="$( { _p32 64; _p32 0; _p32 5; _p32 "$_i"; _p32 "$_d"; _p32 "$_n"; dd if=/dev/zero bs=240 count=1 2>/dev/null; } | env -i PATH="" "$OPS_ORACLE" | od -An -v -N 8 -t d4 | tr -s ' ' )"
  set -- $_res
  if [ "${1:-2}" != "0" ] || [ "${2:-0}" != "1" ]; then
    echo "GS_FRAME_ABI_BPF_COMBO=FAIL reason=not_zero_libc file=$1 INTERP=$_i DYN=$_d NEEDED=$_n" >&2
    exit 1
  fi
}

pack_i32_le() {
  for _v in "$@"; do
    "$PACK_LE" u64 "$_v" | head -c 4
  done
}

read_i64_le() {
  od -An -td8 | tr -d ' \t\r\n'
}

resolve_imports() {
  _in="$1"; _out="$2"
  : > "$_out"
  for _m in $(grep '^import std/' "$_in" 2>/dev/null | sed 's/^import //'); do
    cat "$REPO_ROOT/${_m}.gs" >> "$_out"
    printf '\n' >> "$_out"
  done
  grep -v '^import std/' "$_in" >> "$_out"
}

# 1. Build standalone zero-libc pure-kv seccomp-BPF runner (--allow-stack-seccomp)
sh "$GEN" "$MANIFEST" "$WORK/gs_cap_bpf_gen.h" --profile pure-kv --allow-stack-seccomp
BPF_INSNS="$(hdr_u32 "$WORK/gs_cap_bpf_gen.h" GS_CAP_BPF_INSNS)"
BPF_BYTES="$(hdr_u32 "$WORK/gs_cap_bpf_gen.h" GS_CAP_BPF_BYTES)"
RUNNER="$WORK/gs_cap_bpf_run.elf"
gcc -nostdlib -static -Os -ffreestanding -fno-builtin -fno-stack-protector -fno-asynchronous-unwind-tables \
  -Wl,-Ttext-segment=0x1000000 -I"$WORK" "$RUN_SRC" -o "$RUNNER"
check_zero_libc "$RUNNER"
RUNNER_BYTES="$(wc -c < "$RUNNER" | tr -d ' ')"

MAGIC=1196639793
RUNS=10
TOTAL=0
SUM_RAW_MS=0
SUM_BPF_MS=0

verify_app() {
  _app="$1"
  _elf="$2"
  _slots="$3"
  _mode="$4" # i32 or u64_pairs
  shift 4
  # remaining args are the payload values (14 for myvpn, N for u64_pairs)
  _elf_sz="$(wc -c < "$_elf" | tr -d ' ')"
  _in_ok="$WORK/${_app}.ok.in"

  if [ "$_mode" = "i32" ]; then
    {
      "$PACK_LE" u64 $((_slots + 4))
      pack_i32_le "$MAGIC" 1 1 "$_slots" "$@" 0 0
    } > "$_in_ok"
  else
    {
      "$PACK_LE" u64 $((_slots + 4))
      pack_i32_le "$MAGIC" 1 1 "$_slots"
      "$PACK_LE" u64 "$@"
    } > "$_in_ok"
  fi

  _raw="$("$ENV_EXEC" "$_elf" < "$_in_ok" | read_i64_le)"
  _bpf="$("$ENV_EXEC" "$RUNNER" "$_elf" < "$_in_ok" | read_i64_le)"
  [ -n "$_raw" ] && [ "$_raw" = "$_bpf" ] || {
    echo "GS_FRAME_ABI_BPF_COMBO=FAIL app=$_app case=ok raw=$_raw bpf=$_bpf" >&2
    exit 1
  }

  # 4/4 negative header validation checks under both raw and BPF
  _neg=0
  for _tc in \
    "0 1 1 $_slots -1" \
    "$MAGIC 2 1 $_slots -2" \
    "$MAGIC 1 1 5 -3" \
    "$MAGIC 1 9 $_slots -4"
  do
    set -- $_tc
    _m="$1"; _v="$2"; _o="$3"; _l="$4"; _exp="$5"
    _in_neg="$WORK/${_app}.neg.in"
    if [ "$_mode" = "i32" ]; then
      {
        "$PACK_LE" u64 $((_slots + 4))
        pack_i32_le "$_m" "$_v" "$_o" "$_l" 40 10 50 10 10 10 3 0 0 0 0 0 1 0 0 0
      } > "$_in_neg"
    else
      {
        "$PACK_LE" u64 $((_slots + 4))
        pack_i32_le "$_m" "$_v" "$_o" "$_l"
        dd if=/dev/zero bs=8 count=$((_slots / 2)) 2>/dev/null
      } > "$_in_neg"
    fi
    _r_neg="$("$ENV_EXEC" "$_elf" < "$_in_neg" | read_i64_le)"
    _b_neg="$("$ENV_EXEC" "$RUNNER" "$_elf" < "$_in_neg" | read_i64_le)"
    [ "$_r_neg" = "$_exp" ] && [ "$_b_neg" = "$_exp" ] || {
      echo "GS_FRAME_ABI_BPF_COMBO=FAIL app=$_app case=neg exp=$_exp raw=$_r_neg bpf=$_b_neg" >&2
      exit 1
    }
    _neg=$((_neg + 1))
  done

  # Latency measurement (RUNS calls each)
  _t0=$(now_ms)
  _r=0
  while [ "$_r" -lt "$RUNS" ]; do
    "$ENV_EXEC" "$_elf" < "$_in_ok" >/dev/null
    _r=$((_r + 1))
  done
  _t1=$(now_ms)
  _raw_ms=$((_t1 - _t0))

  _t2=$(now_ms)
  _r=0
  while [ "$_r" -lt "$RUNS" ]; do
    "$ENV_EXEC" "$RUNNER" "$_elf" < "$_in_ok" >/dev/null
    _r=$((_r + 1))
  done
  _t3=$(now_ms)
  _bpf_ms=$((_t3 - _t2))

  SUM_RAW_MS=$((SUM_RAW_MS + _raw_ms))
  SUM_BPF_MS=$((SUM_BPF_MS + _bpf_ms))
  TOTAL=$((TOTAL + 1))

  printf 'FABI_BPF_APP=%-18s slots=%2d elf=%6sB out=%s neg=%d/4 raw_%dx=%3dms bpf_%dx=%3dms parity=OK\n' \
    "$_app" "$_slots" "$_elf_sz" "$_bpf" "$_neg" "$RUNS" "$_raw_ms" "$RUNS" "$_bpf_ms"
}

# Build & verify 1. myvpn (16 i32 slots, ordinal 4)
MYVPN_ELF="$WORK/myvpn.elf"
sh "$COMPILER" "$FABI_DIR/myvpn_frame_parity.gs" "$MYVPN_ELF" --ordinal 4 --regions 1 --scalars 0 --geo 64,0,0 --scalar-result >/dev/null
check_zero_libc "$MYVPN_ELF"
verify_app "myvpn" "$MYVPN_ELF" 16 i32 40 10 50 10 10 10 3 0 0 0 0 0 1 0

# Build & verify 2-6. greenchat (16q->32), ledger (15q->30), slteshka (15q->30), tender (6q->12), office-managers-os (8q->16)
build_and_verify_wrapped() {
  _app="$1"; _wrap="$2"; _slots="$3"
  shift 3
  _ref="$WORK/${_app}.ref.gs"
  _src="$WORK/${_app}.frame.gs"
  _elf="$WORK/${_app}.elf"
  resolve_imports "$REPO_ROOT/apps/pure-gs/${_app}/main.gs" "$_ref"
  { cat "$_ref"; printf '\n'; cat "$FABI_DIR/${_wrap}"; } > "$_src"
  sh "$COMPILER" "$_src" "$_elf" --ordinal -1 --regions 1 --scalars 0 --geo 64,0,0 --scalar-result >/dev/null
  check_zero_libc "$_elf"
  verify_app "$_app" "$_elf" "$_slots" u64_pairs "$@"
}

build_and_verify_wrapped "greenchat" "greenchat_frame_wrapper.gs" 32 1 1 10 1 100 100 1 200 100 50000 1 1 250 100 50000 0
build_and_verify_wrapped "ledger" "ledger_frame_wrapper.gs" 30 1 1 0 1 3 0 0 100 100 1 1 1 10 1 0
build_and_verify_wrapped "slteshka" "slteshka_frame_wrapper.gs" 30 1 1 3 1 2 4 0 1 2 3 4 5 100 200 300
build_and_verify_wrapped "tender" "tender_frame_wrapper.gs" 12 307 1 2 3 65 0
build_and_verify_wrapped "office-managers-os" "office_managers_frame_wrapper.gs" 16 1 0 1 1 1 2 3 4

printf 'GS_FRAME_ABI_BPF_COMBO=PASS apps=%d/6 neg=24/24 runner=%sB bpf=%sinsns/%sB runs=%d total_raw_ms=%d total_bpf_ms=%d zero_libc=1\n' \
  "$TOTAL" "$RUNNER_BYTES" "$BPF_INSNS" "$BPF_BYTES" "$RUNS" "$SUM_RAW_MS" "$SUM_BPF_MS"
