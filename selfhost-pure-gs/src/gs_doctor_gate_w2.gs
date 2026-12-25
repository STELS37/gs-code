// Pure-GS Zero-Libc Doctor Gate & Action Router (Wave 2, 16-scalar)
// Replaces health/zero-dep/stack/app-upgrade decision logic from scripts/gs-doctor.sh.
// Compiled with stack101-s3-unblock/gen4 --ordinal -1 --regions 0 --scalars 16 --bool-mask 0 --scalar-result.
// Returns status/action code:
//   0   : HEALTHY_UP_TO_DATE
//   10  : ACTION_P1_PROMOTE_STACK (smaller verified stack*-rc available)
//   11  : ACTION_P1_SYNC_APPS (newer verified apps available)
//   12  : ACTION_P1_SYNC_STACK_AND_APPS (both)
// Fail-closed P0 error codes 801..807:
//   801 : forbidden_files > 0
//   802 : forbidden_tools > 0
//   803 : tracked_mcpbackup > 0
//   804 : guards_missing > 0 or guards_ok != 6
//   805 : s1_s5_cur out of (0, 262144]
//   806 : apps_present != apps_total or apps_total < 1
//   807 : head_known != 1

fn gs_doctor_gate_w2_eval(
  forbidden_files:int,
  forbidden_tools:int,
  tracked_mcpbackup:int,
  tmp_residue:int,
  guards_ok:int,
  guards_missing:int,
  s1_s5_cur:int,
  cand_present:int,
  cand_verified:int,
  cand_s1_s5:int,
  upgrades_count:int,
  apps_total:int,
  apps_present:int,
  head_known:int,
  unverified_stacks:int,
  strict_zero_dep:int
) -> int
  ensures result == 0 || (result >= 10 && result <= 12) || (result >= 801 && result <= 807)
  = head_known != 1 ? 807 :
    (strict_zero_dep == 1 && forbidden_files > 0 ? 801 :
    (strict_zero_dep == 1 && forbidden_tools > 0 ? 802 :
    (strict_zero_dep == 1 && tracked_mcpbackup > 0 ? 803 :
    (guards_missing > 0 || guards_ok != 6 ? 804 :
    (s1_s5_cur <= 0 || s1_s5_cur > 262144 ? 805 :
    (apps_total < 1 || apps_present != apps_total ? 806 :
      (cand_present == 1 && cand_verified == 1 && cand_s1_s5 > 0 && cand_s1_s5 < s1_s5_cur ?
        (upgrades_count > 0 ? 12 : 10) :
        (upgrades_count > 0 && tmp_residue >= 0 && unverified_stacks >= 0 ? 11 : 0))))))));
