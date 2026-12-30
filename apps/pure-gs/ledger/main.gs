import "std/math.gs"
// Pillar 5 Zero-MD Self-Describing Semantic Layer (+0 B ELF64 parity):

enum LedgerVerdict {
  Ok = 0,
  BadRecordType = 10,
  BadStatus = 11,
  DupRecord = 14,
  Equivocation = 15,
  BadParent = 16,
  CycleDetected = 17,
  GenesisInvalid = 19
}

topology LedgerCore {
  node VerifyEntry;
  node IntegrityGuards;
  node ProtocolChecks;
  edge VerifyEntry -> IntegrityGuards;
  edge VerifyEntry -> ProtocolChecks;
  edge ProtocolChecks -> ProtocolChecks;
  forbid IntegrityGuards -> VerifyEntry;
  forbid ProtocolChecks -> VerifyEntry;
  forbid IntegrityGuards -> ProtocolChecks;
}

machine LedgerVerifyFsm {
  state Ingested, HeaderCheck, DagCheck, ProtocolCheck, Verified, Rejected;
  initial Ingested;
  terminal Verified, Rejected;
  transition Ingested -> HeaderCheck on DecodeOk;
  transition Ingested -> Rejected on BadGenesisOrElf;
  transition HeaderCheck -> DagCheck on TypeAndStatusOk;
  transition HeaderCheck -> Rejected on BadHeader;
  transition DagCheck -> ProtocolCheck on ParentAndCycleOk;
  transition DagCheck -> Rejected on DupOrEquivocation;
  transition ProtocolCheck -> Verified on RulesPass;
  transition ProtocolCheck -> Rejected on ProtoViolation;
}

/// Ledger: f hi3 over 5 parameters returning int.
fn f_hi3(x:int, s:int, c1:int, c2:int, c3:int) -> int =
  let d = x / s in
  x < 0 ? 0 : (x >= s * 7 ? c1 : ((d & 1) != 0 ? c1 : ((d & 2) != 0 ? c2 : ((d & 4) != 0 ? c3 : 0))));

/// Ledger: proto chk 40 146 over 10 parameters returning int.
fn proto_chk_40_146(rt:int, st:int, bad_hdr:int, p7:int, p8:int, p910:int) -> int =
  let p9 = p910 == 4294967295 ? (0 - 1) : ((p910 >> 16) & 65535) in
  let p10 = p910 == 4294967295 ? (0 - 1) : (p910 & 65535) in
  rt >= 40 && rt <= 146 ?
    (st >= 38 && st <= rt - 3 ? st * 5 + 13 :
      (st != rt - 2 || bad_hdr != 0 ? rt * 5 + 3 :
        (rent_amount_and_epochs_bad(31, p7, p8, p9, p10) == 1 ? rt * 5 + 4 :
          (st >= rt - 1 && st <= 144 ? st * 5 + 13 : 0)))) :
    (st >= 38 && st <= 144 ? st * 5 + 13 : 0);

/// Ledger: proto fhi 38 145 over (rt, p14) returning int.
fn proto_fhi_38_145(rt:int, p14:int) -> int =
  rt < 38 || rt > 145 ? 0 :
  let base =
    rt <= 65 ? 4398046511104000000 :
    rt <= 71 ? 8246337208320000000 :
    rt <= 77 ? 8475713208320000000 :
    rt <= 83 ? 8737857208320000000 :
    rt <= 88 ? 9000001208320000000 :
    rt <= 118 ? 9030000000000000000 + ((rt - 89) / 5) * 30000000000000000 :
    rt <= 122 ? 9210000000000000000 :
    rt <= 126 ? 9215000000000000000 :
    rt <= 130 ? 9219000000000000000 :
    1000000000000000000 + ((rt - 131) / 4) * 4000000000000000
  in
  let s =
    rt <= 65 ? 1000000 * (1 << (((rt - 38) % 14) * 3)) :
    rt <= 83 ? 1000000000000 * (1 << (((rt - 66) % 6) * 3)) :
    rt <= 88 ? 1000000000000 * (1 << ((rt - 84) * 3)) :
    rt <= 118 ? 1000000000000 * (1 << (((rt - 89) % 5) * 3)) :
    rt <= 130 ? 1000000000000 * (1 << (((rt - 119) % 4) * 3)) :
    1000000000000 * (1 << (((rt - 131) % 4) * 3))
  in
  let c1 = rt * 5 in
  p14 < base ? 0 : f_hi3(p14 - base, s, c1, c1 + 1, c1 + 2);

