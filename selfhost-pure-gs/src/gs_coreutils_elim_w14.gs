// Pure-GS Zero-Libc Coreutils Elimination Gate for bootstrap/compile (Wave 14, 16-scalar)
// Certifies POSIX built-in replacements in scripts/gs-selfhost-bootstrap.sh (awk=0, tr=0)
// and scripts/gs-selfhost-compile.sh (wc|tr -> POSIX ${var##* }) alongside zero-dep invariants.
// Compiled with stack101-s3-unblock/gen4 --ordinal -1 --regions 0 --scalars 16 --bool-mask 0 --scalar-result.
// Returns 0 (PASS) or fail-closed error code 1381..1388:
//   1381: boot_awk_remaining > 0 or boot_tr_remaining > 0
//   1382: boot_awk_elim < 2 or boot_tr_elim < 1
//   1383: compile_tr_elim < 2
//   1384: sh_n_ok != 8
//   1385: bash_shebang_cnt > 0 or pipefail_cnt > 0
//   1386: forbidden_files > 0 or forbidden_tools > 0
//   1387: tracked_py_scripts > 0 or js_mjs_count > 0 or mcpbackup_count > 0
//   1388: selfhost_bins < 32 or self_test_pass < 289 or gate_ok == 0

fn gs_coreutils_elim_w14_eval(
  boot_awk_remaining:int,
  boot_tr_remaining:int,
  boot_awk_elim:int,
  boot_tr_elim:int,
  compile_tr_elim:int,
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
  gate_ok:int
) -> int
  ensures result == 0 || (result >= 1381 && result <= 1388)
  = (boot_awk_remaining > 0 || boot_tr_remaining > 0) ? 1381 :
    ((boot_awk_elim < 2 || boot_tr_elim < 1) ? 1382 :
    (compile_tr_elim < 2 ? 1383 :
    (sh_n_ok != 8 ? 1384 :
    ((bash_shebang_cnt > 0 || pipefail_cnt > 0) ? 1385 :
    ((forbidden_files > 0 || forbidden_tools > 0) ? 1386 :
    ((tracked_py_scripts > 0 || js_mjs_count > 0 || mcpbackup_count > 0) ? 1387 :
    ((selfhost_bins < 32 || self_test_pass < 289 || gate_ok == 0) ? 1388 : 0)))))));
