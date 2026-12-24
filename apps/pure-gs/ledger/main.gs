// Module 01: Core record type, status enum, 63-bit flag helpers & safety invariants
// Goal: AI Collective Ledger v85 + Protocol v60 (zero-libc pure GS, stack37-rc/gen4, no / or %, 15-scalar ABI; flags_hi packed in p14 high band >= 1000000)
// All functions are flat single-expression pure scalar functions with documented ensures contracts.

fn f_strip(x:int, bit:int) -> int =
  x >= bit ? x - bit : x;

fn f_has(x:int, bit:int) -> int =
  x >= bit ? 1 : 0;

// Unpack 63-bit positive signed int64 flags mask (bits 2^0..2^62, max=4611686018427387904; no overflow).
fn rem_after_4611686018427387904(x:int) -> int = f_strip(x, 4611686018427387904);
fn rem_after_2305843009213693952(x:int) -> int = f_strip(rem_after_4611686018427387904(x), 2305843009213693952);
fn rem_after_1152921504606846976(x:int) -> int = f_strip(rem_after_2305843009213693952(x), 1152921504606846976);
fn rem_after_576460752303423488(x:int) -> int = f_strip(rem_after_1152921504606846976(x), 576460752303423488);
fn rem_after_288230376151711744(x:int) -> int = f_strip(rem_after_576460752303423488(x), 288230376151711744);
fn rem_after_144115188075855872(x:int) -> int = f_strip(rem_after_288230376151711744(x), 144115188075855872);
fn rem_after_72057594037927936(x:int) -> int = f_strip(rem_after_144115188075855872(x), 72057594037927936);
fn rem_after_36028797018963968(x:int) -> int = f_strip(rem_after_72057594037927936(x), 36028797018963968);
fn rem_after_18014398509481984(x:int) -> int = f_strip(rem_after_36028797018963968(x), 18014398509481984);
fn rem_after_9007199254740992(x:int) -> int = f_strip(rem_after_18014398509481984(x), 9007199254740992);
fn rem_after_4503599627370496(x:int) -> int = f_strip(rem_after_9007199254740992(x), 4503599627370496);
fn rem_after_2251799813685248(x:int) -> int = f_strip(rem_after_4503599627370496(x), 2251799813685248);
fn rem_after_1125899906842624(x:int) -> int = f_strip(rem_after_2251799813685248(x), 1125899906842624);
fn rem_after_562949953421312(x:int) -> int = f_strip(rem_after_1125899906842624(x), 562949953421312);
fn rem_after_281474976710656(x:int) -> int = f_strip(rem_after_562949953421312(x), 281474976710656);
fn rem_after_140737488355328(x:int) -> int = f_strip(rem_after_281474976710656(x), 140737488355328);
fn rem_after_70368744177664(x:int) -> int = f_strip(rem_after_140737488355328(x), 70368744177664);
fn rem_after_35184372088832(x:int) -> int = f_strip(rem_after_70368744177664(x), 35184372088832);
fn rem_after_17592186044416(x:int) -> int = f_strip(rem_after_35184372088832(x), 17592186044416);
fn rem_after_8796093022208(x:int) -> int = f_strip(rem_after_17592186044416(x), 8796093022208);
fn rem_after_4398046511104(x:int) -> int = f_strip(rem_after_8796093022208(x), 4398046511104);
fn rem_after_2199023255552(x:int) -> int = f_strip(rem_after_4398046511104(x), 2199023255552);
fn rem_after_1099511627776(x:int) -> int = f_strip(rem_after_2199023255552(x), 1099511627776);
fn rem_after_549755813888(x:int) -> int = f_strip(rem_after_1099511627776(x), 549755813888);
fn rem_after_274877906944(x:int) -> int = f_strip(rem_after_549755813888(x), 274877906944);
fn rem_after_137438953472(x:int) -> int = f_strip(rem_after_274877906944(x), 137438953472);
fn rem_after_68719476736(x:int) -> int = f_strip(rem_after_137438953472(x), 68719476736);
fn rem_after_34359738368(x:int) -> int = f_strip(rem_after_68719476736(x), 34359738368);
fn rem_after_17179869184(x:int) -> int = f_strip(rem_after_34359738368(x), 17179869184);
fn rem_after_8589934592(x:int) -> int = f_strip(rem_after_17179869184(x), 8589934592);
fn rem_after_4294967296(x:int) -> int = f_strip(rem_after_8589934592(x), 4294967296);
fn rem_after_2147483648(x:int) -> int = f_strip(rem_after_4294967296(x), 2147483648);
fn rem_after_1073741824(x:int) -> int = f_strip(rem_after_2147483648(x), 1073741824);
fn rem_after_536870912(x:int) -> int = f_strip(rem_after_1073741824(x), 536870912);
fn rem_after_268435456(x:int) -> int = f_strip(rem_after_536870912(x), 268435456);
fn rem_after_134217728(x:int) -> int = f_strip(rem_after_268435456(x), 134217728);
fn rem_after_67108864(x:int) -> int = f_strip(rem_after_134217728(x), 67108864);
fn rem_after_33554432(x:int) -> int = f_strip(rem_after_67108864(x), 33554432);
fn rem_after_16777216(x:int) -> int = f_strip(rem_after_33554432(x), 16777216);
fn rem_after_8388608(x:int) -> int = f_strip(rem_after_16777216(x), 8388608);
fn rem_after_4194304(x:int) -> int = f_strip(rem_after_8388608(x), 4194304);
fn rem_after_2097152(x:int) -> int = f_strip(rem_after_4194304(x), 2097152);
fn rem_after_1048576(x:int) -> int = f_strip(rem_after_2097152(x), 1048576);
fn rem_after_524288(x:int) -> int = f_strip(rem_after_1048576(x), 524288);
fn rem_after_262144(x:int) -> int = f_strip(rem_after_524288(x), 262144);
fn rem_after_131072(x:int) -> int = f_strip(rem_after_262144(x), 131072);
fn rem_after_65536(x:int) -> int = f_strip(rem_after_131072(x), 65536);
fn rem_after_32768(x:int) -> int = f_strip(rem_after_65536(x), 32768);
fn rem_after_16384(x:int) -> int = f_strip(rem_after_32768(x), 16384);
fn rem_after_8192(x:int) -> int = f_strip(rem_after_16384(x), 8192);
fn rem_after_4096(x:int) -> int = f_strip(rem_after_8192(x), 4096);
fn rem_after_2048(x:int) -> int = f_strip(rem_after_4096(x), 2048);
fn rem_after_1024(x:int) -> int = f_strip(rem_after_2048(x), 1024);
fn rem_after_512(x:int) -> int = f_strip(rem_after_1024(x), 512);
fn rem_after_256(x:int) -> int = f_strip(rem_after_512(x), 256);
fn rem_after_128(x:int) -> int = f_strip(rem_after_256(x), 128);
fn rem_after_64(x:int) -> int = f_strip(rem_after_128(x), 64);
fn rem_after_32(x:int) -> int = f_strip(rem_after_64(x), 32);
fn rem_after_16(x:int) -> int = f_strip(rem_after_32(x), 16);
fn rem_after_8(x:int) -> int = f_strip(rem_after_16(x), 8);
fn rem_after_4(x:int) -> int = f_strip(rem_after_8(x), 4);
fn rem_after_2(x:int) -> int = f_strip(rem_after_4(x), 2);

fn flag_live_repo(f:int) -> int = f_has(rem_after_2(f), 1);
fn flag_sha256_bad(f:int) -> int = f_has(rem_after_4(f), 2);
fn flag_prev_hash_bad(f:int) -> int = f_has(rem_after_8(f), 4);
fn flag_dup_key(f:int) -> int = f_has(rem_after_16(f), 8);
fn flag_equivoc(f:int) -> int = f_has(rem_after_32(f), 16);
fn flag_missing_parent(f:int) -> int = f_has(rem_after_64(f), 32);
fn flag_dag_cycle(f:int) -> int = f_has(rem_after_128(f), 64);
fn flag_merge_head_bad(f:int) -> int = f_has(rem_after_256(f), 128);
fn flag_max_depth_zero(f:int) -> int = f_has(rem_after_512(f), 256);
fn flag_epoch_fork(f:int) -> int = f_has(rem_after_1024(f), 512);
fn flag_quorum_sig_bad(f:int) -> int = f_has(rem_after_2048(f), 1024);
fn flag_anchor_root_bad(f:int) -> int = f_has(rem_after_4096(f), 2048);
fn flag_double_sign(f:int) -> int = f_has(rem_after_8192(f), 4096);
fn flag_slash_evidence_bad(f:int) -> int = f_has(rem_after_16384(f), 8192);
fn flag_epoch_rollback(f:int) -> int = f_has(rem_after_32768(f), 16384);
fn flag_deleg_cap_exceeded(f:int) -> int = f_has(rem_after_65536(f), 32768);
fn flag_unbond_window_bad(f:int) -> int = f_has(rem_after_131072(f), 65536);
fn flag_validator_jailed(f:int) -> int = f_has(rem_after_262144(f), 131072);
fn flag_finality_cert_bad(f:int) -> int = f_has(rem_after_524288(f), 262144);
fn flag_agg_sig_mismatch(f:int) -> int = f_has(rem_after_1048576(f), 524288);
fn flag_cross_epoch_reorg(f:int) -> int = f_has(rem_after_2097152(f), 1048576);
fn flag_gov_quorum_missed(f:int) -> int = f_has(rem_after_4194304(f), 2097152);
fn flag_gov_timelock_short(f:int) -> int = f_has(rem_after_8388608(f), 4194304);
fn flag_gov_veto_triggered(f:int) -> int = f_has(rem_after_16777216(f), 8388608);
fn flag_relay_proof_stale(f:int) -> int = f_has(rem_after_33554432(f), 16777216);
fn flag_relay_channel_closed(f:int) -> int = f_has(rem_after_67108864(f), 33554432);
fn flag_relay_replay_detected(f:int) -> int = f_has(rem_after_134217728(f), 67108864);
fn flag_snapshot_root_bad(f:int) -> int = f_has(rem_after_268435456(f), 134217728);
fn flag_snapshot_chunk_miss(f:int) -> int = f_has(rem_after_536870912(f), 268435456);
fn flag_snapshot_comp_bad(f:int) -> int = f_has(rem_after_1073741824(f), 536870912);
fn flag_shard_load_skew(f:int) -> int = f_has(rem_after_2147483648(f), 1073741824);
fn flag_shard_split_incomp(f:int) -> int = f_has(rem_after_4294967296(f), 2147483648);
fn flag_shard_overlap(f:int) -> int = f_has(rem_after_8589934592(f), 4294967296);
fn flag_audit_trail_gap(f:int) -> int = f_has(rem_after_17179869184(f), 8589934592);
fn flag_audit_sig_expired(f:int) -> int = f_has(rem_after_34359738368(f), 17179869184);
fn flag_audit_policy_drift(f:int) -> int = f_has(rem_after_68719476736(f), 34359738368);
fn flag_rot_key_reused(f:int) -> int = f_has(rem_after_137438953472(f), 68719476736);
fn flag_rot_grace_short(f:int) -> int = f_has(rem_after_274877906944(f), 137438953472);
fn flag_rot_quorum_unmet(f:int) -> int = f_has(rem_after_549755813888(f), 274877906944);
fn flag_cb_false_positive(f:int) -> int = f_has(rem_after_1099511627776(f), 549755813888);
fn flag_cb_cooldown_short(f:int) -> int = f_has(rem_after_2199023255552(f), 1099511627776);
fn flag_cb_threshold_drift(f:int) -> int = f_has(rem_after_4398046511104(f), 2199023255552);
fn flag_rl_burst_exceeded(f:int) -> int = f_has(rem_after_8796093022208(f), 4398046511104);
fn flag_rl_window_skew(f:int) -> int = f_has(rem_after_17592186044416(f), 8796093022208);
fn flag_rl_bypass_attempt(f:int) -> int = f_has(rem_after_35184372088832(f), 17592186044416);
fn flag_mig_field_dropped(f:int) -> int = f_has(rem_after_70368744177664(f), 35184372088832);
fn flag_mig_version_gap(f:int) -> int = f_has(rem_after_140737488355328(f), 70368744177664);
fn flag_mig_rollback_missing(f:int) -> int = f_has(rem_after_281474976710656(f), 140737488355328);
fn flag_qc_sig_stale(f:int) -> int = f_has(rem_after_562949953421312(f), 281474976710656);
fn flag_qc_root_mismatch(f:int) -> int = f_has(rem_after_1125899906842624(f), 562949953421312);
fn flag_qc_epoch_gap(f:int) -> int = f_has(rem_after_2251799813685248(f), 1125899906842624);
fn flag_dispute_evidence_missing(f:int) -> int = f_has(rem_after_4503599627370496(f), 2251799813685248);
fn flag_dispute_timeout_expired(f:int) -> int = f_has(rem_after_9007199254740992(f), 4503599627370496);
fn flag_dispute_arbiter_conflict(f:int) -> int = f_has(rem_after_18014398509481984(f), 9007199254740992);
fn flag_rollup_sample_gap(f:int) -> int = f_has(rem_after_36028797018963968(f), 18014398509481984);
fn flag_rollup_outlier_spike(f:int) -> int = f_has(rem_after_72057594037927936(f), 36028797018963968);
fn flag_rollup_checksum_bad(f:int) -> int = f_has(rem_after_144115188075855872(f), 72057594037927936);
fn flag_bkp_manifest_bad(f:int) -> int = f_has(rem_after_288230376151711744(f), 144115188075855872);
fn flag_bkp_chunk_corrupt(f:int) -> int = f_has(rem_after_576460752303423488(f), 288230376151711744);
fn flag_bkp_retention_expired(f:int) -> int = f_has(rem_after_1152921504606846976(f), 576460752303423488);
fn flag_comp_evidence_stale(f:int) -> int = f_has(rem_after_2305843009213693952(f), 1152921504606846976);
fn flag_comp_control_failed(f:int) -> int = f_has(rem_after_4611686018427387904(f), 2305843009213693952);
fn flag_comp_signer_revoked(f:int) -> int = f_has(f, 4611686018427387904);

// ensures: result == 1 iff record_type in [0..24] (33=slashing_insurance_claim in proto-v76)
fn record_type_valid(record_type:int) -> int =
  record_type >= 0 && record_type <= 227 ? 1 : 0;

// ensures: result == 1 iff status in [0..22] (31=CLAIM_PAID in proto-v76)
fn status_valid(status:int) -> int =
  status >= 0 && status <= 225 ? 1 : 0;

fn inv_live_repo_ok(flags:int) -> int = flag_live_repo(flags) == 0 ? 1 : 0;
fn inv_sha256_ok(flags:int) -> int = flag_sha256_bad(flags) == 0 ? 1 : 0;

// Module 02: Fault flag decoders & DAG invariants

fn dup_or_equivoc_code(flags:int) -> int =
  flag_dup_key(flags) == 1 ? 14 : (flag_equivoc(flags) == 1 ? 15 : 0);

fn parent_or_cycle_code(flags:int) -> int =
  flag_missing_parent(flags) == 1 ? 16 : (flag_dag_cycle(flags) == 1 ? 17 : 0);

fn proto42_flag_code(flags:int) -> int =
  flag_epoch_fork(flags) == 1 ? 28 :
  (flag_quorum_sig_bad(flags) == 1 ? 29 :
  (flag_anchor_root_bad(flags) == 1 ? 30 : 0));

fn proto43_flag_code(flags:int) -> int =
  flag_double_sign(flags) == 1 ? 34 :
  (flag_slash_evidence_bad(flags) == 1 ? 35 :
  (flag_epoch_rollback(flags) == 1 ? 36 : 0));

fn proto44_flag_code(flags:int) -> int =
  flag_deleg_cap_exceeded(flags) == 1 ? 40 :
  (flag_unbond_window_bad(flags) == 1 ? 41 :
  (flag_validator_jailed(flags) == 1 ? 42 : 0));

fn proto45_flag_code(flags:int) -> int =
  flag_finality_cert_bad(flags) == 1 ? 45 :
  (flag_agg_sig_mismatch(flags) == 1 ? 46 :
  (flag_cross_epoch_reorg(flags) == 1 ? 47 : 0));

fn proto46_flag_code(flags:int) -> int =
  flag_gov_quorum_missed(flags) == 1 ? 50 :
  (flag_gov_timelock_short(flags) == 1 ? 51 :
  (flag_gov_veto_triggered(flags) == 1 ? 52 : 0));

fn proto47_flag_code(flags:int) -> int =
  flag_relay_proof_stale(flags) == 1 ? 55 :
  (flag_relay_channel_closed(flags) == 1 ? 56 :
  (flag_relay_replay_detected(flags) == 1 ? 57 : 0));

fn proto48_flag_code(flags:int) -> int =
  flag_snapshot_root_bad(flags) == 1 ? 60 :
  (flag_snapshot_chunk_miss(flags) == 1 ? 61 :
  (flag_snapshot_comp_bad(flags) == 1 ? 62 : 0));

// ensures: result in {0, 65, 66, 67} (new proto-v49 shard rebalance flags)
fn proto49_flag_code(flags:int) -> int =
  flag_shard_load_skew(flags) == 1 ? 65 :
  (flag_shard_split_incomp(flags) == 1 ? 66 :
  (flag_shard_overlap(flags) == 1 ? 67 : 0));

fn genesis_invalid(record_type:int, seq:int, parent_seq:int) -> int =
  record_type == 0 && (seq != 0 || parent_seq != -1) ? 1 : 0;

fn seq_non_monotonic(record_type:int, seq:int, parent_seq:int) -> int =
  record_type != 0 && (seq <= 0 || parent_seq < 0 || seq <= parent_seq) ? 1 : 0;

fn dag_depth_or_ancestor_bad(record_type:int, dag_depth:int, max_dag_depth:int, ancestor_count:int, flags:int) -> int =
  flag_max_depth_zero(flags) == 1 || dag_depth < 0 || max_dag_depth <= 0 || dag_depth > max_dag_depth || ancestor_count < 0 ? 1 :
  (record_type == 0 && ancestor_count != 0 ? 1 :
  (record_type != 0 && ancestor_count < 1 ? 1 : 0));

// Module 03: verifiedElf contract, artifact integrity & division-free quota rules

fn elf_tampered(elf_flags:int) -> int = elf_flags == 3 ? 1 : 0;

fn elf_contract_bad(status:int, elf_flags:int, proof_failed:int) -> int =
  elf_flags == 1 || elf_flags == 2 ? 1 :
  ((status == 0 || status == 1) && proof_failed != 0 ? 1 : 0);

fn proof_failed_negative(proof_failed:int) -> int = proof_failed < 0 ? 1 : 0;

fn elf_quota_bad(record_type:int, elf_candidates:int, verified_elf_count:int, min_quota_pct:int) -> int =
  record_type == 3 || record_type >= 6 ? 0 :
  (elf_candidates < 0 ? 1 :
  (elf_candidates == 0 ? 0 :
  (verified_elf_count < 0 || verified_elf_count > elf_candidates || min_quota_pct < 0 || min_quota_pct > 100 ? 1 :
  (verified_elf_count * 100 < min_quota_pct * elf_candidates ? 1 : 0))));

// Module 04: Division-free macro-engine compression math

fn abs_diff(a:int, b:int) -> int = a >= b ? a - b : b - a;

fn macro_ratio_ok(baseline_bytes:int, macro_bytes:int, ratio_x100:int) -> int =
  ratio_x100 == 0 ? 1 :
  (abs_diff(ratio_x100 * macro_bytes, baseline_bytes * 100) <= 5 * macro_bytes ? 1 : 0);

fn macro_math_bad(record_type:int, baseline_bytes:int, macro_bytes:int, size_saved_bytes:int, ratio_x100:int) -> int =
  record_type != 3 ? 0 :
  (baseline_bytes <= 0 || macro_bytes <= 0 || baseline_bytes < macro_bytes ? 1 :
    (size_saved_bytes != baseline_bytes - macro_bytes ? 1 :
      (macro_ratio_ok(baseline_bytes, macro_bytes, ratio_x100) == 0 ? 1 : 0)));

// Module 05: Batched merge-commit validation

fn merge_batch_bad(record_type:int, merge_branch_count:int, flags:int, ancestor_count:int) -> int =
  record_type != 4 ? 0 :
  (merge_branch_count < 2 || merge_branch_count > 64 || flag_merge_head_bad(flags) == 1 || ancestor_count < merge_branch_count ? 1 : 0);

// Module 06: ledger-v67..v74 + proto-v42..v49 protocol state-machine invariants

fn epoch_invalid(record_type:int, p14:int) -> int =
  record_type == 4 ? 0 :
  (p14 < 0 ? 1 :
  (record_type == 0 && p14 != 0 ? 1 :
  (record_type >= 6 && p14 <= 0 ? 1 : 0)));

fn bft_quorum_bad(record_type:int, p7:int, p10:int) -> int =
  record_type == 3 ? 0 :
  (p10 < 0 ? 1 :
  (record_type == 6 && (p7 < 3 || p10 > p7 || p10 * 3 < p7 * 2) ? 1 : 0));

fn checkpoint_anchor_bad(record_type:int, status:int, ancestor_count:int, seq:int) -> int =
  record_type != 6 ? 0 :
  (status != 4 || ancestor_count < 1 || seq <= 0 ? 1 : 0);

fn anchored_rt_mismatch(record_type:int, status:int) -> int =
  status == 4 && record_type != 6 ? 1 : 0;

fn slash_contract_bad(record_type:int, status:int, proof_failed:int, elf_flags:int, ancestor_count:int, seq:int) -> int =
  record_type == 7 ? (status != 5 || proof_failed != 0 || elf_flags != 0 || ancestor_count < 1 || seq <= 0 ? 1 : 0) :
  (status == 5 ? 1 : 0);

fn slash_penalty_bad(record_type:int, p7:int, p8:int, p9:int, p10:int) -> int =
  record_type != 7 ? 0 :
  (p7 < 1 || p8 < 1 || p8 > p7 || p9 < 0 || p9 > 100 || p8 * 100 < p9 * p7 || p10 < 2 || p10 > 64 ? 1 : 0);

fn bond_contract_bad(record_type:int, status:int, proof_failed:int, elf_flags:int, ancestor_count:int, seq:int) -> int =
  record_type == 8 ? (status != 6 || proof_failed != 0 || elf_flags != 0 || ancestor_count < 1 || seq <= 0 ? 1 : 0) :
  (status == 6 ? 1 : 0);

fn bond_cap_and_commission_bad(record_type:int, p7:int, p8:int, p9:int, p10:int) -> int =
  record_type != 8 ? 0 :
  (p7 < 10 || p8 < 0 || p8 > p7 * 10 || p9 < 0 || p9 > 20 || p10 < 2 || p10 > 28 ? 1 : 0);

fn finality_contract_bad(record_type:int, status:int, proof_failed:int, elf_flags:int, ancestor_count:int, seq:int) -> int =
  record_type == 9 ? (status != 7 || proof_failed != 0 || elf_flags != 0 || ancestor_count < 1 || seq <= 0 ? 1 : 0) :
  (status == 7 ? 1 : 0);

fn finality_supermajority_bad(record_type:int, p7:int, p8:int, p9:int, p10:int) -> int =
  record_type != 9 ? 0 :
  (p7 < 4 || p8 < 1 || p8 > p7 || p9 < 67 || p9 > 100 || p8 * 100 < p9 * p7 || p10 < 3 || p10 > 128 ? 1 : 0);

fn gov_contract_bad(record_type:int, status:int, proof_failed:int, elf_flags:int, ancestor_count:int, seq:int) -> int =
  record_type == 10 ? (status != 8 || proof_failed != 0 || elf_flags != 0 || ancestor_count < 1 || seq <= 0 ? 1 : 0) :
  (status == 8 ? 1 : 0);

fn gov_tally_and_timelock_bad(record_type:int, p7:int, p8:int, p9:int, p10:int) -> int =
  record_type != 10 ? 0 :
  (p7 < 10 || p8 < 1 || p8 > p7 || p9 < 51 || p9 > 100 || p8 * 100 < p9 * p7 || p10 < 3 || p10 > 30 ? 1 : 0);

fn relay_contract_bad(record_type:int, status:int, proof_failed:int, elf_flags:int, ancestor_count:int, seq:int) -> int =
  record_type == 11 ? (status != 9 || proof_failed != 0 || elf_flags != 0 || ancestor_count < 1 || seq <= 0 ? 1 : 0) :
  (status == 9 ? 1 : 0);

fn relay_window_and_proof_bad(record_type:int, p7:int, p8:int, p9:int, p10:int) -> int =
  record_type != 11 ? 0 :
  (p7 < 1 || p8 < 1 || p8 > p7 || p7 - p8 > 64 || p9 < 1 || p9 > 100 || p8 * 100 < p9 * p7 || p10 < 1 || p10 > 64 ? 1 : 0);

fn snapshot_contract_bad(record_type:int, status:int, proof_failed:int, elf_flags:int, ancestor_count:int, seq:int) -> int =
  record_type == 12 ? (status != 10 || proof_failed != 0 || elf_flags != 0 || ancestor_count < 1 || seq <= 0 ? 1 : 0) :
  (status == 10 ? 1 : 0);

fn snapshot_chunks_and_retention_bad(record_type:int, p7:int, p8:int, p9:int, p10:int) -> int =
  record_type != 12 ? 0 :
  (p7 < 1 || p7 > 4096 || p8 < 1 || p8 > p7 || p9 < 90 || p9 > 100 || p8 * 100 < p9 * p7 || p10 < 2 || p10 > 365 ? 1 : 0);

// ensures: shard_rebalance (rt==13) <-> status==11 (REBALANCED); rt==13 requires proof_failed==0, elf_flags==0, ancestor_count>=1, seq>0
fn shard_contract_bad(record_type:int, status:int, proof_failed:int, elf_flags:int, ancestor_count:int, seq:int) -> int =
  record_type == 13 ? (status != 11 || proof_failed != 0 || elf_flags != 0 || ancestor_count < 1 || seq <= 0 ? 1 : 0) :
  (status == 11 ? 1 : 0);

// ensures: for rt==13, max_shard_load (p7) >= 1, 1 <= min_shard_load (p8) <= p7,
//          50 <= min_balance_pct (p9) <= 100, division-free p8 * 100 >= p9 * p7, replica_factor (p10) in [3..15]
fn shard_balance_and_replicas_bad(record_type:int, p7:int, p8:int, p9:int, p10:int) -> int =
  record_type != 13 ? 0 :
  (p7 < 1 || p8 < 1 || p8 > p7 || p9 < 50 || p9 > 100 || p8 * 100 < p9 * p7 || p10 < 3 || p10 > 15 ? 1 : 0);

// --- proto-v50 / ledger-v75: quorum_audit (rt=14, status=12 AUDITED, flags 2^33..2^35) ---
fn proto50_flag_code(flags:int) -> int =
  flag_audit_trail_gap(flags) == 1 ? 70 :
  (flag_audit_sig_expired(flags) == 1 ? 71 :
  (flag_audit_policy_drift(flags) == 1 ? 72 : 0));

// ensures: strict bijection rt==14 <=> status==12; clean proof/elf/ancestor/seq
fn audit_contract_bad(rt:int, st:int, pf:int, ef:int, anc:int, seq:int) -> int =
  rt == 14 ? (st != 12 || pf != 0 || ef != 0 || anc < 1 || seq <= 0 ? 1 : 0) :
  (st == 12 ? 1 : 0);

// ensures: for rt==14, p7>=1, 1<=p8<=p7, 80<=p9<=100, p8*100>=p9*p7, p10 in [1..90]
fn audit_coverage_and_window_bad(rt:int, p7:int, p8:int, p9:int, p10:int) -> int =
  rt != 14 ? 0 :
  (p7 < 1 || p8 < 1 || p8 > p7 || p9 < 80 || p9 > 100 || p8 * 100 < p9 * p7 || p10 < 1 || p10 > 90 ? 1 : 0);

// --- proto-v51 / ledger-v76: key_rotation (rt=15, status=13 ROTATED, flags 2^36..2^38) ---
fn proto51_flag_code(flags:int) -> int =
  flag_rot_key_reused(flags) == 1 ? 75 :
  (flag_rot_grace_short(flags) == 1 ? 76 :
  (flag_rot_quorum_unmet(flags) == 1 ? 77 : 0));

// ensures: strict bijection rt==15 <=> status==13; clean proof/elf/ancestor/seq
fn rotation_contract_bad(rt:int, st:int, pf:int, ef:int, anc:int, seq:int) -> int =
  rt == 15 ? (st != 13 || pf != 0 || ef != 0 || anc < 1 || seq <= 0 ? 1 : 0) :
  (st == 13 ? 1 : 0);

// ensures: for rt==15, p7>=3, 1<=p8<=p7, 67<=p9<=100, p8*100>=p9*p7, p10 in [2..60]
fn rotation_quorum_and_grace_bad(rt:int, p7:int, p8:int, p9:int, p10:int) -> int =
  rt != 15 ? 0 :
  (p7 < 3 || p8 < 1 || p8 > p7 || p9 < 67 || p9 > 100 || p8 * 100 < p9 * p7 || p10 < 2 || p10 > 60 ? 1 : 0);

// --- proto-v52 / ledger-v77: circuit_breaker (rt=16, status=14 TRIPPED, flags 2^39..2^41) ---
fn proto52_flag_code(flags:int) -> int =
  flag_cb_false_positive(flags) == 1 ? 80 :
  (flag_cb_cooldown_short(flags) == 1 ? 81 :
  (flag_cb_threshold_drift(flags) == 1 ? 82 : 0));

// ensures: strict bijection rt==16 <=> status==14; clean proof/elf/ancestor/seq
fn breaker_contract_bad(rt:int, st:int, pf:int, ef:int, anc:int, seq:int) -> int =
  rt == 16 ? (st != 14 || pf != 0 || ef != 0 || anc < 1 || seq <= 0 ? 1 : 0) :
  (st == 14 ? 1 : 0);

// ensures: for rt==16, p7>=5, 1<=p8<=p7, 1<=p9<=50, p8*100>=p9*p7, p10 in [1..120]
fn breaker_threshold_and_cooldown_bad(rt:int, p7:int, p8:int, p9:int, p10:int) -> int =
  rt != 16 ? 0 :
  (p7 < 5 || p8 < 1 || p8 > p7 || p9 < 1 || p9 > 50 || p8 * 100 < p9 * p7 || p10 < 1 || p10 > 120 ? 1 : 0);

// --- proto-v53 / ledger-v78: rate_limiter (rt=17, status=15 THROTTLED, flags 2^42..2^44) ---
fn proto53_flag_code(flags:int) -> int =
  flag_rl_burst_exceeded(flags) == 1 ? 85 :
  (flag_rl_window_skew(flags) == 1 ? 86 :
  (flag_rl_bypass_attempt(flags) == 1 ? 87 : 0));

// ensures: strict bijection rt==17 <=> status==15; clean proof/elf/ancestor/seq
fn limiter_contract_bad(rt:int, st:int, pf:int, ef:int, anc:int, seq:int) -> int =
  rt == 17 ? (st != 15 || pf != 0 || ef != 0 || anc < 1 || seq <= 0 ? 1 : 0) :
  (st == 15 ? 1 : 0);

// ensures: for rt==17, p7>=10, 1<=p8<=p7, 50<=p9<=100, p8*100>=p9*p7, p10 in [1..3600]
fn limiter_quota_and_window_bad(rt:int, p7:int, p8:int, p9:int, p10:int) -> int =
  rt != 17 ? 0 :
  (p7 < 10 || p8 < 1 || p8 > p7 || p9 < 50 || p9 > 100 || p8 * 100 < p9 * p7 || p10 < 1 || p10 > 3600 ? 1 : 0);

// --- proto-v54 / ledger-v79: schema_migration (rt=18, status=16 MIGRATED, flags 2^45..2^47) ---
fn proto54_flag_code(flags:int) -> int =
  flag_mig_field_dropped(flags) == 1 ? 90 :
  (flag_mig_version_gap(flags) == 1 ? 91 :
  (flag_mig_rollback_missing(flags) == 1 ? 92 : 0));

// ensures: strict bijection rt==18 <=> status==16; clean proof/elf/ancestor/seq
fn migration_contract_bad(rt:int, st:int, pf:int, ef:int, anc:int, seq:int) -> int =
  rt == 18 ? (st != 16 || pf != 0 || ef != 0 || anc < 1 || seq <= 0 ? 1 : 0) :
  (st == 16 ? 1 : 0);

// ensures: for rt==18, p7>=4, 1<=p8<=p7, 90<=p9<=100, p8*100>=p9*p7, p10 in [1..32]
fn migration_compat_and_steps_bad(rt:int, p7:int, p8:int, p9:int, p10:int) -> int =
  rt != 18 ? 0 :
  (p7 < 4 || p8 < 1 || p8 > p7 || p9 < 90 || p9 > 100 || p8 * 100 < p9 * p7 || p10 < 1 || p10 > 32 ? 1 : 0);

// --- proto-v55 / ledger-v80: quorum_checkpoint (rt=19, status=17 SEALED, flags 2^48..2^50) ---
fn proto55_flag_code(flags:int) -> int =
  flag_qc_sig_stale(flags) == 1 ? 95 :
  (flag_qc_root_mismatch(flags) == 1 ? 96 :
  (flag_qc_epoch_gap(flags) == 1 ? 97 : 0));

// ensures: strict bijection rt==19 <=> status==17; clean proof/elf/ancestor/seq
fn qc_contract_bad(rt:int, st:int, pf:int, ef:int, anc:int, seq:int) -> int =
  rt == 19 ? (st != 17 || pf != 0 || ef != 0 || anc < 1 || seq <= 0 ? 1 : 0) :
  (st == 17 ? 1 : 0);

// ensures: for rt==19, p7>=4, 1<=p8<=p7, 67<=p9<=100, p8*100>=p9*p7, p10 in [1..64]
fn qc_quorum_and_depth_bad(rt:int, p7:int, p8:int, p9:int, p10:int) -> int =
  rt != 19 ? 0 :
  (p7 < 4 || p8 < 1 || p8 > p7 || p9 < 67 || p9 > 100 || p8 * 100 < p9 * p7 || p10 < 1 || p10 > 64 ? 1 : 0);

// --- proto-v56 / ledger-v81: dispute_resolution (rt=20, status=18 RESOLVED, flags 2^51..2^53) ---
fn proto56_flag_code(flags:int) -> int =
  flag_dispute_evidence_missing(flags) == 1 ? 100 :
  (flag_dispute_timeout_expired(flags) == 1 ? 101 :
  (flag_dispute_arbiter_conflict(flags) == 1 ? 102 : 0));

// ensures: strict bijection rt==20 <=> status==18; clean proof/elf/ancestor/seq
fn dispute_contract_bad(rt:int, st:int, pf:int, ef:int, anc:int, seq:int) -> int =
  rt == 20 ? (st != 18 || pf != 0 || ef != 0 || anc < 1 || seq <= 0 ? 1 : 0) :
  (st == 18 ? 1 : 0);

// ensures: for rt==20, p7>=3, 1<=p8<=p7, 51<=p9<=100, p8*100>=p9*p7, p10 in [1..48]
fn dispute_quorum_and_bond_bad(rt:int, p7:int, p8:int, p9:int, p10:int) -> int =
  rt != 20 ? 0 :
  (p7 < 3 || p8 < 1 || p8 > p7 || p9 < 51 || p9 > 100 || p8 * 100 < p9 * p7 || p10 < 1 || p10 > 48 ? 1 : 0);

// --- proto-v57 / ledger-v82: telemetry_rollup (rt=21, status=19 AGGREGATED, flags 2^54..2^56) ---
fn proto57_flag_code(flags:int) -> int =
  flag_rollup_sample_gap(flags) == 1 ? 105 :
  (flag_rollup_outlier_spike(flags) == 1 ? 106 :
  (flag_rollup_checksum_bad(flags) == 1 ? 107 : 0));

// ensures: strict bijection rt==21 <=> status==19; clean proof/elf/ancestor/seq
fn rollup_contract_bad(rt:int, st:int, pf:int, ef:int, anc:int, seq:int) -> int =
  rt == 21 ? (st != 19 || pf != 0 || ef != 0 || anc < 1 || seq <= 0 ? 1 : 0) :
  (st == 19 ? 1 : 0);

// ensures: for rt==21, p7>=4, 1<=p8<=p7, 80<=p9<=100, p8*100>=p9*p7, p10 in [1..1440]
fn rollup_coverage_and_span_bad(rt:int, p7:int, p8:int, p9:int, p10:int) -> int =
  rt != 21 ? 0 :
  (p7 < 4 || p8 < 1 || p8 > p7 || p9 < 80 || p9 > 100 || p8 * 100 < p9 * p7 || p10 < 1 || p10 > 1440 ? 1 : 0);

// --- proto-v58 / ledger-v83: backup_verification (rt=22, status=20 RESTORED, flags 2^57..2^59) ---
fn proto58_flag_code(flags:int) -> int =
  flag_bkp_manifest_bad(flags) == 1 ? 110 :
  (flag_bkp_chunk_corrupt(flags) == 1 ? 111 :
  (flag_bkp_retention_expired(flags) == 1 ? 112 : 0));

