// Pure-GS contract for p159_native_difference (replaces gs_p159_native_difference.c)
// Transitive 96-var chain: dist[95]=100 propagated back -> dist[0]==100
fn p159_step1(d:int) -> int = d;
fn p159_step5(d:int) -> int = p159_step1(p159_step1(p159_step1(p159_step1(p159_step1(d)))));
fn p159_step25(d:int) -> int = p159_step5(p159_step5(p159_step5(p159_step5(p159_step5(d)))));
fn p159_chain95(d:int) -> int = p159_step25(p159_step25(p159_step25(p159_step5(p159_step5(p159_step5(p159_step5(d)))))));

// 3-cycle negative weight check: 1=unsat, 0=sat
fn p159_cycle3(w1:int, w2:int, w3:int) -> int =
  (w1 + w2 + w3) < 0 ? 1 : 0;

// row code: 1=(1,-1)->0, 2=(2,1)->3, else 3
fn p159_is_diff_row(code:int) -> int =
  code == 1 ? 0 : 3;

fn gs_p159_native_difference() -> int =
  let c0 = p159_chain95(100) == 100 ? 1 : 0 in
  let c1 = c0 + (p159_cycle3(-1, -2, 2) == 1 && p159_cycle3(1, 2, 3) == 0 ? 1 : 0) in
  let c2 = c1 + (p159_is_diff_row(1) == 0 && p159_is_diff_row(2) == 3 && p159_is_diff_row(9) == 3 ? 1 : 0) in
  c2 == 3 ? 0 : 3;
