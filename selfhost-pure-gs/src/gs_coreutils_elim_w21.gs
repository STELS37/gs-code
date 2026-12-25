// Pure-GS Zero-Libc Coreutils Elimination Gate across scripts/*.sh (Wave 21, 16-scalar)
// Certifies DOCTOR_TR_COUNT=0, SELFTEST_TR_COUNT=0, ALL_SCRIPTS_WC_COUNT=0,
// ALL_SCRIPTS_DIRNAME_COUNT=0, ALL_SCRIPTS_BASENAME_COUNT=0, od|tr elimination (6).
// Compiled with stack101-s3-unblock/gen4 --ordinal -1 --regions 0 --scalars 16 --bool-mask 0 --scalar-result.
// Returns 0 (PASS) or fail-closed error code 1521..1528:
//   1521: doctor_tr_remaining > 0 or selftest_tr_remaining > 0
//   1522: all_wc_remaining > 0 or all_dirname_remaining > 0
//   1523: all_basename_remaining > 0 or od_tr_elim < 6
//   1524: sh_n_ok != 8
//   1525: bash_shebang_cnt > 0 or pipefail_cnt > 0
//   1526: forbidden_files > 0 or forbidden_tools > 0
//   1527: tracked_py_scripts > 0 or js_mjs_count > 0 or mcpbackup_count > 0
//   1528: selfhost_bins < 39 or self_test_pass < 352

fn gs_coreutils_elim_w21_eval(
  doctor_tr_remaining:int,
  selftest_tr_remaining:int,
  all_wc_remaining:int,
  all_dirname_remaining:int,
  all_basename_remaining:int,
  od_tr_elim:int,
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
  ensures result == 0 || (result >= 1521 && result <= 1528)
  = (doctor_tr_remaining > 0 || selftest_tr_remaining > 0) ? 1521 :
    ((all_wc_remaining > 0 || all_dirname_remaining > 0) ? 1522 :
    ((all_basename_remaining > 0 || od_tr_elim < 6) ? 1523 :
    (sh_n_ok != 8 ? 1524 :
    ((bash_shebang_cnt > 0 || pipefail_cnt > 0) ? 1525 :
    ((forbidden_files > 0 || forbidden_tools > 0) ? 1526 :
    ((tracked_py_scripts > 0 || js_mjs_count > 0 || mcpbackup_count > 0) ? 1527 :
    ((selfhost_bins < 39 || self_test_pass < 352) ? 1528 : 0)))))));
