// Pure-GS deterministic core for integration/native-app/visual-observation.mjs
// Batch 48 (legacy-convergence/b48)
// ABI: --ordinal -1 --regions 0 --scalars 16 --bool-mask 0 --scalar-result

fn round64(x:int) -> int =
  x >= 0 ? ((x + 32) / 64) * 64 : ((x - 32) / 64) * 64;

fn is_viewport_deferred(elem_y:int, elem_h:int, vp_top:int, vp_h:int) -> int =
  (elem_y < (vp_top - 1) || (elem_y + elem_h) > (vp_top + vp_h + 1)) ? 1 : 0;

fn is_clipped(x:int, y:int, w:int, h:int, clip_x:int, clip_y:int, clip_w:int, clip_h:int) -> int =
  (x < (clip_x - 1) || y < (clip_y - 1) || (x + w) > (clip_x + clip_w + 1) || (y + h) > (clip_y + clip_h + 1)) ? 1 : 0;

fn probe_hit(px:int, py:int, vp_w:int, vp_h:int, owner_match:int) -> int =
  (px >= 0 && py >= 0 && px < vp_w && py < vp_h && owner_match == 1) ? 1 : 0;

fn rect_area_nonneg(w:int, h:int) -> int =
  (w > 0 && h > 0) ? (w * h) : 0;

fn dispatch(
  s0:int, s1:int, s2:int, s3:int, s4:int, s5:int, s6:int, s7:int,
  s8:int, s9:int, s10:int, s11:int, s12:int, s13:int, s14:int, s15:int
) -> int =
  s0 == 0 ? 4801 :
  s0 == 1 ? round64(s1) :
  s0 == 2 ? is_viewport_deferred(s1, s2, s3, s4) :
  s0 == 3 ? is_clipped(s1, s2, s3, s4, s5, s6, s7, s8) :
  s0 == 4 ? probe_hit(s1, s2, s3, s4, s5) :
  s0 == 5 ? rect_area_nonneg(s1, s2) :
  0 - 1;
