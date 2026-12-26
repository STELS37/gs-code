// std/contract_bump_hotpath_tx.gs — Master Plan v2.0 Principle 3 Hot-Path Integration
// Wires public-contract version-epoch & explicit contract-bump validation directly
// into concurrent 256-shard OCC symbol-commit transaction execution:
//   - Body-only shards commit in parallel on unchanged epoch (dirty_mask == 0).
//   - Unbumped breaking signature changes abort cleanly (shard root unchanged).
//   - Explicit contract-bump advances epoch atomically and flags dependent consumers dirty.
//   - Stale epochs, OCC conflicts, no-op bumps, and corrupt frames abort without corruption.
// Pure-GS zero-libc: zero syscalls, zero division/modulo, max 6 args per fn.

fn tx_magic() -> int = 1196644173;

fn tx_rc_commit_body() -> int = 1;
fn tx_rc_idempotent() -> int = 2;
fn tx_rc_commit_bump() -> int = 3;

fn tx_abort_bad_magic() -> int = 21;
fn tx_abort_bad_csum() -> int = 22;
fn tx_abort_stale_epoch() -> int = 23;
fn tx_abort_unbumped_break() -> int = 24;
fn tx_abort_invalid_op() -> int = 25;
fn tx_abort_bad_input() -> int = 26;
fn tx_abort_bad_dep_mask() -> int = 27;
fn tx_abort_noop_bump() -> int = 28;
fn tx_abort_occ_conflict() -> int = 29;

fn tx_norm31(x:int) -> int = x & 2147483647;
fn tx_shard_id(sym_id:int) -> int = sym_id & 255;

fn tx_mix(acc:int, v:int) -> int =
  let a = tx_norm31(acc) in
  let b = tx_norm31(v) in
  let m = tx_norm31((a * 65599) + b + 17) in
  m == 0 ? 1 : m;

// Deterministic per-shard Merkle fold on committed transaction.
fn tx_shard_fold(prev_root:int, sym_id:int, new_hash:int, epoch:int) -> int =
  let h1 = tx_mix(prev_root == 0 ? 334214459 : prev_root, sym_id) in
  let h2 = tx_mix(h1, new_hash) in
  tx_mix(h2, epoch);

// Rollback-safe shard root update: returns prev_root unchanged on ANY abort or idempotent replay.
fn tx_next_shard_root(prev_root:int, tx_rc:int, sym_id:int, new_hash:int, next_epoch:int) -> int =
  (tx_rc == 1 || tx_rc == 3) ? tx_shard_fold(prev_root, sym_id, new_hash, next_epoch) : prev_root;

// Atomic epoch transition tied strictly to transaction commit outcome.
fn tx_next_epoch(cur_epoch:int, tx_rc:int) -> int =
  tx_rc == 3 ? (cur_epoch + 1) : cur_epoch;

// Atomic dependent-consumer dirty-mask propagation tied strictly to contract-bump commit.
fn tx_dirty_mask(tx_rc:int, dep_mask:int) -> int =
  (tx_rc == 3 && dep_mask >= 0) ? (dep_mask & 65535) : 0;

// Per-symbol OCC decision helper.
// Returns: 1=BASE_MATCH, 2=IDEMPOTENT, 29=OCC_CONFLICT.
fn tx_occ_check(cur_hash:int, base_hash:int, new_hash:int) -> int =
  (cur_hash < 0 || base_hash < 0 || new_hash <= 0) ? 26 :
  cur_hash == new_hash ? 2 :
  base_hash == cur_hash ? 1 :
  29;

