// Pillar 5 Zero-MD Pure-GS Deterministic Replay Trace Verifier
// Spec: docs/PILLAR5_ZERO_MD_SPEC.md section 5 (gs replay)
// Zero-libc Region ABI (stdin: i64 count=16 + 16 x i32 LE; stdout: 16 x i32 LE):
//   gs_driver_p3.elf --det-compile p5_replay_trace_gate.gs p5_replay_trace_gate.elf \
//     --ordinal -1 --regions 1 --scalars 0 --geo 16,0,0 --region-result
//
// Input frame words (ints_get(buf, idx, 0)):
//   [0]  trace_id          : unique positive trace identifier (> 0)
//   [1]  law_hash_expected : expected bound law-set hash tag
//   [2]  law_hash_observed : observed bound law-set hash tag
//   [3]  elf_hash_expected : expected reference ELF64 hash tag
//   [4]  elf_hash_observed : observed candidate ELF64 hash tag
//   [5]  obs_w0            : observed output word 0
//   [6]  obs_w1            : observed output word 1
//   [7]  obs_w2            : observed output word 2
//   [8]  obs_w3            : observed output word 3
//   [9]  exp_w0            : golden expected output word 0
//   [10] exp_w1            : golden expected output word 1
//   [11] exp_w2            : golden expected output word 2
//   [12] exp_w3            : golden expected output word 3
//   [13] flags             : bit0=enforce_law_hash, bit1=enforce_elf_hash, bit2=check_mvpn_golden
//   [14] mvpn_packed       : pick(0..3) | (quic_ok<<4) | (loss_pct<<8) | (rtt<<16)
//   [15] reserved          : 0
//
// Output frame words (written in-place via ints_set):
//   [0] verdict            : 0=PASS, else exact violation code
//   [1] rule_id            : 0=OK, 1=trace_meta, 2=law_hash_drift, 3=elf_hash_drift, 4=output_divergence, 5=golden_model_mismatch
//   [2] mismatch_mask      : bitmask of divergent words (bit0..bit3)
//   [3] obs_digest         : deterministic 31-bit rolling mix of obs_w0..obs_w3
//   [4] exp_digest         : deterministic 31-bit rolling mix of exp_w0..exp_w3
//   [5] checks_passed      : number of replay checks passed (5 on full PASS)
//   [6] trace_id           : echoed trace identifier
//   [7] replay_magic       : 55007
//
// Violation codes:
//   0    : PASS
//   7001 : ERR_REPLAY_TRACE_ID_INVALID
//   7002 : VIOLATION_REPLAY_LAW_HASH_DRIFT
//   7003 : VIOLATION_REPLAY_ELF_HASH_DRIFT
//   7004 : VIOLATION_REPLAY_OUTPUT_DIVERGENCE
//   7005 : VIOLATION_REPLAY_GOLDEN_MODEL_MISMATCH

fn rep_mix(h: int, x: int) -> int =
  ((h ^ x) * 16777619) & 2147483647;

fn rep_digest4(w0: int, w1: int, w2: int, w3: int) -> int =
  let h0 = 2166136261 & 2147483647 in
  let h1 = rep_mix(h0, w0) in
  let h2 = rep_mix(h1, w1) in
  let h3 = rep_mix(h2, w2) in
  rep_mix(h3, w3);

fn rep_mvpn_transport(quic_ok: int, loss_pct: int, rtt: int) -> int =
  quic_ok == 1 && loss_pct <= 5 && rtt <= 200 ? 2 :
  (quic_ok == 0 || loss_pct >= 15 ? 3 : 1);

fn p5_replay_verify_main(buf: ints) -> ints =
  let trace_id = ints_get(buf, 0, 0) in
  let law_exp = ints_get(buf, 1, 0) in
  let law_obs = ints_get(buf, 2, 0) in
  let elf_exp = ints_get(buf, 3, 0) in
  let elf_obs = ints_get(buf, 4, 0) in
  let obs_w0 = ints_get(buf, 5, 0) in
  let obs_w1 = ints_get(buf, 6, 0) in
  let obs_w2 = ints_get(buf, 7, 0) in
  let obs_w3 = ints_get(buf, 8, 0) in
  let exp_w0 = ints_get(buf, 9, 0) in
  let exp_w1 = ints_get(buf, 10, 0) in
  let exp_w2 = ints_get(buf, 11, 0) in
  let exp_w3 = ints_get(buf, 12, 0) in
  let flags = ints_get(buf, 13, 0) in
  let packed = ints_get(buf, 14, 0) in
  let enf_law = flags & 1 in
  let enf_elf = (flags >> 1) & 1 in
  let enf_mvpn = (flags >> 2) & 1 in
  let quic_ok = (packed >> 4) & 1 in
  let loss_pct = (packed >> 8) & 255 in
  let rtt = (packed >> 16) & 65535 in
  let model_tr = rep_mvpn_transport(quic_ok, loss_pct, rtt) in
  let mm =
    (obs_w0 != exp_w0 ? 1 : 0) |
    (obs_w1 != exp_w1 ? 2 : 0) |
    (obs_w2 != exp_w2 ? 4 : 0) |
    (obs_w3 != exp_w3 ? 8 : 0) in
  let obs_d = rep_digest4(obs_w0, obs_w1, obs_w2, obs_w3) in
  let exp_d = rep_digest4(exp_w0, exp_w1, exp_w2, exp_w3) in
  let meta_err = trace_id <= 0 ? 7001 : 0 in
  let law_err = enf_law == 1 && law_obs != law_exp ? 7002 : 0 in
  let elf_err = enf_elf == 1 && elf_obs != elf_exp ? 7003 : 0 in
  let div_err = mm != 0 ? 7004 : 0 in
  let mod_err = enf_mvpn == 1 && obs_w0 != model_tr ? 7005 : 0 in
  let verdict = meta_err != 0 ? meta_err :
    (law_err != 0 ? law_err :
    (elf_err != 0 ? elf_err :
    (div_err != 0 ? div_err :
    (mod_err != 0 ? mod_err : 0)))) in
  let rule_id = meta_err != 0 ? 1 :
    (law_err != 0 ? 2 :
    (elf_err != 0 ? 3 :
    (div_err != 0 ? 4 :
    (mod_err != 0 ? 5 : 0)))) in
  let passed = (meta_err == 0 ? 1 : 0) + (law_err == 0 ? 1 : 0) + (elf_err == 0 ? 1 : 0) + (div_err == 0 ? 1 : 0) + (mod_err == 0 ? 1 : 0) in
  let b0 = ints_set(buf, 0, verdict) in
  let b1 = ints_set(b0, 1, rule_id) in
  let b2 = ints_set(b1, 2, mm) in
  let b3 = ints_set(b2, 3, obs_d) in
  let b4 = ints_set(b3, 4, exp_d) in
  let b5 = ints_set(b4, 5, passed) in
  let b6 = ints_set(b5, 6, trace_id) in
  ints_set(b6, 7, 55007);
