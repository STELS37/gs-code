#!/bin/sh
set -eu

DIR=$(CDPATH= cd -- "$(dirname -- "$0")" && pwd)
ROOT=$(CDPATH= cd -- "$DIR/../.." && pwd)
BUILD_DIR=$(mktemp -d /tmp/gc-standalone-build.XXXXXX)
trap 'rm -rf "$BUILD_DIR"' EXIT

cd "$DIR"

# Compile pure-GS zero-libc static ELF64 directly (deterministic, C-free)
"$ROOT/scripts/gs-selfhost-compile.sh" "$DIR/gc_evm_recent_tip_proof_gate.gs" "$DIR/gc_evm_recent_tip_proof_gate.elf" --cli --regions 0 --scalars 1 --scalar-result
"$ROOT/scripts/gs-selfhost-compile.sh" "$DIR/gc_evm_recent_tip_proof_gate.gs" "$BUILD_DIR/repro.elf" --cli --regions 0 --scalars 1 --scalar-result
H1=$(sha256sum "$DIR/gc_evm_recent_tip_proof_gate.elf" | awk '{print $1}')
H2=$(sha256sum "$BUILD_DIR/repro.elf" | awk '{print $1}')
test "$H1" = "$H2"
chmod 0755 "$DIR/gc_evm_recent_tip_proof_gate.elf"

# Zero-libc ELF64 invariant check
READELF_OUT=$(readelf -l -d "$DIR/gc_evm_recent_tip_proof_gate.elf" 2>&1)
INTERP_CNT=$(printf '%s\n' "$READELF_OUT" | grep -c 'INTERP' || true)
DYN_CNT=$(printf '%s\n' "$READELF_OUT" | grep -c 'DYNAMIC' || true)
NEEDED_CNT=$(printf '%s\n' "$READELF_OUT" | grep -c '(NEEDED)' || true)
echo "ELF_CHECK INTERP=$INTERP_CNT DYN_SEC=$DYN_CNT NEEDED=$NEEDED_CNT"
test "$INTERP_CNT" -eq 0
test "$DYN_CNT" -eq 0
test "$NEEDED_CNT" -eq 0

sha256sum gc_evm_recent_tip_proof_gate.gs gc_evm_recent_tip_proof_gate.elf build.sh > "$DIR/SHA256SUMS"
echo "BUILD_OK"
