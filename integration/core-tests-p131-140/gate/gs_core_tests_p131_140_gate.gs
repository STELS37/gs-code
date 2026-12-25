// Pure-GS gate contract for core-tests-p131-140 (replaces gs_core_tests_p131_140_gate.c)
fn p131_140_gate_ok(suites:int, sha_entries:int) -> bool =
  suites == 10 && sha_entries == 24;

fn p131_140_verify_code(suites:int, sha_entries:int) -> int
  ensures result == 0 || result == 3
  = p131_140_gate_ok(suites, sha_entries) ? 0 : 3;

fn gs_core_tests_p131_140_gate() -> int =
  let c0 = p131_140_verify_code(10, 24) == 0 ? 1 : 0 in
  let c1 = c0 + (p131_140_verify_code(9, 24) == 3 ? 1 : 0) in
  let c2 = c1 + (p131_140_verify_code(11, 24) == 3 ? 1 : 0) in
  let c3 = c2 + (p131_140_verify_code(10, 23) == 3 ? 1 : 0) in
  let c4 = c3 + (p131_140_verify_code(10, 25) == 3 ? 1 : 0) in
  let c5 = c4 + (p131_140_verify_code(0, 0) == 3 ? 1 : 0) in
  let c6 = c5 + (p131_140_verify_code(10, 40) == 3 ? 1 : 0) in
  let c7 = c6 + (p131_140_verify_code(1, 24) == 3 ? 1 : 0) in
  let c8 = c7 + (p131_140_verify_code(10, 0) == 3 ? 1 : 0) in
  let c9 = c8 + (p131_140_verify_code(-1, 24) == 3 ? 1 : 0) in
  c9 == 10 ? 0 : 3;
