// std/contract_bump_epoch.gs — Master Plan v2.0 Principle 3: Two-Tier Ownership
// Public-contract version-epoch coordinator and explicit contract-bump gate.
// Tracks public symbol contract epochs independently of body-edit shards:
//   - Body-only edits pass on matching epoch with zero consumer invalidation.
//   - Breaking public-signature changes fail closed unless contract-bump is explicit.
//   - Explicit contract-bump advances the epoch and propagates consumer dirty flags.
//   - Stale epochs, no-op bumps, and corrupt records fail closed.
// Pure-GS zero-libc: zero syscalls, zero division/modulo, max 6 args per fn.

fn cb_magic() -> int = 1128416592;

fn cb_rc_accept_body() -> int = 1;
fn cb_rc_accept_bump() -> int = 2;

fn cb_err_bad_magic() -> int = 11;
fn cb_err_bad_checksum() -> int = 12;
fn cb_err_stale_epoch() -> int = 13;
fn cb_err_unbumped_break() -> int = 14;
fn cb_err_invalid_op() -> int = 15;
fn cb_err_bad_sig() -> int = 16;
fn cb_err_bad_dep_mask() -> int = 17;
fn cb_err_noop_bump() -> int = 18;

fn cb_norm31(x:int) -> int = x & 2147483647;

fn cb_mix(acc:int, v:int) -> int =
  let a = cb_norm31(acc) in
  let b = cb_norm31(v) in
  let m = cb_norm31((a * 65599) + b + 17) in
  m == 0 ? 1 : m;

// Deterministic 31-bit integrity checksum over a contract-epoch record.
fn cb_record_checksum(sym_id:int, epoch:int, sig_hash:int, body_hash:int, dep_mask:int, bump_flag:int) -> int =
  let h1 = cb_mix(1128416592, sym_id) in
  let h2 = cb_mix(h1, epoch) in
  let h3 = cb_mix(h2, sig_hash) in
  let h4 = cb_mix(h3, body_hash) in
  let h5 = cb_mix(h4, dep_mask) in
  cb_mix(h5, bump_flag);

// Detects breaking public-signature change independently of body hash.
fn cb_is_breaking(cur_sig:int, new_sig:int) -> int =
  cur_sig != new_sig ? 1 : 0;

// Advances epoch by +1 only on an explicit breaking contract-bump.
fn cb_next_epoch(cur_epoch:int, cur_sig:int, new_sig:int, bump_flag:int) -> int =
  (cur_sig != new_sig && bump_flag == 1) ? (cur_epoch + 1) : cur_epoch;

// Propagates dependent consumer dirty-flag bitmask (16 consumer buckets) on bump.
fn cb_dirty_mask(cur_sig:int, new_sig:int, bump_flag:int, dep_mask:int) -> int =
  (cur_sig != new_sig && bump_flag == 1 && dep_mask >= 0) ? (dep_mask & 65535) : 0;

// Fail-closed integrity check for record magic and checksum.
fn cb_validate_integrity(magic:int, expected_csum:int, actual_csum:int) -> int =
  magic != 1128416592 ? 11 :
  (expected_csum <= 0 || expected_csum != actual_csum) ? 12 :
  0;

// Two-tier ownership edit validator.
// Returns:
//   1  = ACCEPT body-only edit (matching epoch, unchanged public signature)
//   2  = ACCEPT explicit contract-bump (breaking signature + bump_flag == 1)
//   13 = REJECT stale epoch
//   14 = REJECT unbumped breaking public-signature change
//   15 = REJECT invalid bump flag
//   16 = REJECT invalid epoch or signature hash
//   17 = REJECT invalid negative consumer dependency mask
//   18 = REJECT no-op contract-bump on unchanged public signature
fn cb_validate_edit(cur_epoch:int, req_epoch:int, cur_sig:int, new_sig:int, bump_flag:int, dep_mask:int) -> int =
  (cur_epoch <= 0 || req_epoch <= 0 || cur_sig <= 0 || new_sig <= 0) ? 16 :
  req_epoch != cur_epoch ? 13 :
  dep_mask < 0 ? 17 :
  (bump_flag != 0 && bump_flag != 1) ? 15 :
  (cur_sig != new_sig && bump_flag == 0) ? 14 :
  (cur_sig == new_sig && bump_flag == 1) ? 18 :
  (cur_sig == new_sig && bump_flag == 0) ? 1 :
  2;

