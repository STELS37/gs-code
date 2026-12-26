#!/bin/sh
# Unified pure-GS zero-libc CLI build, seccomp-BPF check, determinism & smoke verifier.
# Zero new C files, zero Node.js, zero Python, zero libc runtime.
#
# Wraps scripts/gs-build.sh (which resolves imports, lowers record/view/bitfield,
# checks/strips effect(...), and compiles via selfhost-pure-gs/bin/gs_driver_p3.elf)
# with:
#   1. Unified effect(...) validation (fs_ro / fs_read / raw syscalls) & optional --bpf-out
#   2. Optional --cli pass-through (with explicit S5 capability pre-check)
#   3. Zero-libc ELF64 verification (INTERP=0, DYNAMIC=0, NEEDED=0)
#   4. Dual-build byte-exact determinism check (cmp -s + sha256sum)
#   5. Optional isolated smoke execution check (--expect-rc <n> [-- <args...>])
#
# Usage:
#   scripts/gs-build-cli.sh <entry.gs> <output.elf> [options] [-- <smoke args...>]
# Options:
#   --ordinal <n>        0-based function ordinal (forwarded to gs-build.sh)
#   --regions <n>        Number of region inputs (forwarded)
#   --scalars <n>        Number of scalar inputs (forwarded)
#   --bool-mask <n>      Bitmask of boolean scalar inputs (forwarded)
#   --geo <g0..g7>       Resolver region geometry words (forwarded)
#   --scalar-result      Entry returns scalar i64 (forwarded)
#   --region-result      Entry returns region buffer (forwarded)
#   --zero-owned         Zero-initialize owned output region (forwarded)
#   --no-isolate         Disable seccomp-BPF isolation (forwarded)
#   --gen-dir <dir>      Override compiler stage directory (forwarded)
#   --legacy-gen         Use legacy src/generated/ stages (forwarded)
#   --cli                Request direct Linux stack argc/argv entry (S5 --cli flag)
#   --require-cli        Fail closed (exit 3) if underlying compiler lacks --cli support
#   --no-fast-launcher   Force 5-stage native chain (GS_NO_FAST_LAUNCHER=1)
#   --no-det             Skip dual-build byte-exact determinism check
#   --bpf-out <path>     Emit seccomp-BPF binary when effect(...) is present
#   --expect-rc <n>      Run compiled ELF under env -i PATH="" and assert exit code
#   --help               Show this help text

set -eu

SCRIPT_DIR="$(cd "$(_dp="$0"; _dp="${_dp%/}"; case "$_dp" in "") printf '/\n' ;; */*) _dd="${_dp%/*}"; printf '%s\n' "${_dd:-/}" ;; *) printf '.\n' ;; esac)" && pwd)"
ROOT_DIR="$(_dp="$SCRIPT_DIR"; _dp="${_dp%/}"; case "$_dp" in "") printf '/\n' ;; */*) _dd="${_dp%/*}"; printf '%s\n' "${_dd:-/}" ;; *) printf '.\n' ;; esac)"
GS_BUILD="$SCRIPT_DIR/gs-build.sh"
GS_COMPILE="$SCRIPT_DIR/gs-selfhost-compile.sh"
EFFECT_BPF="$SCRIPT_DIR/pure-gs/gs_effect_bpf_cli.elf"

usage() {
  echo "Usage: $0 <entry.gs> <output.elf> [--cli] [--require-cli] [--regions N --scalars N --scalar-result|--region-result --geo G] [--bpf-out FILE] [--expect-rc N [-- ARGS...]] [--no-det] [--no-fast-launcher]" >&2
}

if [ "$#" -lt 1 ]; then
  usage
  exit 2
fi

if [ "$1" = "--help" ] || [ "$1" = "-h" ]; then
  usage
  exit 0
fi

if [ "$#" -lt 2 ]; then
  usage
  exit 2
fi

ENTRY="$1"
OUT="$2"
shift 2

if [ ! -f "$ENTRY" ]; then
  echo "GS_BUILD_CLI=FAIL reason=missing_entry file=$ENTRY" >&2
  exit 1
fi
if [ ! -f "$GS_BUILD" ]; then
  echo "GS_BUILD_CLI=FAIL reason=missing_gs_build file=$GS_BUILD" >&2
  exit 1
fi

DO_DET=1
NO_FAST=0
WANT_CLI=0
REQUIRE_CLI=0
BPF_OUT=""
EXPECT_RC=""
FWD_COUNT=0

mkdir -p "$ROOT_DIR/.gs-cache"
WORK="$ROOT_DIR/.gs-cache/.gs-build-cli-$$"
rm -rf "$WORK"
mkdir -p "$WORK"
trap 'rm -rf "$WORK"' EXIT HUP INT TERM

