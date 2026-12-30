/// Compute the verdict for attaching a law witness query under output flags.
fn query_attach_verdict(fn_found: int, law_count: int, witness_count: int, json_mode: int, raw_mode: int, deps_only: int) -> int =
    ((fn_found == 0) || (raw_mode != 0) || (deps_only != 0) || (law_count <= 0)) ? 0
    : ((witness_count <= 0) ? 3
       : ((json_mode != 0) ? 2 : 1));

/// Evaluate patch law gate pass/fail status from flag, manifest, snapshot, and restore checks.
fn patch_law_gate_verdict(has_law_flag: int, law_rc: int, has_manifest_flag: int, manifest_rc: int, snap_sha_ok: int, restore_verified: int) -> int =
    (((has_law_flag != 0) && (law_rc != 0)) || ((has_manifest_flag != 0) && (manifest_rc != 0)))
    ? (((snap_sha_ok != 0) && (restore_verified != 0)) ? 1 : 2)
    : 0;

/// Verify rollback preserved byte length, content hash, temp cleanup, and violation reporting.
fn rollback_integrity_ok(pre_len: int, post_len: int, pre_hash_eq_post: int, tmp_cleaned: int, violation_printed: int) -> int =
    ((pre_len >= 0) && (post_len == pre_len) && (pre_hash_eq_post != 0) && (tmp_cleaned != 0) && (violation_printed != 0)) ? 1 : 0;

/// Compute law witness coverage score from total and passing law/witness counts.
fn witness_coverage_score(total_laws: int, laws_with_witness: int, total_witnesses: int, pass_witnesses: int) -> int =
    ((total_laws <= 0) || (laws_with_witness < 0) || (laws_with_witness > total_laws) || (total_witnesses <= 0) || (pass_witnesses < 0) || (pass_witnesses > total_witnesses)) ? 0
    : (((laws_with_witness * 5000) / total_laws) + ((pass_witnesses * 5000) / total_witnesses));

/// Combine determinism, zero-libc, positive, negative, CLI E2E, rollback, and SHA checks.
fn suite_verdict(det_ok: int, zero_libc_ok: int, pos_pass: int, neg_fail_closed: int, cli_e2e_ok: int, r_s: int) -> int =
    ((det_ok != 0) && (zero_libc_ok != 0) && (pos_pass >= 15) && (neg_fail_closed >= 2) && (cli_e2e_ok != 0) && ((r_s & 2) != 0) && ((r_s & 1) != 0)) ? 1 : 0;

/// Dispatch the law witness kernel verification mode with numeric arguments.
effect(pure)
fn main(mode: int, a1: int, a2: int, a3: int, a45: int, a67: int) -> int =
    let a4 = a45 >> 32 in let a5 = a45 & 4294967295 in
    let a6 = a67 >> 32 in let a7 = a67 & 4294967295 in
    (mode == 0) ? query_attach_verdict(a1, a2, a3, a4, a5, a6)
    : (mode == 1) ? patch_law_gate_verdict(a1, a2, a3, a4, a5, a6)
    : (mode == 2) ? rollback_integrity_ok(a1, a2, a3, a4, a5)
    : (mode == 3) ? witness_coverage_score(a1, a2, a3, a4)
    : (mode == 4) ? suite_verdict(a1, a2, a3, a4, a5, ((a6 != 0 ? 1 : 0) << 1) | (a7 != 0 ? 1 : 0))
    : 99;
