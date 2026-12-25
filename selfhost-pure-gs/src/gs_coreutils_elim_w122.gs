// Pure-GS Zero-Libc Coreutils Elimination Gate across ALL scripts/*.sh (Wave 122, 16-scalar)
// Wired directly into scripts/gs-doctor.sh to certify the rock-bottom per-script floor live:
//   OD_NON_COMMENT_COUNT<=5, LS_DN_LINES<=6, AWK_NON_COMMENT_COUNT<=2,
//   ALL_SCRIPTS_13_ANY=0, SH_N_OK=8, SELFHOST_BIN_TOTAL=140, SELF_TEST>=1261.
// Compiled with stack101-s3-unblock/gen4 --ordinal -1 --regions 0 --scalars 16 --bool-mask 0 --scalar-result.
// Returns 0 (PASS) or fail-closed error code 2737..2744:
//   2737: od_non_comment_lines > 5
//   2738: ls_dn_lines > 6
//   2739: awk_lines > 2
//   2740: all_13_coreutils_any > 0
//   2741: sh_n_ok != 8
//   2742: bash_shebang_cnt > 0 or pipefail_cnt > 0
//   2743: forbidden_files > 0 or forbidden_tools > 0 or mcpbackup_count > 0
//   2744: selfhost_bins < 140 or self_test_pass < 1261

fn gs_coreutils_elim_w122_eval(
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
  ensures result == 0 || (result >= 2737 && result <= 2744)
  = (od_non_comment_lines > 5) ? 2737 :
    ((ls_dn_lines > 6) ? 2738 :
    ((awk_lines > 2) ? 2739 :
    ((all_13_coreutils_any > 0) ? 2740 :
    (sh_n_ok != 8 ? 2741 :
    ((bash_shebang_cnt > 0 || pipefail_cnt > 0) ? 2742 :
    ((forbidden_files > 0 || forbidden_tools > 0 || mcpbackup_count > 0) ? 2743 :
    ((selfhost_bins < 140 || self_test_pass < 1261) ? 2744 : 0)))))));
