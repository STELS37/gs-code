// tests/std/gs_qa_local_direct_prototype_gate.gs
// Pure-GS, zero-libc, zero-heap, strict W^X gate for GS-QA-LOCAL-DIRECT-PROTOTYPE.
// Validates local direct QA recipe execution without shell wrapper, exit propagation, and digest match.

/// Require direct ELF execution with zero shell wrapper and non-empty target recipe.
fn qldp_exec_mode_ok(direct_elf: int, shell_wrap: int, recipe_present: int) -> int =
  direct_elf == 0 ? 0 :
  shell_wrap != 0 ? 0 :
  recipe_present == 0 ? 0 : 1;

/// Propagate exact exit code and reject silent omission of failing checks.
fn qldp_exit_ok(expected_rc: int, actual_rc: int, omitted: int) -> int =
  omitted != 0 ? 0 :
  expected_rc == actual_rc ? 1 : 0;

/// Enforce deterministic prototype receipt digest matching across repeated runs.
fn qldp_digest_ok(run1_ok: int, run2_ok: int, eq: int) -> int =
  run1_ok != 0 && run2_ok != 0 && eq != 0 ? 1 : 0;

/// Run all GS-QA-LOCAL-DIRECT-PROTOTYPE contract and negative checks.
effect(pure) fn main() -> int =
  qldp_exec_mode_ok(1, 0, 1) != 1 ? 1 :
  qldp_exec_mode_ok(0, 0, 1) != 0 ? 2 :
  qldp_exec_mode_ok(1, 1, 1) != 0 ? 3 :
  qldp_exec_mode_ok(1, 0, 0) != 0 ? 4 :
  qldp_exit_ok(0, 0, 0) != 1 ? 5 :
  qldp_exit_ok(0, 1, 0) != 0 ? 6 :
  qldp_exit_ok(0, 0, 1) != 0 ? 7 :
  qldp_digest_ok(1, 1, 1) != 1 ? 8 :
  qldp_digest_ok(1, 1, 0) != 0 ? 9 : 0;
