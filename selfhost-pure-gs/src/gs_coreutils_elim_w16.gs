// Pure-GS Zero-Libc Coreutils Elimination Gate for verify/land (Wave 16, 16-scalar)
// Certifies VERIFY_CAT_COUNT=0, COMPILE_TR_COUNT=0, LAND_BASENAME_COUNT=0,
// VERIFY_BASENAME_COUNT=0, and dirname->param-expansion in scripts/gs-land.sh.
// Compiled with stack101-s3-unblock/gen4 --ordinal -1 --regions 0 --scalars 16 --bool-mask 0 --scalar-result.
// Returns 0 (PASS) or fail-closed error code 1421..1428:
//   1421: verify_cat_remaining > 0 or compile_tr_remaining > 0
//   1422: land_basename_remaining > 0 or verify_basename_remaining > 0
//   1423: land_dirname_elim < 1 or verify_cat_elim < 4
//   1424: sh_n_ok != 8
//   1425: bash_shebang_cnt > 0 or pipefail_cnt > 0
//   1426: forbidden_files > 0 or forbidden_tools > 0
//   1427: tracked_py_scripts > 0 or js_mjs_count > 0 or mcpbackup_count > 0
//   1428: selfhost_bins < 34 or self_test_pass < 307

fn gs_coreutils_elim_w16_eval(
  verify_cat_remaining:int,
  compile_tr_remaining:int,
  land_basename_remaining:int,
  verify_basename_remaining:int,
  land_dirname_elim:int,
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
  ensures result == 0 || (result >= 1421 && result <= 1428)
  = (verify_cat_remaining > 0 || compile_tr_remaining > 0) ? 1421 :
    ((land_basename_remaining > 0 || verify_basename_remaining > 0) ? 1422 :
    ((land_dirname_elim < 1 || verify_cat_elim < 4) ? 1423 :
    (sh_n_ok != 8 ? 1424 :
    ((bash_shebang_cnt > 0 || pipefail_cnt > 0) ? 1425 :
    ((forbidden_files > 0 || forbidden_tools > 0) ? 1426 :
    ((tracked_py_scripts > 0 || js_mjs_count > 0 || mcpbackup_count > 0) ? 1427 :
    ((selfhost_bins < 34 || self_test_pass < 307) ? 1428 : 0)))))));
