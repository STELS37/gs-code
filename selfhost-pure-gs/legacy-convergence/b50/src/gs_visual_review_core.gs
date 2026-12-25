// Pure-GS deterministic core for integration/native-app/visual-review.mjs
// Batch 50 (legacy-convergence/b50)
// ABI: --ordinal -1 --regions 0 --scalars 16 --bool-mask 0 --scalar-result

fn screenshot_dim_match(shot_w:int, shot_h:int, vp_w:int, vp_h:int, density:int) -> int =
  (density > 0 && vp_w > 0 && vp_h > 0 && shot_w == vp_w * density && shot_h == vp_h * density) ? 1 : 0;

fn recommend_variant_code(vp_w:int) -> int =
  vp_w >= 1000 ? 3 :
  vp_w >= 500 ? 2 :
  vp_w >= 360 ? 1 :
  0;

fn is_frozen_control_visible(frozen:int) -> int =
  frozen == 0 ? 1 : 0;

fn is_frozen_notice_visible(frozen:int) -> int =
  frozen != 0 ? 1 : 0;

fn differs_from_math(math_id:int, rec_id:int) -> int =
  math_id != rec_id ? 1 : 0;

fn is_trial_clean(state_unchanged:int, revision:int, stable:int, findings:int) -> int =
  (state_unchanged != 0 && revision == 0 && stable != 0 && findings == 0) ? 1 : 0;

fn dispatch(
  s0:int, s1:int, s2:int, s3:int, s4:int, s5:int, s6:int, s7:int,
  s8:int, s9:int, s10:int, s11:int, s12:int, s13:int, s14:int, s15:int
) -> int =
  s0 == 0 ? 5002 :
  s0 == 1 ? screenshot_dim_match(s1, s2, s3, s4, s5) :
  s0 == 2 ? recommend_variant_code(s1) :
  s0 == 3 ? is_frozen_control_visible(s1) :
  s0 == 4 ? is_frozen_notice_visible(s1) :
  s0 == 5 ? differs_from_math(s1, s2) :
  s0 == 6 ? is_trial_clean(s1, s2, s3, s4) :
  0 - 1;
