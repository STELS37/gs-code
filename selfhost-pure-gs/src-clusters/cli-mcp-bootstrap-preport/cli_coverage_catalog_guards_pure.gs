// Pure-GS zero-libc port of src/cli.mjs catalogFromCoverage validation guards (W78).
// Mirrors lines 12856-12895.
// Scalar ABI (8 int64 inputs, 1 int64 result): (mode, a, b, c, d, e, f, g)
//   mode=0: selftest() -> 0 PASS, 1..12 fail code
//   mode=1: coverage_receipt_ok(valid_obj, schema_eq, snap_eq, is_arr) -> 1 ok, 0 reject
//   mode=2: coverage_test_ok(valid_obj, nonempty_id, dup_id, is_arr) -> 1 ok, 0 reject
//   mode=3: coverage_file_ok(valid_obj, nonempty_file, dup_file, src_exists, hash_eq, is_arr) -> 1 ok, 0 reject
//   mode=4: coverage_line_ok(is_safe_int, line, has_last, last_line) -> 1 ok, 0 reject
//   mode=5: focus_target_kind(focus_len, is_file_cat) -> 0 file_only, 1 node_entry
//   mode=6: cmp3(a, b) -> 0 eq, 1 gt, 2 lt

fn coverage_receipt_ok(valid_obj:int, schema_eq:int, snap_eq:int, is_arr:int) -> int =
  (valid_obj != 0 && schema_eq != 0 && snap_eq != 0 && is_arr != 0) ? 1 : 0;

fn coverage_test_ok(valid_obj:int, nonempty_id:int, dup_id:int, is_arr:int) -> int =
  (valid_obj != 0 && nonempty_id != 0 && dup_id == 0 && is_arr != 0) ? 1 : 0;

fn coverage_file_ok(valid_obj:int, nonempty_file:int, dup_file:int, src_exists:int, hash_eq:int, is_arr:int) -> int =
  (valid_obj != 0 && nonempty_file != 0 && dup_file == 0 && src_exists != 0 && hash_eq != 0 && is_arr != 0) ? 1 : 0;

fn coverage_line_ok(is_safe_int:int, line:int, has_last:int, last_line:int) -> int =
  (is_safe_int != 0 && line >= 1 && has_last != 0 && line <= last_line) ? 1 : 0;

fn focus_target_kind(focus_len:int, is_file_cat:int) -> int =
  (focus_len > 0 && is_file_cat == 0) ? 1 : 0;

fn cmp3(a:int, b:int) -> int =
  a == b ? 0 : (a > b ? 1 : 2);

fn selftest() -> int =
  coverage_receipt_ok(1, 1, 1, 1) != 1 ? 1 :
  (coverage_receipt_ok(1, 0, 1, 1) != 0 ? 2 :
  (coverage_test_ok(1, 1, 0, 1) != 1 ? 3 :
  (coverage_test_ok(1, 1, 1, 1) != 0 ? 4 :
  (coverage_file_ok(1, 1, 0, 1, 1, 1) != 1 ? 5 :
  (coverage_file_ok(1, 1, 0, 1, 0, 1) != 0 ? 6 :
  (coverage_line_ok(1, 10, 1, 100) != 1 ? 7 :
  (coverage_line_ok(1, 101, 1, 100) != 0 ? 8 :
  (focus_target_kind(2, 0) != 1 ? 9 :
  (focus_target_kind(2, 1) != 0 ? 10 :
  (cmp3(5, 3) != 1 ? 11 :
  (cmp3(3, 5) != 2 ? 12 : 0)))))))))));

fn main(mode:int, a:int, b:int, c:int, d:int, e:int, f:int, g:int) -> int =
  mode == 0 ? selftest() :
  (mode == 1 ? coverage_receipt_ok(a, b, c, d) :
  (mode == 2 ? coverage_test_ok(a, b, c, d) :
  (mode == 3 ? coverage_file_ok(a, b, c, d, e, f) :
  (mode == 4 ? coverage_line_ok(a, b, c, d) :
  (mode == 5 ? focus_target_kind(a, b) :
  (mode == 6 ? cmp3(a, b) : -99))))));
