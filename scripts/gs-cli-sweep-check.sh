#!/bin/sh
# Bulk-sweep differential parity orchestrator for pure-GS CLI migrations.
# Zero new C files, zero Node.js, zero Python. Pure POSIX sh.
#
# Scans <dir> (recursively up to depth 2) for matching <name>.gs + <name>.elf pairs,
# compiles each <name>.gs via scripts/pure-gs/gs_build_cli.elf --cli into a temporary ELF,
# executes both the reference C ELF and the compiled GS ELF under `env -i PATH=""`
# with empty stdin (< /dev/null), and checks exact exit-code parity.
#
# Usage:
#   scripts/gs-cli-sweep-check.sh --selftest
#   scripts/gs-cli-sweep-check.sh <dir> [--args "--selftest"] [--require-cli] [--limit N] [--no-fast-launcher]
#
# Exit codes:
#   0 = all tested pairs passed (or selftest passed)
#   1 = missing dir / build or parity failure
#   2 = invalid usage
#   3 = blocked cleanly on S5 --cli support (--require-cli)

set -eu

SCRIPT_DIR="$(cd "$(_dp="$0"; _dp="${_dp%/}"; case "$_dp" in "") printf '/\n' ;; */*) _dd="${_dp%/*}"; printf '%s\n' "${_dd:-/}" ;; *) printf '.\n' ;; esac)" && pwd)"
ROOT_DIR="$(_dp="$SCRIPT_DIR"; _dp="${_dp%/}"; case "$_dp" in "") printf '/\n' ;; */*) _dd="${_dp%/*}"; printf '%s\n' "${_dd:-/}" ;; *) printf '.\n' ;; esac)"
BUILD_CLI="$SCRIPT_DIR/pure-gs/gs_build_cli.elf"
GS_COMPILE="$SCRIPT_DIR/gs-selfhost-compile.sh"

usage() {
  echo "Usage: $0 [--selftest | <dir> [--args STR] [--require-cli] [--limit N] [--no-fast-launcher]]" >&2
}

detect_cli_mode() {
  _hcli=0; if [ -f "$GS_COMPILE" ]; then while IFS= read -r _cl || [ -n "$_cl" ]; do case "$_cl" in *--cli*) _hcli=1; break ;; esac; done < "$GS_COMPILE"; fi
  if [ "$_hcli" -eq 1 ]; then
    printf 'enabled\n'
  else
    printf 'pending_s5\n'
  fi
}

run_selftest() {
  if [ ! -x "$BUILD_CLI" ]; then
    echo "GS_CLI_SWEEP_SELFTEST=FAIL reason=missing_gs_build_cli" >&2
    exit 1
  fi
  sh -n "$BUILD_CLI"
  sh -n "$0"
  _mode="$(detect_cli_mode)"
  if "$0" /tmp/nonexistent-gs-sweep-dir-$$ >/dev/null 2>&1; then
    echo "GS_CLI_SWEEP_SELFTEST=FAIL reason=missing_dir_did_not_fail" >&2
    exit 1
  fi
  _td="$(mktemp -d "${TMPDIR:-/tmp}/gs-sweep-self-XXXXXX")"
  trap 'rm -rf "$_td"' EXIT HUP INT TERM
  _out="$("$0" "$_td")"
  case "$_out" in
    *"GS_CLI_SWEEP_CHECK=DONE"*"total=0"*"pass=0"*"fail=0"*) ;;
    *)
      echo "GS_CLI_SWEEP_SELFTEST=FAIL reason=unexpected_empty_output got=$_out" >&2
      exit 1
      ;;
  esac
  printf 'GS_CLI_SWEEP_SELFTEST=PASS cli_mode=%s empty_dir=OK missing_dir=FAIL_CLOSED\n' "$_mode"
  exit 0
}

if [ "$#" -lt 1 ]; then
  usage
  exit 2
fi

if [ "$1" = "--help" ] || [ "$1" = "-h" ]; then
  usage
  exit 0
fi

if [ "$1" = "--selftest" ]; then
  run_selftest
fi

TARGET_DIR="$1"
shift 1

SMOKE_ARGS="--selftest"
REQUIRE_CLI=0
LIMIT=0
NO_FAST=0

