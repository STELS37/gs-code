fn must_read_intersect(in_cond: int, in_sel_a: int, in_sel_b: int) -> int =
  in_cond == 1 ? 1 : (in_sel_a == 1 ? (in_sel_b == 1 ? 1 : 0) : 0);

fn strict_chunk_break(end_idx: int, start_idx: int, econ_inline: int) -> int =
  end_idx > start_idx ? (end_idx - start_idx >= 32 ? 1 : (econ_inline == 0 ? 1 : 0)) : 0;

fn balanced_mid(lo: int, hi: int) -> int =
  hi > lo ? lo + (hi - lo) / 2 : lo;

fn balanced_depth(blocks: int) -> int =
  blocks <= 1 ? 0 : (blocks <= 2 ? 1 : (blocks <= 4 ? 2 : (blocks <= 8 ? 3 : (blocks <= 16 ? 4 : 5))));

fn local_proj_route(needed_len: int, econ_inline: int, must_eq_needed: int) -> int =
  needed_len == 0 ? 0 : (econ_inline == 1 ? 1 : (must_eq_needed == 1 ? 2 : 3));

fn repeat_guarded_offset(changing_guards: int) -> int =
  changing_guards > 0 ? 1 : 0;

fn repeat_is_scalar(fields_len: int, guarded: int) -> int =
  fields_len == 1 ? (guarded == 0 ? 1 : 0) : 0;

fn repeat_type_code(fields_len: int, guarded: int, all_int: int) -> int =
  fields_len == 1 ? (guarded == 0 ? 1 : (all_int == 1 ? 2 : 3)) : (all_int == 1 ? 2 : 3);

fn repeat_members_count(fields_len: int, guarded: int) -> int =
  fields_len + (guarded == 1 ? 1 : 0);

fn dispatch(op: int, a: int, b: int, c: int) -> int =
  op == 0 ? must_read_intersect(a, b, c) :
  op == 1 ? strict_chunk_break(a, b, c) :
  op == 2 ? balanced_mid(a, b) :
  op == 3 ? balanced_depth(a) :
  op == 4 ? local_proj_route(a, b, c) :
  op == 5 ? repeat_guarded_offset(a) :
  op == 6 ? repeat_is_scalar(a, b) :
  op == 7 ? repeat_type_code(a, b, c) :
  op == 8 ? repeat_members_count(a, b) :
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
  dispatch(op, a, b, c);
