// Pure-GS contract for p143_native_affine_fold (replaces gs_p143_native_affine_fold.c)
fn p143_compose_a(a1:int, a2:int) -> int = a1 * a2;
fn p143_compose_b(a2:int, b1:int, b2:int) -> int = a2 * b1 + b2;

fn p143_eligible(linear:int, pure:int) -> int =
  (linear < 0 || linear > 1 || pure < 0 || pure > 1) ? 3 :
  (linear == 1 && pure == 1) ? 1 : 0;

fn gs_p143_native_affine_fold() -> int =
  let c0 = p143_compose_a(2, 3) == 6 && p143_compose_b(3, 5, 7) == 22 ? 1 : 0 in
  let c1 = c0 + (p143_eligible(1, 1) == 1 && p143_eligible(1, 0) == 0 && p143_eligible(0, 1) == 0 ? 1 : 0) in
  let c2 = c1 + (p143_eligible(2, 1) == 3 && p143_eligible(1, -1) == 3 ? 1 : 0) in
  c2 == 3 ? 0 : 3;
