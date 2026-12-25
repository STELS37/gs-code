fn rw_commutative(op_code: int) -> int =
  (op_code == 1) ? 1 : ((op_code == 2) ? 1 : 0);

fn rw_operation(op_code: int) -> int =
  (op_code >= 1) ? ((op_code <= 4) ? 1 : 0) : 0;

fn rw_certify_precheck(before_int: int, after_int: int, before_params: int, after_params: int, param_mismatch: int, before_op_ok: int, arith_ok: int) -> int =
  (before_int == 1) ?
    ((after_int == 1) ?
      ((before_params == after_params) ?
        ((param_mismatch == 0) ?
          ((before_op_ok == 1) ?
            ((arith_ok == 1) ? 1 : 0)
          : 0)
        : 0)
      : 0)
    : 0)
  : 0;

fn rw_tick_ok(work: int, n: int) -> int =
  ((work + n) <= 20000) ? 1 : 0;

fn rw_normalize_var(has_pos: int, has_role: int, declare: int) -> int =
  (has_pos == 0) ? 0 :
  (has_role == 1) ? 2 :
  (declare == 1) ? 1 : 0;

fn rw_certify_finish(valid: int, lhs_hash_eq_rhs: int, norm_eq: int) -> int =
  (valid == 1) ?
    ((lhs_hash_eq_rhs == 0) ?
      ((norm_eq == 1) ? 1 : 0)
    : 0)
  : 0;

fn rw_error_swallow(is_exhausted: int, is_range_err: int) -> int =
  (is_exhausted == 1) ? 1 : ((is_range_err == 1) ? 1 : 0);

fn rw_set_entry_ok(is_certified: int) -> int =
  (is_certified == 1) ? 1 : 0;

fn rw_origin_dedup_add(has_rule: int, origin_exists: int) -> int =
  (has_rule == 0) ? 2 :
  (origin_exists == 1) ? 0 : 1;

fn rw_set_nonempty(count: int) -> int =
  (count >= 1) ? 1 : 0;

fn rw_identity_ok(has_set: int) -> int =
  (has_set == 1) ? 1 : 0;

fn rw_match_entry_check(is_certified: int) -> int =
  (is_certified == 1) ? 1 : 0;

fn rw_match_seen_pattern(has_matched: int, matched_eq_node: int) -> int =
  (has_matched == 0) ? 2 :
  (matched_eq_node == 1) ? 1 : 0;

fn rw_match_node_action(pat_op: int, node_op: int, pat_val_eq: int, pat_args_len: int, node_args_len: int) -> int =
  (pat_op == 5) ? 1 :
  (pat_op != node_op) ? 0 :
  (pat_op == 6) ? ((pat_val_eq == 1) ? 2 : 0) :
  (pat_args_len == node_args_len) ? 3 : 0;

fn rw_match_commute_branch(op_code: int, pat_same_args: int, node_same_args: int) -> int =
  (rw_commutative(op_code) == 1) ?
    ((pat_same_args == 0) ?
      ((node_same_args == 0) ? 1 : 0)
    : 0)
  : 0;

fn rw_match_commute_cost(pending_len: int, matched_size: int, bindings_size: int) -> int =
  pending_len + matched_size + bindings_size + 1;

fn rw_dispatch_lo(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  (op == 0) ? rw_commutative(a) :
  (op == 1) ? rw_operation(a) :
  (op == 2) ? rw_certify_precheck(a, b, c, d, e, f, g) :
  (op == 3) ? rw_tick_ok(a, b) :
  (op == 4) ? rw_normalize_var(a, b, c) :
  (op == 5) ? rw_certify_finish(a, b, c) :
  (op == 6) ? rw_error_swallow(a, b) :
  (op == 7) ? rw_set_entry_ok(a) :
  (0 - 1);

fn rw_dispatch_hi(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  (op == 8) ? rw_origin_dedup_add(a, b) :
  (op == 9) ? rw_set_nonempty(a) :
  (op == 10) ? rw_identity_ok(a) :
  (op == 11) ? rw_match_entry_check(a) :
  (op == 12) ? rw_match_seen_pattern(a, b) :
  (op == 13) ? rw_match_node_action(a, b, c, d, e) :
  (op == 14) ? rw_match_commute_branch(a, b, c) :
  (op == 15) ? rw_match_commute_cost(a, b, c) :
  (0 - 1);

fn rw_dispatch(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  (op <= 7) ? rw_dispatch_lo(op, a, b, c, d, e, f, g) :
    rw_dispatch_hi(op, a, b, c, d, e, f, g);