/// Ledger: f strip over (x, bit) returning int.
fn f_strip(x:int, bit:int) -> int =
x >= bit ? x - bit : x;
/// Ledger: f has over (x, bit) returning int.
fn f_has(x:int, bit:int) -> int =
x < bit ? 0 : 1;
/// Ledger: flag prev hash bad over (f) returning int.
fn flag_prev_hash_bad(f:int) -> int = f >= 0 ? (f >> 2) & 1 : 0;
/// Ledger: record type valid over (record_type) returning int.
fn record_type_valid(record_type:int) -> int =
record_type >= 0 && record_type <= 416 ? 1 : 0;
/// Ledger: status valid over (status) returning int.
fn status_valid(status:int) -> int =
status >= 0 && status <= 414 ? 1 : 0;
node(IntegrityGuards)
/// Ledger: inv live repo ok over (flags) returning int.
fn inv_live_repo_ok(flags:int) -> int = (flags >= 0 ? flags & 1 : 0) == 0 ? 1 : 0;
node(IntegrityGuards)
/// Ledger: inv sha256 ok over (flags) returning int.
fn inv_sha256_ok(flags:int) -> int = (flags >= 0 ? (flags >> 1) & 1 : 0) == 0 ? 1 : 0;
/// Ledger: dup or equivoc code over (flags) returning int.
fn dup_or_equivoc_code(flags:int) -> int =
(flags >= 0 ? (flags >> 3) & 1 : 0) == 1 ? 14 : ((flags >= 0 ? (flags >> 4) & 1 : 0) == 1 ? 15 : 0);
/// Ledger: parent or cycle code over (flags) returning int.
fn parent_or_cycle_code(flags:int) -> int =
(flags >= 0 ? (flags >> 5) & 1 : 0) == 1 ? 16 : ((flags >= 0 ? (flags >> 6) & 1 : 0) == 1 ? 17 : 0);
/// Ledger: proto42 flag code over (flags) returning int.
fn proto42_flag_code(flags:int) -> int =
(flags >= 0 ? (flags >> 9) & 1 : 0) == 1 ? 28 :
((flags >= 0 ? (flags >> 10) & 1 : 0) == 1 ? 29 :
((flags >= 0 ? (flags >> 11) & 1 : 0) == 1 ? 30 : 0));
/// Ledger: proto43 flag code over (flags) returning int.
fn proto43_flag_code(flags:int) -> int =
(flags >= 0 ? (flags >> 12) & 1 : 0) == 1 ? 34 :
((flags >= 0 ? (flags >> 13) & 1 : 0) == 1 ? 35 :
((flags >= 0 ? (flags >> 14) & 1 : 0) == 1 ? 36 : 0));
/// Ledger: proto44 flag code over (flags) returning int.
fn proto44_flag_code(flags:int) -> int =
(flags >= 0 ? (flags >> 15) & 1 : 0) == 1 ? 40 :
((flags >= 0 ? (flags >> 16) & 1 : 0) == 1 ? 41 :
((flags >= 0 ? (flags >> 17) & 1 : 0) == 1 ? 42 : 0));
/// Ledger: proto45 flag code over (flags) returning int.
fn proto45_flag_code(flags:int) -> int =
(flags >= 0 ? (flags >> 18) & 1 : 0) == 1 ? 45 :
((flags >= 0 ? (flags >> 19) & 1 : 0) == 1 ? 46 :
((flags >= 0 ? (flags >> 20) & 1 : 0) == 1 ? 47 : 0));
/// Ledger: proto46 flag code over (flags) returning int.
fn proto46_flag_code(flags:int) -> int =
(flags >= 0 ? (flags >> 21) & 1 : 0) == 1 ? 50 :
((flags >= 0 ? (flags >> 22) & 1 : 0) == 1 ? 51 :
((flags >= 0 ? (flags >> 23) & 1 : 0) == 1 ? 52 : 0));
/// Ledger: proto47 flag code over (flags) returning int.
fn proto47_flag_code(flags:int) -> int =
(flags >= 0 ? (flags >> 24) & 1 : 0) == 1 ? 55 :
((flags >= 0 ? (flags >> 25) & 1 : 0) == 1 ? 56 :
((flags >= 0 ? (flags >> 26) & 1 : 0) == 1 ? 57 : 0));
/// Ledger: proto48 flag code over (flags) returning int.
fn proto48_flag_code(flags:int) -> int =
(flags >= 0 ? (flags >> 27) & 1 : 0) == 1 ? 60 :
((flags >= 0 ? (flags >> 28) & 1 : 0) == 1 ? 61 :
((flags >= 0 ? (flags >> 29) & 1 : 0) == 1 ? 62 : 0));
/// Ledger: proto49 flag code over (flags) returning int.
fn proto49_flag_code(flags:int) -> int =
(flags >= 0 ? (flags >> 30) & 1 : 0) == 1 ? 65 :
((flags >= 0 ? (flags >> 31) & 1 : 0) == 1 ? 66 :
((flags >= 0 ? (flags >> 32) & 1 : 0) == 1 ? 67 : 0));
node(IntegrityGuards)
/// Ledger: genesis invalid over (record_type, seq, parent_seq) returning int.
fn genesis_invalid(record_type:int, seq:int, parent_seq:int) -> int =
record_type == 0 && (seq != 0 || parent_seq != -1) ? 1 : 0;
node(IntegrityGuards)
/// Ledger: seq non monotonic over (record_type, seq, parent_seq) returning int.
fn seq_non_monotonic(record_type:int, seq:int, parent_seq:int) -> int =
record_type != 0 && (seq <= 0 || parent_seq < 0 || seq <= parent_seq) ? 1 : 0;
node(IntegrityGuards)
/// Ledger: dag depth or ancestor bad over 5 parameters returning int.
fn dag_depth_or_ancestor_bad(record_type:int, dag_depth:int, max_dag_depth:int, ancestor_count:int, flags:int) -> int =
(flags >= 0 ? (flags >> 8) & 1 : 0) == 1 || dag_depth < 0 || max_dag_depth <= 0 || dag_depth > max_dag_depth || ancestor_count < 0 ? 1 :
(record_type == 0 && ancestor_count != 0 ? 1 :
(record_type != 0 && ancestor_count < 1 ? 1 : 0));
node(IntegrityGuards)
/// Ledger: elf tampered over (elf_flags) returning int.
fn elf_tampered(elf_flags:int) -> int = (elf_flags & 3) == 3 ? 1 : 0;
node(IntegrityGuards)
/// Ledger: elf contract bad over (status, elf_flags, proof_failed) returning int.
fn elf_contract_bad(status:int, elf_flags:int, proof_failed:int) -> int =
elf_flags == 1 || elf_flags == 2 ? 1 :
((status == 0 || status == 1) && proof_failed != 0 ? 1 : 0);
/// Ledger: proof failed negative over (proof_failed) returning int.
fn proof_failed_negative(proof_failed:int) -> int = proof_failed < 0 ? 1 : 0;
/// Ledger: elf quota bad over (record_type, elf_candidates, verified_elf_count, min_quota_pct) returning int.
fn elf_quota_bad(record_type:int, elf_candidates:int, verified_elf_count:int, min_quota_pct:int) -> int =
record_type == 3 || record_type >= 6 ? 0 :
(elf_candidates < 0 ? 1 :
(elf_candidates == 0 ? 0 :
(verified_elf_count < 0 || verified_elf_count > elf_candidates || min_quota_pct < 0 || min_quota_pct > 100 ? 1 :
(verified_elf_count * 100 < min_quota_pct * elf_candidates ? 1 : 0))));
/// Ledger: macro math bad over 5 parameters returning int.
fn macro_math_bad(record_type:int, baseline_bytes:int, macro_bytes:int, size_saved_bytes:int, ratio_x100:int) -> int =
record_type != 3 ? 0 :
(baseline_bytes <= 0 || macro_bytes <= 0 || baseline_bytes < macro_bytes ? 1 :
(size_saved_bytes != baseline_bytes - macro_bytes ? 1 :
((ratio_x100 == 0 ? 1 :
(std_abs(ratio_x100 * macro_bytes - baseline_bytes * 100) <= 5 * macro_bytes ? 1 : 0)) == 0 ? 1 : 0)));
/// Ledger: merge batch bad over (record_type, merge_branch_count, flags, ancestor_count) returning int.
fn merge_batch_bad(record_type:int, merge_branch_count:int, flags:int, ancestor_count:int) -> int =
record_type != 4 ? 0 :
(merge_branch_count < 2 || merge_branch_count > 64 || (flags >= 0 ? (flags >> 7) & 1 : 0) == 1 || ancestor_count < merge_branch_count ? 1 : 0);
/// Ledger: epoch invalid over (record_type, p14) returning int.
fn epoch_invalid(record_type:int, p14:int) -> int =
record_type == 4 ? 0 :
(p14 < 0 ? 1 :
(record_type == 0 && p14 != 0 ? 1 :
(record_type >= 6 && p14 <= 0 ? 1 : 0)));
/// Ledger: bft quorum bad over (record_type, p7, p10) returning int.
fn bft_quorum_bad(record_type:int, p7:int, p10:int) -> int =
record_type == 3 ? 0 :
(p10 < 0 ? 1 :
(record_type == 6 && (p7 < 3 || p10 > p7 || p10 * 3 < p7 * 2) ? 1 : 0));
/// Ledger: checkpoint anchor bad over (record_type, status, ancestor_count, seq) returning int.
fn checkpoint_anchor_bad(record_type:int, status:int, ancestor_count:int, seq:int) -> int =
record_type != 6 ? 0 :
(status != 4 || ancestor_count < 1 || seq <= 0 ? 1 : 0);
/// Ledger: anchored rt mismatch over (record_type, status) returning int.
fn anchored_rt_mismatch(record_type:int, status:int) -> int =
status == 4 && record_type != 6 ? 1 : 0;
/// Ledger: slash contract bad over 6 parameters returning int.
fn slash_contract_bad(record_type:int, status:int, proof_failed:int, elf_flags:int, ancestor_count:int, seq:int) -> int =
record_type == 7 ? (status != 5 || proof_failed != 0 || elf_flags != 0 || ancestor_count < 1 || seq <= 0 ? 1 : 0) :
(status == 5 ? 1 : 0);
/// Ledger: slash penalty bad over 5 parameters returning int.
fn slash_penalty_bad(record_type:int, p7:int, p8:int, p9:int, p10:int) -> int =
record_type != 7 ? 0 :
(p7 < 1 || p8 < 1 || p8 > p7 || p9 < 0 || p9 > 100 || p8 * 100 < p9 * p7 || p10 < 2 || p10 > 64 ? 1 : 0);
/// Ledger: bond contract bad over 6 parameters returning int.
fn bond_contract_bad(record_type:int, status:int, proof_failed:int, elf_flags:int, ancestor_count:int, seq:int) -> int =
record_type == 8 ? (status != 6 || proof_failed != 0 || elf_flags != 0 || ancestor_count < 1 || seq <= 0 ? 1 : 0) :
(status == 6 ? 1 : 0);
/// Ledger: bond cap and commission bad over 5 parameters returning int.
fn bond_cap_and_commission_bad(record_type:int, p7:int, p8:int, p9:int, p10:int) -> int =
record_type != 8 ? 0 :
(p7 < 10 || p8 < 0 || p8 > p7 * 10 || p9 < 0 || p9 > 20 || p10 < 2 || p10 > 28 ? 1 : 0);
/// Ledger: finality contract bad over 6 parameters returning int.
fn finality_contract_bad(record_type:int, status:int, proof_failed:int, elf_flags:int, ancestor_count:int, seq:int) -> int =
record_type == 9 ? (status != 7 || proof_failed != 0 || elf_flags != 0 || ancestor_count < 1 || seq <= 0 ? 1 : 0) :
(status == 7 ? 1 : 0);
/// Ledger: finality supermajority bad over 5 parameters returning int.
fn finality_supermajority_bad(record_type:int, p7:int, p8:int, p9:int, p10:int) -> int =
record_type != 9 ? 0 :
(p7 < 4 || p8 < 1 || p8 > p7 || p9 < 67 || p9 > 100 || p8 * 100 < p9 * p7 || p10 < 3 || p10 > 128 ? 1 : 0);
/// Ledger: gov contract bad over 6 parameters returning int.
fn gov_contract_bad(record_type:int, status:int, proof_failed:int, elf_flags:int, ancestor_count:int, seq:int) -> int =
record_type == 10 ? (status != 8 || proof_failed != 0 || elf_flags != 0 || ancestor_count < 1 || seq <= 0 ? 1 : 0) :
(status == 8 ? 1 : 0);
/// Ledger: gov tally and timelock bad over 5 parameters returning int.
fn gov_tally_and_timelock_bad(record_type:int, p7:int, p8:int, p9:int, p10:int) -> int =
record_type != 10 ? 0 :
(p7 < 10 || p8 < 1 || p8 > p7 || p9 < 51 || p9 > 100 || p8 * 100 < p9 * p7 || p10 < 3 || p10 > 30 ? 1 : 0);
/// Ledger: relay contract bad over 6 parameters returning int.
fn relay_contract_bad(record_type:int, status:int, proof_failed:int, elf_flags:int, ancestor_count:int, seq:int) -> int =
record_type == 11 ? (status != 9 || proof_failed != 0 || elf_flags != 0 || ancestor_count < 1 || seq <= 0 ? 1 : 0) :
(status == 9 ? 1 : 0);
/// Ledger: relay window and proof bad over 5 parameters returning int.
fn relay_window_and_proof_bad(record_type:int, p7:int, p8:int, p9:int, p10:int) -> int =
record_type != 11 ? 0 :
(p7 < 1 || p8 < 1 || p8 > p7 || p7 - p8 > 64 || p9 < 1 || p9 > 100 || p8 * 100 < p9 * p7 || p10 < 1 || p10 > 64 ? 1 : 0);
/// Ledger: snapshot contract bad over 6 parameters returning int.
fn snapshot_contract_bad(record_type:int, status:int, proof_failed:int, elf_flags:int, ancestor_count:int, seq:int) -> int =
record_type == 12 ? (status != 10 || proof_failed != 0 || elf_flags != 0 || ancestor_count < 1 || seq <= 0 ? 1 : 0) :
(status == 10 ? 1 : 0);
/// Ledger: snapshot chunks and retention bad over 5 parameters returning int.
fn snapshot_chunks_and_retention_bad(record_type:int, p7:int, p8:int, p9:int, p10:int) -> int =
record_type != 12 ? 0 :
(p7 < 1 || p7 > 4096 || p8 < 1 || p8 > p7 || p9 < 90 || p9 > 100 || p8 * 100 < p9 * p7 || p10 < 2 || p10 > 365 ? 1 : 0);
/// Ledger: shard contract bad over 6 parameters returning int.
fn shard_contract_bad(record_type:int, status:int, proof_failed:int, elf_flags:int, ancestor_count:int, seq:int) -> int =
record_type == 13 ? (status != 11 || proof_failed != 0 || elf_flags != 0 || ancestor_count < 1 || seq <= 0 ? 1 : 0) :
(status == 11 ? 1 : 0);
/// Ledger: shard balance and replicas bad over 5 parameters returning int.
fn shard_balance_and_replicas_bad(record_type:int, p7:int, p8:int, p9:int, p10:int) -> int =
record_type != 13 ? 0 :
(p7 < 1 || p8 < 1 || p8 > p7 || p9 < 50 || p9 > 100 || p8 * 100 < p9 * p7 || p10 < 3 || p10 > 15 ? 1 : 0);
/// Ledger: proto50 flag code over (flags) returning int.
fn proto50_flag_code(flags:int) -> int =
(flags >= 0 ? (flags >> 33) & 1 : 0) == 1 ? 70 :
((flags >= 0 ? (flags >> 34) & 1 : 0) == 1 ? 71 :
((flags >= 0 ? (flags >> 35) & 1 : 0) == 1 ? 72 : 0));
/// Ledger: audit contract bad over 6 parameters returning int.
fn audit_contract_bad(rt:int, st:int, pf:int, ef:int, anc:int, seq:int) -> int =
rt == 14 ? (st != 12 || pf != 0 || ef != 0 || anc < 1 || seq <= 0 ? 1 : 0) :
(st == 12 ? 1 : 0);
/// Ledger: audit coverage and window bad over 5 parameters returning int.
fn audit_coverage_and_window_bad(rt:int, p7:int, p8:int, p9:int, p10:int) -> int =
rt != 14 ? 0 :
(p7 < 1 || p8 < 1 || p8 > p7 || p9 < 80 || p9 > 100 || p8 * 100 < p9 * p7 || p10 < 1 || p10 > 90 ? 1 : 0);
/// Ledger: proto51 flag code over (flags) returning int.
fn proto51_flag_code(flags:int) -> int =
(flags >= 0 ? (flags >> 36) & 1 : 0) == 1 ? 75 :
((flags >= 0 ? (flags >> 37) & 1 : 0) == 1 ? 76 :
((flags >= 0 ? (flags >> 38) & 1 : 0) == 1 ? 77 : 0));
/// Ledger: rotation contract bad over 6 parameters returning int.
fn rotation_contract_bad(rt:int, st:int, pf:int, ef:int, anc:int, seq:int) -> int =
rt == 15 ? (st != 13 || pf != 0 || ef != 0 || anc < 1 || seq <= 0 ? 1 : 0) :
(st == 13 ? 1 : 0);
/// Ledger: rotation quorum and grace bad over 5 parameters returning int.
fn rotation_quorum_and_grace_bad(rt:int, p7:int, p8:int, p9:int, p10:int) -> int =
rt != 15 ? 0 :
(p7 < 3 || p8 < 1 || p8 > p7 || p9 < 67 || p9 > 100 || p8 * 100 < p9 * p7 || p10 < 2 || p10 > 60 ? 1 : 0);
/// Ledger: proto52 flag code over (flags) returning int.
fn proto52_flag_code(flags:int) -> int =
(flags >= 0 ? (flags >> 39) & 1 : 0) == 1 ? 80 :
((flags >= 0 ? (flags >> 40) & 1 : 0) == 1 ? 81 :
((flags >= 0 ? (flags >> 41) & 1 : 0) == 1 ? 82 : 0));
/// Ledger: breaker contract bad over 6 parameters returning int.
fn breaker_contract_bad(rt:int, st:int, pf:int, ef:int, anc:int, seq:int) -> int =
rt == 16 ? (st != 14 || pf != 0 || ef != 0 || anc < 1 || seq <= 0 ? 1 : 0) :
(st == 14 ? 1 : 0);
/// Ledger: breaker threshold and cooldown bad over 5 parameters returning int.
fn breaker_threshold_and_cooldown_bad(rt:int, p7:int, p8:int, p9:int, p10:int) -> int =
rt != 16 ? 0 :
(p7 < 5 || p8 < 1 || p8 > p7 || p9 < 1 || p9 > 50 || p8 * 100 < p9 * p7 || p10 < 1 || p10 > 120 ? 1 : 0);
/// Ledger: proto53 flag code over (flags) returning int.
fn proto53_flag_code(flags:int) -> int =
(flags >= 0 ? (flags >> 42) & 1 : 0) == 1 ? 85 :
((flags >= 0 ? (flags >> 43) & 1 : 0) == 1 ? 86 :
((flags >= 0 ? (flags >> 44) & 1 : 0) == 1 ? 87 : 0));
/// Ledger: limiter contract bad over 6 parameters returning int.
fn limiter_contract_bad(rt:int, st:int, pf:int, ef:int, anc:int, seq:int) -> int =
rt == 17 ? (st != 15 || pf != 0 || ef != 0 || anc < 1 || seq <= 0 ? 1 : 0) :
(st == 15 ? 1 : 0);
/// Ledger: limiter quota and window bad over 5 parameters returning int.
fn limiter_quota_and_window_bad(rt:int, p7:int, p8:int, p9:int, p10:int) -> int =
rt != 17 ? 0 :
(p7 < 10 || p8 < 1 || p8 > p7 || p9 < 50 || p9 > 100 || p8 * 100 < p9 * p7 || p10 < 1 || p10 > 3600 ? 1 : 0);
/// Ledger: proto54 flag code over (flags) returning int.
fn proto54_flag_code(flags:int) -> int =
(flags >= 0 ? (flags >> 45) & 1 : 0) == 1 ? 90 :
((flags >= 0 ? (flags >> 46) & 1 : 0) == 1 ? 91 :
((flags >= 0 ? (flags >> 47) & 1 : 0) == 1 ? 92 : 0));
/// Ledger: migration contract bad over 6 parameters returning int.
fn migration_contract_bad(rt:int, st:int, pf:int, ef:int, anc:int, seq:int) -> int =
rt == 18 ? (st != 16 || pf != 0 || ef != 0 || anc < 1 || seq <= 0 ? 1 : 0) :
(st == 16 ? 1 : 0);
/// Ledger: migration compat and steps bad over 5 parameters returning int.
fn migration_compat_and_steps_bad(rt:int, p7:int, p8:int, p9:int, p10:int) -> int =
rt != 18 ? 0 :
(p7 < 4 || p8 < 1 || p8 > p7 || p9 < 90 || p9 > 100 || p8 * 100 < p9 * p7 || p10 < 1 || p10 > 32 ? 1 : 0);
/// Ledger: proto55 flag code over (flags) returning int.
fn proto55_flag_code(flags:int) -> int =
(flags >= 0 ? (flags >> 48) & 1 : 0) == 1 ? 95 :
((flags >= 0 ? (flags >> 49) & 1 : 0) == 1 ? 96 :
((flags >= 0 ? (flags >> 50) & 1 : 0) == 1 ? 97 : 0));
/// Ledger: qc contract bad over 6 parameters returning int.
fn qc_contract_bad(rt:int, st:int, pf:int, ef:int, anc:int, seq:int) -> int =
rt == 19 ? (st != 17 || pf != 0 || ef != 0 || anc < 1 || seq <= 0 ? 1 : 0) :
(st == 17 ? 1 : 0);
/// Ledger: qc quorum and depth bad over 5 parameters returning int.
fn qc_quorum_and_depth_bad(rt:int, p7:int, p8:int, p9:int, p10:int) -> int =
rt != 19 ? 0 :
(p7 < 4 || p8 < 1 || p8 > p7 || p9 < 67 || p9 > 100 || p8 * 100 < p9 * p7 || p10 < 1 || p10 > 64 ? 1 : 0);
/// Ledger: proto56 flag code over (flags) returning int.
fn proto56_flag_code(flags:int) -> int =
(flags >= 0 ? (flags >> 51) & 1 : 0) == 1 ? 100 :
((flags >= 0 ? (flags >> 52) & 1 : 0) == 1 ? 101 :
((flags >= 0 ? (flags >> 53) & 1 : 0) == 1 ? 102 : 0));
/// Ledger: dispute contract bad over 6 parameters returning int.
fn dispute_contract_bad(rt:int, st:int, pf:int, ef:int, anc:int, seq:int) -> int =
rt == 20 ? (st != 18 || pf != 0 || ef != 0 || anc < 1 || seq <= 0 ? 1 : 0) :
(st == 18 ? 1 : 0);
/// Ledger: dispute quorum and bond bad over 5 parameters returning int.
fn dispute_quorum_and_bond_bad(rt:int, p7:int, p8:int, p9:int, p10:int) -> int =
rt != 20 ? 0 :
(p7 < 3 || p8 < 1 || p8 > p7 || p9 < 51 || p9 > 100 || p8 * 100 < p9 * p7 || p10 < 1 || p10 > 48 ? 1 : 0);
/// Ledger: proto57 flag code over (flags) returning int.
fn proto57_flag_code(flags:int) -> int =
(flags >= 0 ? (flags >> 54) & 1 : 0) == 1 ? 105 :
((flags >= 0 ? (flags >> 55) & 1 : 0) == 1 ? 106 :
((flags >= 0 ? (flags >> 56) & 1 : 0) == 1 ? 107 : 0));
/// Ledger: rollup contract bad over 6 parameters returning int.
fn rollup_contract_bad(rt:int, st:int, pf:int, ef:int, anc:int, seq:int) -> int =
rt == 21 ? (st != 19 || pf != 0 || ef != 0 || anc < 1 || seq <= 0 ? 1 : 0) :
(st == 19 ? 1 : 0);
/// Ledger: rollup coverage and span bad over 5 parameters returning int.
fn rollup_coverage_and_span_bad(rt:int, p7:int, p8:int, p9:int, p10:int) -> int =
rt != 21 ? 0 :
(p7 < 4 || p8 < 1 || p8 > p7 || p9 < 80 || p9 > 100 || p8 * 100 < p9 * p7 || p10 < 1 || p10 > 1440 ? 1 : 0);
/// Ledger: proto58 flag code over (flags) returning int.
fn proto58_flag_code(flags:int) -> int =
(flags >= 0 ? (flags >> 57) & 1 : 0) == 1 ? 110 :
((flags >= 0 ? (flags >> 58) & 1 : 0) == 1 ? 111 :
((flags >= 0 ? (flags >> 59) & 1 : 0) == 1 ? 112 : 0));
/// Ledger: backup contract bad over 6 parameters returning int.
fn backup_contract_bad(rt:int, st:int, pf:int, ef:int, anc:int, seq:int) -> int =
rt == 22 ? (st != 20 || pf != 0 || ef != 0 || anc < 1 || seq <= 0 ? 1 : 0) :
(st == 20 ? 1 : 0);
/// Ledger: backup integrity and retention bad over 5 parameters returning int.
fn backup_integrity_and_retention_bad(rt:int, p7:int, p8:int, p9:int, p10:int) -> int =
rt != 22 ? 0 :
(p7 < 2 || p8 < 1 || p8 > p7 || p9 < 95 || p9 > 100 || p8 * 100 < p9 * p7 || p10 < 7 || p10 > 365 ? 1 : 0);
/// Ledger: proto59 flag code over (flags) returning int.
fn proto59_flag_code(flags:int) -> int =
(flags >= 0 ? (flags >> 60) & 1 : 0) == 1 ? 115 :
((flags >= 0 ? (flags >> 61) & 1 : 0) == 1 ? 116 :
((f_has(flags, 4611686018427387904)) == 1 ? 117 : 0));
/// Ledger: comp contract bad over 6 parameters returning int.
fn comp_contract_bad(rt:int, st:int, pf:int, ef:int, anc:int, seq:int) -> int =
rt == 23 ? (st != 21 || pf != 0 || ef != 0 || anc < 1 || seq <= 0 ? 1 : 0) :
(st == 21 ? 1 : 0);
/// Ledger: comp controls and validity bad over 5 parameters returning int.
fn comp_controls_and_validity_bad(rt:int, p7:int, p8:int, p9:int, p10:int) -> int =
rt != 23 ? 0 :
(p7 < 5 || p8 < 1 || p8 > p7 || p9 < 90 || p9 > 100 || p8 * 100 < p9 * p7 || p10 < 1 || p10 > 365 ? 1 : 0);
/// Ledger: hi rem after 4m over (x) returning int.
fn hi_rem_after_4m(x:int) -> int = f_strip(x, 4000000);
/// Ledger: proto60 flag hi code over (rt, p14) returning int.
fn proto60_flag_hi_code(rt:int, p14:int) -> int =
rt != 24 ? 0 :
((f_has((f_strip(hi_rem_after_4m(p14), 2000000)), 1000000)) == 1 ? 120 :
((f_has(hi_rem_after_4m(p14), 2000000)) == 1 ? 121 :
((f_has(p14, 4000000)) == 1 ? 122 : 0)));
/// Ledger: settle contract bad over 6 parameters returning int.
fn settle_contract_bad(rt:int, st:int, pf:int, ef:int, anc:int, seq:int) -> int =
rt == 24 ? (st != 22 || pf != 0 || ef != 0 || anc < 1 || seq <= 0 ? 1 : 0) :
(st == 22 ? 1 : 0);
/// Ledger: settle amount and window bad over 5 parameters returning int.
fn settle_amount_and_window_bad(rt:int, p7:int, p8:int, p9:int, p10:int) -> int =
rt != 24 ? 0 :
(p7 < 10 || p8 < 1 || p8 > p7 || p9 < 90 || p9 > 100 || p8 * 100 < p9 * p7 || p10 < 1 || p10 > 30 ? 1 : 0);
/// Ledger: hi rem after 32m over (x) returning int.
fn hi_rem_after_32m(x:int) -> int = f_strip(x, 32000000);
/// Ledger: proto61 flag hi code over (rt, p14) returning int.
fn proto61_flag_hi_code(rt:int, p14:int) -> int =
rt != 25 ? 0 :
((f_has((f_strip(hi_rem_after_32m(p14), 16000000)), 8000000)) == 1 ? 125 :
((f_has(hi_rem_after_32m(p14), 16000000)) == 1 ? 126 :
((f_has(p14, 32000000)) == 1 ? 127 : 0)));
/// Ledger: rebal contract bad over 6 parameters returning int.
fn rebal_contract_bad(rt:int, st:int, pf:int, ef:int, anc:int, seq:int) -> int =
rt == 25 ? (st != 23 || pf != 0 || ef != 0 || anc < 1 || seq <= 0 ? 1 : 0) :
(st == 23 ? 1 : 0);
/// Ledger: rebal ratio and window bad over 5 parameters returning int.
fn rebal_ratio_and_window_bad(rt:int, p7:int, p8:int, p9:int, p10:int) -> int =
rt != 25 ? 0 :
(p7 < 20 || p8 < 1 || p8 > p7 || p9 < 85 || p9 > 100 || p8 * 100 < p9 * p7 || p10 < 1 || p10 > 24 ? 1 : 0);
/// Ledger: hi rem after 256m over (x) returning int.
fn hi_rem_after_256m(x:int) -> int = f_strip(x, 256000000);
/// Ledger: proto62 flag hi code over (rt, p14) returning int.
fn proto62_flag_hi_code(rt:int, p14:int) -> int =
rt != 26 ? 0 :
((f_has((f_strip(hi_rem_after_256m(p14), 128000000)), 64000000)) == 1 ? 130 :
((f_has(hi_rem_after_256m(p14), 128000000)) == 1 ? 131 :
((f_has(p14, 256000000)) == 1 ? 132 : 0)));
/// Ledger: oracle contract bad over 6 parameters returning int.
fn oracle_contract_bad(rt:int, st:int, pf:int, ef:int, anc:int, seq:int) -> int =
rt == 26 ? (st != 24 || pf != 0 || ef != 0 || anc < 1 || seq <= 0 ? 1 : 0) :
(st == 24 ? 1 : 0);
/// Ledger: oracle quorum and ttl bad over 5 parameters returning int.
fn oracle_quorum_and_ttl_bad(rt:int, p7:int, p8:int, p9:int, p10:int) -> int =
rt != 26 ? 0 :
(p7 < 5 || p8 < 1 || p8 > p7 || p9 < 67 || p9 > 100 || p8 * 100 < p9 * p7 || p10 < 1 || p10 > 60 ? 1 : 0);
/// Ledger: hi rem after 2048m over (x) returning int.
fn hi_rem_after_2048m(x:int) -> int = f_strip(x, 2048000000);
/// Ledger: proto63 flag hi code over (rt, p14) returning int.
fn proto63_flag_hi_code(rt:int, p14:int) -> int =
rt != 27 ? 0 :
((f_has((f_strip(hi_rem_after_2048m(p14), 1024000000)), 512000000)) == 1 ? 135 :
((f_has(hi_rem_after_2048m(p14), 1024000000)) == 1 ? 136 :
((f_has(p14, 2048000000)) == 1 ? 137 : 0)));
/// Ledger: vault contract bad over 6 parameters returning int.
fn vault_contract_bad(rt:int, st:int, pf:int, ef:int, anc:int, seq:int) -> int =
rt == 27 ? (st != 25 || pf != 0 || ef != 0 || anc < 1 || seq <= 0 ? 1 : 0) :
(st == 25 ? 1 : 0);
/// Ledger: vault ratio and term bad over 5 parameters returning int.
fn vault_ratio_and_term_bad(rt:int, p7:int, p8:int, p9:int, p10:int) -> int =
rt != 27 ? 0 :
(p7 < 15 || p8 < 1 || p8 > p7 || p9 < 75 || p9 > 100 || p8 * 100 < p9 * p7 || p10 < 1 || p10 > 90 ? 1 : 0);
/// Ledger: hi rem after 16384m over (x) returning int.
fn hi_rem_after_16384m(x:int) -> int = f_strip(x, 16384000000);
/// Ledger: proto64 flag hi code over (rt, p14) returning int.
fn proto64_flag_hi_code(rt:int, p14:int) -> int =
rt != 28 ? 0 :
((f_has((f_strip(hi_rem_after_16384m(p14), 8192000000)), 4096000000)) == 1 ? 140 :
((f_has(hi_rem_after_16384m(p14), 8192000000)) == 1 ? 141 :
((f_has(p14, 16384000000)) == 1 ? 142 : 0)));
/// Ledger: bridge contract bad over 6 parameters returning int.
fn bridge_contract_bad(rt:int, st:int, pf:int, ef:int, anc:int, seq:int) -> int =
rt == 28 ? (st != 26 || pf != 0 || ef != 0 || anc < 1 || seq <= 0 ? 1 : 0) :
(st == 26 ? 1 : 0);
/// Ledger: bridge amount and confirmations bad over 5 parameters returning int.
fn bridge_amount_and_confirmations_bad(rt:int, p7:int, p8:int, p9:int, p10:int) -> int =
rt != 28 ? 0 :
(p7 < 12 || p8 < 1 || p8 > p7 || p9 < 80 || p9 > 100 || p8 * 100 < p9 * p7 || p10 < 1 || p10 > 120 ? 1 : 0);
/// Ledger: hi rem after 131072m over (x) returning int.
fn hi_rem_after_131072m(x:int) -> int = f_strip(x, 131072000000);
/// Ledger: proto65 flag hi code over (rt, p14) returning int.
fn proto65_flag_hi_code(rt:int, p14:int) -> int =
rt != 29 ? 0 :
((f_has((f_strip(hi_rem_after_131072m(p14), 65536000000)), 32768000000)) == 1 ? 145 :
((f_has(hi_rem_after_131072m(p14), 65536000000)) == 1 ? 146 :
((f_has(p14, 131072000000)) == 1 ? 147 : 0)));
/// Ledger: epoch seal contract bad over 6 parameters returning int.
fn epoch_seal_contract_bad(rt:int, st:int, pf:int, ef:int, anc:int, seq:int) -> int =
rt == 29 ? (st != 27 || pf != 0 || ef != 0 || anc < 1 || seq <= 0 ? 1 : 0) :
(st == 27 ? 1 : 0);
/// Ledger: epoch seal quorum and span bad over 5 parameters returning int.
fn epoch_seal_quorum_and_span_bad(rt:int, p7:int, p8:int, p9:int, p10:int) -> int =
rt != 29 ? 0 :
(p7 < 8 || p8 < 1 || p8 > p7 || p9 < 67 || p9 > 100 || p8 * 100 < p9 * p7 || p10 < 1 || p10 > 256 ? 1 : 0);
/// Ledger: hi rem after 1048576m over (x) returning int.
fn hi_rem_after_1048576m(x:int) -> int = f_strip(x, 1048576000000);
/// Ledger: proto66 flag hi code over (rt, p14) returning int.
fn proto66_flag_hi_code(rt:int, p14:int) -> int =
rt != 30 ? 0 :
((f_has((f_strip(hi_rem_after_1048576m(p14), 524288000000)), 262144000000)) == 1 ? 150 :
((f_has(hi_rem_after_1048576m(p14), 524288000000)) == 1 ? 151 :
((f_has(p14, 1048576000000)) == 1 ? 152 : 0)));
/// Ledger: xshard contract bad over 6 parameters returning int.
fn xshard_contract_bad(rt:int, st:int, pf:int, ef:int, anc:int, seq:int) -> int =
rt == 30 ? (st != 28 || pf != 0 || ef != 0 || anc < 1 || seq <= 0 ? 1 : 0) :
(st == 28 ? 1 : 0);
/// Ledger: xshard quorum and delay bad over 5 parameters returning int.
fn xshard_quorum_and_delay_bad(rt:int, p7:int, p8:int, p9:int, p10:int) -> int =
rt != 30 ? 0 :
(p7 < 6 || p8 < 1 || p8 > p7 || p9 < 67 || p9 > 100 || p8 * 100 < p9 * p7 || p10 < 1 || p10 > 180 ? 1 : 0);
/// Ledger: hi rem after 8388608m over (x) returning int.
fn hi_rem_after_8388608m(x:int) -> int = f_strip(x, 8388608000000);
/// Ledger: proto67 flag hi code over (rt, p14) returning int.
fn proto67_flag_hi_code(rt:int, p14:int) -> int =
rt != 31 ? 0 :
((f_has((f_strip(hi_rem_after_8388608m(p14), 4194304000000)), 2097152000000)) == 1 ? 155 :
((f_has(hi_rem_after_8388608m(p14), 4194304000000)) == 1 ? 156 :
((f_has(p14, 8388608000000)) == 1 ? 157 : 0)));
/// Ledger: rent contract bad over 6 parameters returning int.
fn rent_contract_bad(rt:int, st:int, pf:int, ef:int, anc:int, seq:int) -> int =
rt == 31 ? (st != 29 || pf != 0 || ef != 0 || anc < 1 || seq <= 0 ? 1 : 0) :
(st == 29 ? 1 : 0);
/// Ledger: rent amount and epochs bad over 5 parameters returning int.
fn rent_amount_and_epochs_bad(rt:int, p7:int, p8:int, p9:int, p10:int) -> int =
rt != 31 ? 0 :
(p7 < 10 || p8 < 1 || p8 > p7 || p9 < 80 || p9 > 100 || p8 * 100 < p9 * p7 || p10 < 1 || p10 > 365 ? 1 : 0);
/// Ledger: hi rem after 67108864m over (x) returning int.
fn hi_rem_after_67108864m(x:int) -> int = f_strip(x, 67108864000000);
/// Ledger: proto68 flag hi code over (rt, p14) returning int.
fn proto68_flag_hi_code(rt:int, p14:int) -> int =
rt != 32 ? 0 :
((f_has((f_strip(hi_rem_after_67108864m(p14), 33554432000000)), 16777216000000)) == 1 ? 160 :
((f_has(hi_rem_after_67108864m(p14), 33554432000000)) == 1 ? 161 :
((f_has(p14, 67108864000000)) == 1 ? 162 : 0)));
/// Ledger: feeburn contract bad over 6 parameters returning int.
fn feeburn_contract_bad(rt:int, st:int, pf:int, ef:int, anc:int, seq:int) -> int =
rt == 32 ? (st != 30 || pf != 0 || ef != 0 || anc < 1 || seq <= 0 ? 1 : 0) :
(st == 30 ? 1 : 0);
/// Ledger: feeburn ratio and epochs bad over 5 parameters returning int.
fn feeburn_ratio_and_epochs_bad(rt:int, p7:int, p8:int, p9:int, p10:int) -> int =
rt != 32 ? 0 :
(p7 < 10 || p8 < 1 || p8 > p7 || p9 < 50 || p9 > 100 || p8 * 100 < p9 * p7 || p10 < 1 || p10 > 365 ? 1 : 0);
/// Ledger: proto71 flag hi code over (rt, p14) returning int.
fn proto71_flag_hi_code(rt:int, p14:int) -> int =
rt != 35 ? 0 :
f_hi3(p14, 8589934592000000, 175, 176, 177);
/// Ledger: upgrade contract bad over 6 parameters returning int.
fn upgrade_contract_bad(rt:int, st:int, pf:int, ef:int, anc:int, seq:int) -> int =
rt == 35 ? (st != 33 || pf != 0 || ef != 0 || anc < 1 || seq <= 0 ? 1 : 0) :
(st == 33 ? 1 : 0);
/// Ledger: upgrade ratio and epochs bad over 5 parameters returning int.
fn upgrade_ratio_and_epochs_bad(rt:int, p7:int, p8:int, p9:int, p10:int) -> int =
rt != 35 ? 0 :
(p7 < 10 || p8 < 1 || p8 > p7 || p9 < 67 || p9 > 100 || p8 * 100 < p9 * p7 || p10 < 1 || p10 > 365 ? 1 : 0);
/// Ledger: proto72 flag hi code over (rt, p14) returning int.
fn proto72_flag_hi_code(rt:int, p14:int) -> int =
rt != 36 ? 0 :
f_hi3(p14, 68719476736000000, 180, 181, 182);
/// Ledger: proto72 check over 10 parameters returning int.
fn proto72_check(rt:int, st:int, bad_hdr:int, p7:int, p8:int, p910:int) -> int =
let p9 = p910 == 4294967295 ? (0 - 1) : ((p910 >> 16) & 65535) in
let p10 = p910 == 4294967295 ? (0 - 1) : (p910 & 65535) in
rt == 36 ?
(st != 34 || bad_hdr != 0 ? 183 :
(p7 < 10 || p8 < 1 || p8 > p7 || p9 < 75 || p9 > 100 || p8 * 100 < p9 * p7 || p10 < 1 || p10 > 365 ? 184 : 0)) :
(st == 34 ? 183 : 0);
/// Ledger: proto73 flag hi code over (rt, p14) returning int.
fn proto73_flag_hi_code(rt:int, p14:int) -> int =
rt != 37 ? 0 :
f_hi3(p14, 549755813888000000, 185, 186, 187);
/// Ledger: proto73 check over 10 parameters returning int.
fn proto73_check(rt:int, st:int, bad_hdr:int, p7:int, p8:int, p910:int) -> int =
let p9 = p910 == 4294967295 ? (0 - 1) : ((p910 >> 16) & 65535) in
let p10 = p910 == 4294967295 ? (0 - 1) : (p910 & 65535) in
rt == 37 ?
(st != 35 || bad_hdr != 0 ? 188 :
(p7 < 10 || p8 < 1 || p8 > p7 || p9 < 60 || p9 > 100 || p8 * 100 < p9 * p7 || p10 < 1 || p10 > 365 ? 189 : 0)) :
(st == 35 ? 188 : 0);
/// Ledger: proto74 check over 10 parameters returning int.
fn proto74_check(rt:int, st:int, bad_hdr:int, p7:int, p8:int, p910:int) -> int =
let p9 = p910 == 4294967295 ? (0 - 1) : ((p910 >> 16) & 65535) in
let p10 = p910 == 4294967295 ? (0 - 1) : (p910 & 65535) in
rt == 38 ?
(st != 36 || bad_hdr != 0 ? 193 :
(p7 < 10 || p8 < 1 || p8 > p7 || p9 < 67 || p9 > 100 || p8 * 100 < p9 * p7 || p10 < 1 || p10 > 365 ? 194 : 0)) :
(st == 36 ? 193 : 0);
/// Ledger: proto75 check over 10 parameters returning int.
fn proto75_check(rt:int, st:int, bad_hdr:int, p7:int, p8:int, p910:int) -> int =
let p9 = p910 == 4294967295 ? (0 - 1) : ((p910 >> 16) & 65535) in
let p10 = p910 == 4294967295 ? (0 - 1) : (p910 & 65535) in
rt == 39 ?
(st != 37 || bad_hdr != 0 ? 198 :
(p7 < 10 || p8 < 1 || p8 > p7 || p9 < 75 || p9 > 100 || p8 * 100 < p9 * p7 || p10 < 1 || p10 > 365 ? 199 : 0)) :
(st == 37 ? 198 : 0);
/// Ledger: hi rem after 536870912m over (x) returning int.
fn hi_rem_after_536870912m(x:int) -> int = f_strip(x, 536870912000000);
/// Ledger: proto69 flag hi code over (rt, p14) returning int.
fn proto69_flag_hi_code(rt:int, p14:int) -> int =
rt != 33 ? 0 :
((f_has((f_strip(hi_rem_after_536870912m(p14), 268435456000000)), 134217728000000)) == 1 ? 165 :
((f_has(hi_rem_after_536870912m(p14), 268435456000000)) == 1 ? 166 :
((f_has(p14, 536870912000000)) == 1 ? 167 : 0)));
/// Ledger: claim contract bad over 6 parameters returning int.
fn claim_contract_bad(rt:int, st:int, pf:int, ef:int, anc:int, seq:int) -> int =
rt == 33 ? (st != 31 || pf != 0 || ef != 0 || anc < 1 || seq <= 0 ? 1 : 0) :
(st == 31 ? 1 : 0);
/// Ledger: claim coverage and days bad over 5 parameters returning int.
fn claim_coverage_and_days_bad(rt:int, p7:int, p8:int, p9:int, p10:int) -> int =
rt != 33 ? 0 :
(p7 < 10 || p8 < 1 || p8 > p7 || p9 < 60 || p9 > 100 || p8 * 100 < p9 * p7 || p10 < 1 || p10 > 180 ? 1 : 0);
/// Ledger: proto70 flag hi code over (rt, p14) returning int.
fn proto70_flag_hi_code(rt:int, p14:int) -> int =
rt != 34 ? 0 :
f_hi3(p14, 1073741824000000, 170, 171, 172);
/// Ledger: backstop contract bad over 6 parameters returning int.
fn backstop_contract_bad(rt:int, st:int, pf:int, ef:int, anc:int, seq:int) -> int =
rt == 34 ? (st != 32 || pf != 0 || ef != 0 || anc < 1 || seq <= 0 ? 1 : 0) :
(st == 32 ? 1 : 0);
/// Ledger: backstop ratio and epochs bad over 5 parameters returning int.
fn backstop_ratio_and_epochs_bad(rt:int, p7:int, p8:int, p9:int, p10:int) -> int =
rt != 34 ? 0 :
(p7 < 10 || p8 < 1 || p8 > p7 || p9 < 50 || p9 > 100 || p8 * 100 < p9 * p7 || p10 < 1 || p10 > 365 ? 1 : 0);
/// Ledger: p flag s over (rt) returning int.
fn p_flag_s(rt:int) -> int =
  let r4 = (rt - 147) & 3 in
  r4 == 0 ? 1000000000000 : (r4 == 1 ? 8000000000000 : (r4 == 2 ? 64000000000000 : 512000000000000));
