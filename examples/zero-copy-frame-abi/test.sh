#!/bin/sh
# Pure-POSIX smoke test for Zero-Copy Frame/Slice ABI v1 example
# Verifies zero-libc ELF64 compilation (--regions 1 --scalars 0) and double-build SHA-256 determinism.
# (0 Node, 0 Python, 0 awk, 0 perl, 0 ruby, 0 libc)
set -eu

REPO_ROOT="$(CDPATH= cd -- "$(dirname -- "$0")/../.." && pwd)"
COMPILER="$REPO_ROOT/scripts/gs-selfhost-compile.sh"
SRC="$REPO_ROOT/examples/zero-copy-frame-abi/frame_abi_example.gs"
TMPDIR_F="$(mktemp -d "${TMPDIR:-/tmp}/gs-frame-abi.XXXXXX")"
trap 'rm -rf "$TMPDIR_F"' EXIT HUP INT TERM

OPS_ORACLE="$REPO_ROOT/examples/zero-libc/ops_policy_oracle_gs.elf"
[ -x "$OPS_ORACLE" ] || { echo "GS_FRAME_ABI=FAIL (missing $OPS_ORACLE)" >&2; exit 1; }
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
    echo "GS_FRAME_ABI=FAIL (zero-libc violation in $1 INTERP=$_i DYN=$_d NEEDED=$_n)" >&2
    exit 1
  fi
}

# 1. Compile region-result Frame ABI entry twice for bit-exact determinism
ELF_R1="$TMPDIR_F/fabi_region_1.elf"
ELF_R2="$TMPDIR_F/fabi_region_2.elf"
sh "$COMPILER" "$SRC" "$ELF_R1" --ordinal -1 --regions 1 --scalars 0 --geo 64,0,0 --region-result >/dev/null
sh "$COMPILER" "$SRC" "$ELF_R2" --ordinal -1 --regions 1 --scalars 0 --geo 64,0,0 --region-result >/dev/null
H_R1="$("$(CDPATH= cd -- "$(dirname -- "$0")/../.." && pwd)/selfhost-pure-gs/bin/gs_env_exec.elf" "$(CDPATH= cd -- "$(dirname -- "$0")/../.." && pwd)/scripts/pure-gs/gs_release_seal.elf" --sha256 "$ELF_R1")"
H_R2="$("$(CDPATH= cd -- "$(dirname -- "$0")/../.." && pwd)/selfhost-pure-gs/bin/gs_env_exec.elf" "$(CDPATH= cd -- "$(dirname -- "$0")/../.." && pwd)/scripts/pure-gs/gs_release_seal.elf" --sha256 "$ELF_R2")"
[ "$H_R1" = "$H_R2" ] || { echo "GS_FRAME_ABI=FAIL (region-result nondeterministic)" >&2; exit 1; }
check_zero_libc "$ELF_R1"
SZ_R="$(wc -c < "$ELF_R1" | tr -d ' ')"

# 2. Compile scalar-result probe (ordinal 3 = fabi_dispatch_scalar)
ELF_S1="$TMPDIR_F/fabi_scalar_1.elf"
ELF_S2="$TMPDIR_F/fabi_scalar_2.elf"
sh "$COMPILER" "$SRC" "$ELF_S1" --ordinal 3 --regions 1 --scalars 0 --geo 64,0,0 --scalar-result >/dev/null
sh "$COMPILER" "$SRC" "$ELF_S2" --ordinal 3 --regions 1 --scalars 0 --geo 64,0,0 --scalar-result >/dev/null
H_S1="$("$(CDPATH= cd -- "$(dirname -- "$0")/../.." && pwd)/selfhost-pure-gs/bin/gs_env_exec.elf" "$(CDPATH= cd -- "$(dirname -- "$0")/../.." && pwd)/scripts/pure-gs/gs_release_seal.elf" --sha256 "$ELF_S1")"
H_S2="$("$(CDPATH= cd -- "$(dirname -- "$0")/../.." && pwd)/selfhost-pure-gs/bin/gs_env_exec.elf" "$(CDPATH= cd -- "$(dirname -- "$0")/../.." && pwd)/scripts/pure-gs/gs_release_seal.elf" --sha256 "$ELF_S2")"
[ "$H_S1" = "$H_S2" ] || { echo "GS_FRAME_ABI=FAIL (scalar-result nondeterministic)" >&2; exit 1; }
check_zero_libc "$ELF_S1"
SZ_S="$(wc -c < "$ELF_S1" | tr -d ' ')"

echo "GS_FRAME_ABI=PASS regions=1 scalars=0 logical_fields=20 region_elf=${SZ_R}B scalar_elf=${SZ_S}B zero_libc=1 det=1"
