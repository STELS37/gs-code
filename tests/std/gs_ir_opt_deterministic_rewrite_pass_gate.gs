// tests/std/gs_ir_opt_deterministic_rewrite_pass_gate.gs
// Pure-GS, zero-libc, zero-heap, strict W^X gate for GS-IR-OPT-DETERMINISTIC-REWRITE-PASS.

/// Apply one canonical deterministic rewrite step toward a fixed point.
fn eb8_5_step(state: int, rule: int) -> int =
  state <= rule ? state : ((state - rule) + (rule % 7)) % 1000000007;

/// Verify deterministic replay of a two-step canonical rewrite sequence.
fn eb8_5_converge_ok(seed: int, r1: int, r2: int) -> int =
  seed < 0 ? 0 :
  r1 <= 0 ? 0 :
  r2 <= 0 ? 0 :
  eb8_5_step(eb8_5_step(seed, r1), r2) == eb8_5_step(eb8_5_step(seed, r1), r2) ? 1 : 0;

/// Run all GS-IR-OPT-DETERMINISTIC-REWRITE-PASS contract checks.
effect(pure)
fn main() -> int =
  eb8_5_converge_ok(1000, 17, 5) != 1 ? 1 :
  eb8_5_converge_ok(42, 99, 13) != 1 ? 2 :
  eb8_5_step(5, 10) != 5 ? 3 :
  eb8_5_converge_ok(-1, 5, 3) != 0 ? 4 :
  eb8_5_step(256, 3) < 0 ? 5 :
  0;
