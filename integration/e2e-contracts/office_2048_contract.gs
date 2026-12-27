// std/office_2048_contract.gs — Pure-GS zero-libc contract for Office 2048 E2E (local/training contour).
// All functions use <= 6 arguments (SysV / pure-GS ABI v1 compliant).
// Covers: currency validation, policy decision (v1/v2+), integer tax calculation in bps,
// order/identity-sensitive row digest (catches identical-sum row substitutions),
// batch integrity gate (sum, currency, row membership, source identity),
// atomic history preservation gate, AND single-call Frame-ABI batch execution for all 2,048 rows.

import "std/frame_abi_contract_core.gs"

/// Returns 1 if curr_code is a supported ISO 4217 currency code.
fn o2048_currency_valid(curr_code:int) -> int =
  (curr_code == 643 || curr_code == 840 || curr_code == 978 || curr_code == 156) ? 1 : 0;

/// Returns 1 if src_id is in the valid Office 2048 source range 1..4.
fn o2048_source_valid(src_id:int) -> int =
  (src_id >= 1 && src_id <= 4) ? 1 : 0;

/// Calculates tax in minor currency units from amount_minor and rate_bps.
fn o2048_calc_tax_minor(amount_minor:int, rate_bps:int) -> int =
  (amount_minor < 0 || rate_bps < 0 || rate_bps > 10000) ? -1 :
  ((amount_minor * rate_bps) / 10000);

/// Evaluates Office 2048 payment policy checks and returns the decision code.
fn o2048_policy_decide(amount_minor:int, curr_code:int, limit_minor:int, policy_ver:int, kyc_ok:int, sanctions_clear:int) -> int =
  (o2048_currency_valid(curr_code) == 0 || amount_minor < 0 || limit_minor < 0 ||
   policy_ver < 1 || ((kyc_ok | sanctions_clear) & -2) != 0) ? -1 :
  (sanctions_clear == 0 ? 0 :
  (kyc_ok == 0 ? 1 :
  (amount_minor > limit_minor ? 2 : 3)));

/// Delegates 64-bit state mixing to frame_abi_mix64.
fn o2048_mix64(x: int) -> int = frame_abi_mix64(x);

/// Computes a salted digest for one Office 2048 ledger row.
fn o2048_row_digest(row_id:int, amount_minor:int, curr_code:int, reject_cat:int, src_id:int, salt:int) -> int =
  (row_id < 1 || amount_minor < 0 || o2048_currency_valid(curr_code) == 0 ||
   reject_cat < 0 || reject_cat > 3 || o2048_source_valid(src_id) == 0) ? -1 :
  let h1 = o2048_mix64(row_id * 1009 + curr_code * 31 + src_id * 7 + salt) in
  let h2 = o2048_mix64(h1 ^ (amount_minor * 257 + reject_cat * 97)) in
  h2 & 2147483647;

/// Verifies batch sum, membership fingerprint, source fingerprint, and currency flags.
fn o2048_check_batch_integrity(sum_ok:int, member_fp:int, ref_fp:int, src_fp:int, ref_src_fp:int, curr_ok:int) -> int =
  curr_ok != 1 ? 2 :
  (sum_ok != 1 ? 3 :
  (member_fp != ref_fp ? 4 :
  (src_fp != ref_src_fp ? 5 : 0)));

/// Checks version monotonicity, hash preservation, receipt linkage, and atomicity.
fn o2048_check_history_preserved(old_ver:int, new_ver:int, old_hash:int, reread_hash:int, receipt_linked:int, atomic_ok:int) -> int =
  (old_ver < 1 || new_ver <= old_ver) ? 6 :
  (atomic_ok != 1 ? 7 :
  ((old_hash != reread_hash || receipt_linked != 1) ? 8 : 0));

/// Dispatches Office 2048 scalar contract verification checks by numeric opcode.
fn main(op:int, a:int, b:int, c:int, d:int, e:int) -> int =
  op == 0 ? 1 :
  (op == 1 ? 2048 :
  (op == 2 ? o2048_currency_valid(a) :
  (op == 3 ? o2048_source_valid(a) :
  (op == 4 ? o2048_calc_tax_minor(a, b) :
  (op == 5 ? o2048_policy_decide(a, b, c, 1, d, e) :
  (op == 6 ? o2048_policy_decide(a, b, c, 2, d, e) :
  (op == 7 ? o2048_row_digest(a, b, c, d, e, 2048) :
  (op == 8 ? o2048_check_batch_integrity(a, b, c, d, e, 1) :
  (op == 9 ? o2048_check_batch_integrity(a, b, c, d, e, 0) :
  (op == 10 ? o2048_check_history_preserved(a, b, c, d, e, 1) :
  (op == 11 ? o2048_check_history_preserved(a, b, c, d, e, 0) : -99)))))))))));

