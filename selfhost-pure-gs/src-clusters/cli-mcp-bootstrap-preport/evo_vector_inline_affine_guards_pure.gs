// Pure-GS port of src/evolution.mjs:19046-19145 (W246)
// vector-machine establishCount, inline, affine offset, range, intern & lowerBoolean guards
fn count_const_ok(val: int) -> int =
  (val >= 8 && val <= 4294967295) ? 1 : 0;

fn count_match_ok(has_cur: int, cur_eq: int) -> int =
  (has_cur == 0 || cur_eq != 0) ? 1 : 0;

fn inline_work_ok(work: int) -> int =
  (work + 1 <= 32768) ? 1 : 0;

fn inline_call_ok(has_fn: int, no_req: int, res_ok: int, arity_eq: int) -> int =
  (has_fn != 0 && no_req != 0 && res_ok != 0 && arity_eq != 0) ? 1 : 0;

fn offset_stride_ok(stride: int, broadcast: int) -> int =
  (stride == 1 || (broadcast != 0 && stride == 0)) ? 1 : 0;

fn intern_cap_ok(nodes_len: int) -> int = nodes_len < 256 ? 1 : 0;

fn lower_bool_kind(is_lit: int, is_not: int, is_ao: int, is_if: int, is_cmp: int) -> int =
  is_lit != 0 ? 1 : (is_not != 0 ? 2 : (is_ao != 0 ? 3 : (is_if != 0 ? 4 : (is_cmp != 0 ? 5 : 0))));

fn inline_mul_const_ok(a_c: int, b_c: int) -> int =
  (a_c != 0 || b_c != 0) ? 1 : 0;

fn param_range_kind(has_dom: int, rep_id: int) -> int =
  has_dom != 0 ? 1 : (rep_id == 0 ? 2 : (rep_id == 1 ? 3 : 4));

fn main(mode: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  mode == 0 ? count_const_ok(a) :
  mode == 1 ? count_match_ok(a, b) :
  mode == 2 ? inline_work_ok(a) :
  mode == 3 ? inline_call_ok(a, b, c, d) :
  mode == 4 ? offset_stride_ok(a, b) :
  mode == 5 ? intern_cap_ok(a) :
  mode == 6 ? lower_bool_kind(a, b, c, d, e) :
  mode == 7 ? inline_mul_const_ok(a, b) :
  mode == 8 ? param_range_kind(a, b) :
  999;
