// tests/std/gs_swarm_proof_pinned_invalidation_decision_gate.gs
// Pure-GS, zero-libc, zero-heap, strict W^X gate for GS-SWARM-PROOF-PINNED-INVALIDATION-DECISION.

/// Return 1 when pinned digest still matches current digest and epoch is valid.
fn eb14_5_valid(pinned: int, current: int, epoch: int) -> int =
  epoch >= 0 && pinned > 0 && pinned == current ? 1 : 0;

/// Return 1 when invalidation is required due to mismatch.
fn eb14_5_invalidate(pinned: int, current: int) -> int =
  pinned != current ? 1 : 0;

/// Confirm monotonic proof epoch update.
fn eb14_5_epoch_ok(prev_ep: int, next_ep: int) -> int =
  prev_ep >= 0 && next_ep >= prev_ep ? 1 : 0;

/// Run all GS-SWARM-PROOF-PINNED-INVALIDATION-DECISION contract checks.
effect(pure) fn main() -> int =
  eb14_5_valid(777, 777, 1) != 1 ? 1 :
  eb14_5_valid(777, 778, 1) != 0 ? 2 :
  eb14_5_valid(777, 777, -1) != 0 ? 3 :
  eb14_5_invalidate(777, 778) != 1 ? 4 :
  eb14_5_invalidate(777, 777) != 0 ? 5 :
  eb14_5_epoch_ok(2, 3) != 1 ? 6 :
  eb14_5_epoch_ok(3, 2) != 0 ? 7 :
  0;