/// Ledger: proto182 flag hi code over (rt, p14) returning int.
fn proto182_flag_hi_code(rt:int, p14:int) -> int =
  rt >= 331 && rt <= 435 ?
    let base = 1200000000000000000 + ((rt - 331) / 4) * 4000000000000000 in
    let s = p_flag_s(rt) in
    let x = p14 - base in
    x < 0 ? 0 : (f_strip(f_strip(x, s * 4), s * 2) >= s ? rt * 5 : (f_strip(x, s * 4) >= s * 2 ? rt * 5 + 1 : (x >= s * 4 ? rt * 5 + 2 : 0))) :
  ((rt >= 264 && rt <= 330) || rt == 146 ?
    let base = 1012000000000000000 + ((rt - 143) / 4) * 4000000000000000 in
    p14 < base ? 0 : f_hi3(p14 - base, p_flag_s(rt), rt * 5, rt * 5 + 1, rt * 5 + 2) : 0);
/// Ledger: proto183 flag hi code over (rt, p14) returning int.
fn proto183_flag_hi_code(rt:int, p14:int) -> int =
  rt >= 147 && rt <= 263 ?
    let base = 1016000000000000000 + ((rt - 147) / 4) * 4000000000000000 in
    p14 < base ? 0 : f_hi3(p14 - base, p_flag_s(rt), rt * 5, rt * 5 + 1, rt * 5 + 2) : 0;
