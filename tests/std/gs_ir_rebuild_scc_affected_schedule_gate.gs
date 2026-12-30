// tests/std/gs_ir_rebuild_scc_affected_schedule_gate.gs
// Pure-GS, zero-libc, zero-heap, strict W^X gate for GS-IR-REBUILD-SCC-AFFECTED-SCHEDULE.

/// Verify strict rank inequality across distinct SCC groups.
fn eb5_1_dag_ok(src_rank: int, dst_rank: int) -> int =
  src_rank < 0 ? 0 :
  dst_rank <= src_rank ? 0 : 1;

/// Enforce whole-group proof invalidation whenever any SCC member changes.
fn eb5_1_group_invalid_ok(member_dirty: int, group_invalidated: int, member_cnt: int) -> int =
  member_cnt <= 0 ? 0 :
  member_dirty == 0 ? 1 :
  group_invalidated != 0 ? 1 : 0;

/// Require pinned schedule digest match before accepting cached rebuild plan.
fn eb5_1_sched_pin_ok(exp_pin: int, got_pin: int, confirmed: int) -> int =
  confirmed != 0 && exp_pin > 0 && exp_pin == got_pin ? 1 : 0;

/// Run all GS-IR-REBUILD-SCC-AFFECTED-SCHEDULE contract checks.
effect(pure) fn main() -> int =
  eb5_1_dag_ok(1, 2) != 1 ? 1 :
  eb5_1_dag_ok(2, 1) != 0 ? 2 :
  eb5_1_dag_ok(0, 0) != 0 ? 3 :
  eb5_1_group_invalid_ok(1, 0, 3) != 0 ? 4 :
  eb5_1_group_invalid_ok(1, 1, 3) != 1 ? 5 :
  eb5_1_group_invalid_ok(0, 0, 0) != 0 ? 6 :
  eb5_1_sched_pin_ok(42, 42, 1) != 1 ? 7 :
  eb5_1_sched_pin_ok(42, 43, 1) != 0 ? 8 :
  0;
