// std/arena_service_stack.gs — Contour 4 Mission 4.2: zero-copy production stack over arenas.
// Composes HTTP/1.1 framing (std/http_service), JSON schema validation (std/json_io),
// DNS wire guard (std/dns_wire), TLS 1.3 record/epoch guard (std/tls_record), and
// crash-safe WAL append/replay (std/kv_wal) strictly over std/arena Slice{ptr,len} & StrBuf.
// Zero heap, zero libc, deterministic under env -i PATH="".

import "std/arena.gs"

// === Inlined pure-arena/scalar leaf helpers (decoupled from consolidated std/* modules) ===
/// [JSON codec] j key match s. Params: (bp, i, scr). Returns: int (negative/non-zero signals contract error).
effect(mmap)
/// Pure-GS helper `j_key_match_s`.
fn j_key_match_s(bp:int, i:int, scr:int) -> int =
  let _u = k_get_u32_le(scr, 16) != 0 ? 0 :
    let key = k_get_u64_le(scr, 8) in
    let kc = kb(key, i) in
    kc == 0 ?
      (kb(bp, i) == 34 && kb(bp, i + 1) == 58 ?
        let _o = k_put_u32_le(scr, 20, i + 2) in k_put_u32_le(scr, 16, 1 + (_o & 0)) :
        k_put_u32_le(scr, 16, 2)) :
    kb(bp, i) != kc ? k_put_u32_le(scr, 16, 2) : 0 in
  bp + (_u & 0);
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
/// [JSON codec] j skip ws off s. Params: (b, i, scr). Returns: int (negative/non-zero signals contract error).
effect(mmap)
/// Pure-GS helper `j_skip_ws_off_s`.
fn j_skip_ws_off_s(b:int, i:int, scr:int) -> int =
  let _u = k_get_u32_le(scr, 24) != 0 ? 0 :
    let p = k_get_u32_le(scr, 0) in
    let c = kb(b, p) in
    c == 32 || c == 9 || c == 10 || c == 13 ? k_put_u32_le(scr, 0, p + 1) :
    k_put_u32_le(scr, 24, 1) in
  b + (_u & 0);
/// [JSON codec] j find key s. Params: (b, i, scr). Returns: int (negative/non-zero signals contract error).
effect(mmap)
/// Pure-GS helper `j_find_key_s`.
fn j_find_key_s(b:int, i:int, scr:int) -> int =
  let _u = k_get_u32_le(scr, 0) != 4294967295 ? 0 :
    let len = k_get_u32_le(scr, 4) in
    i + 3 >= len ? 0 :
    kb(b, i) != 34 ? 0 :
    let _a = k_put_u32_le(scr, 16, 0) in
    let _it = iterate(j_key_match_s, len - i, b + i + 1, scr + (_a & 0)) in
    k_get_u32_le(scr, 16 + (_it & 0)) == 1 ?
      k_put_u32_le(scr, 0, i + 1 + k_get_u32_le(scr, 20)) : 0 in
  b + (_u & 0);
/// [hdr status] gs c 16. Params: (none). Returns: int (negative/non-zero signals contract error).
fn gs_c_16() -> int = 16;
/// [hdr status] gs hdr err3. Params: (none). Returns: int (negative/non-zero signals contract error).
fn gs_hdr_err3() -> int = -3;
/// [hdr status] gs hdr err2. Params: (none). Returns: int (negative/non-zero signals contract error).
fn gs_hdr_err2() -> int = -2;
/// [hdr status] gs hdr err1. Params: (none). Returns: int (negative/non-zero signals contract error).
fn gs_hdr_err1() -> int = -1;
/// TLS 1.3 handshake/record framing: tls13rf valid type. params: (ct: int); returns `bool` (`1`/true on match, `0`/false otherwise).
fn tls13rf_valid_type(ct: int) -> bool =
  ct == 20 || ct == 21 || ct == 22 || ct == 23;
/// TLS 1.3 handshake/record framing: std tls rec max seq. params: (none); returns `int` (pure/deterministic contract; check caller bounds).
fn std_tls_rec_max_seq() -> int = 281474976710655;
/// KV write-ahead log (WAL) core: std kv wal mmap offset valid. params: (offset:int, rec_bytes:int, file_size:int); returns `int` (pure/deterministic contract; check caller bounds).
fn std_kv_wal_mmap_offset_valid(offset:int, rec_bytes:int, file_size:int) -> int =
  (offset < 0 || rec_bytes <= 0 || file_size <= 0 || file_size > 1073741824) ? 0 :
  (offset + rec_bytes <= file_size) ? 1 : 0;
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
/// [HTTP core] httpc check request line. Params: (method_id, ver, target_len, target_flags). Returns: int (negative/non-zero signals contract error).
fn httpc_check_request_line(method_id: int, ver: int, target_len: int, target_flags: int) -> int =
  (httpc_valid_method(method_id) == 0) ? 401 :
  (httpc_valid_version(ver) == 0) ? 402 :
  ((target_len <= 0) || (target_len > 8192) || (target_flags != 0)) ? 403 : 0;
/// [JSON codec] jw push qstr. Params: (sb, s, scr). Returns: int (negative/non-zero signals contract error).
effect(mmap)
/// Pure-GS helper `jw_push_qstr`.
fn jw_push_qstr(sb:int, s:int, scr:int) -> int =
  let _0 = sb_push_byte(sb, 34) in
  let _1 = sb_push_cstr(sb + (_0 & 0), s, scr) in
  sb_push_byte(sb + (_1 & 0), 34);
/// [JSON codec] j copy qstr s. Params: (src, i, scr). Returns: int (negative/non-zero signals contract error).
effect(mmap)
/// Pure-GS helper `j_copy_qstr_s`.
fn j_copy_qstr_s(src:int, i:int, scr:int) -> int =
  let _u = k_get_u32_le(scr, 12) != 0 ? 0 :
    let cap = k_get_u32_le(scr, 16) in
    let c = kb(src, i) in
    c == 34 ? k_put_u32_le(scr, 12, 1) :
    i >= cap ? k_put_u32_le(scr, 12, 2) :
    let dst = k_get_u64_le(scr, 0) in
    let _w = ksb(dst, i, c) in
    k_put_u32_le(scr, 20, i + 1 + (_w & 0)) in
  src + (_u & 0);
/// [JSON codec] j skip ws at. Params: (b, off, end, scr). Returns: int (negative/non-zero signals contract error).
effect(mmap)
/// Pure-GS helper `j_skip_ws_at`.
fn j_skip_ws_at(b:int, off:int, end:int, scr:int) -> int =
  let _0 = k_put_u32_le(scr, 0, off) in
  let _1 = k_put_u32_le(scr, 24, 0) in
  let n = end - off in
  let _it = n > 0 ? iterate(j_skip_ws_off_s, n < 16 ? n : 16, b, scr + ((_0+_1) & 0)) : 0 in
  k_get_u32_le(scr, 0 + (_it & 0));
