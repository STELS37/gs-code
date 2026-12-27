// std/frame_abi_triad_verifier.gs — Pure-GS zero-libc unified Frame-ABI v1 triad verifier.
// Covers Master Plan §5 triad: Office 2048 (id=1, n=2048), GreenChat 256 (id=2, n=256), Slteshka 256 (id=3, n=256).
// Local/training contour ONLY. All functions <= 6 args (SysV / pure-GS ABI v1 compliant).
//
// op == 1: Unified triad receipt-chain verifier (--regions 1 --scalars 0 --geo 64,0,0,0,0,0,0,0 --region-result):
//   - header magic/version/opcode/domain_count (rc=1)
//   - domain id & exact order (rc=2)
//   - item counts & non-zero receipts/metrics (rc=3)
//   - membership fingerprints present & evolve v1->v2 (rc=4)
//   - source/sensor identity preserved v1==v2 (rc=5)
//   - policy evolution v2 > v1 & receipt changes (rc=6)
//   - atomic export flag (rc=7)
//   - byte-for-byte v1 history hash & receipt linkage (rc=8)
//   - cross-domain receipt/membership separation (rc=9)
//
// op == 2: Staging consumer gs-local-activation-receipt/v2 linkage verifier (fail-closed):
//   - receipt schema == 2 (rejects v1 downgrade) (rc=11)
//   - valid (operation, state) pair: (1,1) Confirmed activate or (2,2) RolledBackConfirmed rollback (rc=12)
//   - triad_chain_fp31 > 0 && receipt_proof_fp31 == triad_chain_fp31 (rc=13)
//   - artifact_sha31 > 0 && expected_elf_sha31 == artifact_sha31 (rc=14)
//   - independent_confirming_request ok == 1 (rc=15)
//   - atomic/idempotency/local-contour/transitions/rollback flags all set (rc=16)
//   - non-zero triad domain fingerprint bindings d0, d1, d2 (rc=17)
//   - non-zero consumer_fp31, idem_key_fp31 & valid prev_version_ok (rc=18)

import "std/frame_abi_contract_core.gs"

/// Returns the total expected item count (2560) across all three triad domains.
fn triad_total_expected_items() -> int = 2560;

/// Returns the error code for cross-domain identity collisions (9).
fn triad_err_collision() -> int = 9;

/// Returns the activation error code for schema mismatch (11).
fn triad_act_err_schema() -> int = 11;
/// Returns the activation error code for invalid proof linkage (13).
fn triad_act_err_proof_link() -> int = 13;
/// Returns the activation error code for missing confirmation (15).
fn triad_act_err_confirm() -> int = 15;
/// Returns the activation error code for domain binding failure (17).
fn triad_act_err_domain_bind() -> int = 17;
/// Returns the activation error code for identity mismatch (18).
fn triad_act_err_identity() -> int = 18;

/// Returns the expected item count for triad domain index d (2048/256/256).
fn triad_expected_count(d:int) -> int =
  d == 0 ? 2048 : (d == 1 ? 256 : (d == 2 ? 256 : 0));

/// Delegates 64-bit state mixing to the shared frame_abi_mix64 primitive.
fn triad_mix64(x: int) -> int = frame_abi_mix64(x);

/// Delegates error frame construction to frame_abi_f_err.
fn triad_f_err(frame: ints, status: int) -> ints = frame_abi_f_err(frame, status);

/// Validates counts and bounds for triad domain d in the frame.
fn triad_validate_domain_step(acc: int, d: int, frame: ints) -> int =
  acc != 0 ? acc :
  let base = 8 + d * 14 in
  let did = ints_get(frame, base + 0, 0) in
  let cnt = ints_get(frame, base + 1, 0) in
  let v1ver = ints_get(frame, base + 2, 0) in
  let v2ver = ints_get(frame, base + 3, 0) in
  let v1rcpt = ints_get(frame, base + 4, 0) in
  let v2rcpt = ints_get(frame, base + 5, 0) in
  let v1mfp = ints_get(frame, base + 6, 0) in
  let v2mfp = ints_get(frame, base + 7, 0) in
  let v1sfp = ints_get(frame, base + 8, 0) in
  let v2sfp = ints_get(frame, base + 9, 0) in
  let v1exp = ints_get(frame, base + 10, 0) in
  let v1re = ints_get(frame, base + 11, 0) in
  let flg = ints_get(frame, base + 12, 0) in
  let met = ints_get(frame, base + 13, 0) in
  did != (d + 1) ? 2 :
  (cnt != triad_expected_count(d) || met <= 0 ? 3 :
  (v1ver < 1 || v2ver <= v1ver || v1rcpt <= 0 || v2rcpt <= 0 || v1rcpt == v2rcpt ? 6 :
  (v1mfp <= 0 || v2mfp <= 0 || v1mfp == v2mfp ? 4 :
  (v1sfp <= 0 || v2sfp != v1sfp ? 5 :
  ((flg & 1) != 1 ? 7 :
  ((v1exp <= 0 || v1exp != v1re || (flg & 2) != 2) ? 8 : 0))))));

