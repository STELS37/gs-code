// Pure-GS Zero-Libc Coreutils Elimination Gate across ALL scripts/*.sh (Wave 60, 16-scalar)
// Wired directly into scripts/gs-doctor.sh to certify the rock-bottom per-script floor live:
//   OD_NON_COMMENT_COUNT<=5, LS_DN_LINES<=6, AWK_NON_COMMENT_COUNT<=2,
//   ALL_SCRIPTS_13_ANY=0, SH_N_OK=8, SELFHOST_BIN_TOTAL=78, SELF_TEST>=703.
// Compiled with stack101-s3-unblock/gen4 --ordinal -1 --regions 0 --scalars 16 --bool-mask 0 --scalar-result.
// Returns 0 (PASS) or fail-closed error code 2241..2248:
//   2241: od_non_comment_lines > 5
//   2242: ls_dn_lines > 6
//   2243: awk_lines > 2
//   2244: all_13_coreutils_any > 0
//   2245: sh_n_ok != 8
//   2246: bash_shebang_cnt > 0 or pipefail_cnt > 0
//   2247: forbidden_files > 0 or forbidden_tools > 0 or mcpbackup_count > 0
//   2248: selfhost_bins < 78 or self_test_pass < 703

fn gs_coreutils_elim_w60_eval(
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
  ensures result == 0 || (result >= 2241 && result <= 2248)
  = (od_non_comment_lines > 5) ? 2241 :
    ((ls_dn_lines > 6) ? 2242 :
    ((awk_lines > 2) ? 2243 :
    ((all_13_coreutils_any > 0) ? 2244 :
    (sh_n_ok != 8 ? 2245 :
    ((bash_shebang_cnt > 0 || pipefail_cnt > 0) ? 2246 :
    ((forbidden_files > 0 || forbidden_tools > 0 || mcpbackup_count > 0) ? 2247 :
    ((selfhost_bins < 78 || self_test_pass < 703) ? 2248 : 0)))))));
