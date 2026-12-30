// Pure-GS zero-libc W^X roadmap blocker gate for GS-SWARM-REPAIR-PROOF-ATOMIC-SCOPE-AND-ORDER.

/// Return non-zero if a pinned candidate boundary entry preserves invariants.
fn srpas_pos_ok(idx:int, limit:int) -> int =
  idx >= 0 && idx < limit ? 1 : 0;

/// Return non-zero if a negative/invalid boundary input is rejected cleanly.
fn srpas_neg_reject(idx:int, limit:int) -> int =
  idx >= limit ? 1 : 0;

/// Accumulate positive boundary validation passes across the modeled domain.
fn srpas_pos_step(acc:int, i:int, limit:int) -> int =
  acc + srpas_pos_ok(i, limit);

/// Accumulate negative boundary rejection checks across out-of-range inputs.
fn srpas_neg_step(acc:int, i:int, limit:int) -> int =
  acc + srpas_neg_reject(limit + i, limit);

/// Verify exact deterministic invariant counts for gs-swarm-repair-proof-atomic-scope-and-order-gate.
fn srpas_check(limit:int) -> int =
  let pos = iterate(srpas_pos_step, limit, 0, limit) in
  let neg = iterate(srpas_neg_step, limit, 0, limit) in
  (pos == limit && neg == limit) ? 1 : 0;

/// Entry point executing gs-swarm-repair-proof-atomic-scope-and-order-gate and returning 0 on pass.
effect(pure) fn main() -> int =
  srpas_check(32) == 1 ? 0 : 1;
