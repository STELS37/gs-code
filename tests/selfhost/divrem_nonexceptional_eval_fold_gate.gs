/// Returns true iff signed i64 division/remainder (a, b) is in the non-exceptional domain.
fn dreg_domain_ok(a:int, b:int) -> bool
  = b != 0 && !(a == (-9223372036854775807-1) && b == -1);

/// Evaluates signed integer quotient strictly on the non-exceptional domain; returns 0 outside.
fn dreg_div_safe(a:int, b:int) -> int
  = dreg_domain_ok(a, b) ? a / b : 0;

/// Evaluates signed integer remainder strictly on the non-exceptional domain; returns 0 outside.
fn dreg_rem_safe(a:int, b:int) -> int
  = dreg_domain_ok(a, b) ? a % b : 0;

/// Proof-gated fold predicate: folds only when operands are known and in the non-exceptional domain.
fn dreg_fold_ok(a:int, b:int, known:bool) -> bool
  = known && dreg_domain_ok(a, b);

/// Verifies truncate-toward-zero identity and overflow-free remainder magnitude bounds.
fn dreg_identity_ok(a:int, b:int) -> bool
  = !dreg_domain_ok(a, b) ? false :
    let i64_min = (-9223372036854775807-1) in
    let q = dreg_div_safe(a, b) in
    let r = dreg_rem_safe(a, b) in
    let mag_ok = b == i64_min ? (r == 0 || a != i64_min) :
      let abs_b = b < 0 ? -b : b in
      (r == 0 || (r == i64_min ? false : (r < 0 ? -r : r) < abs_b)) in
    q * b + r == a && mag_ok && (r == 0 || (r > 0 ? a > 0 : a < 0));

/// Executes 12 valid/invalid domain cases for non-exceptional signed div/rem evaluation and folding.
fn dreg_run() -> int
  = let i64_min = (-9223372036854775807-1) in
    let i64_max = 9223372036854775807 in
    dreg_identity_ok(17, 3) &&
    dreg_identity_ok(-17, 3) &&
    dreg_identity_ok(17, -3) &&
    dreg_identity_ok(-17, -3) &&
    dreg_identity_ok(0, -7) &&
    dreg_identity_ok(i64_min, 2) &&
    dreg_identity_ok(i64_min, i64_min) &&
    dreg_identity_ok(-1, i64_min) &&
    dreg_identity_ok(i64_max, i64_min) &&
    dreg_div_safe(i64_min, i64_min) == 1 &&
    dreg_rem_safe(i64_min, i64_min) == 0 &&
    dreg_div_safe(-1, i64_min) == 0 &&
    dreg_rem_safe(-1, i64_min) == -1 &&
    dreg_div_safe(17, 0) == 0 &&
    dreg_rem_safe(i64_min, -1) == 0 &&
    dreg_fold_ok(17, 3, true) &&
    !dreg_fold_ok(17, 3, false) &&
    !dreg_fold_ok(17, 0, true) &&
    !dreg_fold_ok(i64_min, -1, true) ? 0 : 1;

/// CLI entrypoint exiting 0 iff all non-exceptional div/rem eval/fold checks pass.
effect(exit_group)
fn main(argc_dummy:int) -> int = sys_exit(dreg_run());
