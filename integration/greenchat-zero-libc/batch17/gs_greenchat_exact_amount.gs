// Pure-GS zero-libc replacement of gs_greenchat_exact_amount.c (batch17)
fn pow10(n: int) -> int =
  (n <= 0) ? 1 :
  (n == 1) ? 10 :
  (n == 2) ? 100 :
  (n == 4) ? 10000 :
  (n == 6) ? 1000000 :
  (n == 8) ? 100000000 : 1000000000;

fn notional_floor(a: int, b: int, scale: int) -> int =
  (scale < 0 || scale > 9) ? -1 : ((a * b) / pow10(scale));

fn rescale_exact(v: int, from_s: int, to_s: int) -> int =
  (from_s == to_s) ? v :
  (to_s > from_s) ? (v * pow10(to_s - from_s)) :
  let d = pow10(from_s - to_s) in
  ((v % d) == 0) ? (v / d) : -1;

fn check_scale(s: int) -> int = (s >= 0 && s <= 255) ? 1 : 0;

fn gs_greenchat_exact_amount_main() -> int =
  let ok =
    ((check_scale(8) == 1 && check_scale(256) == 0) ? 1 : 0) +
    ((rescale_exact(12300, 4, 2) == 123) ? 1 : 0) +
    ((rescale_exact(12345, 4, 2) == -1) ? 1 : 0) +
    ((rescale_exact(123, 2, 4) == 12300) ? 1 : 0) +
    ((notional_floor(150000000, 600000000, 8) == 900000000) ? 1 : 0) +
    ((notional_floor(100, 50, 2) == 50) ? 1 : 0)
  in
  (ok == 6) ? 0 : 1;