// Core concurrent hot-path transaction evaluator.
// Validates epoch & contract-bump rules before OCC commit decision.
fn tx_eval_commit(cur_epoch:int, req_epoch:int, sig_changed:int, bump_flag:int, base_ok:int, csum_ok:int) -> int =
  csum_ok != 1 ? 22 :
  (cur_epoch <= 0 || req_epoch <= 0) ? 26 :
  (sig_changed != 0 && sig_changed != 1) ? 25 :
  (bump_flag != 0 && bump_flag != 1) ? 25 :
  req_epoch != cur_epoch ? 23 :
  (sig_changed == 1 && bump_flag == 0) ? 24 :
  (sig_changed == 0 && bump_flag == 1) ? 28 :
  base_ok != 1 ? 29 :
  sig_changed == 1 ? 3 :
  1;

// Full transaction frame verifier including magic and dependency mask validation.
fn tx_eval_frame(magic:int, csum_ok:int, cur_epoch:int, req_epoch:int, packed_flags:int, dep_mask:int) -> int =
  magic != 1196644173 ? 21 :
  dep_mask < 0 ? 27 :
  tx_eval_commit(cur_epoch, req_epoch, (packed_flags & 4) != 0 ? 1 : 0, (packed_flags & 2) != 0 ? 1 : 0, (packed_flags & 1) != 0 ? 1 : 0, csum_ok);

// Deterministic interleaved concurrent multi-agent stress matrix (returns 0 iff 18/18 PASS).
fn tx_stress_test() -> int =
  // Initial state: epoch=1, shard1_root=101, shard2_root=202
  let e0 = 1 in
  let s1_0 = 101 in
  let s2_0 = 202 in
  // Agent A: body-only edit on shard 1, epoch 1 -> COMMIT_BODY (1), epoch stays 1, dirty=0
  let rA = tx_eval_frame(1196644173, 1, e0, 1, 1, 13) in
  let e1 = tx_next_epoch(e0, rA) in
  let dA = tx_dirty_mask(rA, 13) in
  let s1_1 = tx_next_shard_root(s1_0, rA, 1, 501, e1) in
  // Agent B: parallel body-only edit on shard 2, epoch 1 -> COMMIT_BODY (1), shard 1 unaffected
  let rB = tx_eval_frame(1196644173, 1, e1, 1, 1, 13) in
  let e2 = tx_next_epoch(e1, rB) in
  let dB = tx_dirty_mask(rB, 13) in
  let s2_1 = tx_next_shard_root(s2_0, rB, 2, 601, e2) in
  // Agent C: unbumped breaking signature change on shard 1 -> ABORT (24), root & epoch unchanged
  let rC = tx_eval_frame(1196644173, 1, e2, 1, 5, 13) in
  let e3 = tx_next_epoch(e2, rC) in
  let dC = tx_dirty_mask(rC, 13) in
  let s1_2 = tx_next_shard_root(s1_1, rC, 1, 502, e3) in
  // Agent D: OCC stale base conflict -> ABORT (29), root unchanged
  let rD = tx_eval_frame(1196644173, 1, e3, 1, 0, 13) in
  let s1_3 = tx_next_shard_root(s1_2, rD, 1, 503, e3) in
  // Agent E: explicit contract-bump on shard 1 -> COMMIT_BUMP (3), epoch 1->2 atomically, dirty=13
  let rE = tx_eval_frame(1196644173, 1, e3, 1, 7, 13) in
  let e4 = tx_next_epoch(e3, rE) in
  let dE = tx_dirty_mask(rE, 13) in
  let s1_4 = tx_next_shard_root(s1_3, rE, 1, 504, e4) in
  // Agent F: stale epoch 1 after bump -> ABORT (23), root & epoch unchanged
  let rF = tx_eval_frame(1196644173, 1, e4, 1, 1, 13) in
  let e5 = tx_next_epoch(e4, rF) in
  let s1_5 = tx_next_shard_root(s1_4, rF, 1, 505, e5) in
  // Agent G: body-only edit on new epoch 2 -> COMMIT_BODY (1), dirty=0
  let rG = tx_eval_frame(1196644173, 1, e5, 2, 1, 13) in
  let dG = tx_dirty_mask(rG, 13) in
  let s1_6 = tx_next_shard_root(s1_5, rG, 1, 506, e5) in
  // Agent H: no-op contract-bump -> ABORT (28)
  let rH = tx_eval_frame(1196644173, 1, e5, 2, 3, 13) in
  // Agent I: bad magic -> ABORT (21), bad checksum -> ABORT (22), bad dep_mask -> ABORT (27)
  let rI1 = tx_eval_frame(1196644172, 1, e5, 2, 1, 13) in
  let rI2 = tx_eval_frame(1196644173, 0, e5, 2, 1, 13) in
  let rI3 = tx_eval_frame(1196644173, 1, e5, 2, 1, -1) in
  // Agent J: OCC idempotent replay -> IDEMPOTENT (2), root unchanged
  let rJ = tx_occ_check(506, 504, 506) in
  let s1_7 = tx_next_shard_root(s1_6, rJ, 1, 506, e5) in
  let ok =
    (rA == 1 && e1 == 1 && dA == 0 && s1_1 != s1_0 ? 1 : 0) +
    (rB == 1 && e2 == 1 && dB == 0 && s2_1 != s2_0 ? 1 : 0) +
    (rC == 24 && e3 == 1 && dC == 0 && s1_2 == s1_1 ? 1 : 0) +
    (rD == 29 && s1_3 == s1_1 ? 1 : 0) +
    (rE == 3 && e4 == 2 && dE == 13 && s1_4 != s1_3 ? 1 : 0) +
    (rF == 23 && e5 == 2 && s1_5 == s1_4 ? 1 : 0) +
    (rG == 1 && dG == 0 && s1_6 != s1_5 ? 1 : 0) +
    (rH == 28 ? 1 : 0) +
    (rI1 == 21 ? 1 : 0) +
    (rI2 == 22 ? 1 : 0) +
    (rI3 == 27 ? 1 : 0) +
    (rJ == 2 && s1_7 == s1_6 ? 1 : 0) +
    (tx_occ_check(506, 506, 507) == 1 ? 1 : 0) +
    (tx_occ_check(506, 500, 507) == 29 ? 1 : 0) +
    (tx_shard_id(257) == 1 ? 1 : 0) +
    (tx_shard_id(258) == 2 ? 1 : 0) +
    (tx_dirty_mask(3, 65549) == 13 ? 1 : 0) +
    (tx_dirty_mask(1, 65549) == 0 ? 1 : 0) in
  ok == 18 ? 0 : (100 + ok);