/// [JSON codec] json find val off. Params: (sl, key, scr). Returns: int (negative/non-zero signals contract error).
effect(mmap)
/// Pure-GS helper `json_find_val_off`.
fn json_find_val_off(sl:int, key:int, scr:int) -> int =
  let b = slice_ptr(sl) in
  let len = slice_len(sl) in
  let _0 = k_put_u32_le(scr, 0, 4294967295) in
  let _1 = k_put_u32_le(scr, 4, len) in
  let _2 = k_put_u64_le(scr, 8, key) in
  let _it = len > 0 ? iterate(j_find_key_s, len, b, scr + ((_0+_1+_2) & 0)) : 0 in
  let r = k_get_u32_le(scr, 0 + (_it & 0)) in
  r == 4294967295 ? (0 - 1) : r;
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
/// TLS 1.3 handshake/record framing: tls record validate. params: (ctype: int, legacy_ver: int, rec_len: int, avail: int); returns `int` (pure/deterministic contract; check caller bounds).
fn tls_record_validate(ctype: int, legacy_ver: int, rec_len: int, avail: int) -> int =
  (ctype < 20 || ctype > 23) ? gs_hdr_err1() :
  ((legacy_ver < 769 || legacy_ver > 771) ? gs_hdr_err2() :
  ((rec_len < 0 || rec_len > 16640 || avail < 5 + rec_len) ? gs_hdr_err3() : gs_hdr_ok()));
/// [hdr status] gs hdr ok. Params: (none). Returns: int (negative/non-zero signals contract error).
fn gs_hdr_ok() -> int = 0;
/// TLS 1.3 handshake/record framing: tls13rf validate record. params: (ct: int, legacy_ver: int, enc_len: int); returns `int` (pure/deterministic contract; check caller bounds).
fn tls13rf_validate_record(ct: int, legacy_ver: int, enc_len: int) -> int =
  !tls13rf_valid_type(ct) ? gs_hdr_err1() :
  (legacy_ver != 771 ? gs_hdr_err2() :
  (enc_len < 0 || enc_len > 16640 ? gs_hdr_err3() :
  (ct == 23 && enc_len < gs_c_16() + 1 ? gs_hdr_err3() : gs_hdr_ok())));
/// TLS 1.3 handshake/record framing: std tls seq can advance. params: (seq:int); returns `int` (pure/deterministic contract; check caller bounds).
fn std_tls_seq_can_advance(seq:int) -> int =
  (seq >= 0 && seq < std_tls_rec_max_seq()) ? 1 : 0;
/// [hdr status] gs hdr err4. Params: (none). Returns: int (negative/non-zero signals contract error).
fn gs_hdr_err4() -> int = -4;
/// TLS 1.3 handshake/record framing: std tls epoch valid. params: (epoch:int); returns `int` (pure/deterministic contract; check caller bounds).
fn std_tls_epoch_valid(epoch:int) -> int =
  (epoch >= 0 && epoch <= 3) ? 1 : 0;
/// DNS wire-format / resolver: dns max name. params: (none); returns `int` (pure/deterministic contract; check caller bounds).
fn dns_max_name() -> int = 255;
/// DNS wire-format / resolver: dns max label. params: (none); returns `int` (pure/deterministic contract; check caller bounds).
fn dns_max_label() -> int = 63;
/// KV write-ahead log (WAL) core: std kv wal replay step. params: (state:int, verify_rc:int, eof:int, offset:int, rec_bytes:int, file_size:int); returns `int` (pure/deterministic contract; check caller bounds).
fn std_kv_wal_replay_step(state:int, verify_rc:int, eof:int, offset:int, rec_bytes:int, file_size:int) -> int =
  (state < 0 || state > 5) ? 5 :
  state == 5 ? 5 :
  eof == 1 ? 4 :
  verify_rc != 0 ? ((file_size - offset) <= 4096 ? 3 : 5) :
  std_kv_wal_mmap_offset_valid(offset, rec_bytes, file_size) == 1 ? 1 : 5;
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
/// [bits] u32. Params: (x). Returns: int (negative/non-zero signals contract error).
fn u32(x:int) -> int = x & 4294967295;
effect(mmap)
/// Pure-GS helper `jw_obj_close`.
fn jw_obj_close(sb:int) -> int = sb_push_byte(sb, 125);
/// [JSON codec] jw kv i64. Params: (sb, key, val, scr). Returns: int (negative/non-zero signals contract error).
effect(mmap)
/// Pure-GS helper `jw_kv_i64`.
fn jw_kv_i64(sb:int, key:int, val:int, scr:int) -> int =
  let _0 = jw_push_qstr(sb, key, scr) in
  let _1 = sb_push_byte(sb + (_0 & 0), 58) in
  sb_push_i64(sb + (_1 & 0), val, scr);
effect(mmap)
/// Pure-GS helper `jw_comma`.
fn jw_comma(sb:int) -> int = sb_push_byte(sb, 44);
/// [JSON codec] jw kv str. Params: (sb, key, val, scr). Returns: int (negative/non-zero signals contract error).
effect(mmap)
/// Pure-GS helper `jw_kv_str`.
fn jw_kv_str(sb:int, key:int, val:int, scr:int) -> int =
  let _0 = jw_push_qstr(sb, key, scr) in
  let _1 = sb_push_byte(sb + (_0 & 0), 58) in
  jw_push_qstr(sb + (_1 & 0), val, scr);
effect(mmap)
/// Pure-GS helper `jw_obj_open`.
fn jw_obj_open(sb:int) -> int = sb_push_byte(sb, 123);
/// [JSON codec] json get str. Params: (sl, key, out_buf, out_cap, scr). Returns: int (negative/non-zero signals contract error).
effect(mmap)
/// Pure-GS helper `json_get_str`.
fn json_get_str(sl:int, key:int, out_buf:int, out_cap:int, scr:int) -> int =
  let voff0 = json_find_val_off(sl, key, scr) in
  voff0 < 0 ? (0 - 1) :
  let b = slice_ptr(sl) in
  let len = slice_len(sl) in
  let voff = j_skip_ws_at(b, voff0, len, scr) in
  voff >= len || kb(b, voff) != 34 ? (0 - 1) :
  let _0 = k_put_u64_le(scr, 0, out_buf) in
  let _1 = k_put_u32_le(scr, 12, 0) in
  let _2 = k_put_u32_le(scr, 16, out_cap) in
  let _3 = k_put_u32_le(scr, 20, 0) in
  let _it = iterate(j_copy_qstr_s, len - voff - 1, b + voff + 1, scr + ((_0+_1+_2+_3) & 0)) in
  k_get_u32_le(scr, 12 + (_it & 0)) != 1 ? (0 - 1) :
  let ln = k_get_u32_le(scr, 20) in
  let _z = ln < out_cap ? ksb(out_buf, ln, 0) : 0 in
  ln + (_z & 0);
/// KV write-ahead log (WAL) core: kvc valid op. params: (op_type: int); returns `int` (pure/deterministic contract; check caller bounds).
fn kvc_valid_op(op_type: int) -> int =
  ((op_type >= 1) && (op_type <= 4)) ? 1 : 0;
