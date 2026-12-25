// Pure-GS v2 policy contract for gs_std_dedup (--skip-const & --skip-trivial)
// Body classes: 0=structural, 1=const_literal, 2=trivial_scalar_accessor, 3=trivial_pred_or_mask
fn dedup_v2_skip_for_autofix(skip_const:int, body_class:int) -> int =
  (skip_const != 0 && body_class == 1) ? 1 : 0;

fn dedup_v2_skip_for_alpha(skip_const:int, skip_trivial:int, body_class:int) -> int =
  (skip_const != 0 && body_class == 1) ? 1 :
  (skip_trivial != 0 && (body_class == 2 || body_class == 3)) ? 1 : 0;

fn dedup_v2_allow_rewrite(skip_const:int, body_class:int, same_file:int) -> int =
  same_file != 0 ? 0 :
  dedup_v2_skip_for_autofix(skip_const, body_class) != 0 ? 0 : 1;

fn gs_std_dedup_policy() -> int =
  let c0 = dedup_v2_skip_for_autofix(1, 1) == 1 && dedup_v2_skip_for_autofix(0, 1) == 0 ? 1 : 0 in
  let c1 = c0 + (dedup_v2_skip_for_autofix(1, 0) == 0 ? 1 : 0) in
  let c2 = c1 + (dedup_v2_skip_for_alpha(1, 1, 2) == 1 && dedup_v2_skip_for_alpha(1, 1, 3) == 1 ? 1 : 0) in
  let c3 = c2 + (dedup_v2_skip_for_alpha(1, 0, 2) == 0 && dedup_v2_skip_for_alpha(1, 1, 0) == 0 ? 1 : 0) in
  let c4 = c3 + (dedup_v2_allow_rewrite(1, 1, 0) == 0 && dedup_v2_allow_rewrite(1, 0, 0) == 1 ? 1 : 0) in
  let c5 = c4 + (dedup_v2_allow_rewrite(1, 0, 1) == 0 ? 1 : 0) in
  c5 == 6 ? 0 : 3;