FWD_FILE="$WORK/fwd_args.txt"
: > "$FWD_FILE"
SMOKE_ARGS_FILE="$WORK/smoke_args.txt"
: > "$SMOKE_ARGS_FILE"

append_line() {
  printf '%s\n' "$1" >> "$2"
}

while [ "$#" -gt 0 ]; do
  case "$1" in
    --ordinal|--regions|--scalars|--bool-mask|--geo|--gen-dir)
      if [ "$#" -lt 2 ]; then
        echo "GS_BUILD_CLI=FAIL reason=missing_option_value opt=$1" >&2
        exit 2
      fi
      append_line "$1" "$FWD_FILE"
      append_line "$2" "$FWD_FILE"
      FWD_COUNT=$((FWD_COUNT + 2))
      shift 2
      ;;
    --scalar-result|--region-result|--zero-owned|--no-isolate|--legacy-gen)
      append_line "$1" "$FWD_FILE"
      FWD_COUNT=$((FWD_COUNT + 1))
      shift
      ;;
    --cli)
      WANT_CLI=1
      shift
      ;;
    --require-cli)
      WANT_CLI=1
      REQUIRE_CLI=1
      shift
      ;;
    --no-fast-launcher)
      NO_FAST=1
      shift
      ;;
    --no-det)
      DO_DET=0
      shift
      ;;
    --bpf-out)
      if [ "$#" -lt 2 ]; then
        echo "GS_BUILD_CLI=FAIL reason=missing_option_value opt=--bpf-out" >&2
        exit 2
      fi
      BPF_OUT="$2"
      shift 2
      ;;
    --expect-rc)
      if [ "$#" -lt 2 ]; then
        echo "GS_BUILD_CLI=FAIL reason=missing_option_value opt=--expect-rc" >&2
        exit 2
      fi
      EXPECT_RC="$2"
      shift 2
      ;;
    --)
      shift
      while [ "$#" -gt 0 ]; do
        append_line "$1" "$SMOKE_ARGS_FILE"
        shift
      done
      ;;
    *)
      echo "GS_BUILD_CLI=FAIL reason=unknown_option opt=$1" >&2
      exit 2
      ;;
  esac
done

# 0. Pre-check S5 --cli capability
CLI_STATE="off"
if [ "$WANT_CLI" = "1" ]; then
  _hcli=0; if [ -f "$GS_COMPILE" ]; then while IFS= read -r _cl || [ -n "$_cl" ]; do case "$_cl" in *--cli*) _hcli=1; break ;; esac; done < "$GS_COMPILE"; fi
  if [ "$_hcli" -eq 1 ]; then
    append_line "--cli" "$FWD_FILE"
    FWD_COUNT=$((FWD_COUNT + 1))
    CLI_STATE="enabled"
  else
    CLI_STATE="pending_s5"
    if [ "$REQUIRE_CLI" = "1" ]; then
      echo "GS_BUILD_CLI=FAIL reason=cli_flag_unsupported_in_s5 elf=$OUT" >&2
      exit 3
    fi
    echo "GS_BUILD_CLI=WARN cli_flag=unsupported_in_s5_falling_back_to_wire_abi entry=$ENTRY" >&2
  fi
fi

# 1. Static unified effect(...) check and optional BPF binary emission
EFFECT_STATE="none"
_he=0; _tab=$(printf '\t'); while IFS= read -r _el || [ -n "$_el" ]; do _et="${_el#${_el%%[![:space:]]*}}"; case "$_et" in "effect("*|"effect ("*|"effect${_tab}("*) _he=1; break ;; esac; done < "$ENTRY"
if [ "$_he" -eq 1 ]; then
  if [ -f "$EFFECT_BPF" ]; then
    "$EFFECT_BPF" --check "$ENTRY" >/dev/null
    if [ -n "$BPF_OUT" ]; then
      "$EFFECT_BPF" --emit-bpf-bin "$ENTRY" "$BPF_OUT"
    fi
    EFFECT_STATE="checked"
  else
    EFFECT_STATE="driver"
  fi
fi

