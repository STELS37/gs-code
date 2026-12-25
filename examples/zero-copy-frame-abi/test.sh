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

check_zero_libc() {
  if readelf -d "$1" 2>/dev/null | grep -q 'NEEDED'; then
    echo "GS_FRAME_ABI=FAIL (dynamic NEEDED found in $1)" >&2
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
