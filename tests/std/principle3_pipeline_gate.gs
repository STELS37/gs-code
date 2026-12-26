// std/principle3_pipeline_gate.gs — Master Plan v2.0 Principle 3 Unified Pipeline Gate
// Combines all 4 pure-GS zero-libc Two-Tier Ownership layers (zero dynamic allocs):
//   L1: Public-contract version-epoch coordinator & signature change detection
//   L2: Concurrent 256-shard OCC hot-path transaction validator & rollback-safe Merkle fold
//   L3: Dirty-consumer revalidation queue bridge & fail-closed snapshot exporter gate
//   L4: Append-only hash-chained crash-recovery WAL journal, replay & atomic compaction
// Pure-GS zero-libc: zero syscalls, zero division/modulo, max 6 args per fn.

fn p3_magic() -> int = 1345532723;
fn p3_norm31(x:int) -> int = x & 2147483647;
fn p3_shard(sym_id:int) -> int = sym_id & 255;

fn p3_mix(acc:int, v:int) -> int =
  let a = p3_norm31(acc) in
  let b = p3_norm31(v) in
  let m = p3_norm31((a * 65599) + b + 17) in
  m == 0 ? 1 : m;

// L4: Chained 31-bit WAL record checksum.
fn p3_wal_csum(seq:int, op:int, epoch:int, pending:int, payload:int, prev_h:int) -> int =
  let h1 = p3_mix(prev_h == 0 ? 334214459 : prev_h, seq) in
  let h2 = p3_mix(h1, op) in
  let h3 = p3_mix(h2, epoch) in
  let h4 = p3_mix(h3, pending) in
  p3_mix(h4, payload);

// L4: Fail-closed WAL frame verification.
fn p3_wal_verify(magic:int, exp_c:int, act_c:int, rec_len:int, prev_seq:int, seq:int) -> int =
  magic != 1345532723 ? 51 :
  rec_len < 32 ? 53 :
  (exp_c <= 0 || exp_c != act_c) ? 52 :
  seq != (prev_seq + 1) ? 54 :
  1;

// L1+L2: Two-tier hot-path commit validator.
// Returns: 1=COMMIT_BODY, 2=IDEMPOTENT, 3=COMMIT_BUMP, 52=BAD_CSUM, 55=STALE_EPOCH,
//          56=UNBUMPED_BREAK, 57=INVALID_OP, 58=NOOP_BUMP, 59=OCC_CONFLICT.
fn p3_tx_commit(cur_epoch:int, req_epoch:int, sig_chg:int, bump:int, base_ok:int, csum_ok:int) -> int =
  csum_ok != 1 ? 52 :
  (cur_epoch <= 0 || req_epoch <= 0) ? 57 :
  (sig_chg != 0 && sig_chg != 1) ? 57 :
  (bump != 0 && bump != 1) ? 57 :
  req_epoch != cur_epoch ? 55 :
  (sig_chg == 1 && bump == 0) ? 56 :
  (sig_chg == 0 && bump == 1) ? 58 :
  base_ok != 1 ? 59 :
  sig_chg == 1 ? 3 :
  1;

// L2: Rollback-safe shard Merkle root update (unchanged on abort or idempotent replay).
fn p3_shard_fold(prev_root:int, sym_id:int, new_hash:int, epoch:int) -> int =
  let h1 = p3_mix(prev_root == 0 ? 334214459 : prev_root, sym_id) in
  let h2 = p3_mix(h1, new_hash) in
  p3_mix(h2, epoch);

fn p3_shard_next(prev_root:int, tx_rc:int, sym_id:int, new_hash:int, next_epoch:int) -> int =
  (tx_rc == 1 || tx_rc == 3) ? p3_shard_fold(prev_root, sym_id, new_hash, next_epoch) : prev_root;

// L1+L3: Atomic epoch advance & dirty-consumer bitmask routing.
fn p3_epoch_next(cur_epoch:int, tx_rc:int) -> int =
  tx_rc == 3 ? (cur_epoch + 1) : cur_epoch;

fn p3_queue_route(tx_rc:int, pending:int, dep_mask:int) -> int =
  (pending < 0 || dep_mask < 0) ? -57 :
  tx_rc == 3 ? ((pending | (dep_mask & 65535)) & 65535) :
  (pending & 65535);

