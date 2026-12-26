fn int_page_kind(fits_s32: int, fits_u32: int, fits_safe: int) -> int =
  fits_s32 == 1 ? 1 : (fits_u32 == 1 ? 2 : (fits_safe == 1 ? 3 : 4));

fn int_page_bytes(is_array: int, payload_bytes: int) -> int =
  96 + payload_bytes;

fn copy_words_geom_ok(is_native_seq: int, values_len: int, target_len: int) -> int =
  (is_native_seq == 1 && values_len == target_len) ? 1 : 0;

fn seal_is_leaf_eligible(n: int, block_size: int, has_node: int, is_leaf: int) -> int =
  (n > 0 && n <= block_size && (has_node == 0 || is_leaf == 1)) ? 1 : 0;

fn seal_branch_same(has_node: int, left_eq: int, right_eq: int) -> int =
  (has_node == 1 && left_eq == 1 && right_eq == 1) ? 1 : 0;

fn seal_left_size(has_node: int, node_left_len: int, n: int) -> int =
  has_node == 1 ? node_left_len : (n / 2);

fn decimal_range_nonempty(has_node: int, lo: int, hi: int) -> int =
  (has_node == 1 && lo < hi) ? 1 : 0;

fn leaf_refs_eligible(is_storage: int, is_frozen: int) -> int =
  (is_storage == 1 && is_frozen == 1) ? 1 : 0;

fn dispatch_core(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  op == 0 ? 32102 :
  op == 1 ? int_page_kind(a, b, c) :
  op == 2 ? int_page_bytes(a, b) :
  op == 3 ? copy_words_geom_ok(a, b, c) :
  op == 4 ? seal_is_leaf_eligible(a, b, c, d) :
  op == 5 ? seal_branch_same(a, b, c) :
  op == 6 ? seal_left_size(a, b, c) :
  op == 7 ? decimal_range_nonempty(a, b, c) :
  op == 8 ? leaf_refs_eligible(a, b) :
  (0 - 1);

fn main(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  (op < 0 || a < 0 || b < 0 || c < 0 || d < 0 || e < 0 || f < 0 || g < 0 || op > 8) ? (0 - 1) :
  dispatch_core(op, a, b, c, d, e, f, g);
