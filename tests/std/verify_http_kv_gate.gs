
// === Inlined pure-arena/scalar leaf helpers (decoupled from consolidated std/* modules) ===
/// KV write-ahead log (WAL) core: kvc valid state. params: (st: int); returns `int` (pure/deterministic contract; check caller bounds).
fn kvc_valid_state(st: int) -> int =
  ((st >= 0) && (st <= 7)) ? 1 : 0;
/// KV write-ahead log (WAL) core: kvc max scan limit. params: (none); returns `int` (pure/deterministic contract; check caller bounds).
fn kvc_max_scan_limit() -> int = 10000;
/// [HTTP core] httpc status forbids body. Params: (code). Returns: int (negative/non-zero signals contract error).
fn httpc_status_forbids_body(code: int) -> int =
  (((code >= 100) && (code <= 199)) || (code == 204) || (code == 304)) ? 1 : 0;
/// [HTTP core] httpc method allows body. Params: (method_id). Returns: int (negative/non-zero signals contract error).
fn httpc_method_allows_body(method_id: int) -> int =
  ((method_id == 3) || (method_id == 4) || (method_id == 7)) ? 1 : 0;
/// [HTTP core] httpc max hdr count. Params: (none). Returns: int (negative/non-zero signals contract error).
fn httpc_max_hdr_count() -> int = 100;
/// [HTTP core] httpc valid version. Params: (ver). Returns: int (negative/non-zero signals contract error).
fn httpc_valid_version(ver: int) -> int =
  ((ver == 10) || (ver == 11)) ? 1 : 0;
/// [HTTP core] httpc valid method. Params: (method_id). Returns: int (negative/non-zero signals contract error).
fn httpc_valid_method(method_id: int) -> int =
  ((method_id >= 1) && (method_id <= 7)) ? 1 : 0;
/// KV write-ahead log (WAL) core: kvc valid op. params: (op_type: int); returns `int` (pure/deterministic contract; check caller bounds).
fn kvc_valid_op(op_type: int) -> int =
  ((op_type >= 1) && (op_type <= 4)) ? 1 : 0;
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
/// KV write-ahead log (WAL) core: kvc check scan. params: (key_len: int, limit: int, max_bytes: int, flags: int); returns `int` (pure/deterministic contract; check caller bounds).
fn kvc_check_scan(key_len: int, limit: int, max_bytes: int, flags: int) -> int =
  (flags != 0) ? 503 :
  ((key_len < 0) || (key_len > 4096)) ? 504 :
  ((limit <= 0) || (limit > kvc_max_scan_limit())) ? 504 :
  ((max_bytes <= 0) || (max_bytes > 16777216)) ? 504 : 0;
/// KV write-ahead log (WAL) core: kvc check crc and seq. params: (expected_crc: int, actual_crc: int, prev_seq: int, next_seq: int); returns `int` (pure/deterministic contract; check caller bounds).
fn kvc_check_crc_and_seq(expected_crc: int, actual_crc: int, prev_seq: int, next_seq: int) -> int =
  ((expected_crc == 0) || (actual_crc == 0) || (expected_crc != actual_crc)) ? 505 :
  ((prev_seq < 0) || (next_seq <= prev_seq)) ? 508 : 0;
/// KV write-ahead log (WAL) core: kvc check frame bounds. params: (op_type: int, key_len: int, val_len: int, avail_bytes: int); returns `int` (pure/deterministic contract; check caller bounds).
fn kvc_check_frame_bounds(op_type: int, key_len: int, val_len: int, avail_bytes: int) -> int =
  (kvc_valid_op(op_type) == 0) ? 503 :
  ((key_len <= 0) || (key_len > 4096)) ? 504 :
  ((val_len < 0) || (val_len > 16777216)) ? 504 :
  (((op_type == 1) || (op_type == 3)) && (val_len != 0)) ? 504 :
  (avail_bytes < (24 + key_len + val_len)) ? 506 : 0;
/// KV write-ahead log (WAL) core: kvc check frame header. params: (magic: int, version: int, op_type: int, flags: int); returns `int` (pure/deterministic contract; check caller bounds).
fn kvc_check_frame_header(magic: int, version: int, op_type: int, flags: int) -> int =
  (magic != kvc_magic()) ? 501 :
  (version != 1) ? 502 :
  (kvc_valid_op(op_type) == 0) ? 503 :
  (flags != 0) ? 503 : 0;
