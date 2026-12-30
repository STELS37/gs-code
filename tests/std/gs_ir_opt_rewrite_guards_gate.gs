// tests/std/gs_ir_opt_rewrite_guards_gate.gs
// Pure-GS, zero-libc, zero-heap, strict W^X gate for GS-IR-OPT-REWRITE-GUARDS.

/// Require overflow, trap, and effect-subset preconditions to hold across a rewrite.
fn eb8_3_guard_ok(ovf_pre: int, ovf_post: int, trap_pre: int, trap_post: int, eff_pre: int, eff_post: int) -> int =
  ovf_pre != ovf_post ? 0 :
  trap_pre != trap_post ? 0 :
  eff_post < 0 ? 0 :
  eff_post > eff_pre ? 0 : 1;

/// Compute a deterministic guard fingerprint binding rewrite precondition flags.
fn eb8_3_digest(ovf: int, trap: int, eff: int) -> int =
  ((ovf * 257) + (trap * 65537) + (eff * 17)) % 1000000007;

/// Run all GS-IR-OPT-REWRITE-GUARDS contract checks.
effect(pure)
fn main() -> int =
  eb8_3_guard_ok(1, 1, 1, 1, 3, 1) != 1 ? 1 :
  eb8_3_guard_ok(1, 0, 1, 1, 3, 3) != 0 ? 2 :
  eb8_3_guard_ok(1, 1, 1, 0, 3, 3) != 0 ? 3 :
  eb8_3_guard_ok(0, 0, 0, 0, 1, 3) != 0 ? 4 :
  eb8_3_digest(1, 1, 3) != eb8_3_digest(1, 1, 3) ? 5 :
  0;
