// Pure-GS gate contract for GS-CODE-CORE-TEST-WAVE-P161-170
fn p161_170_gate_ok(suites:int, sha_entries:int) -> bool =
  suites == 10 && sha_entries == 25;

fn p161_170_verify_code(suites:int, sha_entries:int) -> int
  ensures result == 0 || result == 3
  = p161_170_gate_ok(suites, sha_entries) ? 0 : 3;
