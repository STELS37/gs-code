// Pure-GS zero-libc port of src/evolution.mjs composePortableRecipes loop guards (W78).
// Mirrors lines 2466-2528.
// Scalar ABI (8 int64 inputs, 1 int64 result): (mode, a, b, c, d, e, f, g)
//   mode=0: selftest() -> 0 PASS, 1..14 fail code
//   mode=1: yield_now(depth, already_yielded) -> 1 yield, 0 skip
//   mode=2: expand_allowed(depth, max_iterations) -> 1 expand, 0 stop
//   mode=3: recipe_sig_ok(is_component, sig_eq) -> 1 ok, 0 skip
//   mode=4: subst_result_ok(has_result, root_changed) -> 1 ok, 0 skip
//   mode=5: remaining_cmp(depth_a, depth_b, len_a, len_b, key_cmp) -> 0 eq, 1 gt, 2 lt
//   mode=6: found_insert_ok(depth) -> 1 insert, 0 skip

fn yield_now(depth:int, already_yielded:int) -> int =
  (depth >= 2 && already_yielded == 0) ? 1 : 0;

fn expand_allowed(depth:int, max_iterations:int) -> int =
  depth < max_iterations ? 1 : 0;

fn recipe_sig_ok(is_component:int, sig_eq:int) -> int =
  (is_component != 0 || sig_eq != 0) ? 1 : 0;

fn subst_result_ok(has_result:int, root_changed:int) -> int =
  (has_result != 0 && root_changed != 0) ? 1 : 0;

fn tier2(d:int) -> int = d >= 2 ? 1 : 0;

fn remaining_cmp(depth_a:int, depth_b:int, len_a:int, len_b:int, key_cmp:int) -> int =
  tier2(depth_a) != tier2(depth_b) ? (tier2(depth_a) > tier2(depth_b) ? 2 : 1) :
  (len_a != len_b ? (len_a > len_b ? 1 : 2) :
  (depth_a != depth_b ? (depth_a > depth_b ? 1 : 2) :
  (key_cmp != 0 ? (key_cmp > 0 ? 1 : 2) : 0)));

fn found_insert_ok(depth:int) -> int =
  depth > 0 ? 1 : 0;

fn selftest() -> int =
  yield_now(2, 0) != 1 ? 1 :
  (yield_now(2, 1) != 0 ? 2 :
  (yield_now(1, 0) != 0 ? 3 :
  (expand_allowed(5, 12) != 1 ? 4 :
  (expand_allowed(12, 12) != 0 ? 5 :
  (recipe_sig_ok(1, 0) != 1 ? 6 :
  (recipe_sig_ok(0, 0) != 0 ? 7 :
  (subst_result_ok(1, 1) != 1 ? 8 :
  (subst_result_ok(1, 0) != 0 ? 9 :
  (remaining_cmp(2, 1, 9, 3, 0) != 2 ? 10 :
  (remaining_cmp(2, 3, 4, 5, 0) != 2 ? 11 :
  (remaining_cmp(2, 3, 4, 4, 0) != 2 ? 12 :
  (remaining_cmp(2, 2, 4, 4, 0) != 0 ? 13 :
  (found_insert_ok(1) != 1 ? 14 : 0)))))))))))));

fn main(mode:int, a:int, b:int, c:int, d:int, e:int, f:int, g:int) -> int =
  mode == 0 ? selftest() :
  (mode == 1 ? yield_now(a, b) :
  (mode == 2 ? expand_allowed(a, b) :
  (mode == 3 ? recipe_sig_ok(a, b) :
  (mode == 4 ? subst_result_ok(a, b) :
  (mode == 5 ? remaining_cmp(a, b, c, d, e) :
  (mode == 6 ? found_insert_ok(a) : -99))))));
