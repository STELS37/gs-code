// std/admission_exporter_revalidate.gs — Master Plan v2.0 Principle 3 Revalidation Bridge
// Connects concurrent contract-bump transaction commits to resident commit-admission
// and background snapshot exporter revalidation queue (zero dynamic allocations):
//   - Body-only fast path bypasses consumer revalidation queue entirely.
//   - Explicit contract-bump atomically enqueues dirty dependent consumer bitmask.
//   - Snapshot export fails closed while ANY dirty consumer remains unvalidated.
//   - Stale-epoch acks, corrupt queue frames, and unknown consumers fail closed.
// Pure-GS zero-libc: zero syscalls, zero division/modulo, max 6 args per fn.

fn ae_magic() -> int = 1195524673;

fn ae_rc_ok() -> int = 1;
fn ae_err_bad_magic() -> int = 31;
fn ae_err_bad_csum() -> int = 32;
fn ae_err_stale_epoch() -> int = 33;
fn ae_err_clean_consumer() -> int = 34;
fn ae_err_bad_mask() -> int = 35;
fn ae_err_export_blocked() -> int = 36;

// Route transaction outcome into dirty consumer revalidation bitmask (16 consumer buckets).
// tx_rc: 1=body-only commit (bypass), 2=idempotent (bypass), 3=contract-bump (enqueue).
fn ae_enqueue_dirty(tx_rc:int, pending_mask:int, dep_mask:int) -> int =
  (pending_mask < 0 || dep_mask < 0) ? -1 :
  tx_rc == 3 ? ((pending_mask | (dep_mask & 65535)) & 65535) :
  (pending_mask & 65535);

// Validate a consumer revalidation acknowledgement before clearing queue bits.
fn ae_validate_ack(magic:int, csum_ok:int, cur_epoch:int, ack_epoch:int, pending_mask:int, consumer_bit:int) -> int =
  magic != 1195524673 ? 31 :
  csum_ok != 1 ? 32 :
  (cur_epoch <= 0 || ack_epoch <= 0) ? 33 :
  ack_epoch != cur_epoch ? 33 :
  (pending_mask < 0 || consumer_bit <= 0 || (consumer_bit & 65535) == 0) ? 35 :
  ((pending_mask & consumer_bit) != consumer_bit) ? 34 :
  1;

// Clear validated consumer bits from pending mask (zero-alloc bitmask update).
fn ae_clear_mask(pending_mask:int, consumer_bit:int) -> int =
  pending_mask < 0 ? -1 :
  (pending_mask & (65535 ^ (consumer_bit & 65535))) & 65535;

// Fail-closed snapshot exporter gate: blocks export advance until dirty queue is empty.
fn ae_export_gate(magic:int, csum_ok:int, cur_epoch:int, export_epoch:int, pending_mask:int) -> int =
  magic != 1195524673 ? 31 :
  csum_ok != 1 ? 32 :
  (cur_epoch <= 0 || export_epoch <= 0) ? 33 :
  export_epoch != cur_epoch ? 33 :
  pending_mask < 0 ? 35 :
  pending_mask != 0 ? 36 :
  1;

// Advance exported snapshot epoch strictly when export gate returns OK (1).
fn ae_next_exported_epoch(prev_exported:int, cur_epoch:int, gate_rc:int) -> int =
  gate_rc == 1 ? cur_epoch : prev_exported;