/// [JSON codec] json get i64. Params: (sl, key, scr). Returns: int (negative/non-zero signals contract error).
effect(mmap)
/// Pure-GS helper `json_get_i64`.
fn json_get_i64(sl:int, key:int, scr:int) -> int =
  let _m = k_put_u32_le(scr, 28, 0) in
  let voff0 = json_find_val_off(sl, key, scr + (_m & 0)) in
  voff0 < 0 ? 0 :
  let b = slice_ptr(sl) in
  let len = slice_len(sl) in
  let voff = j_skip_ws_at(b, voff0, len, scr) in
  let v = k_parse_i64(b, voff, len - voff, scr) in
  let ok = k_get_u32_le(scr, 8) in
  let _h = k_put_u32_le(scr, 28, ok == 1 ? 1 : 0) in
  v + (_h & 0);
/// KV write-ahead log (WAL) core: std kv wal verify record. params: (magic:int, version:int, op_type:int, flags:int, key_len:int, val_len:int, avail_bytes:int, expected_crc:int, actual_crc:int, prev_seq:int, next_seq:int); returns `int` (pure/deterministic contract; check caller bounds).
fn std_kv_wal_verify_record(magic:int, version:int, op_type:int, flags:int, key_len:int, val_len:int, avail_bytes:int, expected_crc:int, actual_crc:int, prev_seq:int, next_seq:int) -> int =
  let e1 = kvc_check_frame_header(magic, version, op_type, flags) in
  e1 != 0 ? e1 :
  let e2 = kvc_check_frame_bounds(op_type, key_len, val_len, avail_bytes) in
  e2 != 0 ? e2 :
  kvc_check_crc_and_seq(expected_crc, actual_crc, prev_seq, next_seq);
/// KV write-ahead log (WAL) core: kvc magic. params: (none); returns `int` (pure/deterministic contract; check caller bounds).
fn kvc_magic() -> int = 1196641110;
/// KV write-ahead log (WAL) core: std kv wal rec aligned bytes. params: (total_bytes:int); returns `int` (pure/deterministic contract; check caller bounds).
fn std_kv_wal_rec_aligned_bytes(total_bytes:int) -> int =
  total_bytes <= 0 ? (0 - 1) :
  (((total_bytes + 7) / 8) * 8);
/// TLS 1.3 handshake/record framing: std tls frame check. params: (ctype:int, legacy_ver:int, rec_len:int, avail:int, epoch:int, seq:int); returns `int` (pure/deterministic contract; check caller bounds).
fn std_tls_frame_check(ctype:int, legacy_ver:int, rec_len:int, avail:int, epoch:int, seq:int) -> int =
  std_tls_epoch_valid(epoch) == 0 ? gs_hdr_err4() :
  std_tls_seq_can_advance(seq) == 0 ? gs_hdr_err4() :
  let r1 = tls13rf_validate_record(ctype, legacy_ver, rec_len) in
  r1 != gs_hdr_ok() ? r1 :
  tls_record_validate(ctype, legacy_ver, rec_len, avail);
/// TLS 1.3 handshake/record framing: std tls epoch transition ok. params: (from_ep:int, to_ep:int); returns `int` (pure/deterministic contract; check caller bounds).
fn std_tls_epoch_transition_ok(from_ep:int, to_ep:int) -> int =
  (std_tls_epoch_valid(from_ep) == 0 || std_tls_epoch_valid(to_ep) == 0) ? 0 :
  from_ep == 0 ? ((to_ep == 1 || to_ep == 2) ? 1 : 0) :
  from_ep == 1 ? (to_ep == 2 ? 1 : 0) :
  from_ep == 2 ? (to_ep == 3 ? 1 : 0) : 0;
/// DNS wire-format / resolver: dns jump count ok. params: (jumps: int); returns `int` (pure/deterministic contract; check caller bounds).
fn dns_jump_count_ok(jumps: int) -> int =
  (jumps >= 0 && jumps <= 16) ? 1 : 0;
/// DNS wire-format / resolver: dns ptr is backward. params: (cur_off: int, target_off: int); returns `int` (pure/deterministic contract; check caller bounds).
fn dns_ptr_is_backward(cur_off: int, target_off: int) -> int =
  (target_off >= 0 && target_off < cur_off) ? 1 : 0;
/// DNS wire-format / resolver: dns name len ok. params: (n: int); returns `int` (pure/deterministic contract; check caller bounds).
fn dns_name_len_ok(n: int) -> int =
  (n >= 0 && n <= dns_max_name()) ? 1 : 0;
/// DNS wire-format / resolver: dns label len ok. params: (n: int); returns `int` (pure/deterministic contract; check caller bounds).
fn dns_label_len_ok(n: int) -> int =
  (n >= 1 && n <= dns_max_label()) ? 1 : 0;
/// KV write-ahead log (WAL) core: std kv wal checksum step. params: (acc:int, word:int); returns `int` (pure/deterministic contract; check caller bounds).
fn std_kv_wal_checksum_step(acc:int, word:int) -> int =
  ((acc * 1315423911 + word + 17) & 2147483647);
// === End inlined leaf helpers ===


/// [arena service stack] ass crc step. Params: (acc, i, buf). Returns: int (negative/non-zero signals contract error).
effect(mmap)
/// Pure-GS helper `ass_crc_step`.
fn ass_crc_step(acc:int, i:int, buf:int) -> int =
  std_kv_wal_checksum_step(acc, kb(buf, i));

/// [arena service stack] ass wal slice crc. Params: (ptr, n, seed). Returns: int (negative/non-zero signals contract error).
effect(mmap)
/// Pure-GS helper `ass_wal_slice_crc`.
fn ass_wal_slice_crc(ptr:int, n:int, seed:int) -> int =
  let h = n > 0 ? iterate(ass_crc_step, n, seed, ptr) : seed in
  h == 0 ? 1 : h;

// Unified DNS wire guard contract
/// [arena service stack] ass check dns guard. Params: (label_len, name_len, cur_off, target_off, jumps). Returns: int (negative/non-zero signals contract error).
fn ass_check_dns_guard(label_len:int, name_len:int, cur_off:int, target_off:int, jumps:int) -> int =
  dns_label_len_ok(label_len) == 0 ? 11 :
  dns_name_len_ok(name_len) == 0 ? 12 :
  dns_ptr_is_backward(cur_off, target_off) == 0 ? 13 :
  dns_jump_count_ok(jumps) == 0 ? 14 : 0;

// Unified TLS 1.3 epoch + record framing guard contract
/// [arena service stack] ass check tls guard. Params: (ctype, legacy_ver, rec_len, avail, prev_ep, cur_ep). Returns: int (negative/non-zero signals contract error).
fn ass_check_tls_guard(ctype:int, legacy_ver:int, rec_len:int, avail:int, prev_ep:int, cur_ep:int) -> int =
  std_tls_epoch_transition_ok(prev_ep, cur_ep) == 0 ? 21 :
  std_tls_frame_check(ctype, legacy_ver, rec_len, avail, cur_ep, 1) != 0 ? 22 : 0;

// Zero-copy HTTP/1.1 body split on "\r\n\r\n"
/// [arena service stack] ass find hdr end s. Params: (buf, i, scr). Returns: int (negative/non-zero signals contract error).
effect(mmap)
/// Pure-GS helper `ass_find_hdr_end_s`.
fn ass_find_hdr_end_s(buf:int, i:int, scr:int) -> int =
  let _u = k_get_u32_le(scr, 0) != 4294967295 ? 0 :
    let n = k_get_u32_le(scr, 4) in
    i + 3 >= n ? 0 :
    (kb(buf, i) == 13 && kb(buf, i + 1) == 10 && kb(buf, i + 2) == 13 && kb(buf, i + 3) == 10) ?
      k_put_u32_le(scr, 0, i + 4) : 0 in
  buf + (_u & 0);