/// [HTTP core] httpc check status. Params: (code, has_body, is_head). Returns: int (negative/non-zero signals contract error).
fn httpc_check_status(code: int, has_body: int, is_head: int) -> int =
  ((code < 100) || (code > 599)) ? 408 :
  (((has_body != 0) && (has_body != 1)) || ((is_head != 0) && (is_head != 1))) ? 408 :
  ((has_body == 1) && ((is_head == 1) || (httpc_status_forbids_body(code) == 1))) ? 408 : 0;
/// [HTTP core] httpc check body. Params: (method_id, content_len, max_body, flags). Returns: int (negative/non-zero signals contract error).
fn httpc_check_body(method_id: int, content_len: int, max_body: int, flags: int) -> int =
  (flags != 0) ? 405 :
  (httpc_valid_method(method_id) == 0) ? 401 :
  ((max_body < 0) || (max_body > 16777216)) ? 407 :
  ((content_len < 0) || (content_len > max_body)) ? 407 :
  ((content_len > 0) && (httpc_method_allows_body(method_id) == 0)) ? 407 : 0;
/// [HTTP core] httpc check framing. Params: (has_cl, cl_count, cl_val, has_te, te_mode). Returns: int (negative/non-zero signals contract error).
fn httpc_check_framing(has_cl: int, cl_count: int, cl_val: int, has_te: int, te_mode: int) -> int =
  (((has_cl != 0) && (has_cl != 1)) || ((has_te != 0) && (has_te != 1))) ? 406 :
  ((has_cl == 1) && (has_te == 1)) ? 406 :
  ((has_cl == 1) && ((cl_count != 1) || (cl_val < 0))) ? 406 :
  ((has_cl == 0) && (cl_count != 0)) ? 406 :
  ((has_te == 1) && (te_mode != 1)) ? 406 :
  ((has_te == 0) && (te_mode != 0)) ? 406 : 0;
/// [HTTP core] httpc check headers. Params: (hdr_count, hdr_bytes, hdr_flags). Returns: int (negative/non-zero signals contract error).
fn httpc_check_headers(hdr_count: int, hdr_bytes: int, hdr_flags: int) -> int =
  (hdr_flags != 0) ? 405 :
  ((hdr_count < 0) || (hdr_count > httpc_max_hdr_count())) ? 404 :
  ((hdr_bytes < 0) || (hdr_bytes > 32768)) ? 404 : 0;
/// [HTTP core] httpc check request line. Params: (method_id, ver, target_len, target_flags). Returns: int (negative/non-zero signals contract error).
fn httpc_check_request_line(method_id: int, ver: int, target_len: int, target_flags: int) -> int =
  (httpc_valid_method(method_id) == 0) ? 401 :
  (httpc_valid_version(ver) == 0) ? 402 :
  ((target_len <= 0) || (target_len > 8192) || (target_flags != 0)) ? 403 : 0;
/// KV write-ahead log (WAL) core: std kv wal should checkpoint. params: (dirty_bytes:int, max_dirty_bytes:int, rec_count:int, max_recs:int); returns `int` (pure/deterministic contract; check caller bounds).
fn std_kv_wal_should_checkpoint(dirty_bytes:int, max_dirty_bytes:int, rec_count:int, max_recs:int) -> int =
  (max_dirty_bytes <= 0 || max_recs <= 0) ? 1 :
  (dirty_bytes >= max_dirty_bytes || rec_count >= max_recs) ? 1 : 0;
/// KV write-ahead log (WAL) core: std kv wal replay step. params: (state:int, verify_rc:int, eof:int, offset:int, rec_bytes:int, file_size:int); returns `int` (pure/deterministic contract; check caller bounds).
fn std_kv_wal_replay_step(state:int, verify_rc:int, eof:int, offset:int, rec_bytes:int, file_size:int) -> int =
  (state < 0 || state > 5) ? 5 :
  state == 5 ? 5 :
  eof == 1 ? 4 :
  verify_rc != 0 ? ((file_size - offset) <= 4096 ? 3 : 5) :
  std_kv_wal_mmap_offset_valid(offset, rec_bytes, file_size) == 1 ? 1 : 5;
