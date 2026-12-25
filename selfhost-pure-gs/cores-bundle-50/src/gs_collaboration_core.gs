fn collab_hash_ok(is_str: int, len: int, bad_chars: int) -> int =
  (is_str == 1) ? ((len == 64) ? ((bad_chars == 0) ? 1 : 0) : 0) : 0;

fn collab_record_ok(truthy: int, is_obj: int, is_arr: int, unknown_keys: int) -> int =
  (truthy == 1) ? ((is_obj == 1) ? ((is_arr == 0) ? ((unknown_keys == 0) ? 1 : 0) : 0) : 0) : 0;

fn collab_int_ok(is_safe_int: int, val: int, min_v: int, max_v: int) -> int =
  (is_safe_int == 1) ? ((val >= min_v) ? ((val <= max_v) ? 1 : 0) : 0) : 0;

fn collab_opt_bool_ok(is_def: int, is_bool: int) -> int =
  (is_def == 0) ? 1 : ((is_bool == 1) ? 1 : 0);

fn collab_search_opt_int_ok(is_def: int, is_safe_int: int, val: int, is_max_iter: int) -> int =
  (is_def == 0) ? 1 :
    ((is_max_iter == 1) ? collab_int_ok(is_safe_int, val, 1, 64) :
      collab_int_ok(is_safe_int, val, 1, 4294967295));

fn collab_offset_limit_ok(is_def: int, is_safe_int: int, val: int) -> int =
  (is_def == 0) ? 1 : collab_int_ok(is_safe_int, val, 0, 4294967295);

fn collab_brief_status_ok(status_code: int) -> int =
  (status_code == 1) ? 1 : ((status_code == 2) ? 1 : 0);

fn collab_brief_compact_ok(status_code: int, proof_proven: int, has_contract_compat: int, bad_task_goal: int, active_bad: int, has_impact: int, impact_clean: int) -> int =
  (collab_brief_status_ok(status_code) == 1) ?
    ((proof_proven == 1) ?
      ((has_contract_compat == 0) ?
        ((bad_task_goal == 0) ?
          ((active_bad == 0) ?
            ((has_impact == 1) ?
              ((impact_clean == 1) ? 1 : 0)
            : 0)
          : 0)
        : 0)
      : 0)
    : 0)
  : 0;

fn collab_brief_apply(want_brief: int, status_code: int, proof_proven: int, blocker_flags: int, has_impact: int, unresolved: int, unexpected: int) -> int =
  (want_brief == 1) ?
    ((collab_brief_status_ok(status_code) == 1) ?
      ((proof_proven == 1) ?
        ((blocker_flags == 0) ?
          ((has_impact == 1) ?
            ((unresolved == 0) ?
              ((unexpected == 0) ? 1 : 0)
            : 0)
          : 0)
        : 0)
      : 0)
    : 0)
  : 0;

fn collab_conv_budgets_ok(max_proposals_def: int, max_proposals: int, max_attempts_def: int, max_attempts: int) -> int =
  (((max_proposals_def == 0) ? 1 : ((max_proposals >= 1) ? 1 : 0)) == 1) ?
    ((max_attempts_def == 0) ? 1 : ((max_attempts >= 1) ? ((max_attempts <= 16) ? 1 : 0) : 0))
  : 0;

fn collab_handoff_ids_ok(is_def: int, is_arr: int, len: int, bad_hash_count: int) -> int =
  (is_def == 0) ? 1 :
    ((is_arr == 1) ?
      ((len >= 1) ?
        ((bad_hash_count == 0) ? 1 : 0)
      : 0)
    : 0);

fn collab_conv_decision(count: int, max_proposals: int, ids_len: int) -> int =
  (count > max_proposals) ? 1 : ((ids_len == 0) ? 2 : 0);

fn collab_conv_retry_more(status_retry: int, attempts: int, max_attempts: int) -> int =
  (status_retry == 1) ? ((attempts < max_attempts) ? 1 : 0) : 0;

fn collab_pub_max_attempts_ok(is_def: int, is_safe_int: int, val: int) -> int =
  (is_def == 0) ? 1 : collab_int_ok(is_safe_int, val, 1, 16);

fn collab_submit_mode_check(has_source: int, has_ops: int, has_source_view: int) -> int =
  (has_source == 1) ?
    ((has_ops == 1) ? 0 : 2)
  : ((has_ops == 1) ? 2 : ((has_source_view == 1) ? 1 : 3));

fn collab_submit_published(has_handoff_id: int, status_code: int) -> int =
  (has_handoff_id == 1) ?
    ((status_code == 1) ? 1 : ((status_code == 2) ? 1 : 0))
  : 0;

fn collab_conv_effective_count(has_selected: int, selected_len: int, snapshot_total: int) -> int =
  (has_selected == 1) ? selected_len : snapshot_total;

fn collab_dispatch_lo(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  (op == 0) ? collab_hash_ok(a, b, c) :
  (op == 1) ? collab_record_ok(a, b, c, d) :
  (op == 2) ? collab_int_ok(a, b, c, d) :
  (op == 3) ? collab_opt_bool_ok(a, b) :
  (op == 4) ? collab_search_opt_int_ok(a, b, c, d) :
  (op == 5) ? collab_offset_limit_ok(a, b, c) :
  (op == 6) ? collab_brief_compact_ok(a, b, c, d, e, f, g) :
  (op == 7) ? collab_brief_apply(a, b, c, d, e, f, g) :
  (0 - 1);

fn collab_dispatch_hi(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  (op == 8) ? collab_conv_budgets_ok(a, b, c, d) :
  (op == 9) ? collab_handoff_ids_ok(a, b, c, d) :
  (op == 10) ? collab_conv_decision(a, b, c) :
  (op == 11) ? collab_conv_retry_more(a, b, c) :
  (op == 12) ? collab_pub_max_attempts_ok(a, b, c) :
  (op == 13) ? collab_submit_mode_check(a, b, c) :
  (op == 14) ? collab_submit_published(a, b) :
  (op == 15) ? collab_conv_effective_count(a, b, c) :
  (0 - 1);

fn collab_dispatch(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  (op <= 7) ? collab_dispatch_lo(op, a, b, c, d, e, f, g) :
    collab_dispatch_hi(op, a, b, c, d, e, f, g);
