fn joint_cand_header_ok(has_fn: int, res_ok: int, has_ints_p: int, is_total: int) -> int =
  (has_fn != 0 && res_ok != 0 && has_ints_p != 0 && is_total != 0) ? 1 : 0;

fn joint_cand_result(has_fold: int, has_mixed: int) -> int =
  (has_fold != 0 && has_mixed != 0) ? 1 : 0;

fn resident_entry_ok(has_bs: int, rows_len: int, any_cand: int) -> int =
  (has_bs != 0 && rows_len > 0 && any_cand != 0) ? 1 : 0;

fn resident_snap_ok(frozen: int, is_arr_or_persist: int) -> int =
  (frozen != 0 && is_arr_or_persist != 0) ? 1 : 0;

fn resident_partial_ok(lane_undef: int, all_exact: int) -> int =
  (lane_undef != 0 && all_exact != 0) ? 1 : 0;

fn fanout_limits_ok(outputs_len: int, length: int, any_len_ne: int, any_slot_gt: int, no_work: int, low_dem: int) -> int =
  (outputs_len <= 32 && length > 0 && any_len_ne == 0 && any_slot_gt == 0 && no_work == 0 && low_dem == 0) ? 1 : 0;

fn fanout_work_ok(length: int, outputs_len: int, slots_len: int) -> int =
  (length * ((outputs_len + slots_len) > 1 ? (outputs_len + slots_len) : 1)) >= 4096 ? 1 : 0;

fn fanout_node_ok(has_fn: int, len_eq: int, desc_sz: int) -> int =
  (has_fn != 0 && len_eq != 0 && desc_sz < 64) ? 1 : 0;

fn evo_joint_fanout(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  (op < 0 || op > 7 || a < 0 || b < 0 || c < 0 || d < 0 || e < 0 || f < 0 || g < 0) ? (0 - 1) :
  (op == 0 ? joint_cand_header_ok(a, b, c, d) :
  (op == 1 ? joint_cand_result(a, b) :
  (op == 2 ? resident_entry_ok(a, b, c) :
  (op == 3 ? resident_snap_ok(a, b) :
  (op == 4 ? resident_partial_ok(a, b) :
  (op == 5 ? fanout_limits_ok(a, b, c, d, e, f) :
  (op == 6 ? fanout_work_ok(a, b, c) :
  fanout_node_ok(a, b, c))))))));
