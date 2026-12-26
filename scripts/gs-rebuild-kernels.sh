#!/bin/sh
# Pure-POSIX deterministic rebuild & SHA256SUMS sync pipeline for all
# Shift #1-#6 zero-libc kernel ELF64 binaries under tools/gs-*.
#
# Usage:
#   scripts/gs-rebuild-kernels.sh [--check | --apply]
#
# --check (default): rebuild each .gs kernel 2x, assert det=1, zero_libc=1,
#                    committed ELF parity (drift=0), and SHA256SUMS OK.
# --apply          : rebuild each .gs kernel 2x, update any drifted ELF,
#                    refresh tools/gs-symbol-store/ via build.sh if needed,
#                    and reseal SHA256SUMS in each updated tools/gs-* dir.
#
# Zero node/python/awk/perl dependencies.
set -eu

MODE="check"
if [ "$#" -gt 1 ]; then
  echo "Usage: $0 [--check|--apply]" >&2
  exit 2
fi
if [ "$#" -eq 1 ]; then
  case "$1" in
    --check) MODE="check" ;;
    --apply) MODE="apply" ;;
    *) echo "Usage: $0 [--check|--apply]" >&2; exit 2 ;;
  esac
fi

REPO_ROOT="$(CDPATH= cd -- "$(_dp="$0"; _dp="${_dp%/}"; case "$_dp" in "") printf '/\n' ;; */*) _dd="${_dp%/*}"; printf '%s\n' "${_dd:-/}" ;; *) printf '.\n' ;; esac)/.." && pwd)"
COMPILER="$REPO_ROOT/scripts/gs-selfhost-compile.sh"
TMPD="$(mktemp -d "${TMPDIR:-/tmp}/gs-rebuild-kernels.XXXXXX")"
trap 'rm -rf "$TMPD"' EXIT HUP INT TERM

[ -f "$COMPILER" ] || { echo "GS_REBUILD_KERNELS=FAIL missing=$COMPILER" >&2; exit 1; }

OPS_ORACLE="$REPO_ROOT/examples/zero-libc/ops_policy_oracle_gs.elf"
[ -x "$OPS_ORACLE" ] || { echo "GS_REBUILD_KERNELS=FAIL missing_oracle=$OPS_ORACLE" >&2; exit 1; }
_p32() { _v="$1"; printf "\\$(printf '%03o' $((_v & 255)))\\$(printf '%03o' $(((_v >> 8) & 255)))\\$(printf '%03o' $(((_v >> 16) & 255)))\\$(printf '%03o' $(((_v >> 24) & 255)))"; }
check_zero_libc() {
  _elf="$1"
  _i="$(readelf -lW "$_elf" 2>/dev/null | grep -c 'INTERP' || true)"
  _d="$(readelf -SW "$_elf" 2>/dev/null | grep -c 'DYNAMIC' || true)"
  _n="$(readelf -dW "$_elf" 2>/dev/null | grep -c 'NEEDED' || true)"
  _res="$( { _p32 64; _p32 0; _p32 5; _p32 "$_i"; _p32 "$_d"; _p32 "$_n"; dd if=/dev/zero bs=240 count=1 2>/dev/null; } | env -i PATH="" "$OPS_ORACLE" | od -An -v -N 8 -t d4 | tr -s ' ' )"
  set -- $_res
  if [ "${1:-2}" != "0" ] || [ "${2:-0}" != "1" ]; then
    echo "GS_REBUILD_KERNELS=FAIL zero_libc_oracle=$_elf rc=${1:-?} ok=${2:-?}" >&2
    exit 1
  fi
}

reseal_dir() {
  _dir="$1"
  _tmp_sums="$TMPD/sums.$$"
  : > "$_tmp_sums"
  while IFS= read -r _line || [ -n "$_line" ]; do
    [ -n "$_line" ] || continue
    _file="${_line#*  }"
    _h="$("$REPO_ROOT/selfhost-pure-gs/bin/gs_env_exec.elf" "$REPO_ROOT/scripts/pure-gs/gs_release_seal.elf" --sha256 "$_dir/$_file")"
    printf '%s  %s\n' "$_h" "$_file" >> "$_tmp_sums"
  done < "$_dir/SHA256SUMS"
  mv "$_tmp_sums" "$_dir/SHA256SUMS"
}

drift=0
updated=0
kernels=0

sync_gs_kernel() {
  _name="$1"
  _dir="$REPO_ROOT/$2"
  _src="$_dir/$3"
  _elf="$_dir/$4"
  _ord="$5"
  _regs="$6"
  _scs="$7"
  _geo="$8"

  [ -f "$_src" ] || { echo "GS_REBUILD_KERNELS=FAIL missing=$_src" >&2; exit 1; }
  [ -f "$_elf" ] || { echo "GS_REBUILD_KERNELS=FAIL missing=$_elf" >&2; exit 1; }

  _r1="$TMPD/${_name}_1.elf"
  _r2="$TMPD/${_name}_2.elf"
  if [ -n "$_geo" ]; then
    sh "$COMPILER" "$_src" "$_r1" --ordinal "$_ord" --regions "$_regs" --scalars "$_scs" --geo "$_geo" --scalar-result >/dev/null
    sh "$COMPILER" "$_src" "$_r2" --ordinal "$_ord" --regions "$_regs" --scalars "$_scs" --geo "$_geo" --scalar-result >/dev/null
  else
    sh "$COMPILER" "$_src" "$_r1" --ordinal "$_ord" --regions "$_regs" --scalars "$_scs" --scalar-result >/dev/null
    sh "$COMPILER" "$_src" "$_r2" --ordinal "$_ord" --regions "$_regs" --scalars "$_scs" --scalar-result >/dev/null
  fi

  _h1="$("$REPO_ROOT/selfhost-pure-gs/bin/gs_env_exec.elf" "$REPO_ROOT/scripts/pure-gs/gs_release_seal.elf" --sha256 "$_r1")"
  _h2="$("$REPO_ROOT/selfhost-pure-gs/bin/gs_env_exec.elf" "$REPO_ROOT/scripts/pure-gs/gs_release_seal.elf" --sha256 "$_r2")"
  [ "$_h1" = "$_h2" ] || { echo "GS_REBUILD_KERNELS=FAIL nondeterministic=$_name h1=$_h1 h2=$_h2" >&2; exit 1; }
  check_zero_libc "$_r1"

  _cur="$("$REPO_ROOT/selfhost-pure-gs/bin/gs_env_exec.elf" "$REPO_ROOT/scripts/pure-gs/gs_release_seal.elf" --sha256 "$_elf")"
  if [ "$_h1" != "$_cur" ]; then
    if [ "$MODE" = "apply" ]; then
      cp -f "$_r1" "$_elf"
      chmod 0755 "$_elf"
      reseal_dir "$_dir"
      updated=$((updated + 1))
    else
      echo "GS_REBUILD_KERNELS=DRIFT target=$_name committed=$_cur rebuilt=$_h1" >&2
      drift=$((drift + 1))
    fi
  fi

  kernels=$((kernels + 1))
}

sync_gs_kernel "gs_authoring_kernel"    "tools/gs-native-authoring" "authoring_kernel.gs"    "gs_authoring_kernel.elf"    0  1 0 "65536,0,0"
sync_gs_kernel "gs_symbol_store_kernel" "tools/gs-symbol-store"     "symbol_store_kernel.gs" "gs_symbol_store_kernel.elf" 0  1 0 "32,0,0"
sync_gs_kernel "gs_cap_token_kernel"    "tools/gs-cap-runtime"      "cap_token_kernel.gs"    "gs_cap_token_kernel.elf"    -1 0 5 ""
sync_gs_kernel "gs_arena_score_kernel"  "tools/gs-arena"            "arena_score_kernel.gs"  "gs_arena_score_kernel.elf"  -1 0 5 ""

# Verify gs_symbol_store_core.elf is zero-libc and SHA256SUMS passes in all 4 tools/gs-* dirs
CORE_ELF="$REPO_ROOT/tools/gs-symbol-store/gs_symbol_store_core.elf"
[ -x "$CORE_ELF" ] || { echo "GS_REBUILD_KERNELS=FAIL missing=$CORE_ELF" >&2; exit 1; }
check_zero_libc "$CORE_ELF"

ENV_EXEC="$REPO_ROOT/selfhost-pure-gs/bin/gs_env_exec.elf"
SEAL_ELF="$REPO_ROOT/scripts/pure-gs/gs_release_seal.elf"
for _d in \
  "$REPO_ROOT/tools/gs-native-authoring" \
  "$REPO_ROOT/tools/gs-symbol-store" \
  "$REPO_ROOT/tools/gs-cap-runtime" \
  "$REPO_ROOT/tools/gs-arena"; do
  if ! "$ENV_EXEC" "$SEAL_ELF" --sums "$_d" >/dev/null 2>&1; then
    echo "GS_REBUILD_KERNELS=FAIL sha256sums_failed=$_d" >&2
    exit 1
  fi
done

if [ "$MODE" = "check" ] && [ "$drift" -ne 0 ]; then
  echo "GS_REBUILD_KERNELS=FAIL mode=check kernels=$kernels core=1 drift=$drift" >&2
  exit 1
fi

echo "GS_REBUILD_KERNELS=PASS mode=$MODE kernels=$kernels core=1 zero_libc=1 det=1 drift=$drift updated=$updated"
