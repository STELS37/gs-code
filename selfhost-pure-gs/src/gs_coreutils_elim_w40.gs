// Pure-GS Zero-Libc Coreutils Elimination Gate across ALL scripts/*.sh (Wave 40 Jubilee, 16-scalar)
// Wired directly into scripts/gs-doctor.sh to certify the rock-bottom per-script floor live:
//   OD_NON_COMMENT_COUNT<=5, LS_DN_LINES<=6, AWK_NON_COMMENT_COUNT<=2,
//   ALL_SCRIPTS_13_ANY=0, SH_N_OK=8, SELFHOST_BIN_TOTAL=58, SELF_TEST>=523.
// Compiled with stack101-s3-unblock/gen4 --ordinal -1 --regions 0 --scalars 16 --bool-mask 0 --scalar-result.
// Returns 0 (PASS) or fail-closed error code 1901..1908:
//   1901: od_non_comment_lines > 5
//   1902: ls_dn_lines > 6
//   1903: awk_lines > 2
//   1904: all_13_coreutils_any > 0
//   1905: sh_n_ok != 8
//   1906: bash_shebang_cnt > 0 or pipefail_cnt > 0
//   1907: forbidden_files > 0 or forbidden_tools > 0 or mcpbackup_count > 0
//   1908: selfhost_bins < 58 or self_test_pass < 523

fn gs_coreutils_elim_w40_eval(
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
  ensures result == 0 || (result >= 1901 && result <= 1908)
  = (od_non_comment_lines > 5) ? 1901 :
    ((ls_dn_lines > 6) ? 1902 :
    ((awk_lines > 2) ? 1903 :
    ((all_13_coreutils_any > 0) ? 1904 :
    (sh_n_ok != 8 ? 1905 :
    ((bash_shebang_cnt > 0 || pipefail_cnt > 0) ? 1906 :
    ((forbidden_files > 0 || forbidden_tools > 0 || mcpbackup_count > 0) ? 1907 :
    ((selfhost_bins < 58 || self_test_pass < 523) ? 1908 : 0)))))));
