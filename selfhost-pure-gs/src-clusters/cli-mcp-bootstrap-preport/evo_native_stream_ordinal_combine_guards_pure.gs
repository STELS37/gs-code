fn min2(a: int, b: int) -> int = a < b ? a : b;
fn max2(a: int, b: int) -> int = a > b ? a : b;

fn ordinal_suffix_ok(has_prior_filter: int, suffix_non_map: int) -> int =
  has_prior_filter == 1 ? (suffix_non_map == 0 ? 1 : 0) : 0;

fn component_key_fits(key_len: int, budget: int) -> int =
  2 * key_len + 512 <= min2(65536, budget / 8) ? 1 : 0;

fn ordinal_eliminated(orig_len: int, new_len: int) -> int =
  orig_len >= new_len ? orig_len - new_len : 0;

fn demand_count_only(is_length: int, filters: int) -> int =
  is_length == 1 ? (filters == 1 ? 1 : 0) : 0;

fn combine_done(kind_code: int, val: int, fixed: int) -> int =
  kind_code == 1 ? (val > 0 ? 1 : 0) :
  (kind_code == 2 ? (val == fixed ? 1 : 0) : 0);

fn combine_first_count(left_count: int, left_first: int, right_count: int, right_first: int) -> int =
  left_first > 0 ? left_count : (right_first > 0 ? 0 : left_count + right_count);

fn combine_first_pos(left_count: int, left_first: int, right_first: int) -> int =
  left_first > 0 ? left_first : (right_first > 0 ? left_count + right_first : 0);

fn combine_add_val(left_val: int, right_val: int) -> int =
  left_val + right_val;

fn demand_degree_merge(cur_deg: int, new_deg: int) -> int =
  max2(cur_deg, new_deg);

fn dispatch(op: int, a: int, b: int, c: int, d: int) -> int =
  op == 0 ? ordinal_suffix_ok(a, b) :
  op == 1 ? component_key_fits(a, b) :
  op == 2 ? ordinal_eliminated(a, b) :
  op == 3 ? demand_count_only(a, b) :
  op == 4 ? combine_done(a, b, c) :
  op == 5 ? combine_first_count(a, b, c, d) :
  op == 6 ? combine_first_pos(a, b, c) :
  op == 7 ? combine_add_val(a, b) :
  op == 8 ? demand_degree_merge(a, b) :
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
  dispatch(op, a, b, c, d);
