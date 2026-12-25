// Pure-GS zero-libc replacement of gs_greenchat_fee_policy.c (batch27)
// cls: 1=gcoin, 2=stable|gfiat, 3=demo, 4=other(btc)
fn withdraw_markup_bp(cls: int, exempt: int, cfg_bp: int) -> int =
  (cls == 3 || exempt != 0) ? 0 : ((cls == 1) ? 5000 : cfg_bp);

fn withdrawal_fee_total(cost: int, markup_bp: int, floor_val: int) -> int =
  let add = (cost * markup_bp) / 10000 in
  let tot = cost + add in
  (tot > floor_val) ? tot : floor_val;

fn split_fee_rev(cls: int, fee: int) -> int =
  (fee == 0 || cls == 3) ? 0 :
  let num = (cls == 1) ? 2500 : 2000 in
  let den = (cls == 1) ? 15000 : 10000 in
  (fee * num) / den;

fn split_withdrawal_cov(cls: int, total: int, markup_bp: int) -> int =
  (total == 0 || cls == 3) ? 0 :
  let denom = 10000 + markup_bp in
  (total * 10000 + denom - 1) / denom;

fn gs_greenchat_fee_policy_main() -> int =
  let tr = split_fee_rev(1, 15000) in
  let tf = 15000 - tr in
  let cov = split_withdrawal_cov(1, 15001, 5000) in
  let margin = (15001 > cov) ? (15001 - cov) : 0 in
  let rev = margin / 2 in
  let bb = margin - rev in
  let ok =
    ((withdraw_markup_bp(1, 0, 2000) == 5000 && withdraw_markup_bp(3, 0, 2000) == 0 &&
      withdraw_markup_bp(2, 1, 2000) == 0 && withdraw_markup_bp(2, 0, 2500) == 2500) ? 1 : 0) +
    ((withdrawal_fee_total(10000, 5000, 100) == 15000 &&
      withdrawal_fee_total(10, 5000, 500) == 500) ? 1 : 0) +
    ((tf == 12500 && tr == 2500 && (tf + tr) == 15000) ? 1 : 0) +
    (((cov + rev + bb) == 15001 && rev <= bb && (bb - rev) <= 1) ? 1 : 0)
  in
  (ok == 4) ? 0 : 1;
