// Pure-GS zero-libc replacement for legacy gs_symbol_store_entry.c validation logic.
// Compiled via scripts/gs-selfhost-compile.sh to standalone ELF64 (0 libc, 0 C).
//
// Validates that both required symbol-store binaries exist and are non-empty:
//   core_bytes   : byte size of gs_symbol_store_core.elf
//   kernel_bytes : byte size of gs_symbol_store_kernel.elf
// Returns 1 if valid (both > 0), 0 otherwise (fail-closed).

fn entry_validate(core_bytes:int, kernel_bytes:int) -> int =
  (core_bytes > 0 && kernel_bytes > 0) ? 1 : 0;
