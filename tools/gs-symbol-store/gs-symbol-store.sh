#!/bin/sh
# Pure-POSIX thin launcher for the zero-libc GS Symbol Store (Shift #3)
# All indexing, SHA-256, dependency graph, cross-file invalidation, and
# transactional patching execute inside gs_symbol_store_core.elf (0 libc).
set -eu

TOOL_DIR="$(CDPATH= cd -- "$(dirname -- "$0")" && pwd)"
CORE_ELF="$TOOL_DIR/gs_symbol_store_core.elf"
KERNEL_ELF="$TOOL_DIR/gs_symbol_store_kernel.elf"

[ -x "$CORE_ELF" ] || { echo "GS_SYMBOL_STORE=FAIL (missing executable $CORE_ELF)" >&2; exit 1; }

exec "$CORE_ELF" --kernel "$KERNEL_ELF" "$@"
