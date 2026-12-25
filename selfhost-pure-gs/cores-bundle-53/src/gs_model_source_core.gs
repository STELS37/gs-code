fn ms_kind_from_token(tok_id: int) -> int =
  (tok_id == 0) ? 0 :
  (tok_id == 1) ? 1 :
  (tok_id <= 8) ? 2 :
  (tok_id <= 12) ? 3 :
  (tok_id <= 15) ? 4 : 0;

fn ms_exact_reuse_hit(has_gen: int, source_eq: int) -> int =
  (has_gen == 1) ? ((source_eq == 1) ? 1 : 0) : 0;

fn ms_kind_fallback(has_state: int, fast_kind: int, full_kind: int) -> int =
  (has_state == 1) ? ((fast_kind != 0) ? fast_kind : full_kind) : full_kind;

fn ms_prior_compiled_match(has_prior: int, prior_kind: int, kind: int) -> int =
  (has_prior == 1) ? ((prior_kind == kind) ? 1 : 0) : 0;

fn ms_can_reuse_model(has_parsed: int, has_prior: int, prior_kind: int, kind: int, deep_eq: int) -> int =
  (has_parsed == 1) ?
    ((has_prior == 1) ?
      ((prior_kind == kind) ?
        ((deep_eq == 1) ? 1 : 0)
      : 0)
    : 0)
  : 0;

fn ms_state_model_kind(views_len: int, has_presentation: int) -> int =
  (views_len >= 1) ? 5 : ((has_presentation == 1) ? 5 : 1);

fn ms_finish_route(reused: int, kind: int, views_len: int, has_presentation: int) -> int =
  (reused == 1) ? 0 :
  (kind == 1) ? ((ms_state_model_kind(views_len, has_presentation) == 5) ? 1 : 2) :
  (kind == 2) ? 3 :
  (kind == 3) ? 4 : 5;

fn ms_state_compile_stats_mode(has_state: int, kind: int, current_eq_prev: int) -> int =
  (has_state == 1) ?
    ((kind == 1) ?
      ((current_eq_prev == 1) ? 1 : 2)
    : 0)
  : 0;

fn ms_app_compile_stats_mode(has_state: int, model_kind: int, reused_model: int) -> int =
  (has_state == 1) ?
    ((model_kind == 5) ?
      ((reused_model == 1) ? 1 : 2)
    : 0)
  : 0;

fn ms_semantic_hash_ok(is_str: int) -> int =
  (is_str == 1) ? 1 : 0;

fn ms_binding_pos_ok(has_prev: int, prev_id: int, binding_id: int) -> int =
  (has_prev == 0) ? 1 : ((prev_id == binding_id) ? 1 : 0);

fn ms_analysis_route(kind: int, has_state: int) -> int =
  (kind == 4) ? 1 :
  (has_state == 1) ? 2 :
  (kind == 1) ? 3 :
  (kind == 2) ? 4 :
  (kind == 3) ? 5 : 0;

fn ms_counter_is_reuse(reused_model: int, tensor_graph_reused: int) -> int =
  (reused_model == 1) ? 1 : ((tensor_graph_reused == 1) ? 1 : 0);

fn ms_stats_invariant(inspections: int, model_reuses: int, model_compilations: int) -> int =
  (inspections == (model_reuses + model_compilations)) ? 1 : 0;

fn ms_state_reuse_ops(current_eq_prev: int, ops_len: int) -> int =
  (current_eq_prev == 1) ? ops_len : 0;

fn ms_state_compiled_ops(current_eq_prev: int, ops_len: int) -> int =
  (current_eq_prev == 1) ? 0 : ops_len;

fn ms_dispatch_lo(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  (op == 0) ? ms_kind_from_token(a) :
  (op == 1) ? ms_exact_reuse_hit(a, b) :
  (op == 2) ? ms_kind_fallback(a, b, c) :
  (op == 3) ? ms_prior_compiled_match(a, b, c) :
  (op == 4) ? ms_can_reuse_model(a, b, c, d, e) :
  (op == 5) ? ms_state_model_kind(a, b) :
  (op == 6) ? ms_finish_route(a, b, c, d) :
  (op == 7) ? ms_state_compile_stats_mode(a, b, c) :
  (0 - 1);

fn ms_dispatch_hi(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  (op == 8) ? ms_app_compile_stats_mode(a, b, c) :
  (op == 9) ? ms_semantic_hash_ok(a) :
  (op == 10) ? ms_binding_pos_ok(a, b, c) :
  (op == 11) ? ms_analysis_route(a, b) :
  (op == 12) ? ms_counter_is_reuse(a, b) :
  (op == 13) ? ms_stats_invariant(a, b, c) :
  (op == 14) ? ms_state_reuse_ops(a, b) :
  (op == 15) ? ms_state_compiled_ops(a, b) :
  (0 - 1);

fn ms_dispatch(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  (op <= 7) ? ms_dispatch_lo(op, a, b, c, d, e, f, g) :
    ms_dispatch_hi(op, a, b, c, d, e, f, g);
