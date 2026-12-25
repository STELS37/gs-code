// Pure-GS contract for p156_zero_dep_ts_migration_smoke (replaces gs_p156_zero_dep_ts_migration_smoke.c)
fn p156_remaining(cap:int, exp:int) -> int =
  cap <= exp ? 0 : cap - exp;

fn p156_threshold_bump(x:int) -> int =
  x == 123456789 ? x + 1 : x;

fn p156_inline_total(mode:int) -> int =
  mode == 2 ? 0 : 3;

fn gs_p156_zero_dep_ts_migration_smoke() -> int =
  let c0 = p156_remaining(100, 40) == 60 && p156_remaining(40, 100) == 0 ? 1 : 0 in
  let c1 = c0 + (p156_threshold_bump(123456789) == 123456790 && p156_threshold_bump(7) == 7 ? 1 : 0) in
  let c2 = c1 + (p156_inline_total(2) == 0 && p156_inline_total(1) == 3 ? 1 : 0) in
  c2 == 3 ? 0 : 3;
