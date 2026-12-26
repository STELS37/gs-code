fn flat_equal_route_guard(same_ref: int, arr_a: int, arr_b: int, len_eq: int, obj_a: int, obj_b: int, keys_eq: int) -> int =
  same_ref == 1 ? 1
  : (arr_a == 1 || arr_b == 1) ? ((arr_a == 1 && arr_b == 1 && len_eq == 1) ? 2 : 0)
  : ((obj_a == 1 && obj_b == 1 && keys_eq == 1) ? 3 : 0);

fn structural_equal_tag_guard(same_ref: int, has_choice: int, choice_eq: int, has_brand: int, brand_eq: int, seq_a: int, seq_b: int) -> int =
  same_ref == 1 ? 1
  : has_choice == 1 ? (choice_eq == 1 ? 2 : 0)
  : has_brand == 1 ? (brand_eq == 1 ? 3 : 0)
  : ((seq_a == 1 || seq_b == 1) ? ((seq_a == 1 && seq_b == 1) ? 4 : 0) : 5);

fn native_key_int_guard(is_zero: int, has_leading_zero: int, all_digits: int, len: int) -> int =
  len <= 0 ? 0
  : is_zero == 1 ? (len == 1 ? 1 : 0)
  : ((has_leading_zero == 0 && all_digits == 1) ? 1 : 0);

fn repeat_walk_action_guard(kind_code: int) -> int =
  kind_code == 1 ? 2
  : kind_code == 2 ? 0
  : kind_code == 3 ? 1
  : 0;

fn lis_bsearch_step(lo: int, hi: int, end_mid: int, pos: int) -> int =
  end_mid < pos ? (((lo + hi) / 2) + 1) : ((lo + hi) / 2);

fn main(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  op == 0 ? 27502
  : op == 1 ? flat_equal_route_guard(a, b, c, d, e, f, g)
  : op == 2 ? structural_equal_tag_guard(a, b, c, d, e, f, g)
  : op == 3 ? native_key_int_guard(a, b, c, d)
  : op == 4 ? repeat_walk_action_guard(a)
  : op == 5 ? lis_bsearch_step(a, b, c, d)
  : -1;