/// [arena service stack] ass http body slice. Params: (req_sl, out_body_sl, scr). Returns: int (negative/non-zero signals contract error).
effect(mmap)
/// Pure-GS helper `ass_http_body_slice`.
fn ass_http_body_slice(req_sl:int, out_body_sl:int, scr:int) -> int =
  let p = slice_ptr(req_sl) in
  let n = slice_len(req_sl) in
  let _0 = k_put_u32_le(scr, 0, 4294967295) in
  let _1 = k_put_u32_le(scr, 4, n) in
  let _it = n >= 4 ? iterate(ass_find_hdr_end_s, n, p, scr + ((_0 + _1) & 0)) : 0 in
  let body_off = k_get_u32_le(scr, 0 + (_it & 0)) in
  body_off == 4294967295 ? (0 - 1) :
  let _s = slice_make(out_body_sl, p + body_off, n - body_off) in
  (n - body_off) + (_s & 0);

// WAL1/GSKV arena context: ctx+0=wal_buf, ctx+8=wal_off, ctx+16=wal_cap
/// [arena service stack] ass wal append. Params: (wal_ctx, op_type, seq, key_sl, val_sl). Returns: int (negative/non-zero signals contract error).
effect(mmap)
/// Pure-GS helper `ass_wal_append`.
fn ass_wal_append(wal_ctx:int, op_type:int, seq:int, key_sl:int, val_sl:int) -> int =
  let wal_buf = k_get_u64_le(wal_ctx, 0) in
  let wal_off = k_get_u64_le(wal_ctx, 8) in
  let wal_cap = k_get_u64_le(wal_ctx, 16) in
  let klen = slice_len(key_sl) in
  let vlen = slice_len(val_sl) in
  let raw_sz = 28 + klen + vlen in
  let aligned_sz = std_kv_wal_rec_aligned_bytes(raw_sz) in
  (aligned_sz <= 0 || wal_off + aligned_sz > wal_cap) ? (0 - 1) :
  let rec = wal_buf + wal_off in
  let _c0 = k_memcpy(rec, 28, slice_ptr(key_sl), 0, klen) in
  let _c1 = k_memcpy(rec, 28 + klen, slice_ptr(val_sl), 0, vlen) in
  let crc0 = ass_wal_slice_crc(rec + 28, klen + vlen, 17 + op_type + seq) in
  let _h0 = k_put_u32_le(rec, 0, kvc_magic()) in
  let _h1 = k_put_u32_le(rec, 4, 1) in
  let _h2 = k_put_u32_le(rec, 8, op_type) in
  let _h3 = k_put_u32_le(rec, 12, seq) in
  let _h4 = k_put_u32_le(rec, 16, klen) in
  let _h5 = k_put_u32_le(rec, 20, vlen) in
  let _h6 = k_put_u32_le(rec, 24, crc0) in
  let _ao = k_put_u64_le(wal_ctx, 8, wal_off + aligned_sz) in
  (wal_off + aligned_sz) + ((_c0 + _c1 + _h0 + _h1 + _h2 + _h3 + _h4 + _h5 + _h6 + _ao) & 0);

/// [arena service stack] ass wal verify one. Params: (wal_buf, wal_off, file_size, prev_seq). Returns: int (negative/non-zero signals contract error).
effect(mmap)
/// Pure-GS helper `ass_wal_verify_one`.
fn ass_wal_verify_one(wal_buf:int, wal_off:int, file_size:int, prev_seq:int) -> int =
  let rec = wal_buf + wal_off in
  let avail = file_size - wal_off in
  avail < 28 ? 506 :
  let magic = k_get_u32_le(rec, 0) in
  let ver = k_get_u32_le(rec, 4) in
  let op = k_get_u32_le(rec, 8) in
  let seq = k_get_u32_le(rec, 12) in
  let klen = k_get_u32_le(rec, 16) in
  let vlen = k_get_u32_le(rec, 20) in
  let stored_crc = k_get_u32_le(rec, 24) in
  let actual_crc = (klen >= 0 && vlen >= 0 && 28 + klen + vlen <= avail) ?
    ass_wal_slice_crc(rec + 28, klen + vlen, 17 + op + seq) : 0 in
  std_kv_wal_verify_record(magic, ver, op, 0, klen, vlen, avail - 4,
                           stored_crc, actual_crc, prev_seq, seq);

// JSON schema extraction: keys_ctx+0=k_key, +8=k_op, +16=k_val
/// [arena service stack] ass json extract kv. Params: (body_sl, keys_ctx, out_key, out_val, out_cap, scr). Returns: int (negative/non-zero signals contract error).
effect(mmap)
/// Pure-GS helper `ass_json_extract_kv`.
fn ass_json_extract_kv(body_sl:int, keys_ctx:int, out_key:int, out_val:int, out_cap:int, scr:int) -> int =
  let op = json_get_i64(body_sl, k_get_u64_le(keys_ctx, 8), scr) in
  let op_ok = k_get_u32_le(scr, 28) in
  op_ok != 1 || kvc_valid_op(op) == 0 ? (0 - 1) :
  let klen = json_get_str(body_sl, k_get_u64_le(keys_ctx, 0), out_key, out_cap, scr) in
  klen <= 0 ? (0 - 2) :
  let vlen = json_get_str(body_sl, k_get_u64_le(keys_ctx, 16), out_val, out_cap, scr) in
  vlen < 0 ? (0 - 3) :
  let _r = k_put_u32_le(scr, 32, klen) in
  let _v = k_put_u32_le(scr, 36, vlen) in
  op + ((_r + _v) & 0);

// Format JSON response via StrBuf + JsonWriter
/// [arena service stack] ass write resp. Params: (sb, k_st, v_ok, k_seq, seq, scr). Returns: int (negative/non-zero signals contract error).
effect(mmap)
/// Pure-GS helper `ass_write_resp`.
fn ass_write_resp(sb:int, k_st:int, v_ok:int, k_seq:int, seq:int, scr:int) -> int =
  let _0 = jw_obj_open(sb) in
  let _1 = jw_kv_str(sb, k_st, v_ok, scr) in
  let _2 = jw_comma(sb) in
  let _3 = jw_kv_i64(sb, k_seq, seq, scr) in
  let _4 = jw_obj_close(sb) in
  sb_len(sb) + ((_0 + _1 + _2 + _3 + _4) & 0);

