// Pure-GS zero-libc replacement of gs_greenchat_capital_liquidity_stress.c (batch5)
fn horizon_cap(dep: int, base: int, out: int, red_bp: int) -> int =
  (base < 0 || base < out) ? 0 :
  let avail = base - out in
  let locked_bp = 10000 - red_bp in
  (locked_bp == 0) ? dep :
  let cap = (avail * 10000) / locked_bp in
  (cap >= dep) ? dep : cap;

fn horizon_breached(base: int, out: int, cand: int, red_bp: int) -> int =
  (base < 0 || base < out) ? 1 :
  let redeemable = (cand * red_bp) / 10000 in
  let locked = cand - redeemable in
  ((base - out) < locked) ? 1 : 0;

fn gs_greenchat_capital_liquidity_stress_main() -> int =
  let c1 = horizon_cap(1000, 100, 0, 99) in
  let b1 = horizon_breached(100, 0, 101, 99) in
  let b2 = horizon_breached(100, 0, 100, 0) in
  let b3 = horizon_breached(-1, 0, 0, 0) in
  let b4 = horizon_breached(100, 101, 0, 0) in
  let c5 = horizon_cap(1000, 500, 100, 2000) in
  let ok =
    ((c1 == 100) ? 1 : 0) +
    ((b1 == 1) ? 1 : 0) +
    ((b2 == 0) ? 1 : 0) +
    ((b3 == 1) ? 1 : 0) +
    ((b4 == 1) ? 1 : 0) +
    ((c5 == 500) ? 1 : 0)
  in
  (ok == 6) ? 0 : 1;
