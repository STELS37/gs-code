// Pure-GS gate contract for core-tests-final-closure (replaces gs_core_tests_final_closure_gate.c)
fn closure_totals_ok(prev:int, count:int, grand:int, det:int, ext:int) -> bool =
  prev + count == grand && det + ext == count;

fn closure_verify_code(suites:int, sha_entries:int) -> int
  ensures result == 0 || result == 3
  = (suites == 219 && sha_entries == 8) ? 0 : 3;

fn gs_core_tests_final_closure_gate() -> int =
  let c0 = closure_totals_ok(133, 219, 352, 215, 4) ? 1 : 0 in
  let c1 = c0 + (closure_verify_code(219, 8) == 0 ? 1 : 0) in
  let c2 = c1 + (closure_verify_code(218, 8) == 3 ? 1 : 0) in
  let c3 = c2 + (closure_verify_code(219, 7) == 3 ? 1 : 0) in
  let c4 = c3 + (closure_totals_ok(133, 219, 353, 215, 4) ? 0 : 1) in
  let c5 = c4 + (closure_totals_ok(133, 219, 352, 214, 4) ? 0 : 1) in
  c5 == 6 ? 0 : 3;
