// Consolidated domain module: std/kv_wal_core.gs
// Members: std/kv.gs, std/kv_contract.gs, std/kv_wal.gs, std/kv_wal_engine.gs, std/wal.gs, std/wal_frame.gs

// === begin std/kv.gs ===
// Canonical GS Standard Library: std/kv (ABI v1)
// Strict KEY=VAL / dotenv line parser contracts & byte-stream engine
// (rejects ctrl, NUL, unclosed quotes, unknown escapes, duplicate keys).
//
// Region ABI (>= 1024 i32 words; caller input placed at offsets >= 512):
//   s[0]  : ok (1=valid, 0=error)
//   s[1]  : err (0=ok, 1=format, 2=ctrl, 3=unclosed_quote, 4=dup_key, 5=bad_region, 6=too_many_keys)
//   s[2]  : pair_count
//   s[3]  : line_num (1-based)
//   s[4]  : err_pos
//   s[5]  : comment_lines
//   s[6]  : blank_lines
//   s[7]  : last_val_quoted (0=unquoted, 1=single, 2=double)
//   s[16..143] : up to 64 recorded (key_off, key_len) pairs for exact dup-key detection
//   s[144..152]: parser state scratch
import std/math
/// KV write-ahead log (WAL) core: kv cc is ctrl. params: (b:int); returns `int` (pure/deterministic contract; check caller bounds).
fn kv_cc_is_ctrl(b:int) -> int = (b < 32 && b != 9) || b == 127 ? 1 : 0;
/// KV write-ahead log (WAL) core: kv cc is ws. params: (b:int); returns `int` (pure/deterministic contract; check caller bounds).
fn kv_cc_is_ws(b:int) -> int = (b == 32 || b == 9) ? 1 : 0;
/// KV write-ahead log (WAL) core: kv cc is bad ctrl. params: (b:int); returns `int` (pure/deterministic contract; check caller bounds).
fn kv_cc_is_bad_ctrl(b:int) -> int = (b == 0 || (b < 32 && b != 9 && b != 10 && b != 13) || b == 127) ? 1 : 0;
import std/toml_key_scan

/// KV write-ahead log (WAL) core: std kv is key char. params: (b:int); returns `int` (pure/deterministic contract; check caller bounds).
fn std_kv_is_key_char(b:int) -> int =
  (dotenv_key_start_ok(b) == 1 || (b >= 48 && b <= 57)) ? 1 : 0;
/// KV write-ahead log (WAL) core: std kv fail. params: (s:ints, err:int, pos:int); returns `ints` (pure/deterministic contract; check caller bounds).
fn std_kv_fail(s:ints, err:int, pos:int) -> ints =
  ints_set(ints_set(ints_set(s, 0, 0), 1, err), 4, pos);

// Pure ints-threaded slice equality (writes result to s[149])
/// KV write-ahead log (WAL) core: std kv eq step. params: (s:ints, i:int, off:int, a:int, b:int); returns `ints` (negative/`-1` on error or invalid input).
fn std_kv_eq_step(s:ints, i:int, off:int, a:int, b:int) -> ints =
  ints_get(s, 149, 0) == 0 ? s :
  ints_get(s, off + a + i, -1) == ints_get(s, off + b + i, -2) ? s : ints_set(s, 149, 0);

// Pure ints-threaded dup check (writes found flag to s[148])
/// KV write-ahead log (WAL) core: std kv dup step. params: (s:ints, idx:int, off:int, kstart:int, klen:int); returns `ints` (pure/deterministic contract; check caller bounds).
fn std_kv_dup_step(s:ints, idx:int, off:int, kstart:int, klen:int) -> ints =
  ints_get(s, 148, 0) == 1 ? s :
  let a = ints_get(s, 16 + idx * 2, 0) in
  let la = ints_get(s, 16 + idx * 2 + 1, 0) in
  la != klen ? s :
  let s1 = iterate(std_kv_eq_step, klen, ints_set(s, 149, 1), off, a, kstart) in
  ints_get(s1, 149, 0) == 1 ? ints_set(s1, 148, 1) : s1;

/// KV write-ahead log (WAL) core: std kv do record. params: (s:ints, n:int, kstart:int, klen:int); returns `ints` (pure/deterministic contract; check caller bounds).
fn std_kv_do_record(s:ints, n:int, kstart:int, klen:int) -> ints =
  let s1 = ints_set(ints_set(s, 16 + n * 2, kstart), 16 + n * 2 + 1, klen) in
  ints_set(ints_set(s1, 2, n + 1), 144, 3);

/// KV write-ahead log (WAL) core: std kv record key. params: (s:ints, off:int, kstart:int, klen:int, pos:int); returns `ints` (pure/deterministic contract; check caller bounds).
fn std_kv_record_key(s:ints, off:int, kstart:int, klen:int, pos:int) -> ints =
  let n = ints_get(s, 2, 0) in
  let s0 = ints_set(s, 148, 0) in
  let s1 = n > 0 ? iterate(std_kv_dup_step, n, s0, off, kstart, klen) : s0 in
  let dup = ints_get(s1, 148, 0) in
  dup == 1 ? std_kv_fail(s1, 4, pos) :
  (n >= 64 ? std_kv_fail(s1, 6, pos) : std_kv_do_record(s1, n, kstart, klen));

/// KV write-ahead log (WAL) core: std kv step. params: (s:ints, i:int, off:int); returns `ints` (negative/`-1` on error or invalid input).
fn std_kv_step(s:ints, i:int, off:int) -> ints =
  ints_get(s, 1, 0) != 0 ? s :
  let b = ints_get(s, off + i, -1) in
  kv_cc_is_bad_ctrl(b) == 1 ? std_kv_fail(s, 2, i) :
  let st = ints_get(s, 144, 0) in
  let line = ints_get(s, 3, 1) in
  b == 13 ? ints_set(s, 147, 1) :
  b == 10 ? (
    let s_cr = ints_set(s, 147, 0) in
    st == 0 ? ints_set(ints_set(s_cr, 6, ints_get(s_cr, 6, 0) + 1), 3, line + 1) :
    st == 1 ? ints_set(ints_set(s_cr, 144, 0), 3, line + 1) :
    st == 2 ? std_kv_fail(s_cr, 1, i) :
    st == 3 ? ints_set(ints_set(ints_set(s_cr, 144, 0), 7, 0), 3, line + 1) :
    st == 4 ? ints_set(ints_set(s_cr, 144, 0), 3, line + 1) :
    st == 8 ? ints_set(ints_set(s_cr, 144, 0), 3, line + 1) :
    std_kv_fail(s_cr, 3, i)
  ) :
  ints_get(s, 147, 0) == 1 ? std_kv_fail(s, 2, i) :
  st == 1 ? s :
  st == 0 ? (
    kv_cc_is_ws(b) == 1 ? s :
    b == 35 ? ints_set(ints_set(s, 144, 1), 5, ints_get(s, 5, 0) + 1) :
    dotenv_key_start_ok(b) == 1 ?
      ints_set(ints_set(ints_set(s, 144, 2), 145, i), 146, 1) :
    std_kv_fail(s, 1, i)
  ) :
  st == 2 ? (
    std_kv_is_key_char(b) == 1 ? ints_set(s, 146, ints_get(s, 146, 0) + 1) :
    b == 61 ?
      std_kv_record_key(s, off, ints_get(s, 145, 0), ints_get(s, 146, 0), ints_get(s, 145, 0)) :
    std_kv_fail(s, 1, i)
  ) :
  st == 3 ? (
    b == 39 ? ints_set(ints_set(s, 144, 5), 7, 1) :
    b == 34 ? ints_set(ints_set(s, 144, 6), 7, 2) :
    ints_set(ints_set(s, 144, 4), 7, 0)
  ) :
  st == 4 ? s :
  st == 5 ? (b == 39 ? ints_set(s, 144, 8) : s) :
  st == 6 ? (
    b == 34 ? ints_set(s, 144, 8) :
    b == 92 ? ints_set(s, 144, 7) : s
  ) :
  st == 7 ? (
    (b == 34 || b == 92 || b == 110 || b == 114 || b == 116) ? ints_set(s, 144, 6) :
      std_kv_fail(s, 1, i)
  ) :
  st == 8 ? (
    kv_cc_is_ws(b) == 1 ? s :
    b == 35 ? ints_set(s, 144, 1) :
    std_kv_fail(s, 1, i)
  ) : std_kv_fail(s, 1, i);

/// KV write-ahead log (WAL) core: std kv finalize. params: (s:ints, len:int); returns `ints` (pure/deterministic contract; check caller bounds).
fn std_kv_finalize(s:ints, len:int) -> ints =
  let st = ints_get(s, 144, 0) in
  ints_get(s, 147, 0) == 1 ? std_kv_fail(s, 2, len) :
  (st == 5 || st == 6 || st == 7) ? std_kv_fail(s, 3, len) :
  st == 2 ? std_kv_fail(s, 1, len) :
  ints_set(s, 0, 1);

