// Pure-GS zero-libc replacement of gs_greenchat_gusd_risk.c (batch3)
fn abs_diff(a: int, b: int) -> int = (a >= b) ? (a - b) : (b - a);

fn bp_of(val: int, den: int) -> int = (val * 10000) / den;

fn eval_gusd_risk(
  circ: int, resv: int, avail: int,
  p_price: int, p_at: int, b_price: int, b_at: int,
  now: int, outflow: int
) -> int =
  let p_age = (now > p_at) ? (now - p_at) : 0 in
  let b_age = (now > b_at) ? (now - b_at) : 0 in
  let p_fresh = (p_price > 0 && p_at <= (now + 60) && p_age <= 300) ? 1 : 0 in
  let b_fresh = (b_price > 0 && b_at <= (now + 60) && b_age <= 300) ? 1 : 0 in
  let p_dep = bp_of(abs_diff(p_price, 1000000000), 1000000000) in
  let b_dep = bp_of(abs_diff(b_price, 1000000000), 1000000000) in
  let div_bp = bp_of(abs_diff(p_price, b_price), 1000000000) in
  let head = (avail > circ) ? (avail - circ) : 0 in
  (circ < 0 || resv < 0) ? 1 :
  (resv < circ) ? 2 :
  (avail < circ) ? 3 :
  (p_fresh == 0 || b_fresh == 0) ? 4 :
  (div_bp > 75) ? 5 :
  (p_dep > 100 || b_dep > 100) ? 6 :
  (outflow > 0 && head < outflow) ? 7 : 0;

fn gs_greenchat_gusd_risk_main() -> int =
  let now = 1760000000 in
  let ok =
    ((eval_gusd_risk(1000000000000, 1050000000000, 1040000000000, 1000500000, 1759999990, 999800000, 1759999980, now, 0) == 0) ? 1 : 0) +
    ((eval_gusd_risk(0, 1050000000000, 1040000000000, 1000500000, 1759999990, 999800000, 1760000060, now, 0) == 0) ? 1 : 0) +
    ((eval_gusd_risk(-1, 1050000000000, 1040000000000, 1000500000, 1759999990, 999800000, 1759999980, now, 0) == 1) ? 1 : 0) +
    ((eval_gusd_risk(1000000000000, -1, 1040000000000, 1000500000, 1759999990, 999800000, 1759999980, now, 0) == 1) ? 1 : 0) +
    ((eval_gusd_risk(1000000000000, 999999999999, 1040000000000, 1000500000, 1759999990, 999800000, 1759999980, now, 0) == 2) ? 1 : 0) +
    ((eval_gusd_risk(1000000000000, 1050000000000, 999999999999, 1000500000, 1759999990, 999800000, 1759999980, now, 0) == 3) ? 1 : 0) +
    ((eval_gusd_risk(1000000000000, 1050000000000, 1040000000000, 1000500000, 1759999699, 999800000, 1759999980, now, 0) == 4) ? 1 : 0) +
    ((eval_gusd_risk(1000000000000, 1050000000000, 1040000000000, 1000500000, 1759999990, 999800000, 1760000061, now, 0) == 4) ? 1 : 0) +
    ((eval_gusd_risk(1000000000000, 1050000000000, 1040000000000, 1000500000, 1759999990, 992000000, 1759999980, now, 0) == 5) ? 1 : 0) +
    ((eval_gusd_risk(1000000000000, 1050000000000, 1040000000000, 989000000, 1759999990, 989000000, 1759999980, now, 0) == 6) ? 1 : 0) +
    ((eval_gusd_risk(1000000000000, 1050000000000, 1040000000000, 1000500000, 1759999990, 999800000, 1759999980, now, 40000000001) == 7) ? 1 : 0) +
    ((eval_gusd_risk(1000000000000, 1050000000000, 1040000000000, 1000500000, 1759999990, 999800000, 1759999980, now, 40000000000) == 0) ? 1 : 0)
  in
  (ok == 12) ? 0 : 1;
