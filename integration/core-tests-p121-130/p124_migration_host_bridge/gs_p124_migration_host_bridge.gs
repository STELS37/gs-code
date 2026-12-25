// Pure-GS contract for p124_migration_host_bridge (replaces gs_p124_migration_host_bridge.c)
fn p124_payout_net(a:int, f:int, c:int) -> int =
  (a < 0 || a > 100000000 || f < 0 || f > 10000000 || c < 0 || c > 10000000) ? -1 :
  (a < f || a > f + c) ? -1 :
  let net = a - f in
  net < 0 ? 0 : net > c ? c : net;

fn p124_abs(x:int) -> int = x < 0 ? 0 - x : x;

fn p124_risk_delta(a:int, b:int) -> int =
  (a < 0 || a > 1000000 || b < 0 || b > 1000000) ? -1 : p124_abs(a - b);

fn p124_transfer_allowed(a:int, bal:int, kyc:int) -> int =
  (a < 0 || a > 100000000 || bal < 0 || bal > 100000000 || (kyc != 0 && kyc != 1)) ? -1 :
  kyc == 0 ? ((a <= 10000 && a <= bal) ? 1 : 0) : (a <= bal ? 1 : 0);

fn gs_p124_migration_host_bridge() -> int =
  let c0 = p124_payout_net(1000, 100, 2000) == 900 && p124_payout_net(50, 100, 2000) == -1 && p124_payout_net(5000, 100, 1000) == -1 ? 1 : 0 in
  let c1 = c0 + (p124_risk_delta(500, 120) == 380 && p124_risk_delta(120, 500) == 380 && p124_risk_delta(-1, 5) == -1 ? 1 : 0) in
  let c2 = c1 + (p124_transfer_allowed(10000, 20000, 0) == 1 && p124_transfer_allowed(10001, 20000, 0) == 0 && p124_transfer_allowed(15000, 20000, 1) == 1 && p124_transfer_allowed(25000, 20000, 1) == 0 ? 1 : 0) in
  c2 == 3 ? 0 : 3;