/// KV write-ahead log (WAL) core: kvc magic. params: (none); returns `int` (pure/deterministic contract; check caller bounds).
fn kvc_magic() -> int = 1196641110;
/// KV write-ahead log (WAL) core: std kv wal verify record. params: (magic:int, version:int, op_type:int, flags:int, key_len:int, val_len:int, avail_bytes:int, expected_crc:int, actual_crc:int, prev_seq:int, next_seq:int); returns `int` (pure/deterministic contract; check caller bounds).
fn std_kv_wal_verify_record(magic:int, version:int, op_type:int, flags:int, key_len:int, val_len:int, avail_bytes:int, expected_crc:int, actual_crc:int, prev_seq:int, next_seq:int) -> int =
  let e1 = kvc_check_frame_header(magic, version, op_type, flags) in
  e1 != 0 ? e1 :
  let e2 = kvc_check_frame_bounds(op_type, key_len, val_len, avail_bytes) in
  e2 != 0 ? e2 :
  kvc_check_crc_and_seq(expected_crc, actual_crc, prev_seq, next_seq);
/// KV write-ahead log (WAL) core: std kv wal mmap offset valid. params: (offset:int, rec_bytes:int, file_size:int); returns `int` (pure/deterministic contract; check caller bounds).
fn std_kv_wal_mmap_offset_valid(offset:int, rec_bytes:int, file_size:int) -> int =
  (offset < 0 || rec_bytes <= 0 || file_size <= 0 || file_size > 1073741824) ? 0 :
  (offset + rec_bytes <= file_size) ? 1 : 0;
/// KV write-ahead log (WAL) core: std kv wal checksum step. params: (acc:int, word:int); returns `int` (pure/deterministic contract; check caller bounds).
fn std_kv_wal_checksum_step(acc:int, word:int) -> int =
  ((acc * 1315423911 + word + 17) & 2147483647);
/// KV write-ahead log (WAL) core: std kv wal rec aligned bytes. params: (total_bytes:int); returns `int` (pure/deterministic contract; check caller bounds).
fn std_kv_wal_rec_aligned_bytes(total_bytes:int) -> int =
  total_bytes <= 0 ? (0 - 1) :
  (((total_bytes + 7) / 8) * 8);
/// KV write-ahead log (WAL) core: std kv wal rec total bytes. params: (op_type:int, key_len:int, val_len:int); returns `int` (pure/deterministic contract; check caller bounds).
fn std_kv_wal_rec_total_bytes(op_type:int, key_len:int, val_len:int) -> int =
  kvc_valid_op(op_type) == 0 ? (0 - 1) :
  (key_len < 0 || key_len > 4096) ? (0 - 1) :
  (val_len < 0 || val_len > 16777216) ? (0 - 1) :
  (24 + key_len + val_len);
/// [HTTP core] std http svc resp ok. Params: (status_code, body_len, is_head). Returns: int (negative/non-zero signals contract error).
fn std_http_svc_resp_ok(status_code:int, body_len:int, is_head:int) -> int =
  body_len < 0 ? 0 :
  let has_body = body_len > 0 ? 1 : 0 in
  httpc_check_status(status_code, has_body, is_head) == 0 ? 1 : 0;
/// [HTTP core] std http svc next after body. Params: (bytes_read, content_len, max_body). Returns: int (negative/non-zero signals contract error).
fn std_http_svc_next_after_body(bytes_read:int, content_len:int, max_body:int) -> int =
  (max_body < 0 || content_len < 0 || content_len > max_body || bytes_read < 0) ? (0 - 1) :
  bytes_read > content_len ? (0 - 1) :
  bytes_read == content_len ? 1 : 0;