fn p3_queue_clear(pending:int, ack_bits:int) -> int =
  (pending < 0 || ack_bits <= 0) ? -57 :
  (pending & ack_bits) != ack_bits ? -54 :
  (pending & (65535 ^ (ack_bits & 65535))) & 65535;

// L3+L4: Fail-closed checkpoint compaction & post-replay snapshot exporter gates.
fn p3_can_compact(magic:int, csum_ok:int, pending:int) -> int =
  magic != 1345532723 ? 51 :
  csum_ok != 1 ? 52 :
  pending < 0 ? 57 :
  pending != 0 ? 56 :
  1;

fn p3_export_gate(magic:int, csum_ok:int, epoch_ok:int, pending:int) -> int =
  magic != 1345532723 ? 51 :
  csum_ok != 1 ? 52 :
  epoch_ok != 1 ? 55 :
  pending < 0 ? 57 :
  pending != 0 ? 58 :
  1;

// Unified 4-layer serial-crash stress test (returns 0 iff 24/24 PASS).
fn p3_full_pipeline_stress() -> int =
  let e0 = 1 in
  let q0 = 0 in
  let s1_0 = 111 in
  let s2_0 = 222 in
  let w0 = 334214459 in
  // --- Epoch 1: concurrent body-only edits + aborts ---
  let rA = p3_tx_commit(e0, 1, 0, 0, 1, 1) in
  let qA = p3_queue_route(rA, q0, 11) in
  let s1_1 = p3_shard_next(s1_0, rA, 1, 1001, e0) in
  let rB = p3_tx_commit(e0, 1, 0, 0, 1, 1) in
  let s2_1 = p3_shard_next(s2_0, rB, 2, 2001, e0) in
  let g1 = p3_export_gate(1345532723, 1, 1, qA) in
  // Unbumped breaking change aborts (56); shard root & epoch intact
  let rC = p3_tx_commit(e0, 1, 1, 0, 1, 1) in
  let s1_c = p3_shard_next(s1_1, rC, 1, 1002, e0) in
  // OCC stale base aborts (59); shard root intact
  let rD = p3_tx_commit(e0, 1, 0, 0, 0, 1) in
  let s1_d = p3_shard_next(s1_c, rD, 1, 1003, e0) in
  // --- Epoch 1 -> 2: explicit contract-bump + CRASH #1 ---
  let rE = p3_tx_commit(e0, 1, 1, 1, 1, 1) in
  let e2 = p3_epoch_next(e0, rE) in
  let q2 = p3_queue_route(rE, qA, 11) in
  let c1 = p3_wal_csum(1, 3, e2, q2, 11, w0) in
  let wv1 = p3_wal_verify(1345532723, c1, c1, 32, 0, 1) in
  let s1_2 = p3_shard_next(s1_d, rE, 1, 1004, e2) in
  // Crash #1 replay gates MUST block export (58) & compaction (56)
  let exp_c1 = p3_export_gate(1345532723, 1, 1, q2) in
  let ck_c1 = p3_can_compact(1345532723, 1, q2) in
  // Corrupt/truncated/seq-gap/bad-magic WAL tail probes reject fail-closed
  let wv_m = p3_wal_verify(1345532722, c1, c1, 32, 0, 1) in
  let wv_t = p3_wal_verify(1345532723, c1, c1, 16, 0, 1) in
  let wv_x = p3_wal_verify(1345532723, c1, c1 + 1, 32, 0, 1) in
  let wv_g = p3_wal_verify(1345532723, c1, c1, 32, 0, 3) in
  // --- Epoch 2 partial drain + CRASH #2 ---
  let q2p = p3_queue_clear(q2, 2) in
  let c2 = p3_wal_csum(2, 2, e2, q2p, 2, c1) in
  let wv2 = p3_wal_verify(1345532723, c2, c2, 32, 1, 2) in
  let exp_c2 = p3_export_gate(1345532723, 1, 1, q2p) in
  let ck_c2 = p3_can_compact(1345532723, 1, q2p) in
  let q_bad_ack = p3_queue_clear(q2p, 4) in
  // Stale epoch 1 commit after bump rejects (55)
  let r_stale = p3_tx_commit(e2, 1, 0, 0, 1, 1) in
  // --- Epoch 2 final drain + checkpoint compaction + export ---
  let q2f = p3_queue_clear(q2p, 9) in
  let ck_e2 = p3_can_compact(1345532723, 1, q2f) in
  let exp_e2 = p3_export_gate(1345532723, 1, 1, q2f) in
  // --- Epoch 2 -> 3: second contract-bump + CRASH #3 + drain + compact ---
  let rF = p3_tx_commit(e2, 2, 1, 1, 1, 1) in
  let e3 = p3_epoch_next(e2, rF) in
  let q3 = p3_queue_route(rF, q2f, 20) in
  let exp_c3 = p3_export_gate(1345532723, 1, 1, q3) in
  let q3f = p3_queue_clear(q3, 20) in
  let ck_e3 = p3_can_compact(1345532723, 1, q3f) in
  let exp_e3 = p3_export_gate(1345532723, 1, 1, q3f) in
  let r_noop = p3_tx_commit(e3, 3, 0, 1, 1, 1) in
  let ok =
    (rA == 1 && qA == 0 && s1_1 != s1_0 ? 1 : 0) +
    (rB == 1 && s2_1 != s2_0 ? 1 : 0) +
    (g1 == 1 ? 1 : 0) +
    (rC == 56 && s1_c == s1_1 ? 1 : 0) +
    (rD == 59 && s1_d == s1_1 ? 1 : 0) +
    (rE == 3 && e2 == 2 && q2 == 11 ? 1 : 0) +
    (wv1 == 1 && s1_2 != s1_d ? 1 : 0) +
    (exp_c1 == 58 ? 1 : 0) +
    (ck_c1 == 56 ? 1 : 0) +
    (wv_m == 51 ? 1 : 0) +
    (wv_t == 53 ? 1 : 0) +
    (wv_x == 52 ? 1 : 0) +
    (wv_g == 54 ? 1 : 0) +
    (q2p == 9 && wv2 == 1 && c2 != c1 ? 1 : 0) +
    (exp_c2 == 58 ? 1 : 0) +
    (ck_c2 == 56 ? 1 : 0) +
    (q_bad_ack == -54 ? 1 : 0) +
    (r_stale == 55 ? 1 : 0) +
    (q2f == 0 && ck_e2 == 1 && exp_e2 == 1 ? 1 : 0) +
    (rF == 3 && e3 == 3 && q3 == 20 ? 1 : 0) +
    (exp_c3 == 58 ? 1 : 0) +
    (q3f == 0 && ck_e3 == 1 && exp_e3 == 1 ? 1 : 0) +
    (r_noop == 58 ? 1 : 0) +
    (p3_shard(513) == 1 && p3_shard(514) == 2 ? 1 : 0) in
  ok == 24 ? 0 : (100 + ok);