while [ "$#" -gt 0 ]; do
  case "$1" in
    --args)
      [ "$#" -ge 2 ] || { echo "GS_CLI_SWEEP_CHECK=FAIL reason=missing_option_value opt=--args" >&2; exit 2; }
      SMOKE_ARGS="$2"
      shift 2
      ;;
    --require-cli)
      REQUIRE_CLI=1
      shift
      ;;
    --limit)
      [ "$#" -ge 2 ] || { echo "GS_CLI_SWEEP_CHECK=FAIL reason=missing_option_value opt=--limit" >&2; exit 2; }
      LIMIT="$2"
      shift 2
      ;;
    --no-fast-launcher)
      NO_FAST=1
      shift
      ;;
    *)
      echo "GS_CLI_SWEEP_CHECK=FAIL reason=unknown_option opt=$1" >&2
      exit 2
      ;;
  esac
done

if [ ! -d "$TARGET_DIR" ]; then
  echo "GS_CLI_SWEEP_CHECK=FAIL reason=missing_dir dir=$TARGET_DIR" >&2
  exit 1
fi

CLI_MODE="$(detect_cli_mode)"
if [ "$REQUIRE_CLI" = "1" ] && [ "$CLI_MODE" != "enabled" ]; then
  printf 'GS_CLI_SWEEP_CHECK=BLOCKED dir=%s reason=cli_flag_unsupported_in_s5 cli_mode=%s\n' "$TARGET_DIR" "$CLI_MODE"
  exit 3
fi

WORK="$(mktemp -d "${TMPDIR:-/tmp}/gs-sweep-run-XXXXXX")"
trap 'rm -rf "$WORK"' EXIT HUP INT TERM

TOTAL=0
PASS=0
FAIL=0
BLOCKED_S5=0
SKIP=0

LIST_FILE="$WORK/pairs.txt"
_walk_gs() {
  _wg_dir="$1"; _wg_rem="$2"
  for _wg_e in "$_wg_dir"/*; do
    [ -e "$_wg_e" ] || continue
    if [ -f "$_wg_e" ] && [ "${_wg_e%.gs}" != "$_wg_e" ]; then
      printf '%s\n' "$_wg_e"
    elif [ -d "$_wg_e" ] && [ ! -L "$_wg_e" ] && [ "$_wg_rem" -gt 1 ]; then
      _walk_gs "$_wg_e" $((_wg_rem - 1))
    fi
  done
}
_walk_gs "$TARGET_DIR" 2 | sort > "$LIST_FILE"

while IFS= read -r _gs; do
  [ -n "$_gs" ] || continue
  _base="${_gs%.gs}"
  _ref_elf="${_base}.elf"
  if [ ! -x "$_ref_elf" ]; then
    SKIP=$((SKIP + 1))
    continue
  fi
  TOTAL=$((TOTAL + 1))
  if [ "$LIMIT" -gt 0 ] && [ "$TOTAL" -gt "$LIMIT" ]; then
    TOTAL=$((TOTAL - 1))
    break
  fi

  _tmp_elf="$WORK/cand_${TOTAL}.elf"
  # Get reference C ELF exit code under env -i PATH="" with empty stdin
  set +e
  # shellcheck disable=SC2086
  env -i PATH="" "$_ref_elf" $SMOKE_ARGS < /dev/null >/dev/null 2>&1
  _ref_rc=$?
  set -e

  _build_flags="--cli --regions 0 --scalars 1 --scalar-result --expect-rc $_ref_rc"
  if [ "$NO_FAST" = "1" ]; then
    _build_flags="$_build_flags --no-fast-launcher"
  fi
  if [ "$REQUIRE_CLI" = "1" ]; then
    _build_flags="$_build_flags --require-cli"
  fi

  set +e
  # shellcheck disable=SC2086
  sh "$BUILD_CLI" "$_gs" "$_tmp_elf" $_build_flags -- $SMOKE_ARGS >/dev/null 2>"$WORK/err_${TOTAL}.txt"
  _b_rc=$?
  set -e

  if [ "$_b_rc" = "0" ]; then
    PASS=$((PASS + 1))
  elif [ "$_b_rc" = "3" ]; then
    BLOCKED_S5=$((BLOCKED_S5 + 1))
  else
    FAIL=$((FAIL + 1))
  fi
done < "$LIST_FILE"

printf 'GS_CLI_SWEEP_CHECK=DONE dir=%s total=%s pass=%s fail=%s blocked_s5=%s skip=%s cli_mode=%s\n' \
  "$TARGET_DIR" "$TOTAL" "$PASS" "$FAIL" "$BLOCKED_S5" "$SKIP" "$CLI_MODE"

if [ "$FAIL" -gt 0 ]; then
  exit 1
fi
if [ "$BLOCKED_S5" -gt 0 ]; then
  exit 3
fi
exit 0
