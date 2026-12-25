fn f_strip(x:int, bit:int) -> int =
x >= bit ? x - bit : x;
fn f_has(x:int, bit:int) -> int =
x >= bit ? 1 : 0;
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
fn record_type_valid(record_type:int) -> int =
record_type >= 0 && record_type <= 416 ? 1 : 0;
fn status_valid(status:int) -> int =
status >= 0 && status <= 414 ? 1 : 0;
fn inv_live_repo_ok(flags:int) -> int = flag_live_repo(flags) == 0 ? 1 : 0;
fn inv_sha256_ok(flags:int) -> int = flag_sha256_bad(flags) == 0 ? 1 : 0;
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
fn abs_diff(a:int, b:int) -> int = a >= b ? a - b : b - a;
fn macro_ratio_ok(baseline_bytes:int, macro_bytes:int, ratio_x100:int) -> int =
ratio_x100 == 0 ? 1 :
(abs_diff(ratio_x100 * macro_bytes, baseline_bytes * 100) <= 5 * macro_bytes ? 1 : 0);
fn macro_math_bad(record_type:int, baseline_bytes:int, macro_bytes:int, size_saved_bytes:int, ratio_x100:int) -> int =
record_type != 3 ? 0 :
(baseline_bytes <= 0 || macro_bytes <= 0 || baseline_bytes < macro_bytes ? 1 :
(size_saved_bytes != baseline_bytes - macro_bytes ? 1 :
(macro_ratio_ok(baseline_bytes, macro_bytes, ratio_x100) == 0 ? 1 : 0)));
fn merge_batch_bad(record_type:int, merge_branch_count:int, flags:int, ancestor_count:int) -> int =
record_type != 4 ? 0 :
(merge_branch_count < 2 || merge_branch_count > 64 || flag_merge_head_bad(flags) == 1 || ancestor_count < merge_branch_count ? 1 : 0);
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
fn shard_contract_bad(record_type:int, status:int, proof_failed:int, elf_flags:int, ancestor_count:int, seq:int) -> int =
record_type == 13 ? (status != 11 || proof_failed != 0 || elf_flags != 0 || ancestor_count < 1 || seq <= 0 ? 1 : 0) :
(status == 11 ? 1 : 0);
fn shard_balance_and_replicas_bad(record_type:int, p7:int, p8:int, p9:int, p10:int) -> int =
record_type != 13 ? 0 :
(p7 < 1 || p8 < 1 || p8 > p7 || p9 < 50 || p9 > 100 || p8 * 100 < p9 * p7 || p10 < 3 || p10 > 15 ? 1 : 0);
fn proto50_flag_code(flags:int) -> int =
flag_audit_trail_gap(flags) == 1 ? 70 :
(flag_audit_sig_expired(flags) == 1 ? 71 :
(flag_audit_policy_drift(flags) == 1 ? 72 : 0));
fn audit_contract_bad(rt:int, st:int, pf:int, ef:int, anc:int, seq:int) -> int =
rt == 14 ? (st != 12 || pf != 0 || ef != 0 || anc < 1 || seq <= 0 ? 1 : 0) :
(st == 12 ? 1 : 0);
fn audit_coverage_and_window_bad(rt:int, p7:int, p8:int, p9:int, p10:int) -> int =
rt != 14 ? 0 :
(p7 < 1 || p8 < 1 || p8 > p7 || p9 < 80 || p9 > 100 || p8 * 100 < p9 * p7 || p10 < 1 || p10 > 90 ? 1 : 0);
fn proto51_flag_code(flags:int) -> int =
flag_rot_key_reused(flags) == 1 ? 75 :
(flag_rot_grace_short(flags) == 1 ? 76 :
(flag_rot_quorum_unmet(flags) == 1 ? 77 : 0));
fn rotation_contract_bad(rt:int, st:int, pf:int, ef:int, anc:int, seq:int) -> int =
rt == 15 ? (st != 13 || pf != 0 || ef != 0 || anc < 1 || seq <= 0 ? 1 : 0) :
(st == 13 ? 1 : 0);
fn rotation_quorum_and_grace_bad(rt:int, p7:int, p8:int, p9:int, p10:int) -> int =
rt != 15 ? 0 :
(p7 < 3 || p8 < 1 || p8 > p7 || p9 < 67 || p9 > 100 || p8 * 100 < p9 * p7 || p10 < 2 || p10 > 60 ? 1 : 0);
fn proto52_flag_code(flags:int) -> int =
flag_cb_false_positive(flags) == 1 ? 80 :
(flag_cb_cooldown_short(flags) == 1 ? 81 :
(flag_cb_threshold_drift(flags) == 1 ? 82 : 0));
fn breaker_contract_bad(rt:int, st:int, pf:int, ef:int, anc:int, seq:int) -> int =
rt == 16 ? (st != 14 || pf != 0 || ef != 0 || anc < 1 || seq <= 0 ? 1 : 0) :
(st == 14 ? 1 : 0);
fn breaker_threshold_and_cooldown_bad(rt:int, p7:int, p8:int, p9:int, p10:int) -> int =
rt != 16 ? 0 :
(p7 < 5 || p8 < 1 || p8 > p7 || p9 < 1 || p9 > 50 || p8 * 100 < p9 * p7 || p10 < 1 || p10 > 120 ? 1 : 0);
fn proto53_flag_code(flags:int) -> int =
flag_rl_burst_exceeded(flags) == 1 ? 85 :
(flag_rl_window_skew(flags) == 1 ? 86 :
(flag_rl_bypass_attempt(flags) == 1 ? 87 : 0));
fn limiter_contract_bad(rt:int, st:int, pf:int, ef:int, anc:int, seq:int) -> int =
rt == 17 ? (st != 15 || pf != 0 || ef != 0 || anc < 1 || seq <= 0 ? 1 : 0) :
(st == 15 ? 1 : 0);
fn limiter_quota_and_window_bad(rt:int, p7:int, p8:int, p9:int, p10:int) -> int =
rt != 17 ? 0 :
(p7 < 10 || p8 < 1 || p8 > p7 || p9 < 50 || p9 > 100 || p8 * 100 < p9 * p7 || p10 < 1 || p10 > 3600 ? 1 : 0);
fn proto54_flag_code(flags:int) -> int =
flag_mig_field_dropped(flags) == 1 ? 90 :
(flag_mig_version_gap(flags) == 1 ? 91 :
(flag_mig_rollback_missing(flags) == 1 ? 92 : 0));
fn migration_contract_bad(rt:int, st:int, pf:int, ef:int, anc:int, seq:int) -> int =
rt == 18 ? (st != 16 || pf != 0 || ef != 0 || anc < 1 || seq <= 0 ? 1 : 0) :
(st == 16 ? 1 : 0);
fn migration_compat_and_steps_bad(rt:int, p7:int, p8:int, p9:int, p10:int) -> int =
rt != 18 ? 0 :
(p7 < 4 || p8 < 1 || p8 > p7 || p9 < 90 || p9 > 100 || p8 * 100 < p9 * p7 || p10 < 1 || p10 > 32 ? 1 : 0);
fn proto55_flag_code(flags:int) -> int =
flag_qc_sig_stale(flags) == 1 ? 95 :
(flag_qc_root_mismatch(flags) == 1 ? 96 :
(flag_qc_epoch_gap(flags) == 1 ? 97 : 0));
fn qc_contract_bad(rt:int, st:int, pf:int, ef:int, anc:int, seq:int) -> int =
rt == 19 ? (st != 17 || pf != 0 || ef != 0 || anc < 1 || seq <= 0 ? 1 : 0) :
(st == 17 ? 1 : 0);
fn qc_quorum_and_depth_bad(rt:int, p7:int, p8:int, p9:int, p10:int) -> int =
rt != 19 ? 0 :
(p7 < 4 || p8 < 1 || p8 > p7 || p9 < 67 || p9 > 100 || p8 * 100 < p9 * p7 || p10 < 1 || p10 > 64 ? 1 : 0);
fn proto56_flag_code(flags:int) -> int =
flag_dispute_evidence_missing(flags) == 1 ? 100 :
(flag_dispute_timeout_expired(flags) == 1 ? 101 :
(flag_dispute_arbiter_conflict(flags) == 1 ? 102 : 0));
fn dispute_contract_bad(rt:int, st:int, pf:int, ef:int, anc:int, seq:int) -> int =
rt == 20 ? (st != 18 || pf != 0 || ef != 0 || anc < 1 || seq <= 0 ? 1 : 0) :
(st == 18 ? 1 : 0);
fn dispute_quorum_and_bond_bad(rt:int, p7:int, p8:int, p9:int, p10:int) -> int =
rt != 20 ? 0 :
(p7 < 3 || p8 < 1 || p8 > p7 || p9 < 51 || p9 > 100 || p8 * 100 < p9 * p7 || p10 < 1 || p10 > 48 ? 1 : 0);
fn proto57_flag_code(flags:int) -> int =
flag_rollup_sample_gap(flags) == 1 ? 105 :
(flag_rollup_outlier_spike(flags) == 1 ? 106 :
(flag_rollup_checksum_bad(flags) == 1 ? 107 : 0));
fn rollup_contract_bad(rt:int, st:int, pf:int, ef:int, anc:int, seq:int) -> int =
rt == 21 ? (st != 19 || pf != 0 || ef != 0 || anc < 1 || seq <= 0 ? 1 : 0) :
(st == 19 ? 1 : 0);
fn rollup_coverage_and_span_bad(rt:int, p7:int, p8:int, p9:int, p10:int) -> int =
rt != 21 ? 0 :
(p7 < 4 || p8 < 1 || p8 > p7 || p9 < 80 || p9 > 100 || p8 * 100 < p9 * p7 || p10 < 1 || p10 > 1440 ? 1 : 0);
fn proto58_flag_code(flags:int) -> int =
flag_bkp_manifest_bad(flags) == 1 ? 110 :
(flag_bkp_chunk_corrupt(flags) == 1 ? 111 :
(flag_bkp_retention_expired(flags) == 1 ? 112 : 0));
fn backup_contract_bad(rt:int, st:int, pf:int, ef:int, anc:int, seq:int) -> int =
rt == 22 ? (st != 20 || pf != 0 || ef != 0 || anc < 1 || seq <= 0 ? 1 : 0) :
(st == 20 ? 1 : 0);
fn backup_integrity_and_retention_bad(rt:int, p7:int, p8:int, p9:int, p10:int) -> int =
rt != 22 ? 0 :
(p7 < 2 || p8 < 1 || p8 > p7 || p9 < 95 || p9 > 100 || p8 * 100 < p9 * p7 || p10 < 7 || p10 > 365 ? 1 : 0);
fn proto59_flag_code(flags:int) -> int =
flag_comp_evidence_stale(flags) == 1 ? 115 :
(flag_comp_control_failed(flags) == 1 ? 116 :
(flag_comp_signer_revoked(flags) == 1 ? 117 : 0));
fn comp_contract_bad(rt:int, st:int, pf:int, ef:int, anc:int, seq:int) -> int =
rt == 23 ? (st != 21 || pf != 0 || ef != 0 || anc < 1 || seq <= 0 ? 1 : 0) :
(st == 21 ? 1 : 0);
fn comp_controls_and_validity_bad(rt:int, p7:int, p8:int, p9:int, p10:int) -> int =
rt != 23 ? 0 :
(p7 < 5 || p8 < 1 || p8 > p7 || p9 < 90 || p9 > 100 || p8 * 100 < p9 * p7 || p10 < 1 || p10 > 365 ? 1 : 0);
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
fn settle_contract_bad(rt:int, st:int, pf:int, ef:int, anc:int, seq:int) -> int =
rt == 24 ? (st != 22 || pf != 0 || ef != 0 || anc < 1 || seq <= 0 ? 1 : 0) :
(st == 22 ? 1 : 0);
fn settle_amount_and_window_bad(rt:int, p7:int, p8:int, p9:int, p10:int) -> int =
rt != 24 ? 0 :
(p7 < 10 || p8 < 1 || p8 > p7 || p9 < 90 || p9 > 100 || p8 * 100 < p9 * p7 || p10 < 1 || p10 > 30 ? 1 : 0);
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
fn rebal_contract_bad(rt:int, st:int, pf:int, ef:int, anc:int, seq:int) -> int =
rt == 25 ? (st != 23 || pf != 0 || ef != 0 || anc < 1 || seq <= 0 ? 1 : 0) :
(st == 23 ? 1 : 0);
fn rebal_ratio_and_window_bad(rt:int, p7:int, p8:int, p9:int, p10:int) -> int =
rt != 25 ? 0 :
(p7 < 20 || p8 < 1 || p8 > p7 || p9 < 85 || p9 > 100 || p8 * 100 < p9 * p7 || p10 < 1 || p10 > 24 ? 1 : 0);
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
fn oracle_contract_bad(rt:int, st:int, pf:int, ef:int, anc:int, seq:int) -> int =
rt == 26 ? (st != 24 || pf != 0 || ef != 0 || anc < 1 || seq <= 0 ? 1 : 0) :
(st == 24 ? 1 : 0);
fn oracle_quorum_and_ttl_bad(rt:int, p7:int, p8:int, p9:int, p10:int) -> int =
rt != 26 ? 0 :
(p7 < 5 || p8 < 1 || p8 > p7 || p9 < 67 || p9 > 100 || p8 * 100 < p9 * p7 || p10 < 1 || p10 > 60 ? 1 : 0);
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
fn vault_contract_bad(rt:int, st:int, pf:int, ef:int, anc:int, seq:int) -> int =
rt == 27 ? (st != 25 || pf != 0 || ef != 0 || anc < 1 || seq <= 0 ? 1 : 0) :
(st == 25 ? 1 : 0);
fn vault_ratio_and_term_bad(rt:int, p7:int, p8:int, p9:int, p10:int) -> int =
rt != 27 ? 0 :
(p7 < 15 || p8 < 1 || p8 > p7 || p9 < 75 || p9 > 100 || p8 * 100 < p9 * p7 || p10 < 1 || p10 > 90 ? 1 : 0);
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
fn bridge_contract_bad(rt:int, st:int, pf:int, ef:int, anc:int, seq:int) -> int =
rt == 28 ? (st != 26 || pf != 0 || ef != 0 || anc < 1 || seq <= 0 ? 1 : 0) :
(st == 26 ? 1 : 0);
fn bridge_amount_and_confirmations_bad(rt:int, p7:int, p8:int, p9:int, p10:int) -> int =
rt != 28 ? 0 :
(p7 < 12 || p8 < 1 || p8 > p7 || p9 < 80 || p9 > 100 || p8 * 100 < p9 * p7 || p10 < 1 || p10 > 120 ? 1 : 0);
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
fn epoch_seal_contract_bad(rt:int, st:int, pf:int, ef:int, anc:int, seq:int) -> int =
rt == 29 ? (st != 27 || pf != 0 || ef != 0 || anc < 1 || seq <= 0 ? 1 : 0) :
(st == 27 ? 1 : 0);
fn epoch_seal_quorum_and_span_bad(rt:int, p7:int, p8:int, p9:int, p10:int) -> int =
rt != 29 ? 0 :
(p7 < 8 || p8 < 1 || p8 > p7 || p9 < 67 || p9 > 100 || p8 * 100 < p9 * p7 || p10 < 1 || p10 > 256 ? 1 : 0);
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
fn xshard_contract_bad(rt:int, st:int, pf:int, ef:int, anc:int, seq:int) -> int =
rt == 30 ? (st != 28 || pf != 0 || ef != 0 || anc < 1 || seq <= 0 ? 1 : 0) :
(st == 28 ? 1 : 0);
fn xshard_quorum_and_delay_bad(rt:int, p7:int, p8:int, p9:int, p10:int) -> int =
rt != 30 ? 0 :
(p7 < 6 || p8 < 1 || p8 > p7 || p9 < 67 || p9 > 100 || p8 * 100 < p9 * p7 || p10 < 1 || p10 > 180 ? 1 : 0);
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
fn rent_contract_bad(rt:int, st:int, pf:int, ef:int, anc:int, seq:int) -> int =
rt == 31 ? (st != 29 || pf != 0 || ef != 0 || anc < 1 || seq <= 0 ? 1 : 0) :
(st == 29 ? 1 : 0);
fn rent_amount_and_epochs_bad(rt:int, p7:int, p8:int, p9:int, p10:int) -> int =
rt != 31 ? 0 :
(p7 < 10 || p8 < 1 || p8 > p7 || p9 < 80 || p9 > 100 || p8 * 100 < p9 * p7 || p10 < 1 || p10 > 365 ? 1 : 0);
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
fn feeburn_contract_bad(rt:int, st:int, pf:int, ef:int, anc:int, seq:int) -> int =
rt == 32 ? (st != 30 || pf != 0 || ef != 0 || anc < 1 || seq <= 0 ? 1 : 0) :
(st == 30 ? 1 : 0);
fn feeburn_ratio_and_epochs_bad(rt:int, p7:int, p8:int, p9:int, p10:int) -> int =
rt != 32 ? 0 :
(p7 < 10 || p8 < 1 || p8 > p7 || p9 < 50 || p9 > 100 || p8 * 100 < p9 * p7 || p10 < 1 || p10 > 365 ? 1 : 0);
fn proto71_flag_hi_code(rt:int, p14:int) -> int =
rt != 35 ? 0 :
(f_has(f_strip(f_strip(p14, 34359738368000000), 17179869184000000), 8589934592000000) == 1 ? 175 :
(f_has(f_strip(p14, 34359738368000000), 17179869184000000) == 1 ? 176 :
(f_has(p14, 34359738368000000) == 1 ? 177 : 0)));
fn upgrade_contract_bad(rt:int, st:int, pf:int, ef:int, anc:int, seq:int) -> int =
rt == 35 ? (st != 33 || pf != 0 || ef != 0 || anc < 1 || seq <= 0 ? 1 : 0) :
(st == 33 ? 1 : 0);
fn upgrade_ratio_and_epochs_bad(rt:int, p7:int, p8:int, p9:int, p10:int) -> int =
rt != 35 ? 0 :
(p7 < 10 || p8 < 1 || p8 > p7 || p9 < 67 || p9 > 100 || p8 * 100 < p9 * p7 || p10 < 1 || p10 > 365 ? 1 : 0);
fn proto72_flag_hi_code(rt:int, p14:int) -> int =
rt != 36 ? 0 :
(f_has(f_strip(f_strip(p14, 274877906944000000), 137438953472000000), 68719476736000000) == 1 ? 180 :
(f_has(f_strip(p14, 274877906944000000), 137438953472000000) == 1 ? 181 :
(f_has(p14, 274877906944000000) == 1 ? 182 : 0)));
fn proto72_check(rt:int, st:int, pf:int, ef:int, anc:int, seq:int, p7:int, p8:int, p9:int, p10:int) -> int =
rt == 36 ?
(st != 34 || pf != 0 || ef != 0 || anc < 1 || seq <= 0 ? 183 :
(p7 < 10 || p8 < 1 || p8 > p7 || p9 < 75 || p9 > 100 || p8 * 100 < p9 * p7 || p10 < 1 || p10 > 365 ? 184 : 0)) :
(st == 34 ? 183 : 0);
fn proto73_flag_hi_code(rt:int, p14:int) -> int =
rt != 37 ? 0 :
(f_has(f_strip(f_strip(p14, 2199023255552000000), 1099511627776000000), 549755813888000000) == 1 ? 185 :
(f_has(f_strip(p14, 2199023255552000000), 1099511627776000000) == 1 ? 186 :
(f_has(p14, 2199023255552000000) == 1 ? 187 : 0)));
fn proto73_check(rt:int, st:int, pf:int, ef:int, anc:int, seq:int, p7:int, p8:int, p9:int, p10:int) -> int =
rt == 37 ?
(st != 35 || pf != 0 || ef != 0 || anc < 1 || seq <= 0 ? 188 :
(p7 < 10 || p8 < 1 || p8 > p7 || p9 < 60 || p9 > 100 || p8 * 100 < p9 * p7 || p10 < 1 || p10 > 365 ? 189 : 0)) :
(st == 35 ? 188 : 0);
fn proto74_flag_hi_code(rt:int, p14:int) -> int =
rt != 38 || p14 < 4398046511104000000 ? 0 :
(f_has(f_strip(f_strip(p14 - 4398046511104000000, 4000000), 2000000), 1000000) == 1 ? 190 :
(f_has(f_strip(p14 - 4398046511104000000, 4000000), 2000000) == 1 ? 191 :
(f_has(p14 - 4398046511104000000, 4000000) == 1 ? 192 : 0)));
fn proto74_check(rt:int, st:int, pf:int, ef:int, anc:int, seq:int, p7:int, p8:int, p9:int, p10:int) -> int =
rt == 38 ?
(st != 36 || pf != 0 || ef != 0 || anc < 1 || seq <= 0 ? 193 :
(p7 < 10 || p8 < 1 || p8 > p7 || p9 < 67 || p9 > 100 || p8 * 100 < p9 * p7 || p10 < 1 || p10 > 365 ? 194 : 0)) :
(st == 36 ? 193 : 0);
fn proto75_flag_hi_code(rt:int, p14:int) -> int =
rt != 39 || p14 < 4398046511104000000 ? 0 :
(f_has(f_strip(f_strip(p14 - 4398046511104000000, 32000000), 16000000), 8000000) == 1 ? 195 :
(f_has(f_strip(p14 - 4398046511104000000, 32000000), 16000000) == 1 ? 196 :
(f_has(p14 - 4398046511104000000, 32000000) == 1 ? 197 : 0)));
fn proto75_check(rt:int, st:int, pf:int, ef:int, anc:int, seq:int, p7:int, p8:int, p9:int, p10:int) -> int =
rt == 39 ?
(st != 37 || pf != 0 || ef != 0 || anc < 1 || seq <= 0 ? 198 :
(p7 < 10 || p8 < 1 || p8 > p7 || p9 < 75 || p9 > 100 || p8 * 100 < p9 * p7 || p10 < 1 || p10 > 365 ? 199 : 0)) :
(st == 37 ? 198 : 0);
fn proto76_flag_hi_code(rt:int, p14:int) -> int =
rt != 40 || p14 < 4398046511104000000 ? 0 :
(f_has(f_strip(f_strip(p14 - 4398046511104000000, 256000000), 128000000), 64000000) == 1 ? 200 :
(f_has(f_strip(p14 - 4398046511104000000, 256000000), 128000000) == 1 ? 201 :
(f_has(p14 - 4398046511104000000, 256000000) == 1 ? 202 : 0)));
fn proto76_check(rt:int, st:int, pf:int, ef:int, anc:int, seq:int, p7:int, p8:int, p9:int, p10:int) -> int =
rt == 40 ?
(st != 38 || pf != 0 || ef != 0 || anc < 1 || seq <= 0 ? 203 :
(rent_amount_and_epochs_bad(31, p7, p8, p9, p10) == 1 ? 204 : 0)) :
(st == 38 ? 203 : 0);
fn proto77_flag_hi_code(rt:int, p14:int) -> int =
rt != 41 || p14 < 4398046511104000000 ? 0 :
(f_has(f_strip(f_strip(p14 - 4398046511104000000, 2048000000), 1024000000), 512000000) == 1 ? 205 :
(f_has(f_strip(p14 - 4398046511104000000, 2048000000), 1024000000) == 1 ? 206 :
(f_has(p14 - 4398046511104000000, 2048000000) == 1 ? 207 : 0)));
fn proto77_check(rt:int, st:int, pf:int, ef:int, anc:int, seq:int, p7:int, p8:int, p9:int, p10:int) -> int =
rt == 41 ?
(st != 39 || pf != 0 || ef != 0 || anc < 1 || seq <= 0 ? 208 :
(rent_amount_and_epochs_bad(31, p7, p8, p9, p10) == 1 ? 209 : 0)) :
(st == 39 ? 208 : 0);
fn proto78_flag_hi_code(rt:int, p14:int) -> int =
rt != 42 || p14 < 4398046511104000000 ? 0 :
(f_has(f_strip(f_strip(p14 - 4398046511104000000, 16384000000), 8192000000), 4096000000) == 1 ? 210 :
(f_has(f_strip(p14 - 4398046511104000000, 16384000000), 8192000000) == 1 ? 211 :
(f_has(p14 - 4398046511104000000, 16384000000) == 1 ? 212 : 0)));
fn proto78_check(rt:int, st:int, pf:int, ef:int, anc:int, seq:int, p7:int, p8:int, p9:int, p10:int) -> int =
rt == 42 ?
(st != 40 || pf != 0 || ef != 0 || anc < 1 || seq <= 0 ? 213 :
(rent_amount_and_epochs_bad(31, p7, p8, p9, p10) == 1 ? 214 : 0)) :
(st == 40 ? 213 : 0);
fn proto79_flag_hi_code(rt:int, p14:int) -> int =
rt != 43 || p14 < 4398046511104000000 ? 0 :
(f_has(f_strip(f_strip(p14 - 4398046511104000000, 131072000000), 65536000000), 32768000000) == 1 ? 215 :
(f_has(f_strip(p14 - 4398046511104000000, 131072000000), 65536000000) == 1 ? 216 :
(f_has(p14 - 4398046511104000000, 131072000000) == 1 ? 217 : 0)));
fn proto79_check(rt:int, st:int, pf:int, ef:int, anc:int, seq:int, p7:int, p8:int, p9:int, p10:int) -> int =
rt == 43 ?
(st != 41 || pf != 0 || ef != 0 || anc < 1 || seq <= 0 ? 218 :
(rent_amount_and_epochs_bad(31, p7, p8, p9, p10) == 1 ? 219 : 0)) :
(st == 41 ? 218 : 0);
fn proto80_flag_hi_code(rt:int, p14:int) -> int =
rt != 44 || p14 < 4398046511104000000 ? 0 :
(f_has(f_strip(f_strip(p14 - 4398046511104000000, 1048576000000), 524288000000), 262144000000) == 1 ? 220 :
(f_has(f_strip(p14 - 4398046511104000000, 1048576000000), 524288000000) == 1 ? 221 :
(f_has(p14 - 4398046511104000000, 1048576000000) == 1 ? 222 : 0)));
fn proto80_check(rt:int, st:int, pf:int, ef:int, anc:int, seq:int, p7:int, p8:int, p9:int, p10:int) -> int =
rt == 44 ?
(st != 42 || pf != 0 || ef != 0 || anc < 1 || seq <= 0 ? 223 :
(rent_amount_and_epochs_bad(31, p7, p8, p9, p10) == 1 ? 224 : 0)) :
(st == 42 ? 223 : 0);
fn proto81_flag_hi_code(rt:int, p14:int) -> int =
rt != 45 || p14 < 4398046511104000000 ? 0 :
(f_has(f_strip(f_strip(p14 - 4398046511104000000, 8388608000000), 4194304000000), 2097152000000) == 1 ? 225 :
(f_has(f_strip(p14 - 4398046511104000000, 8388608000000), 4194304000000) == 1 ? 226 :
(f_has(p14 - 4398046511104000000, 8388608000000) == 1 ? 227 : 0)));
fn proto81_check(rt:int, st:int, pf:int, ef:int, anc:int, seq:int, p7:int, p8:int, p9:int, p10:int) -> int =
rt == 45 ?
(st != 43 || pf != 0 || ef != 0 || anc < 1 || seq <= 0 ? 228 :
(rent_amount_and_epochs_bad(31, p7, p8, p9, p10) == 1 ? 229 : 0)) :
(st == 43 ? 228 : 0);
fn proto82_flag_hi_code(rt:int, p14:int) -> int =
rt != 46 || p14 < 4398046511104000000 ? 0 :
(f_has(f_strip(f_strip(p14 - 4398046511104000000, 67108864000000), 33554432000000), 16777216000000) == 1 ? 230 :
(f_has(f_strip(p14 - 4398046511104000000, 67108864000000), 33554432000000) == 1 ? 231 :
(f_has(p14 - 4398046511104000000, 67108864000000) == 1 ? 232 : 0)));
fn proto82_check(rt:int, st:int, pf:int, ef:int, anc:int, seq:int, p7:int, p8:int, p9:int, p10:int) -> int =
rt == 46 ?
(st != 44 || pf != 0 || ef != 0 || anc < 1 || seq <= 0 ? 233 :
(rent_amount_and_epochs_bad(31, p7, p8, p9, p10) == 1 ? 234 : 0)) :
(st == 44 ? 233 : 0);
fn proto83_flag_hi_code(rt:int, p14:int) -> int =
rt != 47 || p14 < 4398046511104000000 ? 0 :
(f_has(f_strip(f_strip(p14 - 4398046511104000000, 536870912000000), 268435456000000), 134217728000000) == 1 ? 235 :
(f_has(f_strip(p14 - 4398046511104000000, 536870912000000), 268435456000000) == 1 ? 236 :
(f_has(p14 - 4398046511104000000, 536870912000000) == 1 ? 237 : 0)));
fn proto83_check(rt:int, st:int, pf:int, ef:int, anc:int, seq:int, p7:int, p8:int, p9:int, p10:int) -> int =
rt == 47 ?
(st != 45 || pf != 0 || ef != 0 || anc < 1 || seq <= 0 ? 238 :
(rent_amount_and_epochs_bad(31, p7, p8, p9, p10) == 1 ? 239 : 0)) :
(st == 45 ? 238 : 0);
fn proto84_flag_hi_code(rt:int, p14:int) -> int =
rt != 48 || p14 < 4398046511104000000 ? 0 :
(f_has(f_strip(f_strip(p14 - 4398046511104000000, 4294967296000000), 2147483648000000), 1073741824000000) == 1 ? 240 :
(f_has(f_strip(p14 - 4398046511104000000, 4294967296000000), 2147483648000000) == 1 ? 241 :
(f_has(p14 - 4398046511104000000, 4294967296000000) == 1 ? 242 : 0)));
fn proto84_check(rt:int, st:int, pf:int, ef:int, anc:int, seq:int, p7:int, p8:int, p9:int, p10:int) -> int =
rt == 48 ?
(st != 46 || pf != 0 || ef != 0 || anc < 1 || seq <= 0 ? 243 :
(rent_amount_and_epochs_bad(31, p7, p8, p9, p10) == 1 ? 244 : 0)) :
(st == 46 ? 243 : 0);
fn proto85_flag_hi_code(rt:int, p14:int) -> int =
rt != 49 || p14 < 4398046511104000000 ? 0 :
(f_has(f_strip(f_strip(p14 - 4398046511104000000, 34359738368000000), 17179869184000000), 8589934592000000) == 1 ? 245 :
(f_has(f_strip(p14 - 4398046511104000000, 34359738368000000), 17179869184000000) == 1 ? 246 :
(f_has(p14 - 4398046511104000000, 34359738368000000) == 1 ? 247 : 0)));
fn proto85_check(rt:int, st:int, pf:int, ef:int, anc:int, seq:int, p7:int, p8:int, p9:int, p10:int) -> int =
rt == 49 ?
(st != 47 || pf != 0 || ef != 0 || anc < 1 || seq <= 0 ? 248 :
(rent_amount_and_epochs_bad(31, p7, p8, p9, p10) == 1 ? 249 : 0)) :
(st == 47 ? 248 : 0);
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
fn claim_contract_bad(rt:int, st:int, pf:int, ef:int, anc:int, seq:int) -> int =
rt == 33 ? (st != 31 || pf != 0 || ef != 0 || anc < 1 || seq <= 0 ? 1 : 0) :
(st == 31 ? 1 : 0);
fn claim_coverage_and_days_bad(rt:int, p7:int, p8:int, p9:int, p10:int) -> int =
rt != 33 ? 0 :
(p7 < 10 || p8 < 1 || p8 > p7 || p9 < 60 || p9 > 100 || p8 * 100 < p9 * p7 || p10 < 1 || p10 > 180 ? 1 : 0);
fn proto70_flag_hi_code(rt:int, p14:int) -> int =
rt != 34 ? 0 :
(f_has(f_strip(f_strip(p14, 4294967296000000), 2147483648000000), 1073741824000000) == 1 ? 170 :
(f_has(f_strip(p14, 4294967296000000), 2147483648000000) == 1 ? 171 :
(f_has(p14, 4294967296000000) == 1 ? 172 : 0)));
fn backstop_contract_bad(rt:int, st:int, pf:int, ef:int, anc:int, seq:int) -> int =
rt == 34 ? (st != 32 || pf != 0 || ef != 0 || anc < 1 || seq <= 0 ? 1 : 0) :
(st == 32 ? 1 : 0);
fn backstop_ratio_and_epochs_bad(rt:int, p7:int, p8:int, p9:int, p10:int) -> int =
rt != 34 ? 0 :
(p7 < 10 || p8 < 1 || p8 > p7 || p9 < 50 || p9 > 100 || p8 * 100 < p9 * p7 || p10 < 1 || p10 > 365 ? 1 : 0);
fn proto86_flag_hi_code(rt:int, p14:int) -> int =
rt != 50 || p14 < 4398046511104000000 ? 0 :
(f_has(f_strip(f_strip(p14 - 4398046511104000000, 274877906944000000), 137438953472000000), 68719476736000000) == 1 ? 250 :
(f_has(f_strip(p14 - 4398046511104000000, 274877906944000000), 137438953472000000) == 1 ? 251 :
(f_has(p14 - 4398046511104000000, 274877906944000000) == 1 ? 252 : 0)));
fn proto86_check(rt:int, st:int, pf:int, ef:int, anc:int, seq:int, p7:int, p8:int, p9:int, p10:int) -> int =
rt == 50 ?
(st != 48 || pf != 0 || ef != 0 || anc < 1 || seq <= 0 ? 253 :
(rent_amount_and_epochs_bad(31, p7, p8, p9, p10) == 1 ? 254 : 0)) :
(st == 48 ? 253 : 0);
fn proto87_flag_hi_code(rt:int, p14:int) -> int =
rt != 51 || p14 < 4398046511104000000 ? 0 :
(f_has(f_strip(f_strip(p14 - 4398046511104000000, 2199023255552000000), 1099511627776000000), 549755813888000000) == 1 ? 255 :
(f_has(f_strip(p14 - 4398046511104000000, 2199023255552000000), 1099511627776000000) == 1 ? 256 :
(f_has(p14 - 4398046511104000000, 2199023255552000000) == 1 ? 257 : 0)));
fn proto87_check(rt:int, st:int, pf:int, ef:int, anc:int, seq:int, p7:int, p8:int, p9:int, p10:int) -> int =
rt == 51 ?
(st != 49 || pf != 0 || ef != 0 || anc < 1 || seq <= 0 ? 258 :
(rent_amount_and_epochs_bad(31, p7, p8, p9, p10) == 1 ? 259 : 0)) :
(st == 49 ? 258 : 0);
fn proto88_flag_hi_code(rt:int, p14:int) -> int =
rt != 52 || p14 < 4398046511104000000 ? 0 :
(f_has(f_strip(f_strip(p14 - 4398046511104000000, 4000000), 2000000), 1000000) == 1 ? 260 :
(f_has(f_strip(p14 - 4398046511104000000, 4000000), 2000000) == 1 ? 261 :
(f_has(p14 - 4398046511104000000, 4000000) == 1 ? 262 : 0)));
fn proto88_check(rt:int, st:int, pf:int, ef:int, anc:int, seq:int, p7:int, p8:int, p9:int, p10:int) -> int =
rt == 52 ?
(st != 50 || pf != 0 || ef != 0 || anc < 1 || seq <= 0 ? 263 :
(rent_amount_and_epochs_bad(31, p7, p8, p9, p10) == 1 ? 264 : 0)) :
(st == 50 ? 263 : 0);
fn proto89_flag_hi_code(rt:int, p14:int) -> int =
rt != 53 || p14 < 4398046511104000000 ? 0 :
(f_has(f_strip(f_strip(p14 - 4398046511104000000, 32000000), 16000000), 8000000) == 1 ? 265 :
(f_has(f_strip(p14 - 4398046511104000000, 32000000), 16000000) == 1 ? 266 :
(f_has(p14 - 4398046511104000000, 32000000) == 1 ? 267 : 0)));
fn proto89_check(rt:int, st:int, pf:int, ef:int, anc:int, seq:int, p7:int, p8:int, p9:int, p10:int) -> int =
rt == 53 ?
(st != 51 || pf != 0 || ef != 0 || anc < 1 || seq <= 0 ? 268 :
(rent_amount_and_epochs_bad(31, p7, p8, p9, p10) == 1 ? 269 : 0)) :
(st == 51 ? 268 : 0);
fn proto90_flag_hi_code(rt:int, p14:int) -> int =
rt != 54 || p14 < 4398046511104000000 ? 0 :
(f_has(f_strip(f_strip(p14 - 4398046511104000000, 256000000), 128000000), 64000000) == 1 ? 270 :
(f_has(f_strip(p14 - 4398046511104000000, 256000000), 128000000) == 1 ? 271 :
(f_has(p14 - 4398046511104000000, 256000000) == 1 ? 272 : 0)));
fn proto90_check(rt:int, st:int, pf:int, ef:int, anc:int, seq:int, p7:int, p8:int, p9:int, p10:int) -> int =
rt == 54 ?
(st != 52 || pf != 0 || ef != 0 || anc < 1 || seq <= 0 ? 273 :
(rent_amount_and_epochs_bad(31, p7, p8, p9, p10) == 1 ? 274 : 0)) :
(st == 52 ? 273 : 0);
fn proto91_flag_hi_code(rt:int, p14:int) -> int =
rt != 55 || p14 < 4398046511104000000 ? 0 :
(f_has(f_strip(f_strip(p14 - 4398046511104000000, 2048000000), 1024000000), 512000000) == 1 ? 275 :
(f_has(f_strip(p14 - 4398046511104000000, 2048000000), 1024000000) == 1 ? 276 :
(f_has(p14 - 4398046511104000000, 2048000000) == 1 ? 277 : 0)));
fn proto91_check(rt:int, st:int, pf:int, ef:int, anc:int, seq:int, p7:int, p8:int, p9:int, p10:int) -> int =
rt == 55 ?
(st != 53 || pf != 0 || ef != 0 || anc < 1 || seq <= 0 ? 278 :
(rent_amount_and_epochs_bad(31, p7, p8, p9, p10) == 1 ? 279 : 0)) :
(st == 53 ? 278 : 0);
fn proto92_flag_hi_code(rt:int, p14:int) -> int =
rt != 56 || p14 < 4398046511104000000 ? 0 :
(f_has(f_strip(f_strip(p14 - 4398046511104000000, 16384000000), 8192000000), 4096000000) == 1 ? 280 :
(f_has(f_strip(p14 - 4398046511104000000, 16384000000), 8192000000) == 1 ? 281 :
(f_has(p14 - 4398046511104000000, 16384000000) == 1 ? 282 : 0)));
fn proto92_check(rt:int, st:int, pf:int, ef:int, anc:int, seq:int, p7:int, p8:int, p9:int, p10:int) -> int =
rt == 56 ?
(st != 54 || pf != 0 || ef != 0 || anc < 1 || seq <= 0 ? 283 :
(rent_amount_and_epochs_bad(31, p7, p8, p9, p10) == 1 ? 284 : 0)) :
(st == 54 ? 283 : 0);
fn proto93_flag_hi_code(rt:int, p14:int) -> int =
rt != 57 || p14 < 4398046511104000000 ? 0 :
(f_has(f_strip(f_strip(p14 - 4398046511104000000, 131072000000), 65536000000), 32768000000) == 1 ? 285 :
(f_has(f_strip(p14 - 4398046511104000000, 131072000000), 65536000000) == 1 ? 286 :
(f_has(p14 - 4398046511104000000, 131072000000) == 1 ? 287 : 0)));
fn proto93_check(rt:int, st:int, pf:int, ef:int, anc:int, seq:int, p7:int, p8:int, p9:int, p10:int) -> int =
rt == 57 ?
(st != 55 || pf != 0 || ef != 0 || anc < 1 || seq <= 0 ? 288 :
(rent_amount_and_epochs_bad(31, p7, p8, p9, p10) == 1 ? 289 : 0)) :
(st == 55 ? 288 : 0);
fn proto94_flag_hi_code(rt:int, p14:int) -> int =
rt != 58 || p14 < 4398046511104000000 ? 0 :
(f_has(f_strip(f_strip(p14 - 4398046511104000000, 1048576000000), 524288000000), 262144000000) == 1 ? 290 :
(f_has(f_strip(p14 - 4398046511104000000, 1048576000000), 524288000000) == 1 ? 291 :
(f_has(p14 - 4398046511104000000, 1048576000000) == 1 ? 292 : 0)));
fn proto94_check(rt:int, st:int, pf:int, ef:int, anc:int, seq:int, p7:int, p8:int, p9:int, p10:int) -> int =
rt == 58 ?
(st != 56 || pf != 0 || ef != 0 || anc < 1 || seq <= 0 ? 293 :
(rent_amount_and_epochs_bad(31, p7, p8, p9, p10) == 1 ? 294 : 0)) :
(st == 56 ? 293 : 0);
fn proto95_flag_hi_code(rt:int, p14:int) -> int =
rt != 59 || p14 < 4398046511104000000 ? 0 :
(f_has(f_strip(f_strip(p14 - 4398046511104000000, 8388608000000), 4194304000000), 2097152000000) == 1 ? 295 :
(f_has(f_strip(p14 - 4398046511104000000, 8388608000000), 4194304000000) == 1 ? 296 :
(f_has(p14 - 4398046511104000000, 8388608000000) == 1 ? 297 : 0)));
fn proto95_check(rt:int, st:int, pf:int, ef:int, anc:int, seq:int, p7:int, p8:int, p9:int, p10:int) -> int =
rt == 59 ?
(st != 57 || pf != 0 || ef != 0 || anc < 1 || seq <= 0 ? 298 :
(rent_amount_and_epochs_bad(31, p7, p8, p9, p10) == 1 ? 299 : 0)) :
(st == 57 ? 298 : 0);
fn proto96_flag_hi_code(rt:int, p14:int) -> int =
rt != 60 || p14 < 4398046511104000000 ? 0 :
(f_has(f_strip(f_strip(p14 - 4398046511104000000, 67108864000000), 33554432000000), 16777216000000) == 1 ? 300 :
(f_has(f_strip(p14 - 4398046511104000000, 67108864000000), 33554432000000) == 1 ? 301 :
(f_has(p14 - 4398046511104000000, 67108864000000) == 1 ? 302 : 0)));
fn proto96_check(rt:int, st:int, pf:int, ef:int, anc:int, seq:int, p7:int, p8:int, p9:int, p10:int) -> int =
rt == 60 ?
(st != 58 || pf != 0 || ef != 0 || anc < 1 || seq <= 0 ? 303 :
(rent_amount_and_epochs_bad(31, p7, p8, p9, p10) == 1 ? 304 : 0)) :
(st == 58 ? 303 : 0);
fn proto97_flag_hi_code(rt:int, p14:int) -> int =
rt != 61 || p14 < 4398046511104000000 ? 0 :
(f_has(f_strip(f_strip(p14 - 4398046511104000000, 536870912000000), 268435456000000), 134217728000000) == 1 ? 305 :
(f_has(f_strip(p14 - 4398046511104000000, 536870912000000), 268435456000000) == 1 ? 306 :
(f_has(p14 - 4398046511104000000, 536870912000000) == 1 ? 307 : 0)));
fn proto97_check(rt:int, st:int, pf:int, ef:int, anc:int, seq:int, p7:int, p8:int, p9:int, p10:int) -> int =
rt == 61 ?
(st != 59 || pf != 0 || ef != 0 || anc < 1 || seq <= 0 ? 308 :
(rent_amount_and_epochs_bad(31, p7, p8, p9, p10) == 1 ? 309 : 0)) :
(st == 59 ? 308 : 0);
fn proto98_flag_hi_code(rt:int, p14:int) -> int =
rt != 62 || p14 < 4398046511104000000 ? 0 :
(f_has(f_strip(f_strip(p14 - 4398046511104000000, 4294967296000000), 2147483648000000), 1073741824000000) == 1 ? 310 :
(f_has(f_strip(p14 - 4398046511104000000, 4294967296000000), 2147483648000000) == 1 ? 311 :
(f_has(p14 - 4398046511104000000, 4294967296000000) == 1 ? 312 : 0)));
fn proto98_check(rt:int, st:int, pf:int, ef:int, anc:int, seq:int, p7:int, p8:int, p9:int, p10:int) -> int =
rt == 62 ?
(st != 60 || pf != 0 || ef != 0 || anc < 1 || seq <= 0 ? 313 :
(rent_amount_and_epochs_bad(31, p7, p8, p9, p10) == 1 ? 314 : 0)) :
(st == 60 ? 313 : 0);
fn proto99_flag_hi_code(rt:int, p14:int) -> int =
rt != 63 || p14 < 4398046511104000000 ? 0 :
(f_has(f_strip(f_strip(p14 - 4398046511104000000, 34359738368000000), 17179869184000000), 8589934592000000) == 1 ? 315 :
(f_has(f_strip(p14 - 4398046511104000000, 34359738368000000), 17179869184000000) == 1 ? 316 :
(f_has(p14 - 4398046511104000000, 34359738368000000) == 1 ? 317 : 0)));
fn proto99_check(rt:int, st:int, pf:int, ef:int, anc:int, seq:int, p7:int, p8:int, p9:int, p10:int) -> int =
rt == 63 ?
(st != 61 || pf != 0 || ef != 0 || anc < 1 || seq <= 0 ? 318 :
(rent_amount_and_epochs_bad(31, p7, p8, p9, p10) == 1 ? 319 : 0)) :
(st == 61 ? 318 : 0);
fn proto100_flag_hi_code(rt:int, p14:int) -> int =
rt != 64 || p14 < 4398046511104000000 ? 0 :
(f_has(f_strip(f_strip(p14 - 4398046511104000000, 274877906944000000), 137438953472000000), 68719476736000000) == 1 ? 320 :
(f_has(f_strip(p14 - 4398046511104000000, 274877906944000000), 137438953472000000) == 1 ? 321 :
(f_has(p14 - 4398046511104000000, 274877906944000000) == 1 ? 322 : 0)));
fn proto100_check(rt:int, st:int, pf:int, ef:int, anc:int, seq:int, p7:int, p8:int, p9:int, p10:int) -> int =
rt == 64 ?
(st != 62 || pf != 0 || ef != 0 || anc < 1 || seq <= 0 ? 323 :
(rent_amount_and_epochs_bad(31, p7, p8, p9, p10) == 1 ? 324 : 0)) :
(st == 62 ? 323 : 0);
fn proto101_flag_hi_code(rt:int, p14:int) -> int =
rt != 65 || p14 < 4398046511104000000 ? 0 :
(f_has(f_strip(f_strip(p14 - 4398046511104000000, 2199023255552000000), 1099511627776000000), 549755813888000000) == 1 ? 325 :
(f_has(f_strip(p14 - 4398046511104000000, 2199023255552000000), 1099511627776000000) == 1 ? 326 :
(f_has(p14 - 4398046511104000000, 2199023255552000000) == 1 ? 327 : 0)));
fn proto101_check(rt:int, st:int, pf:int, ef:int, anc:int, seq:int, p7:int, p8:int, p9:int, p10:int) -> int =
rt == 65 ?
(st != 63 || pf != 0 || ef != 0 || anc < 1 || seq <= 0 ? 328 :
(rent_amount_and_epochs_bad(31, p7, p8, p9, p10) == 1 ? 329 : 0)) :
(st == 63 ? 328 : 0);
fn proto102_flag_hi_code(rt:int, p14:int) -> int =
rt != 66 || p14 < 8246337208320000000 ? 0 :
(f_has(f_strip(f_strip(p14 - 8246337208320000000, 4000000000000), 2000000000000), 1000000000000) == 1 ? 330 :
(f_has(f_strip(p14 - 8246337208320000000, 4000000000000), 2000000000000) == 1 ? 331 :
(f_has(p14 - 8246337208320000000, 4000000000000) == 1 ? 332 : 0)));
fn proto102_check(rt:int, st:int, pf:int, ef:int, anc:int, seq:int, p7:int, p8:int, p9:int, p10:int) -> int =
rt == 66 ?
(st != 64 || pf != 0 || ef != 0 || anc < 1 || seq <= 0 ? 333 :
(rent_amount_and_epochs_bad(31, p7, p8, p9, p10) == 1 ? 334 : 0)) :
(st == 64 ? 333 : 0);
fn proto103_flag_hi_code(rt:int, p14:int) -> int =
rt != 67 || p14 < 8246337208320000000 ? 0 :
(f_has(f_strip(f_strip(p14 - 8246337208320000000, 32000000000000), 16000000000000), 8000000000000) == 1 ? 335 :
(f_has(f_strip(p14 - 8246337208320000000, 32000000000000), 16000000000000) == 1 ? 336 :
(f_has(p14 - 8246337208320000000, 32000000000000) == 1 ? 337 : 0)));
fn proto103_check(rt:int, st:int, pf:int, ef:int, anc:int, seq:int, p7:int, p8:int, p9:int, p10:int) -> int =
rt == 67 ?
(st != 65 || pf != 0 || ef != 0 || anc < 1 || seq <= 0 ? 338 :
(rent_amount_and_epochs_bad(31, p7, p8, p9, p10) == 1 ? 339 : 0)) :
(st == 65 ? 338 : 0);
fn proto104_flag_hi_code(rt:int, p14:int) -> int =
rt != 68 || p14 < 8246337208320000000 ? 0 :
(f_has(f_strip(f_strip(p14 - 8246337208320000000, 256000000000000), 128000000000000), 64000000000000) == 1 ? 340 :
(f_has(f_strip(p14 - 8246337208320000000, 256000000000000), 128000000000000) == 1 ? 341 :
(f_has(p14 - 8246337208320000000, 256000000000000) == 1 ? 342 : 0)));
fn proto104_check(rt:int, st:int, pf:int, ef:int, anc:int, seq:int, p7:int, p8:int, p9:int, p10:int) -> int =
rt == 68 ?
(st != 66 || pf != 0 || ef != 0 || anc < 1 || seq <= 0 ? 343 :
(rent_amount_and_epochs_bad(31, p7, p8, p9, p10) == 1 ? 344 : 0)) :
(st == 66 ? 343 : 0);
fn proto105_flag_hi_code(rt:int, p14:int) -> int =
rt != 69 || p14 < 8246337208320000000 ? 0 :
(f_has(f_strip(f_strip(p14 - 8246337208320000000, 2048000000000000), 1024000000000000), 512000000000000) == 1 ? 345 :
(f_has(f_strip(p14 - 8246337208320000000, 2048000000000000), 1024000000000000) == 1 ? 346 :
(f_has(p14 - 8246337208320000000, 2048000000000000) == 1 ? 347 : 0)));
fn proto105_check(rt:int, st:int, pf:int, ef:int, anc:int, seq:int, p7:int, p8:int, p9:int, p10:int) -> int =
rt == 69 ?
(st != 67 || pf != 0 || ef != 0 || anc < 1 || seq <= 0 ? 348 :
(rent_amount_and_epochs_bad(31, p7, p8, p9, p10) == 1 ? 349 : 0)) :
(st == 67 ? 348 : 0);
fn proto106_flag_hi_code(rt:int, p14:int) -> int =
rt != 70 || p14 < 8246337208320000000 ? 0 :
(f_has(f_strip(f_strip(p14 - 8246337208320000000, 16384000000000000), 8192000000000000), 4096000000000000) == 1 ? 350 :
(f_has(f_strip(p14 - 8246337208320000000, 16384000000000000), 8192000000000000) == 1 ? 351 :
(f_has(p14 - 8246337208320000000, 16384000000000000) == 1 ? 352 : 0)));
fn proto106_check(rt:int, st:int, pf:int, ef:int, anc:int, seq:int, p7:int, p8:int, p9:int, p10:int) -> int =
rt == 70 ?
(st != 68 || pf != 0 || ef != 0 || anc < 1 || seq <= 0 ? 353 :
(rent_amount_and_epochs_bad(31, p7, p8, p9, p10) == 1 ? 354 : 0)) :
(st == 68 ? 353 : 0);
fn proto107_flag_hi_code(rt:int, p14:int) -> int =
rt != 71 || p14 < 8246337208320000000 ? 0 :
(f_has(f_strip(f_strip(p14 - 8246337208320000000, 131072000000000000), 65536000000000000), 32768000000000000) == 1 ? 355 :
(f_has(f_strip(p14 - 8246337208320000000, 131072000000000000), 65536000000000000) == 1 ? 356 :
(f_has(p14 - 8246337208320000000, 131072000000000000) == 1 ? 357 : 0)));
fn proto107_check(rt:int, st:int, pf:int, ef:int, anc:int, seq:int, p7:int, p8:int, p9:int, p10:int) -> int =
rt == 71 ?
(st != 69 || pf != 0 || ef != 0 || anc < 1 || seq <= 0 ? 358 :
(rent_amount_and_epochs_bad(31, p7, p8, p9, p10) == 1 ? 359 : 0)) :
(st == 69 ? 358 : 0);
fn proto108_flag_hi_code(rt:int, p14:int) -> int =
rt != 72 || p14 < 8475713208320000000 ? 0 :
(f_has(f_strip(f_strip(p14 - 8475713208320000000, 4000000000000), 2000000000000), 1000000000000) == 1 ? 360 :
(f_has(f_strip(p14 - 8475713208320000000, 4000000000000), 2000000000000) == 1 ? 361 :
(f_has(p14 - 8475713208320000000, 4000000000000) == 1 ? 362 : 0)));
fn proto108_check(rt:int, st:int, pf:int, ef:int, anc:int, seq:int, p7:int, p8:int, p9:int, p10:int) -> int =
rt == 72 ?
(st != 70 || pf != 0 || ef != 0 || anc < 1 || seq <= 0 ? 363 :
(rent_amount_and_epochs_bad(31, p7, p8, p9, p10) == 1 ? 364 : 0)) :
(st == 70 ? 363 : 0);
fn proto109_flag_hi_code(rt:int, p14:int) -> int =
rt != 73 || p14 < 8475713208320000000 ? 0 :
(f_has(f_strip(f_strip(p14 - 8475713208320000000, 32000000000000), 16000000000000), 8000000000000) == 1 ? 365 :
(f_has(f_strip(p14 - 8475713208320000000, 32000000000000), 16000000000000) == 1 ? 366 :
(f_has(p14 - 8475713208320000000, 32000000000000) == 1 ? 367 : 0)));
fn proto109_check(rt:int, st:int, pf:int, ef:int, anc:int, seq:int, p7:int, p8:int, p9:int, p10:int) -> int =
rt == 73 ?
(st != 71 || pf != 0 || ef != 0 || anc < 1 || seq <= 0 ? 368 :
(rent_amount_and_epochs_bad(31, p7, p8, p9, p10) == 1 ? 369 : 0)) :
(st == 71 ? 368 : 0);
fn proto110_flag_hi_code(rt:int, p14:int) -> int =
rt != 74 || p14 < 8475713208320000000 ? 0 :
(f_has(f_strip(f_strip(p14 - 8475713208320000000, 256000000000000), 128000000000000), 64000000000000) == 1 ? 370 :
(f_has(f_strip(p14 - 8475713208320000000, 256000000000000), 128000000000000) == 1 ? 371 :
(f_has(p14 - 8475713208320000000, 256000000000000) == 1 ? 372 : 0)));
fn proto110_check(rt:int, st:int, pf:int, ef:int, anc:int, seq:int, p7:int, p8:int, p9:int, p10:int) -> int =
rt == 74 ?
(st != 72 || pf != 0 || ef != 0 || anc < 1 || seq <= 0 ? 373 :
(rent_amount_and_epochs_bad(31, p7, p8, p9, p10) == 1 ? 374 : 0)) :
(st == 72 ? 373 : 0);
fn proto111_flag_hi_code(rt:int, p14:int) -> int =
rt != 75 || p14 < 8475713208320000000 ? 0 :
(f_has(f_strip(f_strip(p14 - 8475713208320000000, 2048000000000000), 1024000000000000), 512000000000000) == 1 ? 375 :
(f_has(f_strip(p14 - 8475713208320000000, 2048000000000000), 1024000000000000) == 1 ? 376 :
(f_has(p14 - 8475713208320000000, 2048000000000000) == 1 ? 377 : 0)));
fn proto111_check(rt:int, st:int, pf:int, ef:int, anc:int, seq:int, p7:int, p8:int, p9:int, p10:int) -> int =
rt == 75 ?
(st != 73 || pf != 0 || ef != 0 || anc < 1 || seq <= 0 ? 378 :
(rent_amount_and_epochs_bad(31, p7, p8, p9, p10) == 1 ? 379 : 0)) :
(st == 73 ? 378 : 0);
fn proto112_flag_hi_code(rt:int, p14:int) -> int =
rt != 76 || p14 < 8475713208320000000 ? 0 :
(f_has(f_strip(f_strip(p14 - 8475713208320000000, 16384000000000000), 8192000000000000), 4096000000000000) == 1 ? 380 :
(f_has(f_strip(p14 - 8475713208320000000, 16384000000000000), 8192000000000000) == 1 ? 381 :
(f_has(p14 - 8475713208320000000, 16384000000000000) == 1 ? 382 : 0)));
fn proto112_check(rt:int, st:int, pf:int, ef:int, anc:int, seq:int, p7:int, p8:int, p9:int, p10:int) -> int =
rt == 76 ?
(st != 74 || pf != 0 || ef != 0 || anc < 1 || seq <= 0 ? 383 :
(rent_amount_and_epochs_bad(31, p7, p8, p9, p10) == 1 ? 384 : 0)) :
(st == 74 ? 383 : 0);
fn proto113_flag_hi_code(rt:int, p14:int) -> int =
rt != 77 || p14 < 8475713208320000000 ? 0 :
(f_has(f_strip(f_strip(p14 - 8475713208320000000, 131072000000000000), 65536000000000000), 32768000000000000) == 1 ? 385 :
(f_has(f_strip(p14 - 8475713208320000000, 131072000000000000), 65536000000000000) == 1 ? 386 :
(f_has(p14 - 8475713208320000000, 131072000000000000) == 1 ? 387 : 0)));
fn proto113_check(rt:int, st:int, pf:int, ef:int, anc:int, seq:int, p7:int, p8:int, p9:int, p10:int) -> int =
rt == 77 ?
(st != 75 || pf != 0 || ef != 0 || anc < 1 || seq <= 0 ? 388 :
(rent_amount_and_epochs_bad(31, p7, p8, p9, p10) == 1 ? 389 : 0)) :
(st == 75 ? 388 : 0);
fn proto114_flag_hi_code(rt:int, p14:int) -> int =
rt != 78 || p14 < 8737857208320000000 ? 0 :
(f_has(f_strip(f_strip(p14 - 8737857208320000000, 4000000000000), 2000000000000), 1000000000000) == 1 ? 390 :
(f_has(f_strip(p14 - 8737857208320000000, 4000000000000), 2000000000000) == 1 ? 391 :
(f_has(p14 - 8737857208320000000, 4000000000000) == 1 ? 392 : 0)));
fn proto114_check(rt:int, st:int, pf:int, ef:int, anc:int, seq:int, p7:int, p8:int, p9:int, p10:int) -> int =
rt == 78 ?
(st != 76 || pf != 0 || ef != 0 || anc < 1 || seq <= 0 ? 393 :
(rent_amount_and_epochs_bad(31, p7, p8, p9, p10) == 1 ? 394 : 0)) :
(st == 76 ? 393 : 0);
fn proto115_flag_hi_code(rt:int, p14:int) -> int =
rt != 79 || p14 < 8737857208320000000 ? 0 :
(f_has(f_strip(f_strip(p14 - 8737857208320000000, 32000000000000), 16000000000000), 8000000000000) == 1 ? 395 :
(f_has(f_strip(p14 - 8737857208320000000, 32000000000000), 16000000000000) == 1 ? 396 :
(f_has(p14 - 8737857208320000000, 32000000000000) == 1 ? 397 : 0)));
fn proto115_check(rt:int, st:int, pf:int, ef:int, anc:int, seq:int, p7:int, p8:int, p9:int, p10:int) -> int =
rt == 79 ?
(st != 77 || pf != 0 || ef != 0 || anc < 1 || seq <= 0 ? 398 :
(rent_amount_and_epochs_bad(31, p7, p8, p9, p10) == 1 ? 399 : 0)) :
(st == 77 ? 398 : 0);
fn proto116_flag_hi_code(rt:int, p14:int) -> int =
rt != 80 || p14 < 8737857208320000000 ? 0 :
(f_has(f_strip(f_strip(p14 - 8737857208320000000, 256000000000000), 128000000000000), 64000000000000) == 1 ? 400 :
(f_has(f_strip(p14 - 8737857208320000000, 256000000000000), 128000000000000) == 1 ? 401 :
(f_has(p14 - 8737857208320000000, 256000000000000) == 1 ? 402 : 0)));
fn proto116_check(rt:int, st:int, pf:int, ef:int, anc:int, seq:int, p7:int, p8:int, p9:int, p10:int) -> int =
rt == 80 ?
(st != 78 || pf != 0 || ef != 0 || anc < 1 || seq <= 0 ? 403 :
(rent_amount_and_epochs_bad(31, p7, p8, p9, p10) == 1 ? 404 : 0)) :
(st == 78 ? 403 : 0);
fn proto117_flag_hi_code(rt:int, p14:int) -> int =
rt != 81 || p14 < 8737857208320000000 ? 0 :
(f_has(f_strip(f_strip(p14 - 8737857208320000000, 2048000000000000), 1024000000000000), 512000000000000) == 1 ? 405 :
(f_has(f_strip(p14 - 8737857208320000000, 2048000000000000), 1024000000000000) == 1 ? 406 :
(f_has(p14 - 8737857208320000000, 2048000000000000) == 1 ? 407 : 0)));
fn proto117_check(rt:int, st:int, pf:int, ef:int, anc:int, seq:int, p7:int, p8:int, p9:int, p10:int) -> int =
rt == 81 ?
(st != 79 || pf != 0 || ef != 0 || anc < 1 || seq <= 0 ? 408 :
(rent_amount_and_epochs_bad(31, p7, p8, p9, p10) == 1 ? 409 : 0)) :
(st == 79 ? 408 : 0);
fn proto118_flag_hi_code(rt:int, p14:int) -> int =
rt != 82 || p14 < 8737857208320000000 ? 0 :
(f_has(f_strip(f_strip(p14 - 8737857208320000000, 16384000000000000), 8192000000000000), 4096000000000000) == 1 ? 410 :
(f_has(f_strip(p14 - 8737857208320000000, 16384000000000000), 8192000000000000) == 1 ? 411 :
(f_has(p14 - 8737857208320000000, 16384000000000000) == 1 ? 412 : 0)));
fn proto118_check(rt:int, st:int, pf:int, ef:int, anc:int, seq:int, p7:int, p8:int, p9:int, p10:int) -> int =
rt == 82 ?
(st != 80 || pf != 0 || ef != 0 || anc < 1 || seq <= 0 ? 413 :
(rent_amount_and_epochs_bad(31, p7, p8, p9, p10) == 1 ? 414 : 0)) :
(st == 80 ? 413 : 0);
fn proto119_flag_hi_code(rt:int, p14:int) -> int =
rt != 83 || p14 < 8737857208320000000 ? 0 :
(f_has(f_strip(f_strip(p14 - 8737857208320000000, 131072000000000000), 65536000000000000), 32768000000000000) == 1 ? 415 :
(f_has(f_strip(p14 - 8737857208320000000, 131072000000000000), 65536000000000000) == 1 ? 416 :
(f_has(p14 - 8737857208320000000, 131072000000000000) == 1 ? 417 : 0)));
fn proto119_check(rt:int, st:int, pf:int, ef:int, anc:int, seq:int, p7:int, p8:int, p9:int, p10:int) -> int =
rt == 83 ?
(st != 81 || pf != 0 || ef != 0 || anc < 1 || seq <= 0 ? 418 :
(rent_amount_and_epochs_bad(31, p7, p8, p9, p10) == 1 ? 419 : 0)) :
(st == 81 ? 418 : 0);
fn proto120_flag_hi_code(rt:int, p14:int) -> int =
rt != 84 || p14 < 9000001208320000000 ? 0 :
(f_has(f_strip(f_strip(p14 - 9000001208320000000, 4000000000000), 2000000000000), 1000000000000) == 1 ? 420 :
(f_has(f_strip(p14 - 9000001208320000000, 4000000000000), 2000000000000) == 1 ? 421 :
(f_has(p14 - 9000001208320000000, 4000000000000) == 1 ? 422 : 0)));
fn proto120_check(rt:int, st:int, pf:int, ef:int, anc:int, seq:int, p7:int, p8:int, p9:int, p10:int) -> int =
rt == 84 ?
(st != 82 || pf != 0 || ef != 0 || anc < 1 || seq <= 0 ? 423 :
(rent_amount_and_epochs_bad(31, p7, p8, p9, p10) == 1 ? 424 : 0)) :
(st == 82 ? 423 : 0);
fn proto121_flag_hi_code(rt:int, p14:int) -> int =
rt != 85 || p14 < 9000001208320000000 ? 0 :
(f_has(f_strip(f_strip(p14 - 9000001208320000000, 32000000000000), 16000000000000), 8000000000000) == 1 ? 425 :
(f_has(f_strip(p14 - 9000001208320000000, 32000000000000), 16000000000000) == 1 ? 426 :
(f_has(p14 - 9000001208320000000, 32000000000000) == 1 ? 427 : 0)));
fn proto121_check(rt:int, st:int, pf:int, ef:int, anc:int, seq:int, p7:int, p8:int, p9:int, p10:int) -> int =
rt == 85 ?
(st != 83 || pf != 0 || ef != 0 || anc < 1 || seq <= 0 ? 428 :
(rent_amount_and_epochs_bad(31, p7, p8, p9, p10) == 1 ? 429 : 0)) :
(st == 83 ? 428 : 0);
fn proto122_flag_hi_code(rt:int, p14:int) -> int =
rt != 86 || p14 < 9000001208320000000 ? 0 :
(f_has(f_strip(f_strip(p14 - 9000001208320000000, 256000000000000), 128000000000000), 64000000000000) == 1 ? 430 :
(f_has(f_strip(p14 - 9000001208320000000, 256000000000000), 128000000000000) == 1 ? 431 :
(f_has(p14 - 9000001208320000000, 256000000000000) == 1 ? 432 : 0)));
fn proto122_check(rt:int, st:int, pf:int, ef:int, anc:int, seq:int, p7:int, p8:int, p9:int, p10:int) -> int =
rt == 86 ?
(st != 84 || pf != 0 || ef != 0 || anc < 1 || seq <= 0 ? 433 :
(rent_amount_and_epochs_bad(31, p7, p8, p9, p10) == 1 ? 434 : 0)) :
(st == 84 ? 433 : 0);
fn proto123_flag_hi_code(rt:int, p14:int) -> int =
rt != 87 || p14 < 9000001208320000000 ? 0 :
(f_has(f_strip(f_strip(p14 - 9000001208320000000, 2048000000000000), 1024000000000000), 512000000000000) == 1 ? 435 :
(f_has(f_strip(p14 - 9000001208320000000, 2048000000000000), 1024000000000000) == 1 ? 436 :
(f_has(p14 - 9000001208320000000, 2048000000000000) == 1 ? 437 : 0)));
fn proto123_check(rt:int, st:int, pf:int, ef:int, anc:int, seq:int, p7:int, p8:int, p9:int, p10:int) -> int =
rt == 87 ?
(st != 85 || pf != 0 || ef != 0 || anc < 1 || seq <= 0 ? 438 :
(rent_amount_and_epochs_bad(31, p7, p8, p9, p10) == 1 ? 439 : 0)) :
(st == 85 ? 438 : 0);
fn proto124_flag_hi_code(rt:int, p14:int) -> int =
rt != 88 || p14 < 9000001208320000000 ? 0 :
(f_has(f_strip(f_strip(p14 - 9000001208320000000, 16384000000000000), 8192000000000000), 4096000000000000) == 1 ? 440 :
(f_has(f_strip(p14 - 9000001208320000000, 16384000000000000), 8192000000000000) == 1 ? 441 :
(f_has(p14 - 9000001208320000000, 16384000000000000) == 1 ? 442 : 0)));
fn proto124_check(rt:int, st:int, pf:int, ef:int, anc:int, seq:int, p7:int, p8:int, p9:int, p10:int) -> int =
rt == 88 ?
(st != 86 || pf != 0 || ef != 0 || anc < 1 || seq <= 0 ? 443 :
(rent_amount_and_epochs_bad(31, p7, p8, p9, p10) == 1 ? 444 : 0)) :
(st == 86 ? 443 : 0);
fn proto125_flag_hi_code(rt:int, p14:int) -> int =
rt != 89 || p14 < 9030000000000000000 ? 0 :
(f_has(f_strip(f_strip(p14 - 9030000000000000000, 4000000000000), 2000000000000), 1000000000000) == 1 ? 445 :
(f_has(f_strip(p14 - 9030000000000000000, 4000000000000), 2000000000000) == 1 ? 446 :
(f_has(p14 - 9030000000000000000, 4000000000000) == 1 ? 447 : 0)));
fn proto125_check(rt:int, st:int, pf:int, ef:int, anc:int, seq:int, p7:int, p8:int, p9:int, p10:int) -> int =
rt == 89 ?
(st != 87 || pf != 0 || ef != 0 || anc < 1 || seq <= 0 ? 448 :
(rent_amount_and_epochs_bad(31, p7, p8, p9, p10) == 1 ? 449 : 0)) :
(st == 87 ? 448 : 0);
fn proto126_flag_hi_code(rt:int, p14:int) -> int =
rt != 90 || p14 < 9030000000000000000 ? 0 :
(f_has(f_strip(f_strip(p14 - 9030000000000000000, 32000000000000), 16000000000000), 8000000000000) == 1 ? 450 :
(f_has(f_strip(p14 - 9030000000000000000, 32000000000000), 16000000000000) == 1 ? 451 :
(f_has(p14 - 9030000000000000000, 32000000000000) == 1 ? 452 : 0)));
fn proto126_check(rt:int, st:int, pf:int, ef:int, anc:int, seq:int, p7:int, p8:int, p9:int, p10:int) -> int =
rt == 90 ?
(st != 88 || pf != 0 || ef != 0 || anc < 1 || seq <= 0 ? 453 :
(rent_amount_and_epochs_bad(31, p7, p8, p9, p10) == 1 ? 454 : 0)) :
(st == 88 ? 453 : 0);
fn proto127_flag_hi_code(rt:int, p14:int) -> int =
rt != 91 || p14 < 9030000000000000000 ? 0 :
(f_has(f_strip(f_strip(p14 - 9030000000000000000, 256000000000000), 128000000000000), 64000000000000) == 1 ? 455 :
(f_has(f_strip(p14 - 9030000000000000000, 256000000000000), 128000000000000) == 1 ? 456 :
(f_has(p14 - 9030000000000000000, 256000000000000) == 1 ? 457 : 0)));
fn proto127_check(rt:int, st:int, pf:int, ef:int, anc:int, seq:int, p7:int, p8:int, p9:int, p10:int) -> int =
rt == 91 ?
(st != 89 || pf != 0 || ef != 0 || anc < 1 || seq <= 0 ? 458 :
(rent_amount_and_epochs_bad(31, p7, p8, p9, p10) == 1 ? 459 : 0)) :
(st == 89 ? 458 : 0);
fn proto128_flag_hi_code(rt:int, p14:int) -> int =
rt != 92 || p14 < 9030000000000000000 ? 0 :
(f_has(f_strip(f_strip(p14 - 9030000000000000000, 2048000000000000), 1024000000000000), 512000000000000) == 1 ? 460 :
(f_has(f_strip(p14 - 9030000000000000000, 2048000000000000), 1024000000000000) == 1 ? 461 :
(f_has(p14 - 9030000000000000000, 2048000000000000) == 1 ? 462 : 0)));
fn proto128_check(rt:int, st:int, pf:int, ef:int, anc:int, seq:int, p7:int, p8:int, p9:int, p10:int) -> int =
rt == 92 ?
(st != 90 || pf != 0 || ef != 0 || anc < 1 || seq <= 0 ? 463 :
(rent_amount_and_epochs_bad(31, p7, p8, p9, p10) == 1 ? 464 : 0)) :
(st == 90 ? 463 : 0);
fn proto129_flag_hi_code(rt:int, p14:int) -> int =
rt != 93 || p14 < 9030000000000000000 ? 0 :
(f_has(f_strip(f_strip(p14 - 9030000000000000000, 16384000000000000), 8192000000000000), 4096000000000000) == 1 ? 465 :
(f_has(f_strip(p14 - 9030000000000000000, 16384000000000000), 8192000000000000) == 1 ? 466 :
(f_has(p14 - 9030000000000000000, 16384000000000000) == 1 ? 467 : 0)));
fn proto129_check(rt:int, st:int, pf:int, ef:int, anc:int, seq:int, p7:int, p8:int, p9:int, p10:int) -> int =
rt == 93 ?
(st != 91 || pf != 0 || ef != 0 || anc < 1 || seq <= 0 ? 468 :
(rent_amount_and_epochs_bad(31, p7, p8, p9, p10) == 1 ? 469 : 0)) :
(st == 91 ? 468 : 0);
fn proto130_flag_hi_code(rt:int, p14:int) -> int =
rt != 94 || p14 < 9060000000000000000 ? 0 :
(f_has(f_strip(f_strip(p14 - 9060000000000000000, 4000000000000), 2000000000000), 1000000000000) == 1 ? 470 :
(f_has(f_strip(p14 - 9060000000000000000, 4000000000000), 2000000000000) == 1 ? 471 :
(f_has(p14 - 9060000000000000000, 4000000000000) == 1 ? 472 : 0)));
fn proto130_check(rt:int, st:int, pf:int, ef:int, anc:int, seq:int, p7:int, p8:int, p9:int, p10:int) -> int =
rt == 94 ?
(st != 92 || pf != 0 || ef != 0 || anc < 1 || seq <= 0 ? 473 :
(rent_amount_and_epochs_bad(31, p7, p8, p9, p10) == 1 ? 474 : 0)) :
(st == 92 ? 473 : 0);
fn proto131_flag_hi_code(rt:int, p14:int) -> int =
rt != 95 || p14 < 9060000000000000000 ? 0 :
(f_has(f_strip(f_strip(p14 - 9060000000000000000, 32000000000000), 16000000000000), 8000000000000) == 1 ? 475 :
(f_has(f_strip(p14 - 9060000000000000000, 32000000000000), 16000000000000) == 1 ? 476 :
(f_has(p14 - 9060000000000000000, 32000000000000) == 1 ? 477 : 0)));
fn proto131_check(rt:int, st:int, pf:int, ef:int, anc:int, seq:int, p7:int, p8:int, p9:int, p10:int) -> int =
rt == 95 ?
(st != 93 || pf != 0 || ef != 0 || anc < 1 || seq <= 0 ? 478 :
(rent_amount_and_epochs_bad(31, p7, p8, p9, p10) == 1 ? 479 : 0)) :
(st == 93 ? 478 : 0);
fn proto132_flag_hi_code(rt:int, p14:int) -> int =
rt != 96 || p14 < 9060000000000000000 ? 0 :
(f_has(f_strip(f_strip(p14 - 9060000000000000000, 256000000000000), 128000000000000), 64000000000000) == 1 ? 480 :
(f_has(f_strip(p14 - 9060000000000000000, 256000000000000), 128000000000000) == 1 ? 481 :
(f_has(p14 - 9060000000000000000, 256000000000000) == 1 ? 482 : 0)));
fn proto132_check(rt:int, st:int, pf:int, ef:int, anc:int, seq:int, p7:int, p8:int, p9:int, p10:int) -> int =
rt == 96 ?
(st != 94 || pf != 0 || ef != 0 || anc < 1 || seq <= 0 ? 483 :
(rent_amount_and_epochs_bad(31, p7, p8, p9, p10) == 1 ? 484 : 0)) :
(st == 94 ? 483 : 0);
fn proto133_flag_hi_code(rt:int, p14:int) -> int =
rt != 97 || p14 < 9060000000000000000 ? 0 :
(f_has(f_strip(f_strip(p14 - 9060000000000000000, 2048000000000000), 1024000000000000), 512000000000000) == 1 ? 485 :
(f_has(f_strip(p14 - 9060000000000000000, 2048000000000000), 1024000000000000) == 1 ? 486 :
(f_has(p14 - 9060000000000000000, 2048000000000000) == 1 ? 487 : 0)));
fn proto133_check(rt:int, st:int, pf:int, ef:int, anc:int, seq:int, p7:int, p8:int, p9:int, p10:int) -> int =
rt == 97 ?
(st != 95 || pf != 0 || ef != 0 || anc < 1 || seq <= 0 ? 488 :
(rent_amount_and_epochs_bad(31, p7, p8, p9, p10) == 1 ? 489 : 0)) :
(st == 95 ? 488 : 0);
fn proto134_flag_hi_code(rt:int, p14:int) -> int =
rt != 98 || p14 < 9060000000000000000 ? 0 :
(f_has(f_strip(f_strip(p14 - 9060000000000000000, 16384000000000000), 8192000000000000), 4096000000000000) == 1 ? 490 :
(f_has(f_strip(p14 - 9060000000000000000, 16384000000000000), 8192000000000000) == 1 ? 491 :
(f_has(p14 - 9060000000000000000, 16384000000000000) == 1 ? 492 : 0)));
fn proto134_check(rt:int, st:int, pf:int, ef:int, anc:int, seq:int, p7:int, p8:int, p9:int, p10:int) -> int =
rt == 98 ?
(st != 96 || pf != 0 || ef != 0 || anc < 1 || seq <= 0 ? 493 :
(rent_amount_and_epochs_bad(31, p7, p8, p9, p10) == 1 ? 494 : 0)) :
(st == 96 ? 493 : 0);
fn proto135_flag_hi_code(rt:int, p14:int) -> int =
rt != 99 || p14 < 9090000000000000000 ? 0 :
(f_has(f_strip(f_strip(p14 - 9090000000000000000, 4000000000000), 2000000000000), 1000000000000) == 1 ? 495 :
(f_has(f_strip(p14 - 9090000000000000000, 4000000000000), 2000000000000) == 1 ? 496 :
(f_has(p14 - 9090000000000000000, 4000000000000) == 1 ? 497 : 0)));
fn proto135_check(rt:int, st:int, pf:int, ef:int, anc:int, seq:int, p7:int, p8:int, p9:int, p10:int) -> int =
rt == 99 ?
(st != 97 || pf != 0 || ef != 0 || anc < 1 || seq <= 0 ? 498 :
(rent_amount_and_epochs_bad(31, p7, p8, p9, p10) == 1 ? 499 : 0)) :
(st == 97 ? 498 : 0);
fn proto136_flag_hi_code(rt:int, p14:int) -> int =
rt != 100 || p14 < 9090000000000000000 ? 0 :
(f_has(f_strip(f_strip(p14 - 9090000000000000000, 32000000000000), 16000000000000), 8000000000000) == 1 ? 500 :
(f_has(f_strip(p14 - 9090000000000000000, 32000000000000), 16000000000000) == 1 ? 501 :
(f_has(p14 - 9090000000000000000, 32000000000000) == 1 ? 502 : 0)));
fn proto136_check(rt:int, st:int, pf:int, ef:int, anc:int, seq:int, p7:int, p8:int, p9:int, p10:int) -> int =
rt == 100 ?
(st != 98 || pf != 0 || ef != 0 || anc < 1 || seq <= 0 ? 503 :
(rent_amount_and_epochs_bad(31, p7, p8, p9, p10) == 1 ? 504 : 0)) :
(st == 98 ? 503 : 0);
fn proto137_flag_hi_code(rt:int, p14:int) -> int =
rt != 101 || p14 < 9090000000000000000 ? 0 :
(f_has(f_strip(f_strip(p14 - 9090000000000000000, 256000000000000), 128000000000000), 64000000000000) == 1 ? 505 :
(f_has(f_strip(p14 - 9090000000000000000, 256000000000000), 128000000000000) == 1 ? 506 :
(f_has(p14 - 9090000000000000000, 256000000000000) == 1 ? 507 : 0)));
fn proto137_check(rt:int, st:int, pf:int, ef:int, anc:int, seq:int, p7:int, p8:int, p9:int, p10:int) -> int =
rt == 101 ?
(st != 99 || pf != 0 || ef != 0 || anc < 1 || seq <= 0 ? 508 :
(rent_amount_and_epochs_bad(31, p7, p8, p9, p10) == 1 ? 509 : 0)) :
(st == 99 ? 508 : 0);
fn proto138_flag_hi_code(rt:int, p14:int) -> int =
rt != 102 || p14 < 9090000000000000000 ? 0 :
(f_has(f_strip(f_strip(p14 - 9090000000000000000, 2048000000000000), 1024000000000000), 512000000000000) == 1 ? 510 :
(f_has(f_strip(p14 - 9090000000000000000, 2048000000000000), 1024000000000000) == 1 ? 511 :
(f_has(p14 - 9090000000000000000, 2048000000000000) == 1 ? 512 : 0)));
fn proto138_check(rt:int, st:int, pf:int, ef:int, anc:int, seq:int, p7:int, p8:int, p9:int, p10:int) -> int =
rt == 102 ?
(st != 100 || pf != 0 || ef != 0 || anc < 1 || seq <= 0 ? 513 :
(rent_amount_and_epochs_bad(31, p7, p8, p9, p10) == 1 ? 514 : 0)) :
(st == 100 ? 513 : 0);
fn proto139_flag_hi_code(rt:int, p14:int) -> int =
rt != 103 || p14 < 9090000000000000000 ? 0 :
(f_has(f_strip(f_strip(p14 - 9090000000000000000, 16384000000000000), 8192000000000000), 4096000000000000) == 1 ? 515 :
(f_has(f_strip(p14 - 9090000000000000000, 16384000000000000), 8192000000000000) == 1 ? 516 :
(f_has(p14 - 9090000000000000000, 16384000000000000) == 1 ? 517 : 0)));
fn proto139_check(rt:int, st:int, pf:int, ef:int, anc:int, seq:int, p7:int, p8:int, p9:int, p10:int) -> int =
rt == 103 ?
(st != 101 || pf != 0 || ef != 0 || anc < 1 || seq <= 0 ? 518 :
(rent_amount_and_epochs_bad(31, p7, p8, p9, p10) == 1 ? 519 : 0)) :
(st == 101 ? 518 : 0);
fn proto140_flag_hi_code(rt:int, p14:int) -> int =
rt != 104 || p14 < 9120000000000000000 ? 0 :
(f_has(f_strip(f_strip(p14 - 9120000000000000000, 4000000000000), 2000000000000), 1000000000000) == 1 ? 520 :
(f_has(f_strip(p14 - 9120000000000000000, 4000000000000), 2000000000000) == 1 ? 521 :
(f_has(p14 - 9120000000000000000, 4000000000000) == 1 ? 522 : 0)));
fn proto140_check(rt:int, st:int, pf:int, ef:int, anc:int, seq:int, p7:int, p8:int, p9:int, p10:int) -> int =
rt == 104 ?
(st != 102 || pf != 0 || ef != 0 || anc < 1 || seq <= 0 ? 523 :
(rent_amount_and_epochs_bad(31, p7, p8, p9, p10) == 1 ? 524 : 0)) :
(st == 102 ? 523 : 0);
fn proto141_flag_hi_code(rt:int, p14:int) -> int =
rt != 105 || p14 < 9120000000000000000 ? 0 :
(f_has(f_strip(f_strip(p14 - 9120000000000000000, 32000000000000), 16000000000000), 8000000000000) == 1 ? 525 :
(f_has(f_strip(p14 - 9120000000000000000, 32000000000000), 16000000000000) == 1 ? 526 :
(f_has(p14 - 9120000000000000000, 32000000000000) == 1 ? 527 : 0)));
fn proto141_check(rt:int, st:int, pf:int, ef:int, anc:int, seq:int, p7:int, p8:int, p9:int, p10:int) -> int =
rt == 105 ?
(st != 103 || pf != 0 || ef != 0 || anc < 1 || seq <= 0 ? 528 :
(rent_amount_and_epochs_bad(31, p7, p8, p9, p10) == 1 ? 529 : 0)) :
(st == 103 ? 528 : 0);
fn proto142_flag_hi_code(rt:int, p14:int) -> int =
rt != 106 || p14 < 9120000000000000000 ? 0 :
(f_has(f_strip(f_strip(p14 - 9120000000000000000, 256000000000000), 128000000000000), 64000000000000) == 1 ? 530 :
(f_has(f_strip(p14 - 9120000000000000000, 256000000000000), 128000000000000) == 1 ? 531 :
(f_has(p14 - 9120000000000000000, 256000000000000) == 1 ? 532 : 0)));
fn proto142_check(rt:int, st:int, pf:int, ef:int, anc:int, seq:int, p7:int, p8:int, p9:int, p10:int) -> int =
rt == 106 ?
(st != 104 || pf != 0 || ef != 0 || anc < 1 || seq <= 0 ? 533 :
(rent_amount_and_epochs_bad(31, p7, p8, p9, p10) == 1 ? 534 : 0)) :
(st == 104 ? 533 : 0);
fn proto143_flag_hi_code(rt:int, p14:int) -> int =
rt != 107 || p14 < 9120000000000000000 ? 0 :
(f_has(f_strip(f_strip(p14 - 9120000000000000000, 2048000000000000), 1024000000000000), 512000000000000) == 1 ? 535 :
(f_has(f_strip(p14 - 9120000000000000000, 2048000000000000), 1024000000000000) == 1 ? 536 :
(f_has(p14 - 9120000000000000000, 2048000000000000) == 1 ? 537 : 0)));
fn proto143_check(rt:int, st:int, pf:int, ef:int, anc:int, seq:int, p7:int, p8:int, p9:int, p10:int) -> int =
rt == 107 ?
(st != 105 || pf != 0 || ef != 0 || anc < 1 || seq <= 0 ? 538 :
(rent_amount_and_epochs_bad(31, p7, p8, p9, p10) == 1 ? 539 : 0)) :
(st == 105 ? 538 : 0);
fn proto144_flag_hi_code(rt:int, p14:int) -> int =
rt != 108 || p14 < 9120000000000000000 ? 0 :
(f_has(f_strip(f_strip(p14 - 9120000000000000000, 16384000000000000), 8192000000000000), 4096000000000000) == 1 ? 540 :
(f_has(f_strip(p14 - 9120000000000000000, 16384000000000000), 8192000000000000) == 1 ? 541 :
(f_has(p14 - 9120000000000000000, 16384000000000000) == 1 ? 542 : 0)));
fn proto144_check(rt:int, st:int, pf:int, ef:int, anc:int, seq:int, p7:int, p8:int, p9:int, p10:int) -> int =
rt == 108 ?
(st != 106 || pf != 0 || ef != 0 || anc < 1 || seq <= 0 ? 543 :
(rent_amount_and_epochs_bad(31, p7, p8, p9, p10) == 1 ? 544 : 0)) :
(st == 106 ? 543 : 0);
fn proto145_flag_hi_code(rt:int, p14:int) -> int =
rt != 109 || p14 < 9150000000000000000 ? 0 :
(f_has(f_strip(f_strip(p14 - 9150000000000000000, 4000000000000), 2000000000000), 1000000000000) == 1 ? 545 :
(f_has(f_strip(p14 - 9150000000000000000, 4000000000000), 2000000000000) == 1 ? 546 :
(f_has(p14 - 9150000000000000000, 4000000000000) == 1 ? 547 : 0)));
fn proto145_check(rt:int, st:int, pf:int, ef:int, anc:int, seq:int, p7:int, p8:int, p9:int, p10:int) -> int =
rt == 109 ?
(st != 107 || pf != 0 || ef != 0 || anc < 1 || seq <= 0 ? 548 :
(rent_amount_and_epochs_bad(31, p7, p8, p9, p10) == 1 ? 549 : 0)) :
(st == 107 ? 548 : 0);
fn proto146_flag_hi_code(rt:int, p14:int) -> int =
rt != 110 || p14 < 9150000000000000000 ? 0 :
(f_has(f_strip(f_strip(p14 - 9150000000000000000, 32000000000000), 16000000000000), 8000000000000) == 1 ? 550 :
(f_has(f_strip(p14 - 9150000000000000000, 32000000000000), 16000000000000) == 1 ? 551 :
(f_has(p14 - 9150000000000000000, 32000000000000) == 1 ? 552 : 0)));
fn proto146_check(rt:int, st:int, pf:int, ef:int, anc:int, seq:int, p7:int, p8:int, p9:int, p10:int) -> int =
rt == 110 ?
(st != 108 || pf != 0 || ef != 0 || anc < 1 || seq <= 0 ? 553 :
(rent_amount_and_epochs_bad(31, p7, p8, p9, p10) == 1 ? 554 : 0)) :
(st == 108 ? 553 : 0);
fn proto147_flag_hi_code(rt:int, p14:int) -> int =
rt != 111 || p14 < 9150000000000000000 ? 0 :
(f_has(f_strip(f_strip(p14 - 9150000000000000000, 256000000000000), 128000000000000), 64000000000000) == 1 ? 555 :
(f_has(f_strip(p14 - 9150000000000000000, 256000000000000), 128000000000000) == 1 ? 556 :
(f_has(p14 - 9150000000000000000, 256000000000000) == 1 ? 557 : 0)));
fn proto147_check(rt:int, st:int, pf:int, ef:int, anc:int, seq:int, p7:int, p8:int, p9:int, p10:int) -> int =
rt == 111 ?
(st != 109 || pf != 0 || ef != 0 || anc < 1 || seq <= 0 ? 558 :
(rent_amount_and_epochs_bad(31, p7, p8, p9, p10) == 1 ? 559 : 0)) :
(st == 109 ? 558 : 0);
fn proto148_flag_hi_code(rt:int, p14:int) -> int =
rt != 112 || p14 < 9150000000000000000 ? 0 :
(f_has(f_strip(f_strip(p14 - 9150000000000000000, 2048000000000000), 1024000000000000), 512000000000000) == 1 ? 560 :
(f_has(f_strip(p14 - 9150000000000000000, 2048000000000000), 1024000000000000) == 1 ? 561 :
(f_has(p14 - 9150000000000000000, 2048000000000000) == 1 ? 562 : 0)));
fn proto148_check(rt:int, st:int, pf:int, ef:int, anc:int, seq:int, p7:int, p8:int, p9:int, p10:int) -> int =
rt == 112 ?
(st != 110 || pf != 0 || ef != 0 || anc < 1 || seq <= 0 ? 563 :
(rent_amount_and_epochs_bad(31, p7, p8, p9, p10) == 1 ? 564 : 0)) :
(st == 110 ? 563 : 0);
fn proto149_flag_hi_code(rt:int, p14:int) -> int =
rt != 113 || p14 < 9150000000000000000 ? 0 :
(f_has(f_strip(f_strip(p14 - 9150000000000000000, 16384000000000000), 8192000000000000), 4096000000000000) == 1 ? 565 :
(f_has(f_strip(p14 - 9150000000000000000, 16384000000000000), 8192000000000000) == 1 ? 566 :
(f_has(p14 - 9150000000000000000, 16384000000000000) == 1 ? 567 : 0)));
fn proto149_check(rt:int, st:int, pf:int, ef:int, anc:int, seq:int, p7:int, p8:int, p9:int, p10:int) -> int =
rt == 113 ?
(st != 111 || pf != 0 || ef != 0 || anc < 1 || seq <= 0 ? 568 :
(rent_amount_and_epochs_bad(31, p7, p8, p9, p10) == 1 ? 569 : 0)) :
(st == 111 ? 568 : 0);
fn proto150_flag_hi_code(rt:int, p14:int) -> int =
rt != 114 || p14 < 9180000000000000000 ? 0 :
(f_has(f_strip(f_strip(p14 - 9180000000000000000, 4000000000000), 2000000000000), 1000000000000) == 1 ? 570 :
(f_has(f_strip(p14 - 9180000000000000000, 4000000000000), 2000000000000) == 1 ? 571 :
(f_has(p14 - 9180000000000000000, 4000000000000) == 1 ? 572 : 0)));
fn proto150_check(rt:int, st:int, pf:int, ef:int, anc:int, seq:int, p7:int, p8:int, p9:int, p10:int) -> int =
rt == 114 ?
(st != 112 || pf != 0 || ef != 0 || anc < 1 || seq <= 0 ? 573 :
(rent_amount_and_epochs_bad(31, p7, p8, p9, p10) == 1 ? 574 : 0)) :
(st == 112 ? 573 : 0);
fn proto151_flag_hi_code(rt:int, p14:int) -> int =
rt != 115 || p14 < 9180000000000000000 ? 0 :
(f_has(f_strip(f_strip(p14 - 9180000000000000000, 32000000000000), 16000000000000), 8000000000000) == 1 ? 575 :
(f_has(f_strip(p14 - 9180000000000000000, 32000000000000), 16000000000000) == 1 ? 576 :
(f_has(p14 - 9180000000000000000, 32000000000000) == 1 ? 577 : 0)));
fn proto151_check(rt:int, st:int, pf:int, ef:int, anc:int, seq:int, p7:int, p8:int, p9:int, p10:int) -> int =
rt == 115 ?
(st != 113 || pf != 0 || ef != 0 || anc < 1 || seq <= 0 ? 578 :
(rent_amount_and_epochs_bad(31, p7, p8, p9, p10) == 1 ? 579 : 0)) :
(st == 113 ? 578 : 0);
fn proto152_flag_hi_code(rt:int, p14:int) -> int =
rt != 116 || p14 < 9180000000000000000 ? 0 :
(f_has(f_strip(f_strip(p14 - 9180000000000000000, 256000000000000), 128000000000000), 64000000000000) == 1 ? 580 :
(f_has(f_strip(p14 - 9180000000000000000, 256000000000000), 128000000000000) == 1 ? 581 :
(f_has(p14 - 9180000000000000000, 256000000000000) == 1 ? 582 : 0)));
fn proto152_check(rt:int, st:int, pf:int, ef:int, anc:int, seq:int, p7:int, p8:int, p9:int, p10:int) -> int =
rt == 116 ?
(st != 114 || pf != 0 || ef != 0 || anc < 1 || seq <= 0 ? 583 :
(rent_amount_and_epochs_bad(31, p7, p8, p9, p10) == 1 ? 584 : 0)) :
(st == 114 ? 583 : 0);
fn proto153_flag_hi_code(rt:int, p14:int) -> int =
rt != 117 || p14 < 9180000000000000000 ? 0 :
(f_has(f_strip(f_strip(p14 - 9180000000000000000, 2048000000000000), 1024000000000000), 512000000000000) == 1 ? 585 :
(f_has(f_strip(p14 - 9180000000000000000, 2048000000000000), 1024000000000000) == 1 ? 586 :
(f_has(p14 - 9180000000000000000, 2048000000000000) == 1 ? 587 : 0)));
fn proto153_check(rt:int, st:int, pf:int, ef:int, anc:int, seq:int, p7:int, p8:int, p9:int, p10:int) -> int =
rt == 117 ?
(st != 115 || pf != 0 || ef != 0 || anc < 1 || seq <= 0 ? 588 :
(rent_amount_and_epochs_bad(31, p7, p8, p9, p10) == 1 ? 589 : 0)) :
(st == 115 ? 588 : 0);
fn proto154_flag_hi_code(rt:int, p14:int) -> int =
rt != 118 || p14 < 9180000000000000000 ? 0 :
(f_has(f_strip(f_strip(p14 - 9180000000000000000, 16384000000000000), 8192000000000000), 4096000000000000) == 1 ? 590 :
(f_has(f_strip(p14 - 9180000000000000000, 16384000000000000), 8192000000000000) == 1 ? 591 :
(f_has(p14 - 9180000000000000000, 16384000000000000) == 1 ? 592 : 0)));
fn proto154_check(rt:int, st:int, pf:int, ef:int, anc:int, seq:int, p7:int, p8:int, p9:int, p10:int) -> int =
rt == 118 ?
(st != 116 || pf != 0 || ef != 0 || anc < 1 || seq <= 0 ? 593 :
(rent_amount_and_epochs_bad(31, p7, p8, p9, p10) == 1 ? 594 : 0)) :
(st == 116 ? 593 : 0);
fn proto155_flag_hi_code(rt:int, p14:int) -> int =
rt != 119 || p14 < 9210000000000000000 ? 0 :
(f_has(f_strip(f_strip(p14 - 9210000000000000000, 4000000000000), 2000000000000), 1000000000000) == 1 ? 595 :
(f_has(f_strip(p14 - 9210000000000000000, 4000000000000), 2000000000000) == 1 ? 596 :
(f_has(p14 - 9210000000000000000, 4000000000000) == 1 ? 597 : 0)));
fn proto155_check(rt:int, st:int, pf:int, ef:int, anc:int, seq:int, p7:int, p8:int, p9:int, p10:int) -> int =
rt == 119 ?
(st != 117 || pf != 0 || ef != 0 || anc < 1 || seq <= 0 ? 598 :
(rent_amount_and_epochs_bad(31, p7, p8, p9, p10) == 1 ? 599 : 0)) :
(st == 117 ? 598 : 0);
fn proto156_flag_hi_code(rt:int, p14:int) -> int =
rt != 120 || p14 < 9210000000000000000 ? 0 :
(f_has(f_strip(f_strip(p14 - 9210000000000000000, 32000000000000), 16000000000000), 8000000000000) == 1 ? 600 :
(f_has(f_strip(p14 - 9210000000000000000, 32000000000000), 16000000000000) == 1 ? 601 :
(f_has(p14 - 9210000000000000000, 32000000000000) == 1 ? 602 : 0)));
fn proto156_check(rt:int, st:int, pf:int, ef:int, anc:int, seq:int, p7:int, p8:int, p9:int, p10:int) -> int =
rt == 120 ?
(st != 118 || pf != 0 || ef != 0 || anc < 1 || seq <= 0 ? 603 :
(rent_amount_and_epochs_bad(31, p7, p8, p9, p10) == 1 ? 604 : 0)) :
(st == 118 ? 603 : 0);
fn proto157_flag_hi_code(rt:int, p14:int) -> int =
rt != 121 || p14 < 9210000000000000000 ? 0 :
(f_has(f_strip(f_strip(p14 - 9210000000000000000, 256000000000000), 128000000000000), 64000000000000) == 1 ? 605 :
(f_has(f_strip(p14 - 9210000000000000000, 256000000000000), 128000000000000) == 1 ? 606 :
(f_has(p14 - 9210000000000000000, 256000000000000) == 1 ? 607 : 0)));
fn proto157_check(rt:int, st:int, pf:int, ef:int, anc:int, seq:int, p7:int, p8:int, p9:int, p10:int) -> int =
rt == 121 ?
(st != 119 || pf != 0 || ef != 0 || anc < 1 || seq <= 0 ? 608 :
(rent_amount_and_epochs_bad(31, p7, p8, p9, p10) == 1 ? 609 : 0)) :
(st == 119 ? 608 : 0);
fn proto158_flag_hi_code(rt:int, p14:int) -> int =
rt != 122 || p14 < 9210000000000000000 ? 0 :
(f_has(f_strip(f_strip(p14 - 9210000000000000000, 2048000000000000), 1024000000000000), 512000000000000) == 1 ? 610 :
(f_has(f_strip(p14 - 9210000000000000000, 2048000000000000), 1024000000000000) == 1 ? 611 :
(f_has(p14 - 9210000000000000000, 2048000000000000) == 1 ? 612 : 0)));
fn proto158_check(rt:int, st:int, pf:int, ef:int, anc:int, seq:int, p7:int, p8:int, p9:int, p10:int) -> int =
rt == 122 ?
(st != 120 || pf != 0 || ef != 0 || anc < 1 || seq <= 0 ? 613 :
(rent_amount_and_epochs_bad(31, p7, p8, p9, p10) == 1 ? 614 : 0)) :
(st == 120 ? 613 : 0);
fn proto159_flag_hi_code(rt:int, p14:int) -> int =
rt != 123 || p14 < 9215000000000000000 ? 0 :
(f_has(f_strip(f_strip(p14 - 9215000000000000000, 4000000000000), 2000000000000), 1000000000000) == 1 ? 615 :
(f_has(f_strip(p14 - 9215000000000000000, 4000000000000), 2000000000000) == 1 ? 616 :
(f_has(p14 - 9215000000000000000, 4000000000000) == 1 ? 617 : 0)));
fn proto159_check(rt:int, st:int, pf:int, ef:int, anc:int, seq:int, p7:int, p8:int, p9:int, p10:int) -> int =
rt == 123 ?
(st != 121 || pf != 0 || ef != 0 || anc < 1 || seq <= 0 ? 618 :
(rent_amount_and_epochs_bad(31, p7, p8, p9, p10) == 1 ? 619 : 0)) :
(st == 121 ? 618 : 0);
fn proto160_flag_hi_code(rt:int, p14:int) -> int =
rt != 124 || p14 < 9215000000000000000 ? 0 :
(f_has(f_strip(f_strip(p14 - 9215000000000000000, 32000000000000), 16000000000000), 8000000000000) == 1 ? 620 :
(f_has(f_strip(p14 - 9215000000000000000, 32000000000000), 16000000000000) == 1 ? 621 :
(f_has(p14 - 9215000000000000000, 32000000000000) == 1 ? 622 : 0)));
fn proto160_check(rt:int, st:int, pf:int, ef:int, anc:int, seq:int, p7:int, p8:int, p9:int, p10:int) -> int =
rt == 124 ?
(st != 122 || pf != 0 || ef != 0 || anc < 1 || seq <= 0 ? 623 :
(rent_amount_and_epochs_bad(31, p7, p8, p9, p10) == 1 ? 624 : 0)) :
(st == 122 ? 623 : 0);
fn proto161_flag_hi_code(rt:int, p14:int) -> int =
rt != 125 || p14 < 9215000000000000000 ? 0 :
(f_has(f_strip(f_strip(p14 - 9215000000000000000, 256000000000000), 128000000000000), 64000000000000) == 1 ? 625 :
(f_has(f_strip(p14 - 9215000000000000000, 256000000000000), 128000000000000) == 1 ? 626 :
(f_has(p14 - 9215000000000000000, 256000000000000) == 1 ? 627 : 0)));
fn proto161_check(rt:int, st:int, pf:int, ef:int, anc:int, seq:int, p7:int, p8:int, p9:int, p10:int) -> int =
rt == 125 ?
(st != 123 || pf != 0 || ef != 0 || anc < 1 || seq <= 0 ? 628 :
(rent_amount_and_epochs_bad(31, p7, p8, p9, p10) == 1 ? 629 : 0)) :
(st == 123 ? 628 : 0);
fn proto162_flag_hi_code(rt:int, p14:int) -> int =
rt != 126 || p14 < 9215000000000000000 ? 0 :
(f_has(f_strip(f_strip(p14 - 9215000000000000000, 2048000000000000), 1024000000000000), 512000000000000) == 1 ? 630 :
(f_has(f_strip(p14 - 9215000000000000000, 2048000000000000), 1024000000000000) == 1 ? 631 :
(f_has(p14 - 9215000000000000000, 2048000000000000) == 1 ? 632 : 0)));
fn proto162_check(rt:int, st:int, pf:int, ef:int, anc:int, seq:int, p7:int, p8:int, p9:int, p10:int) -> int =
rt == 126 ?
(st != 124 || pf != 0 || ef != 0 || anc < 1 || seq <= 0 ? 633 :
(rent_amount_and_epochs_bad(31, p7, p8, p9, p10) == 1 ? 634 : 0)) :
(st == 124 ? 633 : 0);
fn proto163_flag_hi_code(rt:int, p14:int) -> int =
rt != 127 || p14 < 9219000000000000000 ? 0 :
(f_has(f_strip(f_strip(p14 - 9219000000000000000, 4000000000000), 2000000000000), 1000000000000) == 1 ? 635 :
(f_has(f_strip(p14 - 9219000000000000000, 4000000000000), 2000000000000) == 1 ? 636 :
(f_has(p14 - 9219000000000000000, 4000000000000) == 1 ? 637 : 0)));
fn proto163_check(rt:int, st:int, pf:int, ef:int, anc:int, seq:int, p7:int, p8:int, p9:int, p10:int) -> int =
rt == 127 ?
(st != 125 || pf != 0 || ef != 0 || anc < 1 || seq <= 0 ? 638 :
(rent_amount_and_epochs_bad(31, p7, p8, p9, p10) == 1 ? 639 : 0)) :
(st == 125 ? 638 : 0);
fn proto164_flag_hi_code(rt:int, p14:int) -> int =
rt != 128 || p14 < 9219000000000000000 ? 0 :
(f_has(f_strip(f_strip(p14 - 9219000000000000000, 32000000000000), 16000000000000), 8000000000000) == 1 ? 640 :
(f_has(f_strip(p14 - 9219000000000000000, 32000000000000), 16000000000000) == 1 ? 641 :
(f_has(p14 - 9219000000000000000, 32000000000000) == 1 ? 642 : 0)));
fn proto164_check(rt:int, st:int, pf:int, ef:int, anc:int, seq:int, p7:int, p8:int, p9:int, p10:int) -> int =
rt == 128 ?
(st != 126 || pf != 0 || ef != 0 || anc < 1 || seq <= 0 ? 643 :
(rent_amount_and_epochs_bad(31, p7, p8, p9, p10) == 1 ? 644 : 0)) :
(st == 126 ? 643 : 0);
fn proto165_flag_hi_code(rt:int, p14:int) -> int =
rt != 129 || p14 < 9219000000000000000 ? 0 :
(f_has(f_strip(f_strip(p14 - 9219000000000000000, 256000000000000), 128000000000000), 64000000000000) == 1 ? 645 :
(f_has(f_strip(p14 - 9219000000000000000, 256000000000000), 128000000000000) == 1 ? 646 :
(f_has(p14 - 9219000000000000000, 256000000000000) == 1 ? 647 : 0)));
fn proto165_check(rt:int, st:int, pf:int, ef:int, anc:int, seq:int, p7:int, p8:int, p9:int, p10:int) -> int =
rt == 129 ?
(st != 127 || pf != 0 || ef != 0 || anc < 1 || seq <= 0 ? 648 :
(rent_amount_and_epochs_bad(31, p7, p8, p9, p10) == 1 ? 649 : 0)) :
(st == 127 ? 648 : 0);
fn proto166_flag_hi_code(rt:int, p14:int) -> int =
rt != 130 || p14 < 9219000000000000000 ? 0 :
(f_has(f_strip(f_strip(p14 - 9219000000000000000, 2048000000000000), 1024000000000000), 512000000000000) == 1 ? 650 :
(f_has(f_strip(p14 - 9219000000000000000, 2048000000000000), 1024000000000000) == 1 ? 651 :
(f_has(p14 - 9219000000000000000, 2048000000000000) == 1 ? 652 : 0)));
fn proto166_check(rt:int, st:int, pf:int, ef:int, anc:int, seq:int, p7:int, p8:int, p9:int, p10:int) -> int =
rt == 130 ?
(st != 128 || pf != 0 || ef != 0 || anc < 1 || seq <= 0 ? 653 :
(rent_amount_and_epochs_bad(31, p7, p8, p9, p10) == 1 ? 654 : 0)) :
(st == 128 ? 653 : 0);
fn proto167_flag_hi_code(rt:int, p14:int) -> int =
rt != 131 || p14 < 1000000000000000000 ? 0 :
(f_has(f_strip(f_strip(p14 - 1000000000000000000, 4000000000000), 2000000000000), 1000000000000) == 1 ? 655 :
(f_has(f_strip(p14 - 1000000000000000000, 4000000000000), 2000000000000) == 1 ? 656 :
(f_has(p14 - 1000000000000000000, 4000000000000) == 1 ? 657 : 0)));
fn proto167_check(rt:int, st:int, pf:int, ef:int, anc:int, seq:int, p7:int, p8:int, p9:int, p10:int) -> int =
rt == 131 ?
(st != 129 || pf != 0 || ef != 0 || anc < 1 || seq <= 0 ? 658 :
(rent_amount_and_epochs_bad(31, p7, p8, p9, p10) == 1 ? 659 : 0)) :
(st == 129 ? 658 : 0);
fn proto168_flag_hi_code(rt:int, p14:int) -> int =
rt != 132 || p14 < 1000000000000000000 ? 0 :
(f_has(f_strip(f_strip(p14 - 1000000000000000000, 32000000000000), 16000000000000), 8000000000000) == 1 ? 660 :
(f_has(f_strip(p14 - 1000000000000000000, 32000000000000), 16000000000000) == 1 ? 661 :
(f_has(p14 - 1000000000000000000, 32000000000000) == 1 ? 662 : 0)));
fn proto168_check(rt:int, st:int, pf:int, ef:int, anc:int, seq:int, p7:int, p8:int, p9:int, p10:int) -> int =
rt == 132 ?
(st != 130 || pf != 0 || ef != 0 || anc < 1 || seq <= 0 ? 663 :
(rent_amount_and_epochs_bad(31, p7, p8, p9, p10) == 1 ? 664 : 0)) :
(st == 130 ? 663 : 0);
fn proto169_flag_hi_code(rt:int, p14:int) -> int =
rt != 133 || p14 < 1000000000000000000 ? 0 :
(f_has(f_strip(f_strip(p14 - 1000000000000000000, 256000000000000), 128000000000000), 64000000000000) == 1 ? 665 :
(f_has(f_strip(p14 - 1000000000000000000, 256000000000000), 128000000000000) == 1 ? 666 :
(f_has(p14 - 1000000000000000000, 256000000000000) == 1 ? 667 : 0)));
fn proto169_check(rt:int, st:int, pf:int, ef:int, anc:int, seq:int, p7:int, p8:int, p9:int, p10:int) -> int =
rt == 133 ?
(st != 131 || pf != 0 || ef != 0 || anc < 1 || seq <= 0 ? 668 :
(rent_amount_and_epochs_bad(31, p7, p8, p9, p10) == 1 ? 669 : 0)) :
(st == 131 ? 668 : 0);
fn proto170_flag_hi_code(rt:int, p14:int) -> int =
rt != 134 || p14 < 1000000000000000000 ? 0 :
(f_has(f_strip(f_strip(p14 - 1000000000000000000, 2048000000000000), 1024000000000000), 512000000000000) == 1 ? 670 :
(f_has(f_strip(p14 - 1000000000000000000, 2048000000000000), 1024000000000000) == 1 ? 671 :
(f_has(p14 - 1000000000000000000, 2048000000000000) == 1 ? 672 : 0)));
fn proto170_check(rt:int, st:int, pf:int, ef:int, anc:int, seq:int, p7:int, p8:int, p9:int, p10:int) -> int =
rt == 134 ?
(st != 132 || pf != 0 || ef != 0 || anc < 1 || seq <= 0 ? 673 :
(rent_amount_and_epochs_bad(31, p7, p8, p9, p10) == 1 ? 674 : 0)) :
(st == 132 ? 673 : 0);
fn proto171_flag_hi_code(rt:int, p14:int) -> int =
rt != 135 || p14 < 1004000000000000000 ? 0 :
(f_has(f_strip(f_strip(p14 - 1004000000000000000, 4000000000000), 2000000000000), 1000000000000) == 1 ? 675 :
(f_has(f_strip(p14 - 1004000000000000000, 4000000000000), 2000000000000) == 1 ? 676 :
(f_has(p14 - 1004000000000000000, 4000000000000) == 1 ? 677 : 0)));
fn proto171_check(rt:int, st:int, pf:int, ef:int, anc:int, seq:int, p7:int, p8:int, p9:int, p10:int) -> int =
rt == 135 ?
(st != 133 || pf != 0 || ef != 0 || anc < 1 || seq <= 0 ? 678 :
(rent_amount_and_epochs_bad(31, p7, p8, p9, p10) == 1 ? 679 : 0)) :
(st == 133 ? 678 : 0);
fn proto172_flag_hi_code(rt:int, p14:int) -> int =
rt != 136 || p14 < 1004000000000000000 ? 0 :
(f_has(f_strip(f_strip(p14 - 1004000000000000000, 32000000000000), 16000000000000), 8000000000000) == 1 ? 680 :
(f_has(f_strip(p14 - 1004000000000000000, 32000000000000), 16000000000000) == 1 ? 681 :
(f_has(p14 - 1004000000000000000, 32000000000000) == 1 ? 682 : 0)));
fn proto172_check(rt:int, st:int, pf:int, ef:int, anc:int, seq:int, p7:int, p8:int, p9:int, p10:int) -> int =
rt == 136 ?
(st != 134 || pf != 0 || ef != 0 || anc < 1 || seq <= 0 ? 683 :
(rent_amount_and_epochs_bad(31, p7, p8, p9, p10) == 1 ? 684 : 0)) :
(st == 134 ? 683 : 0);
fn proto173_flag_hi_code(rt:int, p14:int) -> int =
rt != 137 || p14 < 1004000000000000000 ? 0 :
(f_has(f_strip(f_strip(p14 - 1004000000000000000, 256000000000000), 128000000000000), 64000000000000) == 1 ? 685 :
(f_has(f_strip(p14 - 1004000000000000000, 256000000000000), 128000000000000) == 1 ? 686 :
(f_has(p14 - 1004000000000000000, 256000000000000) == 1 ? 687 : 0)));
fn proto173_check(rt:int, st:int, pf:int, ef:int, anc:int, seq:int, p7:int, p8:int, p9:int, p10:int) -> int =
rt == 137 ?
(st != 135 || pf != 0 || ef != 0 || anc < 1 || seq <= 0 ? 688 :
(rent_amount_and_epochs_bad(31, p7, p8, p9, p10) == 1 ? 689 : 0)) :
(st == 135 ? 688 : 0);
fn proto174_flag_hi_code(rt:int, p14:int) -> int =
rt != 138 || p14 < 1004000000000000000 ? 0 :
(f_has(f_strip(f_strip(p14 - 1004000000000000000, 2048000000000000), 1024000000000000), 512000000000000) == 1 ? 690 :
(f_has(f_strip(p14 - 1004000000000000000, 2048000000000000), 1024000000000000) == 1 ? 691 :
(f_has(p14 - 1004000000000000000, 2048000000000000) == 1 ? 692 : 0)));
fn proto174_check(rt:int, st:int, pf:int, ef:int, anc:int, seq:int, p7:int, p8:int, p9:int, p10:int) -> int =
rt == 138 ?
(st != 136 || pf != 0 || ef != 0 || anc < 1 || seq <= 0 ? 693 :
(rent_amount_and_epochs_bad(31, p7, p8, p9, p10) == 1 ? 694 : 0)) :
(st == 136 ? 693 : 0);
fn proto175_flag_hi_code(rt:int, p14:int) -> int =
rt != 139 || p14 < 1008000000000000000 ? 0 :
(f_has(f_strip(f_strip(p14 - 1008000000000000000, 4000000000000), 2000000000000), 1000000000000) == 1 ? 695 :
(f_has(f_strip(p14 - 1008000000000000000, 4000000000000), 2000000000000) == 1 ? 696 :
(f_has(p14 - 1008000000000000000, 4000000000000) == 1 ? 697 : 0)));
fn proto175_check(rt:int, st:int, pf:int, ef:int, anc:int, seq:int, p7:int, p8:int, p9:int, p10:int) -> int =
rt == 139 ?
(st != 137 || pf != 0 || ef != 0 || anc < 1 || seq <= 0 ? 698 :
(rent_amount_and_epochs_bad(31, p7, p8, p9, p10) == 1 ? 699 : 0)) :
(st == 137 ? 698 : 0);
fn proto176_flag_hi_code(rt:int, p14:int) -> int =
rt != 140 || p14 < 1008000000000000000 ? 0 :
(f_has(f_strip(f_strip(p14 - 1008000000000000000, 32000000000000), 16000000000000), 8000000000000) == 1 ? 700 :
(f_has(f_strip(p14 - 1008000000000000000, 32000000000000), 16000000000000) == 1 ? 701 :
(f_has(p14 - 1008000000000000000, 32000000000000) == 1 ? 702 : 0)));
fn proto176_check(rt:int, st:int, pf:int, ef:int, anc:int, seq:int, p7:int, p8:int, p9:int, p10:int) -> int =
rt == 140 ?
(st != 138 || pf != 0 || ef != 0 || anc < 1 || seq <= 0 ? 703 :
(rent_amount_and_epochs_bad(31, p7, p8, p9, p10) == 1 ? 704 : 0)) :
(st == 138 ? 703 : 0);
fn proto177_flag_hi_code(rt:int, p14:int) -> int =
rt != 141 || p14 < 1008000000000000000 ? 0 :
(f_has(f_strip(f_strip(p14 - 1008000000000000000, 256000000000000), 128000000000000), 64000000000000) == 1 ? 705 :
(f_has(f_strip(p14 - 1008000000000000000, 256000000000000), 128000000000000) == 1 ? 706 :
(f_has(p14 - 1008000000000000000, 256000000000000) == 1 ? 707 : 0)));
fn proto177_check(rt:int, st:int, pf:int, ef:int, anc:int, seq:int, p7:int, p8:int, p9:int, p10:int) -> int =
rt == 141 ?
(st != 139 || pf != 0 || ef != 0 || anc < 1 || seq <= 0 ? 708 :
(rent_amount_and_epochs_bad(31, p7, p8, p9, p10) == 1 ? 709 : 0)) :
(st == 139 ? 708 : 0);
fn proto178_flag_hi_code(rt:int, p14:int) -> int =
rt != 142 || p14 < 1008000000000000000 ? 0 :
(f_has(f_strip(f_strip(p14 - 1008000000000000000, 2048000000000000), 1024000000000000), 512000000000000) == 1 ? 710 :
(f_has(f_strip(p14 - 1008000000000000000, 2048000000000000), 1024000000000000) == 1 ? 711 :
(f_has(p14 - 1008000000000000000, 2048000000000000) == 1 ? 712 : 0)));
fn proto178_check(rt:int, st:int, pf:int, ef:int, anc:int, seq:int, p7:int, p8:int, p9:int, p10:int) -> int =
rt == 142 ?
(st != 140 || pf != 0 || ef != 0 || anc < 1 || seq <= 0 ? 713 :
(rent_amount_and_epochs_bad(31, p7, p8, p9, p10) == 1 ? 714 : 0)) :
(st == 140 ? 713 : 0);
fn proto179_flag_hi_code(rt:int, p14:int) -> int =
rt != 143 || p14 < 1012000000000000000 ? 0 :
(f_has(f_strip(f_strip(p14 - 1012000000000000000, 4000000000000), 2000000000000), 1000000000000) == 1 ? 715 :
(f_has(f_strip(p14 - 1012000000000000000, 4000000000000), 2000000000000) == 1 ? 716 :
(f_has(p14 - 1012000000000000000, 4000000000000) == 1 ? 717 : 0)));
fn proto179_check(rt:int, st:int, pf:int, ef:int, anc:int, seq:int, p7:int, p8:int, p9:int, p10:int) -> int =
rt == 143 ?
(st != 141 || pf != 0 || ef != 0 || anc < 1 || seq <= 0 ? 718 :
(rent_amount_and_epochs_bad(31, p7, p8, p9, p10) == 1 ? 719 : 0)) :
(st == 141 ? 718 : 0);
fn proto180_flag_hi_code(rt:int, p14:int) -> int =
rt != 144 || p14 < 1012000000000000000 ? 0 :
(f_has(f_strip(f_strip(p14 - 1012000000000000000, 32000000000000), 16000000000000), 8000000000000) == 1 ? 720 :
(f_has(f_strip(p14 - 1012000000000000000, 32000000000000), 16000000000000) == 1 ? 721 :
(f_has(p14 - 1012000000000000000, 32000000000000) == 1 ? 722 : 0)));
fn proto180_check(rt:int, st:int, pf:int, ef:int, anc:int, seq:int, p7:int, p8:int, p9:int, p10:int) -> int =
rt == 144 ?
(st != 142 || pf != 0 || ef != 0 || anc < 1 || seq <= 0 ? 723 :
(rent_amount_and_epochs_bad(31, p7, p8, p9, p10) == 1 ? 724 : 0)) :
(st == 142 ? 723 : 0);
fn proto181_flag_hi_code(rt:int, p14:int) -> int =
rt != 145 || p14 < 1012000000000000000 ? 0 :
(f_has(f_strip(f_strip(p14 - 1012000000000000000, 256000000000000), 128000000000000), 64000000000000) == 1 ? 725 :
(f_has(f_strip(p14 - 1012000000000000000, 256000000000000), 128000000000000) == 1 ? 726 :
(f_has(p14 - 1012000000000000000, 256000000000000) == 1 ? 727 : 0)));
fn proto181_check(rt:int, st:int, pf:int, ef:int, anc:int, seq:int, p7:int, p8:int, p9:int, p10:int) -> int =
rt == 145 ?
(st != 143 || pf != 0 || ef != 0 || anc < 1 || seq <= 0 ? 728 :
(rent_amount_and_epochs_bad(31, p7, p8, p9, p10) == 1 ? 729 : 0)) :
(st == 143 ? 728 : 0);
fn proto182_flag_hi_code(rt:int, p14:int) -> int =
(rt >= 331 && rt <= 435 && p14 >= (rt <= 334 ? 1200000000000000000 : (rt <= 338 ? 1204000000000000000 : (rt <= 342 ? 1208000000000000000 : (rt <= 346 ? 1212000000000000000 : (rt <= 350 ? 1216000000000000000 : (rt <= 354 ? 1220000000000000000 : (rt <= 358 ? 1224000000000000000 : (rt <= 362 ? 1228000000000000000 : (rt <= 366 ? 1232000000000000000 : (rt <= 370 ? 1236000000000000000 : (rt <= 374 ? 1240000000000000000 : (rt <= 378 ? 1244000000000000000 : (rt <= 382 ? 1248000000000000000 : (rt <= 386 ? 1252000000000000000 : (rt <= 390 ? 1256000000000000000 : (rt <= 394 ? 1260000000000000000 : (rt <= 398 ? 1264000000000000000 : (rt <= 402 ? 1268000000000000000 : (rt <= 406 ? 1272000000000000000 : (rt <= 410 ? 1276000000000000000 : (rt <= 414 ? 1280000000000000000 : (rt <= 418 ? 1284000000000000000 : (rt <= 422 ? 1288000000000000000 : (rt <= 426 ? 1292000000000000000 : (rt <= 430 ? 1296000000000000000 : (rt <= 434 ? 1300000000000000000 : 1304000000000000000)))))))))))))))))))))))))) ?
(f_strip(f_strip(p14 - (rt <= 334 ? 1200000000000000000 : (rt <= 338 ? 1204000000000000000 : (rt <= 342 ? 1208000000000000000 : (rt <= 346 ? 1212000000000000000 : (rt <= 350 ? 1216000000000000000 : (rt <= 354 ? 1220000000000000000 : (rt <= 358 ? 1224000000000000000 : (rt <= 362 ? 1228000000000000000 : (rt <= 366 ? 1232000000000000000 : (rt <= 370 ? 1236000000000000000 : (rt <= 374 ? 1240000000000000000 : (rt <= 378 ? 1244000000000000000 : (rt <= 382 ? 1248000000000000000 : (rt <= 386 ? 1252000000000000000 : (rt <= 390 ? 1256000000000000000 : (rt <= 394 ? 1260000000000000000 : (rt <= 398 ? 1264000000000000000 : (rt <= 402 ? 1268000000000000000 : (rt <= 406 ? 1272000000000000000 : (rt <= 410 ? 1276000000000000000 : (rt <= 414 ? 1280000000000000000 : (rt <= 418 ? 1284000000000000000 : (rt <= 422 ? 1288000000000000000 : (rt <= 426 ? 1292000000000000000 : (rt <= 430 ? 1296000000000000000 : (rt <= 434 ? 1300000000000000000 : 1304000000000000000)))))))))))))))))))))))))), (rt == 331 || rt == 335 || rt == 339 || rt == 343 || rt == 347 || rt == 351 || rt == 355 || rt == 359 || rt == 363 || rt == 367 || rt == 371 || rt == 375 || rt == 379 || rt == 383 || rt == 387 || rt == 391 || rt == 395 || rt == 399 || rt == 403 || rt == 407 || rt == 411 || rt == 415 || rt == 419 || rt == 423 || rt == 427 || rt == 431 || rt == 435 ? 4000000000000 : (rt == 332 || rt == 336 || rt == 340 || rt == 344 || rt == 348 || rt == 352 || rt == 356 || rt == 360 || rt == 364 || rt == 368 || rt == 372 || rt == 376 || rt == 380 || rt == 384 || rt == 388 || rt == 392 || rt == 396 || rt == 400 || rt == 404 || rt == 408 || rt == 412 || rt == 416 || rt == 420 || rt == 424 || rt == 428 || rt == 432 ? 32000000000000 : (rt == 333 || rt == 337 || rt == 341 || rt == 345 || rt == 349 || rt == 353 || rt == 357 || rt == 361 || rt == 365 || rt == 369 || rt == 373 || rt == 377 || rt == 381 || rt == 385 || rt == 389 || rt == 393 || rt == 397 || rt == 401 || rt == 405 || rt == 409 || rt == 413 || rt == 417 || rt == 421 || rt == 425 || rt == 429 || rt == 433 ? 256000000000000 : 2048000000000000)))), (rt == 331 || rt == 335 || rt == 339 || rt == 343 || rt == 347 || rt == 351 || rt == 355 || rt == 359 || rt == 363 || rt == 367 || rt == 371 || rt == 375 || rt == 379 || rt == 383 || rt == 387 || rt == 391 || rt == 395 || rt == 399 || rt == 403 || rt == 407 || rt == 411 || rt == 415 || rt == 419 || rt == 423 || rt == 427 || rt == 431 || rt == 435 ? 2000000000000 : (rt == 332 || rt == 336 || rt == 340 || rt == 344 || rt == 348 || rt == 352 || rt == 356 || rt == 360 || rt == 364 || rt == 368 || rt == 372 || rt == 376 || rt == 380 || rt == 384 || rt == 388 || rt == 392 || rt == 396 || rt == 400 || rt == 404 || rt == 408 || rt == 412 || rt == 416 || rt == 420 || rt == 424 || rt == 428 || rt == 432 ? 16000000000000 : (rt == 333 || rt == 337 || rt == 341 || rt == 345 || rt == 349 || rt == 353 || rt == 357 || rt == 361 || rt == 365 || rt == 369 || rt == 373 || rt == 377 || rt == 381 || rt == 385 || rt == 389 || rt == 393 || rt == 397 || rt == 401 || rt == 405 || rt == 409 || rt == 413 || rt == 417 || rt == 421 || rt == 425 || rt == 429 || rt == 433 ? 128000000000000 : 1024000000000000)))) >= (rt == 331 || rt == 335 || rt == 339 || rt == 343 || rt == 347 || rt == 351 || rt == 355 || rt == 359 || rt == 363 || rt == 367 || rt == 371 || rt == 375 || rt == 379 || rt == 383 || rt == 387 || rt == 391 || rt == 395 || rt == 399 || rt == 403 || rt == 407 || rt == 411 || rt == 415 || rt == 419 || rt == 423 || rt == 427 || rt == 431 || rt == 435 ? 1000000000000 : (rt == 332 || rt == 336 || rt == 340 || rt == 344 || rt == 348 || rt == 352 || rt == 356 || rt == 360 || rt == 364 || rt == 368 || rt == 372 || rt == 376 || rt == 380 || rt == 384 || rt == 388 || rt == 392 || rt == 396 || rt == 400 || rt == 404 || rt == 408 || rt == 412 || rt == 416 || rt == 420 || rt == 424 || rt == 428 || rt == 432 ? 8000000000000 : (rt == 333 || rt == 337 || rt == 341 || rt == 345 || rt == 349 || rt == 353 || rt == 357 || rt == 361 || rt == 365 || rt == 369 || rt == 373 || rt == 377 || rt == 381 || rt == 385 || rt == 389 || rt == 393 || rt == 397 || rt == 401 || rt == 405 || rt == 409 || rt == 413 || rt == 417 || rt == 421 || rt == 425 || rt == 429 || rt == 433 ? 64000000000000 : 512000000000000))) ? (rt - 2) * 5 + 10 :
(f_strip(p14 - (rt <= 334 ? 1200000000000000000 : (rt <= 338 ? 1204000000000000000 : (rt <= 342 ? 1208000000000000000 : (rt <= 346 ? 1212000000000000000 : (rt <= 350 ? 1216000000000000000 : (rt <= 354 ? 1220000000000000000 : (rt <= 358 ? 1224000000000000000 : (rt <= 362 ? 1228000000000000000 : (rt <= 366 ? 1232000000000000000 : (rt <= 370 ? 1236000000000000000 : (rt <= 374 ? 1240000000000000000 : (rt <= 378 ? 1244000000000000000 : (rt <= 382 ? 1248000000000000000 : (rt <= 386 ? 1252000000000000000 : (rt <= 390 ? 1256000000000000000 : (rt <= 394 ? 1260000000000000000 : (rt <= 398 ? 1264000000000000000 : (rt <= 402 ? 1268000000000000000 : (rt <= 406 ? 1272000000000000000 : (rt <= 410 ? 1276000000000000000 : (rt <= 414 ? 1280000000000000000 : (rt <= 418 ? 1284000000000000000 : (rt <= 422 ? 1288000000000000000 : (rt <= 426 ? 1292000000000000000 : (rt <= 430 ? 1296000000000000000 : (rt <= 434 ? 1300000000000000000 : 1304000000000000000)))))))))))))))))))))))))), (rt == 331 || rt == 335 || rt == 339 || rt == 343 || rt == 347 || rt == 351 || rt == 355 || rt == 359 || rt == 363 || rt == 367 || rt == 371 || rt == 375 || rt == 379 || rt == 383 || rt == 387 || rt == 391 || rt == 395 || rt == 399 || rt == 403 || rt == 407 || rt == 411 || rt == 415 || rt == 419 || rt == 423 || rt == 427 || rt == 431 || rt == 435 ? 4000000000000 : (rt == 332 || rt == 336 || rt == 340 || rt == 344 || rt == 348 || rt == 352 || rt == 356 || rt == 360 || rt == 364 || rt == 368 || rt == 372 || rt == 376 || rt == 380 || rt == 384 || rt == 388 || rt == 392 || rt == 396 || rt == 400 || rt == 404 || rt == 408 || rt == 412 || rt == 416 || rt == 420 || rt == 424 || rt == 428 || rt == 432 ? 32000000000000 : (rt == 333 || rt == 337 || rt == 341 || rt == 345 || rt == 349 || rt == 353 || rt == 357 || rt == 361 || rt == 365 || rt == 369 || rt == 373 || rt == 377 || rt == 381 || rt == 385 || rt == 389 || rt == 393 || rt == 397 || rt == 401 || rt == 405 || rt == 409 || rt == 413 || rt == 417 || rt == 421 || rt == 425 || rt == 429 || rt == 433 ? 256000000000000 : 2048000000000000)))) >= (rt == 331 || rt == 335 || rt == 339 || rt == 343 || rt == 347 || rt == 351 || rt == 355 || rt == 359 || rt == 363 || rt == 367 || rt == 371 || rt == 375 || rt == 379 || rt == 383 || rt == 387 || rt == 391 || rt == 395 || rt == 399 || rt == 403 || rt == 407 || rt == 411 || rt == 415 || rt == 419 || rt == 423 || rt == 427 || rt == 431 || rt == 435 ? 2000000000000 : (rt == 332 || rt == 336 || rt == 340 || rt == 344 || rt == 348 || rt == 352 || rt == 356 || rt == 360 || rt == 364 || rt == 368 || rt == 372 || rt == 376 || rt == 380 || rt == 384 || rt == 388 || rt == 392 || rt == 396 || rt == 400 || rt == 404 || rt == 408 || rt == 412 || rt == 416 || rt == 420 || rt == 424 || rt == 428 || rt == 432 ? 16000000000000 : (rt == 333 || rt == 337 || rt == 341 || rt == 345 || rt == 349 || rt == 353 || rt == 357 || rt == 361 || rt == 365 || rt == 369 || rt == 373 || rt == 377 || rt == 381 || rt == 385 || rt == 389 || rt == 393 || rt == 397 || rt == 401 || rt == 405 || rt == 409 || rt == 413 || rt == 417 || rt == 421 || rt == 425 || rt == 429 || rt == 433 ? 128000000000000 : 1024000000000000))) ? (rt - 2) * 5 + 11 :
(p14 - (rt <= 334 ? 1200000000000000000 : (rt <= 338 ? 1204000000000000000 : (rt <= 342 ? 1208000000000000000 : (rt <= 346 ? 1212000000000000000 : (rt <= 350 ? 1216000000000000000 : (rt <= 354 ? 1220000000000000000 : (rt <= 358 ? 1224000000000000000 : (rt <= 362 ? 1228000000000000000 : (rt <= 366 ? 1232000000000000000 : (rt <= 370 ? 1236000000000000000 : (rt <= 374 ? 1240000000000000000 : (rt <= 378 ? 1244000000000000000 : (rt <= 382 ? 1248000000000000000 : (rt <= 386 ? 1252000000000000000 : (rt <= 390 ? 1256000000000000000 : (rt <= 394 ? 1260000000000000000 : (rt <= 398 ? 1264000000000000000 : (rt <= 402 ? 1268000000000000000 : (rt <= 406 ? 1272000000000000000 : (rt <= 410 ? 1276000000000000000 : (rt <= 414 ? 1280000000000000000 : (rt <= 418 ? 1284000000000000000 : (rt <= 422 ? 1288000000000000000 : (rt <= 426 ? 1292000000000000000 : (rt <= 430 ? 1296000000000000000 : (rt <= 434 ? 1300000000000000000 : 1304000000000000000)))))))))))))))))))))))))) >= (rt == 331 || rt == 335 || rt == 339 || rt == 343 || rt == 347 || rt == 351 || rt == 355 || rt == 359 || rt == 363 || rt == 367 || rt == 371 || rt == 375 || rt == 379 || rt == 383 || rt == 387 || rt == 391 || rt == 395 || rt == 399 || rt == 403 || rt == 407 || rt == 411 || rt == 415 || rt == 419 || rt == 423 || rt == 427 || rt == 431 || rt == 435 ? 4000000000000 : (rt == 332 || rt == 336 || rt == 340 || rt == 344 || rt == 348 || rt == 352 || rt == 356 || rt == 360 || rt == 364 || rt == 368 || rt == 372 || rt == 376 || rt == 380 || rt == 384 || rt == 388 || rt == 392 || rt == 396 || rt == 400 || rt == 404 || rt == 408 || rt == 412 || rt == 416 || rt == 420 || rt == 424 || rt == 428 || rt == 432 ? 32000000000000 : (rt == 333 || rt == 337 || rt == 341 || rt == 345 || rt == 349 || rt == 353 || rt == 357 || rt == 361 || rt == 365 || rt == 369 || rt == 373 || rt == 377 || rt == 381 || rt == 385 || rt == 389 || rt == 393 || rt == 397 || rt == 401 || rt == 405 || rt == 409 || rt == 413 || rt == 417 || rt == 421 || rt == 425 || rt == 429 || rt == 433 ? 256000000000000 : 2048000000000000))) ? (rt - 2) * 5 + 12 : 0))) :
(rt == 330 && p14 >= 1196000000000000000 ?
(f_strip(f_strip(p14 - 1196000000000000000, 2048000000000000), 1024000000000000) >= 512000000000000 ? 1650 :
(f_strip(p14 - 1196000000000000000, 2048000000000000) >= 1024000000000000 ? 1651 :
(p14 - 1196000000000000000 >= 2048000000000000 ? 1652 : 0))) :
(rt == 329 && p14 >= 1196000000000000000 ?
(f_strip(f_strip(p14 - 1196000000000000000, 256000000000000), 128000000000000) >= 64000000000000 ? 1645 :
(f_strip(p14 - 1196000000000000000, 256000000000000) >= 128000000000000 ? 1646 :
(p14 - 1196000000000000000 >= 256000000000000 ? 1647 : 0))) :
(rt == 328 && p14 >= 1196000000000000000 ?
(f_strip(f_strip(p14 - 1196000000000000000, 32000000000000), 16000000000000) >= 8000000000000 ? 1640 :
(f_strip(p14 - 1196000000000000000, 32000000000000) >= 16000000000000 ? 1641 :
(p14 - 1196000000000000000 >= 32000000000000 ? 1642 : 0))) :
(rt == 327 && p14 >= 1196000000000000000 ?
(f_strip(f_strip(p14 - 1196000000000000000, 4000000000000), 2000000000000) >= 1000000000000 ? 1635 :
(f_strip(p14 - 1196000000000000000, 4000000000000) >= 2000000000000 ? 1636 :
(p14 - 1196000000000000000 >= 4000000000000 ? 1637 : 0))) :
(rt == 326 && p14 >= 1192000000000000000 ?
(f_strip(f_strip(p14 - 1192000000000000000, 2048000000000000), 1024000000000000) >= 512000000000000 ? 1630 :
(f_strip(p14 - 1192000000000000000, 2048000000000000) >= 1024000000000000 ? 1631 :
(p14 - 1192000000000000000 >= 2048000000000000 ? 1632 : 0))) :
(rt == 325 && p14 >= 1192000000000000000 ?
(f_strip(f_strip(p14 - 1192000000000000000, 256000000000000), 128000000000000) >= 64000000000000 ? 1625 :
(f_strip(p14 - 1192000000000000000, 256000000000000) >= 128000000000000 ? 1626 :
(p14 - 1192000000000000000 >= 256000000000000 ? 1627 : 0))) :
(rt == 324 && p14 >= 1192000000000000000 ?
(f_strip(f_strip(p14 - 1192000000000000000, 32000000000000), 16000000000000) >= 8000000000000 ? 1620 :
(f_strip(p14 - 1192000000000000000, 32000000000000) >= 16000000000000 ? 1621 :
(p14 - 1192000000000000000 >= 32000000000000 ? 1622 : 0))) :
(rt == 323 && p14 >= 1192000000000000000 ?
(f_strip(f_strip(p14 - 1192000000000000000, 4000000000000), 2000000000000) >= 1000000000000 ? 1615 :
(f_strip(p14 - 1192000000000000000, 4000000000000) >= 2000000000000 ? 1616 :
(p14 - 1192000000000000000 >= 4000000000000 ? 1617 : 0))) :
(rt == 322 && p14 >= 1188000000000000000 ?
(f_strip(f_strip(p14 - 1188000000000000000, 2048000000000000), 1024000000000000) >= 512000000000000 ? 1610 :
(f_strip(p14 - 1188000000000000000, 2048000000000000) >= 1024000000000000 ? 1611 :
(p14 - 1188000000000000000 >= 2048000000000000 ? 1612 : 0))) :
(rt == 321 && p14 >= 1188000000000000000 ?
(f_strip(f_strip(p14 - 1188000000000000000, 256000000000000), 128000000000000) >= 64000000000000 ? 1605 :
(f_strip(p14 - 1188000000000000000, 256000000000000) >= 128000000000000 ? 1606 :
(p14 - 1188000000000000000 >= 256000000000000 ? 1607 : 0))) :
(rt == 320 && p14 >= 1188000000000000000 ?
(f_strip(f_strip(p14 - 1188000000000000000, 32000000000000), 16000000000000) >= 8000000000000 ? 1600 :
(f_strip(p14 - 1188000000000000000, 32000000000000) >= 16000000000000 ? 1601 :
(p14 - 1188000000000000000 >= 32000000000000 ? 1602 : 0))) :
(rt == 319 && p14 >= 1188000000000000000 ?
(f_strip(f_strip(p14 - 1188000000000000000, 4000000000000), 2000000000000) >= 1000000000000 ? 1595 :
(f_strip(p14 - 1188000000000000000, 4000000000000) >= 2000000000000 ? 1596 :
(p14 - 1188000000000000000 >= 4000000000000 ? 1597 : 0))) :
(rt == 318 && p14 >= 1184000000000000000 ?
(f_strip(f_strip(p14 - 1184000000000000000, 2048000000000000), 1024000000000000) >= 512000000000000 ? 1590 :
(f_strip(p14 - 1184000000000000000, 2048000000000000) >= 1024000000000000 ? 1591 :
(p14 - 1184000000000000000 >= 2048000000000000 ? 1592 : 0))) :
(rt == 317 && p14 >= 1184000000000000000 ?
(f_strip(f_strip(p14 - 1184000000000000000, 256000000000000), 128000000000000) >= 64000000000000 ? 1585 :
(f_strip(p14 - 1184000000000000000, 256000000000000) >= 128000000000000 ? 1586 :
(p14 - 1184000000000000000 >= 256000000000000 ? 1587 : 0))) :
(rt == 316 && p14 >= 1184000000000000000 ?
(f_strip(f_strip(p14 - 1184000000000000000, 32000000000000), 16000000000000) >= 8000000000000 ? 1580 :
(f_strip(p14 - 1184000000000000000, 32000000000000) >= 16000000000000 ? 1581 :
(p14 - 1184000000000000000 >= 32000000000000 ? 1582 : 0))) :
(rt == 315 && p14 >= 1184000000000000000 ?
(f_strip(f_strip(p14 - 1184000000000000000, 4000000000000), 2000000000000) >= 1000000000000 ? 1575 :
(f_strip(p14 - 1184000000000000000, 4000000000000) >= 2000000000000 ? 1576 :
(p14 - 1184000000000000000 >= 4000000000000 ? 1577 : 0))) :
(rt == 314 && p14 >= 1180000000000000000 ?
(f_strip(f_strip(p14 - 1180000000000000000, 2048000000000000), 1024000000000000) >= 512000000000000 ? 1570 :
(f_strip(p14 - 1180000000000000000, 2048000000000000) >= 1024000000000000 ? 1571 :
(p14 - 1180000000000000000 >= 2048000000000000 ? 1572 : 0))) :
(rt == 313 && p14 >= 1180000000000000000 ?
(f_strip(f_strip(p14 - 1180000000000000000, 256000000000000), 128000000000000) >= 64000000000000 ? 1565 :
(f_strip(p14 - 1180000000000000000, 256000000000000) >= 128000000000000 ? 1566 :
(p14 - 1180000000000000000 >= 256000000000000 ? 1567 : 0))) :
(rt == 312 && p14 >= 1180000000000000000 ?
(f_strip(f_strip(p14 - 1180000000000000000, 32000000000000), 16000000000000) >= 8000000000000 ? 1560 :
(f_strip(p14 - 1180000000000000000, 32000000000000) >= 16000000000000 ? 1561 :
(p14 - 1180000000000000000 >= 32000000000000 ? 1562 : 0))) :
(rt == 311 && p14 >= 1180000000000000000 ?
(f_strip(f_strip(p14 - 1180000000000000000, 4000000000000), 2000000000000) >= 1000000000000 ? 1555 :
(f_strip(p14 - 1180000000000000000, 4000000000000) >= 2000000000000 ? 1556 :
(p14 - 1180000000000000000 >= 4000000000000 ? 1557 : 0))) :
(rt == 310 && p14 >= 1176000000000000000 ?
(f_strip(f_strip(p14 - 1176000000000000000, 2048000000000000), 1024000000000000) >= 512000000000000 ? 1550 :
(f_strip(p14 - 1176000000000000000, 2048000000000000) >= 1024000000000000 ? 1551 :
(p14 - 1176000000000000000 >= 2048000000000000 ? 1552 : 0))) :
(rt == 309 && p14 >= 1176000000000000000 ?
(f_strip(f_strip(p14 - 1176000000000000000, 256000000000000), 128000000000000) >= 64000000000000 ? 1545 :
(f_strip(p14 - 1176000000000000000, 256000000000000) >= 128000000000000 ? 1546 :
(p14 - 1176000000000000000 >= 256000000000000 ? 1547 : 0))) :
(rt == 308 && p14 >= 1176000000000000000 ?
(f_strip(f_strip(p14 - 1176000000000000000, 32000000000000), 16000000000000) >= 8000000000000 ? 1540 :
(f_strip(p14 - 1176000000000000000, 32000000000000) >= 16000000000000 ? 1541 :
(p14 - 1176000000000000000 >= 32000000000000 ? 1542 : 0))) :
(rt == 307 && p14 >= 1176000000000000000 ?
(f_strip(f_strip(p14 - 1176000000000000000, 4000000000000), 2000000000000) >= 1000000000000 ? 1535 :
(f_strip(p14 - 1176000000000000000, 4000000000000) >= 2000000000000 ? 1536 :
(p14 - 1176000000000000000 >= 4000000000000 ? 1537 : 0))) :
(rt == 306 && p14 >= 1172000000000000000 ?
(f_strip(f_strip(p14 - 1172000000000000000, 2048000000000000), 1024000000000000) >= 512000000000000 ? 1530 :
(f_strip(p14 - 1172000000000000000, 2048000000000000) >= 1024000000000000 ? 1531 :
(p14 - 1172000000000000000 >= 2048000000000000 ? 1532 : 0))) :
(rt == 305 && p14 >= 1172000000000000000 ?
(f_strip(f_strip(p14 - 1172000000000000000, 256000000000000), 128000000000000) >= 64000000000000 ? 1525 :
(f_strip(p14 - 1172000000000000000, 256000000000000) >= 128000000000000 ? 1526 :
(p14 - 1172000000000000000 >= 256000000000000 ? 1527 : 0))) :
(rt == 304 && p14 >= 1172000000000000000 ?
(f_strip(f_strip(p14 - 1172000000000000000, 32000000000000), 16000000000000) >= 8000000000000 ? 1520 :
(f_strip(p14 - 1172000000000000000, 32000000000000) >= 16000000000000 ? 1521 :
(p14 - 1172000000000000000 >= 32000000000000 ? 1522 : 0))) :
(rt == 303 && p14 >= 1172000000000000000 ?
(f_strip(f_strip(p14 - 1172000000000000000, 4000000000000), 2000000000000) >= 1000000000000 ? 1515 :
(f_strip(p14 - 1172000000000000000, 4000000000000) >= 2000000000000 ? 1516 :
(p14 - 1172000000000000000 >= 4000000000000 ? 1517 : 0))) :
(rt == 302 && p14 >= 1168000000000000000 ?
(f_strip(f_strip(p14 - 1168000000000000000, 2048000000000000), 1024000000000000) >= 512000000000000 ? 1510 :
(f_strip(p14 - 1168000000000000000, 2048000000000000) >= 1024000000000000 ? 1511 :
(p14 - 1168000000000000000 >= 2048000000000000 ? 1512 : 0))) :
(rt == 301 && p14 >= 1168000000000000000 ?
(f_strip(f_strip(p14 - 1168000000000000000, 256000000000000), 128000000000000) >= 64000000000000 ? 1505 :
(f_strip(p14 - 1168000000000000000, 256000000000000) >= 128000000000000 ? 1506 :
(p14 - 1168000000000000000 >= 256000000000000 ? 1507 : 0))) :
(rt == 300 && p14 >= 1168000000000000000 ?
(f_strip(f_strip(p14 - 1168000000000000000, 32000000000000), 16000000000000) >= 8000000000000 ? 1500 :
(f_strip(p14 - 1168000000000000000, 32000000000000) >= 16000000000000 ? 1501 :
(p14 - 1168000000000000000 >= 32000000000000 ? 1502 : 0))) :
(rt == 299 && p14 >= 1168000000000000000 ?
(f_strip(f_strip(p14 - 1168000000000000000, 4000000000000), 2000000000000) >= 1000000000000 ? 1495 :
(f_strip(p14 - 1168000000000000000, 4000000000000) >= 2000000000000 ? 1496 :
(p14 - 1168000000000000000 >= 4000000000000 ? 1497 : 0))) :
(rt == 298 && p14 >= 1164000000000000000 ?
(f_strip(f_strip(p14 - 1164000000000000000, 2048000000000000), 1024000000000000) >= 512000000000000 ? 1490 :
(f_strip(p14 - 1164000000000000000, 2048000000000000) >= 1024000000000000 ? 1491 :
(p14 - 1164000000000000000 >= 2048000000000000 ? 1492 : 0))) :
(rt == 297 && p14 >= 1164000000000000000 ?
(f_strip(f_strip(p14 - 1164000000000000000, 256000000000000), 128000000000000) >= 64000000000000 ? 1485 :
(f_strip(p14 - 1164000000000000000, 256000000000000) >= 128000000000000 ? 1486 :
(p14 - 1164000000000000000 >= 256000000000000 ? 1487 : 0))) :
(rt == 296 && p14 >= 1164000000000000000 ?
(f_strip(f_strip(p14 - 1164000000000000000, 32000000000000), 16000000000000) >= 8000000000000 ? 1480 :
(f_strip(p14 - 1164000000000000000, 32000000000000) >= 16000000000000 ? 1481 :
(p14 - 1164000000000000000 >= 32000000000000 ? 1482 : 0))) :
(rt == 295 && p14 >= 1164000000000000000 ?
(f_strip(f_strip(p14 - 1164000000000000000, 4000000000000), 2000000000000) >= 1000000000000 ? 1475 :
(f_strip(p14 - 1164000000000000000, 4000000000000) >= 2000000000000 ? 1476 :
(p14 - 1164000000000000000 >= 4000000000000 ? 1477 : 0))) :
(rt == 294 && p14 >= 1160000000000000000 ?
(f_strip(f_strip(p14 - 1160000000000000000, 2048000000000000), 1024000000000000) >= 512000000000000 ? 1470 :
(f_strip(p14 - 1160000000000000000, 2048000000000000) >= 1024000000000000 ? 1471 :
(p14 - 1160000000000000000 >= 2048000000000000 ? 1472 : 0))) :
(rt == 293 && p14 >= 1160000000000000000 ?
(f_strip(f_strip(p14 - 1160000000000000000, 256000000000000), 128000000000000) >= 64000000000000 ? 1465 :
(f_strip(p14 - 1160000000000000000, 256000000000000) >= 128000000000000 ? 1466 :
(p14 - 1160000000000000000 >= 256000000000000 ? 1467 : 0))) :
(rt == 292 && p14 >= 1160000000000000000 ?
(f_strip(f_strip(p14 - 1160000000000000000, 32000000000000), 16000000000000) >= 8000000000000 ? 1460 :
(f_strip(p14 - 1160000000000000000, 32000000000000) >= 16000000000000 ? 1461 :
(p14 - 1160000000000000000 >= 32000000000000 ? 1462 : 0))) :
(rt == 291 && p14 >= 1160000000000000000 ?
(f_strip(f_strip(p14 - 1160000000000000000, 4000000000000), 2000000000000) >= 1000000000000 ? 1455 :
(f_strip(p14 - 1160000000000000000, 4000000000000) >= 2000000000000 ? 1456 :
(p14 - 1160000000000000000 >= 4000000000000 ? 1457 : 0))) :
(rt == 290 && p14 >= 1156000000000000000 ?
(f_strip(f_strip(p14 - 1156000000000000000, 2048000000000000), 1024000000000000) >= 512000000000000 ? 1450 :
(f_strip(p14 - 1156000000000000000, 2048000000000000) >= 1024000000000000 ? 1451 :
(p14 - 1156000000000000000 >= 2048000000000000 ? 1452 : 0))) :
(rt == 289 && p14 >= 1156000000000000000 ?
(f_strip(f_strip(p14 - 1156000000000000000, 256000000000000), 128000000000000) >= 64000000000000 ? 1445 :
(f_strip(p14 - 1156000000000000000, 256000000000000) >= 128000000000000 ? 1446 :
(p14 - 1156000000000000000 >= 256000000000000 ? 1447 : 0))) :
(rt == 288 && p14 >= 1156000000000000000 ?
(f_strip(f_strip(p14 - 1156000000000000000, 32000000000000), 16000000000000) >= 8000000000000 ? 1440 :
(f_strip(p14 - 1156000000000000000, 32000000000000) >= 16000000000000 ? 1441 :
(p14 - 1156000000000000000 >= 32000000000000 ? 1442 : 0))) :
(rt == 287 && p14 >= 1156000000000000000 ?
(f_strip(f_strip(p14 - 1156000000000000000, 4000000000000), 2000000000000) >= 1000000000000 ? 1435 :
(f_strip(p14 - 1156000000000000000, 4000000000000) >= 2000000000000 ? 1436 :
(p14 - 1156000000000000000 >= 4000000000000 ? 1437 : 0))) :
(rt == 286 && p14 >= 1152000000000000000 ?
(f_strip(f_strip(p14 - 1152000000000000000, 2048000000000000), 1024000000000000) >= 512000000000000 ? 1430 :
(f_strip(p14 - 1152000000000000000, 2048000000000000) >= 1024000000000000 ? 1431 :
(p14 - 1152000000000000000 >= 2048000000000000 ? 1432 : 0))) :
(rt == 285 && p14 >= 1152000000000000000 ?
(f_strip(f_strip(p14 - 1152000000000000000, 256000000000000), 128000000000000) >= 64000000000000 ? 1425 :
(f_strip(p14 - 1152000000000000000, 256000000000000) >= 128000000000000 ? 1426 :
(p14 - 1152000000000000000 >= 256000000000000 ? 1427 : 0))) :
(rt == 284 && p14 >= 1152000000000000000 ?
(f_strip(f_strip(p14 - 1152000000000000000, 32000000000000), 16000000000000) >= 8000000000000 ? 1420 :
(f_strip(p14 - 1152000000000000000, 32000000000000) >= 16000000000000 ? 1421 :
(p14 - 1152000000000000000 >= 32000000000000 ? 1422 : 0))) :
(rt == 283 && p14 >= 1152000000000000000 ?
(f_strip(f_strip(p14 - 1152000000000000000, 4000000000000), 2000000000000) >= 1000000000000 ? 1415 :
(f_strip(p14 - 1152000000000000000, 4000000000000) >= 2000000000000 ? 1416 :
(p14 - 1152000000000000000 >= 4000000000000 ? 1417 : 0))) :
(rt == 282 && p14 >= 1148000000000000000 ?
(f_strip(f_strip(p14 - 1148000000000000000, 2048000000000000), 1024000000000000) >= 512000000000000 ? 1410 :
(f_strip(p14 - 1148000000000000000, 2048000000000000) >= 1024000000000000 ? 1411 :
(p14 - 1148000000000000000 >= 2048000000000000 ? 1412 : 0))) :
(rt == 281 && p14 >= 1148000000000000000 ?
(f_strip(f_strip(p14 - 1148000000000000000, 256000000000000), 128000000000000) >= 64000000000000 ? 1405 :
(f_strip(p14 - 1148000000000000000, 256000000000000) >= 128000000000000 ? 1406 :
(p14 - 1148000000000000000 >= 256000000000000 ? 1407 : 0))) :
(rt == 280 && p14 >= 1148000000000000000 ?
(f_strip(f_strip(p14 - 1148000000000000000, 32000000000000), 16000000000000) >= 8000000000000 ? 1400 :
(f_strip(p14 - 1148000000000000000, 32000000000000) >= 16000000000000 ? 1401 :
(p14 - 1148000000000000000 >= 32000000000000 ? 1402 : 0))) :
(rt == 279 && p14 >= 1148000000000000000 ?
(f_strip(f_strip(p14 - 1148000000000000000, 4000000000000), 2000000000000) >= 1000000000000 ? 1395 :
(f_strip(p14 - 1148000000000000000, 4000000000000) >= 2000000000000 ? 1396 :
(p14 - 1148000000000000000 >= 4000000000000 ? 1397 : 0))) :
(rt == 278 && p14 >= 1144000000000000000 ?
(f_strip(f_strip(p14 - 1144000000000000000, 2048000000000000), 1024000000000000) >= 512000000000000 ? 1390 :
(f_strip(p14 - 1144000000000000000, 2048000000000000) >= 1024000000000000 ? 1391 :
(p14 - 1144000000000000000 >= 2048000000000000 ? 1392 : 0))) :
(rt == 277 && p14 >= 1144000000000000000 ?
(f_strip(f_strip(p14 - 1144000000000000000, 256000000000000), 128000000000000) >= 64000000000000 ? 1385 :
(f_strip(p14 - 1144000000000000000, 256000000000000) >= 128000000000000 ? 1386 :
(p14 - 1144000000000000000 >= 256000000000000 ? 1387 : 0))) :
(rt == 276 && p14 >= 1144000000000000000 ?
(f_strip(f_strip(p14 - 1144000000000000000, 32000000000000), 16000000000000) >= 8000000000000 ? 1380 :
(f_strip(p14 - 1144000000000000000, 32000000000000) >= 16000000000000 ? 1381 :
(p14 - 1144000000000000000 >= 32000000000000 ? 1382 : 0))) :
(rt == 275 && p14 >= 1144000000000000000 ?
(f_strip(f_strip(p14 - 1144000000000000000, 4000000000000), 2000000000000) >= 1000000000000 ? 1375 :
(f_strip(p14 - 1144000000000000000, 4000000000000) >= 2000000000000 ? 1376 :
(p14 - 1144000000000000000 >= 4000000000000 ? 1377 : 0))) :
(rt == 274 && p14 >= 1140000000000000000 ?
(f_strip(f_strip(p14 - 1140000000000000000, 2048000000000000), 1024000000000000) >= 512000000000000 ? 1370 :
(f_strip(p14 - 1140000000000000000, 2048000000000000) >= 1024000000000000 ? 1371 :
(p14 - 1140000000000000000 >= 2048000000000000 ? 1372 : 0))) :
(rt == 273 && p14 >= 1140000000000000000 ?
(f_strip(f_strip(p14 - 1140000000000000000, 256000000000000), 128000000000000) >= 64000000000000 ? 1365 :
(f_strip(p14 - 1140000000000000000, 256000000000000) >= 128000000000000 ? 1366 :
(p14 - 1140000000000000000 >= 256000000000000 ? 1367 : 0))) :
(rt == 272 && p14 >= 1140000000000000000 ?
(f_strip(f_strip(p14 - 1140000000000000000, 32000000000000), 16000000000000) >= 8000000000000 ? 1360 :
(f_strip(p14 - 1140000000000000000, 32000000000000) >= 16000000000000 ? 1361 :
(p14 - 1140000000000000000 >= 32000000000000 ? 1362 : 0))) :
(rt == 271 && p14 >= 1140000000000000000 ?
(f_strip(f_strip(p14 - 1140000000000000000, 4000000000000), 2000000000000) >= 1000000000000 ? 1355 :
(f_strip(p14 - 1140000000000000000, 4000000000000) >= 2000000000000 ? 1356 :
(p14 - 1140000000000000000 >= 4000000000000 ? 1357 : 0))) :
(rt == 270 && p14 >= 1136000000000000000 ?
(f_strip(f_strip(p14 - 1136000000000000000, 2048000000000000), 1024000000000000) >= 512000000000000 ? 1350 :
(f_strip(p14 - 1136000000000000000, 2048000000000000) >= 1024000000000000 ? 1351 :
(p14 - 1136000000000000000 >= 2048000000000000 ? 1352 : 0))) :
(rt == 269 && p14 >= 1136000000000000000 ?
(f_strip(f_strip(p14 - 1136000000000000000, 256000000000000), 128000000000000) >= 64000000000000 ? 1345 :
(f_strip(p14 - 1136000000000000000, 256000000000000) >= 128000000000000 ? 1346 :
(p14 - 1136000000000000000 >= 256000000000000 ? 1347 : 0))) :
(rt == 268 && p14 >= 1136000000000000000 ?
(f_strip(f_strip(p14 - 1136000000000000000, 32000000000000), 16000000000000) >= 8000000000000 ? 1340 :
(f_strip(p14 - 1136000000000000000, 32000000000000) >= 16000000000000 ? 1341 :
(p14 - 1136000000000000000 >= 32000000000000 ? 1342 : 0))) :
(rt == 267 && p14 >= 1136000000000000000 ?
(f_strip(f_strip(p14 - 1136000000000000000, 4000000000000), 2000000000000) >= 1000000000000 ? 1335 :
(f_strip(p14 - 1136000000000000000, 4000000000000) >= 2000000000000 ? 1336 :
(p14 - 1136000000000000000 >= 4000000000000 ? 1337 : 0))) :
(rt == 266 && p14 >= 1132000000000000000 ?
(f_strip(f_strip(p14 - 1132000000000000000, 2048000000000000), 1024000000000000) >= 512000000000000 ? 1330 :
(f_strip(p14 - 1132000000000000000, 2048000000000000) >= 1024000000000000 ? 1331 :
(p14 - 1132000000000000000 >= 2048000000000000 ? 1332 : 0))) :
(rt == 265 && p14 >= 1132000000000000000 ?
(f_strip(f_strip(p14 - 1132000000000000000, 256000000000000), 128000000000000) >= 64000000000000 ? 1325 :
(f_strip(p14 - 1132000000000000000, 256000000000000) >= 128000000000000 ? 1326 :
(p14 - 1132000000000000000 >= 256000000000000 ? 1327 : 0))) :
(rt == 264 && p14 >= 1132000000000000000 ?
(f_strip(f_strip(p14 - 1132000000000000000, 32000000000000), 16000000000000) >= 8000000000000 ? 1320 :
(f_strip(p14 - 1132000000000000000, 32000000000000) >= 16000000000000 ? 1321 :
(p14 - 1132000000000000000 >= 32000000000000 ? 1322 : 0))) :
(rt != 146 || p14 < 1012000000000000000 ? 0 :
(f_strip(f_strip(p14 - 1012000000000000000, 2048000000000000), 1024000000000000) >= 512000000000000 ? 730 :
(f_strip(p14 - 1012000000000000000, 2048000000000000) >= 1024000000000000 ? 731 :
(p14 - 1012000000000000000 >= 2048000000000000 ? 732 : 0))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))));
fn proto182_check(rt:int, st:int, pf:int, ef:int, anc:int, seq:int, p7:int, p8:int, p9:int, p10:int) -> int =
rt == 146 ?
(st != 144 || pf != 0 || ef != 0 || anc < 1 || seq <= 0 ? 733 :
(rent_amount_and_epochs_bad(31, p7, p8, p9, p10) == 1 ? 734 : 0)) :
(st == 144 ? 733 : 0);
fn proto183_flag_hi_code(rt:int, p14:int) -> int =
p14 < 1016000000000000000 ? 0 :
(rt == 147 ?
(f_strip(f_strip(p14 - 1016000000000000000, 4000000000000), 2000000000000) >= 1000000000000 ? 735 :
(f_strip(p14 - 1016000000000000000, 4000000000000) >= 2000000000000 ? 736 :
(p14 - 1016000000000000000 >= 4000000000000 ? 737 : 0))) :
(rt == 148 ?
(f_strip(f_strip(p14 - 1016000000000000000, 32000000000000), 16000000000000) >= 8000000000000 ? 740 :
(f_strip(p14 - 1016000000000000000, 32000000000000) >= 16000000000000 ? 741 :
(p14 - 1016000000000000000 >= 32000000000000 ? 742 : 0))) :
(rt == 149 ?
(f_strip(f_strip(p14 - 1016000000000000000, 256000000000000), 128000000000000) >= 64000000000000 ? 745 :
(f_strip(p14 - 1016000000000000000, 256000000000000) >= 128000000000000 ? 746 :
(p14 - 1016000000000000000 >= 256000000000000 ? 747 : 0))) :
(rt == 150 ?
(f_strip(f_strip(p14 - 1016000000000000000, 2048000000000000), 1024000000000000) >= 512000000000000 ? 750 :
(f_strip(p14 - 1016000000000000000, 2048000000000000) >= 1024000000000000 ? 751 :
(p14 - 1016000000000000000 >= 2048000000000000 ? 752 : 0))) :
(rt == 151 && p14 >= 1020000000000000000 ?
(f_strip(f_strip(p14 - 1020000000000000000, 4000000000000), 2000000000000) >= 1000000000000 ? 755 :
(f_strip(p14 - 1020000000000000000, 4000000000000) >= 2000000000000 ? 756 :
(p14 - 1020000000000000000 >= 4000000000000 ? 757 : 0))) :
(rt == 152 && p14 >= 1020000000000000000 ?
(f_strip(f_strip(p14 - 1020000000000000000, 32000000000000), 16000000000000) >= 8000000000000 ? 760 :
(f_strip(p14 - 1020000000000000000, 32000000000000) >= 16000000000000 ? 761 :
(p14 - 1020000000000000000 >= 32000000000000 ? 762 : 0))) :
(rt == 153 && p14 >= 1020000000000000000 ?
(f_strip(f_strip(p14 - 1020000000000000000, 256000000000000), 128000000000000) >= 64000000000000 ? 765 :
(f_strip(p14 - 1020000000000000000, 256000000000000) >= 128000000000000 ? 766 :
(p14 - 1020000000000000000 >= 256000000000000 ? 767 : 0))) :
(rt == 154 && p14 >= 1020000000000000000 ?
(f_strip(f_strip(p14 - 1020000000000000000, 2048000000000000), 1024000000000000) >= 512000000000000 ? 770 :
(f_strip(p14 - 1020000000000000000, 2048000000000000) >= 1024000000000000 ? 771 :
(p14 - 1020000000000000000 >= 2048000000000000 ? 772 : 0))) :
(rt == 155 && p14 >= 1024000000000000000 ?
(f_strip(f_strip(p14 - 1024000000000000000, 4000000000000), 2000000000000) >= 1000000000000 ? 775 :
(f_strip(p14 - 1024000000000000000, 4000000000000) >= 2000000000000 ? 776 :
(p14 - 1024000000000000000 >= 4000000000000 ? 777 : 0))) :
(rt == 156 && p14 >= 1024000000000000000 ?
(f_strip(f_strip(p14 - 1024000000000000000, 32000000000000), 16000000000000) >= 8000000000000 ? 780 :
(f_strip(p14 - 1024000000000000000, 32000000000000) >= 16000000000000 ? 781 :
(p14 - 1024000000000000000 >= 32000000000000 ? 782 : 0))) :
(rt == 157 && p14 >= 1024000000000000000 ?
(f_strip(f_strip(p14 - 1024000000000000000, 256000000000000), 128000000000000) >= 64000000000000 ? 785 :
(f_strip(p14 - 1024000000000000000, 256000000000000) >= 128000000000000 ? 786 :
(p14 - 1024000000000000000 >= 256000000000000 ? 787 : 0))) :
(rt == 158 && p14 >= 1024000000000000000 ?
(f_strip(f_strip(p14 - 1024000000000000000, 2048000000000000), 1024000000000000) >= 512000000000000 ? 790 :
(f_strip(p14 - 1024000000000000000, 2048000000000000) >= 1024000000000000 ? 791 :
(p14 - 1024000000000000000 >= 2048000000000000 ? 792 : 0))) :
(rt == 159 && p14 >= 1028000000000000000 ?
(f_strip(f_strip(p14 - 1028000000000000000, 4000000000000), 2000000000000) >= 1000000000000 ? 795 :
(f_strip(p14 - 1028000000000000000, 4000000000000) >= 2000000000000 ? 796 :
(p14 - 1028000000000000000 >= 4000000000000 ? 797 : 0))) :
(rt == 160 && p14 >= 1028000000000000000 ?
(f_strip(f_strip(p14 - 1028000000000000000, 32000000000000), 16000000000000) >= 8000000000000 ? 800 :
(f_strip(p14 - 1028000000000000000, 32000000000000) >= 16000000000000 ? 801 :
(p14 - 1028000000000000000 >= 32000000000000 ? 802 : 0))) :
(rt == 161 && p14 >= 1028000000000000000 ?
(f_strip(f_strip(p14 - 1028000000000000000, 256000000000000), 128000000000000) >= 64000000000000 ? 805 :
(f_strip(p14 - 1028000000000000000, 256000000000000) >= 128000000000000 ? 806 :
(p14 - 1028000000000000000 >= 256000000000000 ? 807 : 0))) :
(rt == 162 ?
(f_strip(f_strip(p14 - 1028000000000000000, 2048000000000000), 1024000000000000) >= 512000000000000 ? 810 :
(f_strip(p14 - 1028000000000000000, 2048000000000000) >= 1024000000000000 ? 811 :
(p14 - 1028000000000000000 >= 2048000000000000 ? 812 : 0))) :
(rt == 163 ?
(f_strip(f_strip(p14 - 1032000000000000000, 4000000000000), 2000000000000) >= 1000000000000 ? 815 :
(f_strip(p14 - 1032000000000000000, 4000000000000) >= 2000000000000 ? 816 :
(p14 - 1032000000000000000 >= 4000000000000 ? 817 : 0))) :
(rt == 164 ?
(f_strip(f_strip(p14 - 1032000000000000000, 32000000000000), 16000000000000) >= 8000000000000 ? 820 :
(f_strip(p14 - 1032000000000000000, 32000000000000) >= 16000000000000 ? 821 :
(p14 - 1032000000000000000 >= 32000000000000 ? 822 : 0))) :
(rt == 165 ?
(f_strip(f_strip(p14 - 1032000000000000000, 256000000000000), 128000000000000) >= 64000000000000 ? 825 :
(f_strip(p14 - 1032000000000000000, 256000000000000) >= 128000000000000 ? 826 :
(p14 - 1032000000000000000 >= 256000000000000 ? 827 : 0))) :
(rt == 166 ?
(f_strip(f_strip(p14 - 1032000000000000000, 2048000000000000), 1024000000000000) >= 512000000000000 ? 830 :
(f_strip(p14 - 1032000000000000000, 2048000000000000) >= 1024000000000000 ? 831 :
(p14 - 1032000000000000000 >= 2048000000000000 ? 832 : 0))) :
(rt == 167 ?
(f_strip(f_strip(p14 - 1036000000000000000, 4000000000000), 2000000000000) >= 1000000000000 ? 835 :
(f_strip(p14 - 1036000000000000000, 4000000000000) >= 2000000000000 ? 836 :
(p14 - 1036000000000000000 >= 4000000000000 ? 837 : 0))) :
(rt == 168 ?
(f_strip(f_strip(p14 - 1036000000000000000, 32000000000000), 16000000000000) >= 8000000000000 ? 840 :
(f_strip(p14 - 1036000000000000000, 32000000000000) >= 16000000000000 ? 841 :
(p14 - 1036000000000000000 >= 32000000000000 ? 842 : 0))) :
(rt == 169 ?
(f_strip(f_strip(p14 - 1036000000000000000, 256000000000000), 128000000000000) >= 64000000000000 ? 845 :
(f_strip(p14 - 1036000000000000000, 256000000000000) >= 128000000000000 ? 846 :
(p14 - 1036000000000000000 >= 256000000000000 ? 847 : 0))) :
(rt == 170 ?
(f_strip(f_strip(p14 - 1036000000000000000, 2048000000000000), 1024000000000000) >= 512000000000000 ? 850 :
(f_strip(p14 - 1036000000000000000, 2048000000000000) >= 1024000000000000 ? 851 :
(p14 - 1036000000000000000 >= 2048000000000000 ? 852 : 0))) :
(rt == 171 ?
(f_strip(f_strip(p14 - 1040000000000000000, 4000000000000), 2000000000000) >= 1000000000000 ? 855 :
(f_strip(p14 - 1040000000000000000, 4000000000000) >= 2000000000000 ? 856 :
(p14 - 1040000000000000000 >= 4000000000000 ? 857 : 0))) :
(rt == 172 ?
(f_strip(f_strip(p14 - 1040000000000000000, 32000000000000), 16000000000000) >= 8000000000000 ? 860 :
(f_strip(p14 - 1040000000000000000, 32000000000000) >= 16000000000000 ? 861 :
(p14 - 1040000000000000000 >= 32000000000000 ? 862 : 0))) :
(rt == 173 ?
(f_strip(f_strip(p14 - 1040000000000000000, 256000000000000), 128000000000000) >= 64000000000000 ? 865 :
(f_strip(p14 - 1040000000000000000, 256000000000000) >= 128000000000000 ? 866 :
(p14 - 1040000000000000000 >= 256000000000000 ? 867 : 0))) :
(rt == 174 ?
(f_strip(f_strip(p14 - 1040000000000000000, 2048000000000000), 1024000000000000) >= 512000000000000 ? 870 :
(f_strip(p14 - 1040000000000000000, 2048000000000000) >= 1024000000000000 ? 871 :
(p14 - 1040000000000000000 >= 2048000000000000 ? 872 : 0))) :
(rt == 175 ?
(f_strip(f_strip(p14 - 1044000000000000000, 4000000000000), 2000000000000) >= 1000000000000 ? 875 :
(f_strip(p14 - 1044000000000000000, 4000000000000) >= 2000000000000 ? 876 :
(p14 - 1044000000000000000 >= 4000000000000 ? 877 : 0))) :
(rt == 176 ?
(f_strip(f_strip(p14 - 1044000000000000000, 32000000000000), 16000000000000) >= 8000000000000 ? 880 :
(f_strip(p14 - 1044000000000000000, 32000000000000) >= 16000000000000 ? 881 :
(p14 - 1044000000000000000 >= 32000000000000 ? 882 : 0))) :
(rt == 177 ?
(f_strip(f_strip(p14 - 1044000000000000000, 256000000000000), 128000000000000) >= 64000000000000 ? 885 :
(f_strip(p14 - 1044000000000000000, 256000000000000) >= 128000000000000 ? 886 :
(p14 - 1044000000000000000 >= 256000000000000 ? 887 : 0))) :
(rt == 178 ?
(f_strip(f_strip(p14 - 1044000000000000000, 2048000000000000), 1024000000000000) >= 512000000000000 ? 890 :
(f_strip(p14 - 1044000000000000000, 2048000000000000) >= 1024000000000000 ? 891 :
(p14 - 1044000000000000000 >= 2048000000000000 ? 892 : 0))) :
(rt == 179 ?
(f_strip(f_strip(p14 - 1048000000000000000, 4000000000000), 2000000000000) >= 1000000000000 ? 895 :
(f_strip(p14 - 1048000000000000000, 4000000000000) >= 2000000000000 ? 896 :
(p14 - 1048000000000000000 >= 4000000000000 ? 897 : 0))) :
(rt == 180 ?
(f_strip(f_strip(p14 - 1048000000000000000, 32000000000000), 16000000000000) >= 8000000000000 ? 900 :
(f_strip(p14 - 1048000000000000000, 32000000000000) >= 16000000000000 ? 901 :
(p14 - 1048000000000000000 >= 32000000000000 ? 902 : 0))) :
(rt == 181 ?
(f_strip(f_strip(p14 - 1048000000000000000, 256000000000000), 128000000000000) >= 64000000000000 ? 905 :
(f_strip(p14 - 1048000000000000000, 256000000000000) >= 128000000000000 ? 906 :
(p14 - 1048000000000000000 >= 256000000000000 ? 907 : 0))) :
(rt == 182 ?
(f_strip(f_strip(p14 - 1048000000000000000, 2048000000000000), 1024000000000000) >= 512000000000000 ? 910 :
(f_strip(p14 - 1048000000000000000, 2048000000000000) >= 1024000000000000 ? 911 :
(p14 - 1048000000000000000 >= 2048000000000000 ? 912 : 0))) :
(rt == 183 ?
(f_strip(f_strip(p14 - 1052000000000000000, 4000000000000), 2000000000000) >= 1000000000000 ? 915 :
(f_strip(p14 - 1052000000000000000, 4000000000000) >= 2000000000000 ? 916 :
(p14 - 1052000000000000000 >= 4000000000000 ? 917 : 0))) :
(rt == 184 ?
(f_strip(f_strip(p14 - 1052000000000000000, 32000000000000), 16000000000000) >= 8000000000000 ? 920 :
(f_strip(p14 - 1052000000000000000, 32000000000000) >= 16000000000000 ? 921 :
(p14 - 1052000000000000000 >= 32000000000000 ? 922 : 0))) :
(rt == 185 ?
(f_strip(f_strip(p14 - 1052000000000000000, 256000000000000), 128000000000000) >= 64000000000000 ? 925 :
(f_strip(p14 - 1052000000000000000, 256000000000000) >= 128000000000000 ? 926 :
(p14 - 1052000000000000000 >= 256000000000000 ? 927 : 0))) :
(rt == 186 ?
(f_strip(f_strip(p14 - 1052000000000000000, 2048000000000000), 1024000000000000) >= 512000000000000 ? 930 :
(f_strip(p14 - 1052000000000000000, 2048000000000000) >= 1024000000000000 ? 931 :
(p14 - 1052000000000000000 >= 2048000000000000 ? 932 : 0))) :
(rt == 187 ?
(f_strip(f_strip(p14 - 1056000000000000000, 4000000000000), 2000000000000) >= 1000000000000 ? 935 :
(f_strip(p14 - 1056000000000000000, 4000000000000) >= 2000000000000 ? 936 :
(p14 - 1056000000000000000 >= 4000000000000 ? 937 : 0))) :
(rt == 188 ?
(f_strip(f_strip(p14 - 1056000000000000000, 32000000000000), 16000000000000) >= 8000000000000 ? 940 :
(f_strip(p14 - 1056000000000000000, 32000000000000) >= 16000000000000 ? 941 :
(p14 - 1056000000000000000 >= 32000000000000 ? 942 : 0))) :
(rt == 189 ?
(f_strip(f_strip(p14 - 1056000000000000000, 256000000000000), 128000000000000) >= 64000000000000 ? 945 :
(f_strip(p14 - 1056000000000000000, 256000000000000) >= 128000000000000 ? 946 :
(p14 - 1056000000000000000 >= 256000000000000 ? 947 : 0))) :
(rt == 190 ?
(f_strip(f_strip(p14 - 1056000000000000000, 2048000000000000), 1024000000000000) >= 512000000000000 ? 950 :
(f_strip(p14 - 1056000000000000000, 2048000000000000) >= 1024000000000000 ? 951 :
(p14 - 1056000000000000000 >= 2048000000000000 ? 952 : 0))) :
(rt == 191 ?
(f_strip(f_strip(p14 - 1060000000000000000, 4000000000000), 2000000000000) >= 1000000000000 ? 955 :
(f_strip(p14 - 1060000000000000000, 4000000000000) >= 2000000000000 ? 956 :
(p14 - 1060000000000000000 >= 4000000000000 ? 957 : 0))) :
(rt == 192 ?
(f_strip(f_strip(p14 - 1060000000000000000, 32000000000000), 16000000000000) >= 8000000000000 ? 960 :
(f_strip(p14 - 1060000000000000000, 32000000000000) >= 16000000000000 ? 961 :
(p14 - 1060000000000000000 >= 32000000000000 ? 962 : 0))) :
(rt == 193 ?
(f_strip(f_strip(p14 - 1060000000000000000, 256000000000000), 128000000000000) >= 64000000000000 ? 965 :
(f_strip(p14 - 1060000000000000000, 256000000000000) >= 128000000000000 ? 966 :
(p14 - 1060000000000000000 >= 256000000000000 ? 967 : 0))) :
(rt == 194 ?
(f_strip(f_strip(p14 - 1060000000000000000, 2048000000000000), 1024000000000000) >= 512000000000000 ? 970 :
(f_strip(p14 - 1060000000000000000, 2048000000000000) >= 1024000000000000 ? 971 :
(p14 - 1060000000000000000 >= 2048000000000000 ? 972 : 0))) :
(rt == 195 ?
(f_strip(f_strip(p14 - 1064000000000000000, 4000000000000), 2000000000000) >= 1000000000000 ? 975 :
(f_strip(p14 - 1064000000000000000, 4000000000000) >= 2000000000000 ? 976 :
(p14 - 1064000000000000000 >= 4000000000000 ? 977 : 0))) :
(rt == 196 ?
(f_strip(f_strip(p14 - 1064000000000000000, 32000000000000), 16000000000000) >= 8000000000000 ? 980 :
(f_strip(p14 - 1064000000000000000, 32000000000000) >= 16000000000000 ? 981 :
(p14 - 1064000000000000000 >= 32000000000000 ? 982 : 0))) :
(rt == 197 ?
(f_strip(f_strip(p14 - 1064000000000000000, 256000000000000), 128000000000000) >= 64000000000000 ? 985 :
(f_strip(p14 - 1064000000000000000, 256000000000000) >= 128000000000000 ? 986 :
(p14 - 1064000000000000000 >= 256000000000000 ? 987 : 0))) :
(rt == 198 ?
(f_strip(f_strip(p14 - 1064000000000000000, 2048000000000000), 1024000000000000) >= 512000000000000 ? 990 :
(f_strip(p14 - 1064000000000000000, 2048000000000000) >= 1024000000000000 ? 991 :
(p14 - 1064000000000000000 >= 2048000000000000 ? 992 : 0))) :
(rt == 199 ?
(f_strip(f_strip(p14 - 1068000000000000000, 4000000000000), 2000000000000) >= 1000000000000 ? 995 :
(f_strip(p14 - 1068000000000000000, 4000000000000) >= 2000000000000 ? 996 :
(p14 - 1068000000000000000 >= 4000000000000 ? 997 : 0))) :
(rt == 200 ?
(f_strip(f_strip(p14 - 1068000000000000000, 32000000000000), 16000000000000) >= 8000000000000 ? 1000 :
(f_strip(p14 - 1068000000000000000, 32000000000000) >= 16000000000000 ? 1001 :
(p14 - 1068000000000000000 >= 32000000000000 ? 1002 : 0))) :
(rt == 201 ?
(f_strip(f_strip(p14 - 1068000000000000000, 256000000000000), 128000000000000) >= 64000000000000 ? 1005 :
(f_strip(p14 - 1068000000000000000, 256000000000000) >= 128000000000000 ? 1006 :
(p14 - 1068000000000000000 >= 256000000000000 ? 1007 : 0))) :
(rt == 202 ?
(f_strip(f_strip(p14 - 1068000000000000000, 2048000000000000), 1024000000000000) >= 512000000000000 ? 1010 :
(f_strip(p14 - 1068000000000000000, 2048000000000000) >= 1024000000000000 ? 1011 :
(p14 - 1068000000000000000 >= 2048000000000000 ? 1012 : 0))) :
(rt == 203 ?
(f_strip(f_strip(p14 - 1072000000000000000, 4000000000000), 2000000000000) >= 1000000000000 ? 1015 :
(f_strip(p14 - 1072000000000000000, 4000000000000) >= 2000000000000 ? 1016 :
(p14 - 1072000000000000000 >= 4000000000000 ? 1017 : 0))) :
(rt == 204 ?
(f_strip(f_strip(p14 - 1072000000000000000, 32000000000000), 16000000000000) >= 8000000000000 ? 1020 :
(f_strip(p14 - 1072000000000000000, 32000000000000) >= 16000000000000 ? 1021 :
(p14 - 1072000000000000000 >= 32000000000000 ? 1022 : 0))) :
(rt == 205 ?
(f_strip(f_strip(p14 - 1072000000000000000, 256000000000000), 128000000000000) >= 64000000000000 ? 1025 :
(f_strip(p14 - 1072000000000000000, 256000000000000) >= 128000000000000 ? 1026 :
(p14 - 1072000000000000000 >= 256000000000000 ? 1027 : 0))) :
(rt == 206 ?
(f_strip(f_strip(p14 - 1072000000000000000, 2048000000000000), 1024000000000000) >= 512000000000000 ? 1030 :
(f_strip(p14 - 1072000000000000000, 2048000000000000) >= 1024000000000000 ? 1031 :
(p14 - 1072000000000000000 >= 2048000000000000 ? 1032 : 0))) :
(rt == 207 ?
(f_strip(f_strip(p14 - 1076000000000000000, 4000000000000), 2000000000000) >= 1000000000000 ? 1035 :
(f_strip(p14 - 1076000000000000000, 4000000000000) >= 2000000000000 ? 1036 :
(p14 - 1076000000000000000 >= 4000000000000 ? 1037 : 0))) :
(rt == 208 ?
(f_strip(f_strip(p14 - 1076000000000000000, 32000000000000), 16000000000000) >= 8000000000000 ? 1040 :
(f_strip(p14 - 1076000000000000000, 32000000000000) >= 16000000000000 ? 1041 :
(p14 - 1076000000000000000 >= 32000000000000 ? 1042 : 0))) :
(rt == 209 ?
(f_strip(f_strip(p14 - 1076000000000000000, 256000000000000), 128000000000000) >= 64000000000000 ? 1045 :
(f_strip(p14 - 1076000000000000000, 256000000000000) >= 128000000000000 ? 1046 :
(p14 - 1076000000000000000 >= 256000000000000 ? 1047 : 0))) :
(rt == 210 ?
(f_strip(f_strip(p14 - 1076000000000000000, 2048000000000000), 1024000000000000) >= 512000000000000 ? 1050 :
(f_strip(p14 - 1076000000000000000, 2048000000000000) >= 1024000000000000 ? 1051 :
(p14 - 1076000000000000000 >= 2048000000000000 ? 1052 : 0))) :
(rt == 211 ?
(f_strip(f_strip(p14 - 1080000000000000000, 4000000000000), 2000000000000) >= 1000000000000 ? 1055 :
(f_strip(p14 - 1080000000000000000, 4000000000000) >= 2000000000000 ? 1056 :
(p14 - 1080000000000000000 >= 4000000000000 ? 1057 : 0))) :
(rt == 212 ?
(f_strip(f_strip(p14 - 1080000000000000000, 32000000000000), 16000000000000) >= 8000000000000 ? 1060 :
(f_strip(p14 - 1080000000000000000, 32000000000000) >= 16000000000000 ? 1061 :
(p14 - 1080000000000000000 >= 32000000000000 ? 1062 : 0))) :
(rt == 213 ?
(f_strip(f_strip(p14 - 1080000000000000000, 256000000000000), 128000000000000) >= 64000000000000 ? 1065 :
(f_strip(p14 - 1080000000000000000, 256000000000000) >= 128000000000000 ? 1066 :
(p14 - 1080000000000000000 >= 256000000000000 ? 1067 : 0))) :
(rt == 214 ?
(f_strip(f_strip(p14 - 1080000000000000000, 2048000000000000), 1024000000000000) >= 512000000000000 ? 1070 :
(f_strip(p14 - 1080000000000000000, 2048000000000000) >= 1024000000000000 ? 1071 :
(p14 - 1080000000000000000 >= 2048000000000000 ? 1072 : 0))) :
(rt == 215 ?
(f_strip(f_strip(p14 - 1084000000000000000, 4000000000000), 2000000000000) >= 1000000000000 ? 1075 :
(f_strip(p14 - 1084000000000000000, 4000000000000) >= 2000000000000 ? 1076 :
(p14 - 1084000000000000000 >= 4000000000000 ? 1077 : 0))) :
(rt == 216 ?
(f_strip(f_strip(p14 - 1084000000000000000, 32000000000000), 16000000000000) >= 8000000000000 ? 1080 :
(f_strip(p14 - 1084000000000000000, 32000000000000) >= 16000000000000 ? 1081 :
(p14 - 1084000000000000000 >= 32000000000000 ? 1082 : 0))) :
(rt == 217 ?
(f_strip(f_strip(p14 - 1084000000000000000, 256000000000000), 128000000000000) >= 64000000000000 ? 1085 :
(f_strip(p14 - 1084000000000000000, 256000000000000) >= 128000000000000 ? 1086 :
(p14 - 1084000000000000000 >= 256000000000000 ? 1087 : 0))) :
(rt == 218 ?
(f_strip(f_strip(p14 - 1084000000000000000, 2048000000000000), 1024000000000000) >= 512000000000000 ? 1090 :
(f_strip(p14 - 1084000000000000000, 2048000000000000) >= 1024000000000000 ? 1091 :
(p14 - 1084000000000000000 >= 2048000000000000 ? 1092 : 0))) :
(rt == 219 ?
(f_strip(f_strip(p14 - 1088000000000000000, 4000000000000), 2000000000000) >= 1000000000000 ? 1095 :
(f_strip(p14 - 1088000000000000000, 4000000000000) >= 2000000000000 ? 1096 :
(p14 - 1088000000000000000 >= 4000000000000 ? 1097 : 0))) :
(rt == 220 ?
(f_strip(f_strip(p14 - 1088000000000000000, 32000000000000), 16000000000000) >= 8000000000000 ? 1100 :
(f_strip(p14 - 1088000000000000000, 32000000000000) >= 16000000000000 ? 1101 :
(p14 - 1088000000000000000 >= 32000000000000 ? 1102 : 0))) :
(rt == 221 ?
(f_strip(f_strip(p14 - 1088000000000000000, 256000000000000), 128000000000000) >= 64000000000000 ? 1105 :
(f_strip(p14 - 1088000000000000000, 256000000000000) >= 128000000000000 ? 1106 :
(p14 - 1088000000000000000 >= 256000000000000 ? 1107 : 0))) :
(rt == 222 ?
(f_strip(f_strip(p14 - 1088000000000000000, 2048000000000000), 1024000000000000) >= 512000000000000 ? 1110 :
(f_strip(p14 - 1088000000000000000, 2048000000000000) >= 1024000000000000 ? 1111 :
(p14 - 1088000000000000000 >= 2048000000000000 ? 1112 : 0))) :
(rt == 223 ?
(f_strip(f_strip(p14 - 1092000000000000000, 4000000000000), 2000000000000) >= 1000000000000 ? 1115 :
(f_strip(p14 - 1092000000000000000, 4000000000000) >= 2000000000000 ? 1116 :
(p14 - 1092000000000000000 >= 4000000000000 ? 1117 : 0))) :
(rt == 224 ?
(f_strip(f_strip(p14 - 1092000000000000000, 32000000000000), 16000000000000) >= 8000000000000 ? 1120 :
(f_strip(p14 - 1092000000000000000, 32000000000000) >= 16000000000000 ? 1121 :
(p14 - 1092000000000000000 >= 32000000000000 ? 1122 : 0))) :
(rt == 225 ?
(f_strip(f_strip(p14 - 1092000000000000000, 256000000000000), 128000000000000) >= 64000000000000 ? 1125 :
(f_strip(p14 - 1092000000000000000, 256000000000000) >= 128000000000000 ? 1126 :
(p14 - 1092000000000000000 >= 256000000000000 ? 1127 : 0))) :
(rt == 226 ?
(f_strip(f_strip(p14 - 1092000000000000000, 2048000000000000), 1024000000000000) >= 512000000000000 ? 1130 :
(f_strip(p14 - 1092000000000000000, 2048000000000000) >= 1024000000000000 ? 1131 :
(p14 - 1092000000000000000 >= 2048000000000000 ? 1132 : 0))) :
(rt == 227 ?
(f_strip(f_strip(p14 - 1096000000000000000, 4000000000000), 2000000000000) >= 1000000000000 ? 1135 :
(f_strip(p14 - 1096000000000000000, 4000000000000) >= 2000000000000 ? 1136 :
(p14 - 1096000000000000000 >= 4000000000000 ? 1137 : 0))) :
(rt == 228 ?
(f_strip(f_strip(p14 - 1096000000000000000, 32000000000000), 16000000000000) >= 8000000000000 ? 1140 :
(f_strip(p14 - 1096000000000000000, 32000000000000) >= 16000000000000 ? 1141 :
(p14 - 1096000000000000000 >= 32000000000000 ? 1142 : 0))) :
(rt == 229 ?
(f_strip(f_strip(p14 - 1096000000000000000, 256000000000000), 128000000000000) >= 64000000000000 ? 1145 :
(f_strip(p14 - 1096000000000000000, 256000000000000) >= 128000000000000 ? 1146 :
(p14 - 1096000000000000000 >= 256000000000000 ? 1147 : 0))) :
(rt == 230 ?
(f_strip(f_strip(p14 - 1096000000000000000, 2048000000000000), 1024000000000000) >= 512000000000000 ? 1150 :
(f_strip(p14 - 1096000000000000000, 2048000000000000) >= 1024000000000000 ? 1151 :
(p14 - 1096000000000000000 >= 2048000000000000 ? 1152 : 0))) :
(rt == 231 ?
(f_strip(f_strip(p14 - 1100000000000000000, 4000000000000), 2000000000000) >= 1000000000000 ? 1155 :
(f_strip(p14 - 1100000000000000000, 4000000000000) >= 2000000000000 ? 1156 :
(p14 - 1100000000000000000 >= 4000000000000 ? 1157 : 0))) :
(rt == 232 ?
(f_strip(f_strip(p14 - 1100000000000000000, 32000000000000), 16000000000000) >= 8000000000000 ? 1160 :
(f_strip(p14 - 1100000000000000000, 32000000000000) >= 16000000000000 ? 1161 :
(p14 - 1100000000000000000 >= 32000000000000 ? 1162 : 0))) :
(rt == 233 ?
(f_strip(f_strip(p14 - 1100000000000000000, 256000000000000), 128000000000000) >= 64000000000000 ? 1165 :
(f_strip(p14 - 1100000000000000000, 256000000000000) >= 128000000000000 ? 1166 :
(p14 - 1100000000000000000 >= 256000000000000 ? 1167 : 0))) :
(rt == 234 ?
(f_strip(f_strip(p14 - 1100000000000000000, 2048000000000000), 1024000000000000) >= 512000000000000 ? 1170 :
(f_strip(p14 - 1100000000000000000, 2048000000000000) >= 1024000000000000 ? 1171 :
(p14 - 1100000000000000000 >= 2048000000000000 ? 1172 : 0))) :
(rt == 235 ?
(f_strip(f_strip(p14 - 1104000000000000000, 4000000000000), 2000000000000) >= 1000000000000 ? 1175 :
(f_strip(p14 - 1104000000000000000, 4000000000000) >= 2000000000000 ? 1176 :
(p14 - 1104000000000000000 >= 4000000000000 ? 1177 : 0))) :
(rt == 236 ?
(f_strip(f_strip(p14 - 1104000000000000000, 32000000000000), 16000000000000) >= 8000000000000 ? 1180 :
(f_strip(p14 - 1104000000000000000, 32000000000000) >= 16000000000000 ? 1181 :
(p14 - 1104000000000000000 >= 32000000000000 ? 1182 : 0))) :
(rt == 237 ?
(f_strip(f_strip(p14 - 1104000000000000000, 256000000000000), 128000000000000) >= 64000000000000 ? 1185 :
(f_strip(p14 - 1104000000000000000, 256000000000000) >= 128000000000000 ? 1186 :
(p14 - 1104000000000000000 >= 256000000000000 ? 1187 : 0))) :
(rt == 238 ?
(f_strip(f_strip(p14 - 1104000000000000000, 2048000000000000), 1024000000000000) >= 512000000000000 ? 1190 :
(f_strip(p14 - 1104000000000000000, 2048000000000000) >= 1024000000000000 ? 1191 :
(p14 - 1104000000000000000 >= 2048000000000000 ? 1192 : 0))) :
(rt == 239 ?
(f_strip(f_strip(p14 - 1108000000000000000, 4000000000000), 2000000000000) >= 1000000000000 ? 1195 :
(f_strip(p14 - 1108000000000000000, 4000000000000) >= 2000000000000 ? 1196 :
(p14 - 1108000000000000000 >= 4000000000000 ? 1197 : 0))) :
(rt == 240 ?
(f_strip(f_strip(p14 - 1108000000000000000, 32000000000000), 16000000000000) >= 8000000000000 ? 1200 :
(f_strip(p14 - 1108000000000000000, 32000000000000) >= 16000000000000 ? 1201 :
(p14 - 1108000000000000000 >= 32000000000000 ? 1202 : 0))) :
(rt == 241 && p14 >= 1108000000000000000 ?
(f_strip(f_strip(p14 - 1108000000000000000, 256000000000000), 128000000000000) >= 64000000000000 ? 1205 :
(f_strip(p14 - 1108000000000000000, 256000000000000) >= 128000000000000 ? 1206 :
(p14 - 1108000000000000000 >= 256000000000000 ? 1207 : 0))) :
(rt == 242 && p14 >= 1108000000000000000 ?
(f_strip(f_strip(p14 - 1108000000000000000, 2048000000000000), 1024000000000000) >= 512000000000000 ? 1210 :
(f_strip(p14 - 1108000000000000000, 2048000000000000) >= 1024000000000000 ? 1211 :
(p14 - 1108000000000000000 >= 2048000000000000 ? 1212 : 0))) :
(rt == 243 && p14 >= 1112000000000000000 ?
(f_strip(f_strip(p14 - 1112000000000000000, 4000000000000), 2000000000000) >= 1000000000000 ? 1215 :
(f_strip(p14 - 1112000000000000000, 4000000000000) >= 2000000000000 ? 1216 :
(p14 - 1112000000000000000 >= 4000000000000 ? 1217 : 0))) :
(rt == 244 && p14 >= 1112000000000000000 ?
(f_strip(f_strip(p14 - 1112000000000000000, 32000000000000), 16000000000000) >= 8000000000000 ? 1220 :
(f_strip(p14 - 1112000000000000000, 32000000000000) >= 16000000000000 ? 1221 :
(p14 - 1112000000000000000 >= 32000000000000 ? 1222 : 0))) :
(rt == 245 && p14 >= 1112000000000000000 ?
(f_strip(f_strip(p14 - 1112000000000000000, 256000000000000), 128000000000000) >= 64000000000000 ? 1225 :
(f_strip(p14 - 1112000000000000000, 256000000000000) >= 128000000000000 ? 1226 :
(p14 - 1112000000000000000 >= 256000000000000 ? 1227 : 0))) :
(rt == 246 && p14 >= 1112000000000000000 ?
(f_strip(f_strip(p14 - 1112000000000000000, 2048000000000000), 1024000000000000) >= 512000000000000 ? 1230 :
(f_strip(p14 - 1112000000000000000, 2048000000000000) >= 1024000000000000 ? 1231 :
(p14 - 1112000000000000000 >= 2048000000000000 ? 1232 : 0))) :
(rt == 247 && p14 >= 1116000000000000000 ?
(f_strip(f_strip(p14 - 1116000000000000000, 4000000000000), 2000000000000) >= 1000000000000 ? 1235 :
(f_strip(p14 - 1116000000000000000, 4000000000000) >= 2000000000000 ? 1236 :
(p14 - 1116000000000000000 >= 4000000000000 ? 1237 : 0))) :
(rt == 248 && p14 >= 1116000000000000000 ?
(f_strip(f_strip(p14 - 1116000000000000000, 32000000000000), 16000000000000) >= 8000000000000 ? 1240 :
(f_strip(p14 - 1116000000000000000, 32000000000000) >= 16000000000000 ? 1241 :
(p14 - 1116000000000000000 >= 32000000000000 ? 1242 : 0))) :
(rt == 249 && p14 >= 1116000000000000000 ?
(f_strip(f_strip(p14 - 1116000000000000000, 256000000000000), 128000000000000) >= 64000000000000 ? 1245 :
(f_strip(p14 - 1116000000000000000, 256000000000000) >= 128000000000000 ? 1246 :
(p14 - 1116000000000000000 >= 256000000000000 ? 1247 : 0))) :
(rt == 250 && p14 >= 1116000000000000000 ?
(f_strip(f_strip(p14 - 1116000000000000000, 2048000000000000), 1024000000000000) >= 512000000000000 ? 1250 :
(f_strip(p14 - 1116000000000000000, 2048000000000000) >= 1024000000000000 ? 1251 :
(p14 - 1116000000000000000 >= 2048000000000000 ? 1252 : 0))) :
(rt == 251 && p14 >= 1120000000000000000 ?
(f_strip(f_strip(p14 - 1120000000000000000, 4000000000000), 2000000000000) >= 1000000000000 ? 1255 :
(f_strip(p14 - 1120000000000000000, 4000000000000) >= 2000000000000 ? 1256 :
(p14 - 1120000000000000000 >= 4000000000000 ? 1257 : 0))) :
(rt == 252 && p14 >= 1120000000000000000 ?
(f_strip(f_strip(p14 - 1120000000000000000, 32000000000000), 16000000000000) >= 8000000000000 ? 1260 :
(f_strip(p14 - 1120000000000000000, 32000000000000) >= 16000000000000 ? 1261 :
(p14 - 1120000000000000000 >= 32000000000000 ? 1262 : 0))) :
(rt == 253 && p14 >= 1120000000000000000 ?
(f_strip(f_strip(p14 - 1120000000000000000, 256000000000000), 128000000000000) >= 64000000000000 ? 1265 :
(f_strip(p14 - 1120000000000000000, 256000000000000) >= 128000000000000 ? 1266 :
(p14 - 1120000000000000000 >= 256000000000000 ? 1267 : 0))) :
(rt == 254 && p14 >= 1120000000000000000 ?
(f_strip(f_strip(p14 - 1120000000000000000, 2048000000000000), 1024000000000000) >= 512000000000000 ? 1270 :
(f_strip(p14 - 1120000000000000000, 2048000000000000) >= 1024000000000000 ? 1271 :
(p14 - 1120000000000000000 >= 2048000000000000 ? 1272 : 0))) :
(rt == 255 && p14 >= 1124000000000000000 ?
(f_strip(f_strip(p14 - 1124000000000000000, 4000000000000), 2000000000000) >= 1000000000000 ? 1275 :
(f_strip(p14 - 1124000000000000000, 4000000000000) >= 2000000000000 ? 1276 :
(p14 - 1124000000000000000 >= 4000000000000 ? 1277 : 0))) :
(rt == 256 && p14 >= 1124000000000000000 ?
(f_strip(f_strip(p14 - 1124000000000000000, 32000000000000), 16000000000000) >= 8000000000000 ? 1280 :
(f_strip(p14 - 1124000000000000000, 32000000000000) >= 16000000000000 ? 1281 :
(p14 - 1124000000000000000 >= 32000000000000 ? 1282 : 0))) :
(rt == 257 && p14 >= 1124000000000000000 ?
(f_strip(f_strip(p14 - 1124000000000000000, 256000000000000), 128000000000000) >= 64000000000000 ? 1285 :
(f_strip(p14 - 1124000000000000000, 256000000000000) >= 128000000000000 ? 1286 :
(p14 - 1124000000000000000 >= 256000000000000 ? 1287 : 0))) :
(rt == 258 && p14 >= 1124000000000000000 ?
(f_strip(f_strip(p14 - 1124000000000000000, 2048000000000000), 1024000000000000) >= 512000000000000 ? 1290 :
(f_strip(p14 - 1124000000000000000, 2048000000000000) >= 1024000000000000 ? 1291 :
(p14 - 1124000000000000000 >= 2048000000000000 ? 1292 : 0))) :
(rt == 259 && p14 >= 1128000000000000000 ?
(f_strip(f_strip(p14 - 1128000000000000000, 4000000000000), 2000000000000) >= 1000000000000 ? 1295 :
(f_strip(p14 - 1128000000000000000, 4000000000000) >= 2000000000000 ? 1296 :
(p14 - 1128000000000000000 >= 4000000000000 ? 1297 : 0))) :
(rt == 260 && p14 >= 1128000000000000000 ?
(f_strip(f_strip(p14 - 1128000000000000000, 32000000000000), 16000000000000) >= 8000000000000 ? 1300 :
(f_strip(p14 - 1128000000000000000, 32000000000000) >= 16000000000000 ? 1301 :
(p14 - 1128000000000000000 >= 32000000000000 ? 1302 : 0))) :
(rt == 261 && p14 >= 1128000000000000000 ?
(f_strip(f_strip(p14 - 1128000000000000000, 256000000000000), 128000000000000) >= 64000000000000 ? 1305 :
(f_strip(p14 - 1128000000000000000, 256000000000000) >= 128000000000000 ? 1306 :
(p14 - 1128000000000000000 >= 256000000000000 ? 1307 : 0))) :
(rt == 262 && p14 >= 1128000000000000000 ?
(f_strip(f_strip(p14 - 1128000000000000000, 2048000000000000), 1024000000000000) >= 512000000000000 ? 1310 :
(f_strip(p14 - 1128000000000000000, 2048000000000000) >= 1024000000000000 ? 1311 :
(p14 - 1128000000000000000 >= 2048000000000000 ? 1312 : 0))) :
(rt == 263 && p14 >= 1132000000000000000 ?
(f_strip(f_strip(p14 - 1132000000000000000, 4000000000000), 2000000000000) >= 1000000000000 ? 1315 :
(f_strip(p14 - 1132000000000000000, 4000000000000) >= 2000000000000 ? 1316 :
(p14 - 1132000000000000000 >= 4000000000000 ? 1317 : 0))) : 0)))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))));
fn proto183_check(rt:int, st:int, pf:int, ef:int, anc:int, seq:int, p7:int, p8:int, p9:int, p10:int) -> int =
(st >= 145 && st <= 433 && (rt < 147 || rt > 435 || st < rt - 2)) ? st * 5 + 13 :
(rt >= 147 && rt <= 435 ?
(st != rt - 2 || pf != 0 || ef != 0 || anc < 1 || seq <= 0 ? (rt - 2) * 5 + 13 :
(rent_amount_and_epochs_bad(31, p7, p8, p9, p10) == 1 ? (rt - 2) * 5 + 14 : 0)) : 0);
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
