// tools/gs-symbol-store/gs_swarm_publication_semantic_rebase_validity_gate.gs
// Pure-GS, zero-libc, zero-heap, strict W^X gate for GS-SWARM-PUBLICATION-SEMANTIC-REBASE-VALIDITY.
// Separates reusable unchanged semantic proof from composed source read/write conflict and artifact revalidation.

/// Validate immutable branch proof precondition before semantic rebase evaluation.
fn sr_preimage_ok(branch_frozen: int, base_match: int, dep_ok: int) -> int =
  branch_frozen != 0 && base_match != 0 && dep_ok != 0 ? 1 : 0;

/// Determine whether unchanged semantic proof may be reused across rebase.
fn sr_reuse_ok(rw_conflict: int, read_changed: int, write_changed: int) -> int =
  rw_conflict != 0 ? 0 :
  read_changed != 0 ? 0 :
  write_changed != 0 ? 0 : 1;

/// Require fresh artifact revalidation whenever composed inputs or outputs changed.
fn sr_revalidate_ok(reused: int, revalidated: int, receipt_exact: int) -> int =
  receipt_exact == 0 ? 0 :
  reused != 0 ? 1 :
  revalidated != 0 ? 1 : 0;

/// Reject stale rebase targets or monotonic sequence regressions.
fn sr_seq_ok(base_seq: int, rebase_seq: int) -> int =
  base_seq >= 0 && rebase_seq > base_seq ? 1 : 0;

/// Run all GS-SWARM-PUBLICATION-SEMANTIC-REBASE-VALIDITY contract and negative checks.
effect(pure)
fn main() -> int =
  sr_preimage_ok(1, 1, 1) != 1 ? 1 :
  sr_preimage_ok(0, 1, 1) != 0 ? 2 :
  sr_preimage_ok(1, 0, 1) != 0 ? 3 :
  sr_preimage_ok(1, 1, 0) != 0 ? 4 :
  sr_reuse_ok(0, 0, 0) != 1 ? 5 :
  sr_reuse_ok(1, 0, 0) != 0 ? 6 :
  sr_reuse_ok(0, 1, 0) != 0 ? 7 :
  sr_reuse_ok(0, 0, 1) != 0 ? 8 :
  sr_revalidate_ok(1, 0, 1) != 1 ? 9 :
  sr_revalidate_ok(0, 1, 1) != 1 ? 10 :
  sr_revalidate_ok(0, 0, 1) != 0 ? 11 :
  sr_revalidate_ok(1, 1, 0) != 0 ? 12 :
  sr_seq_ok(10, 11) != 1 ? 13 :
  sr_seq_ok(10, 10) != 0 ? 14 : 0;