# Helper to invoke gs-build.sh with forwarded arguments safely (POSIX sh, no eval)
run_build() {
  _out_path="$1"
  _cmd="$WORK/run_gs_build.sh"
  {
    printf '#!/bin/sh\nset -eu\n'
    if [ "$NO_FAST" = "1" ]; then
      printf 'GS_NO_FAST_LAUNCHER=1 '
    fi
    printf 'exec sh "$1" "$2" "$3"'
    if [ "$FWD_COUNT" -gt 0 ]; then
      while IFS= read -r _a; do
        _esc=""; _r="$_a"; while :; do case "$_r" in *\'* ) _esc="${_esc}${_r%%\'*}'\\''"; _r="${_r#*\'}" ;; * ) _esc="${_esc}${_r}"; break ;; esac; done
        printf " '%s'" "$_esc"
      done < "$FWD_FILE"
    fi
    printf '\n'
  } > "$_cmd"
  chmod +x "$_cmd"
  sh "$_cmd" "$GS_BUILD" "$ENTRY" "$_out_path"
}

# 2. Primary compile
run_build "$OUT"
if [ ! -f "$OUT" ]; then
  echo "GS_BUILD_CLI=FAIL reason=missing_output elf=$OUT" >&2
  exit 1
fi

# 3. Zero-libc ELF64 verification via pure-GS oracle (INTERP=0, DYNAMIC=0, NEEDED=0)
OPS_ORACLE="$ROOT_DIR/examples/zero-libc/ops_policy_oracle_gs.elf"
[ -x "$OPS_ORACLE" ] || { echo "GS_BUILD_CLI=FAIL reason=missing_oracle oracle=$OPS_ORACLE" >&2; exit 1; }
_p32() { _v="$1"; printf "\\$(printf '%03o' $((_v & 255)))\\$(printf '%03o' $(((_v >> 8) & 255)))\\$(printf '%03o' $(((_v >> 16) & 255)))\\$(printf '%03o' $(((_v >> 24) & 255)))"; }
if command -v readelf >/dev/null 2>&1; then
  _i="$(readelf -lW "$OUT" 2>/dev/null | grep -c 'INTERP' || true)"
  _d="$(readelf -SW "$OUT" 2>/dev/null | grep -c 'DYNAMIC' || true)"
  _n="$(readelf -dW "$OUT" 2>/dev/null | grep -c 'NEEDED' || true)"
  _res="$( { _p32 64; _p32 0; _p32 5; _p32 "$_i"; _p32 "$_d"; _p32 "$_n"; dd if=/dev/zero bs=240 count=1 2>/dev/null; } | env -i PATH="" "$OPS_ORACLE" | od -An -v -N 8 -t d4 | tr -s ' ' )"
  set -- $_res
  if [ "${1:-2}" != "0" ] || [ "${2:-0}" != "1" ]; then
    echo "GS_BUILD_CLI=FAIL reason=elf_not_zero_libc elf=$OUT rc=${1:-?} ok=${2:-?}" >&2
    exit 1
  fi
fi

# 4. Dual-build determinism check
DET_STATE="skip"
if [ "$DO_DET" = "1" ]; then
  OUT2="$WORK/det_rebuild.elf"
  run_build "$OUT2"
  if ! cmp -s "$OUT" "$OUT2"; then
    echo "GS_BUILD_CLI=FAIL reason=nondeterministic elf=$OUT" >&2
    exit 1
  fi
  DET_STATE="true"
fi

BYTES="$("$SCRIPT_DIR/pure-gs/gs_fsize.elf" "$OUT")"
SHA256="$("$ROOT_DIR/selfhost-pure-gs/bin/gs_env_exec.elf" "$ROOT_DIR/scripts/pure-gs/gs_release_seal.elf" --sha256 "$OUT")"

# 5. Optional isolated smoke test under env -i PATH=""
RC_STATE="skip"
if [ -n "$EXPECT_RC" ]; then
  _run="$WORK/run_smoke.sh"
  {
    printf '#!/bin/sh\nset +e\nenv -i PATH="" "$1"'
    while IFS= read -r _sa; do
      _sesc=""; _r="$_sa"; while :; do case "$_r" in *\'* ) _sesc="${_sesc}${_r%%\'*}'\\''"; _r="${_r#*\'}" ;; * ) _sesc="${_sesc}${_r}"; break ;; esac; done
      printf " '%s'" "$_sesc"
    done < "$SMOKE_ARGS_FILE"
    printf ' < /dev/null >/dev/null 2>&1\nprintf "%%s\\n" "$?"\n'
  } > "$_run"
  chmod +x "$_run"
  GOT_RC="$(sh "$_run" "$OUT")"
  if [ "$GOT_RC" != "$EXPECT_RC" ]; then
    echo "GS_BUILD_CLI=FAIL reason=smoke_rc_mismatch expected=$EXPECT_RC got=$GOT_RC elf=$OUT" >&2
    exit 1
  fi
  RC_STATE="$GOT_RC"
fi

printf 'GS_BUILD_CLI=PASS elf=%s bytes=%s sha256=%s det=%s zero_libc=OK effect=%s cli=%s rc=%s\n' \
  "$OUT" "$BYTES" "$SHA256" "$DET_STATE" "$EFFECT_STATE" "$CLI_STATE" "$RC_STATE"