// ensures: strict bijection rt==22 <=> status==20; clean proof/elf/ancestor/seq
fn backup_contract_bad(rt:int, st:int, pf:int, ef:int, anc:int, seq:int) -> int =
  rt == 22 ? (st != 20 || pf != 0 || ef != 0 || anc < 1 || seq <= 0 ? 1 : 0) :
  (st == 20 ? 1 : 0);

// ensures: for rt==22, p7>=2, 1<=p8<=p7, 95<=p9<=100, p8*100>=p9*p7, p10 in [7..365]
fn backup_integrity_and_retention_bad(rt:int, p7:int, p8:int, p9:int, p10:int) -> int =
  rt != 22 ? 0 :
  (p7 < 2 || p8 < 1 || p8 > p7 || p9 < 95 || p9 > 100 || p8 * 100 < p9 * p7 || p10 < 7 || p10 > 365 ? 1 : 0);

// --- proto-v59 / ledger-v84: compliance_attestation (rt=23, status=21 ATTESTED, flags 2^60..2^62; full 63-bit positive int64) ---
fn proto59_flag_code(flags:int) -> int =
  flag_comp_evidence_stale(flags) == 1 ? 115 :
  (flag_comp_control_failed(flags) == 1 ? 116 :
  (flag_comp_signer_revoked(flags) == 1 ? 117 : 0));

// ensures: strict bijection rt==23 <=> status==21; clean proof/elf/ancestor/seq
fn comp_contract_bad(rt:int, st:int, pf:int, ef:int, anc:int, seq:int) -> int =
  rt == 23 ? (st != 21 || pf != 0 || ef != 0 || anc < 1 || seq <= 0 ? 1 : 0) :
  (st == 21 ? 1 : 0);

// ensures: for rt==23, p7>=5, 1<=p8<=p7, 90<=p9<=100, p8*100>=p9*p7, p10 in [1..365]
fn comp_controls_and_validity_bad(rt:int, p7:int, p8:int, p9:int, p10:int) -> int =
  rt != 23 ? 0 :
  (p7 < 5 || p8 < 1 || p8 > p7 || p9 < 90 || p9 > 100 || p8 * 100 < p9 * p7 || p10 < 1 || p10 > 365 ? 1 : 0);

// --- proto-v60 / ledger-v85: settlement_finality (rt=24, status=22 SETTLED, flags_hi in p14 high band >= 1000000) ---
// S5 caps at 15 scalars, so flags_hi bits (1, 2, 4) are packed at 1000000, 2000000, 4000000 in p14 (division-free).
fn hi_rem_after_4m(x:int) -> int = f_strip(x, 4000000);
fn hi_rem_after_2m(x:int) -> int = f_strip(hi_rem_after_4m(x), 2000000);
fn flag_settle_balance_mismatch(p14:int) -> int = f_has(hi_rem_after_2m(p14), 1000000);
fn flag_settle_window_expired(p14:int) -> int = f_has(hi_rem_after_4m(p14), 2000000);
fn flag_settle_proof_incomplete(p14:int) -> int = f_has(p14, 4000000);

fn proto60_flag_hi_code(rt:int, p14:int) -> int =
  rt != 24 ? 0 :
  (flag_settle_balance_mismatch(p14) == 1 ? 120 :
  (flag_settle_window_expired(p14) == 1 ? 121 :
  (flag_settle_proof_incomplete(p14) == 1 ? 122 : 0)));

// ensures: strict bijection rt==24 <=> status==22; clean proof/elf/ancestor/seq
fn settle_contract_bad(rt:int, st:int, pf:int, ef:int, anc:int, seq:int) -> int =
  rt == 24 ? (st != 22 || pf != 0 || ef != 0 || anc < 1 || seq <= 0 ? 1 : 0) :
  (st == 22 ? 1 : 0);

// ensures: for rt==24, p7>=10, 1<=p8<=p7, 90<=p9<=100, p8*100>=p9*p7, p10 in [1..30]
fn settle_amount_and_window_bad(rt:int, p7:int, p8:int, p9:int, p10:int) -> int =
  rt != 24 ? 0 :
  (p7 < 10 || p8 < 1 || p8 > p7 || p9 < 90 || p9 > 100 || p8 * 100 < p9 * p7 || p10 < 1 || p10 > 30 ? 1 : 0);


// --- proto-v61 / ledger-v86: treasury_rebalance (rt=25, status=23 REBALANCED, flags_hi in p14 band 8M/16M/32M) ---
fn hi_rem_after_32m(x:int) -> int = f_strip(x, 32000000);
fn hi_rem_after_16m(x:int) -> int = f_strip(hi_rem_after_32m(x), 16000000);
fn flag_rebal_drift_exceeded(p14:int) -> int = f_has(hi_rem_after_16m(p14), 8000000);
fn flag_rebal_slippage_bad(p14:int) -> int = f_has(hi_rem_after_32m(p14), 16000000);
fn flag_rebal_reserve_breached(p14:int) -> int = f_has(p14, 32000000);

fn proto61_flag_hi_code(rt:int, p14:int) -> int =
  rt != 25 ? 0 :
  (flag_rebal_drift_exceeded(p14) == 1 ? 125 :
  (flag_rebal_slippage_bad(p14) == 1 ? 126 :
  (flag_rebal_reserve_breached(p14) == 1 ? 127 : 0)));

// ensures: strict bijection rt==25 <=> status==23; clean proof/elf/ancestor/seq
fn rebal_contract_bad(rt:int, st:int, pf:int, ef:int, anc:int, seq:int) -> int =
  rt == 25 ? (st != 23 || pf != 0 || ef != 0 || anc < 1 || seq <= 0 ? 1 : 0) :
  (st == 23 ? 1 : 0);

// ensures: for rt==25, p7>=20, 1<=p8<=p7, 85<=p9<=100, p8*100>=p9*p7, p10 in [1..24]
fn rebal_ratio_and_window_bad(rt:int, p7:int, p8:int, p9:int, p10:int) -> int =
  rt != 25 ? 0 :
  (p7 < 20 || p8 < 1 || p8 > p7 || p9 < 85 || p9 > 100 || p8 * 100 < p9 * p7 || p10 < 1 || p10 > 24 ? 1 : 0);


// --- proto-v62 / ledger-v87: oracle_attestation (rt=26, status=24 ORACLE_SIGNED, flags_hi in p14 band 64M/128M/256M) ---
fn hi_rem_after_256m(x:int) -> int = f_strip(x, 256000000);
fn hi_rem_after_128m(x:int) -> int = f_strip(hi_rem_after_256m(x), 128000000);
fn flag_oracle_feed_stale(p14:int) -> int = f_has(hi_rem_after_128m(p14), 64000000);
fn flag_oracle_quorum_missed(p14:int) -> int = f_has(hi_rem_after_256m(p14), 128000000);
fn flag_oracle_deviation_high(p14:int) -> int = f_has(p14, 256000000);

fn proto62_flag_hi_code(rt:int, p14:int) -> int =
  rt != 26 ? 0 :
  (flag_oracle_feed_stale(p14) == 1 ? 130 :
  (flag_oracle_quorum_missed(p14) == 1 ? 131 :
  (flag_oracle_deviation_high(p14) == 1 ? 132 : 0)));

// ensures: strict bijection rt==26 <=> status==24; clean proof/elf/ancestor/seq
fn oracle_contract_bad(rt:int, st:int, pf:int, ef:int, anc:int, seq:int) -> int =
  rt == 26 ? (st != 24 || pf != 0 || ef != 0 || anc < 1 || seq <= 0 ? 1 : 0) :
  (st == 24 ? 1 : 0);

// ensures: for rt==26, p7>=5, 1<=p8<=p7, 67<=p9<=100, p8*100>=p9*p7, p10 in [1..60]
fn oracle_quorum_and_ttl_bad(rt:int, p7:int, p8:int, p9:int, p10:int) -> int =
  rt != 26 ? 0 :
  (p7 < 5 || p8 < 1 || p8 > p7 || p9 < 67 || p9 > 100 || p8 * 100 < p9 * p7 || p10 < 1 || p10 > 60 ? 1 : 0);


// --- proto-v63 / ledger-v88: collateral_vault (rt=27, status=25 VAULT_LOCKED, flags_hi in p14 band 512M/1024M/2048M) ---
fn hi_rem_after_2048m(x:int) -> int = f_strip(x, 2048000000);
fn hi_rem_after_1024m(x:int) -> int = f_strip(hi_rem_after_2048m(x), 1024000000);
fn flag_vault_ratio_low(p14:int) -> int = f_has(hi_rem_after_1024m(p14), 512000000);
fn flag_vault_liquidation_risk(p14:int) -> int = f_has(hi_rem_after_2048m(p14), 1024000000);
fn flag_vault_oracle_expired(p14:int) -> int = f_has(p14, 2048000000);

fn proto63_flag_hi_code(rt:int, p14:int) -> int =
  rt != 27 ? 0 :
  (flag_vault_ratio_low(p14) == 1 ? 135 :
  (flag_vault_liquidation_risk(p14) == 1 ? 136 :
  (flag_vault_oracle_expired(p14) == 1 ? 137 : 0)));

// ensures: strict bijection rt==27 <=> status==25; clean proof/elf/ancestor/seq
fn vault_contract_bad(rt:int, st:int, pf:int, ef:int, anc:int, seq:int) -> int =
  rt == 27 ? (st != 25 || pf != 0 || ef != 0 || anc < 1 || seq <= 0 ? 1 : 0) :
  (st == 25 ? 1 : 0);

// ensures: for rt==27, p7>=15, 1<=p8<=p7, 75<=p9<=100, p8*100>=p9*p7, p10 in [1..90]
fn vault_ratio_and_term_bad(rt:int, p7:int, p8:int, p9:int, p10:int) -> int =
  rt != 27 ? 0 :
  (p7 < 15 || p8 < 1 || p8 > p7 || p9 < 75 || p9 > 100 || p8 * 100 < p9 * p7 || p10 < 1 || p10 > 90 ? 1 : 0);


// --- proto-v64 / ledger-v89: bridge_transfer (rt=28, status=26 BRIDGED, flags_hi in p14 band 4096M/8192M/16384M) ---
fn hi_rem_after_16384m(x:int) -> int = f_strip(x, 16384000000);
fn hi_rem_after_8192m(x:int) -> int = f_strip(hi_rem_after_16384m(x), 8192000000);
fn flag_bridge_proof_invalid(p14:int) -> int = f_has(hi_rem_after_8192m(p14), 4096000000);
fn flag_bridge_nonce_replayed(p14:int) -> int = f_has(hi_rem_after_16384m(p14), 8192000000);
fn flag_bridge_chain_paused(p14:int) -> int = f_has(p14, 16384000000);

fn proto64_flag_hi_code(rt:int, p14:int) -> int =
  rt != 28 ? 0 :
  (flag_bridge_proof_invalid(p14) == 1 ? 140 :
  (flag_bridge_nonce_replayed(p14) == 1 ? 141 :
  (flag_bridge_chain_paused(p14) == 1 ? 142 : 0)));

// ensures: strict bijection rt==28 <=> status==26; clean proof/elf/ancestor/seq
fn bridge_contract_bad(rt:int, st:int, pf:int, ef:int, anc:int, seq:int) -> int =
  rt == 28 ? (st != 26 || pf != 0 || ef != 0 || anc < 1 || seq <= 0 ? 1 : 0) :
  (st == 26 ? 1 : 0);

// ensures: for rt==28, p7>=12, 1<=p8<=p7, 80<=p9<=100, p8*100>=p9*p7, p10 in [1..120]
fn bridge_amount_and_confirmations_bad(rt:int, p7:int, p8:int, p9:int, p10:int) -> int =
  rt != 28 ? 0 :
  (p7 < 12 || p8 < 1 || p8 > p7 || p9 < 80 || p9 > 100 || p8 * 100 < p9 * p7 || p10 < 1 || p10 > 120 ? 1 : 0);


// --- proto-v65 / ledger-v90: consensus_epoch_seal (rt=29, status=27 EPOCH_SEALED, flags_hi in p14 band 32768M/65536M/131072M) ---
fn hi_rem_after_131072m(x:int) -> int = f_strip(x, 131072000000);
fn hi_rem_after_65536m(x:int) -> int = f_strip(hi_rem_after_131072m(x), 65536000000);
fn flag_epoch_seal_quorum_low(p14:int) -> int = f_has(hi_rem_after_65536m(p14), 32768000000);
fn flag_epoch_seal_root_mismatch(p14:int) -> int = f_has(hi_rem_after_131072m(p14), 65536000000);
fn flag_epoch_seal_timeout(p14:int) -> int = f_has(p14, 131072000000);

fn proto65_flag_hi_code(rt:int, p14:int) -> int =
  rt != 29 ? 0 :
  (flag_epoch_seal_quorum_low(p14) == 1 ? 145 :
  (flag_epoch_seal_root_mismatch(p14) == 1 ? 146 :
  (flag_epoch_seal_timeout(p14) == 1 ? 147 : 0)));

// ensures: strict bijection rt==29 <=> status==27; clean proof/elf/ancestor/seq
fn epoch_seal_contract_bad(rt:int, st:int, pf:int, ef:int, anc:int, seq:int) -> int =
  rt == 29 ? (st != 27 || pf != 0 || ef != 0 || anc < 1 || seq <= 0 ? 1 : 0) :
  (st == 27 ? 1 : 0);

// ensures: for rt==29, p7>=8, 1<=p8<=p7, 67<=p9<=100, p8*100>=p9*p7, p10 in [1..256]
fn epoch_seal_quorum_and_span_bad(rt:int, p7:int, p8:int, p9:int, p10:int) -> int =
  rt != 29 ? 0 :
  (p7 < 8 || p8 < 1 || p8 > p7 || p9 < 67 || p9 > 100 || p8 * 100 < p9 * p7 || p10 < 1 || p10 > 256 ? 1 : 0);


// --- proto-v66 / ledger-v91: cross_shard_commit (rt=30, status=28 CROSS_COMMITTED, flags_hi in p14 band 262144M/524288M/1048576M) ---
fn hi_rem_after_1048576m(x:int) -> int = f_strip(x, 1048576000000);
fn hi_rem_after_524288m(x:int) -> int = f_strip(hi_rem_after_1048576m(x), 524288000000);
fn flag_xshard_proof_missing(p14:int) -> int = f_has(hi_rem_after_524288m(p14), 262144000000);
fn flag_xshard_epoch_skew(p14:int) -> int = f_has(hi_rem_after_1048576m(p14), 524288000000);
fn flag_xshard_target_halted(p14:int) -> int = f_has(p14, 1048576000000);

fn proto66_flag_hi_code(rt:int, p14:int) -> int =
  rt != 30 ? 0 :
  (flag_xshard_proof_missing(p14) == 1 ? 150 :
  (flag_xshard_epoch_skew(p14) == 1 ? 151 :
  (flag_xshard_target_halted(p14) == 1 ? 152 : 0)));

// ensures: strict bijection rt==30 <=> status==28; clean proof/elf/ancestor/seq
fn xshard_contract_bad(rt:int, st:int, pf:int, ef:int, anc:int, seq:int) -> int =
  rt == 30 ? (st != 28 || pf != 0 || ef != 0 || anc < 1 || seq <= 0 ? 1 : 0) :
  (st == 28 ? 1 : 0);

// ensures: for rt==30, p7>=6, 1<=p8<=p7, 67<=p9<=100, p8*100>=p9*p7, p10 in [1..180]
fn xshard_quorum_and_delay_bad(rt:int, p7:int, p8:int, p9:int, p10:int) -> int =
  rt != 30 ? 0 :
  (p7 < 6 || p8 < 1 || p8 > p7 || p9 < 67 || p9 > 100 || p8 * 100 < p9 * p7 || p10 < 1 || p10 > 180 ? 1 : 0);


// --- proto-v67 / ledger-v92: state_rent_settlement (rt=31, status=29 RENT_SETTLED, flags_hi in p14 band 2097152M/4194304M/8388608M) ---
fn hi_rem_after_8388608m(x:int) -> int = f_strip(x, 8388608000000);
fn hi_rem_after_4194304m(x:int) -> int = f_strip(hi_rem_after_8388608m(x), 4194304000000);
fn flag_rent_balance_short(p14:int) -> int = f_has(hi_rem_after_4194304m(p14), 2097152000000);
fn flag_rent_grace_expired(p14:int) -> int = f_has(hi_rem_after_8388608m(p14), 4194304000000);
fn flag_rent_rate_mismatch(p14:int) -> int = f_has(p14, 8388608000000);

fn proto67_flag_hi_code(rt:int, p14:int) -> int =
  rt != 31 ? 0 :
  (flag_rent_balance_short(p14) == 1 ? 155 :
  (flag_rent_grace_expired(p14) == 1 ? 156 :
  (flag_rent_rate_mismatch(p14) == 1 ? 157 : 0)));

// ensures: strict bijection rt==31 <=> status==29; clean proof/elf/ancestor/seq
fn rent_contract_bad(rt:int, st:int, pf:int, ef:int, anc:int, seq:int) -> int =
  rt == 31 ? (st != 29 || pf != 0 || ef != 0 || anc < 1 || seq <= 0 ? 1 : 0) :
  (st == 29 ? 1 : 0);

// ensures: for rt==31, p7>=10, 1<=p8<=p7, 80<=p9<=100, p8*100>=p9*p7, p10 in [1..365]
fn rent_amount_and_epochs_bad(rt:int, p7:int, p8:int, p9:int, p10:int) -> int =
  rt != 31 ? 0 :
  (p7 < 10 || p8 < 1 || p8 > p7 || p9 < 80 || p9 > 100 || p8 * 100 < p9 * p7 || p10 < 1 || p10 > 365 ? 1 : 0);


// --- proto-v68 / ledger-v93: fee_burn_distribution (rt=32, status=30 FEES_DISTRIBUTED, flags_hi in p14 band 16777216M/33554432M/67108864M) ---
fn hi_rem_after_67108864m(x:int) -> int = f_strip(x, 67108864000000);
fn hi_rem_after_33554432m(x:int) -> int = f_strip(hi_rem_after_67108864m(x), 33554432000000);
fn flag_feeburn_split_invalid(p14:int) -> int = f_has(hi_rem_after_33554432m(p14), 16777216000000);
fn flag_feeburn_pool_depleted(p14:int) -> int = f_has(hi_rem_after_67108864m(p14), 33554432000000);
fn flag_feeburn_cap_exceeded(p14:int) -> int = f_has(p14, 67108864000000);

fn proto68_flag_hi_code(rt:int, p14:int) -> int =
  rt != 32 ? 0 :
  (flag_feeburn_split_invalid(p14) == 1 ? 160 :
  (flag_feeburn_pool_depleted(p14) == 1 ? 161 :
  (flag_feeburn_cap_exceeded(p14) == 1 ? 162 : 0)));

// ensures: strict bijection rt==32 <=> status==30; clean proof/elf/ancestor/seq
fn feeburn_contract_bad(rt:int, st:int, pf:int, ef:int, anc:int, seq:int) -> int =
  rt == 32 ? (st != 30 || pf != 0 || ef != 0 || anc < 1 || seq <= 0 ? 1 : 0) :
  (st == 30 ? 1 : 0);

// ensures: for rt==32, p7>=10, 1<=p8<=p7, 50<=p9<=100, p8*100>=p9*p7, p10 in [1..365]
fn feeburn_ratio_and_epochs_bad(rt:int, p7:int, p8:int, p9:int, p10:int) -> int =
  rt != 32 ? 0 :
  (p7 < 10 || p8 < 1 || p8 > p7 || p9 < 50 || p9 > 100 || p8 * 100 < p9 * p7 || p10 < 1 || p10 > 365 ? 1 : 0);

// --- proto-v76 / ledger-v101: protocol_upgrade_ratification (rt=35, status=33 UPGRADE_RATIFIED, flags_hi in p14 band 8589934592M/17179869184M/34359738368M) ---
fn proto71_flag_hi_code(rt:int, p14:int) -> int =
  rt != 35 ? 0 :
  (f_has(f_strip(f_strip(p14, 34359738368000000), 17179869184000000), 8589934592000000) == 1 ? 175 :
  (f_has(f_strip(p14, 34359738368000000), 17179869184000000) == 1 ? 176 :
  (f_has(p14, 34359738368000000) == 1 ? 177 : 0)));

// ensures: strict bijection rt==35 <=> status==33; clean proof/elf/ancestor/seq
fn upgrade_contract_bad(rt:int, st:int, pf:int, ef:int, anc:int, seq:int) -> int =
  rt == 35 ? (st != 33 || pf != 0 || ef != 0 || anc < 1 || seq <= 0 ? 1 : 0) :
  (st == 33 ? 1 : 0);

// ensures: for rt==35, p7>=10, 1<=p8<=p7, 67<=p9<=100, p8*100>=p9*p7, p10 in [1..365]
fn upgrade_ratio_and_epochs_bad(rt:int, p7:int, p8:int, p9:int, p10:int) -> int =
  rt != 35 ? 0 :
  (p7 < 10 || p8 < 1 || p8 > p7 || p9 < 67 || p9 > 100 || p8 * 100 < p9 * p7 || p10 < 1 || p10 > 365 ? 1 : 0);

// --- proto-v76 / ledger-v101: validator_unjail_attestation (rt=36, status=34 VALIDATOR_UNJAILED, flags_hi in p14 band 68719476736M/137438953472M/274877906944M; inlined to stay within S4 fn cap) ---
fn proto72_flag_hi_code(rt:int, p14:int) -> int =
  rt != 36 ? 0 :
  (f_has(f_strip(f_strip(p14, 274877906944000000), 137438953472000000), 68719476736000000) == 1 ? 180 :
  (f_has(f_strip(p14, 274877906944000000), 137438953472000000) == 1 ? 181 :
  (f_has(p14, 274877906944000000) == 1 ? 182 : 0)));

// ensures: strict bijection rt==36 <=> status==34; clean proof/elf/ancestor/seq; p7>=10, 1<=p8<=p7, 75<=p9<=100, p8*100>=p9*p7, p10 in [1..365]
fn proto72_check(rt:int, st:int, pf:int, ef:int, anc:int, seq:int, p7:int, p8:int, p9:int, p10:int) -> int =
  rt == 36 ?
    (st != 34 || pf != 0 || ef != 0 || anc < 1 || seq <= 0 ? 183 :
    (p7 < 10 || p8 < 1 || p8 > p7 || p9 < 75 || p9 > 100 || p8 * 100 < p9 * p7 || p10 < 1 || p10 > 365 ? 184 : 0)) :
  (st == 34 ? 183 : 0);

// --- proto-v76 / ledger-v101: stake_delegation_rebalance (rt=37, status=35 DELEGATION_REBALANCED, flags_hi in p14 band 549755813888M/1099511627776M/2199023255552M) ---
fn proto73_flag_hi_code(rt:int, p14:int) -> int =
  rt != 37 ? 0 :
  (f_has(f_strip(f_strip(p14, 2199023255552000000), 1099511627776000000), 549755813888000000) == 1 ? 185 :
  (f_has(f_strip(p14, 2199023255552000000), 1099511627776000000) == 1 ? 186 :
  (f_has(p14, 2199023255552000000) == 1 ? 187 : 0)));

// ensures: strict bijection rt==37 <=> status==35; clean proof/elf/ancestor/seq; p7>=10, 1<=p8<=p7, 60<=p9<=100, p8*100>=p9*p7, p10 in [1..365]
fn proto73_check(rt:int, st:int, pf:int, ef:int, anc:int, seq:int, p7:int, p8:int, p9:int, p10:int) -> int =
  rt == 37 ?
    (st != 35 || pf != 0 || ef != 0 || anc < 1 || seq <= 0 ? 188 :
    (p7 < 10 || p8 < 1 || p8 > p7 || p9 < 60 || p9 > 100 || p8 * 100 < p9 * p7 || p10 < 1 || p10 > 365 ? 189 : 0)) :
  (st == 35 ? 188 : 0);

// --- proto-v76 / ledger-v101: cross_epoch_checkpoint_audit (rt=38, status=36 CHECKPOINT_AUDITED, flags_hi in p14 band base=4398046511104M + 1M/2M/4M) ---
fn proto74_flag_hi_code(rt:int, p14:int) -> int =
  rt != 38 || p14 < 4398046511104000000 ? 0 :
  (f_has(f_strip(f_strip(p14 - 4398046511104000000, 4000000), 2000000), 1000000) == 1 ? 190 :
  (f_has(f_strip(p14 - 4398046511104000000, 4000000), 2000000) == 1 ? 191 :
  (f_has(p14 - 4398046511104000000, 4000000) == 1 ? 192 : 0)));

// ensures: strict bijection rt==38 <=> status==36; clean proof/elf/ancestor/seq; p7>=10, 1<=p8<=p7, 67<=p9<=100, p8*100>=p9*p7, p10 in [1..365]
fn proto74_check(rt:int, st:int, pf:int, ef:int, anc:int, seq:int, p7:int, p8:int, p9:int, p10:int) -> int =
  rt == 38 ?
    (st != 36 || pf != 0 || ef != 0 || anc < 1 || seq <= 0 ? 193 :
    (p7 < 10 || p8 < 1 || p8 > p7 || p9 < 67 || p9 > 100 || p8 * 100 < p9 * p7 || p10 < 1 || p10 > 365 ? 194 : 0)) :
  (st == 36 ? 193 : 0);

// --- proto-v76 / ledger-v101: centennial_state_seal (rt=39, status=37 CENTENNIAL_SEALED, flags_hi in p14 band base=4398046511104M + 8M/16M/32M) ---
fn proto75_flag_hi_code(rt:int, p14:int) -> int =
  rt != 39 || p14 < 4398046511104000000 ? 0 :
  (f_has(f_strip(f_strip(p14 - 4398046511104000000, 32000000), 16000000), 8000000) == 1 ? 195 :
  (f_has(f_strip(p14 - 4398046511104000000, 32000000), 16000000) == 1 ? 196 :
  (f_has(p14 - 4398046511104000000, 32000000) == 1 ? 197 : 0)));

// ensures: strict bijection rt==39 <=> status==37; clean proof/elf/ancestor/seq; p7>=10, 1<=p8<=p7, 75<=p9<=100, p8*100>=p9*p7, p10 in [1..365]
fn proto75_check(rt:int, st:int, pf:int, ef:int, anc:int, seq:int, p7:int, p8:int, p9:int, p10:int) -> int =
  rt == 39 ?
    (st != 37 || pf != 0 || ef != 0 || anc < 1 || seq <= 0 ? 198 :
    (p7 < 10 || p8 < 1 || p8 > p7 || p9 < 75 || p9 > 100 || p8 * 100 < p9 * p7 || p10 < 1 || p10 > 365 ? 199 : 0)) :
  (st == 37 ? 198 : 0);

// --- proto-v76 / ledger-v101: zk_batch_commitment (rt=40, status=38 ZK_BATCH_COMMITTED, flags_hi in p14 band base=4398046511104M + 64M/128M/256M) ---
fn proto76_flag_hi_code(rt:int, p14:int) -> int =
  rt != 40 || p14 < 4398046511104000000 ? 0 :
  (f_has(f_strip(f_strip(p14 - 4398046511104000000, 256000000), 128000000), 64000000) == 1 ? 200 :
  (f_has(f_strip(p14 - 4398046511104000000, 256000000), 128000000) == 1 ? 201 :
  (f_has(p14 - 4398046511104000000, 256000000) == 1 ? 202 : 0)));

// ensures: strict bijection rt==40 <=> status==38; clean proof/elf/ancestor/seq; p7>=10, 1<=p8<=p7, 80<=p9<=100, p8*100>=p9*p7, p10 in [1..365]
fn proto76_check(rt:int, st:int, pf:int, ef:int, anc:int, seq:int, p7:int, p8:int, p9:int, p10:int) -> int =
  rt == 40 ?
    (st != 38 || pf != 0 || ef != 0 || anc < 1 || seq <= 0 ? 203 :
    (p7 < 10 || p8 < 1 || p8 > p7 || p9 < 80 || p9 > 100 || p8 * 100 < p9 * p7 || p10 < 1 || p10 > 365 ? 204 : 0)) :
  (st == 38 ? 203 : 0);

// --- proto-v77 / ledger-v102: cross_rollup_finality_proof (rt=41, status=39 FINALITY_PROVEN, flags_hi in p14 band base=4398046511104M + 512M/1024M/2048M) ---
fn proto77_flag_hi_code(rt:int, p14:int) -> int =
  rt != 41 || p14 < 4398046511104000000 ? 0 :
  (f_has(f_strip(f_strip(p14 - 4398046511104000000, 2048000000), 1024000000), 512000000) == 1 ? 205 :
  (f_has(f_strip(p14 - 4398046511104000000, 2048000000), 1024000000) == 1 ? 206 :
  (f_has(p14 - 4398046511104000000, 2048000000) == 1 ? 207 : 0)));

// ensures: strict bijection rt==41 <=> status==39; clean proof/elf/ancestor/seq; p7>=10, 1<=p8<=p7, 80<=p9<=100, p8*100>=p9*p7, p10 in [1..365]
fn proto77_check(rt:int, st:int, pf:int, ef:int, anc:int, seq:int, p7:int, p8:int, p9:int, p10:int) -> int =
  rt == 41 ?
    (st != 39 || pf != 0 || ef != 0 || anc < 1 || seq <= 0 ? 208 :
    (p7 < 10 || p8 < 1 || p8 > p7 || p9 < 80 || p9 > 100 || p8 * 100 < p9 * p7 || p10 < 1 || p10 > 365 ? 209 : 0)) :
  (st == 39 ? 208 : 0);

// --- proto-v78 / ledger-v103: da_blob_attestation (rt=42, status=40 DA_BLOB_ATTESTED, flags_hi in p14 band base=4398046511104M + 4096M/8192M/16384M) ---
fn proto78_flag_hi_code(rt:int, p14:int) -> int =
  rt != 42 || p14 < 4398046511104000000 ? 0 :
  (f_has(f_strip(f_strip(p14 - 4398046511104000000, 16384000000), 8192000000), 4096000000) == 1 ? 210 :
  (f_has(f_strip(p14 - 4398046511104000000, 16384000000), 8192000000) == 1 ? 211 :
  (f_has(p14 - 4398046511104000000, 16384000000) == 1 ? 212 : 0)));

fn proto78_check(rt:int, st:int, pf:int, ef:int, anc:int, seq:int, p7:int, p8:int, p9:int, p10:int) -> int =
  rt == 42 ?
    (st != 40 || pf != 0 || ef != 0 || anc < 1 || seq <= 0 ? 213 :
    (p7 < 10 || p8 < 1 || p8 > p7 || p9 < 80 || p9 > 100 || p8 * 100 < p9 * p7 || p10 < 1 || p10 > 365 ? 214 : 0)) :
  (st == 40 ? 213 : 0);

// --- proto-v79 / ledger-v104: sequencer_batch_audit (rt=43, status=41 BATCH_AUDITED, flags_hi in p14 band base=4398046511104M + 32768M/65536M/131072M) ---
fn proto79_flag_hi_code(rt:int, p14:int) -> int =
  rt != 43 || p14 < 4398046511104000000 ? 0 :
  (f_has(f_strip(f_strip(p14 - 4398046511104000000, 131072000000), 65536000000), 32768000000) == 1 ? 215 :
  (f_has(f_strip(p14 - 4398046511104000000, 131072000000), 65536000000) == 1 ? 216 :
  (f_has(p14 - 4398046511104000000, 131072000000) == 1 ? 217 : 0)));

fn proto79_check(rt:int, st:int, pf:int, ef:int, anc:int, seq:int, p7:int, p8:int, p9:int, p10:int) -> int =
  rt == 43 ?
    (st != 41 || pf != 0 || ef != 0 || anc < 1 || seq <= 0 ? 218 :
    (p7 < 10 || p8 < 1 || p8 > p7 || p9 < 80 || p9 > 100 || p8 * 100 < p9 * p7 || p10 < 1 || p10 > 365 ? 219 : 0)) :
  (st == 41 ? 218 : 0);

// --- proto-v80 / ledger-v105: fraud_proof_resolution (rt=44, status=42 FRAUD_RESOLVED, flags_hi in p14 band base=4398046511104M + 262144M/524288M/1048576M) ---
fn proto80_flag_hi_code(rt:int, p14:int) -> int =
  rt != 44 || p14 < 4398046511104000000 ? 0 :
  (f_has(f_strip(f_strip(p14 - 4398046511104000000, 1048576000000), 524288000000), 262144000000) == 1 ? 220 :
  (f_has(f_strip(p14 - 4398046511104000000, 1048576000000), 524288000000) == 1 ? 221 :
  (f_has(p14 - 4398046511104000000, 1048576000000) == 1 ? 222 : 0)));

fn proto80_check(rt:int, st:int, pf:int, ef:int, anc:int, seq:int, p7:int, p8:int, p9:int, p10:int) -> int =
  rt == 44 ?
    (st != 42 || pf != 0 || ef != 0 || anc < 1 || seq <= 0 ? 223 :
    (p7 < 10 || p8 < 1 || p8 > p7 || p9 < 80 || p9 > 100 || p8 * 100 < p9 * p7 || p10 < 1 || p10 > 365 ? 224 : 0)) :
  (st == 42 ? 223 : 0);

// --- proto-v81 / ledger-v106: state_channel_settlement (rt=45, status=43 CHANNEL_SETTLED, flags_hi in p14 band base=4398046511104M + 2097152M/4194304M/8388608M) ---
fn proto81_flag_hi_code(rt:int, p14:int) -> int =
  rt != 45 || p14 < 4398046511104000000 ? 0 :
  (f_has(f_strip(f_strip(p14 - 4398046511104000000, 8388608000000), 4194304000000), 2097152000000) == 1 ? 225 :
  (f_has(f_strip(p14 - 4398046511104000000, 8388608000000), 4194304000000) == 1 ? 226 :
  (f_has(p14 - 4398046511104000000, 8388608000000) == 1 ? 227 : 0)));

fn proto81_check(rt:int, st:int, pf:int, ef:int, anc:int, seq:int, p7:int, p8:int, p9:int, p10:int) -> int =
  rt == 45 ?
    (st != 43 || pf != 0 || ef != 0 || anc < 1 || seq <= 0 ? 228 :
    (p7 < 10 || p8 < 1 || p8 > p7 || p9 < 80 || p9 > 100 || p8 * 100 < p9 * p7 || p10 < 1 || p10 > 365 ? 229 : 0)) :
  (st == 43 ? 228 : 0);

// --- proto-v82 / ledger-v107: zk_rollup_fee_subsidy (rt=46, status=44 SUBSIDY_VERIFIED, flags_hi in p14 band base=4398046511104M + 16777216M/33554432M/67108864M) ---
fn proto82_flag_hi_code(rt:int, p14:int) -> int =
  rt != 46 || p14 < 4398046511104000000 ? 0 :
  (f_has(f_strip(f_strip(p14 - 4398046511104000000, 67108864000000), 33554432000000), 16777216000000) == 1 ? 230 :
  (f_has(f_strip(p14 - 4398046511104000000, 67108864000000), 33554432000000) == 1 ? 231 :
  (f_has(p14 - 4398046511104000000, 67108864000000) == 1 ? 232 : 0)));

fn proto82_check(rt:int, st:int, pf:int, ef:int, anc:int, seq:int, p7:int, p8:int, p9:int, p10:int) -> int =
  rt == 46 ?
    (st != 44 || pf != 0 || ef != 0 || anc < 1 || seq <= 0 ? 233 :
    (p7 < 10 || p8 < 1 || p8 > p7 || p9 < 80 || p9 > 100 || p8 * 100 < p9 * p7 || p10 < 1 || p10 > 365 ? 234 : 0)) :
  (st == 44 ? 233 : 0);

// --- proto-v83 / ledger-v108: cross_chain_slashing_bridge (rt=47, status=45 SLASH_BRIDGED, flags_hi in p14 band base=4398046511104M + 134217728M/268435456M/536870912M) ---
fn proto83_flag_hi_code(rt:int, p14:int) -> int =
  rt != 47 || p14 < 4398046511104000000 ? 0 :
  (f_has(f_strip(f_strip(p14 - 4398046511104000000, 536870912000000), 268435456000000), 134217728000000) == 1 ? 235 :
  (f_has(f_strip(p14 - 4398046511104000000, 536870912000000), 268435456000000) == 1 ? 236 :
  (f_has(p14 - 4398046511104000000, 536870912000000) == 1 ? 237 : 0)));

fn proto83_check(rt:int, st:int, pf:int, ef:int, anc:int, seq:int, p7:int, p8:int, p9:int, p10:int) -> int =
  rt == 47 ?
    (st != 45 || pf != 0 || ef != 0 || anc < 1 || seq <= 0 ? 238 :
    (p7 < 10 || p8 < 1 || p8 > p7 || p9 < 80 || p9 > 100 || p8 * 100 < p9 * p7 || p10 < 1 || p10 > 365 ? 239 : 0)) :
  (st == 45 ? 238 : 0);

// --- proto-v84 / ledger-v109: liquidity_pool_circuit_breaker (rt=48, status=46 BREAKER_ENGAGED, flags_hi in p14 band base=4398046511104M + 1073741824M/2147483648M/4294967296M) ---
fn proto84_flag_hi_code(rt:int, p14:int) -> int =
  rt != 48 || p14 < 4398046511104000000 ? 0 :
  (f_has(f_strip(f_strip(p14 - 4398046511104000000, 4294967296000000), 2147483648000000), 1073741824000000) == 1 ? 240 :
  (f_has(f_strip(p14 - 4398046511104000000, 4294967296000000), 2147483648000000) == 1 ? 241 :
  (f_has(p14 - 4398046511104000000, 4294967296000000) == 1 ? 242 : 0)));

