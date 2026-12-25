// Pure-GS zero-libc replacement of gs_greenchat_economic_policy.c (batch39)
fn ep_env_int(present: int, safe: int, val: int, fallback: int, lo: int, hi: int) -> int =
  (present != 1) ? fallback : ((safe == 1 && val >= lo && val <= hi) ? val : fallback);

fn op_env(which: int, present: int, safe: int, val: int) -> int =
  (which == 0) ? ep_env_int(present, safe, val, 80, 0, 9999) :
  ((which == 1) ? ep_env_int(present, safe, val, 0, 0, 0) :
  ((which == 2) ? ep_env_int(present, safe, val, 5000, 0, 10000) :
  ((which >= 3 && which <= 5) ? ep_env_int(present, safe, val, 100, 0, 10000) :
  ((which == 6) ? ep_env_int(present, safe, val, 0, 0, 10000) :
  ep_env_int(present, safe, val, 300, 0, 10000)))));

fn op_withdraw_markup_val(parsed: int) -> int =
  (parsed >= 0 && parsed <= 10000) ? parsed : 5000;

fn op_reserve_pair(from_code: int, to_code: int) -> int =
  let a_res = (from_code == 2 || from_code == 3) ? 1 : 0 in
  let b_res = (to_code == 2 || to_code == 3) ? 1 : 0 in
  let is_par = ((from_code == 1 && b_res == 1) || (to_code == 1 && a_res == 1)) ? 1 : 0 in
  a_res * 2 + is_par;

fn gs_greenchat_economic_policy_main() -> int =
  let ok =
    ((op_env(0, 1, 1, 120) == 120) ? 1 : 0) +
    ((op_env(1, 1, 1, 50) == 0) ? 1 : 0) +
    ((op_env(7, 0, 1, 50) == 300) ? 1 : 0) +
    ((op_withdraw_markup_val(2500) == 2500) ? 1 : 0) +
    ((op_withdraw_markup_val(10001) == 5000) ? 1 : 0) +
    ((op_reserve_pair(2, 1) == 3) ? 1 : 0)
  in
  (ok == 6) ? 0 : 1;
