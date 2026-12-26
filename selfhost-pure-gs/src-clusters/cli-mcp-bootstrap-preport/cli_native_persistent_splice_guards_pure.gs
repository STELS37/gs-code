fn concat_mode(a_pers: int, b_pers: int, a_len: int, b_len: int) -> int =
  (a_pers == 0 && b_pers == 0) ? 0 :
  a_len == 0 ? 1 :
  b_len == 0 ? 2 : 3;

fn splice_edit_valid(at: int, read: int, values_len: int, remove: int) -> int =
  (at >= read && at <= values_len && remove <= (values_len - at)) ? 1 : 0;

fn splice_edit_active(remove: int, insert_len: int) -> int =
  (remove > 0 || insert_len > 0) ? 1 : 0;

fn splice_size_ok(size: int) -> int =
  size <= 4294967295 ? 1 : 0;

fn splice_uses_flat(is_pers: int, size: int, force_packed: int, packed_thr: int, thr: int) -> int =
  (is_pers == 0 && size < (force_packed != 0 ? packed_thr : thr)) ? 1 : 0;

fn splice_single_replace_all(all_rem1_ins1: int) -> int =
  all_rem1_ins1 == 1 ? 1 : 0;

fn proj_node_bytes(height: int, measure_bytes: int) -> int =
  height == 1 ? (96 + measure_bytes) : 96;

fn proj_block_bytes(has_reuse: int, reuse_bytes: int, output_len: int, measure_bytes: int) -> int =
  has_reuse != 0 ? reuse_bytes : (output_len > 0 ? (96 + measure_bytes) : 64);

fn dispatch_core(op: int, a: int, b: int, c: int, d: int, e: int) -> int =
  op == 0 ? 31502 :
  op == 1 ? concat_mode(a, b, c, d) :
  op == 2 ? splice_edit_valid(a, b, c, d) :
  op == 3 ? splice_edit_active(a, b) :
  op == 4 ? splice_size_ok(a) :
  op == 5 ? splice_uses_flat(a, b, c, d, e) :
  op == 6 ? splice_single_replace_all(a) :
  op == 7 ? proj_node_bytes(a, b) :
  op == 8 ? proj_block_bytes(a, b, c, d) :
  0;

fn main(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  (op < 0 || a < 0 || b < 0 || c < 0 || d < 0 || e < 0 || f < 0 || g < 0 || op > 8) ? (0 - 1) :
  dispatch_core(op, a, b, c, d, e);
