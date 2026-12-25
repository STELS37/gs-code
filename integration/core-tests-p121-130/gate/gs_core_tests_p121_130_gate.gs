// Pure-GS gate contract for core-tests-p121-130 (replaces gs_core_tests_p121_130_gate.c)
fn p121_130_gate_ok(suites:int, sha_entries:int) -> bool =
  suites == 10 && sha_entries >= 20 && (sha_entries == 40 || sha_entries == 24);

fn p121_130_verify_code(suites:int, sha_entries:int) -> int
  ensures result == 0 || result == 3
  = p121_130_gate_ok(suites, sha_entries) ? 0 : 3;

fn gs_core_tests_p121_130_gate() -> int =
  let c0 = p121_130_verify_code(10, 40) == 0 ? 1 : 0 in
  let c1 = c0 + (p121_130_verify_code(10, 24) == 0 ? 1 : 0) in
  let c2 = c1 + (p121_130_verify_code(9, 40) == 3 ? 1 : 0) in
  let c3 = c2 + (p121_130_verify_code(11, 24) == 3 ? 1 : 0) in
  let c4 = c3 + (p121_130_verify_code(10, 19) == 3 ? 1 : 0) in
  let c5 = c4 + (p121_130_verify_code(10, 25) == 3 ? 1 : 0) in
  let c6 = c5 + (p121_130_verify_code(10, 39) == 3 ? 1 : 0) in
  let c7 = c6 + (p121_130_verify_code(10, 41) == 3 ? 1 : 0) in
  let c8 = c7 + (p121_130_verify_code(0, 0) == 3 ? 1 : 0) in
  let c9 = c8 + (p121_130_verify_code(10, 20) == 3 ? 1 : 0) in
  c9 == 10 ? 0 : 3;
