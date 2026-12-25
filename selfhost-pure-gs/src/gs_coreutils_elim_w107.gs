// Pure-GS Zero-Libc Coreutils Elimination Gate across ALL scripts/*.sh (Wave 107, 16-scalar)
// Wired directly into scripts/gs-doctor.sh to certify the rock-bottom per-script floor live:
//   OD_NON_COMMENT_COUNT<=5, LS_DN_LINES<=6, AWK_NON_COMMENT_COUNT<=2,
//   ALL_SCRIPTS_13_ANY=0, SH_N_OK=8, SELFHOST_BIN_TOTAL=125, SELF_TEST>=1126.
// Compiled with stack101-s3-unblock/gen4 --ordinal -1 --regions 0 --scalars 16 --bool-mask 0 --scalar-result.
// Returns 0 (PASS) or fail-closed error code 2617..2624:
//   2617: od_non_comment_lines > 5
//   2618: ls_dn_lines > 6
//   2619: awk_lines > 2
//   2620: all_13_coreutils_any > 0
//   2621: sh_n_ok != 8
//   2622: bash_shebang_cnt > 0 or pipefail_cnt > 0
//   2623: forbidden_files > 0 or forbidden_tools > 0 or mcpbackup_count > 0
//   2624: selfhost_bins < 125 or self_test_pass < 1126

fn gs_coreutils_elim_w107_eval(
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
  ensures result == 0 || (result >= 2617 && result <= 2624)
  = (od_non_comment_lines > 5) ? 2617 :
    ((ls_dn_lines > 6) ? 2618 :
    ((awk_lines > 2) ? 2619 :
    ((all_13_coreutils_any > 0) ? 2620 :
    (sh_n_ok != 8 ? 2621 :
    ((bash_shebang_cnt > 0 || pipefail_cnt > 0) ? 2622 :
    ((forbidden_files > 0 || forbidden_tools > 0 || mcpbackup_count > 0) ? 2623 :
    ((selfhost_bins < 125 || self_test_pass < 1126) ? 2624 : 0)))))));
