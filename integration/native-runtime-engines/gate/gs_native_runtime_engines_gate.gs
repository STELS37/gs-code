// Pure-GS gate contract for native-runtime-engines (replaces gs_native_runtime_engines_gate.c)
fn nr_engines_gate_ok(engines:int, sha_entries:int) -> bool =
  engines == 3 && sha_entries == 10;

fn nr_engines_verify_code(engines:int, sha_entries:int) -> int
  ensures result == 0 || result == 3
  = nr_engines_gate_ok(engines, sha_entries) ? 0 : 3;

fn gs_native_runtime_engines_gate() -> int =
  let c0 = nr_engines_verify_code(3, 10) == 0 ? 1 : 0 in
  let c1 = c0 + (nr_engines_verify_code(2, 10) == 3 ? 1 : 0) in
  let c2 = c1 + (nr_engines_verify_code(4, 10) == 3 ? 1 : 0) in
  let c3 = c2 + (nr_engines_verify_code(3, 9) == 3 ? 1 : 0) in
  let c4 = c3 + (nr_engines_verify_code(3, 11) == 3 ? 1 : 0) in
  let c5 = c4 + (nr_engines_verify_code(0, 0) == 3 ? 1 : 0) in
  c5 == 6 ? 0 : 3;
