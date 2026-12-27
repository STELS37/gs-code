// std/greenchat_e2e_contract.gs — Pure-GS zero-libc contract for GreenChat E2E slice (local/training contour).
// Shares the exact typed contract & Frame-ABI v1 batch pattern as std/office_2048_contract.gs.
// Covers: channel/source validation, policy decision (v1/v2+), integer retention calculation,
// order/identity-sensitive message digest (catches identical-count/score substitutions),
// batch integrity & history preservation gates, AND single-call Frame-ABI batch execution (up to 256 messages).

import "std/frame_abi_contract_core.gs"

/// Returns 1 if channel_id is in the valid GreenChat range 1..4.
fn gc_channel_valid(channel_id:int) -> int =
  (channel_id >= 1 && channel_id <= 4) ? 1 : 0;

/// Returns 1 if src_id is in the valid GreenChat source range 1..4.
fn gc_source_valid(src_id:int) -> int =
  (src_id >= 1 && src_id <= 4) ? 1 : 0;

/// Delegates 64-bit state mixing to frame_abi_mix64.
fn gc_mix64(x: int) -> int = frame_abi_mix64(x);

/// Evaluates message moderation policy flags and returns the decision code.
fn gc_policy_decide(risk_score:int, channel_id:int, escalate_thr:int, policy_ver:int, pii_flag:int, spam_flag:int) -> int =
  (gc_channel_valid(channel_id) == 0 || risk_score < 0 || risk_score > 1000 ||
   escalate_thr < 0 || escalate_thr > 1000 || policy_ver < 1 || ((pii_flag | spam_flag) & -2) != 0) ? -1 :
  let quarantine_thr = escalate_thr > 200 ? escalate_thr - 200 : 0 in
  let block_thr = escalate_thr + 150 > 1000 ? 1000 : escalate_thr + 150 in
  ((spam_flag == 1 && risk_score >= block_thr) || (pii_flag == 1 && channel_id == 1) ? 0 :
  ((pii_flag == 1 || risk_score >= escalate_thr) ? 1 :
  ((spam_flag == 1 || risk_score >= quarantine_thr) ? 2 : 3)));

/// Computes retention period in days from decision code and base_days.
fn gc_retention_days(dec:int, base_days:int) -> int =
  (dec < 0 || dec > 3 || base_days < 1) ? -1 :
  (dec == 1 ? base_days * 4 :
  (dec == 2 ? base_days * 2 :
  (dec == 0 ? (base_days < 7 ? 7 : base_days) : base_days)));

/// Computes a salted digest for one GreenChat message record.
fn gc_msg_digest(msg_id:int, risk_score:int, channel_id:int, dec:int, src_id:int, salt:int) -> int =
  (msg_id < 1 || risk_score < 0 || gc_channel_valid(channel_id) == 0 ||
   dec < 0 || dec > 3 || gc_source_valid(src_id) == 0) ? -1 :
  let h1 = gc_mix64(msg_id * 1013 + channel_id * 41 + src_id * 11 + salt) in
  let h2 = gc_mix64(h1 ^ (risk_score * 263 + dec * 101)) in
  h2 & 2147483647;

/// Verifies batch count, membership fingerprint, source fingerprint, and channel flags.
fn gc_check_batch_integrity(count_ok:int, member_fp:int, ref_fp:int, src_fp:int, ref_src_fp:int, chan_ok:int) -> int =
  chan_ok != 1 ? 2 :
  (count_ok != 1 ? 3 :
  (member_fp != ref_fp ? 4 :
  (src_fp != ref_src_fp ? 5 : 0)));

/// Checks version monotonicity, hash preservation, receipt linkage, and atomicity.
fn gc_check_history_preserved(old_ver:int, new_ver:int, old_hash:int, reread_hash:int, receipt_linked:int, atomic_ok:int) -> int =
  (old_ver < 1 || new_ver <= old_ver) ? 6 :
  (atomic_ok != 1 ? 7 :
  ((old_hash != reread_hash || receipt_linked != 1) ? 8 : 0));

