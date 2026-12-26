fn join_candidate_better(a_primary: int, a_pos_len: int, b_primary: int, b_pos_len: int) -> int =
  (a_primary > b_primary || (a_primary == b_primary && a_pos_len > b_pos_len)) ? 1 : 0;

fn join_fact_transfer_add(fact_id_eq: int, already_present: int) -> int =
  (fact_id_eq != 0 && already_present == 0) ? 1 : 0;

fn join_residual_needed(has_result: int, result_pos_len: int, access_expr_len: int) -> int =
  (has_result != 0 && result_pos_len != access_expr_len) ? 1 : 0;

fn join_opposite_slot_action(found_idx_flag: int) -> int =
  found_idx_flag != 0 ? 1 : 0;

fn direct_cardinality_ok(is_group: int, where_lit_true: int, all_count_aggs: int) -> int =
  (is_group != 0 && where_lit_true != 0 && all_count_aggs != 0) ? 1 : 0;

fn packed_group_eligible(is_physical: int, table_packed: int, extrema_len: int, is_primary: int) -> int =
  (is_physical != 0 && table_packed != 0 && extrema_len == 0 && is_primary == 0) ? 1 : 0;

fn packed_group_candidate_miss(is_candidate: int, has_existing_index: int) -> int =
  (is_candidate != 0 && has_existing_index == 0) ? 0 : 1;

fn packed_group_size_guard(count_only: int, size: int) -> int =
  (count_only == 0 && size < 32) ? 0 : 1;

fn packed_group_delta_apply(has_row: int, has_expr: int, key_eq: int, where_ok: int) -> int =
  (has_row != 0 && (has_expr == 0 || key_eq != 0) && where_ok != 0) ? 1 : 0;

fn packed_group_members_nonneg(members_ok: int) -> int =
  members_ok != 0 ? 1 : 0;

fn main(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  op == 1 ? 28101 :
  (op == 2 ? join_candidate_better(a, b, c, d) :
  (op == 3 ? join_fact_transfer_add(a, b) :
  (op == 4 ? join_residual_needed(a, b, c) :
  (op == 5 ? join_opposite_slot_action(a) :
  (op == 6 ? direct_cardinality_ok(a, b, c) :
  (op == 7 ? packed_group_eligible(a, b, c, d) :
  (op == 8 ? packed_group_candidate_miss(a, b) :
  (op == 9 ? packed_group_size_guard(a, b) :
  (op == 10 ? packed_group_delta_apply(a, b, c, d) :
  (op == 11 ? packed_group_members_nonneg(a) : 0))))))))));
