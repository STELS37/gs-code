// Pure-GS zero-libc port of src/cli.mjs prioritizeTests & _r4ReadCatalog/_r4Classify guards (W80).
// Mirrors lines 12897-12965.
// Scalar ABI (8 int64 inputs, 1 int64 result): (mode, a, b, c, d, e, f, g)
//   mode=0: selftest() -> 0 PASS, 1..14 fail code
//   mode=1: catalog_target_ok(valid_obj, nonempty_file, has_name, nonempty_name, has_cat, nonempty_cat, has_ord) -> 1 ok, 0 inv
//   mode=2: ordinal_ok(has_ord, is_safe_int, ord, has_name) -> 1 ok, 0 invalid
//   mode=3: classify_unresolved(has_test, targets_len, file_present, matched_count) -> 1 unres, 0 res
//   mode=4: delta_pair_ok(before_eq, after_eq) -> 1 ok, 0 mismatch
//   mode=5: test_priority_code(has_prev, hash_eq, a_dir, b_dir, a_unres, b_unres, file_imp) -> 0 dir, 1 unres, 2 file, 3 rem
//   mode=6: priority_is_direct(has_prev, hash_eq, a_dir, b_dir) -> 1 direct, 0 other

fn catalog_target_ok(valid_obj:int, nonempty_file:int, has_name:int, nonempty_name:int, has_cat:int, nonempty_cat:int, has_ord:int) -> int =
  (valid_obj != 0 && nonempty_file != 0 &&
   (has_name == 0 || nonempty_name != 0) &&
   (has_cat == 0 || (nonempty_cat != 0 && has_name != 0)) &&
   (has_ord == 0 || has_name != 0)) ? 1 : 0;

fn ordinal_ok(has_ord:int, is_safe_int:int, ord:int, has_name:int) -> int =
  has_ord == 0 ? 1 : ((is_safe_int != 0 && ord >= 0 && has_name != 0) ? 1 : 0);

fn classify_unresolved(has_test:int, targets_len:int, file_present:int, matched_count:int) -> int =
  (has_test == 0 || targets_len <= 0 || file_present == 0 || matched_count != 1) ? 1 : 0;

fn delta_pair_ok(before_eq:int, after_eq:int) -> int =
  (before_eq != 0 && after_eq != 0) ? 1 : 0;

fn priority_is_direct(has_prev:int, hash_eq:int, a_dir:int, b_dir:int) -> int =
  (has_prev == 0 || hash_eq == 0 || a_dir != 0 || b_dir != 0) ? 1 : 0;

fn test_priority_code(has_prev:int, hash_eq:int, a_dir:int, b_dir:int, a_unres:int, b_unres:int, file_imp:int) -> int =
  priority_is_direct(has_prev, hash_eq, a_dir, b_dir) != 0 ? 0 :
  ((a_unres != 0 || b_unres != 0) ? 1 :
  (file_imp != 0 ? 2 : 3));

fn selftest() -> int =
  catalog_target_ok(1, 1, 0, 0, 0, 0, 0) != 1 ? 1 :
  (catalog_target_ok(1, 1, 0, 0, 1, 1, 0) != 0 ? 2 :
  (catalog_target_ok(1, 1, 1, 1, 1, 1, 1) != 1 ? 3 :
  (ordinal_ok(0, 0, 0, 0) != 1 ? 4 :
  (ordinal_ok(1, 1, 0, 1) != 1 ? 5 :
  (ordinal_ok(1, 1, 0, 0) != 0 ? 6 :
  (classify_unresolved(1, 1, 1, 1) != 0 ? 7 :
  (classify_unresolved(1, 1, 1, 2) != 1 ? 8 :
  (delta_pair_ok(1, 1) != 1 ? 9 :
  (test_priority_code(0, 1, 0, 0, 0, 0, 0) != 0 ? 10 :
  (test_priority_code(1, 1, 0, 0, 1, 0, 0) != 1 ? 11 :
  (test_priority_code(1, 1, 0, 0, 0, 0, 1) != 2 ? 12 :
  (test_priority_code(1, 1, 0, 0, 0, 0, 0) != 3 ? 13 :
  (priority_is_direct(1, 0, 0, 0) != 1 ? 14 : 0)))))))))))));

fn main(mode:int, a:int, b:int, c:int, d:int, e:int, f:int, g:int) -> int =
  mode == 0 ? selftest() :
  (mode == 1 ? catalog_target_ok(a, b, c, d, e, f, g) :
  (mode == 2 ? ordinal_ok(a, b, c, d) :
  (mode == 3 ? classify_unresolved(a, b, c, d) :
  (mode == 4 ? delta_pair_ok(a, b) :
  (mode == 5 ? test_priority_code(a, b, c, d, e, f, g) :
  (mode == 6 ? priority_is_direct(a, b, c, d) : -99))))));