/// Ledger: proto183 check over 10 parameters returning int.
fn proto183_check(rt:int, st:int, bad_hdr:int, p7:int, p8:int, p910:int) -> int =
let p9 = p910 == 4294967295 ? (0 - 1) : ((p910 >> 16) & 65535) in
let p10 = p910 == 4294967295 ? (0 - 1) : (p910 & 65535) in
(st >= 145 && st <= 433 && (rt < 147 || rt > 435 || st < rt - 2)) ? st * 5 + 13 :
(rt >= 147 && rt <= 435 ?
(st != rt - 2 || bad_hdr != 0 ? (rt - 2) * 5 + 13 :
(rent_amount_and_epochs_bad(31, p7, p8, p9, p10) == 1 ? (rt - 2) * 5 + 14 : 0)) : 0);
/// Ledger: verify tail 69 72 over 10 parameters returning int.
fn verify_tail_69_72(record_type:int, status:int, bad_hdr:int, p7:int, p8:int, p910:int) -> int =
let pf_v = bad_hdr & 1 in
let ef_v = 0 in
let anc_v = ((bad_hdr >> 1) & 1) == 0 ? 1 : 0 in
let seq_v = ((bad_hdr >> 2) & 1) == 0 ? 1 : 0 in
let bh_any = (pf_v != 0 || anc_v < 1 || seq_v <= 0) ? 1 : 0 in
let p9 = p910 == 4294967295 ? (0 - 1) : ((p910 >> 16) & 65535) in
let p10 = p910 == 4294967295 ? (0 - 1) : (p910 & 65535) in
claim_contract_bad(record_type, status, pf_v, ef_v, anc_v, seq_v) == 1 ? 168 :
(claim_coverage_and_days_bad(record_type, p7, p8, p9, p10) == 1 ? 169 :
(backstop_contract_bad(record_type, status, pf_v, ef_v, anc_v, seq_v) == 1 ? 173 :
(backstop_ratio_and_epochs_bad(record_type, p7, p8, p9, p10) == 1 ? 174 :
(upgrade_contract_bad(record_type, status, pf_v, ef_v, anc_v, seq_v) == 1 ? 178 :
(upgrade_ratio_and_epochs_bad(record_type, p7, p8, p9, p10) == 1 ? 179 :
(let _r1 = proto72_check(record_type, status, bh_any, p7, p8, p910) in _r1 != 0 ? _r1 :
(let _r2 = proto73_check(record_type, status, bh_any, p7, p8, p910) in _r2 != 0 ? _r2 :
(let _r3 = proto74_check(record_type, status, bh_any, p7, p8, p910) in _r3 != 0 ? _r3 :
(let _r4 = proto75_check(record_type, status, bh_any, p7, p8, p910) in _r4 != 0 ? _r4 :
(let _rchk = proto_chk_40_146(record_type, status, bh_any, p7, p8, p910) in _rchk != 0 ? _rchk : proto183_check(record_type, status, bh_any, p7, p8, p910)))))))))));
node(VerifyEntry)
/// Ledger: verify ledger record v74 over zero arguments.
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
(let _rfhi = proto_fhi_38_145(record_type, p14) in _rfhi != 0 ? _rfhi :
(let _r200 = proto183_flag_hi_code(record_type, p14) in _r200 != 0 ? _r200 :
(let _r201 = proto182_flag_hi_code(record_type, p14) in _r201 != 0 ? _r201 :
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
verify_tail_69_72(record_type, status, ((proof_failed != 0 || elf_flags != 0) ? 1 : 0) | ((ancestor_count < 1 ? 1 : 0) << 1) | ((seq <= 0 ? 1 : 0) << 2), p7, p8, (((p9) < 0 || (p9) > 100 || (p10) < 1 || (p10) > 365) ? 4294967295 : (((p9) << 16) | ((p10) & 65535))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))));

// === PILLAR 5 EXECUTABLE PRODUCTION LAWS (+0 B in prod ELF) ===

law live_repo_bit_blocks_dirty {
  binds: inv_live_repo_ok;
  when: flags == 1 || flags == 3;
  must: result == 0;
  forbid: result == 1;
  witness: (1) => 0;
  witness: (3) => 0;
}

law sha256_mismatch_rejected {
  binds: inv_sha256_ok;
  when: flags == 2 || flags == 3;
  must: result == 0;
  forbid: result == 1;
  witness: (2) => 0;
  witness: (3) => 0;
}

law elf_tamper_always_flagged {
  binds: elf_tampered;
  when: elf_flags == 3;
  must: result == 1;
  forbid: result == 0;
  witness: (3) => 1;
}

law genesis_requires_parent_minus_one {
  binds: genesis_invalid;
  when: record_type == 0 && parent_seq == 0;
  must: result == 1;
  forbid: result == 0;
  witness: (0, 0, 0) => 1;
  witness: (0, 1, -1) => 1;
}

law seq_must_be_strictly_monotonic {
  binds: seq_non_monotonic;
  when: record_type != 0 && seq <= parent_seq;
  must: result == 1;
  forbid: result == 0;
  witness: (1, 5, 5) => 1;
  witness: (2, 3, 7) => 1;
}

law verify_entry_zero_rejects_bad_genesis {
  binds: verify_ledger_record_v74;
  when: record_type == 0 && seq == 0 && parent_seq == 0;
  must: result == LedgerVerdict::GenesisInvalid;
  forbid: result == LedgerVerdict::Ok;
  witness: (0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0) => LedgerVerdict::GenesisInvalid;
}