/// KV write-ahead log (WAL) core: std kv parse run. params: (s:ints, off:int, len:int); returns `ints` (pure/deterministic contract; check caller bounds).
fn std_kv_parse_run(s:ints, off:int, len:int) -> ints =
  (ints_len(s) < 512 || off < 512 || len < 0 || off + len > ints_len(s)) ? std_kv_fail(s, 5, 0) :
  let s0 = ints_set(iterate(std_ini_zero_step, 160, s), 3, 1) in
  let s1 = iterate(std_kv_step, len, s0, off) in
  ints_get(s1, 1, 0) != 0 ? s1 : std_kv_finalize(s1, len);
/// KV write-ahead log (WAL) core: std kv is ctrl. params: (b:int); returns `int` (`1`/true on match, `0`/false otherwise).
fn std_kv_is_ctrl(b:int) -> int =
  kv_cc_is_ctrl(b);
// === end std/kv.gs ===

// === begin std/kv_contract.gs ===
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
/// KV write-ahead log (WAL) core: kvc magic. params: (none); returns `int` (pure/deterministic contract; check caller bounds).
fn kvc_magic() -> int = 1196641110;
/// KV write-ahead log (WAL) core: kvc max scan limit. params: (none); returns `int` (pure/deterministic contract; check caller bounds).
fn kvc_max_scan_limit() -> int = 10000;

// ---- Operations ----
/// KV write-ahead log (WAL) core: kvc valid op. params: (op_type: int); returns `int` (pure/deterministic contract; check caller bounds).
fn kvc_valid_op(op_type: int) -> int =
  ((op_type >= 1) && (op_type <= 4)) ? 1 : 0;

// ---- Frame header validator ----
/// KV write-ahead log (WAL) core: kvc check frame header. params: (magic: int, version: int, op_type: int, flags: int); returns `int` (pure/deterministic contract; check caller bounds).
fn kvc_check_frame_header(magic: int, version: int, op_type: int, flags: int) -> int =
  (magic != kvc_magic()) ? 501 :
  (version != 1) ? 502 :
  (kvc_valid_op(op_type) == 0) ? 503 :
  (flags != 0) ? 503 : 0;

// ---- Frame bounds & truncation validator ----
/// KV write-ahead log (WAL) core: kvc check frame bounds. params: (op_type: int, key_len: int, val_len: int, avail_bytes: int); returns `int` (pure/deterministic contract; check caller bounds).
fn kvc_check_frame_bounds(op_type: int, key_len: int, val_len: int, avail_bytes: int) -> int =
  (kvc_valid_op(op_type) == 0) ? 503 :
  ((key_len <= 0) || (key_len > 4096)) ? 504 :
  ((val_len < 0) || (val_len > 16777216)) ? 504 :
  (((op_type == 1) || (op_type == 3)) && (val_len != 0)) ? 504 :
  (avail_bytes < (24 + key_len + val_len)) ? 506 : 0;

// ---- CRC & sequence monotonicity validator ----
/// KV write-ahead log (WAL) core: kvc check crc and seq. params: (expected_crc: int, actual_crc: int, prev_seq: int, next_seq: int); returns `int` (pure/deterministic contract; check caller bounds).
fn kvc_check_crc_and_seq(expected_crc: int, actual_crc: int, prev_seq: int, next_seq: int) -> int =
  ((expected_crc == 0) || (actual_crc == 0) || (expected_crc != actual_crc)) ? 505 :
  ((prev_seq < 0) || (next_seq <= prev_seq)) ? 508 : 0;

// ---- SCAN range bounds validator ----
/// KV write-ahead log (WAL) core: kvc check scan. params: (key_len: int, limit: int, max_bytes: int, flags: int); returns `int` (pure/deterministic contract; check caller bounds).
fn kvc_check_scan(key_len: int, limit: int, max_bytes: int, flags: int) -> int =
  (flags != 0) ? 503 :
  ((key_len < 0) || (key_len > 4096)) ? 504 :
  ((limit <= 0) || (limit > kvc_max_scan_limit())) ? 504 :
  ((max_bytes <= 0) || (max_bytes > 16777216)) ? 504 : 0;

// ---- Compaction / recovery state machine ----
// 0=IDLE, 1=RECOVERING, 2=REPLAYING, 3=ACTIVE, 4=COMPACTING, 5=FLUSHING, 6=CORRUPT, 7=CLOSED
/// KV write-ahead log (WAL) core: kvc valid state. params: (st: int); returns `int` (pure/deterministic contract; check caller bounds).
fn kvc_valid_state(st: int) -> int =
  ((st >= 0) && (st <= 7)) ? 1 : 0;

/// KV write-ahead log (WAL) core: kvc check state transition. params: (from_st: int, to_st: int); returns `int` (pure/deterministic contract; check caller bounds).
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
/// KV write-ahead log (WAL) core: kvc selftest. params: (seed: int); returns `int` (pure/deterministic contract; check caller bounds).
fn kvc_selftest(seed: int) -> int =
  let z = seed & 0 in
  let e1 = (kvc_check_frame_header(1196641110, 1, 2, z) == 0 && kvc_check_frame_header(1, 1, 2, 0) == 501 && kvc_check_frame_header(1196641110, 2, 2, 0) == 502) ? 0 : 1 in
  let e2 = (kvc_check_frame_bounds(2, 16, 64, 104) == 0 && kvc_check_frame_bounds(1, 16, 0, 40) == 0 && kvc_check_frame_bounds(1, 16, 1, 50) == 504 && kvc_check_frame_bounds(2, 16, 64, 103) == 506) ? 0 : 2 in
  let e3 = (kvc_check_crc_and_seq(4242, 4242, 10, 11) == 0 && kvc_check_crc_and_seq(4242, 4243, 10, 11) == 505 && kvc_check_crc_and_seq(4242, 4242, 10, 10) == 508) ? 0 : 4 in
  let e4 = (kvc_check_scan(0, 100, 65536, 0) == 0 && kvc_check_scan(0, 0, 65536, 0) == 504 && kvc_check_scan(0, 100, 0, 0) == 504) ? 0 : 8 in
  let e5 = (kvc_check_state_transition(0, 1) == 0 && kvc_check_state_transition(1, 2) == 0 && kvc_check_state_transition(2, 3) == 0 && kvc_check_state_transition(3, 4) == 0) ? 0 : 16 in
  let e6 = (kvc_check_state_transition(0, 3) == 507 && kvc_check_state_transition(6, 3) == 507 && kvc_check_state_transition(6, 1) == 0) ? 0 : 32 in
  e1 | e2 | e3 | e4 | e5 | e6;
// === end std/kv_contract.gs ===

// === begin std/kv_wal.gs ===
// std/kv_wal.gs — Pure-GS zero-libc mmap-friendly WAL record format & crash-safe replay engine.
// Reuses std/kv_contract.gs (zero duplication) with fail-closed checksum & bounds guards.

import std/hdr_status;

// WAL geometry constants
// Returns -1 on invalid op/bounds or overflow past max key+val+header.
/// KV write-ahead log (WAL) core: std kv wal rec total bytes. params: (op_type:int, key_len:int, val_len:int); returns `int` (pure/deterministic contract; check caller bounds).
fn std_kv_wal_rec_total_bytes(op_type:int, key_len:int, val_len:int) -> int =
  kvc_valid_op(op_type) == 0 ? (0 - 1) :
  (key_len < 0 || key_len > 4096) ? (0 - 1) :
  (val_len < 0 || val_len > 16777216) ? (0 - 1) :
  (24 + key_len + val_len);

// Round record size up to 8-byte boundary for aligned mmap scanning.
/// KV write-ahead log (WAL) core: std kv wal rec aligned bytes. params: (total_bytes:int); returns `int` (pure/deterministic contract; check caller bounds).
fn std_kv_wal_rec_aligned_bytes(total_bytes:int) -> int =
  total_bytes <= 0 ? (0 - 1) :
  (((total_bytes + 7) / 8) * 8);

// Deterministic pure-GS rolling checksum step (positive 31-bit safe fold).
/// KV write-ahead log (WAL) core: std kv wal checksum step. params: (acc:int, word:int); returns `int` (pure/deterministic contract; check caller bounds).
fn std_kv_wal_checksum_step(acc:int, word:int) -> int =
  ((acc * 1315423911 + word + 17) & 2147483647);

// Check whether an mmap slice [offset, offset + rec_bytes) stays within file_size bounds.
/// KV write-ahead log (WAL) core: std kv wal mmap offset valid. params: (offset:int, rec_bytes:int, file_size:int); returns `int` (pure/deterministic contract; check caller bounds).
fn std_kv_wal_mmap_offset_valid(offset:int, rec_bytes:int, file_size:int) -> int =
  (offset < 0 || rec_bytes <= 0 || file_size <= 0 || file_size > 1073741824) ? 0 :
  (offset + rec_bytes <= file_size) ? 1 : 0;