/// Checks that the three triad domains have no colliding identity roots.
fn triad_check_collisions(frame: ints) -> int =
  let b0 = 8 in
  let b1 = 22 in
  let b2 = 36 in
  let r0_1 = ints_get(frame, b0 + 4, 0) in
  let r1_1 = ints_get(frame, b1 + 4, 0) in
  let r2_1 = ints_get(frame, b2 + 4, 0) in
  let r0_2 = ints_get(frame, b0 + 5, 0) in
  let r1_2 = ints_get(frame, b1 + 5, 0) in
  let r2_2 = ints_get(frame, b2 + 5, 0) in
  let m0_1 = ints_get(frame, b0 + 6, 0) in
  let m1_1 = ints_get(frame, b1 + 6, 0) in
  let m2_1 = ints_get(frame, b2 + 6, 0) in
  (r0_1 == r1_1 || r0_1 == r2_1 || r1_1 == r2_1 ||
   r0_2 == r1_2 || r0_2 == r2_2 || r1_2 == r2_2 ||
   m0_1 == m1_1 || m0_1 == m2_1 || m1_1 == m2_1) ? triad_err_collision() : 0;

/// Computes the salted fingerprint for triad domain d inside frame.
fn triad_domain_fp(frame: ints, d: int, salt: int) -> int =
  let base = 8 + d * 14 in
  let h0 = triad_mix64(ints_get(frame, base + 0, 0) * 1009 + ints_get(frame, base + 1, 0) * 37 + salt) in
  let h1 = triad_mix64(h0 ^ (ints_get(frame, base + 4, 0) + ints_get(frame, base + 5, 0) * 7)) in
  let h2 = triad_mix64(h1 ^ (ints_get(frame, base + 6, 0) ^ ints_get(frame, base + 7, 0))) in
  triad_mix64(h2 ^ (ints_get(frame, base + 8, 0) * 13 + ints_get(frame, base + 10, 0) * 17)) & 2147483647;

/// Folds domain d source digest into the triad source hash chain.
fn triad_source_chain_step(acc: int, d: int, frame: ints) -> int =
  let base = 8 + d * 14 in
  triad_mix64(acc ^ (ints_get(frame, base + 8, 0) * 31 + (d + 1) * 97)) & 2147483647;

/// Folds domain d membership digest into the triad member hash chain.
fn triad_member_chain_step(acc: int, d: int, frame: ints) -> int =
  let base = 8 + d * 14 in
  triad_mix64(acc ^ (ints_get(frame, base + 6, 0) ^ (ints_get(frame, base + 7, 0) * 5))) & 2147483647;

/// Folds domain d history digest into the triad history hash chain.
fn triad_history_chain_step(acc: int, d: int, frame: ints) -> int =
  let base = 8 + d * 14 in
  triad_mix64(acc ^ (ints_get(frame, base + 10, 0) * 41 + ints_get(frame, base + 2, 0) * 7 + ints_get(frame, base + 3, 0) * 11)) & 2147483647;

/// Computes and writes the combined triad commit hashes into frame.
fn triad_commit(frame: ints) -> ints =
  let salt = ints_get(frame, 4, 0) in
  let d0 = triad_domain_fp(frame, 0, salt) in
  let d1 = triad_domain_fp(frame, 1, salt) in
  let d2 = triad_domain_fp(frame, 2, salt) in
  let sfp = iterate(triad_source_chain_step, 3, salt, frame) in
  let mfp = iterate(triad_member_chain_step, 3, salt, frame) in
  let hfp = iterate(triad_history_chain_step, 3, salt, frame) in
  let c0 = triad_mix64(d0 ^ (d1 * 7 + d2 * 13)) in
  let c1 = triad_mix64(c0 ^ (sfp * 17 + mfp * 19)) in
  let rcpt = triad_mix64(c1 ^ (hfp * 23 + salt)) & 2147483647 in
  let f0 = ints_set(frame, 0, 1196639793) in
  let f1 = ints_set(f0, 1, 0) in
  let f2 = ints_set(f1, 2, 10) in
  let f3 = ints_set(f2, 3, rcpt) in
  let f4 = ints_set(f3, 4, 3) in
  let f5 = ints_set(f4, 5, triad_total_expected_items()) in
  let f6 = ints_set(f5, 6, d0) in
  let f7 = ints_set(f6, 7, d1) in
  let f8 = ints_set(f7, 8, d2) in
  let f9 = ints_set(f8, 9, sfp) in
  let f10 = ints_set(f9, 10, mfp) in
  let f11 = ints_set(f10, 11, hfp) in
  let f12 = ints_set(f11, 12, salt) in
  ints_set(f12, 13, rcpt);