// Deterministic multi-agent admission -> revalidation -> export stress matrix (0 iff 16/16 PASS).
fn ae_stress_test() -> int =
  let q0 = 0 in
  let exp0 = 1 in
  // 1) Body-only commit on epoch 1 bypasses revalidation queue
  let q1 = ae_enqueue_dirty(1, q0, 11) in
  let g1 = ae_export_gate(1195524673, 1, 1, 1, q1) in
  let exp1 = ae_next_exported_epoch(exp0, 1, g1) in
  // 2) Explicit contract-bump (epoch 1->2) enqueues dirty consumers 11 (bits 0,1,3)
  let q2 = ae_enqueue_dirty(3, q1, 11) in
  // 3) Exporter MUST block while dirty queue non-empty
  let g2 = ae_export_gate(1195524673, 1, 2, 2, q2) in
  let exp2 = ae_next_exported_epoch(exp1, 2, g2) in
  // 4) Stale-epoch ack (epoch 1 vs 2) fails closed
  let a_stale = ae_validate_ack(1195524673, 1, 2, 1, q2, 2) in
  // 5) Corrupt ack magic & checksum fail closed
  let a_magic = ae_validate_ack(1195524672, 1, 2, 2, q2, 2) in
  let a_csum = ae_validate_ack(1195524673, 0, 2, 2, q2, 2) in
  // 6) Clean/unknown consumer bit (4) fails closed
  let a_clean = ae_validate_ack(1195524673, 1, 2, 2, q2, 4) in
  // 7) Partial valid ack (bit 2) clears bit 2; remaining=9 still blocks exporter
  let a_part = ae_validate_ack(1195524673, 1, 2, 2, q2, 2) in
  let q3 = ae_clear_mask(q2, 2) in
  let g3 = ae_export_gate(1195524673, 1, 2, 2, q3) in
  let exp3 = ae_next_exported_epoch(exp2, 2, g3) in
  // 8) Final valid ack (bits 9 = 1|8) empties queue; exporter now advances 1->2
  let a_final = ae_validate_ack(1195524673, 1, 2, 2, q3, 9) in
  let q4 = ae_clear_mask(q3, 9) in
  let g4 = ae_export_gate(1195524673, 1, 2, 2, q4) in
  let exp4 = ae_next_exported_epoch(exp3, 2, g4) in
  // 9) Body-only edit on epoch 2 bypasses empty queue cleanly
  let q5 = ae_enqueue_dirty(1, q4, 15) in
  let ok =
    (q1 == 0 ? 1 : 0) +
    (g1 == 1 && exp1 == 1 ? 1 : 0) +
    (q2 == 11 ? 1 : 0) +
    (g2 == 36 && exp2 == 1 ? 1 : 0) +
    (a_stale == 33 ? 1 : 0) +
    (a_magic == 31 ? 1 : 0) +
    (a_csum == 32 ? 1 : 0) +
    (a_clean == 34 ? 1 : 0) +
    (a_part == 1 && q3 == 9 ? 1 : 0) +
    (g3 == 36 && exp3 == 1 ? 1 : 0) +
    (a_final == 1 && q4 == 0 ? 1 : 0) +
    (g4 == 1 && exp4 == 2 ? 1 : 0) +
    (q5 == 0 ? 1 : 0) +
    (ae_enqueue_dirty(24, q2, 4) == 11 ? 1 : 0) +
    (ae_enqueue_dirty(3, -1, 1) == -1 ? 1 : 0) +
    (ae_export_gate(1195524673, 1, 2, 1, 0) == 33 ? 1 : 0) in
  ok == 16 ? 0 : (100 + ok);

// Scalar CLI dispatch (4 scalar args via binary stdin, 1 int64 result via stdout).
//   op=99: full deterministic E2E stress matrix (0 on 16/16 PASS)
//   op=1:  enqueue dirty mask  (a=tx_rc, b=pending_mask, c=dep_mask)
//   op=2:  validate ack        (a=magic, b=pending_mask, c=consumer_bit [cur=2, ack=2, csum=1])
//   op=3:  clear consumer mask (a=pending_mask, b=consumer_bit, c=0)
//   op=4:  export gate         (a=magic, b=pending_mask, c=epoch_match*2 + csum_ok)
//   op=5:  next exported epoch (a=prev_exported, b=cur_epoch, c=gate_rc)
//   op=6:  ack epoch check     (a=cur_epoch, b=ack_epoch, c=csum_ok)
fn main(op:int, a:int, b:int, c:int) -> int =
  op == 99 ? ae_stress_test() :
  op == 1 ? ae_enqueue_dirty(a, b, c) :
  op == 2 ? ae_validate_ack(a, 1, 2, 2, b, c) :
  op == 3 ? ae_clear_mask(a, b) :
  op == 4 ? ae_export_gate(a, c & 1, 2, (c & 2) != 0 ? 2 : 1, b) :
  op == 5 ? ae_next_exported_epoch(a, b, c) :
  op == 6 ? ae_validate_ack(1195524673, c, a, b, 15, 1) :
  35;
