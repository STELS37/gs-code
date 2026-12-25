// Pure-GS Zero-Libc Run & Land Policy Gate (Wave 5, 16-scalar)
// Replaces lock, anti-downgrade, CAS/runtime determinism & push-retry gates
// from scripts/gs-run.sh and scripts/gs-land.sh.
// Compiled with stack101-s3-unblock/gen4 --ordinal -1 --regions 0 --scalars 16 --bool-mask 0 --scalar-result.
// Returns 0 (PASS) or fail-closed error code 1041..1048:
//   1041: flock timeout (lock_acquired != 1)
//   1042: ELF64 guard failed during resolve/run
//   1043: zero or non-zero runtime determinism failed
//   1044: verify gate failed (verify_rc != 0)
//   1045: stack size regression (cand_s1_s5 > prev_s1_s5)
//   1046: app downgrade blocked (do_sync == 1 and app_is_newer_or_eq == 0)
//   1047: push retry exhausted (do_push == 1 and (push_attempt < 1 or push_attempt > 3 or push_ok != 1))
//   1048: invalid mode (do_commit not in {0,1} or do_push not in {0,1})

fn gs_run_land_gate_w5_eval(
  lock_acquired:int,
  guard_ok:int,
  z_det_ok:int,
  nz_det_ok:int,
  verify_rc:int,
  do_sync:int,
  prev_s1_s5:int,
  cand_s1_s5:int,
  app_is_newer_or_eq:int,
  do_commit:int,
  do_push:int,
  push_attempt:int,
  push_ok:int,
  apps_failed:int,
  cas_hit_valid:int,
  strict_mode:int
) -> int
  ensures result == 0 || (result >= 1041 && result <= 1048)
  = lock_acquired != 1 ? 1041 :
    (guard_ok != 1 || (strict_mode == 1 && cas_hit_valid < 0) ? 1042 :
    (z_det_ok != 1 || nz_det_ok != 1 || apps_failed != 0 ? 1043 :
    (verify_rc != 0 ? 1044 :
    (do_sync == 1 && prev_s1_s5 > 0 && cand_s1_s5 > prev_s1_s5 ? 1045 :
    (do_sync == 1 && app_is_newer_or_eq != 1 ? 1046 :
    ((do_commit != 0 && do_commit != 1) || (do_push != 0 && do_push != 1) ? 1048 :
    (do_push == 1 && (push_attempt < 1 || push_attempt > 3 || push_ok != 1) ? 1047 : 0)))))));