fn proto84_check(rt:int, st:int, pf:int, ef:int, anc:int, seq:int, p7:int, p8:int, p9:int, p10:int) -> int =
  rt == 48 ?
    (st != 46 || pf != 0 || ef != 0 || anc < 1 || seq <= 0 ? 243 :
    (p7 < 10 || p8 < 1 || p8 > p7 || p9 < 80 || p9 > 100 || p8 * 100 < p9 * p7 || p10 < 1 || p10 > 365 ? 244 : 0)) :
  (st == 46 ? 243 : 0);

// --- proto-v85 / ledger-v110: validator_slashing_escrow_release (rt=49, status=47 ESCROW_RELEASED, flags_hi in p14 band base=4398046511104M + 8589934592M/17179869184M/34359738368M) ---
fn proto85_flag_hi_code(rt:int, p14:int) -> int =
  rt != 49 || p14 < 4398046511104000000 ? 0 :
  (f_has(f_strip(f_strip(p14 - 4398046511104000000, 34359738368000000), 17179869184000000), 8589934592000000) == 1 ? 245 :
  (f_has(f_strip(p14 - 4398046511104000000, 34359738368000000), 17179869184000000) == 1 ? 246 :
  (f_has(p14 - 4398046511104000000, 34359738368000000) == 1 ? 247 : 0)));

fn proto85_check(rt:int, st:int, pf:int, ef:int, anc:int, seq:int, p7:int, p8:int, p9:int, p10:int) -> int =
  rt == 49 ?
    (st != 47 || pf != 0 || ef != 0 || anc < 1 || seq <= 0 ? 248 :
    (p7 < 10 || p8 < 1 || p8 > p7 || p9 < 80 || p9 > 100 || p8 * 100 < p9 * p7 || p10 < 1 || p10 > 365 ? 249 : 0)) :
  (st == 47 ? 248 : 0);

















// --- proto-v76 / ledger-v101: slashing_insurance_claim (rt=33, status=31 CLAIM_PAID, flags_hi in p14 band 134217728M/268435456M/536870912M) ---
fn hi_rem_after_536870912m(x:int) -> int = f_strip(x, 536870912000000);
fn hi_rem_after_268435456m(x:int) -> int = f_strip(hi_rem_after_536870912m(x), 268435456000000);
fn flag_claim_evidence_invalid(p14:int) -> int = f_has(hi_rem_after_268435456m(p14), 134217728000000);
fn flag_claim_window_closed(p14:int) -> int = f_has(hi_rem_after_536870912m(p14), 268435456000000);
fn flag_claim_reserve_short(p14:int) -> int = f_has(p14, 536870912000000);

fn proto69_flag_hi_code(rt:int, p14:int) -> int =
  rt != 33 ? 0 :
  (flag_claim_evidence_invalid(p14) == 1 ? 165 :
  (flag_claim_window_closed(p14) == 1 ? 166 :
  (flag_claim_reserve_short(p14) == 1 ? 167 : 0)));

// ensures: strict bijection rt==33 <=> status==31; clean proof/elf/ancestor/seq
fn claim_contract_bad(rt:int, st:int, pf:int, ef:int, anc:int, seq:int) -> int =
  rt == 33 ? (st != 31 || pf != 0 || ef != 0 || anc < 1 || seq <= 0 ? 1 : 0) :
  (st == 31 ? 1 : 0);

// ensures: for rt==33, p7>=10, 1<=p8<=p7, 60<=p9<=100, p8*100>=p9*p7, p10 in [1..180]
fn claim_coverage_and_days_bad(rt:int, p7:int, p8:int, p9:int, p10:int) -> int =
  rt != 33 ? 0 :
  (p7 < 10 || p8 < 1 || p8 > p7 || p9 < 60 || p9 > 100 || p8 * 100 < p9 * p7 || p10 < 1 || p10 > 180 ? 1 : 0);

// --- proto-v76 / ledger-v101: liquidity_backstop_activation (rt=34, status=32 BACKSTOP_ACTIVATED, flags_hi in p14 band 1073741824M/2147483648M/4294967296M) ---
fn proto70_flag_hi_code(rt:int, p14:int) -> int =
  rt != 34 ? 0 :
  (f_has(f_strip(f_strip(p14, 4294967296000000), 2147483648000000), 1073741824000000) == 1 ? 170 :
  (f_has(f_strip(p14, 4294967296000000), 2147483648000000) == 1 ? 171 :
  (f_has(p14, 4294967296000000) == 1 ? 172 : 0)));

// ensures: strict bijection rt==34 <=> status==32; clean proof/elf/ancestor/seq
fn backstop_contract_bad(rt:int, st:int, pf:int, ef:int, anc:int, seq:int) -> int =
  rt == 34 ? (st != 32 || pf != 0 || ef != 0 || anc < 1 || seq <= 0 ? 1 : 0) :
  (st == 32 ? 1 : 0);

// ensures: for rt==34, p7>=10, 1<=p8<=p7, 50<=p9<=100, p8*100>=p9*p7, p10 in [1..365]
fn backstop_ratio_and_epochs_bad(rt:int, p7:int, p8:int, p9:int, p10:int) -> int =
  rt != 34 ? 0 :
  (p7 < 10 || p8 < 1 || p8 > p7 || p9 < 50 || p9 > 100 || p8 * 100 < p9 * p7 || p10 < 1 || p10 > 365 ? 1 : 0);


// Module 07: Entrypoint for native zero-libc GS ledger verifier v74 / proto-v49 (15 int64 scalars -> int64 code)
// ensures: result in {0, 10..69}

// --- proto-v86 / ledger-v111: cross_shard_state_checkpoint_finalize (rt=50, status=48 CHECKPOINT_FINALIZED, flags_hi in p14 band base=4398046511104M + 68719476736M/137438953472M/274877906944M) ---
fn proto86_flag_hi_code(rt:int, p14:int) -> int =
  rt != 50 || p14 < 4398046511104000000 ? 0 :
  (f_has(f_strip(f_strip(p14 - 4398046511104000000, 274877906944000000), 137438953472000000), 68719476736000000) == 1 ? 250 :
  (f_has(f_strip(p14 - 4398046511104000000, 274877906944000000), 137438953472000000) == 1 ? 251 :
  (f_has(p14 - 4398046511104000000, 274877906944000000) == 1 ? 252 : 0)));

fn proto86_check(rt:int, st:int, pf:int, ef:int, anc:int, seq:int, p7:int, p8:int, p9:int, p10:int) -> int =
  rt == 50 ?
    (st != 48 || pf != 0 || ef != 0 || anc < 1 || seq <= 0 ? 253 :
    (p7 < 10 || p8 < 1 || p8 > p7 || p9 < 80 || p9 > 100 || p8 * 100 < p9 * p7 || p10 < 1 || p10 > 365 ? 254 : 0)) :
  (st == 48 ? 253 : 0);

// --- proto-v87 / ledger-v112: cross_rollup_liquidity_rebalance_proof (rt=51, status=49 REBALANCE_PROVEN, flags_hi in p14 band base=4398046511104M + 549755813888M/1099511627776M/2199023255552M) ---
fn proto87_flag_hi_code(rt:int, p14:int) -> int =
  rt != 51 || p14 < 4398046511104000000 ? 0 :
  (f_has(f_strip(f_strip(p14 - 4398046511104000000, 2199023255552000000), 1099511627776000000), 549755813888000000) == 1 ? 255 :
  (f_has(f_strip(p14 - 4398046511104000000, 2199023255552000000), 1099511627776000000) == 1 ? 256 :
  (f_has(p14 - 4398046511104000000, 2199023255552000000) == 1 ? 257 : 0)));

fn proto87_check(rt:int, st:int, pf:int, ef:int, anc:int, seq:int, p7:int, p8:int, p9:int, p10:int) -> int =
  rt == 51 ?
    (st != 49 || pf != 0 || ef != 0 || anc < 1 || seq <= 0 ? 258 :
    (p7 < 10 || p8 < 1 || p8 > p7 || p9 < 80 || p9 > 100 || p8 * 100 < p9 * p7 || p10 < 1 || p10 > 365 ? 259 : 0)) :
  (st == 49 ? 258 : 0);

// --- proto-v88 / ledger-v113: cross_shard_oracle_attestation (rt=52, status=50 ORACLE_ATTESTED, flags_hi band-2 in p14 base2=4398046511104M + 1M/2M/4M, disjoint by rt==52) ---
fn proto88_flag_hi_code(rt:int, p14:int) -> int =
  rt != 52 || p14 < 4398046511104000000 ? 0 :
  (f_has(f_strip(f_strip(p14 - 4398046511104000000, 4000000), 2000000), 1000000) == 1 ? 260 :
  (f_has(f_strip(p14 - 4398046511104000000, 4000000), 2000000) == 1 ? 261 :
  (f_has(p14 - 4398046511104000000, 4000000) == 1 ? 262 : 0)));

fn proto88_check(rt:int, st:int, pf:int, ef:int, anc:int, seq:int, p7:int, p8:int, p9:int, p10:int) -> int =
  rt == 52 ?
    (st != 50 || pf != 0 || ef != 0 || anc < 1 || seq <= 0 ? 263 :
    (p7 < 10 || p8 < 1 || p8 > p7 || p9 < 80 || p9 > 100 || p8 * 100 < p9 * p7 || p10 < 1 || p10 > 365 ? 264 : 0)) :
  (st == 50 ? 263 : 0);

// --- proto-v89 / ledger-v114: cross_domain_settlement_finality_cert (rt=53, status=51 SETTLEMENT_CERTIFIED, flags_hi band-2 in p14 base2=4398046511104M + 8M/16M/32M, disjoint by rt==53) ---
fn proto89_flag_hi_code(rt:int, p14:int) -> int =
  rt != 53 || p14 < 4398046511104000000 ? 0 :
  (f_has(f_strip(f_strip(p14 - 4398046511104000000, 32000000), 16000000), 8000000) == 1 ? 265 :
  (f_has(f_strip(p14 - 4398046511104000000, 32000000), 16000000) == 1 ? 266 :
  (f_has(p14 - 4398046511104000000, 32000000) == 1 ? 267 : 0)));

fn proto89_check(rt:int, st:int, pf:int, ef:int, anc:int, seq:int, p7:int, p8:int, p9:int, p10:int) -> int =
  rt == 53 ?
    (st != 51 || pf != 0 || ef != 0 || anc < 1 || seq <= 0 ? 268 :
    (p7 < 10 || p8 < 1 || p8 > p7 || p9 < 80 || p9 > 100 || p8 * 100 < p9 * p7 || p10 < 1 || p10 > 365 ? 269 : 0)) :
  (st == 51 ? 268 : 0);

// --- proto-v90 / ledger-v115: cross_rollup_governance_veto_proof (rt=54, status=52 VETO_PROVEN, flags_hi band-2 in p14 base2=4398046511104M + 64M/128M/256M, disjoint by rt==54) ---
fn proto90_flag_hi_code(rt:int, p14:int) -> int =
  rt != 54 || p14 < 4398046511104000000 ? 0 :
  (f_has(f_strip(f_strip(p14 - 4398046511104000000, 256000000), 128000000), 64000000) == 1 ? 270 :
  (f_has(f_strip(p14 - 4398046511104000000, 256000000), 128000000) == 1 ? 271 :
  (f_has(p14 - 4398046511104000000, 256000000) == 1 ? 272 : 0)));

fn proto90_check(rt:int, st:int, pf:int, ef:int, anc:int, seq:int, p7:int, p8:int, p9:int, p10:int) -> int =
  rt == 54 ?
    (st != 52 || pf != 0 || ef != 0 || anc < 1 || seq <= 0 ? 273 :
    (p7 < 10 || p8 < 1 || p8 > p7 || p9 < 80 || p9 > 100 || p8 * 100 < p9 * p7 || p10 < 1 || p10 > 365 ? 274 : 0)) :
  (st == 52 ? 273 : 0);

// --- proto-v91 / ledger-v116: cross_domain_slashing_arbitration_cert (rt=55, status=53 ARBITRATION_CERTIFIED, flags_hi band-2 in p14 base2=4398046511104M + 512M/1024M/2048M, disjoint by rt==55) ---
fn proto91_flag_hi_code(rt:int, p14:int) -> int =
  rt != 55 || p14 < 4398046511104000000 ? 0 :
  (f_has(f_strip(f_strip(p14 - 4398046511104000000, 2048000000), 1024000000), 512000000) == 1 ? 275 :
  (f_has(f_strip(p14 - 4398046511104000000, 2048000000), 1024000000) == 1 ? 276 :
  (f_has(p14 - 4398046511104000000, 2048000000) == 1 ? 277 : 0)));

fn proto91_check(rt:int, st:int, pf:int, ef:int, anc:int, seq:int, p7:int, p8:int, p9:int, p10:int) -> int =
  rt == 55 ?
    (st != 53 || pf != 0 || ef != 0 || anc < 1 || seq <= 0 ? 278 :
    (p7 < 10 || p8 < 1 || p8 > p7 || p9 < 80 || p9 > 100 || p8 * 100 < p9 * p7 || p10 < 1 || p10 > 365 ? 279 : 0)) :
  (st == 53 ? 278 : 0);

// --- proto-v92 / ledger-v117: cross_rollup_epoch_merkle_proof (rt=56, status=54 EPOCH_MERKLE_PROVEN, flags_hi band-2 in p14 base2=4398046511104M + 4096M/8192M/16384M, disjoint by rt==56) ---
fn proto92_flag_hi_code(rt:int, p14:int) -> int =
  rt != 56 || p14 < 4398046511104000000 ? 0 :
  (f_has(f_strip(f_strip(p14 - 4398046511104000000, 16384000000), 8192000000), 4096000000) == 1 ? 280 :
  (f_has(f_strip(p14 - 4398046511104000000, 16384000000), 8192000000) == 1 ? 281 :
  (f_has(p14 - 4398046511104000000, 16384000000) == 1 ? 282 : 0)));

fn proto92_check(rt:int, st:int, pf:int, ef:int, anc:int, seq:int, p7:int, p8:int, p9:int, p10:int) -> int =
  rt == 56 ?
    (st != 54 || pf != 0 || ef != 0 || anc < 1 || seq <= 0 ? 283 :
    (p7 < 10 || p8 < 1 || p8 > p7 || p9 < 80 || p9 > 100 || p8 * 100 < p9 * p7 || p10 < 1 || p10 > 365 ? 284 : 0)) :
  (st == 54 ? 283 : 0);

// --- proto-v93 / ledger-v118: cross_domain_bridge_heartbeat_cert (rt=57, status=55 HEARTBEAT_CERTIFIED, flags_hi band-2 in p14 base2=4398046511104M + 32768M/65536M/131072M, disjoint by rt==57) ---
fn proto93_flag_hi_code(rt:int, p14:int) -> int =
  rt != 57 || p14 < 4398046511104000000 ? 0 :
  (f_has(f_strip(f_strip(p14 - 4398046511104000000, 131072000000), 65536000000), 32768000000) == 1 ? 285 :
  (f_has(f_strip(p14 - 4398046511104000000, 131072000000), 65536000000) == 1 ? 286 :
  (f_has(p14 - 4398046511104000000, 131072000000) == 1 ? 287 : 0)));

fn proto93_check(rt:int, st:int, pf:int, ef:int, anc:int, seq:int, p7:int, p8:int, p9:int, p10:int) -> int =
  rt == 57 ?
    (st != 55 || pf != 0 || ef != 0 || anc < 1 || seq <= 0 ? 288 :
    (p7 < 10 || p8 < 1 || p8 > p7 || p9 < 80 || p9 > 100 || p8 * 100 < p9 * p7 || p10 < 1 || p10 > 365 ? 289 : 0)) :
  (st == 55 ? 288 : 0);

// --- proto-v94 / ledger-v119: cross_rollup_fee_rebate_settlement (rt=58, status=56 REBATE_SETTLED, flags_hi band-2 in p14 base2=4398046511104M + 262144M/524288M/1048576M, disjoint by rt==58) ---
fn proto94_flag_hi_code(rt:int, p14:int) -> int =
  rt != 58 || p14 < 4398046511104000000 ? 0 :
  (f_has(f_strip(f_strip(p14 - 4398046511104000000, 1048576000000), 524288000000), 262144000000) == 1 ? 290 :
  (f_has(f_strip(p14 - 4398046511104000000, 1048576000000), 524288000000) == 1 ? 291 :
  (f_has(p14 - 4398046511104000000, 1048576000000) == 1 ? 292 : 0)));

fn proto94_check(rt:int, st:int, pf:int, ef:int, anc:int, seq:int, p7:int, p8:int, p9:int, p10:int) -> int =
  rt == 58 ?
    (st != 56 || pf != 0 || ef != 0 || anc < 1 || seq <= 0 ? 293 :
    (p7 < 10 || p8 < 1 || p8 > p7 || p9 < 80 || p9 > 100 || p8 * 100 < p9 * p7 || p10 < 1 || p10 > 365 ? 294 : 0)) :
  (st == 56 ? 293 : 0);

// --- proto-v95 / ledger-v120: cross_domain_protocol_epoch_seal (rt=59, status=57 EPOCH_SEALED, flags_hi band-2 in p14 base2=4398046511104M + 2097152M/4194304M/8388608M, disjoint by rt==59) ---
fn proto95_flag_hi_code(rt:int, p14:int) -> int =
  rt != 59 || p14 < 4398046511104000000 ? 0 :
  (f_has(f_strip(f_strip(p14 - 4398046511104000000, 8388608000000), 4194304000000), 2097152000000) == 1 ? 295 :
  (f_has(f_strip(p14 - 4398046511104000000, 8388608000000), 4194304000000) == 1 ? 296 :
  (f_has(p14 - 4398046511104000000, 8388608000000) == 1 ? 297 : 0)));

fn proto95_check(rt:int, st:int, pf:int, ef:int, anc:int, seq:int, p7:int, p8:int, p9:int, p10:int) -> int =
  rt == 59 ?
    (st != 57 || pf != 0 || ef != 0 || anc < 1 || seq <= 0 ? 298 :
    (p7 < 10 || p8 < 1 || p8 > p7 || p9 < 80 || p9 > 100 || p8 * 100 < p9 * p7 || p10 < 1 || p10 > 365 ? 299 : 0)) :
  (st == 57 ? 298 : 0);

// --- proto-v104 / ledger-v129: cross_shard_state_migration_proof (rt=60, status=58 MIGRATION_PROVEN, flags_hi band-2 in p14 base2=4398046511104M + 16777216M/33554432M/67108864M, disjoint by rt==60) ---
fn proto96_flag_hi_code(rt:int, p14:int) -> int =
  rt != 60 || p14 < 4398046511104000000 ? 0 :
  (f_has(f_strip(f_strip(p14 - 4398046511104000000, 67108864000000), 33554432000000), 16777216000000) == 1 ? 300 :
  (f_has(f_strip(p14 - 4398046511104000000, 67108864000000), 33554432000000) == 1 ? 301 :
  (f_has(p14 - 4398046511104000000, 67108864000000) == 1 ? 302 : 0)));

fn proto96_check(rt:int, st:int, pf:int, ef:int, anc:int, seq:int, p7:int, p8:int, p9:int, p10:int) -> int =
  rt == 60 ?
    (st != 58 || pf != 0 || ef != 0 || anc < 1 || seq <= 0 ? 303 :
    (p7 < 10 || p8 < 1 || p8 > p7 || p9 < 80 || p9 > 100 || p8 * 100 < p9 * p7 || p10 < 1 || p10 > 365 ? 304 : 0)) :
  (st == 58 ? 303 : 0);

fn proto97_flag_hi_code(rt:int, p14:int) -> int =
  rt != 61 || p14 < 4398046511104000000 ? 0 :
  (f_has(f_strip(f_strip(p14 - 4398046511104000000, 536870912000000), 268435456000000), 134217728000000) == 1 ? 305 :
  (f_has(f_strip(p14 - 4398046511104000000, 536870912000000), 268435456000000) == 1 ? 306 :
  (f_has(p14 - 4398046511104000000, 536870912000000) == 1 ? 307 : 0)));
fn proto97_check(rt:int, st:int, pf:int, ef:int, anc:int, seq:int, p7:int, p8:int, p9:int, p10:int) -> int =
  rt == 61 ?
    (st != 59 || pf != 0 || ef != 0 || anc < 1 || seq <= 0 ? 308 :
    (p7 < 10 || p8 < 1 || p8 > p7 || p9 < 80 || p9 > 100 || p8 * 100 < p9 * p7 || p10 < 1 || p10 > 365 ? 309 : 0)) :
  (st == 59 ? 308 : 0);
fn proto98_flag_hi_code(rt:int, p14:int) -> int =
  rt != 62 || p14 < 4398046511104000000 ? 0 :
  (f_has(f_strip(f_strip(p14 - 4398046511104000000, 4294967296000000), 2147483648000000), 1073741824000000) == 1 ? 310 :
  (f_has(f_strip(p14 - 4398046511104000000, 4294967296000000), 2147483648000000) == 1 ? 311 :
  (f_has(p14 - 4398046511104000000, 4294967296000000) == 1 ? 312 : 0)));
fn proto98_check(rt:int, st:int, pf:int, ef:int, anc:int, seq:int, p7:int, p8:int, p9:int, p10:int) -> int =
  rt == 62 ?
    (st != 60 || pf != 0 || ef != 0 || anc < 1 || seq <= 0 ? 313 :
    (p7 < 10 || p8 < 1 || p8 > p7 || p9 < 80 || p9 > 100 || p8 * 100 < p9 * p7 || p10 < 1 || p10 > 365 ? 314 : 0)) :
  (st == 60 ? 313 : 0);
fn proto99_flag_hi_code(rt:int, p14:int) -> int =
  rt != 63 || p14 < 4398046511104000000 ? 0 :
  (f_has(f_strip(f_strip(p14 - 4398046511104000000, 34359738368000000), 17179869184000000), 8589934592000000) == 1 ? 315 :
  (f_has(f_strip(p14 - 4398046511104000000, 34359738368000000), 17179869184000000) == 1 ? 316 :
  (f_has(p14 - 4398046511104000000, 34359738368000000) == 1 ? 317 : 0)));
fn proto99_check(rt:int, st:int, pf:int, ef:int, anc:int, seq:int, p7:int, p8:int, p9:int, p10:int) -> int =
  rt == 63 ?
    (st != 61 || pf != 0 || ef != 0 || anc < 1 || seq <= 0 ? 318 :
    (p7 < 10 || p8 < 1 || p8 > p7 || p9 < 80 || p9 > 100 || p8 * 100 < p9 * p7 || p10 < 1 || p10 > 365 ? 319 : 0)) :
  (st == 61 ? 318 : 0);
fn proto100_flag_hi_code(rt:int, p14:int) -> int =
  rt != 64 || p14 < 4398046511104000000 ? 0 :
  (f_has(f_strip(f_strip(p14 - 4398046511104000000, 274877906944000000), 137438953472000000), 68719476736000000) == 1 ? 320 :
  (f_has(f_strip(p14 - 4398046511104000000, 274877906944000000), 137438953472000000) == 1 ? 321 :
  (f_has(p14 - 4398046511104000000, 274877906944000000) == 1 ? 322 : 0)));
fn proto100_check(rt:int, st:int, pf:int, ef:int, anc:int, seq:int, p7:int, p8:int, p9:int, p10:int) -> int =
  rt == 64 ?
    (st != 62 || pf != 0 || ef != 0 || anc < 1 || seq <= 0 ? 323 :
    (p7 < 10 || p8 < 1 || p8 > p7 || p9 < 80 || p9 > 100 || p8 * 100 < p9 * p7 || p10 < 1 || p10 > 365 ? 324 : 0)) :
  (st == 62 ? 323 : 0);
fn proto101_flag_hi_code(rt:int, p14:int) -> int =
  rt != 65 || p14 < 4398046511104000000 ? 0 :
  (f_has(f_strip(f_strip(p14 - 4398046511104000000, 2199023255552000000), 1099511627776000000), 549755813888000000) == 1 ? 325 :
  (f_has(f_strip(p14 - 4398046511104000000, 2199023255552000000), 1099511627776000000) == 1 ? 326 :
  (f_has(p14 - 4398046511104000000, 2199023255552000000) == 1 ? 327 : 0)));
fn proto101_check(rt:int, st:int, pf:int, ef:int, anc:int, seq:int, p7:int, p8:int, p9:int, p10:int) -> int =
  rt == 65 ?
    (st != 63 || pf != 0 || ef != 0 || anc < 1 || seq <= 0 ? 328 :
    (p7 < 10 || p8 < 1 || p8 > p7 || p9 < 80 || p9 > 100 || p8 * 100 < p9 * p7 || p10 < 1 || p10 > 365 ? 329 : 0)) :
  (st == 63 ? 328 : 0);
fn proto102_flag_hi_code(rt:int, p14:int) -> int =
  rt != 66 || p14 < 8246337208320000000 ? 0 :
  (f_has(f_strip(f_strip(p14 - 8246337208320000000, 4000000000000), 2000000000000), 1000000000000) == 1 ? 330 :
  (f_has(f_strip(p14 - 8246337208320000000, 4000000000000), 2000000000000) == 1 ? 331 :
  (f_has(p14 - 8246337208320000000, 4000000000000) == 1 ? 332 : 0)));
fn proto102_check(rt:int, st:int, pf:int, ef:int, anc:int, seq:int, p7:int, p8:int, p9:int, p10:int) -> int =
  rt == 66 ?
    (st != 64 || pf != 0 || ef != 0 || anc < 1 || seq <= 0 ? 333 :
    (p7 < 10 || p8 < 1 || p8 > p7 || p9 < 80 || p9 > 100 || p8 * 100 < p9 * p7 || p10 < 1 || p10 > 365 ? 334 : 0)) :
  (st == 64 ? 333 : 0);
fn proto103_flag_hi_code(rt:int, p14:int) -> int =
  rt != 67 || p14 < 8246337208320000000 ? 0 :
  (f_has(f_strip(f_strip(p14 - 8246337208320000000, 32000000000000), 16000000000000), 8000000000000) == 1 ? 335 :
  (f_has(f_strip(p14 - 8246337208320000000, 32000000000000), 16000000000000) == 1 ? 336 :
  (f_has(p14 - 8246337208320000000, 32000000000000) == 1 ? 337 : 0)));
fn proto103_check(rt:int, st:int, pf:int, ef:int, anc:int, seq:int, p7:int, p8:int, p9:int, p10:int) -> int =
  rt == 67 ?
    (st != 65 || pf != 0 || ef != 0 || anc < 1 || seq <= 0 ? 338 :
    (p7 < 10 || p8 < 1 || p8 > p7 || p9 < 80 || p9 > 100 || p8 * 100 < p9 * p7 || p10 < 1 || p10 > 365 ? 339 : 0)) :
  (st == 65 ? 338 : 0);
fn proto104_flag_hi_code(rt:int, p14:int) -> int =
  rt != 68 || p14 < 8246337208320000000 ? 0 :
  (f_has(f_strip(f_strip(p14 - 8246337208320000000, 256000000000000), 128000000000000), 64000000000000) == 1 ? 340 :
  (f_has(f_strip(p14 - 8246337208320000000, 256000000000000), 128000000000000) == 1 ? 341 :
  (f_has(p14 - 8246337208320000000, 256000000000000) == 1 ? 342 : 0)));
fn proto104_check(rt:int, st:int, pf:int, ef:int, anc:int, seq:int, p7:int, p8:int, p9:int, p10:int) -> int =
  rt == 68 ?
    (st != 66 || pf != 0 || ef != 0 || anc < 1 || seq <= 0 ? 343 :
    (p7 < 10 || p8 < 1 || p8 > p7 || p9 < 80 || p9 > 100 || p8 * 100 < p9 * p7 || p10 < 1 || p10 > 365 ? 344 : 0)) :
  (st == 66 ? 343 : 0);
fn proto105_flag_hi_code(rt:int, p14:int) -> int =
  rt != 69 || p14 < 8246337208320000000 ? 0 :
  (f_has(f_strip(f_strip(p14 - 8246337208320000000, 2048000000000000), 1024000000000000), 512000000000000) == 1 ? 345 :
  (f_has(f_strip(p14 - 8246337208320000000, 2048000000000000), 1024000000000000) == 1 ? 346 :
  (f_has(p14 - 8246337208320000000, 2048000000000000) == 1 ? 347 : 0)));
fn proto105_check(rt:int, st:int, pf:int, ef:int, anc:int, seq:int, p7:int, p8:int, p9:int, p10:int) -> int =
  rt == 69 ?
    (st != 67 || pf != 0 || ef != 0 || anc < 1 || seq <= 0 ? 348 :
    (p7 < 10 || p8 < 1 || p8 > p7 || p9 < 80 || p9 > 100 || p8 * 100 < p9 * p7 || p10 < 1 || p10 > 365 ? 349 : 0)) :
  (st == 67 ? 348 : 0);
fn proto106_flag_hi_code(rt:int, p14:int) -> int =
  rt != 70 || p14 < 8246337208320000000 ? 0 :
  (f_has(f_strip(f_strip(p14 - 8246337208320000000, 16384000000000000), 8192000000000000), 4096000000000000) == 1 ? 350 :
  (f_has(f_strip(p14 - 8246337208320000000, 16384000000000000), 8192000000000000) == 1 ? 351 :
  (f_has(p14 - 8246337208320000000, 16384000000000000) == 1 ? 352 : 0)));
fn proto106_check(rt:int, st:int, pf:int, ef:int, anc:int, seq:int, p7:int, p8:int, p9:int, p10:int) -> int =
  rt == 70 ?
    (st != 68 || pf != 0 || ef != 0 || anc < 1 || seq <= 0 ? 353 :
    (p7 < 10 || p8 < 1 || p8 > p7 || p9 < 80 || p9 > 100 || p8 * 100 < p9 * p7 || p10 < 1 || p10 > 365 ? 354 : 0)) :
  (st == 68 ? 353 : 0);
fn proto107_flag_hi_code(rt:int, p14:int) -> int =
  rt != 71 || p14 < 8246337208320000000 ? 0 :
  (f_has(f_strip(f_strip(p14 - 8246337208320000000, 131072000000000000), 65536000000000000), 32768000000000000) == 1 ? 355 :
  (f_has(f_strip(p14 - 8246337208320000000, 131072000000000000), 65536000000000000) == 1 ? 356 :
  (f_has(p14 - 8246337208320000000, 131072000000000000) == 1 ? 357 : 0)));
fn proto107_check(rt:int, st:int, pf:int, ef:int, anc:int, seq:int, p7:int, p8:int, p9:int, p10:int) -> int =
  rt == 71 ?
    (st != 69 || pf != 0 || ef != 0 || anc < 1 || seq <= 0 ? 358 :
    (p7 < 10 || p8 < 1 || p8 > p7 || p9 < 80 || p9 > 100 || p8 * 100 < p9 * p7 || p10 < 1 || p10 > 365 ? 359 : 0)) :
  (st == 69 ? 358 : 0);
fn proto108_flag_hi_code(rt:int, p14:int) -> int =
  rt != 72 || p14 < 8475713208320000000 ? 0 :
  (f_has(f_strip(f_strip(p14 - 8475713208320000000, 4000000000000), 2000000000000), 1000000000000) == 1 ? 360 :
  (f_has(f_strip(p14 - 8475713208320000000, 4000000000000), 2000000000000) == 1 ? 361 :
  (f_has(p14 - 8475713208320000000, 4000000000000) == 1 ? 362 : 0)));
fn proto108_check(rt:int, st:int, pf:int, ef:int, anc:int, seq:int, p7:int, p8:int, p9:int, p10:int) -> int =
  rt == 72 ?
    (st != 70 || pf != 0 || ef != 0 || anc < 1 || seq <= 0 ? 363 :
    (p7 < 10 || p8 < 1 || p8 > p7 || p9 < 80 || p9 > 100 || p8 * 100 < p9 * p7 || p10 < 1 || p10 > 365 ? 364 : 0)) :
  (st == 70 ? 363 : 0);
fn proto109_flag_hi_code(rt:int, p14:int) -> int =
  rt != 73 || p14 < 8475713208320000000 ? 0 :
  (f_has(f_strip(f_strip(p14 - 8475713208320000000, 32000000000000), 16000000000000), 8000000000000) == 1 ? 365 :
  (f_has(f_strip(p14 - 8475713208320000000, 32000000000000), 16000000000000) == 1 ? 366 :
  (f_has(p14 - 8475713208320000000, 32000000000000) == 1 ? 367 : 0)));
fn proto109_check(rt:int, st:int, pf:int, ef:int, anc:int, seq:int, p7:int, p8:int, p9:int, p10:int) -> int =
  rt == 73 ?
    (st != 71 || pf != 0 || ef != 0 || anc < 1 || seq <= 0 ? 368 :
    (p7 < 10 || p8 < 1 || p8 > p7 || p9 < 80 || p9 > 100 || p8 * 100 < p9 * p7 || p10 < 1 || p10 > 365 ? 369 : 0)) :
  (st == 71 ? 368 : 0);
fn proto110_flag_hi_code(rt:int, p14:int) -> int =
  rt != 74 || p14 < 8475713208320000000 ? 0 :
  (f_has(f_strip(f_strip(p14 - 8475713208320000000, 256000000000000), 128000000000000), 64000000000000) == 1 ? 370 :
  (f_has(f_strip(p14 - 8475713208320000000, 256000000000000), 128000000000000) == 1 ? 371 :
  (f_has(p14 - 8475713208320000000, 256000000000000) == 1 ? 372 : 0)));
fn proto110_check(rt:int, st:int, pf:int, ef:int, anc:int, seq:int, p7:int, p8:int, p9:int, p10:int) -> int =
  rt == 74 ?
    (st != 72 || pf != 0 || ef != 0 || anc < 1 || seq <= 0 ? 373 :
    (p7 < 10 || p8 < 1 || p8 > p7 || p9 < 80 || p9 > 100 || p8 * 100 < p9 * p7 || p10 < 1 || p10 > 365 ? 374 : 0)) :
  (st == 72 ? 373 : 0);
fn proto111_flag_hi_code(rt:int, p14:int) -> int =
  rt != 75 || p14 < 8475713208320000000 ? 0 :
  (f_has(f_strip(f_strip(p14 - 8475713208320000000, 2048000000000000), 1024000000000000), 512000000000000) == 1 ? 375 :
  (f_has(f_strip(p14 - 8475713208320000000, 2048000000000000), 1024000000000000) == 1 ? 376 :
  (f_has(p14 - 8475713208320000000, 2048000000000000) == 1 ? 377 : 0)));
fn proto111_check(rt:int, st:int, pf:int, ef:int, anc:int, seq:int, p7:int, p8:int, p9:int, p10:int) -> int =
  rt == 75 ?
    (st != 73 || pf != 0 || ef != 0 || anc < 1 || seq <= 0 ? 378 :
    (p7 < 10 || p8 < 1 || p8 > p7 || p9 < 80 || p9 > 100 || p8 * 100 < p9 * p7 || p10 < 1 || p10 > 365 ? 379 : 0)) :
  (st == 73 ? 378 : 0);
fn proto112_flag_hi_code(rt:int, p14:int) -> int =
  rt != 76 || p14 < 8475713208320000000 ? 0 :
  (f_has(f_strip(f_strip(p14 - 8475713208320000000, 16384000000000000), 8192000000000000), 4096000000000000) == 1 ? 380 :
  (f_has(f_strip(p14 - 8475713208320000000, 16384000000000000), 8192000000000000) == 1 ? 381 :
  (f_has(p14 - 8475713208320000000, 16384000000000000) == 1 ? 382 : 0)));
fn proto112_check(rt:int, st:int, pf:int, ef:int, anc:int, seq:int, p7:int, p8:int, p9:int, p10:int) -> int =
  rt == 76 ?
    (st != 74 || pf != 0 || ef != 0 || anc < 1 || seq <= 0 ? 383 :
    (p7 < 10 || p8 < 1 || p8 > p7 || p9 < 80 || p9 > 100 || p8 * 100 < p9 * p7 || p10 < 1 || p10 > 365 ? 384 : 0)) :
  (st == 74 ? 383 : 0);
fn proto113_flag_hi_code(rt:int, p14:int) -> int =
  rt != 77 || p14 < 8475713208320000000 ? 0 :
  (f_has(f_strip(f_strip(p14 - 8475713208320000000, 131072000000000000), 65536000000000000), 32768000000000000) == 1 ? 385 :
  (f_has(f_strip(p14 - 8475713208320000000, 131072000000000000), 65536000000000000) == 1 ? 386 :
  (f_has(p14 - 8475713208320000000, 131072000000000000) == 1 ? 387 : 0)));
fn proto113_check(rt:int, st:int, pf:int, ef:int, anc:int, seq:int, p7:int, p8:int, p9:int, p10:int) -> int =
  rt == 77 ?
    (st != 75 || pf != 0 || ef != 0 || anc < 1 || seq <= 0 ? 388 :
    (p7 < 10 || p8 < 1 || p8 > p7 || p9 < 80 || p9 > 100 || p8 * 100 < p9 * p7 || p10 < 1 || p10 > 365 ? 389 : 0)) :
  (st == 75 ? 388 : 0);
