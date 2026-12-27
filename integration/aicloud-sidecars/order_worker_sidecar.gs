// Pure zero-libc order-worker state/routing transition check.
/// Compute order worker transition verdict from state, retry, idempotency, and quota flags.
fn w32_order_work_4_solve(state:int, target:int, retry_cnt:int, idemp_hit:int, quota_ok:int, fenced_clear:int) -> int =
  fenced_clear == 0 ? 10 :
  quota_ok == 0 ? 11 :
  retry_cnt > 5 ? 12 :
  idemp_hit == 1 ? 0 :
  state == target ? 0 :
  1;
