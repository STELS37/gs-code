// Pure-GS port of src/cli.mjs:21526-21625 (W241)
// mergeExpression + nativeActiveGoalIndex pure-logic guards
fn merge_expr_decision(c_eq_p: int, b_eq_p: int, b_eq_c: int, has_args: int, shape_bc: int, shape_bp: int) -> int =
  (c_eq_p != 0 || b_eq_p != 0) ? 1 :
  (b_eq_c != 0 ? 2 : ((has_args == 0 || shape_bc == 0 || shape_bp == 0) ? 0 : 3));

fn merge_fn_decision(c_eq_p: int, b_eq_p: int, b_eq_c: int) -> int =
  (c_eq_p != 0 || b_eq_p != 0) ? 1 : (b_eq_c != 0 ? 2 : 3);

fn addition_decision(exists: int, same_hash: int) -> int =
  exists == 0 ? 1 : (same_hash != 0 ? 0 : 2);

fn merge_status(conflicts_len: int) -> int = conflicts_len != 0 ? 0 : 1;

fn fingerprint_valid(all_obj_hash: int) -> int = all_obj_hash != 0 ? 1 : 0;

fn index_remove_action(has_task: int, deleted_id: int, ids_size: int, groups_size: int) -> int =
  (has_task == 0 || deleted_id == 0) ? 0 :
  (ids_size != 0 ? 1 : (groups_size != 0 ? 2 : 3));

fn index_add_ok(has_task: int, has_exec: int, all_hash_ok: int) -> int =
  (has_task == 0 && (has_exec == 0 || all_hash_ok != 0)) ? 1 : 0;

fn select_group_action(expected_known: int, expected_eq_cur: int) -> int =
  (expected_known != 0 && expected_eq_cur != 0) ? 0 : 1;

fn select_member_emit(excluded: int) -> int = excluded != 0 ? 0 : 1;

fn main(mode: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  mode == 0 ? merge_expr_decision(a, b, c, d, e, f) :
  mode == 1 ? merge_fn_decision(a, b, c) :
  mode == 2 ? addition_decision(a, b) :
  mode == 3 ? merge_status(a) :
  mode == 4 ? fingerprint_valid(a) :
  mode == 5 ? index_remove_action(a, b, c, d) :
  mode == 6 ? index_add_ok(a, b, c) :
  mode == 7 ? select_group_action(a, b) :
  mode == 8 ? select_member_emit(a) :
  999;
