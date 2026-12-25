// Pure-GS contract for p122_greenchat_native (replaces gs_p122_greenchat_native.c)
fn p122_clamp_fee_bps(bps:int) -> int =
  bps < 0 ? 0 : bps > 500 ? 500 : bps;

fn p122_escrow_fee_scaled(a:int, bps:int) -> int =
  a * p122_clamp_fee_bps(bps);

fn p122_escrow_net_scaled(a:int, bps:int) -> int =
  a * 10000 - p122_escrow_fee_scaled(a, bps);

fn p122_can_lock_escrow(avail:int, amt:int, frozen:int) -> int =
  (frozen == 0 && amt > 0 && avail >= amt) ? 1 : 0;

fn p122_abs(x:int) -> int = x < 0 ? 0 - x : x;

fn p122_fill_within_slippage(q:int, ep:int, max_bps:int) -> int =
  (q <= 0 || max_bps < 0) ? 0 :
  p122_abs(ep - q) * 10000 <= q * max_bps ? 1 : 0;

fn p122_bounded_fill_amount(req:int, liq:int) -> int =
  (req <= 0 || liq <= 0) ? 0 : req < liq ? req : liq;

fn p122_valid_message_len(len:int, mx:int) -> int =
  (len > 0 && len <= mx) ? 1 : 0;

fn gs_p122_greenchat_native() -> int =
  let c0 = p122_clamp_fee_bps(-10) == 0 && p122_clamp_fee_bps(250) == 250 && p122_clamp_fee_bps(999) == 500 ? 1 : 0 in
  let c1 = c0 + (p122_escrow_fee_scaled(100, 200) == 20000 && p122_escrow_net_scaled(100, 200) == 980000 ? 1 : 0) in
  let c2 = c1 + (p122_can_lock_escrow(500, 200, 0) == 1 && p122_can_lock_escrow(500, 200, 1) == 0 && p122_can_lock_escrow(100, 200, 0) == 0 ? 1 : 0) in
  let c3 = c2 + (p122_fill_within_slippage(1000, 1005, 100) == 1 && p122_fill_within_slippage(1000, 1020, 100) == 0 ? 1 : 0) in
  let c4 = c3 + (p122_bounded_fill_amount(300, 200) == 200 && p122_bounded_fill_amount(100, 200) == 100 && p122_valid_message_len(12, 64) == 1 && p122_valid_message_len(0, 64) == 0 ? 1 : 0) in
  c4 == 5 ? 0 : 3;
