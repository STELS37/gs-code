// Pure-GS contract for p157_native_bootstrap_module_admission (replaces gs_p157_native_bootstrap_module_admission.c)
fn p157_check_target(rev:int, tgt_code:int) -> int =
  tgt_code == 1 ? 0 :
  (tgt_code == 2 || tgt_code == 3) ? (rev == 1 ? 0 : 3) : 3;

fn gs_p157_native_bootstrap_module_admission() -> int =
  let c0 = p157_check_target(0, 1) == 0 && p157_check_target(1, 1) == 0 ? 1 : 0 in
  let c1 = c0 + (p157_check_target(1, 2) == 0 && p157_check_target(0, 2) == 3 ? 1 : 0) in
  let c2 = c1 + (p157_check_target(1, 3) == 0 && p157_check_target(0, 3) == 3 && p157_check_target(1, 9) == 3 ? 1 : 0) in
  c2 == 3 ? 0 : 3;
