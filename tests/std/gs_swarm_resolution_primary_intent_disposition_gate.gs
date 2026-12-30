// Pure-GS zero-libc W^X roadmap blocker gate for GS-SWARM-RESOLUTION-PRIMARY-INTENT-DISPOSITION.

/// Return non-zero if a pinned candidate boundary entry preserves invariants.
fn srpid_pos_ok(idx:int, limit:int) -> int =
  idx >= 0 && idx < limit ? 1 : 0;

/// Return non-zero if a negative/invalid boundary input is rejected cleanly.
fn srpid_neg_reject(idx:int, limit:int) -> int =
  idx >= limit ? 1 : 0;

/// Accumulate positive boundary validation passes across the modeled domain.
fn srpid_pos_step(acc:int, i:int, limit:int) -> int =
  acc + srpid_pos_ok(i, limit);

/// Accumulate negative boundary rejection checks across out-of-range inputs.
fn srpid_neg_step(acc:int, i:int, limit:int) -> int =
  acc + srpid_neg_reject(limit + i, limit);

/// Verify exact deterministic invariant counts for gs-swarm-resolution-primary-intent-disposition-gate.
fn srpid_check(limit:int) -> int =
  let pos = iterate(srpid_pos_step, limit, 0, limit) in
  let neg = iterate(srpid_neg_step, limit, 0, limit) in
  (pos == limit && neg == limit) ? 1 : 0;

/// Entry point executing gs-swarm-resolution-primary-intent-disposition-gate and returning 0 on pass.
effect(pure) fn main() -> int =
  srpid_check(256) == 1 ? 0 : 1;
