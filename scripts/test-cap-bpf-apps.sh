#!/bin/sh
# Runs all 6 apps/pure-gs/* under standalone zero-libc pure-kv seccomp-BPF sandbox
# (gs_cap_bpf_run.elf built from examples/cap-io-service/manifest.json via pure-gs/gs_cap_bpf_gen.elf).
# Verifies 6/6 exact output parity on zero and nz vectors and measures BPF overhead (ms/call).
set -eu

SCRIPT_DIR="$(cd "$(_dp="$0"; _dp="${_dp%/}"; case "$_dp" in "") printf '/\n' ;; */*) _dd="${_dp%/*}"; printf '%s\n' "${_dd:-/}" ;; *) printf '.\n' ;; esac)" && pwd)"
ROOT_DIR="$(cd "$SCRIPT_DIR/.." && pwd)"
BIN_DIR="$ROOT_DIR/selfhost-pure-gs/bin"
ENV_EXEC="$BIN_DIR/gs_env_exec.elf"
DRIVER_ELF="$BIN_DIR/gs_driver_p3.elf"
PACK="$BIN_DIR/gs_pack_le.elf"
OD="$BIN_DIR/gs_od_read.elf"
GEN="$SCRIPT_DIR/pure-gs/gs_cap_bpf_gen.elf"
MANIFEST="$ROOT_DIR/examples/cap-io-service/manifest.json"
DEFAULT_RUNNER="$ROOT_DIR/integration/cap-io-seccomp-pure-gs/gs_cap_bpf_run_proto.elf"
RUN_SRC="$ROOT_DIR/integration/cap-io-seccomp-pure-gs/gs_cap_bpf_run_proto.s"
RUN_RT="$ROOT_DIR/integration/cap-io-seccomp-pure-gs/gs_rt_seccomp.s"

for f in "$ENV_EXEC" "$DRIVER_ELF" "$PACK" "$OD" "$GEN" "$MANIFEST"; do
  [ -f "$f" ] || { echo "GS_CAP_BPF_APPS=FAIL missing=$f" >&2; exit 1; }
done
USE_GCC_REF=0
if [ -n "${GS_CAP_BPF_RUN_BIN:-}" ]; then
  [ -x "$GS_CAP_BPF_RUN_BIN" ] || { echo "GS_CAP_BPF_APPS=FAIL missing_or_nonexec=$GS_CAP_BPF_RUN_BIN" >&2; exit 1; }
elif [ "${GS_CAP_BPF_USE_GCC_REF:-0}" = "1" ] || [ ! -x "$DEFAULT_RUNNER" ]; then
  USE_GCC_REF=1
  [ -f "$RUN_SRC" ] || { echo "GS_CAP_BPF_APPS=FAIL missing=$RUN_SRC" >&2; exit 1; }
  if ! command -v gcc >/dev/null 2>&1; then
    echo "GS_CAP_BPF_APPS=FAIL reason=missing_gcc" >&2
    exit 1
  fi
fi

now_ms() {
  ns=$(date +%s%N 2>/dev/null || true)
  case "$ns" in
    *[!0-9]*|""|*N) printf '%s000\n' "$(date +%s)" ;;
    *) printf '%s\n' "$((ns / 1000000))" ;;
  esac
}

mkdir -p "$ROOT_DIR/.gs-cache"
WORK="$ROOT_DIR/.gs-cache/.cap-bpf-apps-$$"
rm -rf "$WORK"
mkdir -p "$WORK"
trap 'rm -rf "$WORK"' EXIT

hdr_u32() {
  while IFS= read -r _l || [ -n "$_l" ]; do
    case "$_l" in
      "#define $2 "[0-9]*|"#define $2	"[0-9]*)
        _r="${_l#\#define $2}"
        _r="${_r#"${_r%%[! 	]*}"}"
        _r="${_r%%[!0-9]*}"
        printf '%s\n' "$_r"
        break
        ;;
    esac
  done < "$1"
}

first_i64() {
  set -- $("$OD" i64)
  printf '%s\n' "${1:-}"
}

# 1. Generate pure-kv classic BPF header from manifest.json and select runner
#    (optional GS_CAP_BPF_RUN_BIN override allows verifying a prebuilt zero-libc runner
#     such as integration/cap-io-seccomp-pure-gs/gs_cap_bpf_run_proto.elf without deleting gs_cap_bpf_run.c)
"$GEN" "$MANIFEST" "$WORK/gs_cap_bpf_gen.h" --profile pure-kv --allow-stack-seccomp
BPF_INSNS="$(hdr_u32 "$WORK/gs_cap_bpf_gen.h" GS_CAP_BPF_INSNS)"
BPF_BYTES="$(hdr_u32 "$WORK/gs_cap_bpf_gen.h" GS_CAP_BPF_BYTES)"

if [ -n "${GS_CAP_BPF_RUN_BIN:-}" ]; then
  RUNNER="$GS_CAP_BPF_RUN_BIN"
  RUNNER_MODE="prebuilt"
elif [ "$USE_GCC_REF" = "1" ]; then
  RUNNER="$WORK/gs_cap_bpf_run.elf"
  RUNNER_MODE="gcc_ref"
  as --64 "$RUN_RT" -o "$WORK/gs_rt_seccomp.o"
  as --64 "$RUN_SRC" -o "$WORK/gs_cap_bpf_run_proto.o"
  ld -static --no-dynamic-linker -s -nostdlib -e _start -Ttext-segment=0x1000000 \
    "$WORK/gs_cap_bpf_run_proto.o" "$WORK/gs_rt_seccomp.o" -o "$RUNNER"
  chmod +x "$RUNNER"
else
  RUNNER="$DEFAULT_RUNNER"
  RUNNER_MODE="prebuilt"
fi

OPS_ORACLE="$ROOT_DIR/examples/zero-libc/ops_policy_oracle_gs.elf"
[ -x "$OPS_ORACLE" ] || { echo "GS_CAP_BPF_APPS=FAIL reason=missing_oracle" >&2; exit 1; }
_p32() { _v="$1"; printf "\\$(printf '%03o' $((_v & 255)))\\$(printf '%03o' $(((_v >> 8) & 255)))\\$(printf '%03o' $(((_v >> 16) & 255)))\\$(printf '%03o' $(((_v >> 24) & 255)))"; }
_i="$(readelf -lW "$RUNNER" 2>/dev/null | grep -c 'INTERP' || true)"
_d="$(readelf -SW "$RUNNER" 2>/dev/null | grep -c 'DYNAMIC' || true)"
_n="$(readelf -dW "$RUNNER" 2>/dev/null | grep -c 'NEEDED' || true)"
_res="$( { _p32 64; _p32 0; _p32 5; _p32 "$_i"; _p32 "$_d"; _p32 "$_n"; dd if=/dev/zero bs=240 count=1 2>/dev/null; } | env -i PATH="" "$OPS_ORACLE" | od -An -v -N 8 -t d4 | tr -s ' ' )"
set -- $_res
if [ "${1:-2}" != "0" ] || [ "${2:-0}" != "1" ]; then
  echo "GS_CAP_BPF_APPS=FAIL reason=runner_not_zero_libc rc=${1:-?} ok=${2:-?}" >&2
  exit 1
fi
RUNNER_BYTES="$("$SCRIPT_DIR/pure-gs/gs_fsize.elf" "$RUNNER")"

APPS="greenchat:16 office-managers-os:8 myvpn:15 slteshka:15 ledger:15 tender:6"
TOTAL=0
ZERO_OK=0
NZ_OK=0
SUM_RAW_MS=0
SUM_BPF_MS=0
RUNS=5

for spec in $APPS; do
  app="${spec%%:*}"
  scalars="${spec##*:}"
  src="$ROOT_DIR/apps/pure-gs/$app/main.gs"
  TOTAL=$((TOTAL + 1))

  # Flatten import std/* if present
  snap="$WORK/$app.snap.gs"
  _hi=0; while IFS= read -r _il || [ -n "$_il" ]; do case "$_il" in "import "*) _hi=1; break ;; esac; done < "$src"
  if [ "$_hi" -eq 1 ]; then
    deps="$WORK/$app.deps"
    "$ROOT_DIR/scripts/pure-gs/gs_build.elf" --list-deps "$src" > "$deps"
    printf '%s\n' "$src" >> "$deps"
    : > "$snap"
    while IFS= read -r df || [ -n "$df" ]; do
      [ -n "$df" ] || continue
      { while IFS= read -r _l || [ -n "$_l" ]; do _t="${_l#"${_l%%[! 	]*}"}"; case "$_t" in "import "*) ;; *) printf '%s\n' "$_l" ;; esac; done; } < "$df" >> "$snap"
    done < "$deps"
  else
    cp -f "$src" "$snap"
  fi

  # Lower Zero-MD semantic blocks (enum/machine/topology/law/node) via pure-GS semantic lowerer
  _has_sem=0
  while IFS= read -r _sl || [ -n "$_sl" ]; do
    _slt="${_sl#"${_sl%%[![:space:]]*}"}"
    case "$_slt" in "enum "*|"machine "*|"topology "*|"law "*|"node("*) _has_sem=1; break ;; esac
  done < "$snap"
  if [ "$_has_sem" -eq 1 ] && [ -x "$SCRIPT_DIR/pure-gs/gs_semantic_lower_cli.elf" ]; then
    "$SCRIPT_DIR/pure-gs/gs_semantic_lower_cli.elf" "$snap" "$snap.sem" || { echo "GS_CAP_BPF_APPS=FAIL app=$app reason=semantic_lower_failed" >&2; exit 1; }
    mv -f "$snap.sem" "$snap"
  fi

  elf="$WORK/$app.elf"
  "$ENV_EXEC" "$DRIVER_ELF" --det-compile "$snap" "$elf" --ordinal -1 --regions 0 --scalars "$scalars" --bool-mask 0 --scalar-result >/dev/null
  elf_sz="$("$SCRIPT_DIR/pure-gs/gs_fsize.elf" "$elf")"

  in_zero="$WORK/$app.zero.in"
  dd if=/dev/zero bs=8 count="$scalars" of="$in_zero" 2>/dev/null
  in_nz="$WORK/$app.nz.in"
  nz_args=""
  i=1
  while [ "$i" -le "$scalars" ]; do
    nz_args="$nz_args $i"
    i=$((i + 1))
  done
  # shellcheck disable=SC2086
  "$PACK" u64 $nz_args > "$in_nz"

  raw_z="$("$ENV_EXEC" "$elf" < "$in_zero" | first_i64)"
  bpf_z="$("$ENV_EXEC" "$RUNNER" "$elf" < "$in_zero" | first_i64)"
  raw_nz="$("$ENV_EXEC" "$elf" < "$in_nz" | first_i64)"
  bpf_nz="$("$ENV_EXEC" "$RUNNER" "$elf" < "$in_nz" | first_i64)"

  if [ -n "$raw_z" ] && [ "$raw_z" = "$bpf_z" ]; then
    ZERO_OK=$((ZERO_OK + 1))
  else
    echo "GS_CAP_BPF_APPS=FAIL app=$app vector=zero raw=$raw_z bpf=$bpf_z" >&2
    exit 1
  fi
  if [ -n "$raw_nz" ] && [ "$raw_nz" = "$bpf_nz" ]; then
    NZ_OK=$((NZ_OK + 1))
  else
    echo "GS_CAP_BPF_APPS=FAIL app=$app vector=nz raw=$raw_nz bpf=$bpf_nz" >&2
    exit 1
  fi

  # Latency measurement (RUNS calls each)
  t0=$(now_ms)
  r=0
  while [ "$r" -lt "$RUNS" ]; do
    "$ENV_EXEC" "$elf" < "$in_nz" >/dev/null
    r=$((r + 1))
  done
  t1=$(now_ms)
  raw_ms=$((t1 - t0))

  t2=$(now_ms)
  r=0
  while [ "$r" -lt "$RUNS" ]; do
    "$ENV_EXEC" "$RUNNER" "$elf" < "$in_nz" >/dev/null
    r=$((r + 1))
  done
  t3=$(now_ms)
  bpf_ms=$((t3 - t2))

  SUM_RAW_MS=$((SUM_RAW_MS + raw_ms))
  SUM_BPF_MS=$((SUM_BPF_MS + bpf_ms))

  printf 'BPF_APP=%-18s abi=%2dq elf=%6sB zero=%s nz=%s raw_%dx=%3dms bpf_%dx=%3dms parity=OK\n' \
    "$app" "$scalars" "$elf_sz" "$bpf_z" "$bpf_nz" "$RUNS" "$raw_ms" "$RUNS" "$bpf_ms"
done

printf 'GS_CAP_BPF_APPS=PASS apps=%d/%d zero_parity=%d/%d nz_parity=%d/%d runner_mode=%s runner=%sB bpf=%sinsns/%sB runs=%d total_raw_ms=%d total_bpf_ms=%d zero_libc=1\n' \
  "$TOTAL" "$TOTAL" "$ZERO_OK" "$TOTAL" "$NZ_OK" "$TOTAL" "$RUNNER_MODE" "$RUNNER_BYTES" "$BPF_INSNS" "$BPF_BYTES" "$RUNS" "$SUM_RAW_MS" "$SUM_BPF_MS"
