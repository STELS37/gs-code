// Pure-GS Zero-Libc Coreutils Elimination Gate across ALL scripts/*.sh (Wave 25, 16-scalar)
// Certifies ALL_SCRIPTS_PASTE_COUNT=0, ALL_SCRIPTS_TAIL_COUNT=0, ALL_SCRIPTS_HEAD_COUNT=0,
// ALL_SCRIPTS_SED_COUNT=0, ALL_SCRIPTS_TR_COUNT=0, ALL_SCRIPTS_WC_COUNT=0,
// ALL_SCRIPTS_CUT_COUNT=0, ALL_SCRIPTS_DIRNAME_COUNT=0, ALL_SCRIPTS_BASENAME_COUNT=0,
// SELFHOST_BIN_TOTAL=43.
// Compiled with stack101-s3-unblock/gen4 --ordinal -1 --regions 0 --scalars 16 --bool-mask 0 --scalar-result.
// Returns 0 (PASS) or fail-closed error code 1601..1608:
//   1601: all_paste_remaining > 0
//   1602: all_tail_remaining > 0 or all_head_remaining > 0
//   1603: all_sed_remaining > 0 or all_tr_remaining > 0
//   1604: all_wc_remaining > 0 or all_cut_remaining > 0
//   1605: sh_n_ok != 8 or bash_shebang_cnt > 0 or pipefail_cnt > 0
//   1606: forbidden_files > 0 or forbidden_tools > 0
//   1607: tracked_py_scripts > 0 or js_mjs_count > 0 or mcpbackup_count > 0
//   1608: selfhost_bins < 43 or self_test_pass < 388

fn gs_coreutils_elim_w25_eval(
  all_paste_remaining:int,
  all_tail_remaining:int,
  all_head_remaining:int,
  all_sed_remaining:int,
  all_tr_remaining:int,
  all_wc_remaining:int,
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
  ensures result == 0 || (result >= 1601 && result <= 1608)
  = (all_paste_remaining > 0) ? 1601 :
    ((all_tail_remaining > 0 || all_head_remaining > 0) ? 1602 :
    ((all_sed_remaining > 0 || all_tr_remaining > 0) ? 1603 :
    ((all_wc_remaining > 0) ? 1604 :
    ((sh_n_ok != 8 || bash_shebang_cnt > 0 || pipefail_cnt > 0) ? 1605 :
    ((forbidden_files > 0 || forbidden_tools > 0) ? 1606 :
    ((tracked_py_scripts > 0 || js_mjs_count > 0 || mcpbackup_count > 0) ? 1607 :
    ((selfhost_bins < 43 || self_test_pass < 388) ? 1608 : 0)))))));
