import std/math
fn f_hi3(x:int, s:int, c1:int, c2:int, c3:int) -> int =
  let d = x / s in
  x < 0 ? 0 : (x >= s * 7 ? c1 : ((d & 1) != 0 ? c1 : ((d & 2) != 0 ? c2 : ((d & 4) != 0 ? c3 : 0))));

fn proto_chk_tpl(rt_e:int, c1:int, d:int, rt:int, st:int, pf:int, ef:int, anc:int, seq:int, p7:int, p8:int, p9:int, p10:int) -> int =
  rt == rt_e ? (st != rt_e - 2 || pf != 0 || ef != 0 || anc < 1 || seq <= 0 ? c1 : (rent_amount_and_epochs_bad(d, p7, p8, p9, p10) == 1 ? c1 + 1 : 0)) : (st == rt_e - 2 ? c1 : 0);

fn proto_fhi_tpl(rt_e:int, base:int, s:int, c1:int, rt:int, p14:int) -> int =
  rt != rt_e || p14 < base ? 0 : f_hi3(p14 - base, s, c1, c1 + 1, c1 + 2);

fn f_strip(x:int, bit:int) -> int =
x >= bit ? x - bit : x;
fn f_has(x:int, bit:int) -> int =
x >= bit ? 1 : 0;
fn rem_after_4611686018427387904(x:int) -> int = x >= 0 ? x & 4611686018427387903 : x;
fn rem_after_2305843009213693952(x:int) -> int = x >= 0 ? x & 2305843009213693951 : x;
fn rem_after_1152921504606846976(x:int) -> int = x >= 0 ? x & 1152921504606846975 : x;
fn rem_after_576460752303423488(x:int) -> int = x >= 0 ? x & 576460752303423487 : x;
fn rem_after_288230376151711744(x:int) -> int = x >= 0 ? x & 288230376151711743 : x;
fn rem_after_144115188075855872(x:int) -> int = x >= 0 ? x & 144115188075855871 : x;
fn rem_after_72057594037927936(x:int) -> int = x >= 0 ? x & 72057594037927935 : x;
fn rem_after_36028797018963968(x:int) -> int = x >= 0 ? x & 36028797018963967 : x;
fn rem_after_18014398509481984(x:int) -> int = x >= 0 ? x & 18014398509481983 : x;
fn rem_after_9007199254740992(x:int) -> int = x >= 0 ? x & 9007199254740991 : x;
fn rem_after_4503599627370496(x:int) -> int = x >= 0 ? x & 4503599627370495 : x;
fn rem_after_2251799813685248(x:int) -> int = x >= 0 ? x & 2251799813685247 : x;
fn rem_after_1125899906842624(x:int) -> int = x >= 0 ? x & 1125899906842623 : x;
fn rem_after_562949953421312(x:int) -> int = x >= 0 ? x & 562949953421311 : x;
fn rem_after_281474976710656(x:int) -> int = x >= 0 ? x & 281474976710655 : x;
fn rem_after_140737488355328(x:int) -> int = x >= 0 ? x & 140737488355327 : x;
fn rem_after_70368744177664(x:int) -> int = x >= 0 ? x & 70368744177663 : x;
fn rem_after_35184372088832(x:int) -> int = x >= 0 ? x & 35184372088831 : x;
fn rem_after_17592186044416(x:int) -> int = x >= 0 ? x & 17592186044415 : x;
fn rem_after_8796093022208(x:int) -> int = x >= 0 ? x & 8796093022207 : x;
fn rem_after_4398046511104(x:int) -> int = x >= 0 ? x & 4398046511103 : x;
fn rem_after_2199023255552(x:int) -> int = x >= 0 ? x & 2199023255551 : x;
fn rem_after_1099511627776(x:int) -> int = x >= 0 ? x & 1099511627775 : x;
fn rem_after_549755813888(x:int) -> int = x >= 0 ? x & 549755813887 : x;
fn rem_after_274877906944(x:int) -> int = x >= 0 ? x & 274877906943 : x;
fn rem_after_137438953472(x:int) -> int = x >= 0 ? x & 137438953471 : x;
fn rem_after_68719476736(x:int) -> int = x >= 0 ? x & 68719476735 : x;
fn rem_after_34359738368(x:int) -> int = x >= 0 ? x & 34359738367 : x;
fn rem_after_17179869184(x:int) -> int = x >= 0 ? x & 17179869183 : x;
fn rem_after_8589934592(x:int) -> int = x >= 0 ? x & 8589934591 : x;
fn rem_after_4294967296(x:int) -> int = x >= 0 ? x & 4294967295 : x;
fn rem_after_2147483648(x:int) -> int = x >= 0 ? x & 2147483647 : x;
fn rem_after_1073741824(x:int) -> int = x >= 0 ? x & 1073741823 : x;
fn rem_after_536870912(x:int) -> int = x >= 0 ? x & 536870911 : x;
fn rem_after_268435456(x:int) -> int = x >= 0 ? x & 268435455 : x;
fn rem_after_134217728(x:int) -> int = x >= 0 ? x & 134217727 : x;
fn rem_after_67108864(x:int) -> int = x >= 0 ? x & 67108863 : x;
fn rem_after_33554432(x:int) -> int = x >= 0 ? x & 33554431 : x;
fn rem_after_16777216(x:int) -> int = x >= 0 ? x & 16777215 : x;
fn rem_after_8388608(x:int) -> int = x >= 0 ? x & 8388607 : x;
fn rem_after_4194304(x:int) -> int = x >= 0 ? x & 4194303 : x;
fn rem_after_2097152(x:int) -> int = x >= 0 ? x & 2097151 : x;
fn rem_after_1048576(x:int) -> int = x >= 0 ? x & 1048575 : x;
fn rem_after_524288(x:int) -> int = x >= 0 ? x & 524287 : x;
fn rem_after_262144(x:int) -> int = x >= 0 ? x & 262143 : x;
fn rem_after_131072(x:int) -> int = x >= 0 ? x & 131071 : x;
fn rem_after_65536(x:int) -> int = x >= 0 ? x & 65535 : x;
fn rem_after_32768(x:int) -> int = x >= 0 ? x & 32767 : x;
fn rem_after_16384(x:int) -> int = x >= 0 ? x & 16383 : x;
fn rem_after_8192(x:int) -> int = x >= 0 ? x & 8191 : x;
fn rem_after_4096(x:int) -> int = x >= 0 ? x & 4095 : x;
fn rem_after_2048(x:int) -> int = x >= 0 ? x & 2047 : x;
fn rem_after_1024(x:int) -> int = x >= 0 ? x & 1023 : x;
fn rem_after_512(x:int) -> int = x >= 0 ? x & 511 : x;
fn rem_after_256(x:int) -> int = x >= 0 ? x & 255 : x;
fn rem_after_128(x:int) -> int = x >= 0 ? x & 127 : x;
fn rem_after_64(x:int) -> int = x >= 0 ? x & 63 : x;
fn rem_after_32(x:int) -> int = x >= 0 ? x & 31 : x;
fn rem_after_16(x:int) -> int = x >= 0 ? x & 15 : x;
fn rem_after_8(x:int) -> int = x >= 0 ? x & 7 : x;
fn rem_after_4(x:int) -> int = x >= 0 ? x & 3 : x;
fn rem_after_2(x:int) -> int = x >= 0 ? x & 1 : x;
fn flag_live_repo(f:int) -> int = f >= 0 ? f & 1 : 0;
fn flag_sha256_bad(f:int) -> int = f >= 0 ? (f >> 1) & 1 : 0;
fn flag_prev_hash_bad(f:int) -> int = f >= 0 ? (f >> 2) & 1 : 0;
fn flag_dup_key(f:int) -> int = f >= 0 ? (f >> 3) & 1 : 0;
fn flag_equivoc(f:int) -> int = f >= 0 ? (f >> 4) & 1 : 0;
fn flag_missing_parent(f:int) -> int = f >= 0 ? (f >> 5) & 1 : 0;
fn flag_dag_cycle(f:int) -> int = f >= 0 ? (f >> 6) & 1 : 0;
fn flag_merge_head_bad(f:int) -> int = f >= 0 ? (f >> 7) & 1 : 0;
fn flag_max_depth_zero(f:int) -> int = f >= 0 ? (f >> 8) & 1 : 0;
fn flag_epoch_fork(f:int) -> int = f >= 0 ? (f >> 9) & 1 : 0;
fn flag_quorum_sig_bad(f:int) -> int = f >= 0 ? (f >> 10) & 1 : 0;
fn flag_anchor_root_bad(f:int) -> int = f >= 0 ? (f >> 11) & 1 : 0;
fn flag_double_sign(f:int) -> int = f >= 0 ? (f >> 12) & 1 : 0;
fn flag_slash_evidence_bad(f:int) -> int = f >= 0 ? (f >> 13) & 1 : 0;
fn flag_epoch_rollback(f:int) -> int = f >= 0 ? (f >> 14) & 1 : 0;
fn flag_deleg_cap_exceeded(f:int) -> int = f >= 0 ? (f >> 15) & 1 : 0;
fn flag_unbond_window_bad(f:int) -> int = f >= 0 ? (f >> 16) & 1 : 0;
fn flag_validator_jailed(f:int) -> int = f >= 0 ? (f >> 17) & 1 : 0;
fn flag_finality_cert_bad(f:int) -> int = f >= 0 ? (f >> 18) & 1 : 0;
fn flag_agg_sig_mismatch(f:int) -> int = f >= 0 ? (f >> 19) & 1 : 0;
fn flag_cross_epoch_reorg(f:int) -> int = f >= 0 ? (f >> 20) & 1 : 0;
fn flag_gov_quorum_missed(f:int) -> int = f >= 0 ? (f >> 21) & 1 : 0;
fn flag_gov_timelock_short(f:int) -> int = f >= 0 ? (f >> 22) & 1 : 0;
fn flag_gov_veto_triggered(f:int) -> int = f >= 0 ? (f >> 23) & 1 : 0;
fn flag_relay_proof_stale(f:int) -> int = f >= 0 ? (f >> 24) & 1 : 0;
fn flag_relay_channel_closed(f:int) -> int = f >= 0 ? (f >> 25) & 1 : 0;
fn flag_relay_replay_detected(f:int) -> int = f >= 0 ? (f >> 26) & 1 : 0;
fn flag_snapshot_root_bad(f:int) -> int = f >= 0 ? (f >> 27) & 1 : 0;
fn flag_snapshot_chunk_miss(f:int) -> int = f >= 0 ? (f >> 28) & 1 : 0;
fn flag_snapshot_comp_bad(f:int) -> int = f >= 0 ? (f >> 29) & 1 : 0;
fn flag_shard_load_skew(f:int) -> int = f >= 0 ? (f >> 30) & 1 : 0;
fn flag_shard_split_incomp(f:int) -> int = f >= 0 ? (f >> 31) & 1 : 0;
fn flag_shard_overlap(f:int) -> int = f >= 0 ? (f >> 32) & 1 : 0;
fn flag_audit_trail_gap(f:int) -> int = f >= 0 ? (f >> 33) & 1 : 0;
fn flag_audit_sig_expired(f:int) -> int = f >= 0 ? (f >> 34) & 1 : 0;
fn flag_audit_policy_drift(f:int) -> int = f >= 0 ? (f >> 35) & 1 : 0;
fn flag_rot_key_reused(f:int) -> int = f >= 0 ? (f >> 36) & 1 : 0;
fn flag_rot_grace_short(f:int) -> int = f >= 0 ? (f >> 37) & 1 : 0;
fn flag_rot_quorum_unmet(f:int) -> int = f >= 0 ? (f >> 38) & 1 : 0;
fn flag_cb_false_positive(f:int) -> int = f >= 0 ? (f >> 39) & 1 : 0;
fn flag_cb_cooldown_short(f:int) -> int = f >= 0 ? (f >> 40) & 1 : 0;
fn flag_cb_threshold_drift(f:int) -> int = f >= 0 ? (f >> 41) & 1 : 0;
fn flag_rl_burst_exceeded(f:int) -> int = f >= 0 ? (f >> 42) & 1 : 0;
fn flag_rl_window_skew(f:int) -> int = f >= 0 ? (f >> 43) & 1 : 0;
fn flag_rl_bypass_attempt(f:int) -> int = f >= 0 ? (f >> 44) & 1 : 0;
fn flag_mig_field_dropped(f:int) -> int = f >= 0 ? (f >> 45) & 1 : 0;
fn flag_mig_version_gap(f:int) -> int = f >= 0 ? (f >> 46) & 1 : 0;
fn flag_mig_rollback_missing(f:int) -> int = f >= 0 ? (f >> 47) & 1 : 0;
fn flag_qc_sig_stale(f:int) -> int = f >= 0 ? (f >> 48) & 1 : 0;
fn flag_qc_root_mismatch(f:int) -> int = f >= 0 ? (f >> 49) & 1 : 0;
fn flag_qc_epoch_gap(f:int) -> int = f >= 0 ? (f >> 50) & 1 : 0;
fn flag_dispute_evidence_missing(f:int) -> int = f >= 0 ? (f >> 51) & 1 : 0;
fn flag_dispute_timeout_expired(f:int) -> int = f >= 0 ? (f >> 52) & 1 : 0;
fn flag_dispute_arbiter_conflict(f:int) -> int = f >= 0 ? (f >> 53) & 1 : 0;
fn flag_rollup_sample_gap(f:int) -> int = f >= 0 ? (f >> 54) & 1 : 0;
fn flag_rollup_outlier_spike(f:int) -> int = f >= 0 ? (f >> 55) & 1 : 0;
fn flag_rollup_checksum_bad(f:int) -> int = f >= 0 ? (f >> 56) & 1 : 0;
fn flag_bkp_manifest_bad(f:int) -> int = f >= 0 ? (f >> 57) & 1 : 0;
fn flag_bkp_chunk_corrupt(f:int) -> int = f >= 0 ? (f >> 58) & 1 : 0;
fn flag_bkp_retention_expired(f:int) -> int = f >= 0 ? (f >> 59) & 1 : 0;
fn flag_comp_evidence_stale(f:int) -> int = f >= 0 ? (f >> 60) & 1 : 0;
fn flag_comp_control_failed(f:int) -> int = f >= 0 ? (f >> 61) & 1 : 0;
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
fn macro_ratio_ok(baseline_bytes:int, macro_bytes:int, ratio_x100:int) -> int =
ratio_x100 == 0 ? 1 :
(std_abs(ratio_x100 * macro_bytes - baseline_bytes * 100) <= 5 * macro_bytes ? 1 : 0);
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
f_hi3(p14, 8589934592000000, 175, 176, 177);
fn upgrade_contract_bad(rt:int, st:int, pf:int, ef:int, anc:int, seq:int) -> int =
rt == 35 ? (st != 33 || pf != 0 || ef != 0 || anc < 1 || seq <= 0 ? 1 : 0) :
(st == 33 ? 1 : 0);
fn upgrade_ratio_and_epochs_bad(rt:int, p7:int, p8:int, p9:int, p10:int) -> int =
rt != 35 ? 0 :
(p7 < 10 || p8 < 1 || p8 > p7 || p9 < 67 || p9 > 100 || p8 * 100 < p9 * p7 || p10 < 1 || p10 > 365 ? 1 : 0);
fn proto72_flag_hi_code(rt:int, p14:int) -> int =
rt != 36 ? 0 :
f_hi3(p14, 68719476736000000, 180, 181, 182);
fn proto72_check(rt:int, st:int, pf:int, ef:int, anc:int, seq:int, p7:int, p8:int, p9:int, p10:int) -> int =
rt == 36 ?
(st != 34 || pf != 0 || ef != 0 || anc < 1 || seq <= 0 ? 183 :
(p7 < 10 || p8 < 1 || p8 > p7 || p9 < 75 || p9 > 100 || p8 * 100 < p9 * p7 || p10 < 1 || p10 > 365 ? 184 : 0)) :
(st == 34 ? 183 : 0);
fn proto73_flag_hi_code(rt:int, p14:int) -> int =
rt != 37 ? 0 :
f_hi3(p14, 549755813888000000, 185, 186, 187);
fn proto73_check(rt:int, st:int, pf:int, ef:int, anc:int, seq:int, p7:int, p8:int, p9:int, p10:int) -> int =
rt == 37 ?
(st != 35 || pf != 0 || ef != 0 || anc < 1 || seq <= 0 ? 188 :
(p7 < 10 || p8 < 1 || p8 > p7 || p9 < 60 || p9 > 100 || p8 * 100 < p9 * p7 || p10 < 1 || p10 > 365 ? 189 : 0)) :
(st == 35 ? 188 : 0);
fn proto74_check(rt:int, st:int, pf:int, ef:int, anc:int, seq:int, p7:int, p8:int, p9:int, p10:int) -> int =
rt == 38 ?
(st != 36 || pf != 0 || ef != 0 || anc < 1 || seq <= 0 ? 193 :
(p7 < 10 || p8 < 1 || p8 > p7 || p9 < 67 || p9 > 100 || p8 * 100 < p9 * p7 || p10 < 1 || p10 > 365 ? 194 : 0)) :
(st == 36 ? 193 : 0);
fn proto75_check(rt:int, st:int, pf:int, ef:int, anc:int, seq:int, p7:int, p8:int, p9:int, p10:int) -> int =
rt == 39 ?
(st != 37 || pf != 0 || ef != 0 || anc < 1 || seq <= 0 ? 198 :
(p7 < 10 || p8 < 1 || p8 > p7 || p9 < 75 || p9 > 100 || p8 * 100 < p9 * p7 || p10 < 1 || p10 > 365 ? 199 : 0)) :
(st == 37 ? 198 : 0);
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
f_hi3(p14, 1073741824000000, 170, 171, 172);
fn backstop_contract_bad(rt:int, st:int, pf:int, ef:int, anc:int, seq:int) -> int =
rt == 34 ? (st != 32 || pf != 0 || ef != 0 || anc < 1 || seq <= 0 ? 1 : 0) :
(st == 32 ? 1 : 0);
fn backstop_ratio_and_epochs_bad(rt:int, p7:int, p8:int, p9:int, p10:int) -> int =
rt != 34 ? 0 :
(p7 < 10 || p8 < 1 || p8 > p7 || p9 < 50 || p9 > 100 || p8 * 100 < p9 * p7 || p10 < 1 || p10 > 365 ? 1 : 0);
fn p_flag_s(rt:int) -> int =
  let r4 = (rt - 147) & 3 in
  r4 == 0 ? 1000000000000 : (r4 == 1 ? 8000000000000 : (r4 == 2 ? 64000000000000 : 512000000000000));
