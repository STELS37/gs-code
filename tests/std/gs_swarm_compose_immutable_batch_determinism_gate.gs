// tests/std/gs_swarm_compose_immutable_batch_determinism_gate.gs
// Pure-GS, zero-libc, zero-heap, strict W^X gate for GS-SWARM-COMPOSE-IMMUTABLE-BATCH-DETERMINISM.

/// Validate immutable batch slot bounds.
fn eb14_3_slot_ok(slot: int, max_slot: int) -> int =
  slot >= 0 && slot < max_slot ? 1 : 0;

/// Verify two compositions match identically when sealed.
fn eb14_3_det_ok(digest_a: int, digest_b: int, sealed: int) -> int =
  sealed != 0 && digest_a > 0 && digest_a == digest_b ? 1 : 0;

/// Reject non-monotonic revision progression.
fn eb14_3_rev_ok(base_rev: int, next_rev: int) -> int =
  base_rev >= 0 && next_rev > base_rev ? 1 : 0;

/// Run all GS-SWARM-COMPOSE-IMMUTABLE-BATCH-DETERMINISM contract checks.
effect(pure) fn main() -> int =
  eb14_3_slot_ok(0, 15) != 1 ? 1 :
  eb14_3_slot_ok(15, 15) != 0 ? 2 :
  eb14_3_det_ok(99, 99, 1) != 1 ? 3 :
  eb14_3_det_ok(99, 98, 1) != 0 ? 4 :
  eb14_3_det_ok(99, 99, 0) != 0 ? 5 :
  eb14_3_rev_ok(10, 11) != 1 ? 6 :
  eb14_3_rev_ok(11, 10) != 0 ? 7 :
  0;
