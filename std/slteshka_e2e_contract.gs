// std/slteshka_e2e_contract.gs — Pure-GS zero-libc contract for Slteshka E2E slice (local/training contour).
// Completes Master Plan §5 triad alongside std/office_2048_contract.gs & std/greenchat_e2e_contract.gs.
// Covers: source-type/sensor validation, policy decision (v1/v2+), integer audit retention calculation,
// order/identity-sensitive event digest (catches identical-score/count substitutions),
// batch integrity & history preservation gates, AND single-call Frame-ABI batch execution (up to 256 events).

fn slt_schema_version() -> int = 1;
fn slt_expected_events() -> int = 256;

fn slt_err_ok() -> int = 0;
fn slt_err_source_type() -> int = 2;
fn slt_err_event_invalid() -> int = 3;
fn slt_err_membership() -> int = 4;
fn slt_err_source_id() -> int = 5;
fn slt_err_policy_version() -> int = 6;
fn slt_err_export_hash() -> int = 7;
fn slt_err_history_tamper() -> int = 8;

fn slt_source_type_valid(src_type:int) -> int =
  (src_type >= 1 && src_type <= 4) ? 1 : 0;

fn slt_sensor_valid(sensor_id:int) -> int =
  (sensor_id >= 1 && sensor_id <= 4) ? 1 : 0;

fn slt_mix64(x:int) -> int =
  let a = (x ^ (x >> 17)) * 1315423911 in
  let b = (a ^ (a >> 13)) * 2654435761 in
  (b ^ (b >> 16)) & 2147483647;

fn slt_policy_decide(severity:int, src_type:int, escalate_thr:int, policy_ver:int, cred_flag:int, anom_flag:int) -> int =
  (slt_source_type_valid(src_type) == 0 || severity < 0 || severity > 1000 ||
   escalate_thr < 0 || escalate_thr > 1000 || policy_ver < 1 || ((cred_flag | anom_flag) & -2) != 0) ? -1 :
  let quarantine_thr = escalate_thr > 200 ? escalate_thr - 200 : 0 in
  let block_thr = escalate_thr + 150 > 1000 ? 1000 : escalate_thr + 150 in
  ((anom_flag == 1 && severity >= block_thr) || (cred_flag == 1 && src_type == 1) ? 0 :
  ((cred_flag == 1 || severity >= escalate_thr) ? 1 :
  ((anom_flag == 1 || severity >= quarantine_thr) ? 2 : 3)));

fn slt_retention_days(dec:int, base_days:int) -> int =
  (dec < 0 || dec > 3 || base_days < 1) ? -1 :
  (dec == 1 ? base_days * 4 :
  (dec == 2 ? base_days * 2 :
  (dec == 0 ? (base_days < 14 ? 14 : base_days) : base_days)));

fn slt_event_digest(event_id:int, severity:int, src_type:int, dec:int, sensor_id:int, salt:int) -> int =
  (event_id < 1 || severity < 0 || slt_source_type_valid(src_type) == 0 ||
   dec < 0 || dec > 3 || slt_sensor_valid(sensor_id) == 0) ? -1 :
  let h1 = slt_mix64(event_id * 1031 + src_type * 47 + sensor_id * 13 + salt) in
  let h2 = slt_mix64(h1 ^ (severity * 269 + dec * 107)) in
  h2 & 2147483647;

fn slt_check_batch_integrity(count_ok:int, member_fp:int, ref_fp:int, src_fp:int, ref_src_fp:int, stype_ok:int) -> int =
  stype_ok != 1 ? slt_err_source_type() :
  (count_ok != 1 ? slt_err_event_invalid() :
  (member_fp != ref_fp ? slt_err_membership() :
  (src_fp != ref_src_fp ? slt_err_source_id() : slt_err_ok())));

fn slt_check_history_preserved(old_ver:int, new_ver:int, old_hash:int, reread_hash:int, receipt_linked:int, atomic_ok:int) -> int =
  (old_ver < 1 || new_ver <= old_ver) ? slt_err_policy_version() :
  (atomic_ok != 1 ? slt_err_export_hash() :
  ((old_hash != reread_hash || receipt_linked != 1) ? slt_err_history_tamper() : slt_err_ok()));

fn slt_scalar_main(op:int, a:int, b:int, c:int, d:int, e:int) -> int =
  op == 0 ? slt_schema_version() :
  (op == 1 ? slt_expected_events() :
  (op == 2 ? slt_source_type_valid(a) :
  (op == 3 ? slt_sensor_valid(a) :
  (op == 4 ? slt_retention_days(a, b) :
  (op == 5 ? slt_policy_decide(a, b, c, 1, d, e) :
  (op == 6 ? slt_policy_decide(a, b, c, 2, d, e) :
  (op == 7 ? slt_event_digest(a, b, c, d, e, 919) :
  (op == 8 ? slt_check_batch_integrity(a, b, c, d, e, 1) :
  (op == 9 ? slt_check_batch_integrity(a, b, c, d, e, 0) :
  (op == 10 ? slt_check_history_preserved(a, b, c, d, e, 1) :
  (op == 11 ? slt_check_history_preserved(a, b, c, d, e, 0) : -99)))))))))));

// --- Frame-ABI v1 Single-Call Batch Evaluator (ordinal -1, --regions 1 --scalars 0 --geo 1296,0,0,0,0,0,0,0 --region-result) ---
fn slt_f_magic() -> int = 1196639793;