// --- Frame-ABI v1 Single-Call Batch Evaluator (ordinal -1, --regions 1 --scalars 0 --geo 10256,0,0,0,0,0,0,0 --region-result) ---
// Input header:
//   [0]=magic(1196639793/"GSF1"), [1]=version(1), [2]=opcode(1), [3]=row_count(1..2048)
//   [4]=policy_ver, [5]=limit_minor, [6]=vat_bps, [7]=salt
// Input row i (base = 8 + i*5):
//   [base+0]=row_id, [base+1]=amount_minor, [base+2]=curr_code, [base+3]=flags(kyc|sanctions<<1), [base+4]=src_id
// Output header + payload:
//   [0]=magic, [1]=status(0=OK,1=HDR,2=CURR,3=ROW,5=SRC,6=POLICY), [2]=out_len(16), [3]=receipt_fp31
//   [4]=row_count, [5]=total_lo30, [6]=total_hi, [7]=tax_lo30, [8]=tax_hi
//   [9]=member_fp31, [10]=source_fp31
//   [11]=rej_sanctions, [12]=rej_kyc, [13]=rej_limit, [14]=approve_std
//   [15]=policy_ver, [16]=salt, [17]=vat_bps, [18]=limit_minor, [19]=receipt_fp31

/// Delegates error frame construction to frame_abi_f_err.
fn o2048_f_err(frame: ints, status: int) -> ints = frame_abi_f_err(frame, status);

/// Validates one ledger row slot inside the Office 2048 batch frame.
fn o2048_f_validate_step(acc: int, i: int, frame: ints) -> int =
  acc != 0 ? acc :
  let base = 8 + i * 5 in
  let rid = ints_get(frame, base, 0) in
  let amt = ints_get(frame, base + 1, -1) in
  let cur = ints_get(frame, base + 2, 0) in
  let flg = ints_get(frame, base + 3, -1) in
  let src = ints_get(frame, base + 4, 0) in
  o2048_currency_valid(cur) == 0 ? 2 :
  (o2048_source_valid(src) == 0 ? 5 :
  ((rid < 1 || amt < 0 || flg < 0 || flg > 3) ? 3 : 0));

/// Accumulates the row amount in minor units for row index i.
fn o2048_f_total_step(acc: int, i: int, frame: ints) -> int =
  acc + ints_get(frame, 8 + i * 5 + 1, 0);

/// Accumulates calculated tax in minor units for row index i.
fn o2048_f_tax_step(acc: int, i: int, frame: ints) -> int =
  let amt = ints_get(frame, 8 + i * 5 + 1, 0) in
  let bps = ints_get(frame, 6, 0) in
  acc + o2048_calc_tax_minor(amt, bps);

/// Evaluates the policy decision code for row index i in frame.
fn o2048_f_row_dec(frame: ints, i: int) -> int =
  let base = 8 + i * 5 in
  let amt = ints_get(frame, base + 1, 0) in
  let cur = ints_get(frame, base + 2, 0) in
  let flg = ints_get(frame, base + 3, 0) in
  let kyc = flg & 1 in
  let sanc = (flg >> 1) & 1 in
  let pver = ints_get(frame, 4, 1) in
  let lim = ints_get(frame, 5, 0) in
  o2048_policy_decide(amt, cur, lim, pver, kyc, sanc);

/// Folds row index i into the batch membership fingerprint.
fn o2048_f_member_step(acc: int, i: int, frame: ints) -> int =
  let base = 8 + i * 5 in
  let rid = ints_get(frame, base, 0) in
  let amt = ints_get(frame, base + 1, 0) in
  let cur = ints_get(frame, base + 2, 0) in
  let src = ints_get(frame, base + 4, 0) in
  let dec = o2048_f_row_dec(frame, i) in
  let salt = ints_get(frame, 7, 2048) in
  (acc ^ o2048_row_digest(rid, amt, cur, dec, src, salt)) & 2147483647;

