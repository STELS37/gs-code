// Pure-GS zero-libc replacement of gs_greenchat_dispute_rules.c (batch6)
fn is_auth(src: int) -> int = (src == 1 || src == 2) ? 1 : 0;

fn eval_ev_code(ev_st: int, expected_amt: int, ev_obs: int, ev_recip: int, ev_sender: int, ev_win: int) -> int =
  (ev_obs == expected_amt && ev_recip == 1 && ev_sender == 1 && ev_win == 1) ?
    ((ev_st == 0) ? 4 : ((ev_st == 1) ? 5 : 0)) : 0;

fn eval_dispute(
  case_id: int, buyer_id: int, seller_id: int, expected_amt: int,
  deadline: int, marked_paid: int, seller_conf: int, mutual_cancel: int,
  now: int, obj_win: int, has_ev: int, ev_src: int, ev_st: int, ev_exp: int, ev_recip: int, ev_at: int
) -> int =
  (case_id <= 0 || buyer_id == seller_id || expected_amt <= 0) ? -1 :
  (has_ev == 1 && (ev_src < 0 || ev_src > 4 || ev_exp != expected_amt || ev_at > now)) ? -3 :
  (obj_win < 60 || obj_win > 86400) ? -4 :
  (mutual_cancel != -1 && seller_conf != -1) ? -2 :
  (marked_paid != -1 && marked_paid > now) ? -1 :
  (mutual_cancel != -1) ? 1 :
  (seller_conf != -1) ? 2 :
  let auth_sig = (has_ev == 1 && is_auth(ev_src) == 1 && (ev_st == 0 || ev_st == 1)) ? 1 : 0 in
  (marked_paid == -1 && now >= deadline && auth_sig == 0) ? 3 :
  (has_ev != 1 || is_auth(ev_src) == 0) ? 0 :
  let code = eval_ev_code(ev_st, expected_amt, expected_amt, ev_recip, 1, 1) in
  (code == 0) ? 0 :
  (now > (9007199254740991 - obj_win)) ? -1 : code;

fn gs_greenchat_dispute_rules_main() -> int =
  let ok =
    ((eval_dispute(0, 100, 200, 50000, 1000, -1, -1, -1, 1500, 1200, 0, 1, 0, 50000, 1, 900) == -1) ? 1 : 0) +
    ((eval_dispute(1, 100, 100, 50000, 1000, -1, -1, -1, 1500, 1200, 0, 1, 0, 50000, 1, 900) == -1) ? 1 : 0) +
    ((eval_dispute(1, 100, 200, 0, 1000, -1, -1, -1, 1500, 1200, 0, 1, 0, 50000, 1, 900) == -1) ? 1 : 0) +
    ((eval_dispute(1, 100, 200, 50000, 1000, 2000, -1, -1, 1500, 1200, 0, 1, 0, 50000, 1, 900) == -1) ? 1 : 0) +
    ((eval_dispute(1, 100, 200, 50000, 1000, -1, 1000, 1100, 1500, 1200, 0, 1, 0, 50000, 1, 900) == -2) ? 1 : 0) +
    ((eval_dispute(1, 100, 200, 50000, 1000, -1, -1, -1, 1500, 59, 0, 1, 0, 50000, 1, 900) == -4) ? 1 : 0) +
    ((eval_dispute(1, 100, 200, 50000, 1000, -1, -1, -1, 1500, 86401, 0, 1, 0, 50000, 1, 900) == -4) ? 1 : 0) +
    ((eval_dispute(1, 100, 200, 50000, 1000, -1, -1, -1, 1500, 1200, 1, 9, 0, 50000, 1, 900) == -3) ? 1 : 0) +
    ((eval_dispute(1, 100, 200, 50000, 1000, -1, -1, -1, 1500, 1200, 1, 1, 0, 49999, 1, 900) == -3) ? 1 : 0) +
    ((eval_dispute(1, 100, 200, 50000, 1000, -1, -1, -1, 1500, 1200, 1, 1, 0, 50000, 1, 1600) == -3) ? 1 : 0) +
    ((eval_dispute(1, 100, 200, 50000, 1000, -1, -1, 1200, 1500, 1200, 0, 1, 0, 50000, 1, 900) == 1) ? 1 : 0) +
    ((eval_dispute(1, 100, 200, 50000, 1000, -1, 1200, -1, 1500, 1200, 0, 1, 0, 50000, 1, 900) == 2) ? 1 : 0) +
    ((eval_dispute(1, 100, 200, 50000, 1000, -1, -1, -1, 1000, 1200, 0, 1, 0, 50000, 1, 900) == 3) ? 1 : 0) +
    ((eval_dispute(1, 100, 200, 50000, 1000, -1, -1, -1, 2000, 1200, 1, 1, 0, 50000, 0, 900) == 0) ? 1 : 0) +
    ((eval_dispute(1, 100, 200, 50000, 1000, -1, -1, -1, 2000, 1200, 1, 4, 0, 50000, 1, 900) == 3) ? 1 : 0) +
    ((eval_dispute(1, 100, 200, 50000, 1000, 900, -1, -1, 2000, 1200, 1, 1, 0, 50000, 1, 900) == 4) ? 1 : 0) +
    ((eval_dispute(1, 100, 200, 50000, 1000, 900, -1, -1, 2000, 1200, 1, 2, 1, 50000, 1, 900) == 5) ? 1 : 0) +
    ((eval_dispute(1, 100, 200, 50000, 1000, 900, -1, -1, 9007199254740990, 60, 1, 1, 0, 50000, 1, 900) == -1) ? 1 : 0)
  in
  (ok == 18) ? 0 : 1;
