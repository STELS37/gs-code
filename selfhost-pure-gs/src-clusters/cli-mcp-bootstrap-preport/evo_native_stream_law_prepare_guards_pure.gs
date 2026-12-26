fn aligned_stage_final_ok(valid: int, reads_len: int, fixed_len: int, bad_var: int) -> int =
  valid == 1 ? (bad_var == 0 ? (reads_len > 0 ? 1 : (fixed_len > 0 ? 1 : 0)) : 0) : 0;

fn direct_offset_ok(is_add: int, uses_idx: int, has_term: int, term_uses_acc: int) -> int =
  is_add == 1 ? (uses_idx == 0 ? (has_term == 1 ? (term_uses_acc == 0 ? 1 : 0) : 0) : 0) : 0;

fn sink_law_kind(is_len: int, is_bool_absorb: int, is_bigint_seed: int, is_first: int, is_add_plan: int, is_direct: int) -> int =
  is_len == 1 ? 1 :
  is_bool_absorb == 1 ? 2 :
  is_bigint_seed == 0 ? 0 :
  is_first == 1 ? 3 :
  is_add_plan == 1 ? 4 :
  is_direct == 1 ? 5 : 0;

fn stream_operand_ok(is_source: int, is_source_path: int, is_scalar: int, aligned_seq_ok: int) -> int =
  is_source == 1 ? is_source_path :
  (is_scalar == 1 ? 1 : (aligned_seq_ok == 1 ? (is_source_path == 1 ? 1 : 0) : 0));

fn stream_has_arrays_admit(has_arrays: int, filtered_before: int, aligned_ok: int) -> int =
  has_arrays == 0 ? 1 : (filtered_before == 0 ? (aligned_ok == 1 ? 1 : 0) : 0);

fn stream_filter_guard_demote(indexed: int, is_filter: int, filtered: int, guard_ok: int) -> int =
  indexed == 1 ? (is_filter == 1 ? (filtered == 0 ? (guard_ok == 1 ? 0 : 1) : 1) : 1) : 0;

fn sink_fold_caps_ok(is_fold: int, non_scalar_caps: int) -> int =
  is_fold == 0 ? 1 : (non_scalar_caps == 0 ? 1 : 0);

fn bool_absorb_const(seed: int, absorb_true: int) -> int =
  seed == absorb_true ? 1 : 0;

fn first_law_finish(seed_nonneg: int, seed: int, first_pos: int) -> int =
  seed_nonneg == 1 ? seed : (first_pos == 0 ? seed : first_pos);

fn dispatch(op: int, a: int, b: int, c: int, d: int, e: int, f: int) -> int =
  op == 0 ? aligned_stage_final_ok(a, b, c, d) :
  op == 1 ? direct_offset_ok(a, b, c, d) :
  op == 2 ? sink_law_kind(a, b, c, d, e, f) :
  op == 3 ? stream_operand_ok(a, b, c, d) :
  op == 4 ? stream_has_arrays_admit(a, b, c) :
  op == 5 ? stream_filter_guard_demote(a, b, c, d) :
  op == 6 ? sink_fold_caps_ok(a, b) :
  op == 7 ? bool_absorb_const(a, b) :
  op == 8 ? first_law_finish(a, b, c) :
  0 - 1;

fn main(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  op < 0 ? 0 - 1 :
  op > 8 ? 0 - 1 :
  a < 0 ? 0 - 1 :
  b < 0 ? 0 - 1 :
  c < 0 ? 0 - 1 :
  d < 0 ? 0 - 1 :
  e < 0 ? 0 - 1 :
  f < 0 ? 0 - 1 :
  g < 0 ? 0 - 1 :
  dispatch(op, a, b, c, d, e, f);