/// Folds row index i into the batch source fingerprint.
fn o2048_f_source_step(acc: int, i: int, frame: ints) -> int =
  let base = 8 + i * 5 in
  let rid = ints_get(frame, base, 0) in
  let src = ints_get(frame, base + 4, 0) in
  (acc ^ o2048_mix64(rid * 131 + src * 977)) & 2147483647;

/// Counts row index i when its decision matches target category.
fn o2048_f_cat_step(acc: int, i: int, frame: ints, target: int) -> int =
  o2048_f_row_dec(frame, i) == target ? acc + 1 : acc;

/// Computes and writes Office 2048 batch totals, tax, and fingerprints into frame.
fn o2048_f_commit(frame: ints, nrows: int) -> ints =
  let pver = ints_get(frame, 4, 0) in
  let lim = ints_get(frame, 5, 0) in
  let bps = ints_get(frame, 6, 0) in
  let salt = ints_get(frame, 7, 0) in
  let tot = iterate(o2048_f_total_step, nrows, 0, frame) in
  let tax = iterate(o2048_f_tax_step, nrows, 0, frame) in
  let tot_lo = tot & 1073741823 in
  let tot_hi = tot >> 30 in
  let tax_lo = tax & 1073741823 in
  let tax_hi = tax >> 30 in
  let mfp = iterate(o2048_f_member_step, nrows, 0, frame) in
  let sfp = iterate(o2048_f_source_step, nrows, 0, frame) in
  let c0 = iterate(o2048_f_cat_step, nrows, 0, frame, 0) in
  let c1 = iterate(o2048_f_cat_step, nrows, 0, frame, 1) in
  let c2 = iterate(o2048_f_cat_step, nrows, 0, frame, 2) in
  let c3 = iterate(o2048_f_cat_step, nrows, 0, frame, 3) in
  let r0 = o2048_mix64(pver * 101 + nrows * 37 + tot_lo) in
  let r1 = o2048_mix64(r0 ^ (tot_hi * 73 + tax_lo)) in
  let rcpt = o2048_mix64(r1 ^ (tax_hi * 19 + mfp ^ sfp)) & 2147483647 in
  let f0 = ints_set(frame, 0, 1196639793) in
  let f1 = ints_set(f0, 1, 0) in
  let f2 = ints_set(f1, 2, 16) in
  let f3 = ints_set(f2, 3, rcpt) in
  let f4 = ints_set(f3, 4, nrows) in
  let f5 = ints_set(f4, 5, tot_lo) in
  let f6 = ints_set(f5, 6, tot_hi) in
  let f7 = ints_set(f6, 7, tax_lo) in
  let f8 = ints_set(f7, 8, tax_hi) in
  let f9 = ints_set(f8, 9, mfp) in
  let f10 = ints_set(f9, 10, sfp) in
  let f11 = ints_set(f10, 11, c0) in
  let f12 = ints_set(f11, 12, c1) in
  let f13 = ints_set(f12, 13, c2) in
  let f14 = ints_set(f13, 14, c3) in
  let f15 = ints_set(f14, 15, pver) in
  let f16 = ints_set(f15, 16, salt) in
  let f17 = ints_set(f16, 17, bps) in
  let f18 = ints_set(f17, 18, lim) in
  ints_set(f18, 19, rcpt);

/// Validates header, rows, and commits an Office 2048 batch verification frame.
fn o2048_batch_frame(frame: ints) -> ints =
  let magic = ints_get(frame, 0, 0) in
  let ver = ints_get(frame, 1, 0) in
  let op = ints_get(frame, 2, 0) in
  let nrows = ints_get(frame, 3, 0) in
  let pver = ints_get(frame, 4, 0) in
  let lim = ints_get(frame, 5, -1) in
  let bps = ints_get(frame, 6, -1) in
  magic != 1196639793 || ver != 1 || op != 1 || nrows < 1 || nrows > 2048 ? o2048_f_err(frame, 1) :
  (pver < 1 || lim < 0 || bps < 0 || bps > 10000 ? o2048_f_err(frame, 6) :
  let vrc = iterate(o2048_f_validate_step, nrows, 0, frame) in
  vrc != 0 ? o2048_f_err(frame, vrc) : o2048_f_commit(frame, nrows));
