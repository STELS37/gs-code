fn min2(a: int, b: int) -> int =
  a <= b ? a : b;

fn ordered_bound_result(n: int, offset: int, start: int, stride: int, rank: int) -> int =
  min2(n, offset + start + stride * rank);

fn prog_idx_page_of(n: int) -> int =
  n / 4096;

fn prog_idx_offset_of(n: int) -> int =
  (n % 4096) * 32;

fn prog_idx_shared_valid(has_shared: int, ordinal: int, shared_size: int) -> int =
  (has_shared == 1 && ordinal < shared_size) ? 1 : 0;

fn prog_idx_verify_byte_idx(ordinal: int) -> int =
  ordinal / 8;

fn prog_idx_slot_for(word: int, slots_len: int) -> int =
  slots_len > 0 ? (word % slots_len) : 0;

fn prog_idx_advance_slot(slot: int, slots_len: int) -> int =
  slots_len > 0 ? ((slot + 1) == slots_len ? 0 : (slot + 1)) : 0;

fn prog_idx_global_ordinal(shared_size: int, ordinal: int) -> int =
  shared_size + ordinal;

fn dispatch_core(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  op == 0 ? 32702 :
  op == 1 ? ordered_bound_result(a, b, c, d, e) :
  op == 2 ? prog_idx_page_of(a) :
  op == 3 ? prog_idx_offset_of(a) :
  op == 4 ? prog_idx_shared_valid(a, b, c) :
  op == 5 ? prog_idx_verify_byte_idx(a) :
  op == 6 ? prog_idx_slot_for(a, b) :
  op == 7 ? prog_idx_advance_slot(a, b) :
  op == 8 ? prog_idx_global_ordinal(a, b) :
  (0 - 1);

fn main(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  (op < 0 || a < 0 || b < 0 || c < 0 || d < 0 || e < 0 || f < 0 || g < 0 || op > 8) ? (0 - 1) :
  dispatch_core(op, a, b, c, d, e, f, g);
