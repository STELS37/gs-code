// Pure-GS zero-libc port of src/mcp-stdio.mjs physicalBatchState & portfolio bounds guards (W79).
// Mirrors lines 2147-2208.
// Scalar ABI (8 int64 inputs, 1 int64 result): (mode, a, b, c, d, e, f, g)
//   mode=0: selftest() -> 0 PASS, 1..14 fail code
//   mode=1: initial_obj_ok(has_initial, is_obj, is_arr) -> 1 ok, 0 invalid
//   mode=2: initial_entry_ok(is_safe_int, canonical_key, is_exclusive) -> 1 ok, 0 invalid
//   mode=3: check_access_action(cell_mode, is_load, is_init) -> 0 obs_r, 1 obs_w, 2 ok, 3 uninit_scr, 4 miss_excl
//   mode=4: batch_io_count_ok(src_reads, mach_reads, supplied_reads) -> 1 ok, 0 mismatch
//   mode=5: final_domain_ok(src_size, mach_size, missing_keys) -> 1 ok, 0 mismatch
//   mode=6: portfolio_extent_ok(is_safe_int, n, min_v, max_v) -> 1 ok, 0 invalid

fn initial_obj_ok(has_initial:int, is_obj:int, is_arr:int) -> int =
  (has_initial != 0 && is_obj != 0 && is_arr == 0) ? 1 : 0;

fn initial_entry_ok(is_safe_int:int, canonical_key:int, is_exclusive:int) -> int =
  (is_safe_int != 0 && canonical_key != 0 && is_exclusive != 0) ? 1 : 0;

fn check_access_action(cell_mode:int, is_load:int, is_init:int) -> int =
  cell_mode == 2 ? (is_load != 0 ? 0 : 1) :
  ((is_load != 0 && is_init == 0) ? (cell_mode == 1 ? 3 : 4) : 2);

fn batch_io_count_ok(src_reads:int, mach_reads:int, supplied_reads:int) -> int =
  (src_reads >= 0 && src_reads == supplied_reads && mach_reads == supplied_reads) ? 1 : 0;

fn final_domain_ok(src_size:int, mach_size:int, missing_keys:int) -> int =
  (src_size >= 0 && src_size == mach_size && missing_keys == 0) ? 1 : 0;

fn portfolio_extent_ok(is_safe_int:int, n:int, min_v:int, max_v:int) -> int =
  (is_safe_int != 0 && n >= min_v && n <= max_v) ? 1 : 0;

fn selftest() -> int =
  initial_obj_ok(1, 1, 0) != 1 ? 1 :
  (initial_obj_ok(1, 1, 1) != 0 ? 2 :
  (initial_entry_ok(1, 1, 1) != 1 ? 3 :
  (initial_entry_ok(1, 0, 1) != 0 ? 4 :
  (check_access_action(2, 1, 0) != 0 ? 5 :
  (check_access_action(2, 0, 0) != 1 ? 6 :
  (check_access_action(1, 1, 0) != 3 ? 7 :
  (check_access_action(0, 1, 0) != 4 ? 8 :
  (check_access_action(0, 1, 1) != 2 ? 9 :
  (batch_io_count_ok(2, 2, 2) != 1 ? 10 :
  (batch_io_count_ok(2, 1, 2) != 0 ? 11 :
  (final_domain_ok(3, 3, 0) != 1 ? 12 :
  (portfolio_extent_ok(1, 5, 1, 10) != 1 ? 13 :
  (portfolio_extent_ok(1, 11, 1, 10) != 0 ? 14 : 0)))))))))))));

fn main(mode:int, a:int, b:int, c:int, d:int, e:int, f:int, g:int) -> int =
  mode == 0 ? selftest() :
  (mode == 1 ? initial_obj_ok(a, b, c) :
  (mode == 2 ? initial_entry_ok(a, b, c) :
  (mode == 3 ? check_access_action(a, b, c) :
  (mode == 4 ? batch_io_count_ok(a, b, c) :
  (mode == 5 ? final_domain_ok(a, b, c) :
  (mode == 6 ? portfolio_extent_ok(a, b, c, d) : -99))))));