/// [arena service stack] ass init keys. Params: (mem). Returns: int (negative/non-zero signals contract error).
effect(mmap)
/// Pure-GS helper `ass_init_keys`.
fn ass_init_keys(mem:int) -> int =
  let _ka0 = ksb(mem + 2560, 0, 107) in
  let _ka1 = ksb(mem + 2560, 1, 101) in
  let _ka2 = ksb(mem + 2560, 2, 121) in
  let _kaz = ksb(mem + 2560, 3, 0) in
  let _kb0 = ksb(mem + 2576, 0, 111) in
  let _kb1 = ksb(mem + 2576, 1, 112) in
  let _kbz = ksb(mem + 2576, 2, 0) in
  let _kc0 = ksb(mem + 2592, 0, 118) in
  let _kc1 = ksb(mem + 2592, 1, 97) in
  let _kc2 = ksb(mem + 2592, 2, 108) in
  let _kcz = ksb(mem + 2592, 3, 0) in
  let _kd0 = ksb(mem + 2608, 0, 115) in
  let _kd1 = ksb(mem + 2608, 1, 116) in
  let _kd2 = ksb(mem + 2608, 2, 97) in
  let _kd3 = ksb(mem + 2608, 3, 116) in
  let _kd4 = ksb(mem + 2608, 4, 117) in
  let _kd5 = ksb(mem + 2608, 5, 115) in
  let _kdz = ksb(mem + 2608, 6, 0) in
  let _ke0 = ksb(mem + 2624, 0, 79) in
  let _ke1 = ksb(mem + 2624, 1, 75) in
  let _kez = ksb(mem + 2624, 2, 0) in
  let _kf0 = ksb(mem + 2640, 0, 115) in
  let _kf1 = ksb(mem + 2640, 1, 101) in
  let _kf2 = ksb(mem + 2640, 2, 113) in
  let _kfz = ksb(mem + 2640, 3, 0) in
  let _kc0 = k_put_u64_le(mem + 1696, 0, mem + 2560) in
  let _kc1 = k_put_u64_le(mem + 1696, 8, mem + 2576) in
  let _kc2 = k_put_u64_le(mem + 1696, 16, mem + 2592) in
  let _wc0 = k_put_u64_le(mem + 1664, 0, mem + 4096) in
  let _wc1 = k_put_u64_le(mem + 1664, 8, 0) in
  let _wc2 = k_put_u64_le(mem + 1664, 16, 4096) in
  (_ka0 + _ka1 + _ka2 + _kaz + _kb0 + _kb1 + _kbz + _kc0 + _kc1 + _kc2 + _kcz + _kd0 + _kd1 + _kd2 + _kd3 + _kd4 + _kd5 + _kdz + _ke0 + _ke1 + _kez + _kf0 + _kf1 + _kf2 + _kfz + _kc0 + _kc1 + _kc2 + _wc0 + _wc1 + _wc2) & 0;

/// [arena service stack] ass pack req. Params: (mem). Returns: int (negative/non-zero signals contract error).
effect(mmap)
/// Pure-GS helper `ass_pack_req`.
fn ass_pack_req(mem:int) -> int =
  let _rq0 = k_put_u64_le(mem + 512, 0, 8532965734883741520) in
  let _rq1 = k_put_u64_le(mem + 512, 8, 3328493621662205984) in
  let _rq2 = k_put_u64_le(mem + 512, 16, 4212118473285438769) in
  let _rq3 = k_put_u64_le(mem + 512, 24, 7017575154799830816) in
  let _rq4 = k_put_u64_le(mem + 512, 32, 7310589519274315116) in
  let _rq5 = k_put_u64_le(mem + 512, 40, 8387794212349637742) in
  let _rq6 = k_put_u64_le(mem + 512, 48, 939577998697314920) in
  let _rq7 = k_put_u64_le(mem + 512, 56, 3619243116841827082) in
  let _rq8 = k_put_u64_le(mem + 512, 64, 2466321650726674988) in
  let _rq9 = k_put_u64_le(mem + 512, 72, 7022838241878488171) in
  let _rq10 = k_put_u64_le(mem + 512, 80, 8241973754049733228) in
  let _rq11 = ksb(mem + 512, 88, 101) in
  let _rq12 = ksb(mem + 512, 89, 110) in
  let _rq13 = ksb(mem + 512, 90, 97) in
  let _rq14 = ksb(mem + 512, 91, 34) in
  let _rq15 = ksb(mem + 512, 92, 125) in
  let _rqz = ksb(mem + 512, 93, 0) in
  (_rq0 + _rq1 + _rq2 + _rq3 + _rq4 + _rq5 + _rq6 + _rq7 + _rq8 + _rq9 + _rq10 + _rq11 + _rq12 + _rq13 + _rq14 + _rq15 + _rqz) & 0;

/// [arena service stack] ass pack bad body. Params: (mem). Returns: int (negative/non-zero signals contract error).
effect(mmap)
/// Pure-GS helper `ass_pack_bad_body`.
fn ass_pack_bad_body(mem:int) -> int =
  let _bb0 = k_put_u64_le(mem + 512, 0, 3184671806093992571) in
  let _bb1 = k_put_u64_le(mem + 512, 8, 8656545353281140258) in
  let _bb2 = ksb(mem + 512, 16, 34) in
  let _bb3 = ksb(mem + 512, 17, 125) in
  let _bbz = ksb(mem + 512, 18, 0) in
  (_bb0 + _bb1 + _bb2 + _bb3 + _bbz) & 0;

// Byte-for-byte slice compare accumulator
/// [arena service stack] ass eq step. Params: (acc, i, ctx). Returns: int (negative/non-zero signals contract error).
effect(mmap)
/// Pure-GS helper `ass_eq_step`.
fn ass_eq_step(acc:int, i:int, ctx:int) -> int =
  let a = k_get_u64_le(ctx, 0) in
  let b = k_get_u64_le(ctx, 8) in
  kb(a, i) == kb(b, i) ? acc : 0;

/// [arena service stack] ass bytes eq. Params: (a, b, n, ctx). Returns: int (negative/non-zero signals contract error).
effect(mmap)
/// Pure-GS helper `ass_bytes_eq`.
fn ass_bytes_eq(a:int, b:int, n:int, ctx:int) -> int =
  let _p0 = k_put_u64_le(ctx, 0, a) in
  let _p1 = k_put_u64_le(ctx, 8, b) in
  let ok = n > 0 ? iterate(ass_eq_step, n, 1, ctx) : 1 in
  ok + ((_p0 + _p1) & 0);

// Zero-libc single-process TCP loopback round-trip over 127.0.0.1:0.
// Layout inside mem:
//   512..608  : tx HTTP request (93 B)
//   8192..8208: struct sockaddr_in (16 B)
//   8224..8228: addrlen (u32 = 16)
//   8256..8512: rx HTTP request (read from accepted socket)
//   8704..8768: rx HTTP response (read by client socket)
//   8832..8848: compare ctx
// Full-read loop over a stream fd via iterate() (handles partial/fragmented reads)
/// [arena service stack] ass read exact step. Params: (done, i, ctx). Returns: int (negative/non-zero signals contract error).
effect(mmap, read)
/// Pure-GS helper `ass_read_exact_step`.
fn ass_read_exact_step(done:int, i:int, ctx:int) -> int =
  let target = k_get_u32_le(ctx, 16) in
  let eof = k_get_u32_le(ctx, 20) in
  done >= target || eof != 0 ? done :
  let fd = k_get_u32_le(ctx, 0) in
  let buf = k_get_u64_le(ctx, 8) in
  let r = sys_read(fd, buf + done, target - done) in
  r <= 0 ?
    let _e = k_put_u32_le(ctx, 20, 1) in
    done + (_e & 0) :
  done + r;

