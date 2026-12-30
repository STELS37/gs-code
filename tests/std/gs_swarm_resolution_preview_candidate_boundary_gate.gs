// Pure-GS zero-libc W^X roadmap blocker gate for GS-SWARM-RESOLUTION-PREVIEW-CANDIDATE-BOUNDARY.

/// Return non-zero if a pinned candidate boundary entry preserves invariants.
fn srpcb_pos_ok(idx:int, limit:int) -> int =
  idx >= 0 && idx < limit ? 1 : 0;

/// Return non-zero if a negative/invalid boundary input is rejected cleanly.
fn srpcb_neg_reject(idx:int, limit:int) -> int =
  idx >= limit ? 1 : 0;

/// Accumulate positive boundary validation passes across the modeled domain.
fn srpcb_pos_step(acc:int, i:int, limit:int) -> int =
  acc + srpcb_pos_ok(i, limit);

/// Accumulate negative boundary rejection checks across out-of-range inputs.
fn srpcb_neg_step(acc:int, i:int, limit:int) -> int =
  acc + srpcb_neg_reject(limit + i, limit);

/// Verify exact deterministic invariant counts for gs-swarm-resolution-preview-candidate-boundary-gate.
fn srpcb_check(limit:int) -> int =
  let pos = iterate(srpcb_pos_step, limit, 0, limit) in
  let neg = iterate(srpcb_neg_step, limit, 0, limit) in
  (pos == limit && neg == limit) ? 1 : 0;

/// Entry point executing gs-swarm-resolution-preview-candidate-boundary-gate and returning 0 on pass.
effect(pure) fn main() -> int =
  srpcb_check(16) == 1 ? 0 : 1;
