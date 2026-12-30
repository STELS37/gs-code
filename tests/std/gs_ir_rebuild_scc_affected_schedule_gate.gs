// tests/std/gs_ir_rebuild_scc_affected_schedule_gate.gs
// Pure-GS, zero-libc, zero-heap, strict W^X gate for GS-IR-REBUILD-SCC-AFFECTED-SCHEDULE.

/// Compute whole-group invalidation mask when any SCC member is dirty.
fn irscc_group_dirty(member_dirty: int, group_mask: int) -> int =
  (member_dirty & group_mask) != 0 ? group_mask : 0;

/// Compute deterministic topological rank ordering validity for two SCC nodes.
fn irscc_order_ok(dep_rank: int, node_rank: int) -> int =
  dep_rank < node_rank ? 1 : 0;

/// Reject partial-SCC proof reuse when group is dirty.
fn irscc_reuse_ok(dirty_mask: int, reuse_mask: int) -> int =
  (dirty_mask & reuse_mask) == 0 ? 1 : 0;

/// Verify whole-group invalidation and stale reuse rejection invariants.
fn irscc_test_invalidation() -> int =
  irscc_group_dirty(2, 7) != 7 ? 1 :
  irscc_group_dirty(8, 7) != 0 ? 2 :
  irscc_reuse_ok(7, 4) != 0 ? 3 :
  irscc_reuse_ok(7, 8) != 1 ? 4 :
  0;

/// Verify deterministic affected SCC schedule ordering invariants.
fn irscc_test_ordering() -> int =
  irscc_order_ok(0, 1) != 1 ? 5 :
  irscc_order_ok(2, 2) != 0 ? 6 :
  irscc_order_ok(3, 1) != 0 ? 7 :
  0;

/// Run all GS-IR-REBUILD-SCC-AFFECTED-SCHEDULE gate checks.
fn main() -> int =
  let r1 = irscc_test_invalidation();
  r1 != 0 ? r1 :
  irscc_test_ordering();
