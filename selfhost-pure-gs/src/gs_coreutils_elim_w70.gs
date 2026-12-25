// Pure-GS Zero-Libc Coreutils Elimination Gate across ALL scripts/*.sh (Wave 70, 16-scalar)
// Wired directly into scripts/gs-doctor.sh to certify the rock-bottom per-script floor live:
//   OD_NON_COMMENT_COUNT<=5, LS_DN_LINES<=6, AWK_NON_COMMENT_COUNT<=2,
//   ALL_SCRIPTS_13_ANY=0, SH_N_OK=8, SELFHOST_BIN_TOTAL=88, SELF_TEST>=793.
// Compiled with stack101-s3-unblock/gen4 --ordinal -1 --regions 0 --scalars 16 --bool-mask 0 --scalar-result.
// Returns 0 (PASS) or fail-closed error code 2321..2328:
//   2321: od_non_comment_lines > 5
//   2322: ls_dn_lines > 6
//   2323: awk_lines > 2
//   2324: all_13_coreutils_any > 0
//   2325: sh_n_ok != 8
//   2326: bash_shebang_cnt > 0 or pipefail_cnt > 0
//   2327: forbidden_files > 0 or forbidden_tools > 0 or mcpbackup_count > 0
//   2328: selfhost_bins < 88 or self_test_pass < 793

fn gs_coreutils_elim_w70_eval(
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
  ensures result == 0 || (result >= 2321 && result <= 2328)
  = (od_non_comment_lines > 5) ? 2321 :
    ((ls_dn_lines > 6) ? 2322 :
    ((awk_lines > 2) ? 2323 :
    ((all_13_coreutils_any > 0) ? 2324 :
    (sh_n_ok != 8 ? 2325 :
    ((bash_shebang_cnt > 0 || pipefail_cnt > 0) ? 2326 :
    ((forbidden_files > 0 || forbidden_tools > 0 || mcpbackup_count > 0) ? 2327 :
    ((selfhost_bins < 88 || self_test_pass < 793) ? 2328 : 0)))))));
