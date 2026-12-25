// Pure-GS contract for p168_zero_dep_adapters (replaces gs_p168_zero_dep_adapters.c)
// ext_kind: 1=.d.ts, 2=.ts, 3=.tsx, 4=other
fn p168_is_mig_ts(ext_kind:int) -> bool = ext_kind == 2 || ext_kind == 3;

fn p168_static_ts_imports_ok(count:int) -> bool = count == 0;

fn gs_p168_zero_dep_adapters() -> int =
  let c0 = !p168_is_mig_ts(1) ? 1 : 0 in
  let c1 = c0 + (p168_is_mig_ts(2) && p168_is_mig_ts(3) ? 1 : 0) in
  let c2 = c1 + (!p168_is_mig_ts(4) ? 1 : 0) in
  let c3 = c2 + (p168_static_ts_imports_ok(0) && !p168_static_ts_imports_ok(1) && !p168_static_ts_imports_ok(-1) ? 1 : 0) in
  c3 == 4 ? 0 : 3;
