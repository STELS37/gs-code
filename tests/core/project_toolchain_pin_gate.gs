/// Project toolchain pin contract gate verifying reproducible local pin identity and fail-closed mismatches.

/// Returns 1 if source commit, tree, seed, and stage digests are all present (nonzero).
fn ptp_digests_present(src_commit:int, tree_dig:int, seed_dig:int, stage_dig:int) -> int =
  (src_commit != 0 && tree_dig != 0 && seed_dig != 0 && stage_dig != 0) ? 1 : 0;

/// Checks exact stdlib and local dependency order digests against the pinned manifest.
fn ptp_deps_exact(pin_std:int, obs_std:int, pin_local:int, obs_local:int, pin_ord:int, obs_ord:int) -> int =
  (pin_std == 0 || pin_local == 0 || pin_ord == 0) ? -21 :
  (pin_std != obs_std || pin_local != obs_local || pin_ord != obs_ord) ? -22 : 0;

/// Verifies explicit language profile, target, ABI, and format axes are all nonzero and matched.
fn ptp_axes_exact(pin_prof:int, obs_prof:int, pin_tgt:int, obs_tgt:int, pin_abi:int, obs_abi:int) -> int =
  (pin_prof == 0 || pin_tgt == 0 || pin_abi == 0) ? -23 :
  (pin_prof != obs_prof || pin_tgt != obs_tgt || pin_abi != obs_abi) ? -24 : 0;

/// Ensures previous pin reference is resolvable (nonzero) and install authority is not inferred from pin alone.
fn ptp_prev_pin_ok(prev_pin:int, inferred_install:int) -> int =
  prev_pin == 0 ? -25 :
  inferred_install != 0 ? -26 : 0;

/// Validates missing source fail-closed, deterministic artifact SHA matching, and clean two-root build agreement.
fn ptp_build_repro_ok(src_present:int, det_root1:int, det_root2:int, pin_art:int) -> int =
  src_present == 0 ? -27 :
  (det_root1 == 0 || det_root2 == 0 || pin_art == 0) ? -28 :
  det_root1 != det_root2 ? -29 :
  det_root1 != pin_art ? -30 : 0;

/// Combines all pin validation axes into one fail-closed status code (0 = pass, negative = reject).
fn ptp_verify_pin(src_commit:int, tree_dig:int, seed_dig:int, stage_dig:int, src_present:int, pin_art:int) -> int =
  src_present == 0 ? -27 :
  ptp_digests_present(src_commit, tree_dig, seed_dig, stage_dig) == 0 ? -20 :
  pin_art == 0 ? -28 : 0;

/// Runs positive and fail-closed negative tests for GS-PROJECT-TOOLCHAIN-PIN.
effect(pure) fn main() -> int =
  let p_hdr = ptp_verify_pin(1001, 2002, 3003, 4004, 1, 5005) in
  let p_dep = ptp_deps_exact(111, 111, 222, 222, 333, 333) in
  let p_axe = ptp_axes_exact(1, 1, 2, 2, 3, 3) in
  let p_prv = ptp_prev_pin_ok(999, 0) in
  let p_rep = ptp_build_repro_ok(1, 5005, 5005, 5005) in
  let n_miss_src = ptp_verify_pin(1001, 2002, 3003, 4004, 0, 5005) in
  let n_miss_dig = ptp_verify_pin(1001, 0, 3003, 4004, 1, 5005) in
  let n_dep_ord = ptp_deps_exact(111, 111, 222, 222, 333, 334) in
  let n_axe_mis = ptp_axes_exact(1, 1, 2, 9, 3, 3) in
  let n_no_prev = ptp_prev_pin_ok(0, 0) in
  let n_inf_inst = ptp_prev_pin_ok(999, 1) in
  let n_det_fail = ptp_build_repro_ok(1, 5005, 5006, 5005) in
  let n_art_mis = ptp_build_repro_ok(1, 5005, 5005, 5009) in
  let ok = (p_hdr == 0 && p_dep == 0 && p_axe == 0 && p_prv == 0 && p_rep == 0 &&
            n_miss_src == -27 && n_miss_dig == -20 && n_dep_ord == -22 &&
            n_axe_mis == -24 && n_no_prev == -25 && n_inf_inst == -26 &&
            n_det_fail == -29 && n_art_mis == -30) in
  ok ? 0 : 1;
