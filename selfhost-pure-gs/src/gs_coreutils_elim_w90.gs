// Pure-GS Zero-Libc Coreutils Elimination Gate across ALL scripts/*.sh (Wave 90, 16-scalar)
// Wired directly into scripts/gs-doctor.sh to certify the rock-bottom per-script floor live:
//   OD_NON_COMMENT_COUNT<=5, LS_DN_LINES<=6, AWK_NON_COMMENT_COUNT<=2,
//   ALL_SCRIPTS_13_ANY=0, SH_N_OK=8, SELFHOST_BIN_TOTAL=108, SELF_TEST>=973.
// Compiled with stack101-s3-unblock/gen4 --ordinal -1 --regions 0 --scalars 16 --bool-mask 0 --scalar-result.
// Returns 0 (PASS) or fail-closed error code 2481..2488:
//   2481: od_non_comment_lines > 5
//   2482: ls_dn_lines > 6
//   2483: awk_lines > 2
//   2484: all_13_coreutils_any > 0
//   2485: sh_n_ok != 8
//   2486: bash_shebang_cnt > 0 or pipefail_cnt > 0
//   2487: forbidden_files > 0 or forbidden_tools > 0 or mcpbackup_count > 0
//   2488: selfhost_bins < 108 or self_test_pass < 973

fn gs_coreutils_elim_w90_eval(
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
  ensures result == 0 || (result >= 2481 && result <= 2488)
  = (od_non_comment_lines > 5) ? 2481 :
    ((ls_dn_lines > 6) ? 2482 :
    ((awk_lines > 2) ? 2483 :
    ((all_13_coreutils_any > 0) ? 2484 :
    (sh_n_ok != 8 ? 2485 :
    ((bash_shebang_cnt > 0 || pipefail_cnt > 0) ? 2486 :
    ((forbidden_files > 0 || forbidden_tools > 0 || mcpbackup_count > 0) ? 2487 :
    ((selfhost_bins < 108 || self_test_pass < 973) ? 2488 : 0)))))));
