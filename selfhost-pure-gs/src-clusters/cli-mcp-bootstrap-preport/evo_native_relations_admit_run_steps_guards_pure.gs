// Pure-GS W290 guard module: evo_native_relations_admit_run_steps_guards_pure
// Source: src/evolution.mjs:23446-23545 (admit top-K, collect scan loop, runSteps dispatch, mutation checks)

fn tag_id() -> int = 29001;

fn admit_mode(is_infinite: int, out_len: int, limit: int, precedes_root: int) -> int =
  is_infinite > 0 ? 1 :
  out_len < limit ? 2 :
  precedes_root > 0 ? 3 : 0;

fn collect_loop_eligible(has_limit: int, has_lex: int, lex_clauses: int, has_bounds: int, lower_ge_upper: int) -> int =
  (has_limit > 0 && (has_lex == 0 || lex_clauses > 0) && !(has_bounds > 0 && lower_ge_upper > 0)) ? 1 : 0;

fn direct_bound_ok(has_lower: int, lower: int, has_upper: int, upper: int, v: int) -> int =
  ((has_lower == 0 || v > lower) && (has_upper == 0 || v < upper)) ? 1 : 0;

fn ordered_break_now(ordered: int, out_len: int, limit: int) -> int =
  (ordered > 0 && out_len == limit) ? 1 : 0;

fn fused_needs_refresh(has_fused: int, index: int, fused_end: int) -> int =
  (has_fused == 0 || index >= fused_end) ? 1 : 0;

fn step_dispatch_code(step_kind: int) -> int =
  step_kind == 1 ? 1 :
  step_kind == 2 ? 2 :
  step_kind == 3 ? 3 :
  step_kind == 4 ? 4 :
  step_kind == 5 ? 5 :
  step_kind == 6 ? 6 :
  step_kind == 7 ? 7 :
  step_kind == 8 ? 8 :
  step_kind == 9 ? 9 : 10;

fn each_skip_item(is_excluded: int, is_seen: int) -> int =
  (is_excluded > 0 || is_seen > 0) ? 1 : 0;

fn require_reject(has_computed: int, expr_ok: int) -> int =
  (has_computed == 0 && expr_ok == 0) ? 1 : 0;

fn mutation_gate(has_computed: int, computed_enabled: int, has_when: int, when_ok: int, has_id: int, already_written: int) -> int =
  (has_computed > 0 ? computed_enabled == 0 : (has_when > 0 && when_ok == 0)) ? 1 :
  has_id == 0 ? 2 :
  already_written > 0 ? 3 : 0;

fn post_phase_needed(post_index: int) -> int =
  post_index >= 0 ? 1 : 0;

fn main(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  op == 1 ? tag_id() :
  op == 2 ? admit_mode(a, b, c, d) :
  op == 3 ? collect_loop_eligible(a, b, c, d, e) :
  op == 4 ? direct_bound_ok(a, b, c, d, e) :
  op == 5 ? ordered_break_now(a, b, c) :
  op == 6 ? fused_needs_refresh(a, b, c) :
  op == 7 ? step_dispatch_code(a) :
  op == 8 ? each_skip_item(a, b) :
  op == 9 ? require_reject(a, b) :
  op == 10 ? mutation_gate(a, b, c, d, e, f) :
  op == 11 ? post_phase_needed(a) :
  0;