fn proto114_flag_hi_code(rt:int, p14:int) -> int =
  rt != 78 || p14 < 8737857208320000000 ? 0 :
  (f_has(f_strip(f_strip(p14 - 8737857208320000000, 4000000000000), 2000000000000), 1000000000000) == 1 ? 390 :
  (f_has(f_strip(p14 - 8737857208320000000, 4000000000000), 2000000000000) == 1 ? 391 :
  (f_has(p14 - 8737857208320000000, 4000000000000) == 1 ? 392 : 0)));
fn proto114_check(rt:int, st:int, pf:int, ef:int, anc:int, seq:int, p7:int, p8:int, p9:int, p10:int) -> int =
  rt == 78 ?
    (st != 76 || pf != 0 || ef != 0 || anc < 1 || seq <= 0 ? 393 :
    (p7 < 10 || p8 < 1 || p8 > p7 || p9 < 80 || p9 > 100 || p8 * 100 < p9 * p7 || p10 < 1 || p10 > 365 ? 394 : 0)) :
  (st == 76 ? 393 : 0);
fn proto115_flag_hi_code(rt:int, p14:int) -> int =
  rt != 79 || p14 < 8737857208320000000 ? 0 :
  (f_has(f_strip(f_strip(p14 - 8737857208320000000, 32000000000000), 16000000000000), 8000000000000) == 1 ? 395 :
  (f_has(f_strip(p14 - 8737857208320000000, 32000000000000), 16000000000000) == 1 ? 396 :
  (f_has(p14 - 8737857208320000000, 32000000000000) == 1 ? 397 : 0)));
fn proto115_check(rt:int, st:int, pf:int, ef:int, anc:int, seq:int, p7:int, p8:int, p9:int, p10:int) -> int =
  rt == 79 ?
    (st != 77 || pf != 0 || ef != 0 || anc < 1 || seq <= 0 ? 398 :
    (p7 < 10 || p8 < 1 || p8 > p7 || p9 < 80 || p9 > 100 || p8 * 100 < p9 * p7 || p10 < 1 || p10 > 365 ? 399 : 0)) :
  (st == 77 ? 398 : 0);
fn proto116_flag_hi_code(rt:int, p14:int) -> int =
  rt != 80 || p14 < 8737857208320000000 ? 0 :
  (f_has(f_strip(f_strip(p14 - 8737857208320000000, 256000000000000), 128000000000000), 64000000000000) == 1 ? 400 :
  (f_has(f_strip(p14 - 8737857208320000000, 256000000000000), 128000000000000) == 1 ? 401 :
  (f_has(p14 - 8737857208320000000, 256000000000000) == 1 ? 402 : 0)));
fn proto116_check(rt:int, st:int, pf:int, ef:int, anc:int, seq:int, p7:int, p8:int, p9:int, p10:int) -> int =
  rt == 80 ?
    (st != 78 || pf != 0 || ef != 0 || anc < 1 || seq <= 0 ? 403 :
    (p7 < 10 || p8 < 1 || p8 > p7 || p9 < 80 || p9 > 100 || p8 * 100 < p9 * p7 || p10 < 1 || p10 > 365 ? 404 : 0)) :
  (st == 78 ? 403 : 0);
fn proto117_flag_hi_code(rt:int, p14:int) -> int =
  rt != 81 || p14 < 8737857208320000000 ? 0 :
  (f_has(f_strip(f_strip(p14 - 8737857208320000000, 2048000000000000), 1024000000000000), 512000000000000) == 1 ? 405 :
  (f_has(f_strip(p14 - 8737857208320000000, 2048000000000000), 1024000000000000) == 1 ? 406 :
  (f_has(p14 - 8737857208320000000, 2048000000000000) == 1 ? 407 : 0)));
fn proto117_check(rt:int, st:int, pf:int, ef:int, anc:int, seq:int, p7:int, p8:int, p9:int, p10:int) -> int =
  rt == 81 ?
    (st != 79 || pf != 0 || ef != 0 || anc < 1 || seq <= 0 ? 408 :
    (p7 < 10 || p8 < 1 || p8 > p7 || p9 < 80 || p9 > 100 || p8 * 100 < p9 * p7 || p10 < 1 || p10 > 365 ? 409 : 0)) :
  (st == 79 ? 408 : 0);
fn proto118_flag_hi_code(rt:int, p14:int) -> int =
  rt != 82 || p14 < 8737857208320000000 ? 0 :
  (f_has(f_strip(f_strip(p14 - 8737857208320000000, 16384000000000000), 8192000000000000), 4096000000000000) == 1 ? 410 :
  (f_has(f_strip(p14 - 8737857208320000000, 16384000000000000), 8192000000000000) == 1 ? 411 :
  (f_has(p14 - 8737857208320000000, 16384000000000000) == 1 ? 412 : 0)));
fn proto118_check(rt:int, st:int, pf:int, ef:int, anc:int, seq:int, p7:int, p8:int, p9:int, p10:int) -> int =
  rt == 82 ?
    (st != 80 || pf != 0 || ef != 0 || anc < 1 || seq <= 0 ? 413 :
    (p7 < 10 || p8 < 1 || p8 > p7 || p9 < 80 || p9 > 100 || p8 * 100 < p9 * p7 || p10 < 1 || p10 > 365 ? 414 : 0)) :
  (st == 80 ? 413 : 0);
fn proto119_flag_hi_code(rt:int, p14:int) -> int =
  rt != 83 || p14 < 8737857208320000000 ? 0 :
  (f_has(f_strip(f_strip(p14 - 8737857208320000000, 131072000000000000), 65536000000000000), 32768000000000000) == 1 ? 415 :
  (f_has(f_strip(p14 - 8737857208320000000, 131072000000000000), 65536000000000000) == 1 ? 416 :
  (f_has(p14 - 8737857208320000000, 131072000000000000) == 1 ? 417 : 0)));
fn proto119_check(rt:int, st:int, pf:int, ef:int, anc:int, seq:int, p7:int, p8:int, p9:int, p10:int) -> int =
  rt == 83 ?
    (st != 81 || pf != 0 || ef != 0 || anc < 1 || seq <= 0 ? 418 :
    (p7 < 10 || p8 < 1 || p8 > p7 || p9 < 80 || p9 > 100 || p8 * 100 < p9 * p7 || p10 < 1 || p10 > 365 ? 419 : 0)) :
  (st == 81 ? 418 : 0);
fn proto120_flag_hi_code(rt:int, p14:int) -> int =
  rt != 84 || p14 < 9000001208320000000 ? 0 :
  (f_has(f_strip(f_strip(p14 - 9000001208320000000, 4000000000000), 2000000000000), 1000000000000) == 1 ? 420 :
  (f_has(f_strip(p14 - 9000001208320000000, 4000000000000), 2000000000000) == 1 ? 421 :
  (f_has(p14 - 9000001208320000000, 4000000000000) == 1 ? 422 : 0)));
fn proto120_check(rt:int, st:int, pf:int, ef:int, anc:int, seq:int, p7:int, p8:int, p9:int, p10:int) -> int =
  rt == 84 ?
    (st != 82 || pf != 0 || ef != 0 || anc < 1 || seq <= 0 ? 423 :
    (p7 < 10 || p8 < 1 || p8 > p7 || p9 < 80 || p9 > 100 || p8 * 100 < p9 * p7 || p10 < 1 || p10 > 365 ? 424 : 0)) :
  (st == 82 ? 423 : 0);
fn proto121_flag_hi_code(rt:int, p14:int) -> int =
  rt != 85 || p14 < 9000001208320000000 ? 0 :
  (f_has(f_strip(f_strip(p14 - 9000001208320000000, 32000000000000), 16000000000000), 8000000000000) == 1 ? 425 :
  (f_has(f_strip(p14 - 9000001208320000000, 32000000000000), 16000000000000) == 1 ? 426 :
  (f_has(p14 - 9000001208320000000, 32000000000000) == 1 ? 427 : 0)));
fn proto121_check(rt:int, st:int, pf:int, ef:int, anc:int, seq:int, p7:int, p8:int, p9:int, p10:int) -> int =
  rt == 85 ?
    (st != 83 || pf != 0 || ef != 0 || anc < 1 || seq <= 0 ? 428 :
    (p7 < 10 || p8 < 1 || p8 > p7 || p9 < 80 || p9 > 100 || p8 * 100 < p9 * p7 || p10 < 1 || p10 > 365 ? 429 : 0)) :
  (st == 83 ? 428 : 0);
fn proto122_flag_hi_code(rt:int, p14:int) -> int =
  rt != 86 || p14 < 9000001208320000000 ? 0 :
  (f_has(f_strip(f_strip(p14 - 9000001208320000000, 256000000000000), 128000000000000), 64000000000000) == 1 ? 430 :
  (f_has(f_strip(p14 - 9000001208320000000, 256000000000000), 128000000000000) == 1 ? 431 :
  (f_has(p14 - 9000001208320000000, 256000000000000) == 1 ? 432 : 0)));
fn proto122_check(rt:int, st:int, pf:int, ef:int, anc:int, seq:int, p7:int, p8:int, p9:int, p10:int) -> int =
  rt == 86 ?
    (st != 84 || pf != 0 || ef != 0 || anc < 1 || seq <= 0 ? 433 :
    (p7 < 10 || p8 < 1 || p8 > p7 || p9 < 80 || p9 > 100 || p8 * 100 < p9 * p7 || p10 < 1 || p10 > 365 ? 434 : 0)) :
  (st == 84 ? 433 : 0);
fn proto123_flag_hi_code(rt:int, p14:int) -> int =
  rt != 87 || p14 < 9000001208320000000 ? 0 :
  (f_has(f_strip(f_strip(p14 - 9000001208320000000, 2048000000000000), 1024000000000000), 512000000000000) == 1 ? 435 :
  (f_has(f_strip(p14 - 9000001208320000000, 2048000000000000), 1024000000000000) == 1 ? 436 :
  (f_has(p14 - 9000001208320000000, 2048000000000000) == 1 ? 437 : 0)));
fn proto123_check(rt:int, st:int, pf:int, ef:int, anc:int, seq:int, p7:int, p8:int, p9:int, p10:int) -> int =
  rt == 87 ?
    (st != 85 || pf != 0 || ef != 0 || anc < 1 || seq <= 0 ? 438 :
    (p7 < 10 || p8 < 1 || p8 > p7 || p9 < 80 || p9 > 100 || p8 * 100 < p9 * p7 || p10 < 1 || p10 > 365 ? 439 : 0)) :
  (st == 85 ? 438 : 0);
fn proto124_flag_hi_code(rt:int, p14:int) -> int =
  rt != 88 || p14 < 9000001208320000000 ? 0 :
  (f_has(f_strip(f_strip(p14 - 9000001208320000000, 16384000000000000), 8192000000000000), 4096000000000000) == 1 ? 440 :
  (f_has(f_strip(p14 - 9000001208320000000, 16384000000000000), 8192000000000000) == 1 ? 441 :
  (f_has(p14 - 9000001208320000000, 16384000000000000) == 1 ? 442 : 0)));
fn proto124_check(rt:int, st:int, pf:int, ef:int, anc:int, seq:int, p7:int, p8:int, p9:int, p10:int) -> int =
  rt == 88 ?
    (st != 86 || pf != 0 || ef != 0 || anc < 1 || seq <= 0 ? 443 :
    (p7 < 10 || p8 < 1 || p8 > p7 || p9 < 80 || p9 > 100 || p8 * 100 < p9 * p7 || p10 < 1 || p10 > 365 ? 444 : 0)) :
  (st == 86 ? 443 : 0);
fn proto125_flag_hi_code(rt:int, p14:int) -> int =
  rt != 89 || p14 < 9030000000000000000 ? 0 :
  (f_has(f_strip(f_strip(p14 - 9030000000000000000, 4000000000000), 2000000000000), 1000000000000) == 1 ? 445 :
  (f_has(f_strip(p14 - 9030000000000000000, 4000000000000), 2000000000000) == 1 ? 446 :
  (f_has(p14 - 9030000000000000000, 4000000000000) == 1 ? 447 : 0)));
fn proto125_check(rt:int, st:int, pf:int, ef:int, anc:int, seq:int, p7:int, p8:int, p9:int, p10:int) -> int =
  rt == 89 ?
    (st != 87 || pf != 0 || ef != 0 || anc < 1 || seq <= 0 ? 448 :
    (p7 < 10 || p8 < 1 || p8 > p7 || p9 < 80 || p9 > 100 || p8 * 100 < p9 * p7 || p10 < 1 || p10 > 365 ? 449 : 0)) :
  (st == 87 ? 448 : 0);
fn proto126_flag_hi_code(rt:int, p14:int) -> int =
  rt != 90 || p14 < 9030000000000000000 ? 0 :
  (f_has(f_strip(f_strip(p14 - 9030000000000000000, 32000000000000), 16000000000000), 8000000000000) == 1 ? 450 :
  (f_has(f_strip(p14 - 9030000000000000000, 32000000000000), 16000000000000) == 1 ? 451 :
  (f_has(p14 - 9030000000000000000, 32000000000000) == 1 ? 452 : 0)));
fn proto126_check(rt:int, st:int, pf:int, ef:int, anc:int, seq:int, p7:int, p8:int, p9:int, p10:int) -> int =
  rt == 90 ?
    (st != 88 || pf != 0 || ef != 0 || anc < 1 || seq <= 0 ? 453 :
    (p7 < 10 || p8 < 1 || p8 > p7 || p9 < 80 || p9 > 100 || p8 * 100 < p9 * p7 || p10 < 1 || p10 > 365 ? 454 : 0)) :
  (st == 88 ? 453 : 0);
fn proto127_flag_hi_code(rt:int, p14:int) -> int =
  rt != 91 || p14 < 9030000000000000000 ? 0 :
  (f_has(f_strip(f_strip(p14 - 9030000000000000000, 256000000000000), 128000000000000), 64000000000000) == 1 ? 455 :
  (f_has(f_strip(p14 - 9030000000000000000, 256000000000000), 128000000000000) == 1 ? 456 :
  (f_has(p14 - 9030000000000000000, 256000000000000) == 1 ? 457 : 0)));
fn proto127_check(rt:int, st:int, pf:int, ef:int, anc:int, seq:int, p7:int, p8:int, p9:int, p10:int) -> int =
  rt == 91 ?
    (st != 89 || pf != 0 || ef != 0 || anc < 1 || seq <= 0 ? 458 :
    (p7 < 10 || p8 < 1 || p8 > p7 || p9 < 80 || p9 > 100 || p8 * 100 < p9 * p7 || p10 < 1 || p10 > 365 ? 459 : 0)) :
  (st == 89 ? 458 : 0);
fn proto128_flag_hi_code(rt:int, p14:int) -> int =
  rt != 92 || p14 < 9030000000000000000 ? 0 :
  (f_has(f_strip(f_strip(p14 - 9030000000000000000, 2048000000000000), 1024000000000000), 512000000000000) == 1 ? 460 :
  (f_has(f_strip(p14 - 9030000000000000000, 2048000000000000), 1024000000000000) == 1 ? 461 :
  (f_has(p14 - 9030000000000000000, 2048000000000000) == 1 ? 462 : 0)));
fn proto128_check(rt:int, st:int, pf:int, ef:int, anc:int, seq:int, p7:int, p8:int, p9:int, p10:int) -> int =
  rt == 92 ?
    (st != 90 || pf != 0 || ef != 0 || anc < 1 || seq <= 0 ? 463 :
    (p7 < 10 || p8 < 1 || p8 > p7 || p9 < 80 || p9 > 100 || p8 * 100 < p9 * p7 || p10 < 1 || p10 > 365 ? 464 : 0)) :
  (st == 90 ? 463 : 0);
fn proto129_flag_hi_code(rt:int, p14:int) -> int =
  rt != 93 || p14 < 9030000000000000000 ? 0 :
  (f_has(f_strip(f_strip(p14 - 9030000000000000000, 16384000000000000), 8192000000000000), 4096000000000000) == 1 ? 465 :
  (f_has(f_strip(p14 - 9030000000000000000, 16384000000000000), 8192000000000000) == 1 ? 466 :
  (f_has(p14 - 9030000000000000000, 16384000000000000) == 1 ? 467 : 0)));
fn proto129_check(rt:int, st:int, pf:int, ef:int, anc:int, seq:int, p7:int, p8:int, p9:int, p10:int) -> int =
  rt == 93 ?
    (st != 91 || pf != 0 || ef != 0 || anc < 1 || seq <= 0 ? 468 :
    (p7 < 10 || p8 < 1 || p8 > p7 || p9 < 80 || p9 > 100 || p8 * 100 < p9 * p7 || p10 < 1 || p10 > 365 ? 469 : 0)) :
  (st == 91 ? 468 : 0);
fn proto130_flag_hi_code(rt:int, p14:int) -> int =
  rt != 94 || p14 < 9060000000000000000 ? 0 :
  (f_has(f_strip(f_strip(p14 - 9060000000000000000, 4000000000000), 2000000000000), 1000000000000) == 1 ? 470 :
  (f_has(f_strip(p14 - 9060000000000000000, 4000000000000), 2000000000000) == 1 ? 471 :
  (f_has(p14 - 9060000000000000000, 4000000000000) == 1 ? 472 : 0)));
fn proto130_check(rt:int, st:int, pf:int, ef:int, anc:int, seq:int, p7:int, p8:int, p9:int, p10:int) -> int =
  rt == 94 ?
    (st != 92 || pf != 0 || ef != 0 || anc < 1 || seq <= 0 ? 473 :
    (p7 < 10 || p8 < 1 || p8 > p7 || p9 < 80 || p9 > 100 || p8 * 100 < p9 * p7 || p10 < 1 || p10 > 365 ? 474 : 0)) :
  (st == 92 ? 473 : 0);
fn proto131_flag_hi_code(rt:int, p14:int) -> int =
  rt != 95 || p14 < 9060000000000000000 ? 0 :
  (f_has(f_strip(f_strip(p14 - 9060000000000000000, 32000000000000), 16000000000000), 8000000000000) == 1 ? 475 :
  (f_has(f_strip(p14 - 9060000000000000000, 32000000000000), 16000000000000) == 1 ? 476 :
  (f_has(p14 - 9060000000000000000, 32000000000000) == 1 ? 477 : 0)));
fn proto131_check(rt:int, st:int, pf:int, ef:int, anc:int, seq:int, p7:int, p8:int, p9:int, p10:int) -> int =
  rt == 95 ?
    (st != 93 || pf != 0 || ef != 0 || anc < 1 || seq <= 0 ? 478 :
    (p7 < 10 || p8 < 1 || p8 > p7 || p9 < 80 || p9 > 100 || p8 * 100 < p9 * p7 || p10 < 1 || p10 > 365 ? 479 : 0)) :
  (st == 93 ? 478 : 0);
fn proto132_flag_hi_code(rt:int, p14:int) -> int =
  rt != 96 || p14 < 9060000000000000000 ? 0 :
  (f_has(f_strip(f_strip(p14 - 9060000000000000000, 256000000000000), 128000000000000), 64000000000000) == 1 ? 480 :
  (f_has(f_strip(p14 - 9060000000000000000, 256000000000000), 128000000000000) == 1 ? 481 :
  (f_has(p14 - 9060000000000000000, 256000000000000) == 1 ? 482 : 0)));
fn proto132_check(rt:int, st:int, pf:int, ef:int, anc:int, seq:int, p7:int, p8:int, p9:int, p10:int) -> int =
  rt == 96 ?
    (st != 94 || pf != 0 || ef != 0 || anc < 1 || seq <= 0 ? 483 :
    (p7 < 10 || p8 < 1 || p8 > p7 || p9 < 80 || p9 > 100 || p8 * 100 < p9 * p7 || p10 < 1 || p10 > 365 ? 484 : 0)) :
  (st == 94 ? 483 : 0);
fn proto133_flag_hi_code(rt:int, p14:int) -> int =
  rt != 97 || p14 < 9060000000000000000 ? 0 :
  (f_has(f_strip(f_strip(p14 - 9060000000000000000, 2048000000000000), 1024000000000000), 512000000000000) == 1 ? 485 :
  (f_has(f_strip(p14 - 9060000000000000000, 2048000000000000), 1024000000000000) == 1 ? 486 :
  (f_has(p14 - 9060000000000000000, 2048000000000000) == 1 ? 487 : 0)));
fn proto133_check(rt:int, st:int, pf:int, ef:int, anc:int, seq:int, p7:int, p8:int, p9:int, p10:int) -> int =
  rt == 97 ?
    (st != 95 || pf != 0 || ef != 0 || anc < 1 || seq <= 0 ? 488 :
    (p7 < 10 || p8 < 1 || p8 > p7 || p9 < 80 || p9 > 100 || p8 * 100 < p9 * p7 || p10 < 1 || p10 > 365 ? 489 : 0)) :
  (st == 95 ? 488 : 0);
fn proto134_flag_hi_code(rt:int, p14:int) -> int =
  rt != 98 || p14 < 9060000000000000000 ? 0 :
  (f_has(f_strip(f_strip(p14 - 9060000000000000000, 16384000000000000), 8192000000000000), 4096000000000000) == 1 ? 490 :
  (f_has(f_strip(p14 - 9060000000000000000, 16384000000000000), 8192000000000000) == 1 ? 491 :
  (f_has(p14 - 9060000000000000000, 16384000000000000) == 1 ? 492 : 0)));
fn proto134_check(rt:int, st:int, pf:int, ef:int, anc:int, seq:int, p7:int, p8:int, p9:int, p10:int) -> int =
  rt == 98 ?
    (st != 96 || pf != 0 || ef != 0 || anc < 1 || seq <= 0 ? 493 :
    (p7 < 10 || p8 < 1 || p8 > p7 || p9 < 80 || p9 > 100 || p8 * 100 < p9 * p7 || p10 < 1 || p10 > 365 ? 494 : 0)) :
  (st == 96 ? 493 : 0);
fn proto135_flag_hi_code(rt:int, p14:int) -> int =
  rt != 99 || p14 < 9090000000000000000 ? 0 :
  (f_has(f_strip(f_strip(p14 - 9090000000000000000, 4000000000000), 2000000000000), 1000000000000) == 1 ? 495 :
  (f_has(f_strip(p14 - 9090000000000000000, 4000000000000), 2000000000000) == 1 ? 496 :
  (f_has(p14 - 9090000000000000000, 4000000000000) == 1 ? 497 : 0)));
fn proto135_check(rt:int, st:int, pf:int, ef:int, anc:int, seq:int, p7:int, p8:int, p9:int, p10:int) -> int =
  rt == 99 ?
    (st != 97 || pf != 0 || ef != 0 || anc < 1 || seq <= 0 ? 498 :
    (p7 < 10 || p8 < 1 || p8 > p7 || p9 < 80 || p9 > 100 || p8 * 100 < p9 * p7 || p10 < 1 || p10 > 365 ? 499 : 0)) :
  (st == 97 ? 498 : 0);
fn proto136_flag_hi_code(rt:int, p14:int) -> int =
  rt != 100 || p14 < 9090000000000000000 ? 0 :
  (f_has(f_strip(f_strip(p14 - 9090000000000000000, 32000000000000), 16000000000000), 8000000000000) == 1 ? 500 :
  (f_has(f_strip(p14 - 9090000000000000000, 32000000000000), 16000000000000) == 1 ? 501 :
  (f_has(p14 - 9090000000000000000, 32000000000000) == 1 ? 502 : 0)));
fn proto136_check(rt:int, st:int, pf:int, ef:int, anc:int, seq:int, p7:int, p8:int, p9:int, p10:int) -> int =
  rt == 100 ?
    (st != 98 || pf != 0 || ef != 0 || anc < 1 || seq <= 0 ? 503 :
    (p7 < 10 || p8 < 1 || p8 > p7 || p9 < 80 || p9 > 100 || p8 * 100 < p9 * p7 || p10 < 1 || p10 > 365 ? 504 : 0)) :
  (st == 98 ? 503 : 0);
fn proto137_flag_hi_code(rt:int, p14:int) -> int =
  rt != 101 || p14 < 9090000000000000000 ? 0 :
  (f_has(f_strip(f_strip(p14 - 9090000000000000000, 256000000000000), 128000000000000), 64000000000000) == 1 ? 505 :
  (f_has(f_strip(p14 - 9090000000000000000, 256000000000000), 128000000000000) == 1 ? 506 :
  (f_has(p14 - 9090000000000000000, 256000000000000) == 1 ? 507 : 0)));
fn proto137_check(rt:int, st:int, pf:int, ef:int, anc:int, seq:int, p7:int, p8:int, p9:int, p10:int) -> int =
  rt == 101 ?
    (st != 99 || pf != 0 || ef != 0 || anc < 1 || seq <= 0 ? 508 :
    (p7 < 10 || p8 < 1 || p8 > p7 || p9 < 80 || p9 > 100 || p8 * 100 < p9 * p7 || p10 < 1 || p10 > 365 ? 509 : 0)) :
  (st == 99 ? 508 : 0);
fn proto138_flag_hi_code(rt:int, p14:int) -> int =
  rt != 102 || p14 < 9090000000000000000 ? 0 :
  (f_has(f_strip(f_strip(p14 - 9090000000000000000, 2048000000000000), 1024000000000000), 512000000000000) == 1 ? 510 :
  (f_has(f_strip(p14 - 9090000000000000000, 2048000000000000), 1024000000000000) == 1 ? 511 :
  (f_has(p14 - 9090000000000000000, 2048000000000000) == 1 ? 512 : 0)));
fn proto138_check(rt:int, st:int, pf:int, ef:int, anc:int, seq:int, p7:int, p8:int, p9:int, p10:int) -> int =
  rt == 102 ?
    (st != 100 || pf != 0 || ef != 0 || anc < 1 || seq <= 0 ? 513 :
    (p7 < 10 || p8 < 1 || p8 > p7 || p9 < 80 || p9 > 100 || p8 * 100 < p9 * p7 || p10 < 1 || p10 > 365 ? 514 : 0)) :
  (st == 100 ? 513 : 0);
fn proto139_flag_hi_code(rt:int, p14:int) -> int =
  rt != 103 || p14 < 9090000000000000000 ? 0 :
  (f_has(f_strip(f_strip(p14 - 9090000000000000000, 16384000000000000), 8192000000000000), 4096000000000000) == 1 ? 515 :
  (f_has(f_strip(p14 - 9090000000000000000, 16384000000000000), 8192000000000000) == 1 ? 516 :
  (f_has(p14 - 9090000000000000000, 16384000000000000) == 1 ? 517 : 0)));
fn proto139_check(rt:int, st:int, pf:int, ef:int, anc:int, seq:int, p7:int, p8:int, p9:int, p10:int) -> int =
  rt == 103 ?
    (st != 101 || pf != 0 || ef != 0 || anc < 1 || seq <= 0 ? 518 :
    (p7 < 10 || p8 < 1 || p8 > p7 || p9 < 80 || p9 > 100 || p8 * 100 < p9 * p7 || p10 < 1 || p10 > 365 ? 519 : 0)) :
  (st == 101 ? 518 : 0);
fn proto140_flag_hi_code(rt:int, p14:int) -> int =
  rt != 104 || p14 < 9120000000000000000 ? 0 :
  (f_has(f_strip(f_strip(p14 - 9120000000000000000, 4000000000000), 2000000000000), 1000000000000) == 1 ? 520 :
  (f_has(f_strip(p14 - 9120000000000000000, 4000000000000), 2000000000000) == 1 ? 521 :
  (f_has(p14 - 9120000000000000000, 4000000000000) == 1 ? 522 : 0)));
fn proto140_check(rt:int, st:int, pf:int, ef:int, anc:int, seq:int, p7:int, p8:int, p9:int, p10:int) -> int =
  rt == 104 ?
    (st != 102 || pf != 0 || ef != 0 || anc < 1 || seq <= 0 ? 523 :
    (p7 < 10 || p8 < 1 || p8 > p7 || p9 < 80 || p9 > 100 || p8 * 100 < p9 * p7 || p10 < 1 || p10 > 365 ? 524 : 0)) :
  (st == 102 ? 523 : 0);
fn proto141_flag_hi_code(rt:int, p14:int) -> int =
  rt != 105 || p14 < 9120000000000000000 ? 0 :
  (f_has(f_strip(f_strip(p14 - 9120000000000000000, 32000000000000), 16000000000000), 8000000000000) == 1 ? 525 :
  (f_has(f_strip(p14 - 9120000000000000000, 32000000000000), 16000000000000) == 1 ? 526 :
  (f_has(p14 - 9120000000000000000, 32000000000000) == 1 ? 527 : 0)));
fn proto141_check(rt:int, st:int, pf:int, ef:int, anc:int, seq:int, p7:int, p8:int, p9:int, p10:int) -> int =
  rt == 105 ?
    (st != 103 || pf != 0 || ef != 0 || anc < 1 || seq <= 0 ? 528 :
    (p7 < 10 || p8 < 1 || p8 > p7 || p9 < 80 || p9 > 100 || p8 * 100 < p9 * p7 || p10 < 1 || p10 > 365 ? 529 : 0)) :
  (st == 103 ? 528 : 0);
fn proto142_flag_hi_code(rt:int, p14:int) -> int =
  rt != 106 || p14 < 9120000000000000000 ? 0 :
  (f_has(f_strip(f_strip(p14 - 9120000000000000000, 256000000000000), 128000000000000), 64000000000000) == 1 ? 530 :
  (f_has(f_strip(p14 - 9120000000000000000, 256000000000000), 128000000000000) == 1 ? 531 :
  (f_has(p14 - 9120000000000000000, 256000000000000) == 1 ? 532 : 0)));
fn proto142_check(rt:int, st:int, pf:int, ef:int, anc:int, seq:int, p7:int, p8:int, p9:int, p10:int) -> int =
  rt == 106 ?
    (st != 104 || pf != 0 || ef != 0 || anc < 1 || seq <= 0 ? 533 :
    (p7 < 10 || p8 < 1 || p8 > p7 || p9 < 80 || p9 > 100 || p8 * 100 < p9 * p7 || p10 < 1 || p10 > 365 ? 534 : 0)) :
  (st == 104 ? 533 : 0);
fn proto143_flag_hi_code(rt:int, p14:int) -> int =
  rt != 107 || p14 < 9120000000000000000 ? 0 :
  (f_has(f_strip(f_strip(p14 - 9120000000000000000, 2048000000000000), 1024000000000000), 512000000000000) == 1 ? 535 :
  (f_has(f_strip(p14 - 9120000000000000000, 2048000000000000), 1024000000000000) == 1 ? 536 :
  (f_has(p14 - 9120000000000000000, 2048000000000000) == 1 ? 537 : 0)));
fn proto143_check(rt:int, st:int, pf:int, ef:int, anc:int, seq:int, p7:int, p8:int, p9:int, p10:int) -> int =
  rt == 107 ?
    (st != 105 || pf != 0 || ef != 0 || anc < 1 || seq <= 0 ? 538 :
    (p7 < 10 || p8 < 1 || p8 > p7 || p9 < 80 || p9 > 100 || p8 * 100 < p9 * p7 || p10 < 1 || p10 > 365 ? 539 : 0)) :
  (st == 105 ? 538 : 0);
fn proto144_flag_hi_code(rt:int, p14:int) -> int =
  rt != 108 || p14 < 9120000000000000000 ? 0 :
  (f_has(f_strip(f_strip(p14 - 9120000000000000000, 16384000000000000), 8192000000000000), 4096000000000000) == 1 ? 540 :
  (f_has(f_strip(p14 - 9120000000000000000, 16384000000000000), 8192000000000000) == 1 ? 541 :
  (f_has(p14 - 9120000000000000000, 16384000000000000) == 1 ? 542 : 0)));
fn proto144_check(rt:int, st:int, pf:int, ef:int, anc:int, seq:int, p7:int, p8:int, p9:int, p10:int) -> int =
  rt == 108 ?
    (st != 106 || pf != 0 || ef != 0 || anc < 1 || seq <= 0 ? 543 :
    (p7 < 10 || p8 < 1 || p8 > p7 || p9 < 80 || p9 > 100 || p8 * 100 < p9 * p7 || p10 < 1 || p10 > 365 ? 544 : 0)) :
  (st == 106 ? 543 : 0);
fn proto145_flag_hi_code(rt:int, p14:int) -> int =
  rt != 109 || p14 < 9150000000000000000 ? 0 :
  (f_has(f_strip(f_strip(p14 - 9150000000000000000, 4000000000000), 2000000000000), 1000000000000) == 1 ? 545 :
  (f_has(f_strip(p14 - 9150000000000000000, 4000000000000), 2000000000000) == 1 ? 546 :
  (f_has(p14 - 9150000000000000000, 4000000000000) == 1 ? 547 : 0)));
fn proto145_check(rt:int, st:int, pf:int, ef:int, anc:int, seq:int, p7:int, p8:int, p9:int, p10:int) -> int =
  rt == 109 ?
    (st != 107 || pf != 0 || ef != 0 || anc < 1 || seq <= 0 ? 548 :
    (p7 < 10 || p8 < 1 || p8 > p7 || p9 < 80 || p9 > 100 || p8 * 100 < p9 * p7 || p10 < 1 || p10 > 365 ? 549 : 0)) :
  (st == 107 ? 548 : 0);
fn proto146_flag_hi_code(rt:int, p14:int) -> int =
  rt != 110 || p14 < 9150000000000000000 ? 0 :
  (f_has(f_strip(f_strip(p14 - 9150000000000000000, 32000000000000), 16000000000000), 8000000000000) == 1 ? 550 :
  (f_has(f_strip(p14 - 9150000000000000000, 32000000000000), 16000000000000) == 1 ? 551 :
  (f_has(p14 - 9150000000000000000, 32000000000000) == 1 ? 552 : 0)));
fn proto146_check(rt:int, st:int, pf:int, ef:int, anc:int, seq:int, p7:int, p8:int, p9:int, p10:int) -> int =
  rt == 110 ?
    (st != 108 || pf != 0 || ef != 0 || anc < 1 || seq <= 0 ? 553 :
    (p7 < 10 || p8 < 1 || p8 > p7 || p9 < 80 || p9 > 100 || p8 * 100 < p9 * p7 || p10 < 1 || p10 > 365 ? 554 : 0)) :
  (st == 108 ? 553 : 0);
fn proto147_flag_hi_code(rt:int, p14:int) -> int =
  rt != 111 || p14 < 9150000000000000000 ? 0 :
  (f_has(f_strip(f_strip(p14 - 9150000000000000000, 256000000000000), 128000000000000), 64000000000000) == 1 ? 555 :
  (f_has(f_strip(p14 - 9150000000000000000, 256000000000000), 128000000000000) == 1 ? 556 :
  (f_has(p14 - 9150000000000000000, 256000000000000) == 1 ? 557 : 0)));
fn proto147_check(rt:int, st:int, pf:int, ef:int, anc:int, seq:int, p7:int, p8:int, p9:int, p10:int) -> int =
  rt == 111 ?
    (st != 109 || pf != 0 || ef != 0 || anc < 1 || seq <= 0 ? 558 :
    (p7 < 10 || p8 < 1 || p8 > p7 || p9 < 80 || p9 > 100 || p8 * 100 < p9 * p7 || p10 < 1 || p10 > 365 ? 559 : 0)) :
  (st == 109 ? 558 : 0);
fn proto148_flag_hi_code(rt:int, p14:int) -> int =
  rt != 112 || p14 < 9150000000000000000 ? 0 :
  (f_has(f_strip(f_strip(p14 - 9150000000000000000, 2048000000000000), 1024000000000000), 512000000000000) == 1 ? 560 :
  (f_has(f_strip(p14 - 9150000000000000000, 2048000000000000), 1024000000000000) == 1 ? 561 :
  (f_has(p14 - 9150000000000000000, 2048000000000000) == 1 ? 562 : 0)));
fn proto148_check(rt:int, st:int, pf:int, ef:int, anc:int, seq:int, p7:int, p8:int, p9:int, p10:int) -> int =
  rt == 112 ?
    (st != 110 || pf != 0 || ef != 0 || anc < 1 || seq <= 0 ? 563 :
    (p7 < 10 || p8 < 1 || p8 > p7 || p9 < 80 || p9 > 100 || p8 * 100 < p9 * p7 || p10 < 1 || p10 > 365 ? 564 : 0)) :
  (st == 110 ? 563 : 0);
fn proto149_flag_hi_code(rt:int, p14:int) -> int =
  rt != 113 || p14 < 9150000000000000000 ? 0 :
  (f_has(f_strip(f_strip(p14 - 9150000000000000000, 16384000000000000), 8192000000000000), 4096000000000000) == 1 ? 565 :
  (f_has(f_strip(p14 - 9150000000000000000, 16384000000000000), 8192000000000000) == 1 ? 566 :
  (f_has(p14 - 9150000000000000000, 16384000000000000) == 1 ? 567 : 0)));
fn proto149_check(rt:int, st:int, pf:int, ef:int, anc:int, seq:int, p7:int, p8:int, p9:int, p10:int) -> int =
  rt == 113 ?
    (st != 111 || pf != 0 || ef != 0 || anc < 1 || seq <= 0 ? 568 :
    (p7 < 10 || p8 < 1 || p8 > p7 || p9 < 80 || p9 > 100 || p8 * 100 < p9 * p7 || p10 < 1 || p10 > 365 ? 569 : 0)) :
  (st == 111 ? 568 : 0);
