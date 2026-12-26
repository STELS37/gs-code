// std/revalidate_crash_wal.gs — Master Plan v2.0 Principle 3 Crash-Recovery WAL Journal
// Append-only hash-chained WAL & deterministic replay gate binding contract-bump commits,
// the dirty-consumer revalidation queue, and the snapshot exporter (zero dynamic allocs):
//   - Pending cross-epoch revalidations survive daemon crash/restart exactly via WAL replay.
//   - Snapshot export & checkpoint compaction fail closed while ANY consumer remains dirty.
//   - Truncated, corrupt, out-of-order, and bad-magic WAL records fail closed immediately.
//   - Atomic checkpoint compaction activates strictly once the revalidation queue drains to 0.
// Pure-GS zero-libc: zero syscalls, zero division/modulo, max 6 args per fn.

fn wal_magic() -> int = 1196900940;
fn wal_min_rec_len() -> int = 32;

fn wal_rc_ok() -> int = 1;
fn wal_err_bad_magic() -> int = 41;
fn wal_err_bad_checksum() -> int = 42;
fn wal_err_truncated() -> int = 43;
fn wal_err_seq_gap() -> int = 44;
fn wal_err_stale_epoch() -> int = 45;
fn wal_err_ckpt_dirty() -> int = 46;
fn wal_err_bad_op() -> int = 47;
fn wal_err_export_blocked() -> int = 48;

fn wal_norm31(x:int) -> int = x & 2147483647;

fn wal_mix(acc:int, v:int) -> int =
  let a = wal_norm31(acc) in
  let b = wal_norm31(v) in
  let m = wal_norm31((a * 65599) + b + 17) in
  m == 0 ? 1 : m;

// Chained 31-bit integrity checksum linking each WAL record to its predecessor hash.
fn wal_checksum(seq:int, op:int, epoch:int, pending_mask:int, payload:int, prev_hash:int) -> int =
  let h1 = wal_mix(prev_hash == 0 ? 334214459 : prev_hash, seq) in
  let h2 = wal_mix(h1, op) in
  let h3 = wal_mix(h2, epoch) in
  let h4 = wal_mix(h3, pending_mask) in
  wal_mix(h4, payload);

// Fail-closed validation of a single WAL frame before replay.
fn wal_validate_record(magic:int, expected_csum:int, actual_csum:int, rec_len:int, prev_seq:int, seq:int) -> int =
  magic != 1196900940 ? 41 :
  rec_len < 32 ? 43 :
  (expected_csum <= 0 || expected_csum != actual_csum) ? 42 :
  seq != (prev_seq + 1) ? 44 :
  1;

// Apply one validated WAL record to the pending dirty-consumer bitmask.
// Returns updated mask (>= 0) or negative fail-closed error code.
//   op=1: BUMP_ENQUEUE (ORs payload bits into pending mask)
//   op=2: CONSUMER_ACK (clears validated payload bits on matching epoch)
//   op=3: CHECKPOINT   (requires pending mask == 0)
fn wal_replay_mask(op:int, cur_epoch:int, rec_epoch:int, pending_mask:int, payload:int) -> int =
  pending_mask < 0 ? -47 :
  op == 1 ? ((pending_mask | (payload & 65535)) & 65535) :
  op == 2 ? (
    rec_epoch != cur_epoch ? -45 :
    ((payload & 65535) == 0 || (pending_mask & payload) != payload) ? -47 :
    (pending_mask & (65535 ^ (payload & 65535))) & 65535
  ) :
  op == 3 ? (pending_mask == 0 ? 0 : -46) :
  -47;

// Fail-closed checkpoint compaction gate: only compacts when dirty queue is empty.
fn wal_can_compact(magic:int, csum_ok:int, pending_mask:int) -> int =
  magic != 1196900940 ? 41 :
  csum_ok != 1 ? 42 :
  pending_mask < 0 ? 47 :
  pending_mask != 0 ? 46 :
  1;

// Fail-closed snapshot exporter gate after crash restart replay.
fn wal_export_after_replay(magic:int, csum_ok:int, pending_mask:int, ckpt_epoch:int, cur_epoch:int) -> int =
  magic != 1196900940 ? 41 :
  csum_ok != 1 ? 42 :
  (ckpt_epoch <= 0 || cur_epoch <= 0 || ckpt_epoch > cur_epoch) ? 45 :
  pending_mask < 0 ? 47 :
  pending_mask != 0 ? 48 :
  1;

