// Pure-GS gate contract for native-runtime-engines-part2 (replaces gs_native_runtime_engines_9_gate.c)
fn nr_engines_9_gate_ok(tot:int, p1:int, p2:int, sha_entries:int) -> bool =
  p1 == 3 && p2 == 6 && tot == 9 && p1 + p2 == tot && sha_entries == 16;

fn nr_engines_9_verify_code(tot:int, p1:int, p2:int, sha_entries:int) -> int
  ensures result == 0 || result == 3
  = nr_engines_9_gate_ok(tot, p1, p2, sha_entries) ? 0 : 3;

fn gs_native_runtime_engines_9_gate() -> int =
  let c0 = nr_engines_9_verify_code(9, 3, 6, 16) == 0 ? 1 : 0 in
  let c1 = c0 + (nr_engines_9_verify_code(8, 3, 6, 16) == 3 ? 1 : 0) in
  let c2 = c1 + (nr_engines_9_verify_code(9, 2, 7, 16) == 3 ? 1 : 0) in
  let c3 = c2 + (nr_engines_9_verify_code(9, 3, 5, 16) == 3 ? 1 : 0) in
  let c4 = c3 + (nr_engines_9_verify_code(9, 3, 6, 15) == 3 ? 1 : 0) in
  let c5 = c4 + (nr_engines_9_verify_code(0, 0, 0, 0) == 3 ? 1 : 0) in
  c5 == 6 ? 0 : 3;