// Full fail-closed coordinator gate combining record integrity and epoch rules.
fn cb_gate_decision(magic:int, csum_ok:int, cur_epoch:int, req_epoch:int, sig_changed:int, bump_flag:int) -> int =
  magic != 1128416592 ? 11 :
  csum_ok != 1 ? 12 :
  (cur_epoch <= 0 || req_epoch <= 0) ? 16 :
  req_epoch != cur_epoch ? 13 :
  (sig_changed != 0 && sig_changed != 1) ? 15 :
  (bump_flag != 0 && bump_flag != 1) ? 15 :
  (sig_changed == 1 && bump_flag == 0) ? 14 :
  (sig_changed == 0 && bump_flag == 1) ? 18 :
  (sig_changed == 0 && bump_flag == 0) ? 1 :
  2;

// Self-contained deterministic verification matrix (returns 0 iff every check passes).
fn cb_self_test() -> int =
  let c1 = cb_record_checksum(42, 1, 1001, 2001, 13, 0) in
  let c2 = cb_record_checksum(42, 1, 1001, 2002, 13, 0) in
  let c3 = cb_record_checksum(42, 1, 1002, 2002, 13, 1) in
  let t1 = cb_validate_integrity(1128416592, c1, c1) == 0 ? 1 : 0 in
  let t2 = cb_validate_integrity(1128416591, c1, c1) == 11 ? 1 : 0 in
  let t3 = cb_validate_integrity(1128416592, c1, c2) == 12 ? 1 : 0 in
  let t4 = c1 != c2 && c2 != c3 && c1 != c3 ? 1 : 0 in
  let t5 = cb_validate_edit(1, 1, 1001, 1001, 0, 13) == 1 ? 1 : 0 in
  let t6 = cb_next_epoch(1, 1001, 1001, 0) == 1 ? 1 : 0 in
  let t7 = cb_dirty_mask(1001, 1001, 0, 13) == 0 ? 1 : 0 in
  let t8 = cb_validate_edit(1, 1, 1001, 1002, 0, 13) == 14 ? 1 : 0 in
  let t9 = cb_validate_edit(1, 1, 1001, 1002, 1, 13) == 2 ? 1 : 0 in
  let t10 = cb_next_epoch(1, 1001, 1002, 1) == 2 ? 1 : 0 in
  let t11 = cb_dirty_mask(1001, 1002, 1, 13) == 13 ? 1 : 0 in
  let t12 = cb_validate_edit(2, 1, 1002, 1002, 0, 13) == 13 ? 1 : 0 in
  let t13 = cb_validate_edit(2, 2, 1002, 1002, 1, 13) == 18 ? 1 : 0 in
  let t14 = cb_validate_edit(2, 2, 0, 1002, 1, 13) == 16 ? 1 : 0 in
  let t15 = cb_validate_edit(2, 2, 1002, 1003, 1, -1) == 17 ? 1 : 0 in
  let t16 = cb_validate_edit(2, 2, 1002, 1003, 2, 13) == 15 ? 1 : 0 in
  let t17 = cb_next_epoch(2, 1002, 1003, 1) == 3 ? 1 : 0 in
  let t18 = cb_dirty_mask(1002, 1003, 1, 65549) == 13 ? 1 : 0 in
  let t19 = cb_gate_decision(1128416592, 1, 5, 5, 1, 1) == 2 ? 1 : 0 in
  let t20 = cb_gate_decision(1128416592, 0, 5, 5, 0, 0) == 12 ? 1 : 0 in
  let ok = t1 + t2 + t3 + t4 + t5 + t6 + t7 + t8 + t9 + t10 + t11 + t12 + t13 + t14 + t15 + t16 + t17 + t18 + t19 + t20 in
  ok == 20 ? 0 : (100 + ok);

// Scalar CLI dispatch (4 scalar args, exit code = return value).
//   op=99: full deterministic self-test matrix (returns 0 on 20/20 PASS)
//   op=1:  edit decision (a=cur_epoch, b=req_epoch, c=sig_changed*2 + bump_flag)
//   op=2:  next epoch    (a=cur_epoch, b=sig_changed, c=bump_flag)
//   op=3:  dirty mask    (a=sig_changed, b=bump_flag, c=dep_mask)
//   op=4:  full gate     (a=magic, b=req_epoch [cur=1], c=sig_changed*4 + bump_flag*2 + csum_ok)
fn main(op:int, a:int, b:int, c:int) -> int =
  op == 99 ? cb_self_test() :
  op == 1 ? cb_validate_edit(a, b, 100, (c & 2) != 0 ? 200 : 100, c & 1, 13) :
  op == 2 ? cb_next_epoch(a, 100, b == 1 ? 200 : 100, c) :
  op == 3 ? cb_dirty_mask(100, a == 1 ? 200 : 100, b, c) :
  op == 4 ? cb_gate_decision(a, c & 1, 1, b, (c & 4) != 0 ? 1 : 0, (c & 2) != 0 ? 1 : 0) :
  15;
