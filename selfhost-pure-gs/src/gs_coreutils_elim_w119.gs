// Pure-GS Zero-Libc Coreutils Elimination Gate across ALL scripts/*.sh (Wave 119, 16-scalar)
// Wired directly into scripts/gs-doctor.sh to certify the rock-bottom per-script floor live:
//   OD_NON_COMMENT_COUNT<=5, LS_DN_LINES<=6, AWK_NON_COMMENT_COUNT<=2,
//   ALL_SCRIPTS_13_ANY=0, SH_N_OK=8, SELFHOST_BIN_TOTAL=137, SELF_TEST>=1234.
// Compiled with stack101-s3-unblock/gen4 --ordinal -1 --regions 0 --scalars 16 --bool-mask 0 --scalar-result.
// Returns 0 (PASS) or fail-closed error code 2713..2720:
//   2713: od_non_comment_lines > 5
//   2714: ls_dn_lines > 6
//   2715: awk_lines > 2
//   2716: all_13_coreutils_any > 0
//   2717: sh_n_ok != 8
//   2718: bash_shebang_cnt > 0 or pipefail_cnt > 0
//   2719: forbidden_files > 0 or forbidden_tools > 0 or mcpbackup_count > 0
//   2720: selfhost_bins < 137 or self_test_pass < 1234

fn gs_coreutils_elim_w119_eval(
  od_non_comment_lines:int,
  ls_dn_lines:int,
  awk_lines:int,
  all_13_coreutils_any:int,
  sh_n_ok:int,
  bash_shebang_cnt:int,
  pipefail_cnt:int,
  forbidden_files:int,
  forbidden_tools:int,
  tracked_py_scripts:int,
  js_mjs_count:int,
  mcpbackup_count:int,
  selfhost_bins:int,
  self_test_pass:int,
  reserved0:int,
  reserved1:int
) -> int
  ensures result == 0 || (result >= 2713 && result <= 2720)
  = (od_non_comment_lines > 5) ? 2713 :
    ((ls_dn_lines > 6) ? 2714 :
    ((awk_lines > 2) ? 2715 :
    ((all_13_coreutils_any > 0) ? 2716 :
    (sh_n_ok != 8 ? 2717 :
    ((bash_shebang_cnt > 0 || pipefail_cnt > 0) ? 2718 :
    ((forbidden_files > 0 || forbidden_tools > 0 || mcpbackup_count > 0) ? 2719 :
    ((selfhost_bins < 137 || self_test_pass < 1234) ? 2720 : 0)))))));
