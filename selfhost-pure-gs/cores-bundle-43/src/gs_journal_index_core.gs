// Pure-GS journal index checkpoint recovery, compaction & ratio policy core
// Extracted from gs-code/src/native-journal-index.mjs (9,764 B, 162 L, io=0)
// Compiler: stack101-s3-unblock/gen4 (zero libc, static ELF64, dynamic_section=false)
// ABI: 8 non-negative u64 scalars (op, s1..s7) -> 1 signed i64 scalar
//
// Ops:
//   0: ji_config_ok(min_rec, ratio_bps, base_rev, base_rec, through_rev, proof_min)
//   1: ji_in_generation(cp_rev, base_rev, through_rev)
//   2: ji_envelope_ok(schema_ok, base_ok, cp_rev, base_rev, hash_ok, raw_bytes, mode_ok)
//   3: ji_source_mode_code(auth_src, has_proof)               // 1=demand, 0=full
//   4: ji_restore_prefix_ok(enabled, has_cp, cp_rev, base_rev, through_rev)
//   5: ji_target_rev(base_rev, auto_compact, sealed_rev, through_rev)
//   6: ji_minimum_delta_num(base_rec, head_rev, base_rev)     // base_rec+head-base+1
//   7: ji_minimum_records(min_rec, half_ceil)                 // max(min_rec, half_ceil)
//   8: ji_initial_retained(has_base, restored, base_rec, target, base_rev, min_rec)
//   9: ji_should_build(init_ret, target, head_rev, min_rec, has_cp, cp_rev)
//  10: ji_at_rev_ready(has_source, head_rev, target)
//  11: ji_replay_consistent(gen_ok, base_ok, target_ok, restored_ok)
//  12: ji_attach_proof(bytes, min_bytes, committed_files)
//  13: ji_estimate_bytes(cand_bytes, json_bytes)              // cand + json + 512
//  14: ji_ratio_accept(estimate, source_bytes, max_ratio_bps) // est*10000 <= src*bps
//  15: ji_status_source_mode(has_proof)                       // 1=committed, 0=full

fn ji_max2(a: int, b: int) -> int =
  (b > a) ? b : a;

fn ji_config_ok(min_rec: int, ratio_bps: int, base_rev: int, base_rec: int, through_rev: int, proof_min: int) -> int =
  (min_rec >= 1 && ratio_bps > 0 && base_rev >= 0 && base_rec >= 0 &&
   through_rev >= base_rev && proof_min >= 0) ? 1 : 0;

fn ji_in_generation(cp_rev: int, base_rev: int, through_rev: int) -> int =
  (cp_rev >= base_rev && cp_rev <= through_rev) ? 1 : 0;

fn ji_envelope_ok(schema_ok: int, base_ok: int, cp_rev: int, base_rev: int, hash_ok: int, raw_bytes: int, mode_ok: int) -> int =
  (schema_ok != 0 && base_ok != 0 && cp_rev >= base_rev &&
   hash_ok != 0 && raw_bytes >= 1 && mode_ok != 0) ? 1 : 0;

fn ji_source_mode_code(auth_src: int, has_proof: int) -> int =
  (auth_src != 0 && has_proof != 0) ? 1 : 0;

fn ji_restore_prefix_ok(enabled: int, has_cp: int, cp_rev: int, base_rev: int, through_rev: int) -> int =
  (enabled != 0 && has_cp != 0 && cp_rev >= base_rev && cp_rev <= through_rev) ? 1 : 0;

fn ji_target_rev(base_rev: int, auto_compact: int, sealed_rev: int, through_rev: int) -> int =
  ji_max2(base_rev, (auto_compact != 0) ? sealed_rev : through_rev);

fn ji_minimum_delta_num(base_rec: int, head_rev: int, base_rev: int) -> int =
  base_rec + head_rev - base_rev + 1;

fn ji_minimum_records(min_rec: int, half_ceil: int) -> int =
  ji_max2(min_rec, half_ceil);

fn ji_initial_retained(has_base: int, restored: int, base_rec: int, target: int, base_rev: int, min_rec: int) -> int =
  (has_base != 0 && restored == 0 && base_rec + target - base_rev >= min_rec) ? 1 : 0;

fn ji_should_build(init_ret: int, target: int, head_rev: int, min_rec: int, has_cp: int, cp_rev: int) -> int =
  ((init_ret != 0 || target >= head_rev + min_rec) && target >= head_rev &&
   (has_cp == 0 || target > cp_rev)) ? 1 : 0;

fn ji_at_rev_ready(has_source: int, head_rev: int, target: int) -> int =
  (has_source != 0 && head_rev == target) ? 1 : 0;

fn ji_replay_consistent(gen_ok: int, base_ok: int, target_ok: int, restored_ok: int) -> int =
  (gen_ok != 0 && base_ok != 0 && target_ok != 0 && restored_ok != 0) ? 1 : 0;

fn ji_attach_proof(bytes: int, min_bytes: int, committed_files: int) -> int =
  (bytes >= min_bytes || committed_files > 0) ? 1 : 0;

fn ji_estimate_bytes(cand_bytes: int, json_bytes: int) -> int =
  cand_bytes + json_bytes + 512;

fn ji_ratio_accept(estimate: int, source_bytes: int, max_ratio_bps: int) -> int =
  (estimate * 10000 <= source_bytes * max_ratio_bps) ? 1 : 0;

fn ji_status_source_mode(has_proof: int) -> int =
  (has_proof != 0) ? 1 : 0;

fn ji_lo(op: int, s1: int, s2: int, s3: int, s4: int, s5: int, s6: int, s7: int) -> int =
  (op == 0) ? ji_config_ok(s1, s2, s3, s4, s5, s6) :
  ((op == 1) ? ji_in_generation(s1, s2, s3) :
  ((op == 2) ? ji_envelope_ok(s1, s2, s3, s4, s5, s6, s7) :
  ((op == 3) ? ji_source_mode_code(s1, s2) :
  ((op == 4) ? ji_restore_prefix_ok(s1, s2, s3, s4, s5) :
  ((op == 5) ? ji_target_rev(s1, s2, s3, s4) :
  ((op == 6) ? ji_minimum_delta_num(s1, s2, s3) : ji_minimum_records(s1, s2)))))));

fn ji_hi(op: int, s1: int, s2: int, s3: int, s4: int, s5: int, s6: int) -> int =
  (op == 8) ? ji_initial_retained(s1, s2, s3, s4, s5, s6) :
  ((op == 9) ? ji_should_build(s1, s2, s3, s4, s5, s6) :
  ((op == 10) ? ji_at_rev_ready(s1, s2, s3) :
  ((op == 11) ? ji_replay_consistent(s1, s2, s3, s4) :
  ((op == 12) ? ji_attach_proof(s1, s2, s3) :
  ((op == 13) ? ji_estimate_bytes(s1, s2) :
  ((op == 14) ? ji_ratio_accept(s1, s2, s3) :
  ((op == 15) ? ji_status_source_mode(s1) : -1)))))));

fn main(op: int, s1: int, s2: int, s3: int, s4: int, s5: int, s6: int, s7: int) -> int =
  (op <= 7) ? ji_lo(op, s1, s2, s3, s4, s5, s6, s7) : ji_hi(op, s1, s2, s3, s4, s5, s6);