fn slt_f_err(frame: ints, status: int) -> ints =
  let f1 = ints_set(frame, 0, slt_f_magic()) in
  let f2 = ints_set(f1, 1, status) in
  let f3 = ints_set(f2, 2, 0) in
  ints_set(f3, 3, status);

fn slt_f_validate_step(acc: int, i: int, frame: ints) -> int =
  acc != 0 ? acc :
  let base = 8 + i * 5 in
  let eid = ints_get(frame, base, 0) in
  let sev = ints_get(frame, base + 1, -1) in
  let stype = ints_get(frame, base + 2, 0) in
  let flg = ints_get(frame, base + 3, -1) in
  let sensor = ints_get(frame, base + 4, 0) in
  slt_source_type_valid(stype) == 0 ? slt_err_source_type() :
  (slt_sensor_valid(sensor) == 0 ? slt_err_source_id() :
  ((eid < 1 || sev < 0 || sev > 1000 || flg < 0 || flg > 3) ? slt_err_event_invalid() : 0));

fn slt_f_event_dec(frame: ints, i: int) -> int =
  let base = 8 + i * 5 in
  let sev = ints_get(frame, base + 1, 0) in
  let stype = ints_get(frame, base + 2, 0) in
  let flg = ints_get(frame, base + 3, 0) in
  let cred = flg & 1 in
  let anom = (flg >> 1) & 1 in
  let pver = ints_get(frame, 4, 1) in
  let thr = ints_get(frame, 5, 0) in
  slt_policy_decide(sev, stype, thr, pver, cred, anom);

fn slt_f_sev_step(acc: int, i: int, frame: ints) -> int =
  acc + ints_get(frame, 8 + i * 5 + 1, 0);

fn slt_f_ret_step(acc: int, i: int, frame: ints) -> int =
  let base_days = ints_get(frame, 6, 30) in
  let dec = slt_f_event_dec(frame, i) in
  acc + slt_retention_days(dec, base_days);

fn slt_f_member_step(acc: int, i: int, frame: ints) -> int =
  let base = 8 + i * 5 in
  let eid = ints_get(frame, base, 0) in
  let sev = ints_get(frame, base + 1, 0) in
  let stype = ints_get(frame, base + 2, 0) in
  let sensor = ints_get(frame, base + 4, 0) in
  let dec = slt_f_event_dec(frame, i) in
  let salt = ints_get(frame, 7, 919) in
  (acc ^ slt_event_digest(eid, sev, stype, dec, sensor, salt)) & 2147483647;

fn slt_f_source_step(acc: int, i: int, frame: ints) -> int =
  let base = 8 + i * 5 in
  let eid = ints_get(frame, base, 0) in
  let stype = ints_get(frame, base + 2, 0) in
  let sensor = ints_get(frame, base + 4, 0) in
  (acc ^ slt_mix64(eid * 149 + stype * 37 + sensor * 997)) & 2147483647;

fn slt_f_cat_step(acc: int, i: int, frame: ints, target: int) -> int =
  slt_f_event_dec(frame, i) == target ? acc + 1 : acc;

fn slt_f_commit(frame: ints, nevs: int) -> ints =
  let pver = ints_get(frame, 4, 0) in
  let thr = ints_get(frame, 5, 0) in
  let base_days = ints_get(frame, 6, 0) in
  let salt = ints_get(frame, 7, 0) in
  let tsev = iterate(slt_f_sev_step, nevs, 0, frame) in
  let tret = iterate(slt_f_ret_step, nevs, 0, frame) in
  let mfp = iterate(slt_f_member_step, nevs, 0, frame) in
  let sfp = iterate(slt_f_source_step, nevs, 0, frame) in
  let c0 = iterate(slt_f_cat_step, nevs, 0, frame, 0) in
  let c1 = iterate(slt_f_cat_step, nevs, 0, frame, 1) in
  let c2 = iterate(slt_f_cat_step, nevs, 0, frame, 2) in
  let c3 = iterate(slt_f_cat_step, nevs, 0, frame, 3) in
  let r0 = slt_mix64(pver * 109 + nevs * 53 + tsev) in
  let r1 = slt_mix64(r0 ^ (tret * 83 + mfp)) in
  let rcpt = slt_mix64(r1 ^ (sfp * 29 + c0 * 5 + c1 * 7 + c2 * 11 + c3 * 13)) & 2147483647 in
  let f0 = ints_set(frame, 0, slt_f_magic()) in
  let f1 = ints_set(f0, 1, 0) in
  let f2 = ints_set(f1, 2, 14) in
  let f3 = ints_set(f2, 3, rcpt) in
  let f4 = ints_set(f3, 4, nevs) in
  let f5 = ints_set(f4, 5, tsev) in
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

fn slt_batch_frame(frame: ints) -> ints =
  let magic = ints_get(frame, 0, 0) in
  let ver = ints_get(frame, 1, 0) in
  let op = ints_get(frame, 2, 0) in
  let nevs = ints_get(frame, 3, 0) in
  let pver = ints_get(frame, 4, 0) in
  let thr = ints_get(frame, 5, -1) in
  let base_days = ints_get(frame, 6, 0) in
  magic != slt_f_magic() || ver != 1 || op != 1 || nevs < 1 || nevs > 256 ? slt_f_err(frame, 1) :
  (pver < 1 || thr < 0 || thr > 1000 || base_days < 1 || base_days > 3650 ? slt_f_err(frame, 6) :
  let vrc = iterate(slt_f_validate_step, nevs, 0, frame) in
  vrc != 0 ? slt_f_err(frame, vrc) : slt_f_commit(frame, nevs));