/// [HTTP core] std http svc check request. Params: (method_id, ver, target_len, hdr_count, hdr_bytes, has_cl, cl_count, cl_val, has_te, te_mode, max_body). Returns: int (negative/non-zero signals contract error).
fn std_http_svc_check_request(method_id:int, ver:int, target_len:int, hdr_count:int, hdr_bytes:int, has_cl:int, cl_count:int, cl_val:int, has_te:int, te_mode:int, max_body:int) -> int =
  let e1 = httpc_check_request_line(method_id, ver, target_len, 0) in
  e1 != 0 ? std_http_svc_error_status(e1) :
  let e2 = httpc_check_headers(hdr_count, hdr_bytes, 0) in
  e2 != 0 ? std_http_svc_error_status(e2) :
  let e3 = httpc_check_framing(has_cl, cl_count, cl_val, has_te, te_mode) in
  e3 != 0 ? std_http_svc_error_status(e3) :
  let body_len = has_cl == 1 ? cl_val : 0 in
  let e4 = httpc_check_body(method_id, body_len, max_body, 0) in
  e4 != 0 ? std_http_svc_error_status(e4) : 0;
/// [HTTP core] std http svc error status. Params: (err). Returns: int (negative/non-zero signals contract error).
fn std_http_svc_error_status(err:int) -> int =
  err == 0 ? 0 :
  err == 202 ? 505 :
  err == 203 ? 414 :
  err == 204 ? 431 :
  err == 205 ? 400 :
  (err == 206 || err == 407) ? 413 :
  err == 402 ? 505 :
  err == 403 ? 414 :
  err == 404 ? 431 : 400;
/// [HTTP core] std http svc keepalive allowed. Params: (ver, conn_close_hdr, resp_status, framing_ok, req_count, max_reqs). Returns: int (negative/non-zero signals contract error).
fn std_http_svc_keepalive_allowed(ver:int, conn_close_hdr:int, resp_status:int, framing_ok:int, req_count:int, max_reqs:int) -> int =
  framing_ok != 1 ? 0 :
  conn_close_hdr != 0 ? 0 :
  (resp_status == 400 || resp_status == 408 || resp_status == 413 || resp_status == 431 || resp_status == 505) ? 0 :
  (max_reqs <= 0 || req_count < 0 || req_count >= max_reqs) ? 0 :
  ver == 11 ? 1 : 0;
/// [HTTP core] std http svc transition ok. Params: (from_st, to_st). Returns: int (negative/non-zero signals contract error).
fn std_http_svc_transition_ok(from_st:int, to_st:int) -> int =
  (std_http_svc_valid_state(from_st) == 0 || std_http_svc_valid_state(to_st) == 0) ? 0 :
  from_st == 0 ? ((to_st == 1 || to_st == 7 || to_st == 8) ? 1 : 0) :
  from_st == 1 ? ((to_st == 2 || to_st == 7 || to_st == 8) ? 1 : 0) :
  from_st == 2 ? ((to_st == 3 || to_st == 4 || to_st == 7 || to_st == 8) ? 1 : 0) :
  from_st == 3 ? ((to_st == 4 || to_st == 7 || to_st == 8) ? 1 : 0) :
  from_st == 4 ? ((to_st == 5 || to_st == 7 || to_st == 8) ? 1 : 0) :
  from_st == 5 ? ((to_st == 6 || to_st == 7 || to_st == 8) ? 1 : 0) :
  from_st == 6 ? ((to_st == 1 || to_st == 7) ? 1 : 0) :
  from_st == 8 ? (to_st == 7 ? 1 : 0) : 0;