// Fail-closed single-record WAL verifier composing std/kv_contract.gs guards.
// Returns 0 on valid record, non-zero contract error code on rejection.
/// KV write-ahead log (WAL) core: std kv wal verify record. params: (magic:int, version:int, op_type:int, flags:int, key_len:int, val_len:int, avail_bytes:int, expected_crc:int, actual_crc:int, prev_seq:int, next_seq:int); returns `int` (pure/deterministic contract; check caller bounds).
fn std_kv_wal_verify_record(magic:int, version:int, op_type:int, flags:int, key_len:int, val_len:int, avail_bytes:int, expected_crc:int, actual_crc:int, prev_seq:int, next_seq:int) -> int =
  let e1 = kvc_check_frame_header(magic, version, op_type, flags) in
  e1 != 0 ? e1 :
  let e2 = kvc_check_frame_bounds(op_type, key_len, val_len, avail_bytes) in
  e2 != 0 ? e2 :
  kvc_check_crc_and_seq(expected_crc, actual_crc, prev_seq, next_seq);

// Crash-safe replay state machine step.
// If eof==1 -> CLEAN(4).
// If verify_rc==0 -> APPLY(1).
// If verify_rc!=0 and remaining bytes after offset <= page_size -> TRUNCATE_TAIL(3) (torn tail write).
// Otherwise (mid-file corruption) -> CORRUPT(5).
/// KV write-ahead log (WAL) core: std kv wal replay step. params: (state:int, verify_rc:int, eof:int, offset:int, rec_bytes:int, file_size:int); returns `int` (pure/deterministic contract; check caller bounds).
fn std_kv_wal_replay_step(state:int, verify_rc:int, eof:int, offset:int, rec_bytes:int, file_size:int) -> int =
  (state < 0 || state > 5) ? 5 :
  state == 5 ? 5 :
  eof == 1 ? 4 :
  verify_rc != 0 ? ((file_size - offset) <= 4096 ? 3 : 5) :
  std_kv_wal_mmap_offset_valid(offset, rec_bytes, file_size) == 1 ? 1 : 5;

// Checkpoint trigger predicate based on dirty byte budget or record count threshold.
/// KV write-ahead log (WAL) core: std kv wal should checkpoint. params: (dirty_bytes:int, max_dirty_bytes:int, rec_count:int, max_recs:int); returns `int` (pure/deterministic contract; check caller bounds).
fn std_kv_wal_should_checkpoint(dirty_bytes:int, max_dirty_bytes:int, rec_count:int, max_recs:int) -> int =
  (max_dirty_bytes <= 0 || max_recs <= 0) ? 1 :
  (dirty_bytes >= max_dirty_bytes || rec_count >= max_recs) ? 1 : 0;
// === end std/kv_wal.gs ===

// === begin std/kv_wal_engine.gs ===
// Canonical GS Standard Library: std/kv_wal_engine (ABI v1)
// Composable Pure-GS zero-libc append-only WAL record codec with real
// CRC-32C (Castagnoli, poly 0x82F63B78) checksum and deterministic
// mmap-ready crash-recovery scanner reusing std/wal_frame & std/crc32c.
//
// Binary WAL Record Format (LE, suitable for mmap append-only log):
//   [0..3]   magic     = "WAL1" (0x57414C31 = 1463897137, LE bytes 0x31,0x4C,0x41,0x57)
//   [4..5]   version   = 1 (u16 LE)
//   [6]      op        = 1 (PUT), 2 (DEL), 3 (CHECKPOINT)
//   [7]      flags     = 0
//   [8..11]  epoch     (u32 LE)
//   [12..15] seq       (u32 LE)
//   [16..17] key_len   (u16 LE)
//   [18..19] val_len   (u16 LE)
//   [20..]   key bytes (key_len) + value bytes (val_len)
//   [tail 4] crc32c    (u32 LE) over [0..20+key_len+val_len-1]
//
// Note on Pure-GS linear `ints`: CRC-32C is computed and stored as two
// unsigned 16-bit halves (lo16, hi16) in [0..65535] to avoid bit-31
// overflow in signed 32-bit `ints_set` cells.
//
// Recovery summary state at wal_st = 1120 (16 words):
//   +0  ok (1=clean or clean torn-tail stop, 0=invalid mid-log corruption/error)
//   +1  stop_err (0=clean EOF, -1=bad magic, -2=non-monotonic seq, -3=epoch regress,
//                 -4=len/bounds, -5=crc mismatch, -6=bad version/op, -7=torn tail)
//   +2  recovered_count
//   +3  valid_tail_offset (safe ftruncate offset for mmap crash recovery)
//   +4  last_epoch
//   +5  last_seq
//   +6  put_count
//   +7  del_count
//   +8  ckpt_count
//   +9  truncated_flag (1 if stopped at torn tail)
//   +10 scan_pos
//   +11 done_flag
//   +12 crc_lo16 (scratch)
//   +13 out_written (for wal_append_record)
//   +14 crc_hi16 (scratch)
//   +15 reserved
import std/crc8

/// KV write-ahead log (WAL) core: kw rb. params: (s:ints, i:int); returns `int` (pure/deterministic contract; check caller bounds).
fn kw_rb(s:ints, i:int) -> int = ints_get(s, i, 0) & 255;

/// KV write-ahead log (WAL) core: kw zero step. params: (s:ints, i:int, base:int); returns `ints` (pure/deterministic contract; check caller bounds).
fn kw_zero_step(s:ints, i:int, base:int) -> ints = ints_set(s, base + i, 0);
/// KV write-ahead log (WAL) core: kw zero range. params: (s:ints, base:int, n:int); returns `ints` (pure/deterministic contract; check caller bounds).
fn kw_zero_range(s:ints, base:int, n:int) -> ints = iterate(kw_zero_step, n, s, base);

/// KV write-ahead log (WAL) core: kw put u16 le. params: (s:ints, dst:int, v:int); returns `ints` (pure/deterministic contract; check caller bounds).
fn kw_put_u16_le(s:ints, dst:int, v:int) -> ints =
  ints_set(ints_set(s, dst, v & 255), dst + 1, (v >> 8) & 255);

/// KV write-ahead log (WAL) core: kw put u32 le. params: (s:ints, dst:int, v:int); returns `ints` (pure/deterministic contract; check caller bounds).
fn kw_put_u32_le(s:ints, dst:int, v:int) -> ints =
  let s1 = ints_set(ints_set(s, dst, v & 255), dst + 1, (v >> 8) & 255) in
  ints_set(ints_set(s1, dst + 2, (v >> 16) & 255), dst + 3, (v >> 24) & 255);

/// KV write-ahead log (WAL) core: kw put u32 halves le. params: (s:ints, dst:int, lo16:int, hi16:int); returns `ints` (pure/deterministic contract; check caller bounds).
fn kw_put_u32_halves_le(s:ints, dst:int, lo16:int, hi16:int) -> ints =
  kw_put_u16_le(kw_put_u16_le(s, dst, lo16), dst + 2, hi16);

/// KV write-ahead log (WAL) core: kw get u16 le. params: (s:ints, off:int); returns `int` (pure/deterministic contract; check caller bounds).
fn kw_get_u16_le(s:ints, off:int) -> int =
  kw_rb(s, off) | (kw_rb(s, off + 1) << 8);

/// KV write-ahead log (WAL) core: kw get u32 le. params: (s:ints, off:int); returns `int` (negative/`-1` on error or invalid input).
fn kw_get_u32_le(s:ints, off:int) -> int =
  kw_rb(s, off) | (kw_rb(s, off + 1) << 8) | (kw_rb(s, off + 2) << 16) | (kw_rb(s, off + 3) << 24);

// Split-16-bit Castagnoli CRC-32C using std_crc32c_poly_reflected() (0x82F63B78)
/// KV write-ahead log (WAL) core: kw crc poly lo. params: (none); returns `int` (pure/deterministic contract; check caller bounds).
fn kw_crc_poly_lo() -> int = std_crc32c_poly_reflected() & 65535;
/// KV write-ahead log (WAL) core: kw crc poly hi. params: (none); returns `int` (pure/deterministic contract; check caller bounds).
fn kw_crc_poly_hi() -> int = (std_crc32c_poly_reflected() >> 16) & 65535;

/// KV write-ahead log (WAL) core: kw crc bit lo. params: (lo:int, hi:int); returns `int` (pure/deterministic contract; check caller bounds).
fn kw_crc_bit_lo(lo:int, hi:int) -> int =
  let nlo = (lo >> 1) | ((hi & 1) << 15) in
  ((lo & 1) != 0) ? (nlo ^ kw_crc_poly_lo()) : nlo;

/// KV write-ahead log (WAL) core: kw crc bit hi. params: (lo:int, hi:int); returns `int` (pure/deterministic contract; check caller bounds).
fn kw_crc_bit_hi(lo:int, hi:int) -> int =
  let nhi = hi >> 1 in
  ((lo & 1) != 0) ? (nhi ^ kw_crc_poly_hi()) : nhi;

