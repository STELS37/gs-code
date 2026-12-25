// Pure-GS zero-libc replacement of gs_greenchat_purchase_router.c (batch2)
fn within_window(best_recv: int, recv: int, window_bp: int) -> int =
  (recv >= best_recv) ? 1 :
  (best_recv <= 0 || recv < 0 || window_bp < 0 || window_bp > 10000) ? 0 :
  (((best_recv - recv) * 10000) <= (best_recv * window_bp)) ? 1 : 0;

fn implied_slip(recv_amt: int, min_recv: int) -> int =
  (min_recv >= recv_amt) ? 0 : ((((recv_amt - min_recv) * 10000) + recv_amt - 1) / recv_amt);

fn eval_router_a(avail: int, cap: int, rail: int, pay_a: int, pay_amt: int, conf: int, q_at: int, exp: int) -> int =
  (avail != 1) ? 1 :
  (cap != 1) ? 2 :
  (rail < 1 || rail > 3) ? 3 :
  (pay_a != 1) ? 4 :
  (pay_amt != 100000) ? 5 :
  (conf < 0 || conf > 10000) ? 6 :
  (q_at > 1020 || exp <= 1020) ? 7 :
  ((exp - 1020) < 15) ? 8 : 0;

fn eval_router_b(step_rail: int, slip: int, risk: int, conf: int, liq: int, s_av: int, s_cap: int, s_exp: int, s_rep: int) -> int =
  (step_rail != 1) ? 9 :
  (slip < implied_slip(50000, 49500)) ? 6 :
  (slip > 200) ? 10 :
  (risk > 1000) ? 11 :
  (conf < 8000) ? 12 :
  (liq < 7000) ? 13 :
  (s_av != 1) ? 14 :
  (s_cap != 1) ? 15 :
  ((s_exp - 1020) < 15) ? 16 :
  (s_rep != 1) ? 17 : 0;

fn gs_greenchat_purchase_router_main() -> int =
  let ok =
    ((eval_router_a(1, 1, 1, 1, 100000, 9500, 1000, 1100) == 0 && eval_router_b(1, 150, 500, 9500, 8500, 1, 1, 1100, 1) == 0) ? 1 : 0) +
    ((eval_router_a(0, 1, 1, 1, 100000, 9500, 1000, 1100) == 1) ? 1 : 0) +
    ((eval_router_a(1, 0, 1, 1, 100000, 9500, 1000, 1100) == 2) ? 1 : 0) +
    ((eval_router_a(1, 1, 4, 1, 100000, 9500, 1000, 1100) == 3) ? 1 : 0) +
    ((eval_router_a(1, 1, 1, 3, 100000, 9500, 1000, 1100) == 4) ? 1 : 0) +
    ((eval_router_a(1, 1, 1, 1, 99999, 9500, 1000, 1100) == 5) ? 1 : 0) +
    ((eval_router_a(1, 1, 1, 1, 100000, 10001, 1000, 1100) == 6) ? 1 : 0) +
    ((eval_router_a(1, 1, 1, 1, 100000, 9500, 1021, 1100) == 7) ? 1 : 0) +
    ((eval_router_a(1, 1, 1, 1, 100000, 9500, 1000, 1034) == 8) ? 1 : 0) +
    ((eval_router_b(2, 150, 500, 9500, 8500, 1, 1, 1100, 1) == 9) ? 1 : 0) +
    ((eval_router_b(1, 99, 500, 9500, 8500, 1, 1, 1100, 1) == 6) ? 1 : 0) +
    ((eval_router_b(1, 201, 500, 9500, 8500, 1, 1, 1100, 1) == 10) ? 1 : 0) +
    ((eval_router_b(1, 150, 1001, 9500, 8500, 1, 1, 1100, 1) == 11) ? 1 : 0) +
    ((eval_router_b(1, 150, 500, 7999, 8500, 1, 1, 1100, 1) == 12) ? 1 : 0) +
    ((eval_router_b(1, 150, 500, 9500, 6999, 1, 1, 1100, 1) == 13) ? 1 : 0) +
    ((eval_router_b(1, 150, 500, 9500, 8500, 0, 1, 1100, 1) == 14) ? 1 : 0) +
    ((eval_router_b(1, 150, 500, 9500, 8500, 1, 0, 1100, 1) == 15) ? 1 : 0) +
    ((eval_router_b(1, 150, 500, 9500, 8500, 1, 1, 1034, 1) == 16) ? 1 : 0) +
    ((eval_router_b(1, 150, 500, 9500, 8500, 1, 1, 1100, 0) == 17) ? 1 : 0) +
    ((within_window(10000, 9950, 50) == 1 && within_window(10000, 9949, 50) == 0) ? 1 : 0)
  in
  (ok == 20) ? 0 : 1;
