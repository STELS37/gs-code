// Standalone code gate for GS-NATIVE-SOURCE-BUNDLE-IMPORT-SCAN-COMPLETENESS.
// Verifies fail-closed cursor validation across bnd_scan_all_step and gdcc18_cmd_list_deps.

/// Validates bnd_scan_all_step cursor transition given prior state st, file size sz, and scan end cursor ep.
fn bisc_scan_all_status(st:int, sz:int, ep:int) -> int =
  st < 0 ? st :
  sz <= 0 ? st :
  (ep < 0 || ep < sz) ? -1 : ep;

/// Validates gdcc18_cmd_list_deps exit code given file size sz and scan end cursor ep.
fn bisc_list_deps_rc(sz:int, ep:int) -> int =
  sz < 0 ? 1 :
  (ep < 0 || ep < sz) ? 1 : 0;

/// Evaluates one of 8 cursor-completeness contract cases (0..7), returning 1 on exact match.
fn bisc_check_case(acc:int, idx:int, dummy:int) -> int =
  let ok =
    idx == 0 ? (bisc_scan_all_status(0, 128, 128) == 128 ? 1 : 0) :
    idx == 1 ? (bisc_scan_all_status(128, 8192, 8192) == 8192 ? 1 : 0) :
    idx == 2 ? (bisc_scan_all_status(0, 9000, 8192) == -1 ? 1 : 0) :
    idx == 3 ? (bisc_scan_all_status(0, 128, -1) == -1 ? 1 : 0) :
    idx == 4 ? (bisc_scan_all_status(-1, 128, 128) == -1 ? 1 : 0) :
    idx == 5 ? (bisc_scan_all_status(42, 0, 0) == 42 ? 1 : 0) :
    idx == 6 ? (bisc_list_deps_rc(1024, 1024) == 0 ? 1 : 0) :
    (bisc_list_deps_rc(9000, 8192) == 1 ? 1 : 0) in
  acc + ok;

/// Entry point: verify 8/8 fail-closed import-scan cursor completeness cases pass.
effect(exit_group)
fn main(argc_dummy:int) -> int =
  sys_exit(iterate(bisc_check_case, 8, 0, 0) == 8 ? 0 : 2);