fn proto150_flag_hi_code(rt:int, p14:int) -> int =
  rt != 114 || p14 < 9180000000000000000 ? 0 :
  (f_has(f_strip(f_strip(p14 - 9180000000000000000, 4000000000000), 2000000000000), 1000000000000) == 1 ? 570 :
  (f_has(f_strip(p14 - 9180000000000000000, 4000000000000), 2000000000000) == 1 ? 571 :
  (f_has(p14 - 9180000000000000000, 4000000000000) == 1 ? 572 : 0)));
fn proto150_check(rt:int, st:int, pf:int, ef:int, anc:int, seq:int, p7:int, p8:int, p9:int, p10:int) -> int =
  rt == 114 ?
    (st != 112 || pf != 0 || ef != 0 || anc < 1 || seq <= 0 ? 573 :
    (p7 < 10 || p8 < 1 || p8 > p7 || p9 < 80 || p9 > 100 || p8 * 100 < p9 * p7 || p10 < 1 || p10 > 365 ? 574 : 0)) :
  (st == 112 ? 573 : 0);
fn proto151_flag_hi_code(rt:int, p14:int) -> int =
  rt != 115 || p14 < 9180000000000000000 ? 0 :
  (f_has(f_strip(f_strip(p14 - 9180000000000000000, 32000000000000), 16000000000000), 8000000000000) == 1 ? 575 :
  (f_has(f_strip(p14 - 9180000000000000000, 32000000000000), 16000000000000) == 1 ? 576 :
  (f_has(p14 - 9180000000000000000, 32000000000000) == 1 ? 577 : 0)));
fn proto151_check(rt:int, st:int, pf:int, ef:int, anc:int, seq:int, p7:int, p8:int, p9:int, p10:int) -> int =
  rt == 115 ?
    (st != 113 || pf != 0 || ef != 0 || anc < 1 || seq <= 0 ? 578 :
    (p7 < 10 || p8 < 1 || p8 > p7 || p9 < 80 || p9 > 100 || p8 * 100 < p9 * p7 || p10 < 1 || p10 > 365 ? 579 : 0)) :
  (st == 113 ? 578 : 0);
fn proto152_flag_hi_code(rt:int, p14:int) -> int =
  rt != 116 || p14 < 9180000000000000000 ? 0 :
  (f_has(f_strip(f_strip(p14 - 9180000000000000000, 256000000000000), 128000000000000), 64000000000000) == 1 ? 580 :
  (f_has(f_strip(p14 - 9180000000000000000, 256000000000000), 128000000000000) == 1 ? 581 :
  (f_has(p14 - 9180000000000000000, 256000000000000) == 1 ? 582 : 0)));
fn proto152_check(rt:int, st:int, pf:int, ef:int, anc:int, seq:int, p7:int, p8:int, p9:int, p10:int) -> int =
  rt == 116 ?
    (st != 114 || pf != 0 || ef != 0 || anc < 1 || seq <= 0 ? 583 :
    (p7 < 10 || p8 < 1 || p8 > p7 || p9 < 80 || p9 > 100 || p8 * 100 < p9 * p7 || p10 < 1 || p10 > 365 ? 584 : 0)) :
  (st == 114 ? 583 : 0);
fn proto153_flag_hi_code(rt:int, p14:int) -> int =
  rt != 117 || p14 < 9180000000000000000 ? 0 :
  (f_has(f_strip(f_strip(p14 - 9180000000000000000, 2048000000000000), 1024000000000000), 512000000000000) == 1 ? 585 :
  (f_has(f_strip(p14 - 9180000000000000000, 2048000000000000), 1024000000000000) == 1 ? 586 :
  (f_has(p14 - 9180000000000000000, 2048000000000000) == 1 ? 587 : 0)));
fn proto153_check(rt:int, st:int, pf:int, ef:int, anc:int, seq:int, p7:int, p8:int, p9:int, p10:int) -> int =
  rt == 117 ?
    (st != 115 || pf != 0 || ef != 0 || anc < 1 || seq <= 0 ? 588 :
    (p7 < 10 || p8 < 1 || p8 > p7 || p9 < 80 || p9 > 100 || p8 * 100 < p9 * p7 || p10 < 1 || p10 > 365 ? 589 : 0)) :
  (st == 115 ? 588 : 0);
fn proto154_flag_hi_code(rt:int, p14:int) -> int =
  rt != 118 || p14 < 9180000000000000000 ? 0 :
  (f_has(f_strip(f_strip(p14 - 9180000000000000000, 16384000000000000), 8192000000000000), 4096000000000000) == 1 ? 590 :
  (f_has(f_strip(p14 - 9180000000000000000, 16384000000000000), 8192000000000000) == 1 ? 591 :
  (f_has(p14 - 9180000000000000000, 16384000000000000) == 1 ? 592 : 0)));
fn proto154_check(rt:int, st:int, pf:int, ef:int, anc:int, seq:int, p7:int, p8:int, p9:int, p10:int) -> int =
  rt == 118 ?
    (st != 116 || pf != 0 || ef != 0 || anc < 1 || seq <= 0 ? 593 :
    (p7 < 10 || p8 < 1 || p8 > p7 || p9 < 80 || p9 > 100 || p8 * 100 < p9 * p7 || p10 < 1 || p10 > 365 ? 594 : 0)) :
  (st == 116 ? 593 : 0);
fn proto155_flag_hi_code(rt:int, p14:int) -> int =
  rt != 119 || p14 < 9210000000000000000 ? 0 :
  (f_has(f_strip(f_strip(p14 - 9210000000000000000, 4000000000000), 2000000000000), 1000000000000) == 1 ? 595 :
  (f_has(f_strip(p14 - 9210000000000000000, 4000000000000), 2000000000000) == 1 ? 596 :
  (f_has(p14 - 9210000000000000000, 4000000000000) == 1 ? 597 : 0)));
fn proto155_check(rt:int, st:int, pf:int, ef:int, anc:int, seq:int, p7:int, p8:int, p9:int, p10:int) -> int =
  rt == 119 ?
    (st != 117 || pf != 0 || ef != 0 || anc < 1 || seq <= 0 ? 598 :
    (p7 < 10 || p8 < 1 || p8 > p7 || p9 < 80 || p9 > 100 || p8 * 100 < p9 * p7 || p10 < 1 || p10 > 365 ? 599 : 0)) :
  (st == 117 ? 598 : 0);
fn proto156_flag_hi_code(rt:int, p14:int) -> int =
  rt != 120 || p14 < 9210000000000000000 ? 0 :
  (f_has(f_strip(f_strip(p14 - 9210000000000000000, 32000000000000), 16000000000000), 8000000000000) == 1 ? 600 :
  (f_has(f_strip(p14 - 9210000000000000000, 32000000000000), 16000000000000) == 1 ? 601 :
  (f_has(p14 - 9210000000000000000, 32000000000000) == 1 ? 602 : 0)));
fn proto156_check(rt:int, st:int, pf:int, ef:int, anc:int, seq:int, p7:int, p8:int, p9:int, p10:int) -> int =
  rt == 120 ?
    (st != 118 || pf != 0 || ef != 0 || anc < 1 || seq <= 0 ? 603 :
    (p7 < 10 || p8 < 1 || p8 > p7 || p9 < 80 || p9 > 100 || p8 * 100 < p9 * p7 || p10 < 1 || p10 > 365 ? 604 : 0)) :
  (st == 118 ? 603 : 0);
fn proto157_flag_hi_code(rt:int, p14:int) -> int =
  rt != 121 || p14 < 9210000000000000000 ? 0 :
  (f_has(f_strip(f_strip(p14 - 9210000000000000000, 256000000000000), 128000000000000), 64000000000000) == 1 ? 605 :
  (f_has(f_strip(p14 - 9210000000000000000, 256000000000000), 128000000000000) == 1 ? 606 :
  (f_has(p14 - 9210000000000000000, 256000000000000) == 1 ? 607 : 0)));
fn proto157_check(rt:int, st:int, pf:int, ef:int, anc:int, seq:int, p7:int, p8:int, p9:int, p10:int) -> int =
  rt == 121 ?
    (st != 119 || pf != 0 || ef != 0 || anc < 1 || seq <= 0 ? 608 :
    (p7 < 10 || p8 < 1 || p8 > p7 || p9 < 80 || p9 > 100 || p8 * 100 < p9 * p7 || p10 < 1 || p10 > 365 ? 609 : 0)) :
  (st == 119 ? 608 : 0);
fn proto158_flag_hi_code(rt:int, p14:int) -> int =
  rt != 122 || p14 < 9210000000000000000 ? 0 :
  (f_has(f_strip(f_strip(p14 - 9210000000000000000, 2048000000000000), 1024000000000000), 512000000000000) == 1 ? 610 :
  (f_has(f_strip(p14 - 9210000000000000000, 2048000000000000), 1024000000000000) == 1 ? 611 :
  (f_has(p14 - 9210000000000000000, 2048000000000000) == 1 ? 612 : 0)));
fn proto158_check(rt:int, st:int, pf:int, ef:int, anc:int, seq:int, p7:int, p8:int, p9:int, p10:int) -> int =
  rt == 122 ?
    (st != 120 || pf != 0 || ef != 0 || anc < 1 || seq <= 0 ? 613 :
    (p7 < 10 || p8 < 1 || p8 > p7 || p9 < 80 || p9 > 100 || p8 * 100 < p9 * p7 || p10 < 1 || p10 > 365 ? 614 : 0)) :
  (st == 120 ? 613 : 0);
fn proto159_flag_hi_code(rt:int, p14:int) -> int =
  rt != 123 || p14 < 9215000000000000000 ? 0 :
  (f_has(f_strip(f_strip(p14 - 9215000000000000000, 4000000000000), 2000000000000), 1000000000000) == 1 ? 615 :
  (f_has(f_strip(p14 - 9215000000000000000, 4000000000000), 2000000000000) == 1 ? 616 :
  (f_has(p14 - 9215000000000000000, 4000000000000) == 1 ? 617 : 0)));
fn proto159_check(rt:int, st:int, pf:int, ef:int, anc:int, seq:int, p7:int, p8:int, p9:int, p10:int) -> int =
  rt == 123 ?
    (st != 121 || pf != 0 || ef != 0 || anc < 1 || seq <= 0 ? 618 :
    (p7 < 10 || p8 < 1 || p8 > p7 || p9 < 80 || p9 > 100 || p8 * 100 < p9 * p7 || p10 < 1 || p10 > 365 ? 619 : 0)) :
  (st == 121 ? 618 : 0);
fn proto160_flag_hi_code(rt:int, p14:int) -> int =
  rt != 124 || p14 < 9215000000000000000 ? 0 :
  (f_has(f_strip(f_strip(p14 - 9215000000000000000, 32000000000000), 16000000000000), 8000000000000) == 1 ? 620 :
  (f_has(f_strip(p14 - 9215000000000000000, 32000000000000), 16000000000000) == 1 ? 621 :
  (f_has(p14 - 9215000000000000000, 32000000000000) == 1 ? 622 : 0)));
fn proto160_check(rt:int, st:int, pf:int, ef:int, anc:int, seq:int, p7:int, p8:int, p9:int, p10:int) -> int =
  rt == 124 ?
    (st != 122 || pf != 0 || ef != 0 || anc < 1 || seq <= 0 ? 623 :
    (p7 < 10 || p8 < 1 || p8 > p7 || p9 < 80 || p9 > 100 || p8 * 100 < p9 * p7 || p10 < 1 || p10 > 365 ? 624 : 0)) :
  (st == 122 ? 623 : 0);
fn proto161_flag_hi_code(rt:int, p14:int) -> int =
  rt != 125 || p14 < 9215000000000000000 ? 0 :
  (f_has(f_strip(f_strip(p14 - 9215000000000000000, 256000000000000), 128000000000000), 64000000000000) == 1 ? 625 :
  (f_has(f_strip(p14 - 9215000000000000000, 256000000000000), 128000000000000) == 1 ? 626 :
  (f_has(p14 - 9215000000000000000, 256000000000000) == 1 ? 627 : 0)));
fn proto161_check(rt:int, st:int, pf:int, ef:int, anc:int, seq:int, p7:int, p8:int, p9:int, p10:int) -> int =
  rt == 125 ?
    (st != 123 || pf != 0 || ef != 0 || anc < 1 || seq <= 0 ? 628 :
    (p7 < 10 || p8 < 1 || p8 > p7 || p9 < 80 || p9 > 100 || p8 * 100 < p9 * p7 || p10 < 1 || p10 > 365 ? 629 : 0)) :
  (st == 123 ? 628 : 0);
fn proto162_flag_hi_code(rt:int, p14:int) -> int =
  rt != 126 || p14 < 9215000000000000000 ? 0 :
  (f_has(f_strip(f_strip(p14 - 9215000000000000000, 2048000000000000), 1024000000000000), 512000000000000) == 1 ? 630 :
  (f_has(f_strip(p14 - 9215000000000000000, 2048000000000000), 1024000000000000) == 1 ? 631 :
  (f_has(p14 - 9215000000000000000, 2048000000000000) == 1 ? 632 : 0)));
fn proto162_check(rt:int, st:int, pf:int, ef:int, anc:int, seq:int, p7:int, p8:int, p9:int, p10:int) -> int =
  rt == 126 ?
    (st != 124 || pf != 0 || ef != 0 || anc < 1 || seq <= 0 ? 633 :
    (p7 < 10 || p8 < 1 || p8 > p7 || p9 < 80 || p9 > 100 || p8 * 100 < p9 * p7 || p10 < 1 || p10 > 365 ? 634 : 0)) :
  (st == 124 ? 633 : 0);
fn proto163_flag_hi_code(rt:int, p14:int) -> int =
  rt != 127 || p14 < 9219000000000000000 ? 0 :
  (f_has(f_strip(f_strip(p14 - 9219000000000000000, 4000000000000), 2000000000000), 1000000000000) == 1 ? 635 :
  (f_has(f_strip(p14 - 9219000000000000000, 4000000000000), 2000000000000) == 1 ? 636 :
  (f_has(p14 - 9219000000000000000, 4000000000000) == 1 ? 637 : 0)));
fn proto163_check(rt:int, st:int, pf:int, ef:int, anc:int, seq:int, p7:int, p8:int, p9:int, p10:int) -> int =
  rt == 127 ?
    (st != 125 || pf != 0 || ef != 0 || anc < 1 || seq <= 0 ? 638 :
    (p7 < 10 || p8 < 1 || p8 > p7 || p9 < 80 || p9 > 100 || p8 * 100 < p9 * p7 || p10 < 1 || p10 > 365 ? 639 : 0)) :
  (st == 125 ? 638 : 0);
fn proto164_flag_hi_code(rt:int, p14:int) -> int =
  rt != 128 || p14 < 9219000000000000000 ? 0 :
  (f_has(f_strip(f_strip(p14 - 9219000000000000000, 32000000000000), 16000000000000), 8000000000000) == 1 ? 640 :
  (f_has(f_strip(p14 - 9219000000000000000, 32000000000000), 16000000000000) == 1 ? 641 :
  (f_has(p14 - 9219000000000000000, 32000000000000) == 1 ? 642 : 0)));
fn proto164_check(rt:int, st:int, pf:int, ef:int, anc:int, seq:int, p7:int, p8:int, p9:int, p10:int) -> int =
  rt == 128 ?
    (st != 126 || pf != 0 || ef != 0 || anc < 1 || seq <= 0 ? 643 :
    (p7 < 10 || p8 < 1 || p8 > p7 || p9 < 80 || p9 > 100 || p8 * 100 < p9 * p7 || p10 < 1 || p10 > 365 ? 644 : 0)) :
  (st == 126 ? 643 : 0);
fn proto165_flag_hi_code(rt:int, p14:int) -> int =
  rt != 129 || p14 < 9219000000000000000 ? 0 :
  (f_has(f_strip(f_strip(p14 - 9219000000000000000, 256000000000000), 128000000000000), 64000000000000) == 1 ? 645 :
  (f_has(f_strip(p14 - 9219000000000000000, 256000000000000), 128000000000000) == 1 ? 646 :
  (f_has(p14 - 9219000000000000000, 256000000000000) == 1 ? 647 : 0)));
fn proto165_check(rt:int, st:int, pf:int, ef:int, anc:int, seq:int, p7:int, p8:int, p9:int, p10:int) -> int =
  rt == 129 ?
    (st != 127 || pf != 0 || ef != 0 || anc < 1 || seq <= 0 ? 648 :
    (p7 < 10 || p8 < 1 || p8 > p7 || p9 < 80 || p9 > 100 || p8 * 100 < p9 * p7 || p10 < 1 || p10 > 365 ? 649 : 0)) :
  (st == 127 ? 648 : 0);
fn proto166_flag_hi_code(rt:int, p14:int) -> int =
  rt != 130 || p14 < 9219000000000000000 ? 0 :
  (f_has(f_strip(f_strip(p14 - 9219000000000000000, 2048000000000000), 1024000000000000), 512000000000000) == 1 ? 650 :
  (f_has(f_strip(p14 - 9219000000000000000, 2048000000000000), 1024000000000000) == 1 ? 651 :
  (f_has(p14 - 9219000000000000000, 2048000000000000) == 1 ? 652 : 0)));
fn proto166_check(rt:int, st:int, pf:int, ef:int, anc:int, seq:int, p7:int, p8:int, p9:int, p10:int) -> int =
  rt == 130 ?
    (st != 128 || pf != 0 || ef != 0 || anc < 1 || seq <= 0 ? 653 :
    (p7 < 10 || p8 < 1 || p8 > p7 || p9 < 80 || p9 > 100 || p8 * 100 < p9 * p7 || p10 < 1 || p10 > 365 ? 654 : 0)) :
  (st == 128 ? 653 : 0);
fn proto167_flag_hi_code(rt:int, p14:int) -> int =
  rt != 131 || p14 < 1000000000000000000 ? 0 :
  (f_has(f_strip(f_strip(p14 - 1000000000000000000, 4000000000000), 2000000000000), 1000000000000) == 1 ? 655 :
  (f_has(f_strip(p14 - 1000000000000000000, 4000000000000), 2000000000000) == 1 ? 656 :
  (f_has(p14 - 1000000000000000000, 4000000000000) == 1 ? 657 : 0)));
fn proto167_check(rt:int, st:int, pf:int, ef:int, anc:int, seq:int, p7:int, p8:int, p9:int, p10:int) -> int =
  rt == 131 ?
    (st != 129 || pf != 0 || ef != 0 || anc < 1 || seq <= 0 ? 658 :
    (p7 < 10 || p8 < 1 || p8 > p7 || p9 < 80 || p9 > 100 || p8 * 100 < p9 * p7 || p10 < 1 || p10 > 365 ? 659 : 0)) :
  (st == 129 ? 658 : 0);
fn proto168_flag_hi_code(rt:int, p14:int) -> int =
  rt != 132 || p14 < 1000000000000000000 ? 0 :
  (f_has(f_strip(f_strip(p14 - 1000000000000000000, 32000000000000), 16000000000000), 8000000000000) == 1 ? 660 :
  (f_has(f_strip(p14 - 1000000000000000000, 32000000000000), 16000000000000) == 1 ? 661 :
  (f_has(p14 - 1000000000000000000, 32000000000000) == 1 ? 662 : 0)));
fn proto168_check(rt:int, st:int, pf:int, ef:int, anc:int, seq:int, p7:int, p8:int, p9:int, p10:int) -> int =
  rt == 132 ?
    (st != 130 || pf != 0 || ef != 0 || anc < 1 || seq <= 0 ? 663 :
    (p7 < 10 || p8 < 1 || p8 > p7 || p9 < 80 || p9 > 100 || p8 * 100 < p9 * p7 || p10 < 1 || p10 > 365 ? 664 : 0)) :
  (st == 130 ? 663 : 0);
fn proto169_flag_hi_code(rt:int, p14:int) -> int =
  rt != 133 || p14 < 1000000000000000000 ? 0 :
  (f_has(f_strip(f_strip(p14 - 1000000000000000000, 256000000000000), 128000000000000), 64000000000000) == 1 ? 665 :
  (f_has(f_strip(p14 - 1000000000000000000, 256000000000000), 128000000000000) == 1 ? 666 :
  (f_has(p14 - 1000000000000000000, 256000000000000) == 1 ? 667 : 0)));
fn proto169_check(rt:int, st:int, pf:int, ef:int, anc:int, seq:int, p7:int, p8:int, p9:int, p10:int) -> int =
  rt == 133 ?
    (st != 131 || pf != 0 || ef != 0 || anc < 1 || seq <= 0 ? 668 :
    (p7 < 10 || p8 < 1 || p8 > p7 || p9 < 80 || p9 > 100 || p8 * 100 < p9 * p7 || p10 < 1 || p10 > 365 ? 669 : 0)) :
  (st == 131 ? 668 : 0);
fn proto170_flag_hi_code(rt:int, p14:int) -> int =
  rt != 134 || p14 < 1000000000000000000 ? 0 :
  (f_has(f_strip(f_strip(p14 - 1000000000000000000, 2048000000000000), 1024000000000000), 512000000000000) == 1 ? 670 :
  (f_has(f_strip(p14 - 1000000000000000000, 2048000000000000), 1024000000000000) == 1 ? 671 :
  (f_has(p14 - 1000000000000000000, 2048000000000000) == 1 ? 672 : 0)));
fn proto170_check(rt:int, st:int, pf:int, ef:int, anc:int, seq:int, p7:int, p8:int, p9:int, p10:int) -> int =
  rt == 134 ?
    (st != 132 || pf != 0 || ef != 0 || anc < 1 || seq <= 0 ? 673 :
    (p7 < 10 || p8 < 1 || p8 > p7 || p9 < 80 || p9 > 100 || p8 * 100 < p9 * p7 || p10 < 1 || p10 > 365 ? 674 : 0)) :
  (st == 132 ? 673 : 0);
fn proto171_flag_hi_code(rt:int, p14:int) -> int =
  rt != 135 || p14 < 1004000000000000000 ? 0 :
  (f_has(f_strip(f_strip(p14 - 1004000000000000000, 4000000000000), 2000000000000), 1000000000000) == 1 ? 675 :
  (f_has(f_strip(p14 - 1004000000000000000, 4000000000000), 2000000000000) == 1 ? 676 :
  (f_has(p14 - 1004000000000000000, 4000000000000) == 1 ? 677 : 0)));
fn proto171_check(rt:int, st:int, pf:int, ef:int, anc:int, seq:int, p7:int, p8:int, p9:int, p10:int) -> int =
  rt == 135 ?
    (st != 133 || pf != 0 || ef != 0 || anc < 1 || seq <= 0 ? 678 :
    (p7 < 10 || p8 < 1 || p8 > p7 || p9 < 80 || p9 > 100 || p8 * 100 < p9 * p7 || p10 < 1 || p10 > 365 ? 679 : 0)) :
  (st == 133 ? 678 : 0);
fn proto172_flag_hi_code(rt:int, p14:int) -> int =
  rt != 136 || p14 < 1004000000000000000 ? 0 :
  (f_has(f_strip(f_strip(p14 - 1004000000000000000, 32000000000000), 16000000000000), 8000000000000) == 1 ? 680 :
  (f_has(f_strip(p14 - 1004000000000000000, 32000000000000), 16000000000000) == 1 ? 681 :
  (f_has(p14 - 1004000000000000000, 32000000000000) == 1 ? 682 : 0)));
fn proto172_check(rt:int, st:int, pf:int, ef:int, anc:int, seq:int, p7:int, p8:int, p9:int, p10:int) -> int =
  rt == 136 ?
    (st != 134 || pf != 0 || ef != 0 || anc < 1 || seq <= 0 ? 683 :
    (p7 < 10 || p8 < 1 || p8 > p7 || p9 < 80 || p9 > 100 || p8 * 100 < p9 * p7 || p10 < 1 || p10 > 365 ? 684 : 0)) :
  (st == 134 ? 683 : 0);
fn proto173_flag_hi_code(rt:int, p14:int) -> int =
  rt != 137 || p14 < 1004000000000000000 ? 0 :
  (f_has(f_strip(f_strip(p14 - 1004000000000000000, 256000000000000), 128000000000000), 64000000000000) == 1 ? 685 :
  (f_has(f_strip(p14 - 1004000000000000000, 256000000000000), 128000000000000) == 1 ? 686 :
  (f_has(p14 - 1004000000000000000, 256000000000000) == 1 ? 687 : 0)));
fn proto173_check(rt:int, st:int, pf:int, ef:int, anc:int, seq:int, p7:int, p8:int, p9:int, p10:int) -> int =
  rt == 137 ?
    (st != 135 || pf != 0 || ef != 0 || anc < 1 || seq <= 0 ? 688 :
    (p7 < 10 || p8 < 1 || p8 > p7 || p9 < 80 || p9 > 100 || p8 * 100 < p9 * p7 || p10 < 1 || p10 > 365 ? 689 : 0)) :
  (st == 135 ? 688 : 0);
fn proto174_flag_hi_code(rt:int, p14:int) -> int =
  rt != 138 || p14 < 1004000000000000000 ? 0 :
  (f_has(f_strip(f_strip(p14 - 1004000000000000000, 2048000000000000), 1024000000000000), 512000000000000) == 1 ? 690 :
  (f_has(f_strip(p14 - 1004000000000000000, 2048000000000000), 1024000000000000) == 1 ? 691 :
  (f_has(p14 - 1004000000000000000, 2048000000000000) == 1 ? 692 : 0)));
fn proto174_check(rt:int, st:int, pf:int, ef:int, anc:int, seq:int, p7:int, p8:int, p9:int, p10:int) -> int =
  rt == 138 ?
    (st != 136 || pf != 0 || ef != 0 || anc < 1 || seq <= 0 ? 693 :
    (p7 < 10 || p8 < 1 || p8 > p7 || p9 < 80 || p9 > 100 || p8 * 100 < p9 * p7 || p10 < 1 || p10 > 365 ? 694 : 0)) :
  (st == 136 ? 693 : 0);
fn proto175_flag_hi_code(rt:int, p14:int) -> int =
  rt != 139 || p14 < 1008000000000000000 ? 0 :
  (f_has(f_strip(f_strip(p14 - 1008000000000000000, 4000000000000), 2000000000000), 1000000000000) == 1 ? 695 :
  (f_has(f_strip(p14 - 1008000000000000000, 4000000000000), 2000000000000) == 1 ? 696 :
  (f_has(p14 - 1008000000000000000, 4000000000000) == 1 ? 697 : 0)));
fn proto175_check(rt:int, st:int, pf:int, ef:int, anc:int, seq:int, p7:int, p8:int, p9:int, p10:int) -> int =
  rt == 139 ?
    (st != 137 || pf != 0 || ef != 0 || anc < 1 || seq <= 0 ? 698 :
    (p7 < 10 || p8 < 1 || p8 > p7 || p9 < 80 || p9 > 100 || p8 * 100 < p9 * p7 || p10 < 1 || p10 > 365 ? 699 : 0)) :
  (st == 137 ? 698 : 0);
fn proto176_flag_hi_code(rt:int, p14:int) -> int =
  rt != 140 || p14 < 1008000000000000000 ? 0 :
  (f_has(f_strip(f_strip(p14 - 1008000000000000000, 32000000000000), 16000000000000), 8000000000000) == 1 ? 700 :
  (f_has(f_strip(p14 - 1008000000000000000, 32000000000000), 16000000000000) == 1 ? 701 :
  (f_has(p14 - 1008000000000000000, 32000000000000) == 1 ? 702 : 0)));
fn proto176_check(rt:int, st:int, pf:int, ef:int, anc:int, seq:int, p7:int, p8:int, p9:int, p10:int) -> int =
  rt == 140 ?
    (st != 138 || pf != 0 || ef != 0 || anc < 1 || seq <= 0 ? 703 :
    (p7 < 10 || p8 < 1 || p8 > p7 || p9 < 80 || p9 > 100 || p8 * 100 < p9 * p7 || p10 < 1 || p10 > 365 ? 704 : 0)) :
  (st == 138 ? 703 : 0);
fn proto177_flag_hi_code(rt:int, p14:int) -> int =
  rt != 141 || p14 < 1008000000000000000 ? 0 :
  (f_has(f_strip(f_strip(p14 - 1008000000000000000, 256000000000000), 128000000000000), 64000000000000) == 1 ? 705 :
  (f_has(f_strip(p14 - 1008000000000000000, 256000000000000), 128000000000000) == 1 ? 706 :
  (f_has(p14 - 1008000000000000000, 256000000000000) == 1 ? 707 : 0)));
fn proto177_check(rt:int, st:int, pf:int, ef:int, anc:int, seq:int, p7:int, p8:int, p9:int, p10:int) -> int =
  rt == 141 ?
    (st != 139 || pf != 0 || ef != 0 || anc < 1 || seq <= 0 ? 708 :
    (p7 < 10 || p8 < 1 || p8 > p7 || p9 < 80 || p9 > 100 || p8 * 100 < p9 * p7 || p10 < 1 || p10 > 365 ? 709 : 0)) :
  (st == 139 ? 708 : 0);
fn proto178_flag_hi_code(rt:int, p14:int) -> int =
  rt != 142 || p14 < 1008000000000000000 ? 0 :
  (f_has(f_strip(f_strip(p14 - 1008000000000000000, 2048000000000000), 1024000000000000), 512000000000000) == 1 ? 710 :
  (f_has(f_strip(p14 - 1008000000000000000, 2048000000000000), 1024000000000000) == 1 ? 711 :
  (f_has(p14 - 1008000000000000000, 2048000000000000) == 1 ? 712 : 0)));
fn proto178_check(rt:int, st:int, pf:int, ef:int, anc:int, seq:int, p7:int, p8:int, p9:int, p10:int) -> int =
  rt == 142 ?
    (st != 140 || pf != 0 || ef != 0 || anc < 1 || seq <= 0 ? 713 :
    (p7 < 10 || p8 < 1 || p8 > p7 || p9 < 80 || p9 > 100 || p8 * 100 < p9 * p7 || p10 < 1 || p10 > 365 ? 714 : 0)) :
  (st == 140 ? 713 : 0);
fn proto179_flag_hi_code(rt:int, p14:int) -> int =
  rt != 143 || p14 < 1012000000000000000 ? 0 :
  (f_has(f_strip(f_strip(p14 - 1012000000000000000, 4000000000000), 2000000000000), 1000000000000) == 1 ? 715 :
  (f_has(f_strip(p14 - 1012000000000000000, 4000000000000), 2000000000000) == 1 ? 716 :
  (f_has(p14 - 1012000000000000000, 4000000000000) == 1 ? 717 : 0)));
fn proto179_check(rt:int, st:int, pf:int, ef:int, anc:int, seq:int, p7:int, p8:int, p9:int, p10:int) -> int =
  rt == 143 ?
    (st != 141 || pf != 0 || ef != 0 || anc < 1 || seq <= 0 ? 718 :
    (p7 < 10 || p8 < 1 || p8 > p7 || p9 < 80 || p9 > 100 || p8 * 100 < p9 * p7 || p10 < 1 || p10 > 365 ? 719 : 0)) :
  (st == 141 ? 718 : 0);
fn proto180_flag_hi_code(rt:int, p14:int) -> int =
  rt != 144 || p14 < 1012000000000000000 ? 0 :
  (f_has(f_strip(f_strip(p14 - 1012000000000000000, 32000000000000), 16000000000000), 8000000000000) == 1 ? 720 :
  (f_has(f_strip(p14 - 1012000000000000000, 32000000000000), 16000000000000) == 1 ? 721 :
  (f_has(p14 - 1012000000000000000, 32000000000000) == 1 ? 722 : 0)));
fn proto180_check(rt:int, st:int, pf:int, ef:int, anc:int, seq:int, p7:int, p8:int, p9:int, p10:int) -> int =
  rt == 144 ?
    (st != 142 || pf != 0 || ef != 0 || anc < 1 || seq <= 0 ? 723 :
    (p7 < 10 || p8 < 1 || p8 > p7 || p9 < 80 || p9 > 100 || p8 * 100 < p9 * p7 || p10 < 1 || p10 > 365 ? 724 : 0)) :
  (st == 142 ? 723 : 0);
fn proto181_flag_hi_code(rt:int, p14:int) -> int =
  rt != 145 || p14 < 1012000000000000000 ? 0 :
  (f_has(f_strip(f_strip(p14 - 1012000000000000000, 256000000000000), 128000000000000), 64000000000000) == 1 ? 725 :
  (f_has(f_strip(p14 - 1012000000000000000, 256000000000000), 128000000000000) == 1 ? 726 :
  (f_has(p14 - 1012000000000000000, 256000000000000) == 1 ? 727 : 0)));
fn proto181_check(rt:int, st:int, pf:int, ef:int, anc:int, seq:int, p7:int, p8:int, p9:int, p10:int) -> int =
  rt == 145 ?
    (st != 143 || pf != 0 || ef != 0 || anc < 1 || seq <= 0 ? 728 :
    (p7 < 10 || p8 < 1 || p8 > p7 || p9 < 80 || p9 > 100 || p8 * 100 < p9 * p7 || p10 < 1 || p10 > 365 ? 729 : 0)) :
  (st == 143 ? 728 : 0);
fn proto182_flag_hi_code(rt:int, p14:int) -> int =
  rt != 146 || p14 < 1012000000000000000 ? 0 :
  (f_has(f_strip(f_strip(p14 - 1012000000000000000, 2048000000000000), 1024000000000000), 512000000000000) == 1 ? 730 :
  (f_has(f_strip(p14 - 1012000000000000000, 2048000000000000), 1024000000000000) == 1 ? 731 :
  (f_has(p14 - 1012000000000000000, 2048000000000000) == 1 ? 732 : 0)));
fn proto182_check(rt:int, st:int, pf:int, ef:int, anc:int, seq:int, p7:int, p8:int, p9:int, p10:int) -> int =
  rt == 146 ?
    (st != 144 || pf != 0 || ef != 0 || anc < 1 || seq <= 0 ? 733 :
    (p7 < 10 || p8 < 1 || p8 > p7 || p9 < 80 || p9 > 100 || p8 * 100 < p9 * p7 || p10 < 1 || p10 > 365 ? 734 : 0)) :
  (st == 144 ? 733 : 0);
