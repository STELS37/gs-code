// Pure-GS zero-libc replacement of gs_greenchat_wallet_settlement.c (batch24)
fn check_wallet_payout(amount: int, min_fee: int, max_res: int, net: int, fee: int, reserve: int) -> int =
  (amount < 0 || amount > 100000000) ? 0 :
  ((min_fee < 0 || min_fee > 10000000) ? 0 :
  ((max_res < 0 || max_res > 10000000) ? 0 :
  ((amount < min_fee || amount > (min_fee + max_res + 1000000)) ? 0 :
  (((net + fee + reserve) != amount) ? 0 :
  ((net < 0 || net > 1000000) ? 0 :
  ((fee < min_fee) ? 0 :
  ((reserve < 0 || reserve > max_res) ? 0 : 1)))))));

fn check_escrow_settle(total: int, min_seller: int, max_fee: int, seller: int, buyer_refund: int, fee: int) -> int =
  (total < 0 || total > 100000000) ? 0 :
  ((min_seller < 0 || min_seller > 100000000) ? 0 :
  ((max_fee < 0 || max_fee > 10000000) ? 0 :
  ((total < min_seller || total > (min_seller + max_fee + 5000000)) ? 0 :
  (((seller + buyer_refund + fee) != total) ? 0 :
  ((seller < min_seller) ? 0 :
  ((buyer_refund < 0 || buyer_refund > 5000000) ? 0 :
  ((fee < 0 || fee > max_fee) ? 0 : 1)))))));

fn check_tiered_withdrawal(vip: int, req: int, instant: int, queued: int) -> int =
  ((vip != 0 && vip != 1) || req < 0 || req > 5000000) ? 0 :
  (((instant + queued) != req) ? 0 :
  ((vip != 0) ?
    ((instant >= 0 && instant <= 5000000 && queued >= 0 && queued <= 1000000) ? 1 : 0) :
    ((instant >= 0 && instant <= 500000 && queued >= 0 && queued <= 4500000) ? 1 : 0)));

fn gs_greenchat_wallet_settlement_main() -> int =
  let ok =
    ((check_wallet_payout(150000, 5000, 50000, 100000, 5000, 45000) == 1) ? 1 : 0) +
    ((check_wallet_payout(150000, 5000, 50000, 100000, 4999, 45001) == 0) ? 1 : 0) +
    ((check_escrow_settle(1000000, 800000, 50000, 800000, 150000, 50000) == 1) ? 1 : 0) +
    ((check_tiered_withdrawal(0, 1000000, 500000, 500000) == 1) ? 1 : 0)
  in
  (ok == 4) ? 0 : 1;