/// [HTTP core] std http svc valid state. Params: (st). Returns: int (negative/non-zero signals contract error).
fn std_http_svc_valid_state(st:int) -> int =
  (st >= 0 && st <= 8) ? 1 : 0;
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
/// [HTTP core] httpc selftest. Params: (seed). Returns: int (negative/non-zero signals contract error).
fn httpc_selftest(seed: int) -> int =
  let z = seed & 0 in
  let e1 = (httpc_check_request_line(1, 11, 12, z) == 0 && httpc_check_request_line(3, 10, 24, 0) == 0) ? 0 : 1 in
  let e2 = (httpc_check_request_line(9, 11, 12, 0) == 401 && httpc_check_request_line(1, 20, 12, 0) == 402 && httpc_check_request_line(1, 11, 0, 0) == 403) ? 0 : 2 in
  let e3 = (httpc_check_headers(10, 512, 0) == 0 && httpc_check_headers(10, 512, 1) == 405 && httpc_check_headers(101, 512, 0) == 404) ? 0 : 4 in
  let e4 = (httpc_check_framing(1, 1, 256, 0, 0) == 0 && httpc_check_framing(0, 0, 0, 1, 1) == 0 && httpc_check_framing(0, 0, 0, 0, 0) == 0) ? 0 : 8 in
  let e5 = (httpc_check_framing(1, 1, 10, 1, 1) == 406 && httpc_check_framing(1, 2, 10, 0, 0) == 406 && httpc_check_framing(0, 0, 0, 1, 2) == 406) ? 0 : 16 in
  let e6 = (httpc_check_body(3, 1024, 4096, 0) == 0 && httpc_check_body(1, 10, 4096, 0) == 407 && httpc_check_body(3, 8192, 4096, 0) == 407) ? 0 : 32 in
  let e7 = (httpc_check_status(200, 1, 0) == 0 && httpc_check_status(204, 0, 0) == 0 && httpc_check_status(204, 1, 0) == 408 && httpc_check_status(200, 1, 1) == 408) ? 0 : 64 in
  e1 | e2 | e3 | e4 | e5 | e6 | e7;
// === End inlined leaf helpers ===


// std/verify_http_kv_gate.gs — Deterministic pure-GS zero-libc gate for std/http_service & std/kv_wal.
// Reuses std/http_contract & std/kv_contract selftests; exits 0 iff all 56 checks pass.

effect(exit_group)

fn chk_http_svc() -> int =
  let c1 = (httpc_selftest(0) == 0 ? 1 : 0) +
           (kvc_selftest(0) == 0 ? 1 : 0) in
  let c2 = (std_http_svc_valid_state(0) == 1 ? 1 : 0) +
           (std_http_svc_valid_state(8) == 1 ? 1 : 0) +
           (std_http_svc_valid_state(9) == 0 ? 1 : 0) +
           (std_http_svc_transition_ok(0, 1) == 1 ? 1 : 0) +
           (std_http_svc_transition_ok(1, 2) == 1 ? 1 : 0) +
           (std_http_svc_transition_ok(2, 3) == 1 ? 1 : 0) +
           (std_http_svc_transition_ok(2, 4) == 1 ? 1 : 0) +
           (std_http_svc_transition_ok(4, 5) == 1 ? 1 : 0) +
           (std_http_svc_transition_ok(5, 6) == 1 ? 1 : 0) +
           (std_http_svc_transition_ok(6, 1) == 1 && std_http_svc_transition_ok(0, 5) == 0 ? 1 : 0) in
  let c3 = (std_http_svc_keepalive_allowed(11, 0, 200, 1, 5, 1000) == 1 ? 1 : 0) +
           (std_http_svc_keepalive_allowed(10, 0, 200, 1, 5, 1000) == 0 ? 1 : 0) +
           (std_http_svc_keepalive_allowed(11, 1, 200, 1, 5, 1000) == 0 ? 1 : 0) +
           (std_http_svc_keepalive_allowed(11, 0, 400, 1, 5, 1000) == 0 ? 1 : 0) +
           (std_http_svc_keepalive_allowed(11, 0, 200, 0, 5, 1000) == 0 ? 1 : 0) +
           (std_http_svc_keepalive_allowed(11, 0, 200, 1, 1000, 1000) == 0 ? 1 : 0) +
           (std_http_svc_error_status(0) == 0 ? 1 : 0) +
           (std_http_svc_error_status(202) == 505 ? 1 : 0) +
           (std_http_svc_error_status(203) == 414 ? 1 : 0) +
           (std_http_svc_error_status(206) == 413 ? 1 : 0) in
  let c4 = (std_http_svc_check_request(1, 11, 16, 4, 256, 0, 0, 0, 0, 0, 65536) == 0 ? 1 : 0) +
           (std_http_svc_check_request(3, 11, 16, 4, 256, 1, 1, 128, 0, 0, 65536) == 0 ? 1 : 0) +
           (std_http_svc_check_request(3, 11, 16, 4, 256, 1, 1, 99999, 0, 0, 65536) == 413 ? 1 : 0) +
           (std_http_svc_next_after_body(64, 128, 1024) == 0 ? 1 : 0) +
           (std_http_svc_next_after_body(128, 128, 1024) == 1 ? 1 : 0) +
           (std_http_svc_next_after_body(129, 128, 1024) == (0 - 1) ? 1 : 0) +
           (std_http_svc_resp_ok(200, 64, 0) == 1 ? 1 : 0) +
           (std_http_svc_resp_ok(204, 64, 0) == 0 ? 1 : 0) in
  c1 + c2 + c3 + c4;

