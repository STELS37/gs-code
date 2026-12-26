// Pure-GS extraction: src/cli.mjs:17726-17825 (createNativeViewportIndex Fenwick/window/measure/range guards)
// Zero-libc deterministic ELF64, 8-scalar uint32 ABI (<8q -> <q)

fn vp_covers(start: int, end: int, win_start: int, win_end: int) -> int =
  ((start >= win_start && end <= win_end) || start == end) ? 1 : 0;

fn vp_offset_idx_ok(is_int: int, idx: int, size: int) -> int =
  (is_int != 0 && idx <= size) ? 1 : 0;

fn vp_total(size: int, off_size: int, gap: int) -> int =
  size == 0 ? 0 :
  off_size >= gap ? off_size - gap : 0;

fn vp_sparse_mode_ok(is_replace_window: int, sparse: int) -> int =
  is_replace_window != 0 ? (sparse != 0 ? 1 : 0) :
  sparse == 0 ? 1 : 0;

fn vp_len_compat(reset: int, size: int, w_len: int) -> int =
  (reset != 0 || size == w_len || size == 0) ? 1 : 0;

fn vp_measure_height_ok(is_int: int, height: int) -> int =
  (is_int != 0 && height >= 1) ? 1 : 0;

fn vp_measure_action(height: int, estimate: int, measurements: int) -> int =
  (height != estimate && measurements != 0) ? 1 : 0;

fn vp_range_empty(size: int, extent: int) -> int =
  (size == 0 || extent == 0) ? 1 : 0;

fn main(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  op == 0 ? vp_covers(a, b, c, d) :
  op == 1 ? vp_offset_idx_ok(a, b, c) :
  op == 2 ? vp_total(a, b, c) :
  op == 3 ? vp_sparse_mode_ok(a, b) :
  op == 4 ? vp_len_compat(a, b, c) :
  op == 5 ? vp_measure_height_ok(a, b) :
  op == 6 ? vp_measure_action(a, b, c) :
  op == 7 ? vp_range_empty(a, b) : 0;