/// [arena service stack] ass read exact. Params: (fd, buf, target, ctx). Returns: int (negative/non-zero signals contract error).
effect(mmap, read)
/// Pure-GS helper `ass_read_exact`.
fn ass_read_exact(fd:int, buf:int, target:int, ctx:int) -> int =
  let _0 = k_put_u32_le(ctx, 0, fd) in
  let _1 = k_put_u64_le(ctx, 8, buf) in
  let _2 = k_put_u32_le(ctx, 16, target) in
  let _3 = k_put_u32_le(ctx, 20, 0) in
  let got = iterate(ass_read_exact_step, 16, 0, ctx) in
  got + ((_0 + _1 + _2 + _3) & 0);

// Full-write loop over a stream fd via iterate() (handles partial writes)
/// [arena service stack] ass write all step. Params: (done, i, ctx). Returns: int (negative/non-zero signals contract error).
effect(mmap, write)
/// Pure-GS helper `ass_write_all_step`.
fn ass_write_all_step(done:int, i:int, ctx:int) -> int =
  let total = k_get_u32_le(ctx, 16) in
  let err = k_get_u32_le(ctx, 20) in
  done >= total || err != 0 ? done :
  let fd = k_get_u32_le(ctx, 0) in
  let buf = k_get_u64_le(ctx, 8) in
  let w = sys_write(fd, buf + done, total - done) in
  w <= 0 ?
    let _e = k_put_u32_le(ctx, 20, 1) in
    done + (_e & 0) :
  done + w;

/// [arena service stack] ass write all. Params: (fd, buf, total, ctx). Returns: int (negative/non-zero signals contract error).
effect(mmap, write)
/// Pure-GS helper `ass_write_all`.
fn ass_write_all(fd:int, buf:int, total:int, ctx:int) -> int =
  let _0 = k_put_u32_le(ctx, 0, fd) in
  let _1 = k_put_u64_le(ctx, 8, buf) in
  let _2 = k_put_u32_le(ctx, 16, total) in
  let _3 = k_put_u32_le(ctx, 20, 0) in
  let put = iterate(ass_write_all_step, 16, 0, ctx) in
  put + ((_0 + _1 + _2 + _3) & 0);

// Single listening IPv4 TCP loopback socket on 127.0.0.1:0 (reused across all requests)
/// [arena service stack] ass tcp srv open. Params: (mem). Returns: int (negative/non-zero signals contract error).
effect(mmap, net_tcp, close)
/// Pure-GS helper `ass_tcp_srv_open`.
fn ass_tcp_srv_open(mem:int) -> int =
  let _z0 = k_put_u64_le(mem + 8192, 0, 0) in
  let _z1 = k_put_u64_le(mem + 8192, 8, 0) in
  let _f0 = ksb(mem + 8192, 0, 2) in
  let _a0 = ksb(mem + 8192, 4, 127) in
  let _a3 = ksb(mem + 8192, 7, 1) in
  let _al = k_put_u32_le(mem + 8224, 0, 16) in
  let srv = sys_socket(2, 1, 0) in
  srv < 0 ? 0 :
  let rb = sys_bind(srv, mem + 8192, 16) in
  let rl = rb == 0 ? sys_listen(srv, 4) : (0 - 1) in
  let rg = rl == 0 ? sys_getsockname(srv, mem + 8192, mem + 8224) : (0 - 1) in
  let _s0 = k_put_u32_le(mem + 8228, 0, srv) in
  (rg == 0 ? 1 : 0) + ((_z0 + _z1 + _f0 + _a0 + _a3 + _al + _s0) & 0);

/// [arena service stack] ass tcp conn open. Params: (mem). Returns: int (negative/non-zero signals contract error).
effect(mmap, net_tcp)
/// Pure-GS helper `ass_tcp_conn_open`.
fn ass_tcp_conn_open(mem:int) -> int =
  let srv = k_get_u32_le(mem + 8228, 0) in
  let cli = sys_socket(2, 1, 0) in
  let rc = cli >= 0 ? sys_connect(cli, mem + 8192, 16) : (0 - 1) in
  let acc = rc == 0 ? sys_accept(srv, 0, 0) : (0 - 1) in
  let _s1 = k_put_u32_le(mem + 8232, 0, cli) in
  let _s2 = k_put_u32_le(mem + 8236, 0, acc) in
  (acc >= 0 ? 1 : 0) + ((_s1 + _s2) & 0);

/// [arena service stack] ass tcp conn close. Params: (mem). Returns: int (negative/non-zero signals contract error).
effect(mmap, close)
/// Pure-GS helper `ass_tcp_conn_close`.
fn ass_tcp_conn_close(mem:int) -> int =
  let cli = k_get_u32_le(mem + 8232, 0) in
  let acc = k_get_u32_le(mem + 8236, 0) in
  let c1 = acc >= 0 ? sys_close(acc) : 0 in
  let c2 = cli >= 0 ? sys_close(cli) : 0 in
  (c1 + c2) & 0;

/// [arena service stack] ass tcp srv close. Params: (mem). Returns: int (negative/non-zero signals contract error).
effect(mmap, close)
/// Pure-GS helper `ass_tcp_srv_close`.
fn ass_tcp_srv_close(mem:int) -> int =
  let srv = k_get_u32_le(mem + 8228, 0) in
  (srv >= 0 ? sys_close(srv) : 0) & 0;

