// gs_replay_store_engine.gs
// Deterministic zero-libc pure-GS hash-chained replay trace verifier & rollback decision engine.
//
// Scalar ABI (6 int64 inputs -> 1 int64 result):
//   mode:        0 = internal selftest matrix
//                1 = append/verify single link (seq, op_code, payload, expected_hash, prev_hash)
//                2 = verify 3-link chain + snapshot digest (seq_base, op_base, payload_base, expected_final, snap_hash)
//                3 = truncation / length check (expected_len=seq, -, -, -, actual_len=snap_or_len)
//                4 = rollback decision (cur_seq=seq, -, -, cp_verified=expected_hash, cp_seq=snap_or_len)
//
// Return codes:
//   0  = PASS / valid
//   10 = ERR_SELFTEST_FAIL
//   11 = ERR_INVALID_MODE
//   12 = ERR_SEQ_REORDER
//   13 = ERR_TAMPER
//   14 = ERR_TRUNCATED
//   15 = ERR_SNAPSHOT_MISMATCH
//   16 = ERR_INVALID_OPCODE
//   17 = ERR_ROLLBACK_REQUIRED (valid verified checkpoint approved)
//   18 = ERR_ROLLBACK_DENIED (invalid/unverified/out-of-range checkpoint)

fn rp_mask31(x:int) -> int
  = x & 2147483647;

// Deterministic non-cryptographic algebraic 31-bit chain step (zero-libc, sign-safe int64).
fn rp_mix(x:int) -> int
  = rp_mask31(rp_mask31((x ^ (x >> 13)) * 1103515245 + 12345));

fn rp_hash_step(prev_hash:int, seq:int, op_code:int, payload:int) -> int
  = rp_mix(rp_mask31(prev_hash * 33 + seq * 131 + op_code * 17 + rp_mask31(payload)));

fn rp_genesis() -> int
  = 1732584193;

fn rp_valid_op(op_code:int) -> int
  = (op_code >= 1 && op_code <= 15) ? 1 : 0;

fn rp_chain3(s0:int, o0:int, p0:int, s1:int, o1:int, p1:int, s2:int, o2:int, p2:int) -> int
  = rp_hash_step(rp_hash_step(rp_hash_step(rp_genesis(), s0, o0, p0), s1, o1, p1), s2, o2, p2);

fn rp_verify_link(prev_hash:int, seq:int, op_code:int, payload:int, expected_hash:int) -> int
  = (seq < 1) ? 12 :
    ((rp_valid_op(op_code) == 0) ? 16 :
    ((rp_hash_step(prev_hash, seq, op_code, payload) != expected_hash) ? 13 : 0));

fn rp_verify_chain3(seq_base:int, op_base:int, payload_base:int, expected_final:int, snap_hash:int) -> int
  = (seq_base < 1) ? 12 :
    ((rp_valid_op(op_base) == 0 || rp_valid_op(op_base + 1) == 0 || rp_valid_op(op_base + 2) == 0) ? 16 :
    ((rp_chain3(seq_base, op_base, payload_base,
                seq_base + 1, op_base + 1, payload_base + 7,
                seq_base + 2, op_base + 2, payload_base + 13) != expected_final) ? 13 :
    ((snap_hash != expected_final) ? 15 : 0)));

fn rp_check_trunc(expected_len:int, actual_len:int) -> int
  = (expected_len < 0 || actual_len < 0) ? 12 :
    ((actual_len < expected_len) ? 14 :
    ((actual_len > expected_len) ? 12 : 0));

fn rp_rollback_decision(cur_seq:int, cp_seq:int, cp_verified:int) -> int
  = (cur_seq < 1 || cp_seq < 0 || cp_seq >= cur_seq || cp_verified != 1) ? 18 : 17;

fn rp_selftest() -> int
  = (rp_verify_link(rp_genesis(), 1, 3, 42, rp_hash_step(rp_genesis(), 1, 3, 42)) != 0) ? 10 :
    ((rp_verify_link(rp_genesis(), 1, 3, 43, rp_hash_step(rp_genesis(), 1, 3, 42)) != 13) ? 10 :
    ((rp_verify_link(rp_genesis(), 0, 3, 42, 0) != 12) ? 10 :
    ((rp_verify_link(rp_genesis(), 1, 0, 42, 0) != 16) ? 10 :
    ((rp_verify_link(rp_genesis(), 1, 16, 42, 0) != 16) ? 10 :
    ((rp_chain3(1, 2, 10, 2, 3, 17, 3, 4, 23) == rp_chain3(1, 2, 10, 3, 4, 23, 2, 3, 17)) ? 10 :
    ((rp_verify_chain3(1, 2, 10, rp_chain3(1, 2, 10, 2, 3, 17, 3, 4, 23),
                       rp_chain3(1, 2, 10, 2, 3, 17, 3, 4, 23)) != 0) ? 10 :
    ((rp_verify_chain3(1, 2, 10, rp_chain3(1, 2, 10, 2, 3, 17, 3, 4, 23), 999) != 15) ? 10 :
    ((rp_verify_chain3(1, 2, 10, 999, 999) != 13) ? 10 :
    ((rp_check_trunc(5, 5) != 0) ? 10 :
    ((rp_check_trunc(5, 3) != 14) ? 10 :
    ((rp_check_trunc(5, 6) != 12) ? 10 :
    ((rp_rollback_decision(10, 7, 1) != 17) ? 10 :
    ((rp_rollback_decision(10, 7, 0) != 18) ? 10 :
    ((rp_rollback_decision(10, 10, 1) != 18) ? 10 :
    ((rp_rollback_decision(10, -1, 1) != 18) ? 10 : 0)))))))))))))));

fn gs_replay_store_engine_eval(mode:int, seq:int, op_code:int, payload:int, expected_hash:int, snap_or_len:int) -> int
  ensures result == 0 || (result >= 10 && result <= 18)
  = (rp_selftest() != 0) ? 10 :
    ((mode == 0) ? 0 :
    ((mode == 1) ? rp_verify_link(snap_or_len, seq, op_code, payload, expected_hash) :
    ((mode == 2) ? rp_verify_chain3(seq, op_code, payload, expected_hash, snap_or_len) :
    ((mode == 3) ? rp_check_trunc(seq, snap_or_len) :
    ((mode == 4) ? rp_rollback_decision(seq, snap_or_len, expected_hash) : 11)))));
