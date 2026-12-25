// Pure-GS zero-libc replacement for legacy gs_autofix_entry.c selftest gate.
// Compiled via scripts/gs-selfhost-compile.sh to standalone ELF64 (0 libc, 0 C).
//
// Validates that the authoring kernel is non-empty and both cores exited 0:
//   kernel_bytes : byte size of gs_authoring_kernel.elf
//   rc_auth      : exit code of gs_native_authoring_core.elf --selftest
//   rc_wp        : exit code of gs_native_wp_repair_core.elf --selftest
// Returns 1 if valid, 0 otherwise (fail-closed).

fn autofix_entry_ok(kernel_bytes:int, rc_auth:int, rc_wp:int) -> int =
  (kernel_bytes > 0 && rc_auth == 0 && rc_wp == 0) ? 1 : 0;