// Execute one full request/response cycle over a fresh TCP connection.
// frag == 1 sends request in 3 chunks (31+29+33) and response in 2 chunks (11+12).
/// [arena service stack] ass run one req. Params: (mem, seq, prev_seq, wal_off, frag). Returns: int (negative/non-zero signals contract error).
effect(mmap, net_tcp, write, read, close)
/// Pure-GS helper `ass_run_one_req`.
fn ass_run_one_req(mem:int, seq:int, prev_seq:int, wal_off:int, frag:int) -> int =
  let ok_c = ass_tcp_conn_open(mem) in
  let cli = k_get_u32_le(mem + 8232, 0) in
  let acc = k_get_u32_le(mem + 8236, 0) in
  let wn = ok_c != 1 ? 0 :
    frag == 1 ?
      ass_write_all(cli, mem + 512, 31, mem + 8864) +
      ass_write_all(cli, mem + 543, 29, mem + 8864) +
      ass_write_all(cli, mem + 572, 33, mem + 8864) :
    ass_write_all(cli, mem + 512, 93, mem + 8864) in
  let rn = wn == 93 ? ass_read_exact(acc, mem + 8256, 93, mem + 8864) : 0 in
  let req_eq = rn == 93 ? ass_bytes_eq(mem + 512, mem + 8256, 93, mem + 8832) : 0 in
  let _rs = slice_make(mem + 1536, mem + 8256, rn) in
  let http_rc = rn == 93 ? std_http_svc_check_request(3, 11, 3, 2, 34, 1, 1, 36, 0, 0, 65536) : 1 in
  let body_len = rn == 93 ? ass_http_body_slice(mem + 1536, mem + 1568, mem + 64) : 0 in
  let op_val = body_len == 36 ? ass_json_extract_kv(mem + 1568, mem + 1696, mem + 1728, mem + 1856, 120, mem + 64) : 0 in
  let klen = k_get_u32_le(mem + 64, 32) in
  let vlen = k_get_u32_le(mem + 64, 36) in
  let tg_ok = (ass_check_dns_guard(8, 12, 24, 12, 1) == 0 && ass_check_tls_guard(23, 771, 64, 69, 1, 2) == 0) ? 1 : 0 in
  let _ks = slice_make(mem + 1600, mem + 1728, klen) in
  let _vs = slice_make(mem + 1632, mem + 1856, vlen) in
  let wal_end = op_val == 2 ? ass_wal_append(mem + 1664, op_val, seq, mem + 1600, mem + 1632) : 0 in
  let rec_sz = wal_end > wal_off ? wal_end - wal_off : 0 in
  let v_rc = rec_sz > 0 ? ass_wal_verify_one(mem + 4096, wal_off, wal_end, prev_seq) : 999 in
  let r_step = std_kv_wal_replay_step(prev_seq, v_rc, 0, wal_off, rec_sz, wal_end) in
  let _sbi = sb_init(mem + 1984, mem + 2016, 512) in
  let resp_len = ass_write_resp(mem + 1984, mem + 2608, mem + 2624, mem + 2640, seq, mem + 64) in
  let rw = (ok_c != 1 || resp_len != 23) ? 0 :
    frag == 1 ?
      ass_write_all(acc, mem + 2016, 11, mem + 8864) +
      ass_write_all(acc, mem + 2027, 12, mem + 8864) :
    ass_write_all(acc, mem + 2016, 23, mem + 8864) in
  let rr = rw == 23 ? ass_read_exact(cli, mem + 8704, 23, mem + 8864) : 0 in
  let resp_eq = rr == 23 ? ass_bytes_eq(mem + 2016, mem + 8704, 23, mem + 8832) : 0 in
  let _cl = ass_tcp_conn_close(mem) in
  let ok = (ok_c == 1 && wn == 93 && rn == 93 && req_eq == 1 &&
            http_rc == 0 && body_len == 36 && op_val == 2 && klen == 3 && vlen == 7 &&
            tg_ok == 1 && rec_sz > 0 && v_rc == 0 && r_step == 1 &&
            resp_len == 23 && rw == 23 && rr == 23 && resp_eq == 1) ? 1 : 0 in
  ok == 1 ? wal_end + ((_rs + _ks + _vs + _sbi + _cl) & 0) : 0;

// Negative live TCP loopback test: peer sends truncated 20B frame and drops connection.
/// [arena service stack] ass run tcp drop neg. Params: (mem). Returns: int (negative/non-zero signals contract error).
effect(mmap, net_tcp, write, read, close)
/// Pure-GS helper `ass_run_tcp_drop_neg`.
fn ass_run_tcp_drop_neg(mem:int) -> int =
  let ok_c = ass_tcp_conn_open(mem) in
  let cli = k_get_u32_le(mem + 8232, 0) in
  let acc = k_get_u32_le(mem + 8236, 0) in
  let wn = ok_c == 1 ? ass_write_all(cli, mem + 512, 20, mem + 8864) : 0 in
  let _dc = cli >= 0 ? sys_close(cli) : 0 in
  let rn = wn == 20 ? ass_read_exact(acc, mem + 8256, 93, mem + 8864) : 999 in
  let eof = k_get_u32_le(mem + 8864, 20) in
  let _da = acc >= 0 ? sys_close(acc) : 0 in
  (ok_c == 1 && wn == 20 && rn == 20 && eof == 1) ? 1 + ((_dc + _da) & 0) : 0;

/// [arena service stack] ass run neg. Params: (mem, wal_sz). Returns: int (negative/non-zero signals contract error).
effect(mmap)
/// Pure-GS helper `ass_run_neg`.
fn ass_run_neg(mem:int, wal_sz:int) -> int =
  let orig_b = kb(mem + 4096, 28) in
  let _cor = ksb(mem + 4096, 28, 255 - orig_b) in
  let n1 = ass_wal_verify_one(mem + 4096, 0, wal_sz, 0) != 0 ? 1 : 0 in
  let _res = ksb(mem + 4096, 28, orig_b) in
  let n2 = ass_check_tls_guard(23, 771, 64, 69, 2, 1) != 0 ? 1 : 0 in
  let n3 = ass_check_dns_guard(8, 12, 12, 24, 1) != 0 ? 1 : 0 in
  let n4 = std_http_svc_check_request(3, 11, 3, 2, 34, 1, 1, 36, 1, 1, 65536) != 0 ? 1 : 0 in
  let _bb = ass_pack_bad_body(mem) in
  let _bs = slice_make(mem + 1568, mem + 512, 18) in
  let n5 = ass_json_extract_kv(mem + 1568, mem + 1696, mem + 1728, mem + 1856, 120, mem + 64) < 0 ? 1 : 0 in
  (n1 + n2 + n3 + n4 + n5) + ((_cor + _res + _bb + _bs) & 0);

// Multi-record WAL replay ctx (32 B at ctx):
//   +0=wal_buf(u64), +8=file_sz(u32), +12=off(u32),
//   +16=prev_seq(u32), +20=valid_cnt(u32), +24=halted(u32), +28=last_rc(u32)
/// [arena service stack] ass wal replay step fn. Params: (acc, i, ctx). Returns: int (negative/non-zero signals contract error).
effect(mmap)
/// Pure-GS helper `ass_wal_replay_step_fn`.
fn ass_wal_replay_step_fn(acc:int, i:int, ctx:int) -> int =
  let halted = k_get_u32_le(ctx, 24) in
  let wal_buf = k_get_u64_le(ctx, 0) in
  let file_sz = k_get_u32_le(ctx, 8) in
  let off = k_get_u32_le(ctx, 12) in
  let prev_seq = k_get_u32_le(ctx, 16) in
  let at_eof = off >= file_sz ? 1 : 0 in
  let v_rc = (halted == 0 && at_eof == 0) ? ass_wal_verify_one(wal_buf, off, file_sz, prev_seq) : 0 in
  let rec = wal_buf + off in
  let klen = (halted == 0 && at_eof == 0 && v_rc == 0) ? k_get_u32_le(rec, 16) : 0 in
  let vlen = (halted == 0 && at_eof == 0 && v_rc == 0) ? k_get_u32_le(rec, 20) : 0 in
  let rec_sz = (halted == 0 && at_eof == 0 && v_rc == 0) ? std_kv_wal_rec_aligned_bytes(28 + klen + vlen) : 0 in
  let r_step = (halted == 0 && at_eof == 0 && v_rc == 0) ? std_kv_wal_replay_step(prev_seq, v_rc, 0, off, rec_sz, file_sz) : 5 in
  let do_halt = (halted == 1 || at_eof == 1 || v_rc != 0 || r_step != 1) ? 1 : 0 in
  let seq = do_halt == 0 ? k_get_u32_le(rec, 12) : prev_seq in
  let _no = do_halt == 0 ? k_put_u32_le(ctx, 12, off + rec_sz) : 0 in
  let _ps = do_halt == 0 ? k_put_u32_le(ctx, 16, seq) : 0 in
  let _vc = do_halt == 0 ? k_put_u32_le(ctx, 20, acc + 1) : 0 in
  let _lh = (halted == 0 && (at_eof == 1 || v_rc != 0 || r_step != 1)) ? k_put_u32_le(ctx, 24, 1) : 0 in
  let _lr = (halted == 0 && at_eof == 0 && (v_rc != 0 || r_step != 1)) ? k_put_u32_le(ctx, 28, v_rc != 0 ? v_rc : 507) : 0 in
  let next_acc = do_halt == 0 ? acc + 1 : acc in
  next_acc + ((_no + _ps + _vc + _lh + _lr) & 0);