/// KV write-ahead log (WAL) core: kw crc step bit. params: (s:ints, i:int, dst_lo:int, dst_hi:int); returns `ints` (pure/deterministic contract; check caller bounds).
fn kw_crc_step_bit(s:ints, i:int, dst_lo:int, dst_hi:int) -> ints =
  let lo = ints_get(s, dst_lo, 0) in
  let hi = ints_get(s, dst_hi, 0) in
  ints_set(ints_set(s, dst_lo, kw_crc_bit_lo(lo, hi)), dst_hi, kw_crc_bit_hi(lo, hi));

/// KV write-ahead log (WAL) core: kw crc step byte. params: (s:ints, i:int, base:int, dst_lo:int, dst_hi:int); returns `ints` (negative/`-1` on error or invalid input).
fn kw_crc_step_byte(s:ints, i:int, base:int, dst_lo:int, dst_hi:int) -> ints =
  let b = kw_rb(s, base + i) in
  let s1 = ints_set(s, dst_lo, ints_get(s, dst_lo, 0) ^ b) in
  iterate(kw_crc_step_bit, 8, s1, dst_lo, dst_hi);

// Computes CRC-32C over s[base..base+n-1], writes lo16 to s[dst_lo] and hi16 to s[dst_hi].
/// KV write-ahead log (WAL) core: wal crc32c. params: (s:ints, base:int, n:int, dst_lo:int, dst_hi:int); returns `ints` (pure/deterministic contract; check caller bounds).
fn wal_crc32c(s:ints, base:int, n:int, dst_lo:int, dst_hi:int) -> ints =
  let s0 = ints_set(ints_set(s, dst_lo, 65535), dst_hi, 65535) in
  let s1 = iterate(kw_crc_step_byte, n, s0, base, dst_lo, dst_hi) in
  let lo = ints_get(s1, dst_lo, 0) ^ 65535 in
  let hi = ints_get(s1, dst_hi, 0) ^ 65535 in
  ints_set(ints_set(s1, dst_lo, lo), dst_hi, hi);

/// KV write-ahead log (WAL) core: kw copy step. params: (s:ints, i:int, src:int, dst:int); returns `ints` (pure/deterministic contract; check caller bounds).
fn kw_copy_step(s:ints, i:int, src:int, dst:int) -> ints =
  ints_set(s, dst + i, kw_rb(s, src + i));

/// KV write-ahead log (WAL) core: wal append after crc. params: (s:ints, dst:int, body_len:int); returns `ints` (pure/deterministic contract; check caller bounds).
fn wal_append_after_crc(s:ints, dst:int, body_len:int) -> ints =
  let lo = ints_get(s, 1132, 0) in
  let hi = ints_get(s, 1134, 0) in
  ints_set(kw_put_u32_halves_le(s, dst + body_len, lo, hi), 1133, body_len + 4);

/// KV write-ahead log (WAL) core: wal append record. params: (s:ints, dst:int, cap:int, op:int, epoch:int, seq:int, k_off:int, k_len:int, v_off:int, v_len:int); returns `ints` (negative/`-1` on error or invalid input).
fn wal_append_record(s:ints, dst:int, cap:int, op:int, epoch:int, seq:int, k_off:int, k_len:int, v_off:int, v_len:int) -> ints =
  let total = 20 + k_len + v_len + 4 in
  (k_len < 0 || v_len < 0 || op < 1 || op > 3 || total > cap) ?
    ints_set(s, 1133, -1) :
  let s1 = kw_put_u32_le(s, dst, wal_magic()) in
  let s2 = ints_set(ints_set(kw_put_u16_le(s1, dst + 4, 1), dst + 6, op & 255), dst + 7, 0) in
  let s3 = kw_put_u32_le(kw_put_u32_le(s2, dst + 8, epoch), dst + 12, seq) in
  let s4 = kw_put_u16_le(kw_put_u16_le(s3, dst + 16, k_len), dst + 18, v_len) in
  let s5 = k_len > 0 ? iterate(kw_copy_step, k_len, s4, k_off, dst + 20) : s4 in
  let s6 = v_len > 0 ? iterate(kw_copy_step, v_len, s5, v_off, dst + 20 + k_len) : s5 in
  let body_len = 20 + k_len + v_len in
  wal_append_after_crc(wal_crc32c(s6, dst, body_len, 1132, 1134), dst, body_len);

// Recovery scanner: verifies magic, version, op, monotonic (epoch, seq), CRC-32C
/// KV write-ahead log (WAL) core: kw stop. params: (s:ints, err:int, is_trunc:int); returns `ints` (pure/deterministic contract; check caller bounds).
fn kw_stop(s:ints, err:int, is_trunc:int) -> ints =
  ints_set(ints_set(ints_set(ints_set(s, 1121, err), 1129, is_trunc), 1131, 1), 1120, is_trunc);

/// KV write-ahead log (WAL) core: kw inc slot. params: (s:ints, slot:int); returns `ints` (pure/deterministic contract; check caller bounds).
fn kw_inc_slot(s:ints, slot:int) -> ints =
  ints_set(s, slot, ints_get(s, slot, 0) + 1);

/// KV write-ahead log (WAL) core: kw commit rec. params: (s:ints, rec_total:int, op:int, epoch:int, seq:int); returns `ints` (pure/deterministic contract; check caller bounds).
fn kw_commit_rec(s:ints, rec_total:int, op:int, epoch:int, seq:int) -> ints =
  let pos = ints_get(s, 1130, 0) + rec_total in
  let cnt = ints_get(s, 1122, 0) + 1 in
  let s1 = ints_set(ints_set(ints_set(ints_set(ints_set(s,
    1122, cnt),
    1123, pos),
    1124, epoch),
    1125, seq), 1130, pos) in
  op == 1 ? kw_inc_slot(s1, 1126) :
  op == 2 ? kw_inc_slot(s1, 1127) :
  kw_inc_slot(s1, 1128);

/// KV write-ahead log (WAL) core: kw check rec. params: (s:ints, off:int, magic:int, op:int, epoch:int, seq:int, plen:int, rec_total:int, stored_lo:int, stored_hi:int); returns `ints` (pure/deterministic contract; check caller bounds).
fn kw_check_rec(s:ints, off:int, magic:int, op:int, epoch:int, seq:int, plen:int, rec_total:int, stored_lo:int, stored_hi:int) -> ints =
  let exp_lo = ints_get(s, 1132, 0) in
  let exp_hi = ints_get(s, 1134, 0) in
  let prev_ep = ints_get(s, 1124, 0) in
  let prev_sq = ints_get(s, 1125, 0) in
  let crc_bad = (exp_lo != stored_lo || exp_hi != stored_hi) ? 1 : 0 in
  let v = wal_validate_header(magic, prev_ep, epoch, prev_sq, seq, plen, 0, crc_bad) in
  crc_bad != 0 ? kw_stop(s, -5, 0) :
  v != 0 ? kw_stop(s, v, 0) :
  (epoch == prev_ep && seq <= prev_sq) ? kw_stop(s, -2, 0) :
  kw_commit_rec(s, rec_total, op, epoch, seq);

/// KV write-ahead log (WAL) core: kw scan body. params: (s:ints, base:int, buf_len:int, pos:int); returns `ints` (pure/deterministic contract; check caller bounds).
fn kw_scan_body(s:ints, base:int, buf_len:int, pos:int) -> ints =
  let rem = buf_len - pos in
  rem == 0 ? ints_set(ints_set(s, 1131, 1), 1120, 1) :
  rem < 20 + 4 ? kw_stop(s, -7, 1) :
  let off = base + pos in
  let magic = kw_get_u32_le(s, off) in
  let ver = kw_get_u16_le(s, off + 4) in
  let op = kw_rb(s, off + 6) in
  let epoch = kw_get_u32_le(s, off + 8) in
  let seq = kw_get_u32_le(s, off + 12) in
  let klen = kw_get_u16_le(s, off + 16) in
  let vlen = kw_get_u16_le(s, off + 18) in
  magic != wal_magic() ? kw_stop(s, -1, 0) :
  (ver != 1 || op < 1 || op > 3) ? kw_stop(s, -6, 0) :
  let plen = klen + vlen in
  let body_len = 20 + plen in
  let rec_total = body_len + 4 in
  rec_total > rem ? kw_stop(s, -7, 1) :
  let stored_lo = kw_get_u16_le(s, off + body_len) in
  let stored_hi = kw_get_u16_le(s, off + body_len + 2) in
  kw_check_rec(wal_crc32c(s, off, body_len, 1132, 1134), off, magic, op, epoch, seq, plen, rec_total, stored_lo, stored_hi);

