// Pure-GS contract for p165_native_fused_c5_shared (replaces gs_p165_native_fused_c5_shared.c)
fn p165_fused_shared(base_c:int, sep:int, f_raw:int) -> int =
  let factor = (f_raw >= 0 && f_raw <= 32000) ? f_raw : 10000 in
  let eligible = base_c - sep in
  base_c + (eligible * (factor - 10000) + 5000) / 10000;

fn p165_fused_direct_reuse(r0:int, sep:int, f_raw:int) -> int =
  let base_c = r0 + 1 in
  let factor = (f_raw >= 10000 && f_raw <= 32000) ? f_raw : 10000 in
  let eligible = base_c - sep in
  (eligible * (factor - 10000) + 5000) / 10000 + eligible + base_c;

fn gs_p165_native_fused_c5_shared() -> int =
  let c0 = p165_fused_shared(100000, 20000, 14500) == 136000 ? 1 : 0 in
  let c1 = c0 + (p165_fused_shared(2000000000, 0, 14500) == 2900000000 ? 1 : 0) in
  let c2 = c1 + (p165_fused_direct_reuse(100000, 20000, 14500) == 216002 ? 1 : 0) in
  let c3 = c2 + (p165_fused_shared(100000, 0, 99999) == 100000 ? 1 : 0) in
  c3 == 4 ? 0 : 3;
