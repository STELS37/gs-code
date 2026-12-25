// Pure-GS zero-libc replacement of gs_greenchat_dex_spot_economics.c (batch8)
fn fee_ceil_bps(amount: int, bp: int) -> int =
  (amount == 0 || bp == 0) ? 0 : (((amount * bp) + 9999) / 10000);

fn eval_dex_spot(
  buy_u: int, min_buy_u: int, q_exp: int, now: int,
  taker_bp: int, target_bp: int, has_min_net: int, min_net_buy: int,
  has_budget: int, payer_code: int, c_exp: int, plat_cost_if_0: int, cust_cost_if_1: int
) -> int =
  (buy_u <= 0 || min_buy_u <= 0 || min_buy_u > buy_u) ? -1 :
  (taker_bp < 0 || taker_bp >= 10000 || target_bp < 0 || target_bp >= 10000) ? -1 :
  (has_budget == 1 && payer_code != 0 && payer_code != 1) ? -1 :
  let min_fee_u = fee_ceil_bps(min_buy_u, taker_bp) in
  let min_net_out = min_buy_u - min_fee_u in
  let target_contrib = fee_ceil_bps(buy_u, target_bp) in
  let plat_cost = (payer_code == 1) ? cust_cost_if_1 : plat_cost_if_0 in
  let mc = min_fee_u - plat_cost in
  (q_exp <= now) ? 1 :
  (min_net_out <= 0) ? 2 :
  (has_min_net == 1 && min_net_out < min_net_buy) ? 3 :
  (has_budget == 0) ? 4 :
  (c_exp <= now) ? 5 :
  (mc <= 0 || mc < target_contrib) ? 6 : 0;

fn gs_greenchat_dex_spot_economics_main() -> int =
  let ok =
    ((eval_dex_spot(1000000, 990000, 2000, 1500, 30, 3, 0, 0, 1, 0, 2000, 1000, 200) == 0) ? 1 : 0) +
    ((eval_dex_spot(1000000, 990000, 2000, 1500, 30, 3, 0, 0, 1, 1, 2000, 80200, 200) == 0) ? 1 : 0) +
    ((eval_dex_spot(1000000, 990000, 2000, 1500, 30, 3, 0, 0, 1, 0, 2000, 80200, 200) == 6) ? 1 : 0) +
    ((eval_dex_spot(1000000, 990000, 1500, 1500, 30, 3, 0, 0, 1, 0, 2000, 60, 30) == 1) ? 1 : 0) +
    ((eval_dex_spot(100, 1, 2000, 1500, 1, 0, 0, 0, 1, 0, 2000, 0, 0) == 2) ? 1 : 0) +
    ((eval_dex_spot(1000000, 990000, 2000, 1500, 30, 3, 1, 988000, 1, 0, 2000, 60, 30) == 3) ? 1 : 0) +
    ((eval_dex_spot(1000000, 990000, 2000, 1500, 30, 3, 0, 0, 0, 0, 0, 0, 0) == 4) ? 1 : 0) +
    ((eval_dex_spot(1000000, 990000, 2000, 1500, 30, 3, 0, 0, 1, 0, 1500, 60, 30) == 5) ? 1 : 0) +
    ((eval_dex_spot(10000, 10000, 2000, 1500, 10, 0, 0, 0, 1, 0, 2000, 10, 0) == 6) ? 1 : 0) +
    ((eval_dex_spot(10000, 10000, 2000, 1500, 10, 0, 0, 0, 1, 0, 2000, 9, 0) == 0) ? 1 : 0) +
    ((eval_dex_spot(1000, 1001, 2000, 1500, 30, 3, 0, 0, 1, 0, 2000, 0, 0) == -1) ? 1 : 0) +
    ((eval_dex_spot(1000, 900, 2000, 1500, 10000, 3, 0, 0, 1, 0, 2000, 0, 0) == -1) ? 1 : 0) +
    ((eval_dex_spot(1000, 900, 2000, 1500, 30, 3, 0, 0, 1, 2, 2000, 0, 0) == -1) ? 1 : 0)
  in
  (ok == 13) ? 0 : 1;
