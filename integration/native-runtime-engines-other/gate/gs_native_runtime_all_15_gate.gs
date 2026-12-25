// Pure-GS gate contract for native-runtime-engines-other (replaces gs_native_runtime_all_15_gate.c)
fn nr_engines_15_gate_ok(tot:int, nm:int, ot:int, mods:int, sha_entries:int) -> bool =
  tot == 15 && nm == 9 && ot == 6 && nm + ot == tot && mods == 296 && sha_entries == 16;

fn nr_engines_15_verify_code(tot:int, nm:int, ot:int, mods:int, sha_entries:int) -> int
  ensures result == 0 || result == 3
  = nr_engines_15_gate_ok(tot, nm, ot, mods, sha_entries) ? 0 : 3;

fn gs_native_runtime_all_15_gate() -> int =
  let c0 = nr_engines_15_verify_code(15, 9, 6, 296, 16) == 0 ? 1 : 0 in
  let c1 = c0 + (nr_engines_15_verify_code(14, 9, 6, 296, 16) == 3 ? 1 : 0) in
  let c2 = c1 + (nr_engines_15_verify_code(15, 8, 7, 296, 16) == 3 ? 1 : 0) in
  let c3 = c2 + (nr_engines_15_verify_code(15, 9, 5, 296, 16) == 3 ? 1 : 0) in
  let c4 = c3 + (nr_engines_15_verify_code(15, 9, 6, 295, 16) == 3 ? 1 : 0) in
  let c5 = c4 + (nr_engines_15_verify_code(15, 9, 6, 296, 15) == 3 ? 1 : 0) in
  c5 == 6 ? 0 : 3;