/// KV write-ahead log (WAL) core: kw scan step. params: (s:ints, i:int, base:int, buf_len:int); returns `ints` (pure/deterministic contract; check caller bounds).
fn kw_scan_step(s:ints, i:int, base:int, buf_len:int) -> ints =
  ints_get(s, 1131, 0) != 0 ? s :
  kw_scan_body(s, base, buf_len, ints_get(s, 1130, 0));

/// KV write-ahead log (WAL) core: wal recover scan. params: (s:ints, base:int, buf_len:int, max_records:int); returns `ints` (pure/deterministic contract; check caller bounds).
fn wal_recover_scan(s:ints, base:int, buf_len:int, max_records:int) -> ints =
  let s0 = kw_zero_range(s, 1120, 16) in
  buf_len == 0 ? ints_set(ints_set(s0, 1120, 1), 1131, 1) :
  iterate(kw_scan_step, max_records, s0, base, buf_len);

// ===========================================================================
// MP-KV Extensions (strict branchless value-mux for eager Pure-GS ternary):
//   (a) Idempotent write receipts keyed by request_id (zero-dup replay)
//   (b) rev7/rev8 dual-version snapshot isolation (pinned reader isolation)
//   (c) Independent split-16 FNV-1a + CRC-32C migration integrity gate
//       with fail-closed rollback on mismatch
//
// Memory map (non-overlapping with WAL buffer s[2048..3071] & scratch s[3072..3200]):
//   s[4096..4223] : 16 receipt slots x 8 words (used,req_id,ep,seq,rev,crc_lo,crc_hi,wal_off)
//   s[4256..4279] : receipt/WAL-writer control block & call args
//   s[4364..4379] : dual-version snapshot control block (slot A = 4400..4655, slot B = 4656..4911)
//   s[4920..4949] : migration integrity control block & expected manifest
// ===========================================================================

// Split-16-bit FNV-1a (offset 0x811c9dc5, prime 0x01000193), overflow-free in i31.
/// KV write-ahead log (WAL) core: kw fnv step byte. params: (s:ints, i:int, base:int, dst_lo:int, dst_hi:int); returns `ints` (pure/deterministic contract; check caller bounds).
fn kw_fnv_step_byte(s:ints, i:int, base:int, dst_lo:int, dst_hi:int) -> ints =
  let b = kw_rb(s, base + i) in
  let lo = ints_get(s, dst_lo, 0) ^ b in
  let hi = ints_get(s, dst_hi, 0) in
  let t0 = lo * 403 in
  let nlo = t0 & 65535 in
  let nhi = (hi * 403 + (t0 >> 16) + ((lo & 255) << 8)) & 65535 in
  ints_set(ints_set(s, dst_lo, nlo), dst_hi, nhi);

/// KV write-ahead log (WAL) core: wal fnv1a. params: (s:ints, base:int, n:int, dst_lo:int, dst_hi:int); returns `ints` (pure/deterministic contract; check caller bounds).
fn wal_fnv1a(s:ints, base:int, n:int, dst_lo:int, dst_hi:int) -> ints =
  let s0 = ints_set(ints_set(s, dst_lo, 40389), dst_hi, 33052) in
  iterate(kw_fnv_step_byte, n, s0, base, dst_lo, dst_hi);

// Conditional write helper: writes v only when en != 0, else preserves existing cell.
/// KV write-ahead log (WAL) core: kw cwr. params: (s:ints, idx:int, v:int, en:int); returns `ints` (pure/deterministic contract; check caller bounds).
fn kw_cwr(s:ints, idx:int, v:int, en:int) -> ints =
  let cur = ints_get(s, idx, 0) in
  ints_set(s, idx, en != 0 ? v : cur);

/// KV write-ahead log (WAL) core: kw cwr from. params: (s:ints, dst:int, src:int, en:int); returns `ints` (pure/deterministic contract; check caller bounds).
fn kw_cwr_from(s:ints, dst:int, src:int, en:int) -> ints =
  let cur = ints_get(s, dst, 0) in
  let val = ints_get(s, src, 0) in
  ints_set(s, dst, en != 0 ? val : cur);

/// KV write-ahead log (WAL) core: kw cadd. params: (s:ints, idx:int, delta:int, en:int); returns `ints` (pure/deterministic contract; check caller bounds).
fn kw_cadd(s:ints, idx:int, delta:int, en:int) -> ints =
  let cur = ints_get(s, idx, 0) in
  ints_set(s, idx, en != 0 ? (cur + delta) : cur);

// ---------------------------------------------------------------------------
// (a) Idempotent Write Receipts
// Args stored in s[4272..4279]:
//   4272: wal_base, 4273: req_id, 4274: epoch, 4275: rev,
//   4276: k_off, 4277: k_len, 4278: v_off, 4279: v_len
// ---------------------------------------------------------------------------
/// KV write-ahead log (WAL) core: kv idemp init. params: (s:ints, wal_cap:int); returns `ints` (pure/deterministic contract; check caller bounds).
fn kv_idemp_init(s:ints, wal_cap:int) -> ints =
  let s1 = kw_zero_range(s, 4096, 128) in
  let s2 = kw_zero_range(s1, 4256, 24) in
  ints_set(s2, 4265, wal_cap);

/// KV write-ahead log (WAL) core: kv idemp set kv. params: (s:ints, k_off:int, k_len:int, v_off:int, v_len:int); returns `ints` (pure/deterministic contract; check caller bounds).
fn kv_idemp_set_kv(s:ints, k_off:int, k_len:int, v_off:int, v_len:int) -> ints =
  ints_set(ints_set(ints_set(ints_set(s, 4276, k_off), 4277, k_len), 4278, v_off), 4279, v_len);

/// KV write-ahead log (WAL) core: kv rcpt find step. params: (s:ints, i:int, req_id:int); returns `ints` (pure/deterministic contract; check caller bounds).
fn kv_rcpt_find_step(s:ints, i:int, req_id:int) -> ints =
  let cur = ints_get(s, 4267, 0) in
  let base = 4096 + i * 8 in
  let hit = (cur < 0 && ints_get(s, base, 0) == 1 && ints_get(s, base + 1, 0) == req_id) ? 1 : 0 in
  ints_set(s, 4267, hit != 0 ? i : cur);

/// KV write-ahead log (WAL) core: kv rcpt find. params: (s:ints, req_id:int); returns `ints` (negative/`-1` on error or invalid input).
fn kv_rcpt_find(s:ints, req_id:int) -> ints =
  iterate(kv_rcpt_find_step, 16, ints_set(s, 4267, -1), req_id);

/// KV write-ahead log (WAL) core: kv idemp replay if. params: (s:ints, idx:int, en:int); returns `ints` (pure/deterministic contract; check caller bounds).
fn kv_idemp_replay_if(s:ints, idx:int, en:int) -> ints =
  let base = 4096 + (en != 0 ? idx : 0) * 8 in
  let s1 = kw_cwr(s, 4257, 1, en) in
  let s2 = kw_cwr(s1, 4258, 1, en) in
  let s3 = kw_cwr_from(s2, 4259, base + 3, en) in
  let s4 = kw_cwr_from(s3, 4260, base + 4, en) in
  let s5 = kw_cwr_from(s4, 4261, base + 5, en) in
  let s6 = kw_cwr_from(s5, 4262, base + 6, en) in
  let s7 = kw_cwr_from(s6, 4263, base + 7, en) in
  kw_cadd(s7, 4270, 1, en);

/// KV write-ahead log (WAL) core: kv idemp commit if. params: (s:ints, seq:int, wal_off:int, slot:int, en:int); returns `ints` (pure/deterministic contract; check caller bounds).
fn kv_idemp_commit_if(s:ints, seq:int, wal_off:int, slot:int, en:int) -> ints =
  let written = ints_get(s, 1133, 0) in
  let ok = (en != 0 && written >= 0) ? 1 : 0 in
  let fail = (en != 0 && written < 0) ? 1 : 0 in
  let base = 4096 + (ok != 0 ? slot : 0) * 8 in
  let s0 = kw_cwr(kw_cwr(s, 4257, -3, fail), 4258, 0, fail) in
  let s1 = kw_cwr(s0, base, 1, ok) in
  let s2 = kw_cwr_from(s1, base + 1, 4273, ok) in
  let s3 = kw_cwr_from(s2, base + 2, 4274, ok) in
  let s4 = kw_cwr(s3, base + 3, seq, ok) in
  let s5 = kw_cwr_from(s4, base + 4, 4275, ok) in
  let s6 = kw_cwr_from(s5, base + 5, 4268, ok) in
  let s7 = kw_cwr_from(s6, base + 6, 4269, ok) in
  let s8 = kw_cwr(s7, base + 7, wal_off, ok) in
  let s9 = kw_cwr(s8, 4256, slot + 1, ok) in
  let s10 = kw_cwr(s9, 4257, 0, ok) in
  let s11 = kw_cwr(s10, 4258, 0, ok) in
  let s12 = kw_cwr(s11, 4259, seq, ok) in
  let s13 = kw_cwr_from(s12, 4260, 4275, ok) in
  let s14 = kw_cwr_from(s13, 4261, 4268, ok) in
  let s15 = kw_cwr_from(s14, 4262, 4269, ok) in
  let s16 = kw_cwr(s15, 4263, wal_off, ok) in
  let s17 = kw_cadd(s16, 4264, written, ok) in
  kw_cadd(s17, 4266, 1, ok);

