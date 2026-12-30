/// Language profile contract gate verifying separate semantic, compiler, ABI, target, and format identities.

/// Returns 1 if the semantic profile identifier is supported (1 = x86_64_linux_local_cli), else 0.
fn lvc_profile_supported(profile_id:int) -> int =
  profile_id == 1 ? 1 : 0;

/// Returns 1 if the semantic profile revision is explicit and positive.
fn lvc_rev_explicit(profile_rev:int) -> int =
  profile_rev > 0 ? 1 : 0;

/// Checks that source, seed, and stage compiler digests are nonzero and pairwise distinct.
fn lvc_digests_distinct(src_dig:int, seed_dig:int, stage_dig:int) -> int =
  (src_dig != 0 && seed_dig != 0 && stage_dig != 0 &&
   src_dig != seed_dig && src_dig != stage_dig && seed_dig != stage_dig) ? 1 : 0;

/// Checks that ABI, artifact target, and persisted format axes are nonzero and pairwise distinct.
fn lvc_axes_distinct(abi_id:int, target_id:int, fmt_id:int) -> int =
  (abi_id != 0 && target_id != 0 && fmt_id != 0 &&
   abi_id != target_id && abi_id != fmt_id && target_id != fmt_id) ? 1 : 0;

/// Distinguishes unobserved (0 -> -11) from unsupported (other -> -10) and valid (1 -> 0) profile states.
fn lvc_classify_profile(profile_id:int, profile_rev:int, dist_tag:int) -> int =
  profile_id == 0 ? -11 :
  lvc_profile_supported(profile_id) == 0 ? -10 :
  lvc_rev_explicit(profile_rev) == 0 ? -12 :
  dist_tag == profile_id ? -13 : 0;

/// Validates a packed contract descriptor against compatibility policy (0 = ok, negative = fail-closed).
fn lvc_validate_contract(profile_id:int, profile_rev:int, dist_tag:int, src_dig:int, seed_dig:int, stage_dig:int) -> int =
  let cls = lvc_classify_profile(profile_id, profile_rev, dist_tag) in
  cls != 0 ? cls :
  lvc_digests_distinct(src_dig, seed_dig, stage_dig) == 0 ? -14 : 0;

/// Validates compatibility between requested and observed ABI, target, and persisted format axes.
fn lvc_check_compat(req_abi:int, req_target:int, req_fmt:int, obs_abi:int, obs_target:int, obs_fmt:int) -> int =
  (lvc_axes_distinct(req_abi, req_target, req_fmt) == 0 ||
   lvc_axes_distinct(obs_abi, obs_target, obs_fmt) == 0) ? -15 :
  (obs_abi == 0 || obs_target == 0 || obs_fmt == 0) ? -11 :
  (req_abi != obs_abi || req_target != obs_target || req_fmt != obs_fmt) ? -16 : 0;

/// Runs all positive and fail-closed negative checks for GS-LANGUAGE-VERSION-CONTRACT.
effect(pure) fn main() -> int =
  let p0 = lvc_validate_contract(1, 20261230, 500, 1001, 2002, 3003) in
  let p1 = lvc_check_compat(11, 22, 33, 11, 22, 33) in
  let n_unobs = lvc_validate_contract(0, 20261230, 500, 1001, 2002, 3003) in
  let n_unsup = lvc_validate_contract(9, 20261230, 500, 1001, 2002, 3003) in
  let n_norev = lvc_validate_contract(1, 0, 500, 1001, 2002, 3003) in
  let n_dist = lvc_validate_contract(1, 20261230, 1, 1001, 2002, 3003) in
  let n_dig = lvc_validate_contract(1, 20261230, 500, 1001, 1001, 3003) in
  let n_axis = lvc_check_compat(11, 11, 33, 11, 11, 33) in
  let n_mis = lvc_check_compat(11, 22, 33, 11, 22, 34) in
  let ok = (p0 == 0 && p1 == 0 &&
            n_unobs == -11 && n_unsup == -10 && n_norev == -12 &&
            n_dist == -13 && n_dig == -14 && n_axis == -15 && n_mis == -16) in
  ok ? 0 : 1;
