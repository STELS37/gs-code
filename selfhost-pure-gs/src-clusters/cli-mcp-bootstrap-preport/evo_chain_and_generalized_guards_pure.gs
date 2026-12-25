// Pure-GS zero-libc port of src/evolution.mjs chain & generalized recipe guards (W76).
// Mirrors lines 2310-2369.
// Scalar ABI (8 int64 inputs, 1 int64 result): (mode, a, b, c, d, e, f, g)
//   mode=0: selftest() -> 0 PASS, 1..12 fail code
//   mode=1: chain_step_ok(is_relative, sig_match) -> 1 ok, 0 reject
//   mode=2: role_matcher_ok(has_template, profile_eq, is_relative, shape_eq) -> 1 ok, 0 skip
//   mode=3: gen_recipe_header_ok(has_recipe, schema_eq, sites, max_sites) -> 1 ok, 0 reject
//   mode=4: role_choice_pick(has_choices, is_relative, shape_found_idx) -> 0..N idx or -1 fail
//   mode=5: gen_recipe_commit_ok(ops_count, remaining_choices) -> 1 ok, 0 reject
//   mode=6: chain_instantiate_ok(sig_match, has_op) -> 1 ok, 0 reject

fn chain_step_ok(is_relative:int, sig_match:int) -> int =
  (is_relative != 0 && sig_match != 0) ? 1 : 0;

fn role_matcher_ok(has_template:int, profile_eq:int, is_relative:int, shape_eq:int) -> int =
  (has_template != 0 && profile_eq != 0 && (is_relative != 0 || shape_eq != 0)) ? 1 : 0;

fn gen_recipe_header_ok(has_recipe:int, schema_eq:int, sites:int, max_sites:int) -> int =
  (has_recipe != 0 && schema_eq != 0 && sites >= 0 && sites <= max_sites) ? 1 : 0;

fn role_choice_pick(has_choices:int, is_relative:int, shape_found_idx:int) -> int =
  has_choices == 0 ? -1 :
  (is_relative != 0 ? 0 : (shape_found_idx >= 0 ? shape_found_idx : -1));

fn gen_recipe_commit_ok(ops_count:int, remaining_choices:int) -> int =
  (ops_count > 0 && remaining_choices == 0) ? 1 : 0;

fn chain_instantiate_ok(sig_match:int, has_op:int) -> int =
  (sig_match != 0 && has_op != 0) ? 1 : 0;

fn selftest() -> int =
  chain_step_ok(1, 1) != 1 ? 1 :
  (chain_step_ok(0, 1) != 0 ? 2 :
  (role_matcher_ok(1, 1, 1, 0) != 1 ? 3 :
  (role_matcher_ok(1, 1, 0, 0) != 0 ? 4 :
  (role_matcher_ok(1, 1, 0, 1) != 1 ? 5 :
  (gen_recipe_header_ok(1, 1, 3, 5) != 1 ? 6 :
  (gen_recipe_header_ok(1, 1, 6, 5) != 0 ? 7 :
  (role_choice_pick(0, 1, 0) != -1 ? 8 :
  (role_choice_pick(1, 1, 2) != 0 ? 9 :
  (role_choice_pick(1, 0, 2) != 2 ? 10 :
  (gen_recipe_commit_ok(2, 0) != 1 ? 11 :
  (chain_instantiate_ok(1, 1) != 1 ? 12 : 0)))))))))));

fn main(mode:int, a:int, b:int, c:int, d:int, e:int, f:int, g:int) -> int =
  mode == 0 ? selftest() :
  (mode == 1 ? chain_step_ok(a, b) :
  (mode == 2 ? role_matcher_ok(a, b, c, d) :
  (mode == 3 ? gen_recipe_header_ok(a, b, c, d) :
  (mode == 4 ? role_choice_pick(a, b, c) :
  (mode == 5 ? gen_recipe_commit_ok(a, b) :
  (mode == 6 ? chain_instantiate_ok(a, b) : -99))))));