/// KV write-ahead log (WAL) core: kv idemp wal if. params: (s:ints, slot:int, en:int); returns `ints` (pure/deterministic contract; check caller bounds).
fn kv_idemp_wal_if(s:ints, slot:int, en:int) -> ints =
  let wal_base = ints_get(s, 4272, 0) in
  let epoch = ints_get(s, 4274, 0) in
  let k_off = ints_get(s, 4276, 0) in
  let k_len = ints_get(s, 4277, 0) in
  let v_off = ints_get(s, 4278, 0) in
  let v_len = ints_get(s, 4279, 0) in
  let pos = ints_get(s, 4264, 0) in
  let cap_rem = ints_get(s, 4265, 0) - pos in
  let seq = ints_get(s, 4266, 0) + 1 in
  let s1 = wal_crc32c(s, v_off, v_len, 4268, 4269) in
  let s2 = wal_append_record(s1, wal_base + pos, en != 0 ? cap_rem : 0, 1, epoch, seq, k_off, k_len, v_off, v_len) in
  kv_idemp_commit_if(s2, seq, pos, slot, en);

/// KV write-ahead log (WAL) core: kv idemp dispatch. params: (s:ints, req_id:int); returns `ints` (pure/deterministic contract; check caller bounds).
fn kv_idemp_dispatch(s:ints, req_id:int) -> ints =
  let bad_id = req_id <= 0 ? 1 : 0 in
  let idx = ints_get(s, 4267, 0) in
  let is_dup = (bad_id == 0 && idx >= 0) ? 1 : 0 in
  let slot = ints_get(s, 4256, 0) in
  let is_full = (bad_id == 0 && is_dup == 0 && slot >= 16) ? 1 : 0 in
  let is_new = (bad_id == 0 && is_dup == 0 && is_full == 0) ? 1 : 0 in
  let s1 = kw_cwr(kw_cwr(s, 4257, -1, bad_id), 4258, 0, bad_id) in
  let s2 = kw_cwr(kw_cwr(s1, 4257, -2, is_full), 4258, 0, is_full) in
  let s3 = kv_idemp_replay_if(s2, idx, is_dup) in
  kv_idemp_wal_if(s3, slot, is_new);

/// KV write-ahead log (WAL) core: kv idemp put. params: (s:ints, wal_base:int, req_id:int, epoch:int, rev:int); returns `ints` (pure/deterministic contract; check caller bounds).
fn kv_idemp_put(s:ints, wal_base:int, req_id:int, epoch:int, rev:int) -> ints =
  let s0 = ints_set(ints_set(ints_set(ints_set(s, 4272, wal_base), 4273, req_id), 4274, epoch), 4275, rev) in
  kv_idemp_dispatch(kv_rcpt_find(s0, req_id), req_id);

// ---------------------------------------------------------------------------
// (b) Dual-Version Snapshot Isolation (rev7 / rev8)
// ---------------------------------------------------------------------------
/// KV write-ahead log (WAL) core: kv snap init. params: (s:ints); returns `ints` (pure/deterministic contract; check caller bounds).
fn kv_snap_init(s:ints) -> ints =
  let s1 = kw_zero_range(s, 4364, 16) in
  kw_zero_range(s1, 4920, 24);


/// KV write-ahead log (WAL) core: kv snap store slot. params: (s:ints, slot:int, rev:int, src:int, len:int); returns `ints` (pure/deterministic contract; check caller bounds).
fn kv_snap_store_slot(s:ints, slot:int, rev:int, src:int, len:int) -> ints =
  let ok = (len >= 0 && len <= 256 && rev > 0) ? 1 : 0 in
  let dst = slot == 0 ? 4400 : 4656 in
  let id_off = slot == 0 ? 4365 : 4370 in
  let n = ok != 0 ? len : 0 in
  let s1 = iterate(kw_copy_step, n, s, src, dst) in
  let s2 = wal_crc32c(s1, dst, n, id_off + 2, id_off + 3) in
  let s3 = kw_cwr(s2, id_off, rev, ok) in
  let s4 = kw_cwr(s3, id_off + 1, len, ok) in
  let s5 = kw_cwr(s4, id_off + 4, 0, ok) in
  ints_set(s5, 4375, ok != 0 ? 0 : -4);

/// KV write-ahead log (WAL) core: kv snap set active. params: (s:ints, rev:int); returns `ints` (negative/`-1` on error or invalid input).
fn kv_snap_set_active(s:ints, rev:int) -> ints =
  ints_set(s, 4364, rev);

/// KV write-ahead log (WAL) core: kv snap slot for. params: (s:ints, rev:int); returns `int` (negative/`-1` on error or invalid input).
fn kv_snap_slot_for(s:ints, rev:int) -> int =
  (rev > 0 && ints_get(s, 4365, 0) == rev) ? 0 :
  (rev > 0 && ints_get(s, 4370, 0) == rev) ? 1 : -1;

/// KV write-ahead log (WAL) core: kv snap pin. params: (s:ints, rev:int); returns `ints` (negative/`-1` on error or invalid input).
fn kv_snap_pin(s:ints, rev:int) -> ints =
  let slot = kv_snap_slot_for(s, rev) in
  let ok = slot >= 0 ? 1 : 0 in
  let p_off = slot == 0 ? 4369 : 4374 in
  let s1 = kw_cadd(s, p_off, 1, ok) in
  ints_set(s1, 4375, ok != 0 ? 0 : -1);

/// KV write-ahead log (WAL) core: kv snap unpin. params: (s:ints, rev:int); returns `ints` (pure/deterministic contract; check caller bounds).
fn kv_snap_unpin(s:ints, rev:int) -> ints =
  let slot = kv_snap_slot_for(s, rev) in
  let ok = slot >= 0 ? 1 : 0 in
  let p_off = slot == 0 ? 4369 : 4374 in
  let cur = ints_get(s, p_off, 0) in
  let nxt = cur > 0 ? (cur - 1) : 0 in
  let s1 = kw_cwr(s, p_off, nxt, ok) in
  ints_set(s1, 4375, ok != 0 ? 0 : -1);

/// KV write-ahead log (WAL) core: kv snap read. params: (s:ints, rev:int, dst_off:int); returns `ints` (pure/deterministic contract; check caller bounds).
fn kv_snap_read(s:ints, rev:int, dst_off:int) -> ints =
  let slot = kv_snap_slot_for(s, rev) in
  let ok = slot >= 0 ? 1 : 0 in
  let base = slot == 0 ? 4400 : 4656 in
  let id_off = slot == 0 ? 4365 : 4370 in
  let len = ok != 0 ? ints_get(s, id_off + 1, 0) : 0 in
  let clo = ok != 0 ? ints_get(s, id_off + 2, 0) : 0 in
  let chi = ok != 0 ? ints_get(s, id_off + 3, 0) : 0 in
  let s1 = iterate(kw_copy_step, len, s, base, dst_off) in
  let s2 = kw_cwr(s1, 4376, rev, ok) in
  let s3 = kw_cwr(s2, 4377, len, ok) in
  let s4 = kw_cwr(s3, 4378, clo, ok) in
  let s5 = kw_cwr(s4, 4379, chi, ok) in
  ints_set(s5, 4375, ok != 0 ? 0 : -1);

/// KV write-ahead log (WAL) core: kv snap read active. params: (s:ints, dst_off:int); returns `ints` (negative/`-1` on error or invalid input).
fn kv_snap_read_active(s:ints, dst_off:int) -> ints =
  let active = ints_get(s, 4364, 0) in
  let ok = active > 0 ? 1 : 0 in
  let s1 = kv_snap_read(s, ok != 0 ? active : -1, dst_off) in
  let st = ints_get(s1, 4375, 0) in
  ints_set(s1, 4375, ok != 0 ? st : -2);

// ---------------------------------------------------------------------------
// (c) Migration Integrity Hash (CRC-32C + FNV-1a) with Fail-Closed Rollback
// Expected manifest stored in s[4928..4933]:
//   4928: exp_crc_lo, 4929: exp_crc_hi, 4930: exp_fnv_lo, 4931: exp_fnv_hi,
//   4932: cand_len,   4933: exp_len
// ---------------------------------------------------------------------------
/// KV write-ahead log (WAL) core: kv mig set manifest. params: (s:ints, exp_len:int, exp_crc_lo:int, exp_crc_hi:int, exp_fnv_lo:int, exp_fnv_hi:int); returns `ints` (pure/deterministic contract; check caller bounds).
fn kv_mig_set_manifest(s:ints, exp_len:int, exp_crc_lo:int, exp_crc_hi:int, exp_fnv_lo:int, exp_fnv_hi:int) -> ints =
  ints_set(ints_set(ints_set(ints_set(ints_set(s,
    4933, exp_len),
    4928, exp_crc_lo),
    4929, exp_crc_hi),
    4930, exp_fnv_lo), 4931, exp_fnv_hi);

