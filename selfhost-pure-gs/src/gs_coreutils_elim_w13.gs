// Pure-GS Zero-Libc Coreutils Elimination Gate for gs-run.sh (Wave 13, 16-scalar)
// Certifies POSIX built-in replacements in scripts/gs-run.sh (basename -> ${d##*/},
// cat -> read -r) alongside zero-dependency control-plane invariants.
// Compiled with stack101-s3-unblock/gen4 --ordinal -1 --regions 0 --scalars 16 --bool-mask 0 --scalar-result.
// Returns 0 (PASS) or fail-closed error code 1361..1368:
//   1361: run_basename_remaining > 0
//   1362: run_basename_eliminated < 3
//   1363: run_cat_eliminated < 2
//   1364: sh_n_ok != 8
//   1365: bash_shebang_cnt > 0 or pipefail_cnt > 0
//   1366: forbidden_files > 0 or forbidden_tools > 0
//   1367: tracked_py_scripts > 0 or js_mjs_count > 0 or mcpbackup_count > 0
//   1368: selfhost_bins < 31 or self_test_pass < 280 or gate_ok == 0

fn gs_coreutils_elim_w13_eval(
  run_basename_remaining:int,
  run_basename_eliminated:int,
  run_cat_eliminated:int,
  doctor_basename_remaining:int,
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
  cli_dispatch_rc:int,
  gate_ok:int
) -> int
  ensures result == 0 || (result >= 1361 && result <= 1368)
  = (run_basename_remaining > 0 || doctor_basename_remaining > 0) ? 1361 :
    (run_basename_eliminated < 3 ? 1362 :
    (run_cat_eliminated < 2 ? 1363 :
    (sh_n_ok != 8 ? 1364 :
    ((bash_shebang_cnt > 0 || pipefail_cnt > 0) ? 1365 :
    ((forbidden_files > 0 || forbidden_tools > 0) ? 1366 :
    ((tracked_py_scripts > 0 || js_mjs_count > 0 || mcpbackup_count > 0) ? 1367 :
    ((selfhost_bins < 31 || self_test_pass < 280 || cli_dispatch_rc != 0 || gate_ok == 0) ? 1368 : 0)))))));
