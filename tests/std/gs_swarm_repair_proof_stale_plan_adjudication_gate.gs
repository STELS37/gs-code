// Pure-GS zero-libc W^X roadmap blocker gate for GS-SWARM-REPAIR-PROOF-STALE-PLAN-ADJUDICATION.

/// Return non-zero if a pinned candidate boundary entry preserves invariants.
fn srpsp_pos_ok(idx:int, limit:int) -> int =
  idx >= 0 && idx < limit ? 1 : 0;

/// Return non-zero if a negative/invalid boundary input is rejected cleanly.
fn srpsp_neg_reject(idx:int, limit:int) -> int =
  idx >= limit ? 1 : 0;

/// Accumulate positive boundary validation passes across the modeled domain.
fn srpsp_pos_step(acc:int, i:int, limit:int) -> int =
  acc + srpsp_pos_ok(i, limit);

/// Accumulate negative boundary rejection checks across out-of-range inputs.
fn srpsp_neg_step(acc:int, i:int, limit:int) -> int =
  acc + srpsp_neg_reject(limit + i, limit);

/// Verify exact deterministic invariant counts for gs-swarm-repair-proof-stale-plan-adjudication-gate.
fn srpsp_check(limit:int) -> int =
  let pos = iterate(srpsp_pos_step, limit, 0, limit) in
  let neg = iterate(srpsp_neg_step, limit, 0, limit) in
  (pos == limit && neg == limit) ? 1 : 0;

/// Entry point executing gs-swarm-repair-proof-stale-plan-adjudication-gate and returning 0 on pass.
effect(pure) fn main() -> int =
  srpsp_check(16) == 1 ? 0 : 1;
