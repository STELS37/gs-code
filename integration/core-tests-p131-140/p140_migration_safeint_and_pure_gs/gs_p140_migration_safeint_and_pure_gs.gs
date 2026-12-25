// Pure-GS contract for p140_migration_safeint_and_pure_gs (replaces gs_p140_migration_safeint_and_pure_gs.c)
fn p140_in_safeint(x:int) -> bool = x >= -9007199254740991 && x <= 9007199254740991;

fn p140_safe_clamp(x:int, lo:int, hi:int) -> int =
  (!p140_in_safeint(x) || !p140_in_safeint(lo) || !p140_in_safeint(hi) || lo > hi) ? -1 :
  x < lo ? lo : (x > hi ? hi : x);

fn p140_nullish(is_null:int, v:int) -> int =
  is_null != 0 ? 10 : v;

fn p140_bool_truth(v:int) -> int = v != 0 ? 1 : 0;

fn gs_p140_migration_safeint_and_pure_gs() -> int =
  let c0 = p140_safe_clamp(42, 0, 100) == 42 && p140_safe_clamp(-5, 0, 100) == 0 && p140_safe_clamp(200, 0, 100) == 100 ? 1 : 0 in
  let c1 = c0 + (p140_safe_clamp(5, 10, 2) == -1 ? 1 : 0) in
  let c2 = c1 + (p140_nullish(1, 0) == 10 && p140_nullish(0, 7) == 7 ? 1 : 0) in
  let c3 = c2 + (p140_bool_truth(0) == 0 && p140_bool_truth(3) == 1 ? 1 : 0) in
  c3 == 4 ? 0 : 3;
