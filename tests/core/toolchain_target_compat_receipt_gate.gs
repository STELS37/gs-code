/// Toolchain-target compatibility receipt gate verifying separate axes and observation states.

/// Checks that source, profile, target, ABI, format, and artifact hash axes are nonzero and pairwise distinct.
fn ttcr_six_axes_ok(src_id:int, prof_id:int, tgt_id:int, abi_id:int, fmt_id:int, art_h:int) -> int =
  (src_id == 0 || prof_id == 0 || tgt_id == 0 || abi_id == 0 || fmt_id == 0 || art_h == 0) ? 0 :
  (src_id == prof_id || src_id == tgt_id || src_id == abi_id || src_id == fmt_id || src_id == art_h) ? 0 :
  (prof_id == tgt_id || prof_id == abi_id || prof_id == fmt_id || prof_id == art_h) ? 0 :
  (tgt_id == abi_id || tgt_id == fmt_id || tgt_id == art_h) ? 0 :
  (abi_id == fmt_id || abi_id == art_h || fmt_id == art_h) ? 0 : 1;

/// Classifies target support state: 1=declared, 2=verified_exec, 3=recorded_install; 0=unobserved, -43=unsupported, -41=unknown.
fn ttcr_classify_obs(obs_state:int, declared:int, exec_ok:int, inst_ok:int) -> int =
  obs_state == 0 ? -44 :
  obs_state == 9 ? -43 :
  (obs_state != 1 && obs_state != 2 && obs_state != 3) ? -41 :
  (obs_state == 1 && declared == 1 && exec_ok == 0 && inst_ok == 0) ? 1 :
  (obs_state == 2 && exec_ok == 1 && inst_ok == 0) ? 2 :
  (obs_state == 3 && inst_ok == 1) ? 3 : -41;

/// Validates that the receipt reuses the exact project pin and matches offline reference fixtures without live inference.
fn ttcr_verify_pin_ref(proj_pin:int, obs_pin:int, ref_h:int, obs_h:int, offline_only:int, live_infer:int) -> int =
  (offline_only == 0 || live_infer != 0) ? -45 :
  (proj_pin == 0 || proj_pin != obs_pin) ? -42 :
  (ref_h == 0 || ref_h != obs_h) ? -42 : 0;

/// Runs all positive and fail-closed negative checks for GS-TOOLCHAIN-TARGET-COMPATIBILITY-RECEIPT.
effect(pure) fn main() -> int =
  let p_axes = ttcr_six_axes_ok(1, 2, 3, 4, 5, 6) in
  let p_decl = ttcr_classify_obs(1, 1, 0, 0) in
  let p_exec = ttcr_classify_obs(2, 1, 1, 0) in
  let p_inst = ttcr_classify_obs(3, 1, 1, 1) in
  let p_ref  = ttcr_verify_pin_ref(700, 700, 800, 800, 1, 0) in
  let n_zero_ax = ttcr_six_axes_ok(1, 2, 0, 4, 5, 6) in
  let n_dup_ax  = ttcr_six_axes_ok(1, 2, 3, 3, 5, 6) in
  let n_unobs   = ttcr_classify_obs(0, 0, 0, 0) in
  let n_unsup   = ttcr_classify_obs(9, 0, 0, 0) in
  let n_unk     = ttcr_classify_obs(7, 1, 0, 0) in
  let n_confl   = ttcr_classify_obs(1, 1, 1, 0) in
  let n_pin_mis = ttcr_verify_pin_ref(700, 701, 800, 800, 1, 0) in
  let n_ref_mis = ttcr_verify_pin_ref(700, 700, 800, 801, 1, 0) in
  let n_live    = ttcr_verify_pin_ref(700, 700, 800, 800, 1, 1) in
  let n_online  = ttcr_verify_pin_ref(700, 700, 800, 800, 0, 0) in
  let ok = (p_axes == 1 && p_decl == 1 && p_exec == 2 && p_inst == 3 && p_ref == 0 &&
            n_zero_ax == 0 && n_dup_ax == 0 &&
            n_unobs == -44 && n_unsup == -43 && n_unk == -41 && n_confl == -41 &&
            n_pin_mis == -42 && n_ref_mis == -42 && n_live == -45 && n_online == -45) in
  ok ? 0 : 1;
