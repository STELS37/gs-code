// Pure zero-libc earnings.router --pool-stdin deterministic pool selector.
/// Select earnings routing pool from scores, freeze flag, and capacity checks.
fn w32_earninrout_3_solve(pool_a_score:int, pool_b_score:int, freeze_flag:int, cap_a_ok:int, cap_b_ok:int, err_flag:int) -> int =
  err_flag != 0 ? 10 :
  freeze_flag != 0 ? 11 :
  cap_a_ok == 0 ? (cap_b_ok == 0 ? 12 : 2) :
  cap_b_ok == 0 ? 1 :
  pool_a_score >= pool_b_score ? 1 :
  2;
