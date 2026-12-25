// Pure-GS contract for p125_migration_native_elf (replaces gs_p125_migration_native_elf.c)
fn p125_abs(x:int) -> int = x < 0 ? 0 - x : x;

fn p125_clamp_abs(x:int, lim:int) -> int =
  (x < -1000 || x > 1000 || lim < 0 || lim > 1000) ? -1 :
  let mag = p125_abs(x) + 1 in
  mag > lim ? lim : mag;

fn p125_read_total(a:int) -> int =
  (a < 0 || a > 100000) ? -1 : a;

fn p125_inspect(fn_code:int) -> int =
  (fn_code == 1 || fn_code == 2) ? 0 : 3;

fn gs_p125_migration_native_elf() -> int =
  let c0 = p125_clamp_abs(-5, 10) == 6 && p125_clamp_abs(50, 10) == 10 && p125_clamp_abs(2000, 10) == -1 ? 1 : 0 in
  let c1 = c0 + (p125_read_total(42) == 42 && p125_read_total(-1) == -1 && p125_read_total(100001) == -1 ? 1 : 0) in
  let c2 = c1 + (p125_inspect(1) == 0 && p125_inspect(2) == 0 && p125_inspect(9) == 3 ? 1 : 0) in
  c2 == 3 ? 0 : 3;
