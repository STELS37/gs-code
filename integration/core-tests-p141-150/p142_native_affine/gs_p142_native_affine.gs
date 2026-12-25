// Pure-GS contract for p142_native_affine (replaces gs_p142_native_affine.c)
fn p142_det(a:int, b:int, c:int, d:int) -> int =
  a * d - b * c;

fn p142_check_det(a:int, b:int, c:int, d:int) -> int =
  p142_det(a, b, c, d) == 0 ? 3 : 0;

fn p142_apply_x(a:int, b:int, tx:int) -> int = a + b + tx;
fn p142_apply_y(c:int, d:int, ty:int) -> int = c + d + ty;

fn p142_cache_inv(g:int, p:int) -> int =
  (g < 0 || g > 1 || p < 0 || p > 1) ? 3 :
  g == 1 ? 1 : 0;

fn gs_p142_native_affine() -> int =
  let c0 = p142_det(1, 0, 0, 1) == 1 && p142_check_det(1, 0, 0, 1) == 0 ? 1 : 0 in
  let c1 = c0 + (p142_det(2, 4, 1, 2) == 0 && p142_check_det(2, 4, 1, 2) == 3 ? 1 : 0) in
  let c2 = c1 + (p142_apply_x(1, 0, 5) == 6 && p142_apply_y(0, 1, 3) == 4 ? 1 : 0) in
  let c3 = c2 + (p142_cache_inv(1, 0) == 1 && p142_cache_inv(0, 1) == 0 && p142_cache_inv(2, 0) == 3 ? 1 : 0) in
  c3 == 4 ? 0 : 3;
