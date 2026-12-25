// Pure-GS Zero-Libc VSCode Host-Test & Billing Fixture Gate (Wave 9, 16-scalar)
// Replaces invariants of integration/vscode/run-host-tests.sh and
// integration/migration-scanner-fixture/billing.py.
// Compiled with stack101-s3-unblock/gen4 --ordinal -1 --regions 0 --scalars 16 --bool-mask 0 --scalar-result.
// Returns 0 (PASS) or fail-closed error code 1261..1268:
//   1261: working tree mutated or global extension installed
//   1262: temp dir cleanup or server PID reap failed
//   1263: downloaded editor binary retained
//   1264: billing amount out of bounds (0..100000000)
//   1265: billing fee out of bounds (0..10000000)
//   1266: billing ceiling out of bounds (0..10000000)
//   1267: billing rule violation (amount < fee or amount > fee + ceiling)
//   1268: billing payout calculation mismatch

fn gs_vscode_billing_gate_w9_eval(
  wt_clean:int,
  no_global_ext:int,
  cleanup_ok:int,
  pid_reaped:int,
  no_retained_bin:int,
  amount:int,
  fee:int,
  ceiling:int,
  payout:int,
  host_rc:int,
  tmp_removed:int,
  pure_scalar_ok:int,
  ir_lift_ok:int,
  impure_marked_ok:int,
  asserts_ok:int,
  timeout_ok:int
) -> int
  ensures result == 0 || (result >= 1261 && result <= 1268)
  = wt_clean != 1 || no_global_ext != 1 ? 1261 :
    (cleanup_ok != 1 || pid_reaped != 1 || tmp_removed != 1 ? 1262 :
    (no_retained_bin != 1 ? 1263 :
    (amount < 0 || amount > 100000000 ? 1264 :
    (fee < 0 || fee > 10000000 ? 1265 :
    (ceiling < 0 || ceiling > 10000000 ? 1266 :
    (amount < fee || amount > fee + ceiling ? 1267 :
    (payout != amount - fee || payout > ceiling || host_rc != 0 || pure_scalar_ok != 1 || ir_lift_ok != 1 || impure_marked_ok != 1 || asserts_ok != 1 || timeout_ok != 1 ? 1268 : 0)))))));
