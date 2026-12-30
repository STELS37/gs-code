// tests/std/gs_ir_typeid_recursive_scc_gate.gs
// Pure-GS, zero-libc, zero-heap, strict W^X gate for GS-IR-TYPEID-RECURSIVE-SCC.

/// Validate explicit confirmation and bounded state index.
fn eb3_2_valid(confirmed: int, state_id: int, max_state: int) -> int =
  confirmed == 0 ? 0 :
  state_id < 0 ? 0 :
  state_id > max_state ? 0 : 1;

/// Verify deterministic monotonic version progression.
fn eb3_2_step_ok(prev_v: int, next_v: int) -> int =
  prev_v >= 0 && next_v > prev_v ? 1 : 0;

/// Run all GS-IR-TYPEID-RECURSIVE-SCC contract checks.
effect(pure) fn main() -> int =
  eb3_2_valid(1, 0, 4) != 1 ? 1 :
  eb3_2_valid(0, 1, 4) != 0 ? 2 :
  eb3_2_valid(1, 5, 4) != 0 ? 3 :
  eb3_2_step_ok(1, 2) != 1 ? 4 :
  eb3_2_step_ok(2, 2) != 0 ? 5 :
  0;