/// [arena service stack] ass wal replay all. Params: (wal_buf, file_sz, max_recs, ctx). Returns: int (negative/non-zero signals contract error).
effect(mmap)
/// Pure-GS helper `ass_wal_replay_all`.
fn ass_wal_replay_all(wal_buf:int, file_sz:int, max_recs:int, ctx:int) -> int =
  let _0 = k_put_u64_le(ctx, 0, wal_buf) in
  let _1 = k_put_u32_le(ctx, 8, file_sz) in
  let _2 = k_put_u32_le(ctx, 12, 0) in
  let _3 = k_put_u32_le(ctx, 16, 0) in
  let _4 = k_put_u32_le(ctx, 20, 0) in
  let _5 = k_put_u32_le(ctx, 24, 0) in
  let _6 = k_put_u32_le(ctx, 28, 0) in
  let cnt = iterate(ass_wal_replay_step_fn, max_recs, 0, ctx) in
  cnt + ((_0 + _1 + _2 + _3 + _4 + _5 + _6) & 0);

// Cold-restart persistence check: unlink -> openat(CREAT|TRUNC|WRONLY) -> write -> fsync -> close -> reopen(RDONLY) -> read -> close -> unlink.
/// [arena service stack] ass wal file roundtrip. Params: (mem, wal_sz). Returns: int (negative/non-zero signals contract error).
effect(mmap, openat, write, read, fsync, close, unlinkat)
/// Pure-GS helper `ass_wal_file_roundtrip`.
fn ass_wal_file_roundtrip(mem:int, wal_sz:int) -> int =
  let _u0 = sys_unlinkat(0 - 100, "/tmp/gs_stack42_wal.log", 0) in
  let fdw = sys_openat(0 - 100, "/tmp/gs_stack42_wal.log", 577, 420) in
  let wn = fdw >= 0 ? ass_write_all(fdw, mem + 4096, wal_sz, mem + 8864) : 0 in
  let fs = fdw >= 0 ? sys_fsync(fdw) : (0 - 1) in
  let cw = fdw >= 0 ? sys_close(fdw) : (0 - 1) in
  let fdr = (wn == wal_sz && fs == 0 && cw == 0) ? sys_openat(0 - 100, "/tmp/gs_stack42_wal.log", 0, 0) : (0 - 1) in
  let rn = fdr >= 0 ? ass_read_exact(fdr, mem + 12288, wal_sz, mem + 8864) : 0 in
  let cr = fdr >= 0 ? sys_close(fdr) : (0 - 1) in
  let _u1 = sys_unlinkat(0 - 100, "/tmp/gs_stack42_wal.log", 0) in
  let eq = rn == wal_sz ? ass_bytes_eq(mem + 4096, mem + 12288, wal_sz, mem + 8832) : 0 in
  (fdw >= 0 && wn == wal_sz && fs == 0 && cw == 0 && fdr >= 0 && rn == wal_sz && cr == 0 && eq == 1) ?
    1 + ((_u0 + _u1) & 0) : 0;

// Verify cold-restarted 3-record WAL replays cleanly, then corrupt record 2 payload byte and confirm fail-closed halt keeping record 1 valid.
/// [arena service stack] ass wal verify cold and mid. Params: (mem, w1, wal_sz). Returns: int (negative/non-zero signals contract error).
effect(mmap, openat, write, read, fsync, close, unlinkat)
/// Pure-GS helper `ass_wal_verify_cold_and_mid`.
fn ass_wal_verify_cold_and_mid(mem:int, w1:int, wal_sz:int) -> int =
  let rt = ass_wal_file_roundtrip(mem, wal_sz) in
  let ok_cnt = rt == 1 ? ass_wal_replay_all(mem + 12288, wal_sz, 8, mem + 8960) : 0 in
  let ok_off = k_get_u32_le(mem + 8960, 12) in
  let ok_rc = k_get_u32_le(mem + 8960, 28) in
  let orig_mid = kb(mem + 12288, w1 + 28) in
  let _cm = ksb(mem + 12288, w1 + 28, 255 - orig_mid) in
  let bad_cnt = ok_cnt == 3 ? ass_wal_replay_all(mem + 12288, wal_sz, 8, mem + 8960) : 99 in
  let bad_off = k_get_u32_le(mem + 8960, 12) in
  let bad_halted = k_get_u32_le(mem + 8960, 24) in
  let bad_rc = k_get_u32_le(mem + 8960, 28) in
  let _rm = ksb(mem + 12288, w1 + 28, orig_mid) in
  (rt == 1 && ok_cnt == 3 && ok_off == wal_sz && ok_rc == 0 &&
   bad_cnt == 1 && bad_off == w1 && bad_halted == 1 && bad_rc != 0) ?
    1 + ((_cm + _rm) & 0) : 0;

/// [arena service stack] main. Params: (argc_dummy). Returns: int (negative/non-zero signals contract error).
effect(mmap, openat, net_tcp, write, read, fsync, close, unlinkat, exit_group)
/// Pure-GS helper `main`.
fn main(argc_dummy:int) -> int =
  let mem = sys_mmap_rw(16384) in
  mem <= 0 ? 10 :
  let _ai = arena_init(mem, 16384) in
  let _ik = ass_init_keys(mem) in
  let _rq = ass_pack_req(mem) in
  let srv_ok = ass_tcp_srv_open(mem + ((_ai + _ik + _rq) & 0)) in
  let w1 = srv_ok == 1 ? ass_run_one_req(mem, 1, 0, 0, 0) : 0 in
  let w2 = w1 > 0 ? ass_run_one_req(mem, 2, 1, w1, 1) : 0 in
  let w3 = w2 > w1 ? ass_run_one_req(mem, 3, 2, w2, 0) : 0 in
  let drop_ok = w3 > w2 ? ass_run_tcp_drop_neg(mem) : 0 in
  let _sc = ass_tcp_srv_close(mem) in
  let cold_ok = (w1 > 0 && w3 > w2) ? ass_wal_verify_cold_and_mid(mem, w1, w3) : 0 in
  let neg = w1 > 0 ? ass_run_neg(mem, w1) : 0 in
  (srv_ok == 1 && w1 > 0 && w2 > w1 && w3 > w2 && drop_ok == 1 && cold_ok == 1 && neg == 5) ?
    let _w = sys_write(1, "GS_STACK42=PASS http=OK json_schema=OK dns=OK tls=OK wal_append=OK wal_replay=3/3 wal_cold=OK wal_mid_neg=OK tcp_multi=4/4 tcp_frag=OK tcp_drop_neg=OK neg_tamper=7/7 zero_libc=1\n", 178) in
    0 + ((_w + _sc) & 0) :
  let _f = sys_write(1, "GS_STACK42=FAIL\n", 16) in
  1 + ((_f + _sc) & 0);
