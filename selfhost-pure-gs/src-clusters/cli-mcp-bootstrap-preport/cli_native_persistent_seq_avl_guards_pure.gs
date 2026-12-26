fn cli_tag() -> int = 31102;

fn avl_balance_case(lh: int, rh: int) -> int =
  lh > (rh + 1) ? 1 : (rh > (lh + 1) ? 2 : 0);

fn avl_double_rotate_left(llh: int, lrh: int) -> int =
  llh < lrh ? 1 : 0;

fn avl_double_rotate_right(rrh: int, rlh: int) -> int =
  rrh < rlh ? 1 : 0;

fn join_coalesce_leaves(ah: int, bh: int, alen: int, blen: int) -> int =
  (ah == 1 && bh == 1 && (alen + blen) <= 128) ? 1 : 0;

fn build_is_leaf(start: int, end_pos: int) -> int =
  end_pos <= start ? 0 : ((end_pos - start) <= 128 ? 1 : 2);

fn split_boundary(index: int, node_len: int) -> int =
  index == 0 ? 1 : (index == node_len ? 2 : 0);

fn lazy_size_valid(size: int, has_load: int) -> int =
  (size <= 4294967295 && has_load == 1) ? 1 : 0;

fn lazy_leaf_valid(is_arr: int, arr_len: int, n: int, ok_items: int) -> int =
  (is_arr == 1 && arr_len == n && ok_items == 1) ? 1 : 0;

fn main(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  op == 0 ? cli_tag() :
  op == 1 ? avl_balance_case(a, b) :
  op == 2 ? avl_double_rotate_left(a, b) :
  op == 3 ? avl_double_rotate_right(a, b) :
  op == 4 ? join_coalesce_leaves(a, b, c, d) :
  op == 5 ? build_is_leaf(a, b) :
  op == 6 ? split_boundary(a, b) :
  op == 7 ? lazy_size_valid(a, b) :
  op == 8 ? lazy_leaf_valid(a, b, c, d) :
  0;
