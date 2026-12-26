// Pure-GS extraction: src/cli.mjs:19926-20025 (repairIntent, checkGoalConflict, repairGoals, assessRepair & collectRepairSamples guards)
// Zero-libc deterministic ELF64, 8-scalar uint32 ABI (<8q -> <q)

fn repair_intent_ok(is_array: int, all_strings: int, all_known: int) -> int =
  (is_array == 0 || all_strings == 0) ? 1 :
  all_known == 0 ? 2 : 0;

fn repair_goals_status(any_failed: int, all_proven: int) -> int =
  any_failed == 1 ? 2 :
  all_proven == 1 ? 1 : 0;

fn assess_repair_stage(goals_proven: int, affected_all_ok: int, outside_all_preserved: int) -> int =
  goals_proven == 0 ? 0 :
  affected_all_ok == 0 ? 1 :
  outside_all_preserved == 0 ? 2 : 3;

fn goal_conflict_pair_check(same_hash: int, pair_failed: int, has_failed_post: int) -> int =
  same_hash == 1 ? 0 :
  (pair_failed == 1 && has_failed_post == 1) ? 2 : 1;

fn collect_repair_sample_kind(is_goal_failed: int, is_contract_failed: int, is_outside_changed: int, has_ce: int) -> int =
  is_goal_failed == 1 ? 1 :
  (is_contract_failed == 1 && has_ce == 1) ? 2 :
  (is_outside_changed == 1 && has_ce == 1) ? 3 : 0;

fn main(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  op == 0 ? repair_intent_ok(a, b, c) :
  op == 1 ? repair_goals_status(a, b) :
  op == 2 ? assess_repair_stage(a, b, c) :
  op == 3 ? goal_conflict_pair_check(a, b, c) :
  op == 4 ? collect_repair_sample_kind(a, b, c, d) : 9;
