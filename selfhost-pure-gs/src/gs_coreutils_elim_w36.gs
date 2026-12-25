// Pure-GS Zero-Libc Coreutils Elimination Gate across ALL scripts/*.sh (Wave 36, 16-scalar)
// Certifies OD_NON_COMMENT_COUNT<=5 (down from 7 via shared od_read() in gs-selfhost-compile.sh),
// ALL_SCRIPTS_LS_DN_LINES<=6, ALL_SCRIPTS_AWK_LINES<=2, ALL_SCRIPTS_13_ANY=0,
// SH_N_OK=8, SELFHOST_BIN_TOTAL=54.
// Compiled with stack101-s3-unblock/gen4 --ordinal -1 --regions 0 --scalars 16 --bool-mask 0 --scalar-result.
// Returns 0 (PASS) or fail-closed error code 1821..1828:
//   1821: od_non_comment_lines > 5
//   1822: ls_dn_lines > 6
//   1823: awk_lines > 2
//   1824: all_13_coreutils_any > 0
//   1825: sh_n_ok != 8
//   1826: bash_shebang_cnt > 0 or pipefail_cnt > 0
//   1827: forbidden_files > 0 or forbidden_tools > 0 or mcpbackup_count > 0
//   1828: selfhost_bins < 54 or self_test_pass < 487

fn gs_coreutils_elim_w36_eval(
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
  ensures result == 0 || (result >= 1821 && result <= 1828)
  = (od_non_comment_lines > 5) ? 1821 :
    ((ls_dn_lines > 6) ? 1822 :
    ((awk_lines > 2) ? 1823 :
    ((all_13_coreutils_any > 0) ? 1824 :
    (sh_n_ok != 8 ? 1825 :
    ((bash_shebang_cnt > 0 || pipefail_cnt > 0) ? 1826 :
    ((forbidden_files > 0 || forbidden_tools > 0 || mcpbackup_count > 0) ? 1827 :
    ((selfhost_bins < 54 || self_test_pass < 487) ? 1828 : 0)))))));
