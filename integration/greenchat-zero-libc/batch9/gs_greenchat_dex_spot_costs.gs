// Pure-GS zero-libc replacement of gs_greenchat_dex_spot_costs.c (batch9)
fn fee_ceil_bps(amount: int, bp: int) -> int =
  (amount == 0 || bp == 0) ? 0 : (((amount * bp) + 9999) / 10000);

fn eval_dex_earmarked(buy_u: int, taker_bp: int, app_count: int, val_nat: int, partner_bp: int, ear_bp: int, fee_class: int) -> int =
  (buy_u <= 0) ? -1 :
  (taker_bp < 0 || taker_bp >= 10000) ? -1 :
  (app_count < 0 || app_count > 2) ? -1 :
  (val_nat <= 0) ? -1 :
  (partner_bp < 0 || partner_bp > 10000) ? -1 :
  (ear_bp < 0 || ear_bp > 10000) ? -1 :
  ((partner_bp + ear_bp) > 10000) ? -1 :
  (fee_class < 0 || fee_class > 3) ? -1 :
  let ef = fee_ceil_bps(buy_u, taker_bp) in
  let canon = (fee_class == 1) ? (ef - (ef / 6)) : 0 in
  let alloc = fee_ceil_bps(ef, ear_bp) in
  (canon > alloc) ? canon : alloc;

fn gs_greenchat_dex_spot_costs_main() -> int =
  let ok =
    ((eval_dex_earmarked(15000, 100, 0, 1, 0, 0, 1) == 125) ? 1 : 0) +
    ((eval_dex_earmarked(1000000, 150, 2, 1000, 1000, 9000, 1) == 13500) ? 1 : 0) +
    ((eval_dex_earmarked(1000000, 30, 0, 1000, 6000, 4001, 0) == -1) ? 1 : 0) +
    ((eval_dex_earmarked(1000000, 30, 0, 0, 0, 0, 0) == -1) ? 1 : 0) +
    ((eval_dex_earmarked(1000000, 10000, 0, 1000, 0, 0, 0) == -1) ? 1 : 0) +
    ((eval_dex_earmarked(1000000, 30, 0, 1000, 0, 0, 4) == -1) ? 1 : 0) +
    ((eval_dex_earmarked(1000000, 30, 3, 1000, 0, 0, 0) == -1) ? 1 : 0) +
    ((eval_dex_earmarked(1000, 0, 0, 1, 0, 0, 0) == 0) ? 1 : 0)
  in
  (ok == 8) ? 0 : 1;