fn proto182_flag_hi_code(rt:int, p14:int) -> int =
  rt >= 331 && rt <= 435 ?
    let base = 1200000000000000000 + ((rt - 331) / 4) * 4000000000000000 in
    let s = p_flag_s(rt) in
    let x = p14 - base in
    x < 0 ? 0 : (f_strip(f_strip(x, s * 4), s * 2) >= s ? rt * 5 : (f_strip(x, s * 4) >= s * 2 ? rt * 5 + 1 : (x >= s * 4 ? rt * 5 + 2 : 0))) :
  ((rt >= 264 && rt <= 330) || rt == 146 ?
    let base = 1012000000000000000 + ((rt - 143) / 4) * 4000000000000000 in
    p14 < base ? 0 : f_hi3(p14 - base, p_flag_s(rt), rt * 5, rt * 5 + 1, rt * 5 + 2) : 0);
fn proto183_flag_hi_code(rt:int, p14:int) -> int =
  rt >= 147 && rt <= 263 ?
    let base = 1016000000000000000 + ((rt - 147) / 4) * 4000000000000000 in
    p14 < base ? 0 : f_hi3(p14 - base, p_flag_s(rt), rt * 5, rt * 5 + 1, rt * 5 + 2) : 0;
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
(let _r1 = proto72_check(record_type, status, proof_failed, elf_flags, ancestor_count, seq, p7, p8, p9, p10) in _r1 != 0 ? _r1 :
(let _r2 = proto73_check(record_type, status, proof_failed, elf_flags, ancestor_count, seq, p7, p8, p9, p10) in _r2 != 0 ? _r2 :
(let _r3 = proto74_check(record_type, status, proof_failed, elf_flags, ancestor_count, seq, p7, p8, p9, p10) in _r3 != 0 ? _r3 :
(let _r4 = proto75_check(record_type, status, proof_failed, elf_flags, ancestor_count, seq, p7, p8, p9, p10) in _r4 != 0 ? _r4 :
(let _r5 = proto_chk_tpl(40, 203, 31, record_type, status, proof_failed, elf_flags, ancestor_count, seq, p7, p8, p9, p10) in _r5 != 0 ? _r5 :
(let _r6 = proto_chk_tpl(41, 208, 31, record_type, status, proof_failed, elf_flags, ancestor_count, seq, p7, p8, p9, p10) in _r6 != 0 ? _r6 :
(let _r7 = proto_chk_tpl(42, 213, 31, record_type, status, proof_failed, elf_flags, ancestor_count, seq, p7, p8, p9, p10) in _r7 != 0 ? _r7 :
(let _r8 = proto_chk_tpl(43, 218, 31, record_type, status, proof_failed, elf_flags, ancestor_count, seq, p7, p8, p9, p10) in _r8 != 0 ? _r8 :
(let _r9 = proto_chk_tpl(44, 223, 31, record_type, status, proof_failed, elf_flags, ancestor_count, seq, p7, p8, p9, p10) in _r9 != 0 ? _r9 :
(let _r10 = proto_chk_tpl(45, 228, 31, record_type, status, proof_failed, elf_flags, ancestor_count, seq, p7, p8, p9, p10) in _r10 != 0 ? _r10 :
(let _r11 = proto_chk_tpl(46, 233, 31, record_type, status, proof_failed, elf_flags, ancestor_count, seq, p7, p8, p9, p10) in _r11 != 0 ? _r11 :
(let _r12 = proto_chk_tpl(47, 238, 31, record_type, status, proof_failed, elf_flags, ancestor_count, seq, p7, p8, p9, p10) in _r12 != 0 ? _r12 :
(let _r13 = proto_chk_tpl(48, 243, 31, record_type, status, proof_failed, elf_flags, ancestor_count, seq, p7, p8, p9, p10) in _r13 != 0 ? _r13 :
(let _r14 = proto_chk_tpl(49, 248, 31, record_type, status, proof_failed, elf_flags, ancestor_count, seq, p7, p8, p9, p10) in _r14 != 0 ? _r14 :
(let _r15 = proto_chk_tpl(50, 253, 31, record_type, status, proof_failed, elf_flags, ancestor_count, seq, p7, p8, p9, p10) in _r15 != 0 ? _r15 :
(let _r16 = proto_chk_tpl(51, 258, 31, record_type, status, proof_failed, elf_flags, ancestor_count, seq, p7, p8, p9, p10) in _r16 != 0 ? _r16 :
(let _r17 = proto_chk_tpl(52, 263, 31, record_type, status, proof_failed, elf_flags, ancestor_count, seq, p7, p8, p9, p10) in _r17 != 0 ? _r17 :
(let _r18 = proto_chk_tpl(53, 268, 31, record_type, status, proof_failed, elf_flags, ancestor_count, seq, p7, p8, p9, p10) in _r18 != 0 ? _r18 :
(let _r19 = proto_chk_tpl(54, 273, 31, record_type, status, proof_failed, elf_flags, ancestor_count, seq, p7, p8, p9, p10) in _r19 != 0 ? _r19 :
(let _r20 = proto_chk_tpl(55, 278, 31, record_type, status, proof_failed, elf_flags, ancestor_count, seq, p7, p8, p9, p10) in _r20 != 0 ? _r20 :
(let _r21 = proto_chk_tpl(56, 283, 31, record_type, status, proof_failed, elf_flags, ancestor_count, seq, p7, p8, p9, p10) in _r21 != 0 ? _r21 :
(let _r22 = proto_chk_tpl(57, 288, 31, record_type, status, proof_failed, elf_flags, ancestor_count, seq, p7, p8, p9, p10) in _r22 != 0 ? _r22 :
(let _r23 = proto_chk_tpl(58, 293, 31, record_type, status, proof_failed, elf_flags, ancestor_count, seq, p7, p8, p9, p10) in _r23 != 0 ? _r23 :
(let _r24 = proto_chk_tpl(59, 298, 31, record_type, status, proof_failed, elf_flags, ancestor_count, seq, p7, p8, p9, p10) in _r24 != 0 ? _r24 :
(let _r301 = proto_chk_tpl(60, 303, 31, record_type, status, proof_failed, elf_flags, ancestor_count, seq, p7, p8, p9, p10) in _r301 != 0 ? _r301 : (let _r302 = proto_chk_tpl(61, 308, 31, record_type, status, proof_failed, elf_flags, ancestor_count, seq, p7, p8, p9, p10) in _r302 != 0 ? _r302 : (let _r303 = proto_chk_tpl(62, 313, 31, record_type, status, proof_failed, elf_flags, ancestor_count, seq, p7, p8, p9, p10) in _r303 != 0 ? _r303 : (let _r304 = proto_chk_tpl(63, 318, 31, record_type, status, proof_failed, elf_flags, ancestor_count, seq, p7, p8, p9, p10) in _r304 != 0 ? _r304 : (let _r305 = proto_chk_tpl(64, 323, 31, record_type, status, proof_failed, elf_flags, ancestor_count, seq, p7, p8, p9, p10) in _r305 != 0 ? _r305 : (let _r306 = proto_chk_tpl(65, 328, 31, record_type, status, proof_failed, elf_flags, ancestor_count, seq, p7, p8, p9, p10) in _r306 != 0 ? _r306 : (let _r307 = proto_chk_tpl(66, 333, 31, record_type, status, proof_failed, elf_flags, ancestor_count, seq, p7, p8, p9, p10) in _r307 != 0 ? _r307 : (let _r308 = proto_chk_tpl(67, 338, 31, record_type, status, proof_failed, elf_flags, ancestor_count, seq, p7, p8, p9, p10) in _r308 != 0 ? _r308 : (let _r309 = proto_chk_tpl(68, 343, 31, record_type, status, proof_failed, elf_flags, ancestor_count, seq, p7, p8, p9, p10) in _r309 != 0 ? _r309 : (let _r310 = proto_chk_tpl(69, 348, 31, record_type, status, proof_failed, elf_flags, ancestor_count, seq, p7, p8, p9, p10) in _r310 != 0 ? _r310 : (let _r311 = proto_chk_tpl(70, 353, 31, record_type, status, proof_failed, elf_flags, ancestor_count, seq, p7, p8, p9, p10) in _r311 != 0 ? _r311 : (let _r312 = proto_chk_tpl(71, 358, 31, record_type, status, proof_failed, elf_flags, ancestor_count, seq, p7, p8, p9, p10) in _r312 != 0 ? _r312 : (let _r313 = proto_chk_tpl(72, 363, 31, record_type, status, proof_failed, elf_flags, ancestor_count, seq, p7, p8, p9, p10) in _r313 != 0 ? _r313 : (let _r314 = proto_chk_tpl(73, 368, 31, record_type, status, proof_failed, elf_flags, ancestor_count, seq, p7, p8, p9, p10) in _r314 != 0 ? _r314 : (let _r315 = proto_chk_tpl(74, 373, 31, record_type, status, proof_failed, elf_flags, ancestor_count, seq, p7, p8, p9, p10) in _r315 != 0 ? _r315 : (let _r316 = proto_chk_tpl(75, 378, 31, record_type, status, proof_failed, elf_flags, ancestor_count, seq, p7, p8, p9, p10) in _r316 != 0 ? _r316 : (let _r317 = proto_chk_tpl(76, 383, 31, record_type, status, proof_failed, elf_flags, ancestor_count, seq, p7, p8, p9, p10) in _r317 != 0 ? _r317 : (let _r318 = proto_chk_tpl(77, 388, 31, record_type, status, proof_failed, elf_flags, ancestor_count, seq, p7, p8, p9, p10) in _r318 != 0 ? _r318 : (let _r319 = proto_chk_tpl(78, 393, 31, record_type, status, proof_failed, elf_flags, ancestor_count, seq, p7, p8, p9, p10) in _r319 != 0 ? _r319 : (let _r320 = proto_chk_tpl(79, 398, 31, record_type, status, proof_failed, elf_flags, ancestor_count, seq, p7, p8, p9, p10) in _r320 != 0 ? _r320 : (let _r321 = proto_chk_tpl(80, 403, 31, record_type, status, proof_failed, elf_flags, ancestor_count, seq, p7, p8, p9, p10) in _r321 != 0 ? _r321 : (let _r322 = proto_chk_tpl(81, 408, 31, record_type, status, proof_failed, elf_flags, ancestor_count, seq, p7, p8, p9, p10) in _r322 != 0 ? _r322 : (let _r323 = proto_chk_tpl(82, 413, 31, record_type, status, proof_failed, elf_flags, ancestor_count, seq, p7, p8, p9, p10) in _r323 != 0 ? _r323 : (let _r324 = proto_chk_tpl(83, 418, 31, record_type, status, proof_failed, elf_flags, ancestor_count, seq, p7, p8, p9, p10) in _r324 != 0 ? _r324 : (let _r325 = proto_chk_tpl(84, 423, 31, record_type, status, proof_failed, elf_flags, ancestor_count, seq, p7, p8, p9, p10) in _r325 != 0 ? _r325 : (let _r326 = proto_chk_tpl(85, 428, 31, record_type, status, proof_failed, elf_flags, ancestor_count, seq, p7, p8, p9, p10) in _r326 != 0 ? _r326 : (let _r327 = proto_chk_tpl(86, 433, 31, record_type, status, proof_failed, elf_flags, ancestor_count, seq, p7, p8, p9, p10) in _r327 != 0 ? _r327 : (let _r328 = proto_chk_tpl(87, 438, 31, record_type, status, proof_failed, elf_flags, ancestor_count, seq, p7, p8, p9, p10) in _r328 != 0 ? _r328 : (let _r329 = proto_chk_tpl(88, 443, 31, record_type, status, proof_failed, elf_flags, ancestor_count, seq, p7, p8, p9, p10) in _r329 != 0 ? _r329 : (let _r330 = proto_chk_tpl(89, 448, 31, record_type, status, proof_failed, elf_flags, ancestor_count, seq, p7, p8, p9, p10) in _r330 != 0 ? _r330 : (let _r331 = proto_chk_tpl(90, 453, 31, record_type, status, proof_failed, elf_flags, ancestor_count, seq, p7, p8, p9, p10) in _r331 != 0 ? _r331 : (let _r332 = proto_chk_tpl(91, 458, 31, record_type, status, proof_failed, elf_flags, ancestor_count, seq, p7, p8, p9, p10) in _r332 != 0 ? _r332 : (let _r333 = proto_chk_tpl(92, 463, 31, record_type, status, proof_failed, elf_flags, ancestor_count, seq, p7, p8, p9, p10) in _r333 != 0 ? _r333 : (let _r334 = proto_chk_tpl(93, 468, 31, record_type, status, proof_failed, elf_flags, ancestor_count, seq, p7, p8, p9, p10) in _r334 != 0 ? _r334 : (let _r335 = proto_chk_tpl(94, 473, 31, record_type, status, proof_failed, elf_flags, ancestor_count, seq, p7, p8, p9, p10) in _r335 != 0 ? _r335 : (let _r336 = proto_chk_tpl(95, 478, 31, record_type, status, proof_failed, elf_flags, ancestor_count, seq, p7, p8, p9, p10) in _r336 != 0 ? _r336 : (let _r337 = proto_chk_tpl(96, 483, 31, record_type, status, proof_failed, elf_flags, ancestor_count, seq, p7, p8, p9, p10) in _r337 != 0 ? _r337 : (let _r338 = proto_chk_tpl(97, 488, 31, record_type, status, proof_failed, elf_flags, ancestor_count, seq, p7, p8, p9, p10) in _r338 != 0 ? _r338 : (let _r339 = proto_chk_tpl(98, 493, 31, record_type, status, proof_failed, elf_flags, ancestor_count, seq, p7, p8, p9, p10) in _r339 != 0 ? _r339 : (let _r340 = proto_chk_tpl(99, 498, 31, record_type, status, proof_failed, elf_flags, ancestor_count, seq, p7, p8, p9, p10) in _r340 != 0 ? _r340 : (let _r341 = proto_chk_tpl(100, 503, 31, record_type, status, proof_failed, elf_flags, ancestor_count, seq, p7, p8, p9, p10) in _r341 != 0 ? _r341 : (let _r342 = proto_chk_tpl(101, 508, 31, record_type, status, proof_failed, elf_flags, ancestor_count, seq, p7, p8, p9, p10) in _r342 != 0 ? _r342 : (let _r343 = proto_chk_tpl(102, 513, 31, record_type, status, proof_failed, elf_flags, ancestor_count, seq, p7, p8, p9, p10) in _r343 != 0 ? _r343 : (let _r344 = proto_chk_tpl(103, 518, 31, record_type, status, proof_failed, elf_flags, ancestor_count, seq, p7, p8, p9, p10) in _r344 != 0 ? _r344 : (let _r345 = proto_chk_tpl(104, 523, 31, record_type, status, proof_failed, elf_flags, ancestor_count, seq, p7, p8, p9, p10) in _r345 != 0 ? _r345 : (let _r346 = proto_chk_tpl(105, 528, 31, record_type, status, proof_failed, elf_flags, ancestor_count, seq, p7, p8, p9, p10) in _r346 != 0 ? _r346 : (let _r347 = proto_chk_tpl(106, 533, 31, record_type, status, proof_failed, elf_flags, ancestor_count, seq, p7, p8, p9, p10) in _r347 != 0 ? _r347 : (let _r348 = proto_chk_tpl(107, 538, 31, record_type, status, proof_failed, elf_flags, ancestor_count, seq, p7, p8, p9, p10) in _r348 != 0 ? _r348 : (let _r25 = proto_chk_tpl(108, 543, 31, record_type, status, proof_failed, elf_flags, ancestor_count, seq, p7, p8, p9, p10) in _r25 != 0 ? _r25 : (let _r26 = proto_chk_tpl(109, 548, 31, record_type, status, proof_failed, elf_flags, ancestor_count, seq, p7, p8, p9, p10) in _r26 != 0 ? _r26 : (let _r27 = proto_chk_tpl(110, 553, 31, record_type, status, proof_failed, elf_flags, ancestor_count, seq, p7, p8, p9, p10) in _r27 != 0 ? _r27 : (let _r28 = proto_chk_tpl(111, 558, 31, record_type, status, proof_failed, elf_flags, ancestor_count, seq, p7, p8, p9, p10) in _r28 != 0 ? _r28 : (let _r29 = proto_chk_tpl(112, 563, 31, record_type, status, proof_failed, elf_flags, ancestor_count, seq, p7, p8, p9, p10) in _r29 != 0 ? _r29 : (let _r30 = proto_chk_tpl(113, 568, 31, record_type, status, proof_failed, elf_flags, ancestor_count, seq, p7, p8, p9, p10) in _r30 != 0 ? _r30 : (let _r31 = proto_chk_tpl(114, 573, 31, record_type, status, proof_failed, elf_flags, ancestor_count, seq, p7, p8, p9, p10) in _r31 != 0 ? _r31 : (let _r32 = proto_chk_tpl(115, 578, 31, record_type, status, proof_failed, elf_flags, ancestor_count, seq, p7, p8, p9, p10) in _r32 != 0 ? _r32 : (let _r33 = proto_chk_tpl(116, 583, 31, record_type, status, proof_failed, elf_flags, ancestor_count, seq, p7, p8, p9, p10) in _r33 != 0 ? _r33 : (let _r34 = proto_chk_tpl(117, 588, 31, record_type, status, proof_failed, elf_flags, ancestor_count, seq, p7, p8, p9, p10) in _r34 != 0 ? _r34 : (let _r35 = proto_chk_tpl(118, 593, 31, record_type, status, proof_failed, elf_flags, ancestor_count, seq, p7, p8, p9, p10) in _r35 != 0 ? _r35 : (let _r36 = proto_chk_tpl(119, 598, 31, record_type, status, proof_failed, elf_flags, ancestor_count, seq, p7, p8, p9, p10) in _r36 != 0 ? _r36 : (let _r37 = proto_chk_tpl(120, 603, 31, record_type, status, proof_failed, elf_flags, ancestor_count, seq, p7, p8, p9, p10) in _r37 != 0 ? _r37 : (let _r38 = proto_chk_tpl(121, 608, 31, record_type, status, proof_failed, elf_flags, ancestor_count, seq, p7, p8, p9, p10) in _r38 != 0 ? _r38 : (let _r39 = proto_chk_tpl(122, 613, 31, record_type, status, proof_failed, elf_flags, ancestor_count, seq, p7, p8, p9, p10) in _r39 != 0 ? _r39 : (let _r40 = proto_chk_tpl(123, 618, 31, record_type, status, proof_failed, elf_flags, ancestor_count, seq, p7, p8, p9, p10) in _r40 != 0 ? _r40 : (let _r41 = proto_chk_tpl(124, 623, 31, record_type, status, proof_failed, elf_flags, ancestor_count, seq, p7, p8, p9, p10) in _r41 != 0 ? _r41 : (let _r42 = proto_chk_tpl(125, 628, 31, record_type, status, proof_failed, elf_flags, ancestor_count, seq, p7, p8, p9, p10) in _r42 != 0 ? _r42 : (let _r43 = proto_chk_tpl(126, 633, 31, record_type, status, proof_failed, elf_flags, ancestor_count, seq, p7, p8, p9, p10) in _r43 != 0 ? _r43 : (let _r44 = proto_chk_tpl(127, 638, 31, record_type, status, proof_failed, elf_flags, ancestor_count, seq, p7, p8, p9, p10) in _r44 != 0 ? _r44 : (let _r45 = proto_chk_tpl(128, 643, 31, record_type, status, proof_failed, elf_flags, ancestor_count, seq, p7, p8, p9, p10) in _r45 != 0 ? _r45 : (let _r46 = proto_chk_tpl(129, 648, 31, record_type, status, proof_failed, elf_flags, ancestor_count, seq, p7, p8, p9, p10) in _r46 != 0 ? _r46 : (let _r47 = proto_chk_tpl(130, 653, 31, record_type, status, proof_failed, elf_flags, ancestor_count, seq, p7, p8, p9, p10) in _r47 != 0 ? _r47 : (let _r48 = proto_chk_tpl(131, 658, 31, record_type, status, proof_failed, elf_flags, ancestor_count, seq, p7, p8, p9, p10) in _r48 != 0 ? _r48 : (let _r49 = proto_chk_tpl(132, 663, 31, record_type, status, proof_failed, elf_flags, ancestor_count, seq, p7, p8, p9, p10) in _r49 != 0 ? _r49 : (let _r50 = proto_chk_tpl(133, 668, 31, record_type, status, proof_failed, elf_flags, ancestor_count, seq, p7, p8, p9, p10) in _r50 != 0 ? _r50 : (let _r51 = proto_chk_tpl(134, 673, 31, record_type, status, proof_failed, elf_flags, ancestor_count, seq, p7, p8, p9, p10) in _r51 != 0 ? _r51 : (let _r52 = proto_chk_tpl(135, 678, 31, record_type, status, proof_failed, elf_flags, ancestor_count, seq, p7, p8, p9, p10) in _r52 != 0 ? _r52 : (let _r53 = proto_chk_tpl(136, 683, 31, record_type, status, proof_failed, elf_flags, ancestor_count, seq, p7, p8, p9, p10) in _r53 != 0 ? _r53 : (let _r54 = proto_chk_tpl(137, 688, 31, record_type, status, proof_failed, elf_flags, ancestor_count, seq, p7, p8, p9, p10) in _r54 != 0 ? _r54 : (let _r55 = proto_chk_tpl(138, 693, 31, record_type, status, proof_failed, elf_flags, ancestor_count, seq, p7, p8, p9, p10) in _r55 != 0 ? _r55 : (let _r56 = proto_chk_tpl(139, 698, 31, record_type, status, proof_failed, elf_flags, ancestor_count, seq, p7, p8, p9, p10) in _r56 != 0 ? _r56 : (let _r57 = proto_chk_tpl(140, 703, 31, record_type, status, proof_failed, elf_flags, ancestor_count, seq, p7, p8, p9, p10) in _r57 != 0 ? _r57 : (let _r58 = proto_chk_tpl(141, 708, 31, record_type, status, proof_failed, elf_flags, ancestor_count, seq, p7, p8, p9, p10) in _r58 != 0 ? _r58 : (let _r59 = proto_chk_tpl(142, 713, 31, record_type, status, proof_failed, elf_flags, ancestor_count, seq, p7, p8, p9, p10) in _r59 != 0 ? _r59 : (let _r60 = proto_chk_tpl(143, 718, 31, record_type, status, proof_failed, elf_flags, ancestor_count, seq, p7, p8, p9, p10) in _r60 != 0 ? _r60 : (let _r61 = proto_chk_tpl(144, 723, 31, record_type, status, proof_failed, elf_flags, ancestor_count, seq, p7, p8, p9, p10) in _r61 != 0 ? _r61 : (let _r62 = proto_chk_tpl(145, 728, 31, record_type, status, proof_failed, elf_flags, ancestor_count, seq, p7, p8, p9, p10) in _r62 != 0 ? _r62 : (let _r63 = proto_chk_tpl(146, 733, 31, record_type, status, proof_failed, elf_flags, ancestor_count, seq, p7, p8, p9, p10) in _r63 != 0 ? _r63 : proto183_check(record_type, status, proof_failed, elf_flags, ancestor_count, seq, p7, p8, p9, p10)))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))));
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
(let _r64 = dup_or_equivoc_code(flags) in _r64 != 0 ? _r64 :
(let _r65 = parent_or_cycle_code(flags) in _r65 != 0 ? _r65 :
(flag_prev_hash_bad(flags) == 1 ? 18 :
(let _r66 = proto42_flag_code(flags) in _r66 != 0 ? _r66 :
(let _r67 = proto43_flag_code(flags) in _r67 != 0 ? _r67 :
(let _r68 = proto44_flag_code(flags) in _r68 != 0 ? _r68 :
(let _r69 = proto45_flag_code(flags) in _r69 != 0 ? _r69 :
(let _r70 = proto46_flag_code(flags) in _r70 != 0 ? _r70 :
(let _r71 = proto47_flag_code(flags) in _r71 != 0 ? _r71 :
(let _r72 = proto48_flag_code(flags) in _r72 != 0 ? _r72 :
(let _r73 = proto49_flag_code(flags) in _r73 != 0 ? _r73 :
(let _r74 = proto50_flag_code(flags) in _r74 != 0 ? _r74 :
(let _r75 = proto51_flag_code(flags) in _r75 != 0 ? _r75 :
(let _r76 = proto52_flag_code(flags) in _r76 != 0 ? _r76 :
(let _r77 = proto53_flag_code(flags) in _r77 != 0 ? _r77 :
(let _r78 = proto54_flag_code(flags) in _r78 != 0 ? _r78 :
(let _r79 = proto55_flag_code(flags) in _r79 != 0 ? _r79 :
(let _r80 = proto56_flag_code(flags) in _r80 != 0 ? _r80 :
(let _r81 = proto57_flag_code(flags) in _r81 != 0 ? _r81 :
(let _r82 = proto58_flag_code(flags) in _r82 != 0 ? _r82 :
(let _r83 = proto59_flag_code(flags) in _r83 != 0 ? _r83 :
(let _r84 = proto60_flag_hi_code(record_type, p14) in _r84 != 0 ? _r84 :
(let _r85 = proto61_flag_hi_code(record_type, p14) in _r85 != 0 ? _r85 :
(let _r86 = proto62_flag_hi_code(record_type, p14) in _r86 != 0 ? _r86 :
(let _r87 = proto63_flag_hi_code(record_type, p14) in _r87 != 0 ? _r87 :
(let _r88 = proto64_flag_hi_code(record_type, p14) in _r88 != 0 ? _r88 :
(let _r89 = proto65_flag_hi_code(record_type, p14) in _r89 != 0 ? _r89 :
(let _r90 = proto66_flag_hi_code(record_type, p14) in _r90 != 0 ? _r90 :
(let _r91 = proto67_flag_hi_code(record_type, p14) in _r91 != 0 ? _r91 :
(let _r92 = proto68_flag_hi_code(record_type, p14) in _r92 != 0 ? _r92 :
(let _r93 = proto69_flag_hi_code(record_type, p14) in _r93 != 0 ? _r93 :
(let _r94 = proto70_flag_hi_code(record_type, p14) in _r94 != 0 ? _r94 :
(let _r95 = proto71_flag_hi_code(record_type, p14) in _r95 != 0 ? _r95 :
(let _r96 = proto72_flag_hi_code(record_type, p14) in _r96 != 0 ? _r96 :
(let _r97 = proto73_flag_hi_code(record_type, p14) in _r97 != 0 ? _r97 :
(let _r98 = proto_fhi_tpl(38, 4398046511104000000, 1000000, 190, record_type, p14) in _r98 != 0 ? _r98 :
(let _r99 = proto_fhi_tpl(39, 4398046511104000000, 8000000, 195, record_type, p14) in _r99 != 0 ? _r99 :
(let _r100 = proto_fhi_tpl(40, 4398046511104000000, 64000000, 200, record_type, p14) in _r100 != 0 ? _r100 :
(let _r101 = proto_fhi_tpl(41, 4398046511104000000, 512000000, 205, record_type, p14) in _r101 != 0 ? _r101 :
(let _r102 = proto_fhi_tpl(42, 4398046511104000000, 4096000000, 210, record_type, p14) in _r102 != 0 ? _r102 :
(let _r103 = proto_fhi_tpl(43, 4398046511104000000, 32768000000, 215, record_type, p14) in _r103 != 0 ? _r103 :
(let _r104 = proto_fhi_tpl(44, 4398046511104000000, 262144000000, 220, record_type, p14) in _r104 != 0 ? _r104 :
(let _r105 = proto_fhi_tpl(45, 4398046511104000000, 2097152000000, 225, record_type, p14) in _r105 != 0 ? _r105 :
(let _r106 = proto_fhi_tpl(46, 4398046511104000000, 16777216000000, 230, record_type, p14) in _r106 != 0 ? _r106 :
(let _r107 = proto_fhi_tpl(47, 4398046511104000000, 134217728000000, 235, record_type, p14) in _r107 != 0 ? _r107 :
(let _r108 = proto_fhi_tpl(48, 4398046511104000000, 1073741824000000, 240, record_type, p14) in _r108 != 0 ? _r108 :
(let _r109 = proto_fhi_tpl(49, 4398046511104000000, 8589934592000000, 245, record_type, p14) in _r109 != 0 ? _r109 :
(let _r110 = proto_fhi_tpl(50, 4398046511104000000, 68719476736000000, 250, record_type, p14) in _r110 != 0 ? _r110 :
(let _r111 = proto_fhi_tpl(51, 4398046511104000000, 549755813888000000, 255, record_type, p14) in _r111 != 0 ? _r111 :
(let _r112 = proto_fhi_tpl(52, 4398046511104000000, 1000000, 260, record_type, p14) in _r112 != 0 ? _r112 :
(let _r113 = proto_fhi_tpl(53, 4398046511104000000, 8000000, 265, record_type, p14) in _r113 != 0 ? _r113 :
(let _r114 = proto_fhi_tpl(54, 4398046511104000000, 64000000, 270, record_type, p14) in _r114 != 0 ? _r114 :
(let _r115 = proto_fhi_tpl(55, 4398046511104000000, 512000000, 275, record_type, p14) in _r115 != 0 ? _r115 :
(let _r116 = proto_fhi_tpl(56, 4398046511104000000, 4096000000, 280, record_type, p14) in _r116 != 0 ? _r116 :
(let _r117 = proto_fhi_tpl(57, 4398046511104000000, 32768000000, 285, record_type, p14) in _r117 != 0 ? _r117 :
(let _r118 = proto_fhi_tpl(58, 4398046511104000000, 262144000000, 290, record_type, p14) in _r118 != 0 ? _r118 :
(let _r119 = proto_fhi_tpl(59, 4398046511104000000, 2097152000000, 295, record_type, p14) in _r119 != 0 ? _r119 :
(let _r120 = proto_fhi_tpl(60, 4398046511104000000, 16777216000000, 300, record_type, p14) in _r120 != 0 ? _r120 :
(let _r121 = proto_fhi_tpl(61, 4398046511104000000, 134217728000000, 305, record_type, p14) in _r121 != 0 ? _r121 :
(let _r122 = proto_fhi_tpl(62, 4398046511104000000, 1073741824000000, 310, record_type, p14) in _r122 != 0 ? _r122 :
(let _r123 = proto_fhi_tpl(63, 4398046511104000000, 8589934592000000, 315, record_type, p14) in _r123 != 0 ? _r123 :
(let _r124 = proto_fhi_tpl(64, 4398046511104000000, 68719476736000000, 320, record_type, p14) in _r124 != 0 ? _r124 :
(let _r125 = proto_fhi_tpl(65, 4398046511104000000, 549755813888000000, 325, record_type, p14) in _r125 != 0 ? _r125 :
(let _r126 = proto_fhi_tpl(66, 8246337208320000000, 1000000000000, 330, record_type, p14) in _r126 != 0 ? _r126 :
(let _r127 = proto_fhi_tpl(67, 8246337208320000000, 8000000000000, 335, record_type, p14) in _r127 != 0 ? _r127 :
(let _r128 = proto_fhi_tpl(68, 8246337208320000000, 64000000000000, 340, record_type, p14) in _r128 != 0 ? _r128 :
(let _r129 = proto_fhi_tpl(69, 8246337208320000000, 512000000000000, 345, record_type, p14) in _r129 != 0 ? _r129 :
(let _r130 = proto_fhi_tpl(70, 8246337208320000000, 4096000000000000, 350, record_type, p14) in _r130 != 0 ? _r130 :
(let _r131 = proto_fhi_tpl(71, 8246337208320000000, 32768000000000000, 355, record_type, p14) in _r131 != 0 ? _r131 :
(let _r132 = proto_fhi_tpl(72, 8475713208320000000, 1000000000000, 360, record_type, p14) in _r132 != 0 ? _r132 :
(let _r133 = proto_fhi_tpl(73, 8475713208320000000, 8000000000000, 365, record_type, p14) in _r133 != 0 ? _r133 :
(let _r134 = proto_fhi_tpl(74, 8475713208320000000, 64000000000000, 370, record_type, p14) in _r134 != 0 ? _r134 :
(let _r135 = proto_fhi_tpl(75, 8475713208320000000, 512000000000000, 375, record_type, p14) in _r135 != 0 ? _r135 :
(let _r136 = proto_fhi_tpl(76, 8475713208320000000, 4096000000000000, 380, record_type, p14) in _r136 != 0 ? _r136 :
(let _r137 = proto_fhi_tpl(77, 8475713208320000000, 32768000000000000, 385, record_type, p14) in _r137 != 0 ? _r137 :
(let _r138 = proto_fhi_tpl(78, 8737857208320000000, 1000000000000, 390, record_type, p14) in _r138 != 0 ? _r138 :
(let _r139 = proto_fhi_tpl(79, 8737857208320000000, 8000000000000, 395, record_type, p14) in _r139 != 0 ? _r139 :
(let _r140 = proto_fhi_tpl(80, 8737857208320000000, 64000000000000, 400, record_type, p14) in _r140 != 0 ? _r140 :
(let _r141 = proto_fhi_tpl(81, 8737857208320000000, 512000000000000, 405, record_type, p14) in _r141 != 0 ? _r141 :
(let _r142 = proto_fhi_tpl(82, 8737857208320000000, 4096000000000000, 410, record_type, p14) in _r142 != 0 ? _r142 :
(let _r143 = proto_fhi_tpl(83, 8737857208320000000, 32768000000000000, 415, record_type, p14) in _r143 != 0 ? _r143 :
(let _r144 = proto_fhi_tpl(84, 9000001208320000000, 1000000000000, 420, record_type, p14) in _r144 != 0 ? _r144 :
(let _r145 = proto_fhi_tpl(85, 9000001208320000000, 8000000000000, 425, record_type, p14) in _r145 != 0 ? _r145 :
(let _r146 = proto_fhi_tpl(86, 9000001208320000000, 64000000000000, 430, record_type, p14) in _r146 != 0 ? _r146 :
(let _r147 = proto_fhi_tpl(87, 9000001208320000000, 512000000000000, 435, record_type, p14) in _r147 != 0 ? _r147 :
(let _r148 = proto_fhi_tpl(88, 9000001208320000000, 4096000000000000, 440, record_type, p14) in _r148 != 0 ? _r148 :
(let _r149 = proto_fhi_tpl(89, 9030000000000000000, 1000000000000, 445, record_type, p14) in _r149 != 0 ? _r149 :
(let _r150 = proto_fhi_tpl(90, 9030000000000000000, 8000000000000, 450, record_type, p14) in _r150 != 0 ? _r150 :
(let _r151 = proto_fhi_tpl(91, 9030000000000000000, 64000000000000, 455, record_type, p14) in _r151 != 0 ? _r151 :
(let _r152 = proto_fhi_tpl(92, 9030000000000000000, 512000000000000, 460, record_type, p14) in _r152 != 0 ? _r152 :
(let _r153 = proto_fhi_tpl(93, 9030000000000000000, 4096000000000000, 465, record_type, p14) in _r153 != 0 ? _r153 :
(let _r154 = proto_fhi_tpl(94, 9060000000000000000, 1000000000000, 470, record_type, p14) in _r154 != 0 ? _r154 :
(let _r155 = proto_fhi_tpl(95, 9060000000000000000, 8000000000000, 475, record_type, p14) in _r155 != 0 ? _r155 :
(let _r156 = proto_fhi_tpl(96, 9060000000000000000, 64000000000000, 480, record_type, p14) in _r156 != 0 ? _r156 :
(let _r157 = proto_fhi_tpl(97, 9060000000000000000, 512000000000000, 485, record_type, p14) in _r157 != 0 ? _r157 :
(let _r158 = proto_fhi_tpl(98, 9060000000000000000, 4096000000000000, 490, record_type, p14) in _r158 != 0 ? _r158 :
(let _r159 = proto_fhi_tpl(99, 9090000000000000000, 1000000000000, 495, record_type, p14) in _r159 != 0 ? _r159 :
(let _r160 = proto_fhi_tpl(100, 9090000000000000000, 8000000000000, 500, record_type, p14) in _r160 != 0 ? _r160 :
(let _r161 = proto_fhi_tpl(101, 9090000000000000000, 64000000000000, 505, record_type, p14) in _r161 != 0 ? _r161 :
(let _r162 = proto_fhi_tpl(102, 9090000000000000000, 512000000000000, 510, record_type, p14) in _r162 != 0 ? _r162 :
(let _r163 = proto_fhi_tpl(103, 9090000000000000000, 4096000000000000, 515, record_type, p14) in _r163 != 0 ? _r163 :
(let _r164 = proto_fhi_tpl(104, 9120000000000000000, 1000000000000, 520, record_type, p14) in _r164 != 0 ? _r164 :
(let _r165 = proto_fhi_tpl(105, 9120000000000000000, 8000000000000, 525, record_type, p14) in _r165 != 0 ? _r165 :
(let _r166 = proto_fhi_tpl(106, 9120000000000000000, 64000000000000, 530, record_type, p14) in _r166 != 0 ? _r166 :
(let _r167 = proto_fhi_tpl(107, 9120000000000000000, 512000000000000, 535, record_type, p14) in _r167 != 0 ? _r167 :
(let _r168 = proto_fhi_tpl(108, 9120000000000000000, 4096000000000000, 540, record_type, p14) in _r168 != 0 ? _r168 :
(let _r169 = proto_fhi_tpl(109, 9150000000000000000, 1000000000000, 545, record_type, p14) in _r169 != 0 ? _r169 :
(let _r170 = proto_fhi_tpl(110, 9150000000000000000, 8000000000000, 550, record_type, p14) in _r170 != 0 ? _r170 :
(let _r171 = proto_fhi_tpl(111, 9150000000000000000, 64000000000000, 555, record_type, p14) in _r171 != 0 ? _r171 :
(let _r172 = proto_fhi_tpl(112, 9150000000000000000, 512000000000000, 560, record_type, p14) in _r172 != 0 ? _r172 :
(let _r173 = proto_fhi_tpl(113, 9150000000000000000, 4096000000000000, 565, record_type, p14) in _r173 != 0 ? _r173 :
(let _r174 = proto_fhi_tpl(114, 9180000000000000000, 1000000000000, 570, record_type, p14) in _r174 != 0 ? _r174 :
(let _r175 = proto_fhi_tpl(115, 9180000000000000000, 8000000000000, 575, record_type, p14) in _r175 != 0 ? _r175 :
(let _r176 = proto_fhi_tpl(116, 9180000000000000000, 64000000000000, 580, record_type, p14) in _r176 != 0 ? _r176 :
(let _r177 = proto_fhi_tpl(117, 9180000000000000000, 512000000000000, 585, record_type, p14) in _r177 != 0 ? _r177 :
(let _r178 = proto_fhi_tpl(118, 9180000000000000000, 4096000000000000, 590, record_type, p14) in _r178 != 0 ? _r178 :
(let _r179 = proto_fhi_tpl(119, 9210000000000000000, 1000000000000, 595, record_type, p14) in _r179 != 0 ? _r179 :
(let _r180 = proto_fhi_tpl(120, 9210000000000000000, 8000000000000, 600, record_type, p14) in _r180 != 0 ? _r180 :
(let _r181 = proto_fhi_tpl(121, 9210000000000000000, 64000000000000, 605, record_type, p14) in _r181 != 0 ? _r181 :
(let _r182 = proto_fhi_tpl(122, 9210000000000000000, 512000000000000, 610, record_type, p14) in _r182 != 0 ? _r182 :
(let _r183 = proto_fhi_tpl(123, 9215000000000000000, 1000000000000, 615, record_type, p14) in _r183 != 0 ? _r183 :
(let _r184 = proto_fhi_tpl(124, 9215000000000000000, 8000000000000, 620, record_type, p14) in _r184 != 0 ? _r184 :
(let _r185 = proto_fhi_tpl(125, 9215000000000000000, 64000000000000, 625, record_type, p14) in _r185 != 0 ? _r185 :
(let _r186 = proto_fhi_tpl(126, 9215000000000000000, 512000000000000, 630, record_type, p14) in _r186 != 0 ? _r186 :
(let _r187 = proto_fhi_tpl(127, 9219000000000000000, 1000000000000, 635, record_type, p14) in _r187 != 0 ? _r187 :
(let _r188 = proto_fhi_tpl(128, 9219000000000000000, 8000000000000, 640, record_type, p14) in _r188 != 0 ? _r188 :
(let _r189 = proto_fhi_tpl(129, 9219000000000000000, 64000000000000, 645, record_type, p14) in _r189 != 0 ? _r189 :
(let _r190 = proto_fhi_tpl(130, 9219000000000000000, 512000000000000, 650, record_type, p14) in _r190 != 0 ? _r190 :
(let _r191 = proto_fhi_tpl(131, 1000000000000000000, 1000000000000, 655, record_type, p14) in _r191 != 0 ? _r191 :
(let _r192 = proto_fhi_tpl(132, 1000000000000000000, 8000000000000, 660, record_type, p14) in _r192 != 0 ? _r192 :
(let _r193 = proto_fhi_tpl(133, 1000000000000000000, 64000000000000, 665, record_type, p14) in _r193 != 0 ? _r193 :
(let _r194 = proto_fhi_tpl(134, 1000000000000000000, 512000000000000, 670, record_type, p14) in _r194 != 0 ? _r194 :
(let _r195 = proto_fhi_tpl(135, 1004000000000000000, 1000000000000, 675, record_type, p14) in _r195 != 0 ? _r195 :
(let _r196 = proto_fhi_tpl(136, 1004000000000000000, 8000000000000, 680, record_type, p14) in _r196 != 0 ? _r196 :
(let _r197 = proto_fhi_tpl(137, 1004000000000000000, 64000000000000, 685, record_type, p14) in _r197 != 0 ? _r197 :
(let _r198 = proto_fhi_tpl(138, 1004000000000000000, 512000000000000, 690, record_type, p14) in _r198 != 0 ? _r198 :
(let _r199 = proto_fhi_tpl(139, 1008000000000000000, 1000000000000, 695, record_type, p14) in _r199 != 0 ? _r199 :
(let _r200 = proto183_flag_hi_code(record_type, p14) in _r200 != 0 ? _r200 :
(let _r201 = proto182_flag_hi_code(record_type, p14) in _r201 != 0 ? _r201 :
(let _r202 = proto_fhi_tpl(145, 1012000000000000000, 64000000000000, 725, record_type, p14) in _r202 != 0 ? _r202 :
(let _r203 = proto_fhi_tpl(144, 1012000000000000000, 8000000000000, 720, record_type, p14) in _r203 != 0 ? _r203 :
(let _r204 = proto_fhi_tpl(143, 1012000000000000000, 1000000000000, 715, record_type, p14) in _r204 != 0 ? _r204 :
(let _r205 = proto_fhi_tpl(142, 1008000000000000000, 512000000000000, 710, record_type, p14) in _r205 != 0 ? _r205 :
(let _r206 = proto_fhi_tpl(141, 1008000000000000000, 64000000000000, 705, record_type, p14) in _r206 != 0 ? _r206 :
(let _r207 = proto_fhi_tpl(140, 1008000000000000000, 8000000000000, 700, record_type, p14) in _r207 != 0 ? _r207 :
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