/// Dispatches GreenChat scalar contract verification checks by numeric opcode.
fn gc_scalar_main(op:int, a:int, b:int, c:int, d:int, e:int) -> int =
  op == 0 ? 1 :
  (op == 1 ? 256 :
  (op == 2 ? gc_channel_valid(a) :
  (op == 3 ? gc_source_valid(a) :
  (op == 4 ? gc_retention_days(a, b) :
  (op == 5 ? gc_policy_decide(a, b, c, 1, d, e) :
  (op == 6 ? gc_policy_decide(a, b, c, 2, d, e) :
  (op == 7 ? gc_msg_digest(a, b, c, d, e, 777) :
  (op == 8 ? gc_check_batch_integrity(a, b, c, d, e, 1) :
  (op == 9 ? gc_check_batch_integrity(a, b, c, d, e, 0) :
  (op == 10 ? gc_check_history_preserved(a, b, c, d, e, 1) :
  (op == 11 ? gc_check_history_preserved(a, b, c, d, e, 0) : -99)))))))))));

// --- Frame-ABI v1 Single-Call Batch Evaluator (ordinal -1, --regions 1 --scalars 0 --geo 1296,0,0,0,0,0,0,0 --region-result) ---
/// Delegates error frame construction to frame_abi_f_err.
fn gc_f_err(frame: ints, status: int) -> ints = frame_abi_f_err(frame, status);

/// Validates one message entry slot inside the GreenChat batch frame.
fn gc_f_validate_step(acc: int, i: int, frame: ints) -> int =
  acc != 0 ? acc :
  let base = 8 + i * 5 in
  let mid = ints_get(frame, base, 0) in
  let risk = ints_get(frame, base + 1, -1) in
  let ch = ints_get(frame, base + 2, 0) in
  let flg = ints_get(frame, base + 3, -1) in
  let src = ints_get(frame, base + 4, 0) in
  gc_channel_valid(ch) == 0 ? 2 :
  (gc_source_valid(src) == 0 ? 5 :
  ((mid < 1 || risk < 0 || risk > 1000 || flg < 0 || flg > 3) ? 3 : 0));

/// Evaluates the moderation decision code for message index i in frame.
fn gc_f_msg_dec(frame: ints, i: int) -> int =
  let base = 8 + i * 5 in
  let risk = ints_get(frame, base + 1, 0) in
  let ch = ints_get(frame, base + 2, 0) in
  let flg = ints_get(frame, base + 3, 0) in
  let pii = flg & 1 in
  let spam = (flg >> 1) & 1 in
  let pver = ints_get(frame, 4, 1) in
  let thr = ints_get(frame, 5, 0) in
  gc_policy_decide(risk, ch, thr, pver, pii, spam);

/// Accumulates the risk score for message index i during iterate.
fn gc_f_risk_step(acc: int, i: int, frame: ints) -> int =
  acc + ints_get(frame, 8 + i * 5 + 1, 0);

/// Accumulates retention days for message index i during iterate.
fn gc_f_ret_step(acc: int, i: int, frame: ints) -> int =
  let base_days = ints_get(frame, 6, 30) in
  let dec = gc_f_msg_dec(frame, i) in
  acc + gc_retention_days(dec, base_days);

/// Folds message index i into the batch membership fingerprint.
fn gc_f_member_step(acc: int, i: int, frame: ints) -> int =
  let base = 8 + i * 5 in
  let mid = ints_get(frame, base, 0) in
  let risk = ints_get(frame, base + 1, 0) in
  let ch = ints_get(frame, base + 2, 0) in
  let src = ints_get(frame, base + 4, 0) in
  let dec = gc_f_msg_dec(frame, i) in
  let salt = ints_get(frame, 7, 777) in
  (acc ^ gc_msg_digest(mid, risk, ch, dec, src, salt)) & 2147483647;

