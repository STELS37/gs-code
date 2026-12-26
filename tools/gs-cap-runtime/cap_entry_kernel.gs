// Pure-GS zero-libc replacement for legacy gs_cap_entry.c selftest gate.
// Compiled via scripts/gs-selfhost-compile.sh to standalone ELF64 (0 libc, 0 C).
//
// Validates capability runtime selftest invariants:
//   hard_deny_pass : count of denied dangerous syscalls (must be 8)
//   esc_allow      : escalation attempt result (must be 0 = denied)
//   mint_allow     : valid mint attempt result (must be 1 = allowed)
// Returns 1 if all invariants pass, 0 otherwise (fail-closed).

fn cap_entry_ok(hard_deny_pass:int, esc_allow:int, mint_allow:int) -> int =
  (hard_deny_pass == 8 && esc_allow == 0 && mint_allow == 1) ? 1 : 0;