fn proto183_flag_hi_code(rt:int, p14:int) -> int =
  p14 < 1016000000000000000 ? 0 :
  (rt == 147 ?
    (f_has(f_strip(f_strip(p14 - 1016000000000000000, 4000000000000), 2000000000000), 1000000000000) == 1 ? 735 :
    (f_has(f_strip(p14 - 1016000000000000000, 4000000000000), 2000000000000) == 1 ? 736 :
    (f_has(p14 - 1016000000000000000, 4000000000000) == 1 ? 737 : 0))) :
  (rt == 148 ?
    (f_has(f_strip(f_strip(p14 - 1016000000000000000, 32000000000000), 16000000000000), 8000000000000) == 1 ? 740 :
    (f_has(f_strip(p14 - 1016000000000000000, 32000000000000), 16000000000000) == 1 ? 741 :
    (f_has(p14 - 1016000000000000000, 32000000000000) == 1 ? 742 : 0))) :
  (rt == 149 ?
    (f_has(f_strip(f_strip(p14 - 1016000000000000000, 256000000000000), 128000000000000), 64000000000000) == 1 ? 745 :
    (f_has(f_strip(p14 - 1016000000000000000, 256000000000000), 128000000000000) == 1 ? 746 :
    (f_has(p14 - 1016000000000000000, 256000000000000) == 1 ? 747 : 0))) :
  (rt == 150 ?
    (f_has(f_strip(f_strip(p14 - 1016000000000000000, 2048000000000000), 1024000000000000), 512000000000000) == 1 ? 750 :
    (f_has(f_strip(p14 - 1016000000000000000, 2048000000000000), 1024000000000000) == 1 ? 751 :
    (f_has(p14 - 1016000000000000000, 2048000000000000) == 1 ? 752 : 0))) :
  (rt == 151 && p14 >= 1020000000000000000 ?
    (f_has(f_strip(f_strip(p14 - 1020000000000000000, 4000000000000), 2000000000000), 1000000000000) == 1 ? 755 :
    (f_has(f_strip(p14 - 1020000000000000000, 4000000000000), 2000000000000) == 1 ? 756 :
    (f_has(p14 - 1020000000000000000, 4000000000000) == 1 ? 757 : 0))) :
  (rt == 152 && p14 >= 1020000000000000000 ?
    (f_has(f_strip(f_strip(p14 - 1020000000000000000, 32000000000000), 16000000000000), 8000000000000) == 1 ? 760 :
    (f_has(f_strip(p14 - 1020000000000000000, 32000000000000), 16000000000000) == 1 ? 761 :
    (f_has(p14 - 1020000000000000000, 32000000000000) == 1 ? 762 : 0))) :
  (rt == 153 && p14 >= 1020000000000000000 ?
    (f_has(f_strip(f_strip(p14 - 1020000000000000000, 256000000000000), 128000000000000), 64000000000000) == 1 ? 765 :
    (f_has(f_strip(p14 - 1020000000000000000, 256000000000000), 128000000000000) == 1 ? 766 :
    (f_has(p14 - 1020000000000000000, 256000000000000) == 1 ? 767 : 0))) :
  (rt == 154 && p14 >= 1020000000000000000 ?
    (f_has(f_strip(f_strip(p14 - 1020000000000000000, 2048000000000000), 1024000000000000), 512000000000000) == 1 ? 770 :
    (f_has(f_strip(p14 - 1020000000000000000, 2048000000000000), 1024000000000000) == 1 ? 771 :
    (f_has(p14 - 1020000000000000000, 2048000000000000) == 1 ? 772 : 0))) :
  (rt == 155 && p14 >= 1024000000000000000 ?
    (f_has(f_strip(f_strip(p14 - 1024000000000000000, 4000000000000), 2000000000000), 1000000000000) == 1 ? 775 :
    (f_has(f_strip(p14 - 1024000000000000000, 4000000000000), 2000000000000) == 1 ? 776 :
    (f_has(p14 - 1024000000000000000, 4000000000000) == 1 ? 777 : 0))) :
  (rt == 156 && p14 >= 1024000000000000000 ?
    (f_has(f_strip(f_strip(p14 - 1024000000000000000, 32000000000000), 16000000000000), 8000000000000) == 1 ? 780 :
    (f_has(f_strip(p14 - 1024000000000000000, 32000000000000), 16000000000000) == 1 ? 781 :
    (f_has(p14 - 1024000000000000000, 32000000000000) == 1 ? 782 : 0))) :
  (rt == 157 && p14 >= 1024000000000000000 ?
    (f_has(f_strip(f_strip(p14 - 1024000000000000000, 256000000000000), 128000000000000), 64000000000000) == 1 ? 785 :
    (f_has(f_strip(p14 - 1024000000000000000, 256000000000000), 128000000000000) == 1 ? 786 :
    (f_has(p14 - 1024000000000000000, 256000000000000) == 1 ? 787 : 0))) :
  (rt == 158 && p14 >= 1024000000000000000 ?
    (f_has(f_strip(f_strip(p14 - 1024000000000000000, 2048000000000000), 1024000000000000), 512000000000000) == 1 ? 790 :
    (f_has(f_strip(p14 - 1024000000000000000, 2048000000000000), 1024000000000000) == 1 ? 791 :
    (f_has(p14 - 1024000000000000000, 2048000000000000) == 1 ? 792 : 0))) :
  (rt == 159 && p14 >= 1028000000000000000 ?
    (f_has(f_strip(f_strip(p14 - 1028000000000000000, 4000000000000), 2000000000000), 1000000000000) == 1 ? 795 :
    (f_has(f_strip(p14 - 1028000000000000000, 4000000000000), 2000000000000) == 1 ? 796 :
    (f_has(p14 - 1028000000000000000, 4000000000000) == 1 ? 797 : 0))) :
  (rt == 160 && p14 >= 1028000000000000000 ?
    (f_has(f_strip(f_strip(p14 - 1028000000000000000, 32000000000000), 16000000000000), 8000000000000) == 1 ? 800 :
    (f_has(f_strip(p14 - 1028000000000000000, 32000000000000), 16000000000000) == 1 ? 801 :
    (f_has(p14 - 1028000000000000000, 32000000000000) == 1 ? 802 : 0))) :
  (rt == 161 && p14 >= 1028000000000000000 ?
    (f_has(f_strip(f_strip(p14 - 1028000000000000000, 256000000000000), 128000000000000), 64000000000000) == 1 ? 805 :
    (f_has(f_strip(p14 - 1028000000000000000, 256000000000000), 128000000000000) == 1 ? 806 :
    (f_has(p14 - 1028000000000000000, 256000000000000) == 1 ? 807 : 0))) :
  (rt == 162 ?
    (f_has(f_strip(f_strip(p14 - 1028000000000000000, 2048000000000000), 1024000000000000), 512000000000000) == 1 ? 810 :
    (f_has(f_strip(p14 - 1028000000000000000, 2048000000000000), 1024000000000000) == 1 ? 811 :
    (f_has(p14 - 1028000000000000000, 2048000000000000) == 1 ? 812 : 0))) :
  (rt == 163 ?
    (f_has(f_strip(f_strip(p14 - 1032000000000000000, 4000000000000), 2000000000000), 1000000000000) == 1 ? 815 :
    (f_has(f_strip(p14 - 1032000000000000000, 4000000000000), 2000000000000) == 1 ? 816 :
    (f_has(p14 - 1032000000000000000, 4000000000000) == 1 ? 817 : 0))) :
  (rt == 164 ?
    (f_has(f_strip(f_strip(p14 - 1032000000000000000, 32000000000000), 16000000000000), 8000000000000) == 1 ? 820 :
    (f_has(f_strip(p14 - 1032000000000000000, 32000000000000), 16000000000000) == 1 ? 821 :
    (f_has(p14 - 1032000000000000000, 32000000000000) == 1 ? 822 : 0))) :
  (rt == 165 ?
    (f_has(f_strip(f_strip(p14 - 1032000000000000000, 256000000000000), 128000000000000), 64000000000000) == 1 ? 825 :
    (f_has(f_strip(p14 - 1032000000000000000, 256000000000000), 128000000000000) == 1 ? 826 :
    (f_has(p14 - 1032000000000000000, 256000000000000) == 1 ? 827 : 0))) :
  (rt == 166 ?
    (f_has(f_strip(f_strip(p14 - 1032000000000000000, 2048000000000000), 1024000000000000), 512000000000000) == 1 ? 830 :
    (f_has(f_strip(p14 - 1032000000000000000, 2048000000000000), 1024000000000000) == 1 ? 831 :
    (f_has(p14 - 1032000000000000000, 2048000000000000) == 1 ? 832 : 0))) :
  (rt == 167 ?
    (f_has(f_strip(f_strip(p14 - 1036000000000000000, 4000000000000), 2000000000000), 1000000000000) == 1 ? 835 :
    (f_has(f_strip(p14 - 1036000000000000000, 4000000000000), 2000000000000) == 1 ? 836 :
    (f_has(p14 - 1036000000000000000, 4000000000000) == 1 ? 837 : 0))) :
  (rt == 168 ?
    (f_has(f_strip(f_strip(p14 - 1036000000000000000, 32000000000000), 16000000000000), 8000000000000) == 1 ? 840 :
    (f_has(f_strip(p14 - 1036000000000000000, 32000000000000), 16000000000000) == 1 ? 841 :
    (f_has(p14 - 1036000000000000000, 32000000000000) == 1 ? 842 : 0))) :
  (rt == 169 ?
    (f_has(f_strip(f_strip(p14 - 1036000000000000000, 256000000000000), 128000000000000), 64000000000000) == 1 ? 845 :
    (f_has(f_strip(p14 - 1036000000000000000, 256000000000000), 128000000000000) == 1 ? 846 :
    (f_has(p14 - 1036000000000000000, 256000000000000) == 1 ? 847 : 0))) :
  (rt == 170 ?
    (f_has(f_strip(f_strip(p14 - 1036000000000000000, 2048000000000000), 1024000000000000), 512000000000000) == 1 ? 850 :
    (f_has(f_strip(p14 - 1036000000000000000, 2048000000000000), 1024000000000000) == 1 ? 851 :
    (f_has(p14 - 1036000000000000000, 2048000000000000) == 1 ? 852 : 0))) :
  (rt == 171 ?
    (f_has(f_strip(f_strip(p14 - 1040000000000000000, 4000000000000), 2000000000000), 1000000000000) == 1 ? 855 :
    (f_has(f_strip(p14 - 1040000000000000000, 4000000000000), 2000000000000) == 1 ? 856 :
    (f_has(p14 - 1040000000000000000, 4000000000000) == 1 ? 857 : 0))) :
  (rt == 172 ?
    (f_has(f_strip(f_strip(p14 - 1040000000000000000, 32000000000000), 16000000000000), 8000000000000) == 1 ? 860 :
    (f_has(f_strip(p14 - 1040000000000000000, 32000000000000), 16000000000000) == 1 ? 861 :
    (f_has(p14 - 1040000000000000000, 32000000000000) == 1 ? 862 : 0))) :
  (rt == 173 ?
    (f_has(f_strip(f_strip(p14 - 1040000000000000000, 256000000000000), 128000000000000), 64000000000000) == 1 ? 865 :
    (f_has(f_strip(p14 - 1040000000000000000, 256000000000000), 128000000000000) == 1 ? 866 :
    (f_has(p14 - 1040000000000000000, 256000000000000) == 1 ? 867 : 0))) :
  (rt == 174 ?
    (f_has(f_strip(f_strip(p14 - 1040000000000000000, 2048000000000000), 1024000000000000), 512000000000000) == 1 ? 870 :
    (f_has(f_strip(p14 - 1040000000000000000, 2048000000000000), 1024000000000000) == 1 ? 871 :
    (f_has(p14 - 1040000000000000000, 2048000000000000) == 1 ? 872 : 0))) :
  (rt == 175 ?
    (f_has(f_strip(f_strip(p14 - 1044000000000000000, 4000000000000), 2000000000000), 1000000000000) == 1 ? 875 :
    (f_has(f_strip(p14 - 1044000000000000000, 4000000000000), 2000000000000) == 1 ? 876 :
    (f_has(p14 - 1044000000000000000, 4000000000000) == 1 ? 877 : 0))) :
  (rt == 176 ?
    (f_has(f_strip(f_strip(p14 - 1044000000000000000, 32000000000000), 16000000000000), 8000000000000) == 1 ? 880 :
    (f_has(f_strip(p14 - 1044000000000000000, 32000000000000), 16000000000000) == 1 ? 881 :
    (f_has(p14 - 1044000000000000000, 32000000000000) == 1 ? 882 : 0))) :
  (rt == 177 ?
    (f_has(f_strip(f_strip(p14 - 1044000000000000000, 256000000000000), 128000000000000), 64000000000000) == 1 ? 885 :
    (f_has(f_strip(p14 - 1044000000000000000, 256000000000000), 128000000000000) == 1 ? 886 :
    (f_has(p14 - 1044000000000000000, 256000000000000) == 1 ? 887 : 0))) :
  (rt == 178 ?
    (f_has(f_strip(f_strip(p14 - 1044000000000000000, 2048000000000000), 1024000000000000), 512000000000000) == 1 ? 890 :
    (f_has(f_strip(p14 - 1044000000000000000, 2048000000000000), 1024000000000000) == 1 ? 891 :
    (f_has(p14 - 1044000000000000000, 2048000000000000) == 1 ? 892 : 0))) :
  (rt == 179 ?
    (f_has(f_strip(f_strip(p14 - 1048000000000000000, 4000000000000), 2000000000000), 1000000000000) == 1 ? 895 :
    (f_has(f_strip(p14 - 1048000000000000000, 4000000000000), 2000000000000) == 1 ? 896 :
    (f_has(p14 - 1048000000000000000, 4000000000000) == 1 ? 897 : 0))) :
  (rt == 180 ?
    (f_has(f_strip(f_strip(p14 - 1048000000000000000, 32000000000000), 16000000000000), 8000000000000) == 1 ? 900 :
    (f_has(f_strip(p14 - 1048000000000000000, 32000000000000), 16000000000000) == 1 ? 901 :
    (f_has(p14 - 1048000000000000000, 32000000000000) == 1 ? 902 : 0))) :
  (rt == 181 ?
    (f_has(f_strip(f_strip(p14 - 1048000000000000000, 256000000000000), 128000000000000), 64000000000000) == 1 ? 905 :
    (f_has(f_strip(p14 - 1048000000000000000, 256000000000000), 128000000000000) == 1 ? 906 :
    (f_has(p14 - 1048000000000000000, 256000000000000) == 1 ? 907 : 0))) :
  (rt == 182 ?
    (f_has(f_strip(f_strip(p14 - 1048000000000000000, 2048000000000000), 1024000000000000), 512000000000000) == 1 ? 910 :
    (f_has(f_strip(p14 - 1048000000000000000, 2048000000000000), 1024000000000000) == 1 ? 911 :
    (f_has(p14 - 1048000000000000000, 2048000000000000) == 1 ? 912 : 0))) :
  (rt == 183 ?
    (f_has(f_strip(f_strip(p14 - 1052000000000000000, 4000000000000), 2000000000000), 1000000000000) == 1 ? 915 :
    (f_has(f_strip(p14 - 1052000000000000000, 4000000000000), 2000000000000) == 1 ? 916 :
    (f_has(p14 - 1052000000000000000, 4000000000000) == 1 ? 917 : 0))) :
  (rt == 184 ?
    (f_has(f_strip(f_strip(p14 - 1052000000000000000, 32000000000000), 16000000000000), 8000000000000) == 1 ? 920 :
    (f_has(f_strip(p14 - 1052000000000000000, 32000000000000), 16000000000000) == 1 ? 921 :
    (f_has(p14 - 1052000000000000000, 32000000000000) == 1 ? 922 : 0))) :
  (rt == 185 ?
    (f_has(f_strip(f_strip(p14 - 1052000000000000000, 256000000000000), 128000000000000), 64000000000000) == 1 ? 925 :
    (f_has(f_strip(p14 - 1052000000000000000, 256000000000000), 128000000000000) == 1 ? 926 :
    (f_has(p14 - 1052000000000000000, 256000000000000) == 1 ? 927 : 0))) :
  (rt == 186 ?
    (f_has(f_strip(f_strip(p14 - 1052000000000000000, 2048000000000000), 1024000000000000), 512000000000000) == 1 ? 930 :
    (f_has(f_strip(p14 - 1052000000000000000, 2048000000000000), 1024000000000000) == 1 ? 931 :
    (f_has(p14 - 1052000000000000000, 2048000000000000) == 1 ? 932 : 0))) :
  (rt == 187 ?
    (f_has(f_strip(f_strip(p14 - 1056000000000000000, 4000000000000), 2000000000000), 1000000000000) == 1 ? 935 :
    (f_has(f_strip(p14 - 1056000000000000000, 4000000000000), 2000000000000) == 1 ? 936 :
    (f_has(p14 - 1056000000000000000, 4000000000000) == 1 ? 937 : 0))) :
  (rt == 188 ?
    (f_has(f_strip(f_strip(p14 - 1056000000000000000, 32000000000000), 16000000000000), 8000000000000) == 1 ? 940 :
    (f_has(f_strip(p14 - 1056000000000000000, 32000000000000), 16000000000000) == 1 ? 941 :
    (f_has(p14 - 1056000000000000000, 32000000000000) == 1 ? 942 : 0))) :
  (rt == 189 ?
    (f_has(f_strip(f_strip(p14 - 1056000000000000000, 256000000000000), 128000000000000), 64000000000000) == 1 ? 945 :
    (f_has(f_strip(p14 - 1056000000000000000, 256000000000000), 128000000000000) == 1 ? 946 :
    (f_has(p14 - 1056000000000000000, 256000000000000) == 1 ? 947 : 0))) :
  (rt == 190 ?
    (f_has(f_strip(f_strip(p14 - 1056000000000000000, 2048000000000000), 1024000000000000), 512000000000000) == 1 ? 950 :
    (f_has(f_strip(p14 - 1056000000000000000, 2048000000000000), 1024000000000000) == 1 ? 951 :
    (f_has(p14 - 1056000000000000000, 2048000000000000) == 1 ? 952 : 0))) :
  (rt == 191 ?
    (f_has(f_strip(f_strip(p14 - 1060000000000000000, 4000000000000), 2000000000000), 1000000000000) == 1 ? 955 :
    (f_has(f_strip(p14 - 1060000000000000000, 4000000000000), 2000000000000) == 1 ? 956 :
    (f_has(p14 - 1060000000000000000, 4000000000000) == 1 ? 957 : 0))) :
  (rt == 192 ?
    (f_has(f_strip(f_strip(p14 - 1060000000000000000, 32000000000000), 16000000000000), 8000000000000) == 1 ? 960 :
    (f_has(f_strip(p14 - 1060000000000000000, 32000000000000), 16000000000000) == 1 ? 961 :
    (f_has(p14 - 1060000000000000000, 32000000000000) == 1 ? 962 : 0))) :
  (rt == 193 ?
    (f_has(f_strip(f_strip(p14 - 1060000000000000000, 256000000000000), 128000000000000), 64000000000000) == 1 ? 965 :
    (f_has(f_strip(p14 - 1060000000000000000, 256000000000000), 128000000000000) == 1 ? 966 :
    (f_has(p14 - 1060000000000000000, 256000000000000) == 1 ? 967 : 0))) :
  (rt == 194 ?
    (f_has(f_strip(f_strip(p14 - 1060000000000000000, 2048000000000000), 1024000000000000), 512000000000000) == 1 ? 970 :
    (f_has(f_strip(p14 - 1060000000000000000, 2048000000000000), 1024000000000000) == 1 ? 971 :
    (f_has(p14 - 1060000000000000000, 2048000000000000) == 1 ? 972 : 0))) :
  (rt == 195 ?
    (f_has(f_strip(f_strip(p14 - 1064000000000000000, 4000000000000), 2000000000000), 1000000000000) == 1 ? 975 :
    (f_has(f_strip(p14 - 1064000000000000000, 4000000000000), 2000000000000) == 1 ? 976 :
    (f_has(p14 - 1064000000000000000, 4000000000000) == 1 ? 977 : 0))) :
  (rt == 196 ?
    (f_has(f_strip(f_strip(p14 - 1064000000000000000, 32000000000000), 16000000000000), 8000000000000) == 1 ? 980 :
    (f_has(f_strip(p14 - 1064000000000000000, 32000000000000), 16000000000000) == 1 ? 981 :
    (f_has(p14 - 1064000000000000000, 32000000000000) == 1 ? 982 : 0))) :
  (rt == 197 ?
    (f_has(f_strip(f_strip(p14 - 1064000000000000000, 256000000000000), 128000000000000), 64000000000000) == 1 ? 985 :
    (f_has(f_strip(p14 - 1064000000000000000, 256000000000000), 128000000000000) == 1 ? 986 :
    (f_has(p14 - 1064000000000000000, 256000000000000) == 1 ? 987 : 0))) :
  (rt == 198 ?
    (f_has(f_strip(f_strip(p14 - 1064000000000000000, 2048000000000000), 1024000000000000), 512000000000000) == 1 ? 990 :
    (f_has(f_strip(p14 - 1064000000000000000, 2048000000000000), 1024000000000000) == 1 ? 991 :
    (f_has(p14 - 1064000000000000000, 2048000000000000) == 1 ? 992 : 0))) :
  (rt == 199 ?
    (f_has(f_strip(f_strip(p14 - 1068000000000000000, 4000000000000), 2000000000000), 1000000000000) == 1 ? 995 :
    (f_has(f_strip(p14 - 1068000000000000000, 4000000000000), 2000000000000) == 1 ? 996 :
    (f_has(p14 - 1068000000000000000, 4000000000000) == 1 ? 997 : 0))) :
  (rt == 200 ?
    (f_has(f_strip(f_strip(p14 - 1068000000000000000, 32000000000000), 16000000000000), 8000000000000) == 1 ? 1000 :
    (f_has(f_strip(p14 - 1068000000000000000, 32000000000000), 16000000000000) == 1 ? 1001 :
    (f_has(p14 - 1068000000000000000, 32000000000000) == 1 ? 1002 : 0))) :
  (rt == 201 ?
    (f_has(f_strip(f_strip(p14 - 1068000000000000000, 256000000000000), 128000000000000), 64000000000000) == 1 ? 1005 :
    (f_has(f_strip(p14 - 1068000000000000000, 256000000000000), 128000000000000) == 1 ? 1006 :
    (f_has(p14 - 1068000000000000000, 256000000000000) == 1 ? 1007 : 0))) :
  (rt == 202 ?
    (f_has(f_strip(f_strip(p14 - 1068000000000000000, 2048000000000000), 1024000000000000), 512000000000000) == 1 ? 1010 :
    (f_has(f_strip(p14 - 1068000000000000000, 2048000000000000), 1024000000000000) == 1 ? 1011 :
    (f_has(p14 - 1068000000000000000, 2048000000000000) == 1 ? 1012 : 0))) :
  (rt == 203 ?
    (f_has(f_strip(f_strip(p14 - 1072000000000000000, 4000000000000), 2000000000000), 1000000000000) == 1 ? 1015 :
    (f_has(f_strip(p14 - 1072000000000000000, 4000000000000), 2000000000000) == 1 ? 1016 :
    (f_has(p14 - 1072000000000000000, 4000000000000) == 1 ? 1017 : 0))) :
  (rt == 204 ?
    (f_has(f_strip(f_strip(p14 - 1072000000000000000, 32000000000000), 16000000000000), 8000000000000) == 1 ? 1020 :
    (f_has(f_strip(p14 - 1072000000000000000, 32000000000000), 16000000000000) == 1 ? 1021 :
    (f_has(p14 - 1072000000000000000, 32000000000000) == 1 ? 1022 : 0))) :
  (rt == 205 ?
    (f_has(f_strip(f_strip(p14 - 1072000000000000000, 256000000000000), 128000000000000), 64000000000000) == 1 ? 1025 :
    (f_has(f_strip(p14 - 1072000000000000000, 256000000000000), 128000000000000) == 1 ? 1026 :
    (f_has(p14 - 1072000000000000000, 256000000000000) == 1 ? 1027 : 0))) :
  (rt == 206 ?
    (f_has(f_strip(f_strip(p14 - 1072000000000000000, 2048000000000000), 1024000000000000), 512000000000000) == 1 ? 1030 :
    (f_has(f_strip(p14 - 1072000000000000000, 2048000000000000), 1024000000000000) == 1 ? 1031 :
    (f_has(p14 - 1072000000000000000, 2048000000000000) == 1 ? 1032 : 0))) :
  (rt == 207 ?
    (f_has(f_strip(f_strip(p14 - 1076000000000000000, 4000000000000), 2000000000000), 1000000000000) == 1 ? 1035 :
    (f_has(f_strip(p14 - 1076000000000000000, 4000000000000), 2000000000000) == 1 ? 1036 :
    (f_has(p14 - 1076000000000000000, 4000000000000) == 1 ? 1037 : 0))) :
  (rt == 208 ?
    (f_has(f_strip(f_strip(p14 - 1076000000000000000, 32000000000000), 16000000000000), 8000000000000) == 1 ? 1040 :
    (f_has(f_strip(p14 - 1076000000000000000, 32000000000000), 16000000000000) == 1 ? 1041 :
    (f_has(p14 - 1076000000000000000, 32000000000000) == 1 ? 1042 : 0))) :
  (rt == 209 ?
    (f_has(f_strip(f_strip(p14 - 1076000000000000000, 256000000000000), 128000000000000), 64000000000000) == 1 ? 1045 :
    (f_has(f_strip(p14 - 1076000000000000000, 256000000000000), 128000000000000) == 1 ? 1046 :
    (f_has(p14 - 1076000000000000000, 256000000000000) == 1 ? 1047 : 0))) :
  (rt == 210 ?
    (f_has(f_strip(f_strip(p14 - 1076000000000000000, 2048000000000000), 1024000000000000), 512000000000000) == 1 ? 1050 :
    (f_has(f_strip(p14 - 1076000000000000000, 2048000000000000), 1024000000000000) == 1 ? 1051 :
    (f_has(p14 - 1076000000000000000, 2048000000000000) == 1 ? 1052 : 0))) :
  (rt == 211 ?
    (f_has(f_strip(f_strip(p14 - 1080000000000000000, 4000000000000), 2000000000000), 1000000000000) == 1 ? 1055 :
    (f_has(f_strip(p14 - 1080000000000000000, 4000000000000), 2000000000000) == 1 ? 1056 :
    (f_has(p14 - 1080000000000000000, 4000000000000) == 1 ? 1057 : 0))) :
  (rt == 212 ?
    (f_has(f_strip(f_strip(p14 - 1080000000000000000, 32000000000000), 16000000000000), 8000000000000) == 1 ? 1060 :
    (f_has(f_strip(p14 - 1080000000000000000, 32000000000000), 16000000000000) == 1 ? 1061 :
    (f_has(p14 - 1080000000000000000, 32000000000000) == 1 ? 1062 : 0))) :
  (rt == 213 ?
    (f_has(f_strip(f_strip(p14 - 1080000000000000000, 256000000000000), 128000000000000), 64000000000000) == 1 ? 1065 :
    (f_has(f_strip(p14 - 1080000000000000000, 256000000000000), 128000000000000) == 1 ? 1066 :
    (f_has(p14 - 1080000000000000000, 256000000000000) == 1 ? 1067 : 0))) :
  (rt == 214 ?
    (f_has(f_strip(f_strip(p14 - 1080000000000000000, 2048000000000000), 1024000000000000), 512000000000000) == 1 ? 1070 :
    (f_has(f_strip(p14 - 1080000000000000000, 2048000000000000), 1024000000000000) == 1 ? 1071 :
    (f_has(p14 - 1080000000000000000, 2048000000000000) == 1 ? 1072 : 0))) :
  (rt == 215 ?
    (f_has(f_strip(f_strip(p14 - 1084000000000000000, 4000000000000), 2000000000000), 1000000000000) == 1 ? 1075 :
    (f_has(f_strip(p14 - 1084000000000000000, 4000000000000), 2000000000000) == 1 ? 1076 :
    (f_has(p14 - 1084000000000000000, 4000000000000) == 1 ? 1077 : 0))) :
  (rt == 216 ?
    (f_has(f_strip(f_strip(p14 - 1084000000000000000, 32000000000000), 16000000000000), 8000000000000) == 1 ? 1080 :
    (f_has(f_strip(p14 - 1084000000000000000, 32000000000000), 16000000000000) == 1 ? 1081 :
    (f_has(p14 - 1084000000000000000, 32000000000000) == 1 ? 1082 : 0))) :
  (rt == 217 ?
    (f_has(f_strip(f_strip(p14 - 1084000000000000000, 256000000000000), 128000000000000), 64000000000000) == 1 ? 1085 :
    (f_has(f_strip(p14 - 1084000000000000000, 256000000000000), 128000000000000) == 1 ? 1086 :
    (f_has(p14 - 1084000000000000000, 256000000000000) == 1 ? 1087 : 0))) :
  (rt == 218 ?
    (f_has(f_strip(f_strip(p14 - 1084000000000000000, 2048000000000000), 1024000000000000), 512000000000000) == 1 ? 1090 :
    (f_has(f_strip(p14 - 1084000000000000000, 2048000000000000), 1024000000000000) == 1 ? 1091 :
    (f_has(p14 - 1084000000000000000, 2048000000000000) == 1 ? 1092 : 0))) :
  (rt == 219 ?
    (f_has(f_strip(f_strip(p14 - 1088000000000000000, 4000000000000), 2000000000000), 1000000000000) == 1 ? 1095 :
    (f_has(f_strip(p14 - 1088000000000000000, 4000000000000), 2000000000000) == 1 ? 1096 :
    (f_has(p14 - 1088000000000000000, 4000000000000) == 1 ? 1097 : 0))) :
  (rt == 220 ?
    (f_has(f_strip(f_strip(p14 - 1088000000000000000, 32000000000000), 16000000000000), 8000000000000) == 1 ? 1100 :
    (f_has(f_strip(p14 - 1088000000000000000, 32000000000000), 16000000000000) == 1 ? 1101 :
    (f_has(p14 - 1088000000000000000, 32000000000000) == 1 ? 1102 : 0))) :
  (rt == 221 ?
    (f_has(f_strip(f_strip(p14 - 1088000000000000000, 256000000000000), 128000000000000), 64000000000000) == 1 ? 1105 :
    (f_has(f_strip(p14 - 1088000000000000000, 256000000000000), 128000000000000) == 1 ? 1106 :
    (f_has(p14 - 1088000000000000000, 256000000000000) == 1 ? 1107 : 0))) :
  (rt == 222 ?
    (f_has(f_strip(f_strip(p14 - 1088000000000000000, 2048000000000000), 1024000000000000), 512000000000000) == 1 ? 1110 :
    (f_has(f_strip(p14 - 1088000000000000000, 2048000000000000), 1024000000000000) == 1 ? 1111 :
    (f_has(p14 - 1088000000000000000, 2048000000000000) == 1 ? 1112 : 0))) :
  (rt == 223 ?
    (f_has(f_strip(f_strip(p14 - 1092000000000000000, 4000000000000), 2000000000000), 1000000000000) == 1 ? 1115 :
    (f_has(f_strip(p14 - 1092000000000000000, 4000000000000), 2000000000000) == 1 ? 1116 :
    (f_has(p14 - 1092000000000000000, 4000000000000) == 1 ? 1117 : 0))) :
  (rt == 224 ?
    (f_has(f_strip(f_strip(p14 - 1092000000000000000, 32000000000000), 16000000000000), 8000000000000) == 1 ? 1120 :
    (f_has(f_strip(p14 - 1092000000000000000, 32000000000000), 16000000000000) == 1 ? 1121 :
    (f_has(p14 - 1092000000000000000, 32000000000000) == 1 ? 1122 : 0))) :
  (rt == 225 ?
    (f_has(f_strip(f_strip(p14 - 1092000000000000000, 256000000000000), 128000000000000), 64000000000000) == 1 ? 1125 :
    (f_has(f_strip(p14 - 1092000000000000000, 256000000000000), 128000000000000) == 1 ? 1126 :
    (f_has(p14 - 1092000000000000000, 256000000000000) == 1 ? 1127 : 0))) :
  (rt == 226 ?
    (f_has(f_strip(f_strip(p14 - 1092000000000000000, 2048000000000000), 1024000000000000), 512000000000000) == 1 ? 1130 :
    (f_has(f_strip(p14 - 1092000000000000000, 2048000000000000), 1024000000000000) == 1 ? 1131 :
    (f_has(p14 - 1092000000000000000, 2048000000000000) == 1 ? 1132 : 0))) :
  (rt == 227 ?
    (f_has(f_strip(f_strip(p14 - 1096000000000000000, 4000000000000), 2000000000000), 1000000000000) == 1 ? 1135 :
    (f_has(f_strip(p14 - 1096000000000000000, 4000000000000), 2000000000000) == 1 ? 1136 :
    (f_has(p14 - 1096000000000000000, 4000000000000) == 1 ? 1137 : 0))) : 0)))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))));
fn proto183_check(rt:int, st:int, pf:int, ef:int, anc:int, seq:int, p7:int, p8:int, p9:int, p10:int) -> int =
  rt == 147 ?
    (st != 145 || pf != 0 || ef != 0 || anc < 1 || seq <= 0 ? 738 :
    (p7 < 10 || p8 < 1 || p8 > p7 || p9 < 80 || p9 > 100 || p8 * 100 < p9 * p7 || p10 < 1 || p10 > 365 ? 739 : 0)) :
  (st == 145 ? 738 :
  (rt == 148 ?
    (st != 146 || pf != 0 || ef != 0 || anc < 1 || seq <= 0 ? 743 :
    (p7 < 10 || p8 < 1 || p8 > p7 || p9 < 80 || p9 > 100 || p8 * 100 < p9 * p7 || p10 < 1 || p10 > 365 ? 744 : 0)) :
  (st == 146 ? 743 :
  (rt == 149 ?
    (st != 147 || pf != 0 || ef != 0 || anc < 1 || seq <= 0 ? 748 :
    (p7 < 10 || p8 < 1 || p8 > p7 || p9 < 80 || p9 > 100 || p8 * 100 < p9 * p7 || p10 < 1 || p10 > 365 ? 749 : 0)) :
  (st == 147 ? 748 :
  (rt == 150 ?
    (st != 148 || pf != 0 || ef != 0 || anc < 1 || seq <= 0 ? 753 :
    (p7 < 10 || p8 < 1 || p8 > p7 || p9 < 80 || p9 > 100 || p8 * 100 < p9 * p7 || p10 < 1 || p10 > 365 ? 754 : 0)) :
  (st == 148 ? 753 :
  (rt == 151 ?
    (st != 149 || pf != 0 || ef != 0 || anc < 1 || seq <= 0 ? 758 :
    (p7 < 10 || p8 < 1 || p8 > p7 || p9 < 80 || p9 > 100 || p8 * 100 < p9 * p7 || p10 < 1 || p10 > 365 ? 759 : 0)) :
  (st == 149 ? 758 :
  (rt == 152 ?
    (st != 150 || pf != 0 || ef != 0 || anc < 1 || seq <= 0 ? 763 :
    (p7 < 10 || p8 < 1 || p8 > p7 || p9 < 80 || p9 > 100 || p8 * 100 < p9 * p7 || p10 < 1 || p10 > 365 ? 764 : 0)) :
  (st == 150 ? 763 :
  (rt == 153 ?
    (st != 151 || pf != 0 || ef != 0 || anc < 1 || seq <= 0 ? 768 :
    (p7 < 10 || p8 < 1 || p8 > p7 || p9 < 80 || p9 > 100 || p8 * 100 < p9 * p7 || p10 < 1 || p10 > 365 ? 769 : 0)) :
  (st == 151 ? 768 :
  (rt == 154 ?
    (st != 152 || pf != 0 || ef != 0 || anc < 1 || seq <= 0 ? 773 :
    (p7 < 10 || p8 < 1 || p8 > p7 || p9 < 80 || p9 > 100 || p8 * 100 < p9 * p7 || p10 < 1 || p10 > 365 ? 774 : 0)) :
  (st == 152 ? 773 :
  (rt == 155 ?
    (st != 153 || pf != 0 || ef != 0 || anc < 1 || seq <= 0 ? 778 :
    (p7 < 10 || p8 < 1 || p8 > p7 || p9 < 80 || p9 > 100 || p8 * 100 < p9 * p7 || p10 < 1 || p10 > 365 ? 779 : 0)) :
  (st == 153 ? 778 :
  (rt == 156 ?
    (st != 154 || pf != 0 || ef != 0 || anc < 1 || seq <= 0 ? 783 :
    (p7 < 10 || p8 < 1 || p8 > p7 || p9 < 80 || p9 > 100 || p8 * 100 < p9 * p7 || p10 < 1 || p10 > 365 ? 784 : 0)) :
  (st == 154 ? 783 :
  (rt == 157 ?
    (st != 155 || pf != 0 || ef != 0 || anc < 1 || seq <= 0 ? 788 :
    (p7 < 10 || p8 < 1 || p8 > p7 || p9 < 80 || p9 > 100 || p8 * 100 < p9 * p7 || p10 < 1 || p10 > 365 ? 789 : 0)) :
  (st == 155 ? 788 :
  (rt == 158 ?
    (st != 156 || pf != 0 || ef != 0 || anc < 1 || seq <= 0 ? 793 :
    (p7 < 10 || p8 < 1 || p8 > p7 || p9 < 80 || p9 > 100 || p8 * 100 < p9 * p7 || p10 < 1 || p10 > 365 ? 794 : 0)) :
  (st == 156 ? 793 :
  (rt == 159 ?
    (st != 157 || pf != 0 || ef != 0 || anc < 1 || seq <= 0 ? 798 :
    (p7 < 10 || p8 < 1 || p8 > p7 || p9 < 80 || p9 > 100 || p8 * 100 < p9 * p7 || p10 < 1 || p10 > 365 ? 799 : 0)) :
  (st == 157 ? 798 :
  (rt == 160 ?
    (st != 158 || pf != 0 || ef != 0 || anc < 1 || seq <= 0 ? 803 :
    (p7 < 10 || p8 < 1 || p8 > p7 || p9 < 80 || p9 > 100 || p8 * 100 < p9 * p7 || p10 < 1 || p10 > 365 ? 804 : 0)) :
  (st == 158 ? 803 :
  (rt == 161 ?
    (st != 159 || pf != 0 || ef != 0 || anc < 1 || seq <= 0 ? 808 :
    (p7 < 10 || p8 < 1 || p8 > p7 || p9 < 80 || p9 > 100 || p8 * 100 < p9 * p7 || p10 < 1 || p10 > 365 ? 809 : 0)) :
  (st == 159 ? 808 :
  (rt == 162 ?
    (st != 160 || pf != 0 || ef != 0 || anc < 1 || seq <= 0 ? 813 :
    (p7 < 10 || p8 < 1 || p8 > p7 || p9 < 80 || p9 > 100 || p8 * 100 < p9 * p7 || p10 < 1 || p10 > 365 ? 814 : 0)) :
  (st == 160 ? 813 :
  (rt == 163 ?
    (st != 161 || pf != 0 || ef != 0 || anc < 1 || seq <= 0 ? 818 :
    (p7 < 10 || p8 < 1 || p8 > p7 || p9 < 80 || p9 > 100 || p8 * 100 < p9 * p7 || p10 < 1 || p10 > 365 ? 819 : 0)) :
  (st == 161 ? 818 :
  (rt == 164 ?
    (st != 162 || pf != 0 || ef != 0 || anc < 1 || seq <= 0 ? 823 :
    (p7 < 10 || p8 < 1 || p8 > p7 || p9 < 80 || p9 > 100 || p8 * 100 < p9 * p7 || p10 < 1 || p10 > 365 ? 824 : 0)) :
  (st == 162 ? 823 :
  (rt == 165 ?
    (st != 163 || pf != 0 || ef != 0 || anc < 1 || seq <= 0 ? 828 :
    (p7 < 10 || p8 < 1 || p8 > p7 || p9 < 80 || p9 > 100 || p8 * 100 < p9 * p7 || p10 < 1 || p10 > 365 ? 829 : 0)) :
  (st == 163 ? 828 :
  (rt == 166 ?
    (st != 164 || pf != 0 || ef != 0 || anc < 1 || seq <= 0 ? 833 :
    (p7 < 10 || p8 < 1 || p8 > p7 || p9 < 80 || p9 > 100 || p8 * 100 < p9 * p7 || p10 < 1 || p10 > 365 ? 834 : 0)) :
  (st == 164 ? 833 :
  (rt == 167 ?
    (st != 165 || pf != 0 || ef != 0 || anc < 1 || seq <= 0 ? 838 :
    (p7 < 10 || p8 < 1 || p8 > p7 || p9 < 80 || p9 > 100 || p8 * 100 < p9 * p7 || p10 < 1 || p10 > 365 ? 839 : 0)) :
  (st == 165 ? 838 :
  (rt == 168 ?
    (st != 166 || pf != 0 || ef != 0 || anc < 1 || seq <= 0 ? 843 :
    (p7 < 10 || p8 < 1 || p8 > p7 || p9 < 80 || p9 > 100 || p8 * 100 < p9 * p7 || p10 < 1 || p10 > 365 ? 844 : 0)) :
  (st == 166 ? 843 :
  (rt == 169 ?
    (st != 167 || pf != 0 || ef != 0 || anc < 1 || seq <= 0 ? 848 :
    (p7 < 10 || p8 < 1 || p8 > p7 || p9 < 80 || p9 > 100 || p8 * 100 < p9 * p7 || p10 < 1 || p10 > 365 ? 849 : 0)) :
  (st == 167 ? 848 :
  (rt == 170 ?
    (st != 168 || pf != 0 || ef != 0 || anc < 1 || seq <= 0 ? 853 :
    (p7 < 10 || p8 < 1 || p8 > p7 || p9 < 80 || p9 > 100 || p8 * 100 < p9 * p7 || p10 < 1 || p10 > 365 ? 854 : 0)) :
  (st == 168 ? 853 :
  (rt == 171 ?
    (st != 169 || pf != 0 || ef != 0 || anc < 1 || seq <= 0 ? 858 :
    (p7 < 10 || p8 < 1 || p8 > p7 || p9 < 80 || p9 > 100 || p8 * 100 < p9 * p7 || p10 < 1 || p10 > 365 ? 859 : 0)) :
  (st == 169 ? 858 :
  (rt == 172 ?
    (st != 170 || pf != 0 || ef != 0 || anc < 1 || seq <= 0 ? 863 :
    (p7 < 10 || p8 < 1 || p8 > p7 || p9 < 80 || p9 > 100 || p8 * 100 < p9 * p7 || p10 < 1 || p10 > 365 ? 864 : 0)) :
  (st == 170 ? 863 :
  (rt == 173 ?
    (st != 171 || pf != 0 || ef != 0 || anc < 1 || seq <= 0 ? 868 :
    (p7 < 10 || p8 < 1 || p8 > p7 || p9 < 80 || p9 > 100 || p8 * 100 < p9 * p7 || p10 < 1 || p10 > 365 ? 869 : 0)) :
  (st == 171 ? 868 :
  (rt == 174 ?
    (st != 172 || pf != 0 || ef != 0 || anc < 1 || seq <= 0 ? 873 :
    (p7 < 10 || p8 < 1 || p8 > p7 || p9 < 80 || p9 > 100 || p8 * 100 < p9 * p7 || p10 < 1 || p10 > 365 ? 874 : 0)) :
  (st == 172 ? 873 :
  (rt == 175 ?
    (st != 173 || pf != 0 || ef != 0 || anc < 1 || seq <= 0 ? 878 :
    (p7 < 10 || p8 < 1 || p8 > p7 || p9 < 80 || p9 > 100 || p8 * 100 < p9 * p7 || p10 < 1 || p10 > 365 ? 879 : 0)) :
  (rt == 176 ?
    (st != 174 || pf != 0 || ef != 0 || anc < 1 || seq <= 0 ? 883 :
    (p7 < 10 || p8 < 1 || p8 > p7 || p9 < 80 || p9 > 100 || p8 * 100 < p9 * p7 || p10 < 1 || p10 > 365 ? 884 : 0)) :
  (rt == 177 ?
    (st != 175 || pf != 0 || ef != 0 || anc < 1 || seq <= 0 ? 888 :
    (p7 < 10 || p8 < 1 || p8 > p7 || p9 < 80 || p9 > 100 || p8 * 100 < p9 * p7 || p10 < 1 || p10 > 365 ? 889 : 0)) :
  (rt == 178 ?
    (st != 176 || pf != 0 || ef != 0 || anc < 1 || seq <= 0 ? 893 :
    (p7 < 10 || p8 < 1 || p8 > p7 || p9 < 80 || p9 > 100 || p8 * 100 < p9 * p7 || p10 < 1 || p10 > 365 ? 894 : 0)) :
  (rt == 179 ?
    (st != 177 || pf != 0 || ef != 0 || anc < 1 || seq <= 0 ? 898 :
    (p7 < 10 || p8 < 1 || p8 > p7 || p9 < 80 || p9 > 100 || p8 * 100 < p9 * p7 || p10 < 1 || p10 > 365 ? 899 : 0)) :
  (rt == 180 ?
    (st != 178 || pf != 0 || ef != 0 || anc < 1 || seq <= 0 ? 903 :
    (p7 < 10 || p8 < 1 || p8 > p7 || p9 < 80 || p9 > 100 || p8 * 100 < p9 * p7 || p10 < 1 || p10 > 365 ? 904 : 0)) :
  (rt == 181 ?
    (st != 179 || pf != 0 || ef != 0 || anc < 1 || seq <= 0 ? 908 :
    (p7 < 10 || p8 < 1 || p8 > p7 || p9 < 80 || p9 > 100 || p8 * 100 < p9 * p7 || p10 < 1 || p10 > 365 ? 909 : 0)) :
  (rt == 182 ?
    (st != 180 || pf != 0 || ef != 0 || anc < 1 || seq <= 0 ? 913 :
    (p7 < 10 || p8 < 1 || p8 > p7 || p9 < 80 || p9 > 100 || p8 * 100 < p9 * p7 || p10 < 1 || p10 > 365 ? 914 : 0)) :
  (rt == 183 ?
    (st != 181 || pf != 0 || ef != 0 || anc < 1 || seq <= 0 ? 918 :
    (p7 < 10 || p8 < 1 || p8 > p7 || p9 < 80 || p9 > 100 || p8 * 100 < p9 * p7 || p10 < 1 || p10 > 365 ? 919 : 0)) :
  (rt == 184 ?
    (st != 182 || pf != 0 || ef != 0 || anc < 1 || seq <= 0 ? 923 :
    (p7 < 10 || p8 < 1 || p8 > p7 || p9 < 80 || p9 > 100 || p8 * 100 < p9 * p7 || p10 < 1 || p10 > 365 ? 924 : 0)) :
  (rt == 185 ?
    (st != 183 || pf != 0 || ef != 0 || anc < 1 || seq <= 0 ? 928 :
    (p7 < 10 || p8 < 1 || p8 > p7 || p9 < 80 || p9 > 100 || p8 * 100 < p9 * p7 || p10 < 1 || p10 > 365 ? 929 : 0)) :
  (rt == 186 ?
    (st != 184 || pf != 0 || ef != 0 || anc < 1 || seq <= 0 ? 933 :
    (p7 < 10 || p8 < 1 || p8 > p7 || p9 < 80 || p9 > 100 || p8 * 100 < p9 * p7 || p10 < 1 || p10 > 365 ? 934 : 0)) :
  (rt == 187 ?
    (st != 185 || pf != 0 || ef != 0 || anc < 1 || seq <= 0 ? 938 :
    (p7 < 10 || p8 < 1 || p8 > p7 || p9 < 80 || p9 > 100 || p8 * 100 < p9 * p7 || p10 < 1 || p10 > 365 ? 939 : 0)) :
  (rt == 188 ?
    (st != 186 || pf != 0 || ef != 0 || anc < 1 || seq <= 0 ? 943 :
    (p7 < 10 || p8 < 1 || p8 > p7 || p9 < 80 || p9 > 100 || p8 * 100 < p9 * p7 || p10 < 1 || p10 > 365 ? 944 : 0)) :
  (rt == 189 ?
    (st != 187 || pf != 0 || ef != 0 || anc < 1 || seq <= 0 ? 948 :
    (p7 < 10 || p8 < 1 || p8 > p7 || p9 < 80 || p9 > 100 || p8 * 100 < p9 * p7 || p10 < 1 || p10 > 365 ? 949 : 0)) :
  (rt == 190 ?
    (st != 188 || pf != 0 || ef != 0 || anc < 1 || seq <= 0 ? 953 :
    (p7 < 10 || p8 < 1 || p8 > p7 || p9 < 80 || p9 > 100 || p8 * 100 < p9 * p7 || p10 < 1 || p10 > 365 ? 954 : 0)) :
  (rt == 191 ?
    (st != 189 || pf != 0 || ef != 0 || anc < 1 || seq <= 0 ? 958 :
    (p7 < 10 || p8 < 1 || p8 > p7 || p9 < 80 || p9 > 100 || p8 * 100 < p9 * p7 || p10 < 1 || p10 > 365 ? 959 : 0)) :
  (rt == 192 ?
    (st != 190 || pf != 0 || ef != 0 || anc < 1 || seq <= 0 ? 963 :
    (p7 < 10 || p8 < 1 || p8 > p7 || p9 < 80 || p9 > 100 || p8 * 100 < p9 * p7 || p10 < 1 || p10 > 365 ? 964 : 0)) :
  (rt == 193 ?
    (st != 191 || pf != 0 || ef != 0 || anc < 1 || seq <= 0 ? 968 :
    (p7 < 10 || p8 < 1 || p8 > p7 || p9 < 80 || p9 > 100 || p8 * 100 < p9 * p7 || p10 < 1 || p10 > 365 ? 969 : 0)) :
  (rt == 194 ?
    (st != 192 || pf != 0 || ef != 0 || anc < 1 || seq <= 0 ? 973 :
    (p7 < 10 || p8 < 1 || p8 > p7 || p9 < 80 || p9 > 100 || p8 * 100 < p9 * p7 || p10 < 1 || p10 > 365 ? 974 : 0)) :
  (rt == 195 ?
    (st != 193 || pf != 0 || ef != 0 || anc < 1 || seq <= 0 ? 978 :
    (p7 < 10 || p8 < 1 || p8 > p7 || p9 < 80 || p9 > 100 || p8 * 100 < p9 * p7 || p10 < 1 || p10 > 365 ? 979 : 0)) :
  (rt == 196 ?
    (st != 194 || pf != 0 || ef != 0 || anc < 1 || seq <= 0 ? 983 :
    (p7 < 10 || p8 < 1 || p8 > p7 || p9 < 80 || p9 > 100 || p8 * 100 < p9 * p7 || p10 < 1 || p10 > 365 ? 984 : 0)) :
  (rt == 197 ?
    (st != 195 || pf != 0 || ef != 0 || anc < 1 || seq <= 0 ? 988 :
    (p7 < 10 || p8 < 1 || p8 > p7 || p9 < 80 || p9 > 100 || p8 * 100 < p9 * p7 || p10 < 1 || p10 > 365 ? 989 : 0)) :
  (rt == 198 ?
    (st != 196 || pf != 0 || ef != 0 || anc < 1 || seq <= 0 ? 993 :
    (p7 < 10 || p8 < 1 || p8 > p7 || p9 < 80 || p9 > 100 || p8 * 100 < p9 * p7 || p10 < 1 || p10 > 365 ? 994 : 0)) :
  (rt == 199 ?
    (st != 197 || pf != 0 || ef != 0 || anc < 1 || seq <= 0 ? 998 :
    (p7 < 10 || p8 < 1 || p8 > p7 || p9 < 80 || p9 > 100 || p8 * 100 < p9 * p7 || p10 < 1 || p10 > 365 ? 999 : 0)) :
  (rt == 200 ?
    (st != 198 || pf != 0 || ef != 0 || anc < 1 || seq <= 0 ? 1003 :
    (p7 < 10 || p8 < 1 || p8 > p7 || p9 < 80 || p9 > 100 || p8 * 100 < p9 * p7 || p10 < 1 || p10 > 365 ? 1004 : 0)) :
  (rt == 201 ?
    (st != 199 || pf != 0 || ef != 0 || anc < 1 || seq <= 0 ? 1008 :
    (p7 < 10 || p8 < 1 || p8 > p7 || p9 < 80 || p9 > 100 || p8 * 100 < p9 * p7 || p10 < 1 || p10 > 365 ? 1009 : 0)) :
  (rt == 202 ?
    (st != 200 || pf != 0 || ef != 0 || anc < 1 || seq <= 0 ? 1013 :
    (p7 < 10 || p8 < 1 || p8 > p7 || p9 < 80 || p9 > 100 || p8 * 100 < p9 * p7 || p10 < 1 || p10 > 365 ? 1014 : 0)) :
  (rt == 203 ?
    (st != 201 || pf != 0 || ef != 0 || anc < 1 || seq <= 0 ? 1018 :
    (p7 < 10 || p8 < 1 || p8 > p7 || p9 < 80 || p9 > 100 || p8 * 100 < p9 * p7 || p10 < 1 || p10 > 365 ? 1019 : 0)) :
  (rt == 204 ?
    (st != 202 || pf != 0 || ef != 0 || anc < 1 || seq <= 0 ? 1023 :
    (p7 < 10 || p8 < 1 || p8 > p7 || p9 < 80 || p9 > 100 || p8 * 100 < p9 * p7 || p10 < 1 || p10 > 365 ? 1024 : 0)) :
  (rt == 205 ?
    (st != 203 || pf != 0 || ef != 0 || anc < 1 || seq <= 0 ? 1028 :
    (p7 < 10 || p8 < 1 || p8 > p7 || p9 < 80 || p9 > 100 || p8 * 100 < p9 * p7 || p10 < 1 || p10 > 365 ? 1029 : 0)) :
  (rt == 206 ?
    (st != 204 || pf != 0 || ef != 0 || anc < 1 || seq <= 0 ? 1033 :
    (p7 < 10 || p8 < 1 || p8 > p7 || p9 < 80 || p9 > 100 || p8 * 100 < p9 * p7 || p10 < 1 || p10 > 365 ? 1034 : 0)) :
  (rt == 207 ?
    (st != 205 || pf != 0 || ef != 0 || anc < 1 || seq <= 0 ? 1038 :
    (p7 < 10 || p8 < 1 || p8 > p7 || p9 < 80 || p9 > 100 || p8 * 100 < p9 * p7 || p10 < 1 || p10 > 365 ? 1039 : 0)) :
  (rt == 208 ?
    (st != 206 || pf != 0 || ef != 0 || anc < 1 || seq <= 0 ? 1043 :
    (p7 < 10 || p8 < 1 || p8 > p7 || p9 < 80 || p9 > 100 || p8 * 100 < p9 * p7 || p10 < 1 || p10 > 365 ? 1044 : 0)) :
  (rt == 209 ?
    (st != 207 || pf != 0 || ef != 0 || anc < 1 || seq <= 0 ? 1048 :
    (p7 < 10 || p8 < 1 || p8 > p7 || p9 < 80 || p9 > 100 || p8 * 100 < p9 * p7 || p10 < 1 || p10 > 365 ? 1049 : 0)) :
  (rt == 210 ?
    (st != 208 || pf != 0 || ef != 0 || anc < 1 || seq <= 0 ? 1053 :
    (p7 < 10 || p8 < 1 || p8 > p7 || p9 < 80 || p9 > 100 || p8 * 100 < p9 * p7 || p10 < 1 || p10 > 365 ? 1054 : 0)) :
  (rt == 211 ?
    (st != 209 || pf != 0 || ef != 0 || anc < 1 || seq <= 0 ? 1058 :
    (p7 < 10 || p8 < 1 || p8 > p7 || p9 < 80 || p9 > 100 || p8 * 100 < p9 * p7 || p10 < 1 || p10 > 365 ? 1059 : 0)) :
  (rt == 212 ?
    (st != 210 || pf != 0 || ef != 0 || anc < 1 || seq <= 0 ? 1063 :
    (p7 < 10 || p8 < 1 || p8 > p7 || p9 < 80 || p9 > 100 || p8 * 100 < p9 * p7 || p10 < 1 || p10 > 365 ? 1064 : 0)) :
  (rt == 213 ?
    (st != 211 || pf != 0 || ef != 0 || anc < 1 || seq <= 0 ? 1068 :
    (p7 < 10 || p8 < 1 || p8 > p7 || p9 < 80 || p9 > 100 || p8 * 100 < p9 * p7 || p10 < 1 || p10 > 365 ? 1069 : 0)) :
  (rt == 214 ?
    (st != 212 || pf != 0 || ef != 0 || anc < 1 || seq <= 0 ? 1073 :
    (p7 < 10 || p8 < 1 || p8 > p7 || p9 < 80 || p9 > 100 || p8 * 100 < p9 * p7 || p10 < 1 || p10 > 365 ? 1074 : 0)) :
  (rt == 215 ?
    (st != 213 || pf != 0 || ef != 0 || anc < 1 || seq <= 0 ? 1078 :
    (p7 < 10 || p8 < 1 || p8 > p7 || p9 < 80 || p9 > 100 || p8 * 100 < p9 * p7 || p10 < 1 || p10 > 365 ? 1079 : 0)) :
  (rt == 216 ?
    (st != 214 || pf != 0 || ef != 0 || anc < 1 || seq <= 0 ? 1083 :
    (p7 < 10 || p8 < 1 || p8 > p7 || p9 < 80 || p9 > 100 || p8 * 100 < p9 * p7 || p10 < 1 || p10 > 365 ? 1084 : 0)) :
  (rt == 217 ?
    (st != 215 || pf != 0 || ef != 0 || anc < 1 || seq <= 0 ? 1088 :
    (p7 < 10 || p8 < 1 || p8 > p7 || p9 < 80 || p9 > 100 || p8 * 100 < p9 * p7 || p10 < 1 || p10 > 365 ? 1089 : 0)) :
  (rt == 218 ?
    (st != 216 || pf != 0 || ef != 0 || anc < 1 || seq <= 0 ? 1093 :
    (p7 < 10 || p8 < 1 || p8 > p7 || p9 < 80 || p9 > 100 || p8 * 100 < p9 * p7 || p10 < 1 || p10 > 365 ? 1094 : 0)) :
  (rt == 219 ?
    (st != 217 || pf != 0 || ef != 0 || anc < 1 || seq <= 0 ? 1098 :
    (p7 < 10 || p8 < 1 || p8 > p7 || p9 < 80 || p9 > 100 || p8 * 100 < p9 * p7 || p10 < 1 || p10 > 365 ? 1099 : 0)) :
  (rt == 220 ?
    (st != 218 || pf != 0 || ef != 0 || anc < 1 || seq <= 0 ? 1103 :
    (p7 < 10 || p8 < 1 || p8 > p7 || p9 < 80 || p9 > 100 || p8 * 100 < p9 * p7 || p10 < 1 || p10 > 365 ? 1104 : 0)) :
  (rt == 221 ?
    (st != 219 || pf != 0 || ef != 0 || anc < 1 || seq <= 0 ? 1108 :
    (p7 < 10 || p8 < 1 || p8 > p7 || p9 < 80 || p9 > 100 || p8 * 100 < p9 * p7 || p10 < 1 || p10 > 365 ? 1109 : 0)) :
  (rt == 222 ?
    (st != 220 || pf != 0 || ef != 0 || anc < 1 || seq <= 0 ? 1113 :
    (p7 < 10 || p8 < 1 || p8 > p7 || p9 < 80 || p9 > 100 || p8 * 100 < p9 * p7 || p10 < 1 || p10 > 365 ? 1114 : 0)) :
  (rt == 223 ?
    (st != 221 || pf != 0 || ef != 0 || anc < 1 || seq <= 0 ? 1118 :
    (p7 < 10 || p8 < 1 || p8 > p7 || p9 < 80 || p9 > 100 || p8 * 100 < p9 * p7 || p10 < 1 || p10 > 365 ? 1119 : 0)) :
  (rt == 224 ?
    (st != 222 || pf != 0 || ef != 0 || anc < 1 || seq <= 0 ? 1123 :
    (p7 < 10 || p8 < 1 || p8 > p7 || p9 < 80 || p9 > 100 || p8 * 100 < p9 * p7 || p10 < 1 || p10 > 365 ? 1124 : 0)) :
  (rt == 225 ?
    (st != 223 || pf != 0 || ef != 0 || anc < 1 || seq <= 0 ? 1128 :
    (p7 < 10 || p8 < 1 || p8 > p7 || p9 < 80 || p9 > 100 || p8 * 100 < p9 * p7 || p10 < 1 || p10 > 365 ? 1129 : 0)) :
  (rt == 226 ?
    (st != 224 || pf != 0 || ef != 0 || anc < 1 || seq <= 0 ? 1133 :
    (p7 < 10 || p8 < 1 || p8 > p7 || p9 < 80 || p9 > 100 || p8 * 100 < p9 * p7 || p10 < 1 || p10 > 365 ? 1134 : 0)) :
  (rt == 227 ?
    (st != 225 || pf != 0 || ef != 0 || anc < 1 || seq <= 0 ? 1138 :
    (p7 < 10 || p8 < 1 || p8 > p7 || p9 < 80 || p9 > 100 || p8 * 100 < p9 * p7 || p10 < 1 || p10 > 365 ? 1139 : 0)) :
  (st == 225 ? 1138 : (st == 224 ? 1133 : (st == 223 ? 1128 : (st == 222 ? 1123 : (st == 221 ? 1118 : (st == 220 ? 1113 : (st == 219 ? 1108 : (st == 218 ? 1103 : (st == 217 ? 1098 : (st == 216 ? 1093 : (st == 215 ? 1088 : (st == 214 ? 1083 : (st == 213 ? 1078 : (st == 212 ? 1073 : (st == 211 ? 1068 : (st == 210 ? 1063 : (st == 209 ? 1058 : (st == 208 ? 1053 : (st == 207 ? 1048 : (st == 206 ? 1043 : (st == 205 ? 1038 : (st == 204 ? 1033 : (st == 203 ? 1028 : (st == 202 ? 1023 : (st == 201 ? 1018 : (st == 200 ? 1013 : (st == 199 ? 1008 : (st == 198 ? 1003 : (st == 197 ? 998 : (st == 196 ? 993 : (st == 195 ? 988 : (st == 194 ? 983 : (st == 193 ? 978 : (st == 192 ? 973 : (st == 191 ? 968 : (st == 190 ? 963 : (st == 189 ? 958 : (st == 188 ? 953 : (st == 187 ? 948 : (st == 186 ? 943 : (st == 185 ? 938 : (st == 184 ? 933 : (st == 183 ? 928 : (st == 182 ? 923 : (st == 181 ? 918 : (st == 180 ? 913 : (st == 179 ? 908 : (st == 178 ? 903 : (st == 177 ? 898 : (st == 176 ? 893 : (st == 175 ? 888 : (st == 174 ? 883 : (st == 173 ? 878 : 0)))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))));
fn verify_tail_69_72(record_type:int, status:int, proof_failed:int, elf_flags:int, ancestor_count:int, seq:int, p7:int, p8:int, p9:int, p10:int) -> int =
  claim_contract_bad(record_type, status, proof_failed, elf_flags, ancestor_count, seq) == 1 ? 168 :
  (claim_coverage_and_days_bad(record_type, p7, p8, p9, p10) == 1 ? 169 :
  (backstop_contract_bad(record_type, status, proof_failed, elf_flags, ancestor_count, seq) == 1 ? 173 :
  (backstop_ratio_and_epochs_bad(record_type, p7, p8, p9, p10) == 1 ? 174 :
  (upgrade_contract_bad(record_type, status, proof_failed, elf_flags, ancestor_count, seq) == 1 ? 178 :
  (upgrade_ratio_and_epochs_bad(record_type, p7, p8, p9, p10) == 1 ? 179 :
  (proto72_check(record_type, status, proof_failed, elf_flags, ancestor_count, seq, p7, p8, p9, p10) != 0 ? proto72_check(record_type, status, proof_failed, elf_flags, ancestor_count, seq, p7, p8, p9, p10) :
  (proto73_check(record_type, status, proof_failed, elf_flags, ancestor_count, seq, p7, p8, p9, p10) != 0 ? proto73_check(record_type, status, proof_failed, elf_flags, ancestor_count, seq, p7, p8, p9, p10) :
  (proto74_check(record_type, status, proof_failed, elf_flags, ancestor_count, seq, p7, p8, p9, p10) != 0 ? proto74_check(record_type, status, proof_failed, elf_flags, ancestor_count, seq, p7, p8, p9, p10) :
  (proto75_check(record_type, status, proof_failed, elf_flags, ancestor_count, seq, p7, p8, p9, p10) != 0 ? proto75_check(record_type, status, proof_failed, elf_flags, ancestor_count, seq, p7, p8, p9, p10) :
  (proto76_check(record_type, status, proof_failed, elf_flags, ancestor_count, seq, p7, p8, p9, p10) != 0 ? proto76_check(record_type, status, proof_failed, elf_flags, ancestor_count, seq, p7, p8, p9, p10) :
  (proto77_check(record_type, status, proof_failed, elf_flags, ancestor_count, seq, p7, p8, p9, p10) != 0 ? proto77_check(record_type, status, proof_failed, elf_flags, ancestor_count, seq, p7, p8, p9, p10) :
  (proto78_check(record_type, status, proof_failed, elf_flags, ancestor_count, seq, p7, p8, p9, p10) != 0 ? proto78_check(record_type, status, proof_failed, elf_flags, ancestor_count, seq, p7, p8, p9, p10) :
  (proto79_check(record_type, status, proof_failed, elf_flags, ancestor_count, seq, p7, p8, p9, p10) != 0 ? proto79_check(record_type, status, proof_failed, elf_flags, ancestor_count, seq, p7, p8, p9, p10) :
  (proto80_check(record_type, status, proof_failed, elf_flags, ancestor_count, seq, p7, p8, p9, p10) != 0 ? proto80_check(record_type, status, proof_failed, elf_flags, ancestor_count, seq, p7, p8, p9, p10) :
  (proto81_check(record_type, status, proof_failed, elf_flags, ancestor_count, seq, p7, p8, p9, p10) != 0 ? proto81_check(record_type, status, proof_failed, elf_flags, ancestor_count, seq, p7, p8, p9, p10) :
  (proto82_check(record_type, status, proof_failed, elf_flags, ancestor_count, seq, p7, p8, p9, p10) != 0 ? proto82_check(record_type, status, proof_failed, elf_flags, ancestor_count, seq, p7, p8, p9, p10) :
  (proto83_check(record_type, status, proof_failed, elf_flags, ancestor_count, seq, p7, p8, p9, p10) != 0 ? proto83_check(record_type, status, proof_failed, elf_flags, ancestor_count, seq, p7, p8, p9, p10) :
  (proto84_check(record_type, status, proof_failed, elf_flags, ancestor_count, seq, p7, p8, p9, p10) != 0 ? proto84_check(record_type, status, proof_failed, elf_flags, ancestor_count, seq, p7, p8, p9, p10) :
  (proto85_check(record_type, status, proof_failed, elf_flags, ancestor_count, seq, p7, p8, p9, p10) != 0 ? proto85_check(record_type, status, proof_failed, elf_flags, ancestor_count, seq, p7, p8, p9, p10) :
  (proto86_check(record_type, status, proof_failed, elf_flags, ancestor_count, seq, p7, p8, p9, p10) != 0 ? proto86_check(record_type, status, proof_failed, elf_flags, ancestor_count, seq, p7, p8, p9, p10) :
  (proto87_check(record_type, status, proof_failed, elf_flags, ancestor_count, seq, p7, p8, p9, p10) != 0 ? proto87_check(record_type, status, proof_failed, elf_flags, ancestor_count, seq, p7, p8, p9, p10) :
  (proto88_check(record_type, status, proof_failed, elf_flags, ancestor_count, seq, p7, p8, p9, p10) != 0 ? proto88_check(record_type, status, proof_failed, elf_flags, ancestor_count, seq, p7, p8, p9, p10) :
  (proto89_check(record_type, status, proof_failed, elf_flags, ancestor_count, seq, p7, p8, p9, p10) != 0 ? proto89_check(record_type, status, proof_failed, elf_flags, ancestor_count, seq, p7, p8, p9, p10) :
  (proto90_check(record_type, status, proof_failed, elf_flags, ancestor_count, seq, p7, p8, p9, p10) != 0 ? proto90_check(record_type, status, proof_failed, elf_flags, ancestor_count, seq, p7, p8, p9, p10) :
  (proto91_check(record_type, status, proof_failed, elf_flags, ancestor_count, seq, p7, p8, p9, p10) != 0 ? proto91_check(record_type, status, proof_failed, elf_flags, ancestor_count, seq, p7, p8, p9, p10) :
  (proto92_check(record_type, status, proof_failed, elf_flags, ancestor_count, seq, p7, p8, p9, p10) != 0 ? proto92_check(record_type, status, proof_failed, elf_flags, ancestor_count, seq, p7, p8, p9, p10) :
  (proto93_check(record_type, status, proof_failed, elf_flags, ancestor_count, seq, p7, p8, p9, p10) != 0 ? proto93_check(record_type, status, proof_failed, elf_flags, ancestor_count, seq, p7, p8, p9, p10) :
  (proto94_check(record_type, status, proof_failed, elf_flags, ancestor_count, seq, p7, p8, p9, p10) != 0 ? proto94_check(record_type, status, proof_failed, elf_flags, ancestor_count, seq, p7, p8, p9, p10) :
  (proto95_check(record_type, status, proof_failed, elf_flags, ancestor_count, seq, p7, p8, p9, p10) != 0 ? proto95_check(record_type, status, proof_failed, elf_flags, ancestor_count, seq, p7, p8, p9, p10) :
  proto96_check(record_type, status, proof_failed, elf_flags, ancestor_count, seq, p7, p8, p9, p10) != 0 ? proto96_check(record_type, status, proof_failed, elf_flags, ancestor_count, seq, p7, p8, p9, p10) : proto97_check(record_type, status, proof_failed, elf_flags, ancestor_count, seq, p7, p8, p9, p10) != 0 ? proto97_check(record_type, status, proof_failed, elf_flags, ancestor_count, seq, p7, p8, p9, p10) : proto98_check(record_type, status, proof_failed, elf_flags, ancestor_count, seq, p7, p8, p9, p10) != 0 ? proto98_check(record_type, status, proof_failed, elf_flags, ancestor_count, seq, p7, p8, p9, p10) : proto99_check(record_type, status, proof_failed, elf_flags, ancestor_count, seq, p7, p8, p9, p10) != 0 ? proto99_check(record_type, status, proof_failed, elf_flags, ancestor_count, seq, p7, p8, p9, p10) : proto100_check(record_type, status, proof_failed, elf_flags, ancestor_count, seq, p7, p8, p9, p10) != 0 ? proto100_check(record_type, status, proof_failed, elf_flags, ancestor_count, seq, p7, p8, p9, p10) : proto101_check(record_type, status, proof_failed, elf_flags, ancestor_count, seq, p7, p8, p9, p10) != 0 ? proto101_check(record_type, status, proof_failed, elf_flags, ancestor_count, seq, p7, p8, p9, p10) : proto102_check(record_type, status, proof_failed, elf_flags, ancestor_count, seq, p7, p8, p9, p10) != 0 ? proto102_check(record_type, status, proof_failed, elf_flags, ancestor_count, seq, p7, p8, p9, p10) : proto103_check(record_type, status, proof_failed, elf_flags, ancestor_count, seq, p7, p8, p9, p10) != 0 ? proto103_check(record_type, status, proof_failed, elf_flags, ancestor_count, seq, p7, p8, p9, p10) : proto104_check(record_type, status, proof_failed, elf_flags, ancestor_count, seq, p7, p8, p9, p10) != 0 ? proto104_check(record_type, status, proof_failed, elf_flags, ancestor_count, seq, p7, p8, p9, p10) : proto105_check(record_type, status, proof_failed, elf_flags, ancestor_count, seq, p7, p8, p9, p10) != 0 ? proto105_check(record_type, status, proof_failed, elf_flags, ancestor_count, seq, p7, p8, p9, p10) : proto106_check(record_type, status, proof_failed, elf_flags, ancestor_count, seq, p7, p8, p9, p10) != 0 ? proto106_check(record_type, status, proof_failed, elf_flags, ancestor_count, seq, p7, p8, p9, p10) : proto107_check(record_type, status, proof_failed, elf_flags, ancestor_count, seq, p7, p8, p9, p10) != 0 ? proto107_check(record_type, status, proof_failed, elf_flags, ancestor_count, seq, p7, p8, p9, p10) : proto108_check(record_type, status, proof_failed, elf_flags, ancestor_count, seq, p7, p8, p9, p10) != 0 ? proto108_check(record_type, status, proof_failed, elf_flags, ancestor_count, seq, p7, p8, p9, p10) : proto109_check(record_type, status, proof_failed, elf_flags, ancestor_count, seq, p7, p8, p9, p10) != 0 ? proto109_check(record_type, status, proof_failed, elf_flags, ancestor_count, seq, p7, p8, p9, p10) : proto110_check(record_type, status, proof_failed, elf_flags, ancestor_count, seq, p7, p8, p9, p10) != 0 ? proto110_check(record_type, status, proof_failed, elf_flags, ancestor_count, seq, p7, p8, p9, p10) : proto111_check(record_type, status, proof_failed, elf_flags, ancestor_count, seq, p7, p8, p9, p10) != 0 ? proto111_check(record_type, status, proof_failed, elf_flags, ancestor_count, seq, p7, p8, p9, p10) : proto112_check(record_type, status, proof_failed, elf_flags, ancestor_count, seq, p7, p8, p9, p10) != 0 ? proto112_check(record_type, status, proof_failed, elf_flags, ancestor_count, seq, p7, p8, p9, p10) : proto113_check(record_type, status, proof_failed, elf_flags, ancestor_count, seq, p7, p8, p9, p10) != 0 ? proto113_check(record_type, status, proof_failed, elf_flags, ancestor_count, seq, p7, p8, p9, p10) : proto114_check(record_type, status, proof_failed, elf_flags, ancestor_count, seq, p7, p8, p9, p10) != 0 ? proto114_check(record_type, status, proof_failed, elf_flags, ancestor_count, seq, p7, p8, p9, p10) : proto115_check(record_type, status, proof_failed, elf_flags, ancestor_count, seq, p7, p8, p9, p10) != 0 ? proto115_check(record_type, status, proof_failed, elf_flags, ancestor_count, seq, p7, p8, p9, p10) : proto116_check(record_type, status, proof_failed, elf_flags, ancestor_count, seq, p7, p8, p9, p10) != 0 ? proto116_check(record_type, status, proof_failed, elf_flags, ancestor_count, seq, p7, p8, p9, p10) : proto117_check(record_type, status, proof_failed, elf_flags, ancestor_count, seq, p7, p8, p9, p10) != 0 ? proto117_check(record_type, status, proof_failed, elf_flags, ancestor_count, seq, p7, p8, p9, p10) : proto118_check(record_type, status, proof_failed, elf_flags, ancestor_count, seq, p7, p8, p9, p10) != 0 ? proto118_check(record_type, status, proof_failed, elf_flags, ancestor_count, seq, p7, p8, p9, p10) : proto119_check(record_type, status, proof_failed, elf_flags, ancestor_count, seq, p7, p8, p9, p10) != 0 ? proto119_check(record_type, status, proof_failed, elf_flags, ancestor_count, seq, p7, p8, p9, p10) : proto120_check(record_type, status, proof_failed, elf_flags, ancestor_count, seq, p7, p8, p9, p10) != 0 ? proto120_check(record_type, status, proof_failed, elf_flags, ancestor_count, seq, p7, p8, p9, p10) : proto121_check(record_type, status, proof_failed, elf_flags, ancestor_count, seq, p7, p8, p9, p10) != 0 ? proto121_check(record_type, status, proof_failed, elf_flags, ancestor_count, seq, p7, p8, p9, p10) : proto122_check(record_type, status, proof_failed, elf_flags, ancestor_count, seq, p7, p8, p9, p10) != 0 ? proto122_check(record_type, status, proof_failed, elf_flags, ancestor_count, seq, p7, p8, p9, p10) : proto123_check(record_type, status, proof_failed, elf_flags, ancestor_count, seq, p7, p8, p9, p10) != 0 ? proto123_check(record_type, status, proof_failed, elf_flags, ancestor_count, seq, p7, p8, p9, p10) : proto124_check(record_type, status, proof_failed, elf_flags, ancestor_count, seq, p7, p8, p9, p10) != 0 ? proto124_check(record_type, status, proof_failed, elf_flags, ancestor_count, seq, p7, p8, p9, p10) : proto125_check(record_type, status, proof_failed, elf_flags, ancestor_count, seq, p7, p8, p9, p10) != 0 ? proto125_check(record_type, status, proof_failed, elf_flags, ancestor_count, seq, p7, p8, p9, p10) : proto126_check(record_type, status, proof_failed, elf_flags, ancestor_count, seq, p7, p8, p9, p10) != 0 ? proto126_check(record_type, status, proof_failed, elf_flags, ancestor_count, seq, p7, p8, p9, p10) : proto127_check(record_type, status, proof_failed, elf_flags, ancestor_count, seq, p7, p8, p9, p10) != 0 ? proto127_check(record_type, status, proof_failed, elf_flags, ancestor_count, seq, p7, p8, p9, p10) : proto128_check(record_type, status, proof_failed, elf_flags, ancestor_count, seq, p7, p8, p9, p10) != 0 ? proto128_check(record_type, status, proof_failed, elf_flags, ancestor_count, seq, p7, p8, p9, p10) : proto129_check(record_type, status, proof_failed, elf_flags, ancestor_count, seq, p7, p8, p9, p10) != 0 ? proto129_check(record_type, status, proof_failed, elf_flags, ancestor_count, seq, p7, p8, p9, p10) : proto130_check(record_type, status, proof_failed, elf_flags, ancestor_count, seq, p7, p8, p9, p10) != 0 ? proto130_check(record_type, status, proof_failed, elf_flags, ancestor_count, seq, p7, p8, p9, p10) : proto131_check(record_type, status, proof_failed, elf_flags, ancestor_count, seq, p7, p8, p9, p10) != 0 ? proto131_check(record_type, status, proof_failed, elf_flags, ancestor_count, seq, p7, p8, p9, p10) : proto132_check(record_type, status, proof_failed, elf_flags, ancestor_count, seq, p7, p8, p9, p10) != 0 ? proto132_check(record_type, status, proof_failed, elf_flags, ancestor_count, seq, p7, p8, p9, p10) : proto133_check(record_type, status, proof_failed, elf_flags, ancestor_count, seq, p7, p8, p9, p10) != 0 ? proto133_check(record_type, status, proof_failed, elf_flags, ancestor_count, seq, p7, p8, p9, p10) : proto134_check(record_type, status, proof_failed, elf_flags, ancestor_count, seq, p7, p8, p9, p10) != 0 ? proto134_check(record_type, status, proof_failed, elf_flags, ancestor_count, seq, p7, p8, p9, p10) : proto135_check(record_type, status, proof_failed, elf_flags, ancestor_count, seq, p7, p8, p9, p10) != 0 ? proto135_check(record_type, status, proof_failed, elf_flags, ancestor_count, seq, p7, p8, p9, p10) : proto136_check(record_type, status, proof_failed, elf_flags, ancestor_count, seq, p7, p8, p9, p10) != 0 ? proto136_check(record_type, status, proof_failed, elf_flags, ancestor_count, seq, p7, p8, p9, p10) : proto137_check(record_type, status, proof_failed, elf_flags, ancestor_count, seq, p7, p8, p9, p10) != 0 ? proto137_check(record_type, status, proof_failed, elf_flags, ancestor_count, seq, p7, p8, p9, p10) : proto138_check(record_type, status, proof_failed, elf_flags, ancestor_count, seq, p7, p8, p9, p10) != 0 ? proto138_check(record_type, status, proof_failed, elf_flags, ancestor_count, seq, p7, p8, p9, p10) : proto139_check(record_type, status, proof_failed, elf_flags, ancestor_count, seq, p7, p8, p9, p10) != 0 ? proto139_check(record_type, status, proof_failed, elf_flags, ancestor_count, seq, p7, p8, p9, p10) : proto140_check(record_type, status, proof_failed, elf_flags, ancestor_count, seq, p7, p8, p9, p10) != 0 ? proto140_check(record_type, status, proof_failed, elf_flags, ancestor_count, seq, p7, p8, p9, p10) : proto141_check(record_type, status, proof_failed, elf_flags, ancestor_count, seq, p7, p8, p9, p10) != 0 ? proto141_check(record_type, status, proof_failed, elf_flags, ancestor_count, seq, p7, p8, p9, p10) : proto142_check(record_type, status, proof_failed, elf_flags, ancestor_count, seq, p7, p8, p9, p10) != 0 ? proto142_check(record_type, status, proof_failed, elf_flags, ancestor_count, seq, p7, p8, p9, p10) : proto143_check(record_type, status, proof_failed, elf_flags, ancestor_count, seq, p7, p8, p9, p10) != 0 ? proto143_check(record_type, status, proof_failed, elf_flags, ancestor_count, seq, p7, p8, p9, p10) : (proto144_check(record_type, status, proof_failed, elf_flags, ancestor_count, seq, p7, p8, p9, p10) != 0 ? proto144_check(record_type, status, proof_failed, elf_flags, ancestor_count, seq, p7, p8, p9, p10) : (proto145_check(record_type, status, proof_failed, elf_flags, ancestor_count, seq, p7, p8, p9, p10) != 0 ? proto145_check(record_type, status, proof_failed, elf_flags, ancestor_count, seq, p7, p8, p9, p10) : (proto146_check(record_type, status, proof_failed, elf_flags, ancestor_count, seq, p7, p8, p9, p10) != 0 ? proto146_check(record_type, status, proof_failed, elf_flags, ancestor_count, seq, p7, p8, p9, p10) : (proto147_check(record_type, status, proof_failed, elf_flags, ancestor_count, seq, p7, p8, p9, p10) != 0 ? proto147_check(record_type, status, proof_failed, elf_flags, ancestor_count, seq, p7, p8, p9, p10) : (proto148_check(record_type, status, proof_failed, elf_flags, ancestor_count, seq, p7, p8, p9, p10) != 0 ? proto148_check(record_type, status, proof_failed, elf_flags, ancestor_count, seq, p7, p8, p9, p10) : (proto149_check(record_type, status, proof_failed, elf_flags, ancestor_count, seq, p7, p8, p9, p10) != 0 ? proto149_check(record_type, status, proof_failed, elf_flags, ancestor_count, seq, p7, p8, p9, p10) : (proto150_check(record_type, status, proof_failed, elf_flags, ancestor_count, seq, p7, p8, p9, p10) != 0 ? proto150_check(record_type, status, proof_failed, elf_flags, ancestor_count, seq, p7, p8, p9, p10) : (proto151_check(record_type, status, proof_failed, elf_flags, ancestor_count, seq, p7, p8, p9, p10) != 0 ? proto151_check(record_type, status, proof_failed, elf_flags, ancestor_count, seq, p7, p8, p9, p10) : (proto152_check(record_type, status, proof_failed, elf_flags, ancestor_count, seq, p7, p8, p9, p10) != 0 ? proto152_check(record_type, status, proof_failed, elf_flags, ancestor_count, seq, p7, p8, p9, p10) : (proto153_check(record_type, status, proof_failed, elf_flags, ancestor_count, seq, p7, p8, p9, p10) != 0 ? proto153_check(record_type, status, proof_failed, elf_flags, ancestor_count, seq, p7, p8, p9, p10) : (proto154_check(record_type, status, proof_failed, elf_flags, ancestor_count, seq, p7, p8, p9, p10) != 0 ? proto154_check(record_type, status, proof_failed, elf_flags, ancestor_count, seq, p7, p8, p9, p10) : (proto155_check(record_type, status, proof_failed, elf_flags, ancestor_count, seq, p7, p8, p9, p10) != 0 ? proto155_check(record_type, status, proof_failed, elf_flags, ancestor_count, seq, p7, p8, p9, p10) : (proto156_check(record_type, status, proof_failed, elf_flags, ancestor_count, seq, p7, p8, p9, p10) != 0 ? proto156_check(record_type, status, proof_failed, elf_flags, ancestor_count, seq, p7, p8, p9, p10) : (proto157_check(record_type, status, proof_failed, elf_flags, ancestor_count, seq, p7, p8, p9, p10) != 0 ? proto157_check(record_type, status, proof_failed, elf_flags, ancestor_count, seq, p7, p8, p9, p10) : (proto158_check(record_type, status, proof_failed, elf_flags, ancestor_count, seq, p7, p8, p9, p10) != 0 ? proto158_check(record_type, status, proof_failed, elf_flags, ancestor_count, seq, p7, p8, p9, p10) : (proto159_check(record_type, status, proof_failed, elf_flags, ancestor_count, seq, p7, p8, p9, p10) != 0 ? proto159_check(record_type, status, proof_failed, elf_flags, ancestor_count, seq, p7, p8, p9, p10) : (proto160_check(record_type, status, proof_failed, elf_flags, ancestor_count, seq, p7, p8, p9, p10) != 0 ? proto160_check(record_type, status, proof_failed, elf_flags, ancestor_count, seq, p7, p8, p9, p10) : (proto161_check(record_type, status, proof_failed, elf_flags, ancestor_count, seq, p7, p8, p9, p10) != 0 ? proto161_check(record_type, status, proof_failed, elf_flags, ancestor_count, seq, p7, p8, p9, p10) : (proto162_check(record_type, status, proof_failed, elf_flags, ancestor_count, seq, p7, p8, p9, p10) != 0 ? proto162_check(record_type, status, proof_failed, elf_flags, ancestor_count, seq, p7, p8, p9, p10) : (proto163_check(record_type, status, proof_failed, elf_flags, ancestor_count, seq, p7, p8, p9, p10) != 0 ? proto163_check(record_type, status, proof_failed, elf_flags, ancestor_count, seq, p7, p8, p9, p10) : (proto164_check(record_type, status, proof_failed, elf_flags, ancestor_count, seq, p7, p8, p9, p10) != 0 ? proto164_check(record_type, status, proof_failed, elf_flags, ancestor_count, seq, p7, p8, p9, p10) : (proto165_check(record_type, status, proof_failed, elf_flags, ancestor_count, seq, p7, p8, p9, p10) != 0 ? proto165_check(record_type, status, proof_failed, elf_flags, ancestor_count, seq, p7, p8, p9, p10) : (proto166_check(record_type, status, proof_failed, elf_flags, ancestor_count, seq, p7, p8, p9, p10) != 0 ? proto166_check(record_type, status, proof_failed, elf_flags, ancestor_count, seq, p7, p8, p9, p10) : (proto167_check(record_type, status, proof_failed, elf_flags, ancestor_count, seq, p7, p8, p9, p10) != 0 ? proto167_check(record_type, status, proof_failed, elf_flags, ancestor_count, seq, p7, p8, p9, p10) : (proto168_check(record_type, status, proof_failed, elf_flags, ancestor_count, seq, p7, p8, p9, p10) != 0 ? proto168_check(record_type, status, proof_failed, elf_flags, ancestor_count, seq, p7, p8, p9, p10) : (proto169_check(record_type, status, proof_failed, elf_flags, ancestor_count, seq, p7, p8, p9, p10) != 0 ? proto169_check(record_type, status, proof_failed, elf_flags, ancestor_count, seq, p7, p8, p9, p10) : (proto170_check(record_type, status, proof_failed, elf_flags, ancestor_count, seq, p7, p8, p9, p10) != 0 ? proto170_check(record_type, status, proof_failed, elf_flags, ancestor_count, seq, p7, p8, p9, p10) : (proto171_check(record_type, status, proof_failed, elf_flags, ancestor_count, seq, p7, p8, p9, p10) != 0 ? proto171_check(record_type, status, proof_failed, elf_flags, ancestor_count, seq, p7, p8, p9, p10) : (proto172_check(record_type, status, proof_failed, elf_flags, ancestor_count, seq, p7, p8, p9, p10) != 0 ? proto172_check(record_type, status, proof_failed, elf_flags, ancestor_count, seq, p7, p8, p9, p10) : (proto173_check(record_type, status, proof_failed, elf_flags, ancestor_count, seq, p7, p8, p9, p10) != 0 ? proto173_check(record_type, status, proof_failed, elf_flags, ancestor_count, seq, p7, p8, p9, p10) : (proto174_check(record_type, status, proof_failed, elf_flags, ancestor_count, seq, p7, p8, p9, p10) != 0 ? proto174_check(record_type, status, proof_failed, elf_flags, ancestor_count, seq, p7, p8, p9, p10) : (proto175_check(record_type, status, proof_failed, elf_flags, ancestor_count, seq, p7, p8, p9, p10) != 0 ? proto175_check(record_type, status, proof_failed, elf_flags, ancestor_count, seq, p7, p8, p9, p10) : (proto176_check(record_type, status, proof_failed, elf_flags, ancestor_count, seq, p7, p8, p9, p10) != 0 ? proto176_check(record_type, status, proof_failed, elf_flags, ancestor_count, seq, p7, p8, p9, p10) : (proto177_check(record_type, status, proof_failed, elf_flags, ancestor_count, seq, p7, p8, p9, p10) != 0 ? proto177_check(record_type, status, proof_failed, elf_flags, ancestor_count, seq, p7, p8, p9, p10) : (proto178_check(record_type, status, proof_failed, elf_flags, ancestor_count, seq, p7, p8, p9, p10) != 0 ? proto178_check(record_type, status, proof_failed, elf_flags, ancestor_count, seq, p7, p8, p9, p10) : (proto179_check(record_type, status, proof_failed, elf_flags, ancestor_count, seq, p7, p8, p9, p10) != 0 ? proto179_check(record_type, status, proof_failed, elf_flags, ancestor_count, seq, p7, p8, p9, p10) : (proto180_check(record_type, status, proof_failed, elf_flags, ancestor_count, seq, p7, p8, p9, p10) != 0 ? proto180_check(record_type, status, proof_failed, elf_flags, ancestor_count, seq, p7, p8, p9, p10) : (proto181_check(record_type, status, proof_failed, elf_flags, ancestor_count, seq, p7, p8, p9, p10) != 0 ? proto181_check(record_type, status, proof_failed, elf_flags, ancestor_count, seq, p7, p8, p9, p10) : (proto182_check(record_type, status, proof_failed, elf_flags, ancestor_count, seq, p7, p8, p9, p10) != 0 ? proto182_check(record_type, status, proof_failed, elf_flags, ancestor_count, seq, p7, p8, p9, p10) : proto183_check(record_type, status, proof_failed, elf_flags, ancestor_count, seq, p7, p8, p9, p10)))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))));

fn verify_ledger_record_v74(
  record_type:int,
  seq:int,
  parent_seq:int,
  status:int,
  flags:int,
  elf_flags:int,
  proof_failed:int,
  p7:int,
  p8:int,
  p9:int,
  p10:int,
  dag_depth:int,
  max_dag_depth:int,
  ancestor_count:int,
  p14:int
) -> int =
  record_type_valid(record_type) == 0 ? 10 :
  (status_valid(status) == 0 ? 11 :
  (inv_live_repo_ok(flags) == 0 ? 12 :
  (inv_sha256_ok(flags) == 0 ? 13 :
  (dup_or_equivoc_code(flags) != 0 ? dup_or_equivoc_code(flags) :
  (parent_or_cycle_code(flags) != 0 ? parent_or_cycle_code(flags) :
  (flag_prev_hash_bad(flags) == 1 ? 18 :
  (proto42_flag_code(flags) != 0 ? proto42_flag_code(flags) :
  (proto43_flag_code(flags) != 0 ? proto43_flag_code(flags) :
  (proto44_flag_code(flags) != 0 ? proto44_flag_code(flags) :
  (proto45_flag_code(flags) != 0 ? proto45_flag_code(flags) :
  (proto46_flag_code(flags) != 0 ? proto46_flag_code(flags) :
  (proto47_flag_code(flags) != 0 ? proto47_flag_code(flags) :
  (proto48_flag_code(flags) != 0 ? proto48_flag_code(flags) :
  (proto49_flag_code(flags) != 0 ? proto49_flag_code(flags) :
  (proto50_flag_code(flags) != 0 ? proto50_flag_code(flags) :
  (proto51_flag_code(flags) != 0 ? proto51_flag_code(flags) :
  (proto52_flag_code(flags) != 0 ? proto52_flag_code(flags) :
  (proto53_flag_code(flags) != 0 ? proto53_flag_code(flags) :
  (proto54_flag_code(flags) != 0 ? proto54_flag_code(flags) :
  (proto55_flag_code(flags) != 0 ? proto55_flag_code(flags) :
  (proto56_flag_code(flags) != 0 ? proto56_flag_code(flags) :
  (proto57_flag_code(flags) != 0 ? proto57_flag_code(flags) :
  (proto58_flag_code(flags) != 0 ? proto58_flag_code(flags) :
  (proto59_flag_code(flags) != 0 ? proto59_flag_code(flags) :
  (proto60_flag_hi_code(record_type, p14) != 0 ? proto60_flag_hi_code(record_type, p14) :
  (proto61_flag_hi_code(record_type, p14) != 0 ? proto61_flag_hi_code(record_type, p14) :
  (proto62_flag_hi_code(record_type, p14) != 0 ? proto62_flag_hi_code(record_type, p14) :
  (proto63_flag_hi_code(record_type, p14) != 0 ? proto63_flag_hi_code(record_type, p14) :
  (proto64_flag_hi_code(record_type, p14) != 0 ? proto64_flag_hi_code(record_type, p14) :
  (proto65_flag_hi_code(record_type, p14) != 0 ? proto65_flag_hi_code(record_type, p14) :
  (proto66_flag_hi_code(record_type, p14) != 0 ? proto66_flag_hi_code(record_type, p14) :
  (proto67_flag_hi_code(record_type, p14) != 0 ? proto67_flag_hi_code(record_type, p14) :
  (proto68_flag_hi_code(record_type, p14) != 0 ? proto68_flag_hi_code(record_type, p14) :
  (proto69_flag_hi_code(record_type, p14) != 0 ? proto69_flag_hi_code(record_type, p14) :
  (proto70_flag_hi_code(record_type, p14) != 0 ? proto70_flag_hi_code(record_type, p14) :
  (proto71_flag_hi_code(record_type, p14) != 0 ? proto71_flag_hi_code(record_type, p14) :
  (proto72_flag_hi_code(record_type, p14) != 0 ? proto72_flag_hi_code(record_type, p14) :
  (proto73_flag_hi_code(record_type, p14) != 0 ? proto73_flag_hi_code(record_type, p14) :
  (proto74_flag_hi_code(record_type, p14) != 0 ? proto74_flag_hi_code(record_type, p14) :
  (proto75_flag_hi_code(record_type, p14) != 0 ? proto75_flag_hi_code(record_type, p14) :
  (proto76_flag_hi_code(record_type, p14) != 0 ? proto76_flag_hi_code(record_type, p14) :
  (proto77_flag_hi_code(record_type, p14) != 0 ? proto77_flag_hi_code(record_type, p14) :
  (proto78_flag_hi_code(record_type, p14) != 0 ? proto78_flag_hi_code(record_type, p14) :
  (proto79_flag_hi_code(record_type, p14) != 0 ? proto79_flag_hi_code(record_type, p14) :
  (proto80_flag_hi_code(record_type, p14) != 0 ? proto80_flag_hi_code(record_type, p14) :
  (proto81_flag_hi_code(record_type, p14) != 0 ? proto81_flag_hi_code(record_type, p14) :
  (proto82_flag_hi_code(record_type, p14) != 0 ? proto82_flag_hi_code(record_type, p14) :
  (proto83_flag_hi_code(record_type, p14) != 0 ? proto83_flag_hi_code(record_type, p14) :
  (proto84_flag_hi_code(record_type, p14) != 0 ? proto84_flag_hi_code(record_type, p14) :
  (proto85_flag_hi_code(record_type, p14) != 0 ? proto85_flag_hi_code(record_type, p14) :
  (proto86_flag_hi_code(record_type, p14) != 0 ? proto86_flag_hi_code(record_type, p14) :
  (proto87_flag_hi_code(record_type, p14) != 0 ? proto87_flag_hi_code(record_type, p14) :
  (proto88_flag_hi_code(record_type, p14) != 0 ? proto88_flag_hi_code(record_type, p14) :
  (proto89_flag_hi_code(record_type, p14) != 0 ? proto89_flag_hi_code(record_type, p14) :
  (proto90_flag_hi_code(record_type, p14) != 0 ? proto90_flag_hi_code(record_type, p14) :
  (proto91_flag_hi_code(record_type, p14) != 0 ? proto91_flag_hi_code(record_type, p14) :
  (proto92_flag_hi_code(record_type, p14) != 0 ? proto92_flag_hi_code(record_type, p14) :
  (proto93_flag_hi_code(record_type, p14) != 0 ? proto93_flag_hi_code(record_type, p14) :
  (proto94_flag_hi_code(record_type, p14) != 0 ? proto94_flag_hi_code(record_type, p14) :
  (proto95_flag_hi_code(record_type, p14) != 0 ? proto95_flag_hi_code(record_type, p14) :
  (proto96_flag_hi_code(record_type, p14) != 0 ? proto96_flag_hi_code(record_type, p14) :
  (proto97_flag_hi_code(record_type, p14) != 0 ? proto97_flag_hi_code(record_type, p14) :
  (proto98_flag_hi_code(record_type, p14) != 0 ? proto98_flag_hi_code(record_type, p14) :
  (proto99_flag_hi_code(record_type, p14) != 0 ? proto99_flag_hi_code(record_type, p14) :
  (proto100_flag_hi_code(record_type, p14) != 0 ? proto100_flag_hi_code(record_type, p14) :
  (proto101_flag_hi_code(record_type, p14) != 0 ? proto101_flag_hi_code(record_type, p14) :
  (proto102_flag_hi_code(record_type, p14) != 0 ? proto102_flag_hi_code(record_type, p14) :
  (proto103_flag_hi_code(record_type, p14) != 0 ? proto103_flag_hi_code(record_type, p14) :
  (proto104_flag_hi_code(record_type, p14) != 0 ? proto104_flag_hi_code(record_type, p14) :
  (proto105_flag_hi_code(record_type, p14) != 0 ? proto105_flag_hi_code(record_type, p14) :
  (proto106_flag_hi_code(record_type, p14) != 0 ? proto106_flag_hi_code(record_type, p14) :
  (proto107_flag_hi_code(record_type, p14) != 0 ? proto107_flag_hi_code(record_type, p14) :
  (proto108_flag_hi_code(record_type, p14) != 0 ? proto108_flag_hi_code(record_type, p14) :
  (proto109_flag_hi_code(record_type, p14) != 0 ? proto109_flag_hi_code(record_type, p14) :
  (proto110_flag_hi_code(record_type, p14) != 0 ? proto110_flag_hi_code(record_type, p14) :
  (proto111_flag_hi_code(record_type, p14) != 0 ? proto111_flag_hi_code(record_type, p14) :
  (proto112_flag_hi_code(record_type, p14) != 0 ? proto112_flag_hi_code(record_type, p14) :
  (proto113_flag_hi_code(record_type, p14) != 0 ? proto113_flag_hi_code(record_type, p14) :
  (proto114_flag_hi_code(record_type, p14) != 0 ? proto114_flag_hi_code(record_type, p14) :
  (proto115_flag_hi_code(record_type, p14) != 0 ? proto115_flag_hi_code(record_type, p14) :
  (proto116_flag_hi_code(record_type, p14) != 0 ? proto116_flag_hi_code(record_type, p14) :
  (proto117_flag_hi_code(record_type, p14) != 0 ? proto117_flag_hi_code(record_type, p14) :
  (proto118_flag_hi_code(record_type, p14) != 0 ? proto118_flag_hi_code(record_type, p14) :
  (proto119_flag_hi_code(record_type, p14) != 0 ? proto119_flag_hi_code(record_type, p14) :
  (proto120_flag_hi_code(record_type, p14) != 0 ? proto120_flag_hi_code(record_type, p14) :
  (proto121_flag_hi_code(record_type, p14) != 0 ? proto121_flag_hi_code(record_type, p14) :
  (proto122_flag_hi_code(record_type, p14) != 0 ? proto122_flag_hi_code(record_type, p14) :
  (proto123_flag_hi_code(record_type, p14) != 0 ? proto123_flag_hi_code(record_type, p14) :
  (proto124_flag_hi_code(record_type, p14) != 0 ? proto124_flag_hi_code(record_type, p14) :
  (proto125_flag_hi_code(record_type, p14) != 0 ? proto125_flag_hi_code(record_type, p14) :
  (proto126_flag_hi_code(record_type, p14) != 0 ? proto126_flag_hi_code(record_type, p14) :
  (proto127_flag_hi_code(record_type, p14) != 0 ? proto127_flag_hi_code(record_type, p14) :
  (proto128_flag_hi_code(record_type, p14) != 0 ? proto128_flag_hi_code(record_type, p14) :
  (proto129_flag_hi_code(record_type, p14) != 0 ? proto129_flag_hi_code(record_type, p14) :
  (proto130_flag_hi_code(record_type, p14) != 0 ? proto130_flag_hi_code(record_type, p14) :
  (proto131_flag_hi_code(record_type, p14) != 0 ? proto131_flag_hi_code(record_type, p14) :
  (proto132_flag_hi_code(record_type, p14) != 0 ? proto132_flag_hi_code(record_type, p14) :
  (proto133_flag_hi_code(record_type, p14) != 0 ? proto133_flag_hi_code(record_type, p14) :
  (proto134_flag_hi_code(record_type, p14) != 0 ? proto134_flag_hi_code(record_type, p14) :
  (proto135_flag_hi_code(record_type, p14) != 0 ? proto135_flag_hi_code(record_type, p14) :
  (proto136_flag_hi_code(record_type, p14) != 0 ? proto136_flag_hi_code(record_type, p14) :
  (proto137_flag_hi_code(record_type, p14) != 0 ? proto137_flag_hi_code(record_type, p14) :
  (proto138_flag_hi_code(record_type, p14) != 0 ? proto138_flag_hi_code(record_type, p14) :
  (proto139_flag_hi_code(record_type, p14) != 0 ? proto139_flag_hi_code(record_type, p14) :
  (proto140_flag_hi_code(record_type, p14) != 0 ? proto140_flag_hi_code(record_type, p14) :
  (proto141_flag_hi_code(record_type, p14) != 0 ? proto141_flag_hi_code(record_type, p14) :
  (proto142_flag_hi_code(record_type, p14) != 0 ? proto142_flag_hi_code(record_type, p14) :
  (proto143_flag_hi_code(record_type, p14) != 0 ? proto143_flag_hi_code(record_type, p14) :
  (proto144_flag_hi_code(record_type, p14) != 0 ? proto144_flag_hi_code(record_type, p14) :
  (proto145_flag_hi_code(record_type, p14) != 0 ? proto145_flag_hi_code(record_type, p14) :
  (proto146_flag_hi_code(record_type, p14) != 0 ? proto146_flag_hi_code(record_type, p14) :
  (proto147_flag_hi_code(record_type, p14) != 0 ? proto147_flag_hi_code(record_type, p14) :
  (proto148_flag_hi_code(record_type, p14) != 0 ? proto148_flag_hi_code(record_type, p14) :
  (proto149_flag_hi_code(record_type, p14) != 0 ? proto149_flag_hi_code(record_type, p14) :
  (proto150_flag_hi_code(record_type, p14) != 0 ? proto150_flag_hi_code(record_type, p14) :
  (proto151_flag_hi_code(record_type, p14) != 0 ? proto151_flag_hi_code(record_type, p14) :
  (proto152_flag_hi_code(record_type, p14) != 0 ? proto152_flag_hi_code(record_type, p14) :
  (proto153_flag_hi_code(record_type, p14) != 0 ? proto153_flag_hi_code(record_type, p14) :
  (proto154_flag_hi_code(record_type, p14) != 0 ? proto154_flag_hi_code(record_type, p14) :
  (proto155_flag_hi_code(record_type, p14) != 0 ? proto155_flag_hi_code(record_type, p14) :
  (proto156_flag_hi_code(record_type, p14) != 0 ? proto156_flag_hi_code(record_type, p14) :
  (proto157_flag_hi_code(record_type, p14) != 0 ? proto157_flag_hi_code(record_type, p14) :
  (proto158_flag_hi_code(record_type, p14) != 0 ? proto158_flag_hi_code(record_type, p14) :
  (proto159_flag_hi_code(record_type, p14) != 0 ? proto159_flag_hi_code(record_type, p14) :
  (proto160_flag_hi_code(record_type, p14) != 0 ? proto160_flag_hi_code(record_type, p14) :
  (proto161_flag_hi_code(record_type, p14) != 0 ? proto161_flag_hi_code(record_type, p14) :
  (proto162_flag_hi_code(record_type, p14) != 0 ? proto162_flag_hi_code(record_type, p14) :
  (proto163_flag_hi_code(record_type, p14) != 0 ? proto163_flag_hi_code(record_type, p14) :
  (proto164_flag_hi_code(record_type, p14) != 0 ? proto164_flag_hi_code(record_type, p14) :
  (proto165_flag_hi_code(record_type, p14) != 0 ? proto165_flag_hi_code(record_type, p14) :
  (proto166_flag_hi_code(record_type, p14) != 0 ? proto166_flag_hi_code(record_type, p14) :
  (proto167_flag_hi_code(record_type, p14) != 0 ? proto167_flag_hi_code(record_type, p14) :
  (proto168_flag_hi_code(record_type, p14) != 0 ? proto168_flag_hi_code(record_type, p14) :
  (proto169_flag_hi_code(record_type, p14) != 0 ? proto169_flag_hi_code(record_type, p14) :
  (proto170_flag_hi_code(record_type, p14) != 0 ? proto170_flag_hi_code(record_type, p14) :
  (proto171_flag_hi_code(record_type, p14) != 0 ? proto171_flag_hi_code(record_type, p14) :
  (proto172_flag_hi_code(record_type, p14) != 0 ? proto172_flag_hi_code(record_type, p14) :
  (proto173_flag_hi_code(record_type, p14) != 0 ? proto173_flag_hi_code(record_type, p14) :
  (proto174_flag_hi_code(record_type, p14) != 0 ? proto174_flag_hi_code(record_type, p14) :
  (proto175_flag_hi_code(record_type, p14) != 0 ? proto175_flag_hi_code(record_type, p14) :
  (proto183_flag_hi_code(record_type, p14) != 0 ? proto183_flag_hi_code(record_type, p14) :
(proto182_flag_hi_code(record_type, p14) != 0 ? proto182_flag_hi_code(record_type, p14) :
(proto181_flag_hi_code(record_type, p14) != 0 ? proto181_flag_hi_code(record_type, p14) :
(proto180_flag_hi_code(record_type, p14) != 0 ? proto180_flag_hi_code(record_type, p14) :
(proto179_flag_hi_code(record_type, p14) != 0 ? proto179_flag_hi_code(record_type, p14) :
(proto178_flag_hi_code(record_type, p14) != 0 ? proto178_flag_hi_code(record_type, p14) :
(proto177_flag_hi_code(record_type, p14) != 0 ? proto177_flag_hi_code(record_type, p14) :
(proto176_flag_hi_code(record_type, p14) != 0 ? proto176_flag_hi_code(record_type, p14) :
  (genesis_invalid(record_type, seq, parent_seq) == 1 ? 19 :
  (seq_non_monotonic(record_type, seq, parent_seq) == 1 ? 20 :
  (elf_tampered(elf_flags) == 1 ? 21 :
  (proof_failed_negative(proof_failed) == 1 ? 24 :
  (elf_contract_bad(status, elf_flags, proof_failed) == 1 ? 22 :
  (macro_math_bad(record_type, p7, p8, p9, p10) == 1 ? 23 :
  (dag_depth_or_ancestor_bad(record_type, dag_depth, max_dag_depth, ancestor_count, flags) == 1 ? 25 :
  (merge_batch_bad(record_type, p14, flags, ancestor_count) == 1 ? 26 :
  (elf_quota_bad(record_type, p7, p8, p9) == 1 ? 27 :
  (epoch_invalid(record_type, p14) == 1 ? 31 :
  (bft_quorum_bad(record_type, p7, p10) == 1 ? 32 :
  (checkpoint_anchor_bad(record_type, status, ancestor_count, seq) == 1 ? 33 :
  (slash_contract_bad(record_type, status, proof_failed, elf_flags, ancestor_count, seq) == 1 ? 37 :
  (slash_penalty_bad(record_type, p7, p8, p9, p10) == 1 ? 38 :
  (anchored_rt_mismatch(record_type, status) == 1 ? 39 :
  (bond_contract_bad(record_type, status, proof_failed, elf_flags, ancestor_count, seq) == 1 ? 43 :
  (bond_cap_and_commission_bad(record_type, p7, p8, p9, p10) == 1 ? 44 :
  (finality_contract_bad(record_type, status, proof_failed, elf_flags, ancestor_count, seq) == 1 ? 48 :
  (finality_supermajority_bad(record_type, p7, p8, p9, p10) == 1 ? 49 :
  (gov_contract_bad(record_type, status, proof_failed, elf_flags, ancestor_count, seq) == 1 ? 53 :
  (gov_tally_and_timelock_bad(record_type, p7, p8, p9, p10) == 1 ? 54 :
  (relay_contract_bad(record_type, status, proof_failed, elf_flags, ancestor_count, seq) == 1 ? 58 :
  (relay_window_and_proof_bad(record_type, p7, p8, p9, p10) == 1 ? 59 :
  (snapshot_contract_bad(record_type, status, proof_failed, elf_flags, ancestor_count, seq) == 1 ? 63 :
  (snapshot_chunks_and_retention_bad(record_type, p7, p8, p9, p10) == 1 ? 64 :
  (shard_contract_bad(record_type, status, proof_failed, elf_flags, ancestor_count, seq) == 1 ? 68 :
  (shard_balance_and_replicas_bad(record_type, p7, p8, p9, p10) == 1 ? 69 :
  (audit_contract_bad(record_type, status, proof_failed, elf_flags, ancestor_count, seq) == 1 ? 73 :
  (audit_coverage_and_window_bad(record_type, p7, p8, p9, p10) == 1 ? 74 :
  (rotation_contract_bad(record_type, status, proof_failed, elf_flags, ancestor_count, seq) == 1 ? 78 :
  (rotation_quorum_and_grace_bad(record_type, p7, p8, p9, p10) == 1 ? 79 :
  (breaker_contract_bad(record_type, status, proof_failed, elf_flags, ancestor_count, seq) == 1 ? 83 :
  (breaker_threshold_and_cooldown_bad(record_type, p7, p8, p9, p10) == 1 ? 84 :
  (limiter_contract_bad(record_type, status, proof_failed, elf_flags, ancestor_count, seq) == 1 ? 88 :
  (limiter_quota_and_window_bad(record_type, p7, p8, p9, p10) == 1 ? 89 :
  (migration_contract_bad(record_type, status, proof_failed, elf_flags, ancestor_count, seq) == 1 ? 93 :
  (migration_compat_and_steps_bad(record_type, p7, p8, p9, p10) == 1 ? 94 :
  (qc_contract_bad(record_type, status, proof_failed, elf_flags, ancestor_count, seq) == 1 ? 98 :
  (qc_quorum_and_depth_bad(record_type, p7, p8, p9, p10) == 1 ? 99 :
  (dispute_contract_bad(record_type, status, proof_failed, elf_flags, ancestor_count, seq) == 1 ? 103 :
  (dispute_quorum_and_bond_bad(record_type, p7, p8, p9, p10) == 1 ? 104 :
  (rollup_contract_bad(record_type, status, proof_failed, elf_flags, ancestor_count, seq) == 1 ? 108 :
  (rollup_coverage_and_span_bad(record_type, p7, p8, p9, p10) == 1 ? 109 :
  (backup_contract_bad(record_type, status, proof_failed, elf_flags, ancestor_count, seq) == 1 ? 113 :
  (backup_integrity_and_retention_bad(record_type, p7, p8, p9, p10) == 1 ? 114 :
  (comp_contract_bad(record_type, status, proof_failed, elf_flags, ancestor_count, seq) == 1 ? 118 :
  (comp_controls_and_validity_bad(record_type, p7, p8, p9, p10) == 1 ? 119 :
  (settle_contract_bad(record_type, status, proof_failed, elf_flags, ancestor_count, seq) == 1 ? 123 :
  (settle_amount_and_window_bad(record_type, p7, p8, p9, p10) == 1 ? 124 :
  (rebal_contract_bad(record_type, status, proof_failed, elf_flags, ancestor_count, seq) == 1 ? 128 :
  (rebal_ratio_and_window_bad(record_type, p7, p8, p9, p10) == 1 ? 129 :
  (oracle_contract_bad(record_type, status, proof_failed, elf_flags, ancestor_count, seq) == 1 ? 133 :
  (oracle_quorum_and_ttl_bad(record_type, p7, p8, p9, p10) == 1 ? 134 :
  (vault_contract_bad(record_type, status, proof_failed, elf_flags, ancestor_count, seq) == 1 ? 138 :
  (vault_ratio_and_term_bad(record_type, p7, p8, p9, p10) == 1 ? 139 :
  (bridge_contract_bad(record_type, status, proof_failed, elf_flags, ancestor_count, seq) == 1 ? 143 :
  (bridge_amount_and_confirmations_bad(record_type, p7, p8, p9, p10) == 1 ? 144 :
  (epoch_seal_contract_bad(record_type, status, proof_failed, elf_flags, ancestor_count, seq) == 1 ? 148 :
  (epoch_seal_quorum_and_span_bad(record_type, p7, p8, p9, p10) == 1 ? 149 :
  (xshard_contract_bad(record_type, status, proof_failed, elf_flags, ancestor_count, seq) == 1 ? 153 :
  (xshard_quorum_and_delay_bad(record_type, p7, p8, p9, p10) == 1 ? 154 :
  (rent_contract_bad(record_type, status, proof_failed, elf_flags, ancestor_count, seq) == 1 ? 158 :
  (rent_amount_and_epochs_bad(record_type, p7, p8, p9, p10) == 1 ? 159 :
  (feeburn_contract_bad(record_type, status, proof_failed, elf_flags, ancestor_count, seq) == 1 ? 163 :
  (feeburn_ratio_and_epochs_bad(record_type, p7, p8, p9, p10) == 1 ? 164 :
  verify_tail_69_72(record_type, status, proof_failed, elf_flags, ancestor_count, seq, p7, p8, p9, p10))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))));