/// KV write-ahead log (WAL) core: kv mig apply. params: (s:ints, slot:int, target_rev:int, len:int, err:int); returns `ints` (pure/deterministic contract; check caller bounds).
fn kv_mig_apply(s:ints, slot:int, target_rev:int, len:int, err:int) -> ints =
  let ok = err == 0 ? 1 : 0 in
  let fail = err != 0 ? 1 : 0 in
  let safe_slot = (slot >= 0 && slot <= 1) ? slot : 0 in
  let id_off = safe_slot == 0 ? 4365 : 4370 in
  let crc_lo = ints_get(s, 4924, 0) in
  let crc_hi = ints_get(s, 4925, 0) in
  let active = ints_get(s, 4364, 0) in
  let s1 = kw_cwr(s, id_off, target_rev, ok) in
  let s2 = kw_cwr(s1, id_off + 1, len, ok) in
  let s3 = kw_cwr(s2, id_off + 2, crc_lo, ok) in
  let s4 = kw_cwr(s3, id_off + 3, crc_hi, ok) in
  let new_active = ok != 0 ? target_rev : active in
  let s5 = ints_set(s4, 4364, new_active) in
  let s6 = ints_set(s5, 4920, err) in
  let s7 = ints_set(s6, 4921, new_active) in
  let s8 = kw_cadd(s7, 4922, 1, fail) in
  kw_cadd(s8, 4923, 1, ok);

/// KV write-ahead log (WAL) core: kv migrate activate. params: (s:ints, slot:int, target_rev:int, src:int, cand_len:int); returns `ints` (pure/deterministic contract; check caller bounds).
fn kv_migrate_activate(s:ints, slot:int, target_rev:int, src:int, cand_len:int) -> ints =
  let bad_tgt = (slot < 0 || slot > 1 || target_rev <= 0) ? 1 : 0 in
  let bad_len = (bad_tgt == 0 && (cand_len <= 0 || cand_len > 256)) ? 1 : 0 in
  let do_hash = (bad_tgt == 0 && bad_len == 0) ? 1 : 0 in
  let dst = (slot == 1) ? 4656 : 4400 in
  let n = do_hash != 0 ? cand_len : 0 in
  let s1 = iterate(kw_copy_step, n, s, src, dst) in
  let s2 = wal_crc32c(s1, dst, n, 4924, 4925) in
  let s3 = wal_fnv1a(s2, dst, n, 4926, 4927) in
  let s4 = ints_set(s3, 4932, cand_len) in
  let exp_len = ints_get(s4, 4933, 0) in
  let c_lo = ints_get(s4, 4924, 0) in
  let c_hi = ints_get(s4, 4925, 0) in
  let ec_lo = ints_get(s4, 4928, 0) in
  let ec_hi = ints_get(s4, 4929, 0) in
  let f_lo = ints_get(s4, 4926, 0) in
  let f_hi = ints_get(s4, 4927, 0) in
  let ef_lo = ints_get(s4, 4930, 0) in
  let ef_hi = ints_get(s4, 4931, 0) in
  let len_bad = (exp_len != cand_len) ? 1 : 0 in
  let crc_bad = (c_lo != ec_lo || c_hi != ec_hi) ? 1 : 0 in
  let fnv_bad = (f_lo != ef_lo || f_hi != ef_hi) ? 1 : 0 in
  let err = bad_tgt != 0 ? -4 : bad_len != 0 ? -5 : len_bad != 0 ? -3 : crc_bad != 0 ? -1 : fnv_bad != 0 ? -2 : 0 in
  kv_mig_apply(s4, slot, target_rev, cand_len, err);
// === end std/kv_wal_engine.gs ===

// === begin std/wal.gs ===
// Canonical GS Standard Library: std/wal (ABI v1 — Mission 4.2)
// Zero-copy chained GSW1 Write-Ahead Log frame encoder/verifier built on std/slice & std/arena.
// Frame layout (32-byte header + payload):
//   [0..3]   magic "GSW1" (0x31575347 LE)
//   [4..7]   payload_len (u32 LE)
//   [8..15]  seq (u64 LE, strictly monotonic: seq == prev_seq + 1)
//   [16..23] prev_tag (u64 LE, chain integrity link)
//   [24..31] frame_tag (u64 LE, FNV-1a/mix over header[0..23] + payload)

/// KV write-ahead log (WAL) core: std wal magic u32. params: (none); returns `int` (pure/deterministic contract; check caller bounds).
fn std_wal_magic_u32() -> int = 827806535; // 'G','S','W','1' LE
/// KV write-ahead log (WAL) core: std wal hdr size. params: (none); returns `int` (pure/deterministic contract; check caller bounds).
fn std_wal_hdr_size() -> int = 32;
/// KV write-ahead log (WAL) core: std wal max payload. params: (none); returns `int` (pure/deterministic contract; check caller bounds).
fn std_wal_max_payload() -> int = 65536;

/// KV write-ahead log (WAL) core: std wal mix. params: (h:int, b:int); returns `int` (pure/deterministic contract; check caller bounds).
fn std_wal_mix(h:int, b:int) -> int =
  ((h ^ (b & 255)) * 1099511628211) & 9223372036854775807;

/// KV write-ahead log (WAL) core: std wal hash step. params: (h:int, i:int, ptr:int); returns `int` (pure/deterministic contract; check caller bounds).
effect(mmap)
/// [kv wal core] std wal hash step. Params: (h, i, ptr). Returns: int (negative/non-zero signals contract error).
fn std_wal_hash_step(h:int, i:int, ptr:int) -> int =
  std_wal_mix(h, bslice_u8(ptr, i));

/// KV write-ahead log (WAL) core: std wal compute tag. params: (frame_ptr:int, frame_len:int, payload_len:int); returns `int` (pure/deterministic contract; check caller bounds).
effect(mmap)
/// [kv wal core] std wal compute tag. Params: (frame_ptr, frame_len, payload_len). Returns: int (negative/non-zero signals contract error).
fn std_wal_compute_tag(frame_ptr:int, frame_len:int, payload_len:int) -> int =
  (frame_ptr <= 0 || frame_len < 24) ? 0 :
  let h0 = 1469598103934665603 & 9223372036854775807 in
  let h1 = iterate(std_wal_hash_step, 24, h0, frame_ptr) in
  (payload_len <= 0 || 32 + payload_len > frame_len) ? h1 :
  iterate(std_wal_hash_step, payload_len, h1, frame_ptr + 32);

/// KV write-ahead log (WAL) core: std wal write u32 le. params: (ptr:int, len:int, off:int, v:int); returns `int` (pure/deterministic contract; check caller bounds).
effect(mmap)
/// [kv wal core] std wal write u32 le. Params: (ptr, len, off, v). Returns: int (negative/non-zero signals contract error).
fn std_wal_write_u32_le(ptr:int, len:int, off:int, v:int) -> int =
  let w0 = bslice_write_u8(ptr, len, off, v & 255) in
  let w1 = bslice_write_u8(ptr, len, off + 1, (v >> 8) & 255) in
  let w2 = bslice_write_u8(ptr, len, off + 2, (v >> 16) & 255) in
  let w3 = bslice_write_u8(ptr, len, off + 3, (v >> 24) & 255) in
  w0 | w1 | w2 | w3;

/// KV write-ahead log (WAL) core: std wal read u32 le. params: (ptr:int, len:int, off:int); returns `int` (pure/deterministic contract; check caller bounds).
effect(mmap)
/// [kv wal core] std wal read u32 le. Params: (ptr, len, off). Returns: int (negative/non-zero signals contract error).
fn std_wal_read_u32_le(ptr:int, len:int, off:int) -> int =
  (off < 0 || off + 4 > len) ? (0 - 1) :
  (bslice_read_u8(ptr, len, off) |
   (bslice_read_u8(ptr, len, off + 1) << 8) |
   (bslice_read_u8(ptr, len, off + 2) << 16) |
   (bslice_read_u8(ptr, len, off + 3) << 24));

/// KV write-ahead log (WAL) core: std wal write u64 le. params: (ptr:int, len:int, off:int, v:int); returns `int` (pure/deterministic contract; check caller bounds).
effect(mmap)
/// [kv wal core] std wal write u64 le. Params: (ptr, len, off, v). Returns: int (negative/non-zero signals contract error).
fn std_wal_write_u64_le(ptr:int, len:int, off:int, v:int) -> int =
  let lo = std_wal_write_u32_le(ptr, len, off, v) in
  let hi = std_wal_write_u32_le(ptr, len, off + 4, v >> 32) in
  lo | hi;

