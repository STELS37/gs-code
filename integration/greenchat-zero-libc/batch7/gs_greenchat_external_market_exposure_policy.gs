// Pure-GS zero-libc replacement of gs_greenchat_external_market_exposure_policy.c (batch7)
fn req_quote_reserve(uncov: int, p_base: int, p_quote: int, stress_bp: int) -> int =
  (uncov <= 0) ? 0 :
  let num = uncov * p_quote * (10000 + stress_bp) in
  let den = p_base * 10000 in
  ((num - 1) / den) + 1;

fn eval_buy(
  liab: int, back: int, dep: int, comm_this: int, comm_other: int,
  p_base: int, p_quote: int, max_liab: int, util_bp: int, single_bp: int, stress_bp: int, intent: int
) -> int =
  let liab_after = liab + intent in
  let uncov_b = (liab > back) ? (liab - back) : 0 in
  let uncov_a = (liab_after > back) ? (liab_after - back) : 0 in
  let req_b = req_quote_reserve(uncov_b, p_base, p_quote, stress_bp) in
  let req_a = req_quote_reserve(uncov_a, p_base, p_quote, stress_bp) in
  let res_lim = (dep * util_bp) / 10000 in
  let sng_lim = (dep * single_bp) / 10000 in
  let add = (req_a > comm_this) ? (req_a - comm_this) : 0 in
  let tgt = (req_a > comm_this) ? req_a : comm_this in
  (liab_after > max_liab) ? 11 :
  (comm_this < req_b) ? 12 :
  ((comm_other + comm_this) > res_lim) ? 13 :
  ((comm_other + tgt) > res_lim) ? 14 :
  (add > sng_lim) ? 15 : 2;

fn eval_exp(
  liab: int, back: int, dep: int, comm_this: int, comm_other: int,
  p_base: int, p_quote: int, max_liab: int, util_bp: int, single_bp: int, stress_bp: int, side: int, intent: int
) -> int =
  (util_bp < 1 || util_bp > 10000 || single_bp < 1 || single_bp > 10000) ? -1 :
  (stress_bp < 0 || stress_bp > 5000 || single_bp > util_bp || intent <= 0) ? -1 :
  (side == 1) ? ((intent > liab) ? 10 : 1) :
  eval_buy(liab, back, dep, comm_this, comm_other, p_base, p_quote, max_liab, util_bp, single_bp, stress_bp, intent);

fn gs_greenchat_external_market_exposure_policy_main() -> int =
  let ok =
    ((eval_exp(1000, 200, 10000, 0, 99999, 100, 250, 5000, 8000, 2000, 500, 1, 400) == 1) ? 1 : 0) +
    ((eval_exp(1000, 200, 10000, 0, 0, 100, 250, 5000, 8000, 2000, 500, 1, 1000) == 1) ? 1 : 0) +
    ((eval_exp(1000, 200, 10000, 0, 0, 100, 250, 5000, 8000, 2000, 500, 1, 1001) == 10) ? 1 : 0) +
    ((eval_exp(4500, 4500, 100000, 0, 0, 100, 100, 5000, 8000, 5000, 0, 0, 501) == 11) ? 1 : 0) +
    ((eval_exp(1000, 0, 100000, 999, 0, 100, 100, 5000, 8000, 5000, 0, 0, 100) == 12) ? 1 : 0) +
    ((eval_exp(1000, 0, 10000, 1000, 7001, 100, 100, 5000, 8000, 5000, 0, 0, 100) == 13) ? 1 : 0) +
    ((eval_exp(1000, 0, 10000, 1000, 6500, 100, 100, 5000, 8000, 5000, 0, 0, 600) == 14) ? 1 : 0) +
    ((eval_exp(1000, 0, 10000, 1100, 0, 100, 100, 5000, 8000, 1000, 1000, 0, 1000) == 15) ? 1 : 0) +
    ((eval_exp(1000, 500, 100000, 600, 1000, 100, 105, 5000, 8000, 2000, 500, 0, 500) == 2) ? 1 : 0) +
    ((eval_exp(1000, 2000, 1000, 0, 0, 100, 500, 5000, 5000, 5000, 5000, 0, 1000) == 2) ? 1 : 0) +
    ((eval_exp(0, 0, 100, 0, 0, 10, 10, 100, 1000, 2000, 0, 0, 1) == -1) ? 1 : 0) +
    ((eval_exp(0, 0, 100, 0, 0, 10, 10, 100, 1000, 1000, 5001, 0, 1) == -1) ? 1 : 0)
  in
  (ok == 12) ? 0 : 1;
