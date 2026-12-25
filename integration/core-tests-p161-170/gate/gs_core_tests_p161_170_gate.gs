// Pure-GS gate contract for GS-CODE-CORE-TEST-WAVE-P161-170 (replaces gs_core_tests_p161_170_gate.c)
fn p161_170_gate_ok(suites:int, sha_entries:int) -> bool =
  suites == 10 && sha_entries == 25;

fn p161_170_verify_code(suites:int, sha_entries:int) -> int
  ensures result == 0 || result == 3
  = p161_170_gate_ok(suites, sha_entries) ? 0 : 3;

fn gs_core_tests_p161_170_gate() -> int =
  let c0 = p161_170_verify_code(10, 25) == 0 ? 1 : 0 in
  let c1 = c0 + (p161_170_verify_code(9, 25) == 3 ? 1 : 0) in
  let c2 = c1 + (p161_170_verify_code(11, 25) == 3 ? 1 : 0) in
  let c3 = c2 + (p161_170_verify_code(10, 24) == 3 ? 1 : 0) in
  let c4 = c3 + (p161_170_verify_code(10, 26) == 3 ? 1 : 0) in
  let c5 = c4 + (p161_170_verify_code(0, 0) == 3 ? 1 : 0) in
  let c6 = c5 + (p161_170_verify_code(10, 40) == 3 ? 1 : 0) in
  let c7 = c6 + (p161_170_verify_code(1, 25) == 3 ? 1 : 0) in
  let c8 = c7 + (p161_170_verify_code(10, 0) == 3 ? 1 : 0) in
  let c9 = c8 + (p161_170_verify_code(-1, 25) == 3 ? 1 : 0) in
  c9 == 10 ? 0 : 3;
