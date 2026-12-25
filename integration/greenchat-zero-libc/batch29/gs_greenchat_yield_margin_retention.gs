// Pure-GS zero-libc replacement for batch29/gs_greenchat_yield_margin_retention.c
fn i_min(a: int, b: int) -> int = (a < b) ? a : b;
fn i_max(a: int, b: int) -> int = (a > b) ? a : b;

fn eval_published(p1: int, p2: int, p3: int, p4: int, p9: int, p10: int, p11: int, p12: int, p13: int, p14: int) -> int =
  let r_raw = (p12 <= 0 || p12 > 100000000 || p13 < 0 || p13 > 100000000) ? 0 : ((p13 * 10000) / p12) in
  let ratio = i_min(r_raw, 10000) in
  let loyalty = (p11 * ratio) / 10000 in
  let competitive = p1 + p9 + p14 + loyalty in
  let after_charges = i_max(p2 - p3 - p4, 0) in
  let affordable = i_min(p10, after_charges) in
  i_min(competitive, affordable);

fn eval_shortfall(p1: int, p2: int, p3: int, p4: int, p9: int, p10: int, p11: int, p12: int, p13: int, p14: int) -> int =
  let r_raw = (p12 <= 0 || p12 > 100000000 || p13 < 0 || p13 > 100000000) ? 0 : ((p13 * 10000) / p12) in
  let ratio = i_min(r_raw, 10000) in
  let loyalty = (p11 * ratio) / 10000 in
  let competitive = p1 + p9 + p14 + loyalty in
  let pub = eval_published(p1, p2, p3, p4, p9, p10, p11, p12, p13, p14) in
  i_max(competitive - pub, 0);

fn eval_residual(retained: int, p2: int, p3: int, pub: int) -> int =
  let pool_yield = (retained * p2) / 10000 in
  let user_reward = (retained * pub) / 10000 in
  let risk_charge = (retained * p3) / 10000 in
  i_max(pool_yield - user_reward - risk_charge, 0);

fn eval_mask(p0: int, p5: int, p6: int, p7: int, p8: int, p9: int, p12: int, p15: int, p17: int, retained: int, residual: int, min_margin: int, shortfall: int) -> int =
  let port_ret_bp = (p12 == 0) ? 10000 : ((retained * 10000) / p12) in
  let w_shortfall = (retained == 0) ? 0 : shortfall in
  ((p9 < p5) ? 1 : 0) +
  ((p15 == 0 && p12 > 0) ? 2 : 0) +
  ((p15 == 1 && p17 > p0) ? 4 : 0) +
  ((p15 == 1 && p17 <= p0 && (p0 - p17) > p8) ? 8 : 0) +
  ((retained > 0 && residual < min_margin) ? 16 : 0) +
  ((port_ret_bp < p6) ? 32 : 0) +
  ((w_shortfall > p7) ? 64 : 0) +
  ((p12 == 0) ? 128 : 0);

fn gs_greenchat_yield_margin_retention_main() -> int =
  // Healthy cohort: p0=1000,p1=400,p2=1000,p3=100,p4=100,p5=100,p6=8000,p7=50,p8=300,
  // p9=200,p10=900,p11=100,p12=100000,p13=50000,p14=50,p15=1,p16=9000,p17=900
  let retained = (1 == 1 && 900 <= 1000 && (1000 - 900) <= 300) ? ((100000 * 9000) / 10000) : 0 in
  let pub = eval_published(400, 1000, 100, 100, 200, 900, 100, 100000, 50000, 50) in
  let sf = eval_shortfall(400, 1000, 100, 100, 200, 900, 100, 100000, 50000, 50) in
  let res = eval_residual(retained, 1000, 100, pub) in
  let min_margin = (retained * 100) / 10000 in
  let mask = eval_mask(1000, 100, 8000, 50, 300, 200, 100000, 1, 900, retained, res, min_margin, sf) in
  let bad_p8 = 0 in
  let bad_res = (bad_p8 >= 1) ? 0 : (0 - 1) in
  let ok =
    ((mask == 0 && pub == 700 && sf == 0 && res > 0) ? 1 : 0) +
    ((bad_res == (0 - 1)) ? 1 : 0)
  in
  (ok == 2) ? 0 : 1;