/// Folds message index i into the batch source fingerprint.
fn gc_f_source_step(acc: int, i: int, frame: ints) -> int =
  let base = 8 + i * 5 in
  let mid = ints_get(frame, base, 0) in
  let src = ints_get(frame, base + 4, 0) in
  (acc ^ gc_mix64(mid * 137 + src * 983)) & 2147483647;

/// Counts message index i when its decision matches target category.
fn gc_f_cat_step(acc: int, i: int, frame: ints, target: int) -> int =
  gc_f_msg_dec(frame, i) == target ? acc + 1 : acc;

/// Computes and writes GreenChat batch summary totals and fingerprints into frame.
fn gc_f_commit(frame: ints, nmsgs: int) -> ints =
  let pver = ints_get(frame, 4, 0) in
  let thr = ints_get(frame, 5, 0) in
  let base_days = ints_get(frame, 6, 0) in
  let salt = ints_get(frame, 7, 0) in
  let trisk = iterate(gc_f_risk_step, nmsgs, 0, frame) in
  let tret = iterate(gc_f_ret_step, nmsgs, 0, frame) in
  let mfp = iterate(gc_f_member_step, nmsgs, 0, frame) in
  let sfp = iterate(gc_f_source_step, nmsgs, 0, frame) in
  let c0 = iterate(gc_f_cat_step, nmsgs, 0, frame, 0) in
  let c1 = iterate(gc_f_cat_step, nmsgs, 0, frame, 1) in
  let c2 = iterate(gc_f_cat_step, nmsgs, 0, frame, 2) in
  let c3 = iterate(gc_f_cat_step, nmsgs, 0, frame, 3) in
  let r0 = gc_mix64(pver * 103 + nmsgs * 43 + trisk) in
  let r1 = gc_mix64(r0 ^ (tret * 79 + mfp)) in
  let rcpt = gc_mix64(r1 ^ (sfp * 23 + c0 * 5 + c1 * 7 + c2 * 11 + c3 * 13)) & 2147483647 in
  let f0 = ints_set(frame, 0, 1196639793) in
  let f1 = ints_set(f0, 1, 0) in
  let f2 = ints_set(f1, 2, 14) in
  let f3 = ints_set(f2, 3, rcpt) in
  let f4 = ints_set(f3, 4, nmsgs) in
  let f5 = ints_set(f4, 5, trisk) in
  let f6 = ints_set(f5, 6, tret) in
  let f7 = ints_set(f6, 7, mfp) in
  let f8 = ints_set(f7, 8, sfp) in
  let f9 = ints_set(f8, 9, c0) in
  let f10 = ints_set(f9, 10, c1) in
  let f11 = ints_set(f10, 11, c2) in
  let f12 = ints_set(f11, 12, c3) in
  let f13 = ints_set(f12, 13, pver) in
  let f14 = ints_set(f13, 14, thr) in
  let f15 = ints_set(f14, 15, base_days) in
  let f16 = ints_set(f15, 16, salt) in
  ints_set(f16, 17, rcpt);

/// Validates header, entries, and commits a GreenChat batch verification frame.
fn gc_batch_frame(frame: ints) -> ints =
  let magic = ints_get(frame, 0, 0) in
  let ver = ints_get(frame, 1, 0) in
  let op = ints_get(frame, 2, 0) in
  let nmsgs = ints_get(frame, 3, 0) in
  let pver = ints_get(frame, 4, 0) in
  let thr = ints_get(frame, 5, -1) in
  let base_days = ints_get(frame, 6, 0) in
  magic != 1196639793 || ver != 1 || op != 1 || nmsgs < 1 || nmsgs > 256 ? gc_f_err(frame, 1) :
  (pver < 1 || thr < 0 || thr > 1000 || base_days < 1 || base_days > 3650 ? gc_f_err(frame, 6) :
  let vrc = iterate(gc_f_validate_step, nmsgs, 0, frame) in
  vrc != 0 ? gc_f_err(frame, vrc) : gc_f_commit(frame, nmsgs));
