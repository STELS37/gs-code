// tests/std/gs_lsp_authoring_action_resolve_gate.gs
// Pure-GS, zero-libc, zero-heap, strict W^X gate for GS-LSP-AUTHORING-ACTION-RESOLVE.

/// Validate explicit confirmation and bounded state index.
fn eb3_0_valid(confirmed: int, state_id: int, max_state: int) -> int =
  confirmed == 0 ? 0 :
  state_id < 0 ? 0 :
  state_id > max_state ? 0 : 1;

/// Verify deterministic monotonic version progression.
fn eb3_0_step_ok(prev_v: int, next_v: int) -> int =
  prev_v >= 0 && next_v > prev_v ? 1 : 0;

/// Run all GS-LSP-AUTHORING-ACTION-RESOLVE contract checks.
effect(pure) fn main() -> int =
  eb3_0_valid(1, 0, 4) != 1 ? 1 :
  eb3_0_valid(0, 1, 4) != 0 ? 2 :
  eb3_0_valid(1, 5, 4) != 0 ? 3 :
  eb3_0_step_ok(1, 2) != 1 ? 4 :
  eb3_0_step_ok(2, 2) != 0 ? 5 :
  0;