// Scalar CLI dispatch (4 scalar args via binary stdin, 1 int64 result via stdout).
//   op=99: full deterministic concurrent stress matrix (0 on 18/18 PASS)
//   op=1:  hot-path tx eval (a=cur_epoch, b=req_epoch, c=sig*8 + bump*4 + base_ok*2 + csum_ok)
//   op=2:  atomic next epoch (a=cur_epoch, b=tx_rc, c=0)
//   op=3:  atomic dirty mask (a=tx_rc, b=dep_mask, c=0)
//   op=4:  rollback-safe shard check (returns 1=unchanged, 2=advanced; a=prev_root, b=tx_rc, c=sym_id)
//   op=5:  OCC check (a=cur_hash, b=base_hash, c=new_hash)
fn main(op:int, a:int, b:int, c:int) -> int =
  op == 99 ? tx_stress_test() :
  op == 1 ? tx_eval_commit(a, b, (c & 8) != 0 ? 1 : 0, (c & 4) != 0 ? 1 : 0, (c & 2) != 0 ? 1 : 0, c & 1) :
  op == 2 ? tx_next_epoch(a, b) :
  op == 3 ? tx_dirty_mask(a, b) :
  op == 4 ? (tx_next_shard_root(a, b, c, 999, 2) == a ? 1 : 2) :
  op == 5 ? tx_occ_check(a, b, c) :
  25;