/// KV write-ahead log (WAL) core: std wal read u64 le. params: (ptr:int, len:int, off:int); returns `int` (pure/deterministic contract; check caller bounds).
effect(mmap)
/// [kv wal core] std wal read u64 le. Params: (ptr, len, off). Returns: int (negative/non-zero signals contract error).
fn std_wal_read_u64_le(ptr:int, len:int, off:int) -> int =
  (off < 0 || off + 8 > len) ? (0 - 1) :
  let lo = std_wal_read_u32_le(ptr, len, off) in
  let hi = std_wal_read_u32_le(ptr, len, off + 4) in
  (lo & 4294967295) | ((hi & 2147483647) << 32);

// Encodes a chained GSW1 frame into out_ptr (capacity out_cap).
// Returns total frame bytes (>0) on OK, or negative error:
//   -22 invalid args/bounds, -28 buffer too small.
/// KV write-ahead log (WAL) core: std wal encode frame. params: (out_ptr:int, out_cap:int, seq:int, prev_tag:int, pay_ptr:int, pay_len:int); returns `int` (pure/deterministic contract; check caller bounds).
effect(mmap)
/// [kv wal core] std wal encode frame. Params: (out_ptr, out_cap, seq, prev_tag, pay_ptr, pay_len). Returns: int (negative/non-zero signals contract error).
fn std_wal_encode_frame(out_ptr:int, out_cap:int, seq:int, prev_tag:int, pay_ptr:int, pay_len:int) -> int =
  (out_ptr <= 0 || seq <= 0 || pay_len < 0 || pay_len > std_wal_max_payload() || (pay_len > 0 && pay_ptr <= 0)) ? (0 - 22) :
  let total = std_wal_hdr_size() + pay_len in
  out_cap < total ? (0 - 28) :
  let w0 = std_wal_write_u32_le(out_ptr, total, 0, std_wal_magic_u32()) in
  let w1 = std_wal_write_u32_le(out_ptr, total, 4, pay_len) in
  let w2 = std_wal_write_u64_le(out_ptr, total, 8, seq) in
  let w3 = std_wal_write_u64_le(out_ptr, total, 16, prev_tag) in
  let cp = pay_len > 0 ? bslice_copy_n(out_ptr, 32, pay_ptr, 0, pay_len) : 0 in
  let dz = (w0 + w1 + w2 + w3 + cp) & 0 in
  let tag = std_wal_compute_tag(out_ptr + dz, total, pay_len) in
  let wt = std_wal_write_u64_le(out_ptr, total, 24, tag) in
  total + (wt & 0);

// Verifies one GSW1 frame fail-closed.
// Returns 0 on OK, or negative error code:
//   -22 truncated/invalid args, -71 bad magic, -72 payload out of bounds,
//   -73 sequence not monotonic, -74 prev_tag chain break, -75 checksum/tamper mismatch.
/// KV write-ahead log (WAL) core: std wal verify frame. params: (frame_ptr:int, frame_len:int, expected_seq:int, expected_prev_tag:int); returns `int` (pure/deterministic contract; check caller bounds).
effect(mmap)
/// [kv wal core] std wal verify frame. Params: (frame_ptr, frame_len, expected_seq, expected_prev_tag). Returns: int (negative/non-zero signals contract error).
fn std_wal_verify_frame(frame_ptr:int, frame_len:int, expected_seq:int, expected_prev_tag:int) -> int =
  (frame_ptr <= 0 || frame_len < std_wal_hdr_size()) ? (0 - 22) :
  let magic = std_wal_read_u32_le(frame_ptr, frame_len, 0) in
  magic != std_wal_magic_u32() ? (0 - 71) :
  let pay_len = std_wal_read_u32_le(frame_ptr, frame_len, 4) in
  (pay_len < 0 || pay_len > std_wal_max_payload() || std_wal_hdr_size() + pay_len > frame_len) ? (0 - 72) :
  let seq = std_wal_read_u64_le(frame_ptr, frame_len, 8) in
  seq != expected_seq ? (0 - 73) :
  let prev_tag = std_wal_read_u64_le(frame_ptr, frame_len, 16) in
  prev_tag != expected_prev_tag ? (0 - 74) :
  let stored = std_wal_read_u64_le(frame_ptr, frame_len, 24) in
  let calc = std_wal_compute_tag(frame_ptr, frame_len, pay_len) in
  stored != calc ? (0 - 75) : 0;

// Verifies a contiguous chain of `count` GSW1 frames starting at base_ptr..base_ptr+total_len.
// Uses a 32-byte scratch header: [0..3]=off, [4..7]=total_len, [8..11]=err, [12..15]=seq, [16..23]=prev_tag.
// Returns 0 on valid chain, or first negative error code on tamper/truncation.
/// KV write-ahead log (WAL) core: std wal chain step. params: (base_ptr:int, i:int, scr:int); returns `int` (pure/deterministic contract; check caller bounds).
effect(mmap)
/// [kv wal core] std wal chain step. Params: (base_ptr, i, scr). Returns: int (negative/non-zero signals contract error).
fn std_wal_chain_step(base_ptr:int, i:int, scr:int) -> int =
  let err = std_wal_read_u32_le(scr, 32, 8) in
  err != 0 ? base_ptr :
  let off = std_wal_read_u32_le(scr, 32, 0) in
  let total_len = std_wal_read_u32_le(scr, 32, 4) in
  let start_seq = std_wal_read_u32_le(scr, 32, 12) in
  let pt = std_wal_read_u64_le(scr, 32, 16) in
  let rc = std_wal_verify_frame(base_ptr + off, total_len - off, start_seq + i, pt) in
  rc != 0 ? (let _w = std_wal_write_u32_le(scr, 32, 8, rc) in base_ptr + (_w & 0)) :
  let plen = std_wal_read_u32_le(base_ptr + off, total_len - off, 4) in
  let tag = std_wal_read_u64_le(base_ptr + off, total_len - off, 24) in
  let _wo = std_wal_write_u32_le(scr, 32, 0, off + 32 + plen) in
  let _wt = std_wal_write_u64_le(scr, 32, 16, tag) in
  base_ptr + ((_wo + _wt) & 0);

/// KV write-ahead log (WAL) core: std wal verify chain. params: (base_ptr:int, total_len:int, count:int, start_seq:int, genesis_tag:int, scratch32:int); returns `int` (pure/deterministic contract; check caller bounds).
effect(mmap)
/// [kv wal core] std wal verify chain. Params: (base_ptr, total_len, count, start_seq, genesis_tag, scratch32). Returns: int (negative/non-zero signals contract error).
fn std_wal_verify_chain(base_ptr:int, total_len:int, count:int, start_seq:int, genesis_tag:int, scratch32:int) -> int =
  (base_ptr <= 0 || scratch32 <= 0 || count < 0 || total_len < 0) ? (0 - 22) :
  count == 0 ? 0 :
  let _w0 = std_wal_write_u32_le(scratch32, 32, 0, 0) in
  let _w1 = std_wal_write_u32_le(scratch32, 32, 4, total_len) in
  let _w2 = std_wal_write_u32_le(scratch32, 32, 8, 0) in
  let _w3 = std_wal_write_u32_le(scratch32, 32, 12, start_seq) in
  let _w4 = std_wal_write_u64_le(scratch32, 32, 16, genesis_tag) in
  let dz = (_w0 + _w1 + _w2 + _w3 + _w4) & 0 in
  let _r = iterate(std_wal_chain_step, count, base_ptr + dz, scratch32) in
  let err = std_wal_read_u32_le(scratch32 + (_r & 0), 32, 8) in
  err > 2147483647 ? (err - 4294967296) : err;
// === end std/wal.gs ===

// === begin std/wal_frame.gs ===
// std/wal_frame.gs — Write-Ahead Log (WAL) Frame Header & Monotonic Sequence Contract (Pure-GS)
// Enforces magic "WAL1", strict monotonic sequence/epoch, bounded payload, and checksum match.

/// KV write-ahead log (WAL) core: wal magic. params: (none); returns `int` (pure/deterministic contract; check caller bounds).
fn wal_magic() -> int = 1463897137; // "WAL1"
/// KV write-ahead log (WAL) core: wal validate header. params: (magic: int, prev_epoch: int, epoch: int, prev_seq: int, seq: int, payload_len: int, expected_crc: int, stored_crc: int); returns `int` (pure/deterministic contract; check caller bounds).
fn wal_validate_header(magic: int, prev_epoch: int, epoch: int, prev_seq: int, seq: int, payload_len: int, expected_crc: int, stored_crc: int) -> int =
  magic != wal_magic() ? gs_hdr_err1() :
  (epoch < prev_epoch ? gs_hdr_err3() :
  (epoch == prev_epoch && seq <= prev_seq ? gs_hdr_err2() :
  (payload_len < 0 || payload_len > gs_c_65536() ? gs_hdr_err4() :
  (expected_crc != stored_crc ? gs_hdr_err5() : gs_hdr_ok()))));
// === end std/wal_frame.gs ===