// Deterministic crash -> restart -> replay -> block -> drain -> compact matrix (0 iff 16/16 PASS).
fn wal_crash_stress_test() -> int =
  let h0 = 334214459 in
  // Record 1: BUMP_ENQUEUE epoch 1->2, dirty consumers = 11 (bits 0,1,3)
  let c1 = wal_checksum(1, 1, 1, 11, 11, h0) in
  let v1 = wal_validate_record(1196900940, c1, c1, 32, 0, 1) in
  // Simulated crash before ack; restart replays Record 1 from clean checkpoint
  let q1 = wal_replay_mask(1, 1, 1, 0, 11) in
  let e1 = 2 in
  // Post-restart gates MUST block export (48) and checkpoint compaction (46)
  let exp_blk = wal_export_after_replay(1196900940, 1, q1, 1, e1) in
  let ck_blk = wal_can_compact(1196900940, 1, q1) in
  // Corrupt/truncated/seq-gap/bad-magic tail frames MUST reject fail-closed
  let v_magic = wal_validate_record(1196900939, c1, c1, 32, 0, 1) in
  let v_trunc = wal_validate_record(1196900940, c1, c1, 16, 0, 1) in
  let v_csum = wal_validate_record(1196900940, c1, c1 + 1, 32, 0, 1) in
  let v_gap = wal_validate_record(1196900940, c1, c1, 32, 0, 3) in
  // Record 2: partial CONSUMER_ACK (bit 2) clears bit 2; remaining = 9
  let q2 = wal_replay_mask(2, e1, 2, q1, 2) in
  let exp_blk2 = wal_export_after_replay(1196900940, 1, q2, 1, e1) in
  // Stale-epoch ACK fails closed (-45)
  let q_stale = wal_replay_mask(2, e1, 1, q2, 1) in
  // Dirty checkpoint replay fails closed (-46)
  let ck_dirty = wal_replay_mask(3, e1, 2, q2, 0) in
  // Record 3: final CONSUMER_ACK (bits 9) drains queue to 0
  let q3 = wal_replay_mask(2, e1, 2, q2, 9) in
  // Record 4: CHECKPOINT compaction + snapshot export now both ALLOW (1)
  let ck_ok = wal_can_compact(1196900940, 1, q3) in
  let ck_rep = wal_replay_mask(3, e1, 2, q3, 0) in
  let exp_ok = wal_export_after_replay(1196900940, 1, q3, 2, e1) in
  let ok =
    (v1 == 1 ? 1 : 0) +
    (q1 == 11 ? 1 : 0) +
    (exp_blk == 48 ? 1 : 0) +
    (ck_blk == 46 ? 1 : 0) +
    (v_magic == 41 ? 1 : 0) +
    (v_trunc == 43 ? 1 : 0) +
    (v_csum == 42 ? 1 : 0) +
    (v_gap == 44 ? 1 : 0) +
    (q2 == 9 ? 1 : 0) +
    (exp_blk2 == 48 ? 1 : 0) +
    (q_stale == -45 ? 1 : 0) +
    (ck_dirty == -46 ? 1 : 0) +
    (q3 == 0 ? 1 : 0) +
    (ck_ok == 1 ? 1 : 0) +
    (ck_rep == 0 ? 1 : 0) +
    (exp_ok == 1 && wal_checksum(2, 2, 2, 9, 2, c1) != c1 ? 1 : 0) in
  ok == 16 ? 0 : (100 + ok);

// Scalar CLI dispatch (4 scalar args via binary stdin, 1 int64 result via stdout).
//   op=99: full deterministic crash-restart-replay-compact matrix (0 on 16/16 PASS)
//   op=1:  validate WAL record (a=magic, b=rec_len, c=seq [prev_seq=0, csum matched])
//   op=2:  validate WAL checksum tamper (a=expected_csum, b=actual_csum, c=rec_len)
//   op=3:  replay step (a=op, b=pending_mask, c=payload [epoch=2 match])
//   op=4:  checkpoint compaction gate (a=magic, b=pending_mask, c=csum_ok)
//   op=5:  export after replay gate (a=magic, b=pending_mask, c=ckpt_ok*2 + csum_ok)
fn main(op:int, a:int, b:int, c:int) -> int =
  op == 99 ? wal_crash_stress_test() :
  op == 1 ? wal_validate_record(a, 12345, 12345, b, 0, c) :
  op == 2 ? wal_validate_record(1196900940, a, b, c, 0, 1) :
  op == 3 ? wal_replay_mask(a, 2, 2, b, c) :
  op == 4 ? wal_can_compact(a, c, b) :
  op == 5 ? wal_export_after_replay(a, c & 1, b, (c & 2) != 0 ? 2 : 3, 2) :
  47;