/// Computes and writes the activation commit hashes into frame.
fn triad_act_commit(frame: ints) -> ints =
  let salt = ints_get(frame, 4, 0) in
  let op_kind = ints_get(frame, 6, 0) in
  let triad_fp = ints_get(frame, 8, 0) in
  let art_sha = ints_get(frame, 10, 0) in
  let d0 = ints_get(frame, 15, 0) in
  let d1 = ints_get(frame, 16, 0) in
  let d2 = ints_get(frame, 17, 0) in
  let cons_fp = ints_get(frame, 18, 0) in
  let idem_fp = ints_get(frame, 19, 0) in
  let a0 = triad_mix64(triad_fp ^ (art_sha * 7 + op_kind * 13 + salt)) in
  let a1 = triad_mix64(a0 ^ (d0 * 17 + d1 * 19 + d2 * 23)) in
  let act_rcpt = triad_mix64(a1 ^ (cons_fp * 29 + idem_fp * 31)) & 2147483647 in
  let f0 = ints_set(frame, 0, 1196639793) in
  let f1 = ints_set(f0, 1, 0) in
  let f2 = ints_set(f1, 2, 20) in
  let f3 = ints_set(f2, 3, act_rcpt) in
  let f4 = ints_set(f3, 4, 2) in
  let f5 = ints_set(f4, 5, op_kind) in
  let f6 = ints_set(f5, 6, triad_fp) in
  let f7 = ints_set(f6, 7, art_sha) in
  let f8 = ints_set(f7, 8, cons_fp) in
  let f9 = ints_set(f8, 9, idem_fp) in
  let f10 = ints_set(f9, 10, d0) in
  let f11 = ints_set(f10, 11, d1) in
  let f12 = ints_set(f11, 12, salt) in
  ints_set(f12, 13, act_rcpt);

/// Verifies receipt version, proof link, confirmation, and binding on activation.
fn triad_verify_activation_frame(frame: ints) -> ints =
  let rcpt_ver = ints_get(frame, 5, 0) in
  let op_kind = ints_get(frame, 6, 0) in
  let state_code = ints_get(frame, 7, 0) in
  let triad_fp = ints_get(frame, 8, 0) in
  let proof_fp = ints_get(frame, 9, 0) in
  let art_sha = ints_get(frame, 10, 0) in
  let exp_sha = ints_get(frame, 11, 0) in
  let prev_ok = ints_get(frame, 12, 0) in
  let confirm_ok = ints_get(frame, 13, 0) in
  let flags = ints_get(frame, 14, 0) in
  let d0 = ints_get(frame, 15, 0) in
  let d1 = ints_get(frame, 16, 0) in
  let d2 = ints_get(frame, 17, 0) in
  let cons_fp = ints_get(frame, 18, 0) in
  let idem_fp = ints_get(frame, 19, 0) in
  let valid_op_state = (op_kind == 1 && state_code == 1) || (op_kind == 2 && state_code == 2) in
  rcpt_ver != 2 ? triad_f_err(frame, triad_act_err_schema()) :
  (!valid_op_state ? triad_f_err(frame, 12) :
  ((triad_fp <= 0 || proof_fp != triad_fp) ? triad_f_err(frame, triad_act_err_proof_link()) :
  ((art_sha <= 0 || exp_sha != art_sha) ? triad_f_err(frame, 14) :
  (confirm_ok != 1 ? triad_f_err(frame, triad_act_err_confirm()) :
  ((flags & 31) != 31 ? triad_f_err(frame, 16) :
  ((d0 <= 0 || d1 <= 0 || d2 <= 0) ? triad_f_err(frame, triad_act_err_domain_bind()) :
  ((cons_fp <= 0 || idem_fp <= 0 || prev_ok != 1) ? triad_f_err(frame, triad_act_err_identity()) :
  triad_act_commit(frame))))))));

/// Top-level verifier for a triad frame header, domains, collisions, and commit.
fn triad_verify_frame(frame: ints) -> ints =
  let magic = ints_get(frame, 0, 0) in
  let ver = ints_get(frame, 1, 0) in
  let op = ints_get(frame, 2, 0) in
  let nd = ints_get(frame, 3, 0) in
  magic != 1196639793 || ver != 1 || nd != 3 ? triad_f_err(frame, 1) :
  (op == 2 ? triad_verify_activation_frame(frame) :
  (op != 1 ? triad_f_err(frame, 1) :
  let vrc = iterate(triad_validate_domain_step, 3, 0, frame) in
  vrc != 0 ? triad_f_err(frame, vrc) :
  let crc = triad_check_collisions(frame) in
  crc != 0 ? triad_f_err(frame, crc) : triad_commit(frame)));
