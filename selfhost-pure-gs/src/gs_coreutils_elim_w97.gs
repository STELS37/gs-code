// Pure-GS Zero-Libc Coreutils Elimination Gate across ALL scripts/*.sh (Wave 97, 16-scalar)
// Wired directly into scripts/gs-doctor.sh to certify the rock-bottom per-script floor live:
//   OD_NON_COMMENT_COUNT<=5, LS_DN_LINES<=6, AWK_NON_COMMENT_COUNT<=2,
//   ALL_SCRIPTS_13_ANY=0, SH_N_OK=8, SELFHOST_BIN_TOTAL=115, SELF_TEST>=1036.
// Compiled with stack101-s3-unblock/gen4 --ordinal -1 --regions 0 --scalars 16 --bool-mask 0 --scalar-result.
// Returns 0 (PASS) or fail-closed error code 2537..2544:
//   2537: od_non_comment_lines > 5
//   2538: ls_dn_lines > 6
//   2539: awk_lines > 2
//   2540: all_13_coreutils_any > 0
//   2541: sh_n_ok != 8
//   2542: bash_shebang_cnt > 0 or pipefail_cnt > 0
//   2543: forbidden_files > 0 or forbidden_tools > 0 or mcpbackup_count > 0
//   2544: selfhost_bins < 115 or self_test_pass < 1036

fn gs_coreutils_elim_w97_eval(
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
  ensures result == 0 || (result >= 2537 && result <= 2544)
  = (od_non_comment_lines > 5) ? 2537 :
    ((ls_dn_lines > 6) ? 2538 :
    ((awk_lines > 2) ? 2539 :
    ((all_13_coreutils_any > 0) ? 2540 :
    (sh_n_ok != 8 ? 2541 :
    ((bash_shebang_cnt > 0 || pipefail_cnt > 0) ? 2542 :
    ((forbidden_files > 0 || forbidden_tools > 0 || mcpbackup_count > 0) ? 2543 :
    ((selfhost_bins < 115 || self_test_pass < 1036) ? 2544 : 0)))))));