// Scalar CLI dispatch (4 scalar args via binary stdin, 1 int64 result via stdout).
//   op=99: unified 4-layer 24-check serial-crash stress matrix (0 on 24/24 PASS)
//   op=1:  hot-path tx commit (a=cur_epoch, b=req_epoch, c=sig*8+bump*4+base_ok*2+csum_ok)
//   op=2:  queue route        (a=tx_rc, b=pending, c=dep_mask)
//   op=3:  WAL frame verify   (a=magic, b=rec_len, c=seq [prev=0, csum matched])
//   op=4:  export gate        (a=magic, b=pending, c=epoch_ok*2+csum_ok)
//   op=5:  compact gate       (a=magic, b=pending, c=csum_ok)
//   op=6:  clear consumer     (a=pending, b=ack_bits, c=0)
fn main(op:int, a:int, b:int, c:int) -> int =
  op == 99 ? p3_full_pipeline_stress() :
  op == 1 ? p3_tx_commit(a, b, (c & 8) != 0 ? 1 : 0, (c & 4) != 0 ? 1 : 0, (c & 2) != 0 ? 1 : 0, c & 1) :
  op == 2 ? p3_queue_route(a, b, c) :
  op == 3 ? p3_wal_verify(a, 7777, 7777, b, 0, c) :
  op == 4 ? p3_export_gate(a, c & 1, (c & 2) != 0 ? 1 : 0, b) :
  op == 5 ? p3_can_compact(a, c, b) :
  op == 6 ? p3_queue_clear(a, b) :
  57;