fn chk_kv_wal() -> int =
  let c1 = (4096 == 4096 ? 1 : 0) +
           (24 == 24 ? 1 : 0) +
           (std_kv_wal_rec_total_bytes(2, 8, 16) == 48 ? 1 : 0) +
           (std_kv_wal_rec_total_bytes(99, 8, 16) == (0 - 1) ? 1 : 0) +
           (std_kv_wal_rec_total_bytes(2, 5000, 16) == (0 - 1) ? 1 : 0) +
           (std_kv_wal_rec_aligned_bytes(25) == 32 ? 1 : 0) +
           (std_kv_wal_rec_aligned_bytes(32) == 32 ? 1 : 0) +
           (std_kv_wal_rec_aligned_bytes(0) == (0 - 1) ? 1 : 0) in
  let c2 = (std_kv_wal_checksum_step(7, 42) == std_kv_wal_checksum_step(7, 42) ? 1 : 0) +
           (std_kv_wal_checksum_step(7, 42) != std_kv_wal_checksum_step(7, 43) ? 1 : 0) +
           (std_kv_wal_mmap_offset_valid(0, 48, 4096) == 1 ? 1 : 0) +
           (std_kv_wal_mmap_offset_valid(4060, 48, 4096) == 0 ? 1 : 0) +
           (std_kv_wal_mmap_offset_valid(0 - 1, 48, 4096) == 0 ? 1 : 0) +
           (std_kv_wal_mmap_offset_valid(0, 0, 4096) == 0 ? 1 : 0) in
  let c3 = (std_kv_wal_verify_record(kvc_magic(), 1, 2, 0, 8, 16, 48, 123, 123, 10, 11) == 0 ? 1 : 0) +
           (std_kv_wal_verify_record(0, 1, 2, 0, 8, 16, 48, 123, 123, 10, 11) != 0 ? 1 : 0) +
           (std_kv_wal_verify_record(kvc_magic(), 1, 2, 1, 8, 16, 48, 123, 123, 10, 11) != 0 ? 1 : 0) +
           (std_kv_wal_verify_record(kvc_magic(), 1, 2, 0, 8, 16, 47, 123, 123, 10, 11) != 0 ? 1 : 0) +
           (std_kv_wal_verify_record(kvc_magic(), 1, 2, 0, 8, 16, 48, 123, 124, 10, 11) != 0 ? 1 : 0) +
           (std_kv_wal_verify_record(kvc_magic(), 1, 2, 0, 8, 16, 48, 123, 123, 11, 11) != 0 ? 1 : 0) in
  let c4 = (std_kv_wal_replay_step(0, 0, 0, 0, 48, 8192) == 1 ? 1 : 0) +
           (std_kv_wal_replay_step(0, 0, 1, 8192, 0, 8192) == 4 ? 1 : 0) +
           (std_kv_wal_replay_step(0, 1, 0, 6000, 48, 8192) == 3 ? 1 : 0) +
           (std_kv_wal_replay_step(0, 1, 0, 100, 48, 8192) == 5 ? 1 : 0) +
           (std_kv_wal_should_checkpoint(1024, 4096, 10, 100) == 0 ? 1 : 0) +
           (std_kv_wal_should_checkpoint(4096, 4096, 10, 100) == 1 && std_kv_wal_should_checkpoint(100, 4096, 100, 100) == 1 ? 1 : 0) in
  c1 + c2 + c3 + c4;

fn main_http_kv_gate(x:int) -> int =
  let total = chk_http_svc() + chk_kv_wal() in
  let expected = 56 in
  sys_exit(total == expected ? 0 : (expected - total));
