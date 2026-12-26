// std/office_2048_contract.gs — Pure-GS zero-libc contract for Office 2048 E2E (local/training contour).
// All functions use <= 6 arguments (SysV / pure-GS ABI v1 compliant).
// Covers: currency validation, policy decision (v1/v2+), integer tax calculation in bps,
// order/identity-sensitive row digest (catches identical-sum row substitutions),
// batch integrity gate (sum, currency, row membership, source identity),
// and atomic history preservation gate.

fn o2048_schema_version() -> int = 1;
fn o2048_expected_rows() -> int = 2048;

fn o2048_err_ok() -> int = 0;
fn o2048_err_currency() -> int = 2;
fn o2048_err_row_sum() -> int = 3;
fn o2048_err_row_membership() -> int = 4;
fn o2048_err_source_id() -> int = 5;
fn o2048_err_policy_version() -> int = 6;
fn o2048_err_export_hash() -> int = 7;
fn o2048_err_history_tamper() -> int = 8;

fn o2048_currency_valid(curr_code:int) -> int =
  (curr_code == 643 || curr_code == 840 || curr_code == 978 || curr_code == 156) ? 1 : 0;

fn o2048_source_valid(src_id:int) -> int =
  (src_id >= 1 && src_id <= 4) ? 1 : 0;

fn o2048_calc_tax_minor(amount_minor:int, rate_bps:int) -> int =
  (amount_minor < 0 || rate_bps < 0 || rate_bps > 10000) ? -1 :
  ((amount_minor * rate_bps) / 10000);

fn o2048_policy_decide(amount_minor:int, curr_code:int, limit_minor:int, policy_ver:int, kyc_ok:int, sanctions_clear:int) -> int =
  (o2048_currency_valid(curr_code) == 0 || amount_minor < 0 || limit_minor < 0 ||
   policy_ver < 1 || ((kyc_ok | sanctions_clear) & -2) != 0) ? -1 :
  (sanctions_clear == 0 ? 0 :
  (kyc_ok == 0 ? 1 :
  (amount_minor > limit_minor ? 2 : 3)));

fn o2048_mix64(x:int) -> int =
  let a = (x ^ (x >> 17)) * 1315423911 in
  let b = (a ^ (a >> 13)) * 2654435761 in
  (b ^ (b >> 16)) & 2147483647;

fn o2048_row_digest(row_id:int, amount_minor:int, curr_code:int, reject_cat:int, src_id:int, salt:int) -> int =
  (row_id < 1 || amount_minor < 0 || o2048_currency_valid(curr_code) == 0 ||
   reject_cat < 0 || reject_cat > 3 || o2048_source_valid(src_id) == 0) ? -1 :
  let h1 = o2048_mix64(row_id * 1009 + curr_code * 31 + src_id * 7 + salt) in
  let h2 = o2048_mix64(h1 ^ (amount_minor * 257 + reject_cat * 97)) in
  h2 & 2147483647;

fn o2048_check_batch_integrity(sum_ok:int, member_fp:int, ref_fp:int, src_fp:int, ref_src_fp:int, curr_ok:int) -> int =
  curr_ok != 1 ? o2048_err_currency() :
  (sum_ok != 1 ? o2048_err_row_sum() :
  (member_fp != ref_fp ? o2048_err_row_membership() :
  (src_fp != ref_src_fp ? o2048_err_source_id() : o2048_err_ok())));

fn o2048_check_history_preserved(old_ver:int, new_ver:int, old_hash:int, reread_hash:int, receipt_linked:int, atomic_ok:int) -> int =
  (old_ver < 1 || new_ver <= old_ver) ? o2048_err_policy_version() :
  (atomic_ok != 1 ? o2048_err_export_hash() :
  ((old_hash != reread_hash || receipt_linked != 1) ? o2048_err_history_tamper() : o2048_err_ok()));

fn main(op:int, a:int, b:int, c:int, d:int, e:int) -> int =
  op == 0 ? o2048_schema_version() :
  (op == 1 ? o2048_expected_rows() :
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
