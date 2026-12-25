#!/bin/sh
# Thin pure-POSIX I/O launcher for zero-libc Authoring Kernel v2 ELF64.
# All AST/text transformations and WP precondition repair execute directly
# inside zero-libc freestanding ELF64 binaries:
#   - selfhost-pure-gs/gates/native-authoring-kernel-v2/gs_native_authoring_core.elf
#   - selfhost-pure-gs/gates/native-authoring-kernel-v2/gs_native_wp_repair_core.elf
#   - tools/gs-native-authoring/gs_authoring_kernel.elf (pure-GS bitmask classifier)
# Zero Node.js, zero Python, zero sed, zero awk, zero perl, zero ruby.
#
# Usage:
#   scripts/gs autofix [--json] [--check] [--repair] [--deterministic] [--max-passes N] [--build] [--selftest] [--classify] <file.gs|->

set -eu

case "$0" in */*) _sd=${0%/*};; *) _sd=.;; esac
TOOL_DIR=$(CDPATH= cd -- "$_sd" && pwd)
ROOT=$(CDPATH= cd -- "$TOOL_DIR/../.." && pwd)
KERNEL_SRC="$TOOL_DIR/authoring_kernel.gs"
KERNEL_ELF="$TOOL_DIR/gs_authoring_kernel.elf"
CORE_DIR="$ROOT/selfhost-pure-gs/gates/native-authoring-kernel-v2"
AUTH_CORE="$CORE_DIR/gs_native_authoring_core.elf"
WP_CORE="$CORE_DIR/gs_native_wp_repair_core.elf"
COMPILER="$ROOT/scripts/gs-selfhost-compile.sh"
ENV_EXEC="$ROOT/selfhost-pure-gs/bin/gs_env_exec.elf"
PACK_LE="$ROOT/selfhost-pure-gs/bin/gs_pack_le.elf"
U8_TO_I32="$ROOT/selfhost-pure-gs/bin/gs_u8_to_i32le.elf"
OD_READ="$ROOT/selfhost-pure-gs/bin/gs_od_read.elf"
CORE_UTIL="$ROOT/selfhost-pure-gs/bin/gs_core_util.elf"

JSON_MODE=0
CHECK_MODE=0
REPAIR_MODE=0
DET_MODE=0
BUILD_MODE=0
SELFTEST_MODE=0
CLASSIFY_MODE=0
MAX_PASSES=""
TARGET=""

while [ "$#" -gt 0 ]; do
  case "$1" in
    --json) JSON_MODE=1; shift ;;
    --check) CHECK_MODE=1; shift ;;
    --repair) REPAIR_MODE=1; shift ;;
    --deterministic) DET_MODE=1; shift ;;
    --build) BUILD_MODE=1; shift ;;
    --selftest) SELFTEST_MODE=1; shift ;;
    --classify) CLASSIFY_MODE=1; shift ;;
    --max-passes)
      shift
      [ "$#" -gt 0 ] || { echo "Missing value for --max-passes" >&2; exit 2; }
      MAX_PASSES="$1"
      shift
      ;;
    -h|--help)
      cat << 'EOF'
Usage: scripts/gs autofix [--json] [--check] [--repair] [--deterministic] [--max-passes N] [--build] [--selftest] [--classify] <file.gs|->

Thin pure-POSIX launcher for the zero-libc Authoring Kernel v2 ELF64 subsystem.
  --json          Emit strict schema-validated JSON from the zero-libc ELF64 kernel
  --check         Exit 1 if normalization changes input or residual errors remain
  --repair        Run WP precondition synthesis (gs_native_wp_repair_core.elf) after autofix
  --deterministic Zero elapsedUs for reproducible JSON output
  --max-passes N  Limit kernel autofix iterations (default: 40)
  --build         Rebuild pure-GS classifier and zero-libc authoring/WP ELF64 kernels
  --selftest      Run built-in selftests on both zero-libc ELF64 kernels
  --classify      Print pure-GS gs_authoring_kernel.elf bitmask signal for input
EOF
      exit 0
      ;;
    -) TARGET="-"; shift ;;
    -*)
      echo "Unknown option: $1" >&2
      exit 2
      ;;
    *)
      TARGET="$1"
      shift
      ;;
  esac
done

if [ "$BUILD_MODE" -eq 1 ]; then
  sh "$COMPILER" "$KERNEL_SRC" "$KERNEL_ELF" --ordinal 0 --regions 1 --scalars 0 --geo 65536,0,0 --scalar-result
  chmod 755 "$KERNEL_ELF"
  sh "$CORE_DIR/build_and_test.sh"
  if [ -z "$TARGET" ] && [ "$SELFTEST_MODE" -eq 0 ] && [ "$CLASSIFY_MODE" -eq 0 ]; then
    exit 0
  fi
fi

if [ "$SELFTEST_MODE" -eq 1 ]; then
  [ -x "$AUTH_CORE" ] || { echo "Missing $AUTH_CORE" >&2; exit 1; }
  [ -x "$WP_CORE" ] || { echo "Missing $WP_CORE" >&2; exit 1; }
  env -i PATH="" "$AUTH_CORE" --selftest
  env -i PATH="" "$WP_CORE" --selftest
  if [ -z "$TARGET" ] && [ "$CLASSIFY_MODE" -eq 0 ]; then
    exit 0
  fi
fi

[ -x "$AUTH_CORE" ] || { echo "Missing executable $AUTH_CORE" >&2; exit 1; }

if [ -z "$TARGET" ]; then
  TARGET="-"
fi

TMPDIR_AF="$(mktemp -d "${TMPDIR:-/tmp}/gs-autofix.XXXXXX")"
trap 'rm -rf "$TMPDIR_AF"' EXIT HUP INT TERM

IN_FILE="$TMPDIR_AF/input.gs"
if [ "$TARGET" = "-" ]; then
  cat > "$IN_FILE"
else
  [ -f "$TARGET" ] || { echo "Missing input file: $TARGET" >&2; exit 1; }
  cat "$TARGET" > "$IN_FILE"
fi

if [ "$CLASSIFY_MODE" -eq 1 ]; then
  [ -x "$KERNEL_ELF" ] || { echo "Missing executable $KERNEL_ELF" >&2; exit 1; }
  SRC_LEN="$("$CORE_UTIL" size "$IN_FILE")"
  K_SRC="$IN_FILE"
  K_LEN="$SRC_LEN"
  if [ "$K_LEN" -gt 65536 ]; then
    head -c 65536 "$IN_FILE" > "$TMPDIR_AF/k.slice"
    K_SRC="$TMPDIR_AF/k.slice"
    K_LEN=65536
  fi
  {
    "$PACK_LE" u64 "$K_LEN"
    if [ "$K_LEN" -gt 0 ]; then
      "$ENV_EXEC" "$U8_TO_I32" < "$K_SRC"
    fi
  } > "$TMPDIR_AF/k.in"
  KERNEL_SIGNAL=0
  if "$ENV_EXEC" "$KERNEL_ELF" < "$TMPDIR_AF/k.in" > "$TMPDIR_AF/k.out" 2>/dev/null && [ -s "$TMPDIR_AF/k.out" ]; then
    _sig="$("$OD_READ" i64 < "$TMPDIR_AF/k.out")"
    KERNEL_SIGNAL="${_sig%% *}"
    [ -n "$KERNEL_SIGNAL" ] || KERNEL_SIGNAL=0
  fi
  echo "KERNEL_SIGNAL=$KERNEL_SIGNAL"
  exit 0
fi

set -- --autofix
if [ "$DET_MODE" -eq 1 ]; then
  set -- "$@" --deterministic
fi
if [ -n "$MAX_PASSES" ]; then
  set -- "$@" --max-passes "$MAX_PASSES"
fi

if [ "$REPAIR_MODE" -eq 1 ]; then
  [ -x "$WP_CORE" ] || { echo "Missing executable $WP_CORE" >&2; exit 1; }
  NORM_FILE="$TMPDIR_AF/norm.gs"
  AUTH_RC=0
  env -i PATH="" "$AUTH_CORE" "$@" "$IN_FILE" > "$NORM_FILE" || AUTH_RC=$?
  if [ "$JSON_MODE" -eq 1 ]; then
    WP_RC=0
    env -i PATH="" "$WP_CORE" --json "$NORM_FILE" || WP_RC=$?
    exit "$WP_RC"
  else
    WP_OUT="$TMPDIR_AF/wp.gs"
    WP_RC=0
    env -i PATH="" "$WP_CORE" --emit-source "$NORM_FILE" > "$WP_OUT" || WP_RC=$?
    if [ "$WP_RC" -eq 0 ]; then
      cat "$WP_OUT"
      if [ "$CHECK_MODE" -eq 1 ] && ! cmp -s "$IN_FILE" "$WP_OUT"; then
        exit 1
      fi
      exit 0
    fi
    cat "$NORM_FILE"
    if [ "$CHECK_MODE" -eq 1 ]; then
      if [ "$AUTH_RC" -ne 0 ] || ! cmp -s "$IN_FILE" "$NORM_FILE"; then
        exit 1
      fi
    fi
    exit "$AUTH_RC"
  fi
fi

if [ "$CHECK_MODE" -eq 1 ]; then
  OUT_FILE="$TMPDIR_AF/out.gs"
  AUTH_RC=0
  if [ "$JSON_MODE" -eq 1 ]; then
    env -i PATH="" "$AUTH_CORE" "$@" --json "$IN_FILE" || AUTH_RC=$?
    env -i PATH="" "$AUTH_CORE" "$@" "$IN_FILE" > "$OUT_FILE" || true
  else
    env -i PATH="" "$AUTH_CORE" "$@" "$IN_FILE" > "$OUT_FILE" || AUTH_RC=$?
    cat "$OUT_FILE"
  fi
  if [ "$AUTH_RC" -ne 0 ] || ! cmp -s "$IN_FILE" "$OUT_FILE"; then
    exit 1
  fi
  exit 0
fi

if [ "$JSON_MODE" -eq 1 ]; then
  set -- "$@" --json
fi
exec env -i PATH="" "$AUTH_CORE" "$@" "$IN_FILE"
