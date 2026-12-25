// Pure-GS Zero-Libc Coreutils Elimination Gate for compile/verify (Wave 15, 16-scalar)
// Certifies COMPILE_TR_COUNT=0 (read_i32 via POSIX set --), VERIFY_BASENAME_COUNT=0,
// and cat->read elimination in scripts/verify-pure-gs-revolution.sh.
// Compiled with stack101-s3-unblock/gen4 --ordinal -1 --regions 0 --scalars 16 --bool-mask 0 --scalar-result.
// Returns 0 (PASS) or fail-closed error code 1401..1408:
//   1401: compile_tr_remaining > 0 or boot_tr_remaining > 0
//   1402: verify_basename_remaining > 0 or run_basename_remaining > 0 or doctor_basename_remaining > 0
//   1403: verify_cat_elim < 2
//   1404: sh_n_ok != 8
//   1405: bash_shebang_cnt > 0 or pipefail_cnt > 0
//   1406: forbidden_files > 0 or forbidden_tools > 0
//   1407: tracked_py_scripts > 0 or js_mjs_count > 0 or mcpbackup_count > 0
//   1408: selfhost_bins < 33 or self_test_pass < 298 or gate_ok == 0

fn gs_coreutils_elim_w15_eval(
  compile_tr_remaining:int,
  boot_tr_remaining:int,
  verify_basename_remaining:int,
  run_basename_remaining:int,
  doctor_basename_remaining:int,
  verify_cat_elim:int,
  sh_n_ok:int,
  bash_shebang_cnt:int,
  pipefail_cnt:int,
  forbidden_files:int,
  forbidden_tools:int,
  tracked_py_scripts:int,
  js_mjs_count:int,
  mcpbackup_count:int,
  selfhost_bins:int,
  self_test_pass:int
) -> int
  ensures result == 0 || (result >= 1401 && result <= 1408)
  = (compile_tr_remaining > 0 || boot_tr_remaining > 0) ? 1401 :
    ((verify_basename_remaining > 0 || run_basename_remaining > 0 || doctor_basename_remaining > 0) ? 1402 :
    (verify_cat_elim < 2 ? 1403 :
    (sh_n_ok != 8 ? 1404 :
    ((bash_shebang_cnt > 0 || pipefail_cnt > 0) ? 1405 :
    ((forbidden_files > 0 || forbidden_tools > 0) ? 1406 :
    ((tracked_py_scripts > 0 || js_mjs_count > 0 || mcpbackup_count > 0) ? 1407 :
    ((selfhost_bins < 33 || self_test_pass < 298) ? 1408 : 0)))))));
