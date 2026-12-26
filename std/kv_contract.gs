// Canonical GS Standard Library: std/kv_contract (ABI v1)
// Pure zero-libc contract for embedded WAL/KV engine: frame header, CRC/length
// verification, GET/PUT/DEL/SCAN operations, sequence monotonicity, and
// compaction/recovery state machine.
//
// Error codes (fail-closed):
//   0   = OK
//   501 = invalid frame magic (expected 1196641110 == "GSKV" / 0x47534B56)
//   502 = unsupported frame version (expected 1)
//   503 = invalid operation type (1=GET, 2=PUT, 3=DEL, 4=SCAN)
//   504 = key/value/scan length out of bounds
//   505 = CRC mismatch or zero CRC
//   506 = truncated frame (avail_bytes < header_bytes + key_len + val_len)
//   507 = invalid compaction/recovery state or illegal state transition
//   508 = sequence monotonicity violation (next_seq <= prev_seq)
//   599 = unknown op

// ---- Constants ----
fn kvc_magic() -> int = 1196641110;
fn kvc_version() -> int = 1;
fn kvc_header_bytes() -> int = 24;
fn kvc_max_key_len() -> int = 4096;
fn kvc_max_val_len() -> int = 16777216;
fn kvc_max_scan_limit() -> int = 10000;

// ---- Operations ----
fn kvc_op_get() -> int = 1;
fn kvc_op_put() -> int = 2;
fn kvc_op_del() -> int = 3;
fn kvc_op_scan() -> int = 4;

fn kvc_valid_op(op_type: int) -> int =
  ((op_type >= 1) && (op_type <= 4)) ? 1 : 0;

// ---- Frame header validator ----
fn kvc_check_frame_header(magic: int, version: int, op_type: int, flags: int) -> int =
  (magic != kvc_magic()) ? 501 :
  (version != kvc_version()) ? 502 :
  (kvc_valid_op(op_type) == 0) ? 503 :
  (flags != 0) ? 503 : 0;

// ---- Frame bounds & truncation validator ----
fn kvc_check_frame_bounds(op_type: int, key_len: int, val_len: int, avail_bytes: int) -> int =
  (kvc_valid_op(op_type) == 0) ? 503 :
  ((key_len <= 0) || (key_len > kvc_max_key_len())) ? 504 :
  ((val_len < 0) || (val_len > kvc_max_val_len())) ? 504 :
  (((op_type == 1) || (op_type == 3)) && (val_len != 0)) ? 504 :
  (avail_bytes < (kvc_header_bytes() + key_len + val_len)) ? 506 : 0;

// ---- CRC & sequence monotonicity validator ----
fn kvc_check_crc_and_seq(expected_crc: int, actual_crc: int, prev_seq: int, next_seq: int) -> int =
  ((expected_crc == 0) || (actual_crc == 0) || (expected_crc != actual_crc)) ? 505 :
  ((prev_seq < 0) || (next_seq <= prev_seq)) ? 508 : 0;

// ---- SCAN range bounds validator ----
fn kvc_check_scan(key_len: int, limit: int, max_bytes: int, flags: int) -> int =
  (flags != 0) ? 503 :
  ((key_len < 0) || (key_len > kvc_max_key_len())) ? 504 :
  ((limit <= 0) || (limit > kvc_max_scan_limit())) ? 504 :
  ((max_bytes <= 0) || (max_bytes > kvc_max_val_len())) ? 504 : 0;

// ---- Compaction / recovery state machine ----
// 0=IDLE, 1=RECOVERING, 2=REPLAYING, 3=ACTIVE, 4=COMPACTING, 5=FLUSHING, 6=CORRUPT, 7=CLOSED
fn kvc_valid_state(st: int) -> int =
  ((st >= 0) && (st <= 7)) ? 1 : 0;

fn kvc_check_state_transition(from_st: int, to_st: int) -> int =
  ((kvc_valid_state(from_st) == 0) || (kvc_valid_state(to_st) == 0)) ? 507 :
  ((from_st == 0) && ((to_st == 1) || (to_st == 7))) ? 0 :
  ((from_st == 1) && ((to_st == 2) || (to_st == 3) || (to_st == 6) || (to_st == 7))) ? 0 :
  ((from_st == 2) && ((to_st == 3) || (to_st == 6))) ? 0 :
  ((from_st == 3) && ((to_st == 4) || (to_st == 5) || (to_st == 6) || (to_st == 7))) ? 0 :
  ((from_st == 4) && ((to_st == 5) || (to_st == 3) || (to_st == 6))) ? 0 :
  ((from_st == 5) && ((to_st == 3) || (to_st == 7) || (to_st == 6))) ? 0 :
  ((from_st == 6) && ((to_st == 1) || (to_st == 7))) ? 0 :
  ((from_st == 7) && (to_st == 0)) ? 0 : 507;

// ---- Self-test (returns 0 on full PASS, non-zero bitmask on failure) ----
fn kvc_selftest(seed: int) -> int =
  let z = seed & 0 in
  let e1 = (kvc_check_frame_header(1196641110, 1, 2, z) == 0 && kvc_check_frame_header(1, 1, 2, 0) == 501 && kvc_check_frame_header(1196641110, 2, 2, 0) == 502) ? 0 : 1 in
  let e2 = (kvc_check_frame_bounds(2, 16, 64, 104) == 0 && kvc_check_frame_bounds(1, 16, 0, 40) == 0 && kvc_check_frame_bounds(1, 16, 1, 50) == 504 && kvc_check_frame_bounds(2, 16, 64, 103) == 506) ? 0 : 2 in
  let e3 = (kvc_check_crc_and_seq(4242, 4242, 10, 11) == 0 && kvc_check_crc_and_seq(4242, 4243, 10, 11) == 505 && kvc_check_crc_and_seq(4242, 4242, 10, 10) == 508) ? 0 : 4 in
  let e4 = (kvc_check_scan(0, 100, 65536, 0) == 0 && kvc_check_scan(0, 0, 65536, 0) == 504 && kvc_check_scan(0, 100, 0, 0) == 504) ? 0 : 8 in
  let e5 = (kvc_check_state_transition(0, 1) == 0 && kvc_check_state_transition(1, 2) == 0 && kvc_check_state_transition(2, 3) == 0 && kvc_check_state_transition(3, 4) == 0) ? 0 : 16 in
  let e6 = (kvc_check_state_transition(0, 3) == 507 && kvc_check_state_transition(6, 3) == 507 && kvc_check_state_transition(6, 1) == 0) ? 0 : 32 in
  e1 | e2 | e3 | e4 | e5 | e6;

fn main(op: int, a: int, b: int, c: int, d: int, e: int) -> int =
  (op == 1) ? kvc_check_frame_header(a, b, c, d) :
  (op == 2) ? kvc_check_frame_bounds(a, b, c, d) :
  (op == 3) ? kvc_check_crc_and_seq(a, b, c, d) :
  (op == 4) ? kvc_check_scan(a, b, c, d) :
  (op == 5) ? kvc_check_state_transition(a, b) :
  (op == 6) ? kvc_selftest(a) : 599;
