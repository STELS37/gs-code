// Pure-GS Zero-Libc Coreutils Elimination Gate across ALL scripts/*.sh (Wave 41, 16-scalar)
// Wired directly into scripts/gs-doctor.sh to certify the rock-bottom per-script floor live:
//   OD_NON_COMMENT_COUNT<=5, LS_DN_LINES<=6, AWK_NON_COMMENT_COUNT<=2,
//   ALL_SCRIPTS_13_ANY=0, SH_N_OK=8, SELFHOST_BIN_TOTAL=59, SELF_TEST>=532.
// Compiled with stack101-s3-unblock/gen4 --ordinal -1 --regions 0 --scalars 16 --bool-mask 0 --scalar-result.
// Returns 0 (PASS) or fail-closed error code 1921..1928:
//   1921: od_non_comment_lines > 5
//   1922: ls_dn_lines > 6
//   1923: awk_lines > 2
//   1924: all_13_coreutils_any > 0
//   1925: sh_n_ok != 8
//   1926: bash_shebang_cnt > 0 or pipefail_cnt > 0
//   1927: forbidden_files > 0 or forbidden_tools > 0 or mcpbackup_count > 0
//   1928: selfhost_bins < 59 or self_test_pass < 532

fn gs_coreutils_elim_w41_eval(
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
  ensures result == 0 || (result >= 1921 && result <= 1928)
  = (od_non_comment_lines > 5) ? 1921 :
    ((ls_dn_lines > 6) ? 1922 :
    ((awk_lines > 2) ? 1923 :
    ((all_13_coreutils_any > 0) ? 1924 :
    (sh_n_ok != 8 ? 1925 :
    ((bash_shebang_cnt > 0 || pipefail_cnt > 0) ? 1926 :
    ((forbidden_files > 0 || forbidden_tools > 0 || mcpbackup_count > 0) ? 1927 :
    ((selfhost_bins < 59 || self_test_pass < 532) ? 1928 : 0)))))));
