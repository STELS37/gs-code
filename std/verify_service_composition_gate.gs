// std/verify_service_composition_gate.gs — Mission 4.2/4.3 unified service composition & security stress gate.
// Directly composes canonical std/{arena,slice,io,net,http,json,dns,wal} with zero duplicated parsing/framing logic.
// Validates end-to-end HTTP+JSON+DNS request pipeline persisted into chained GSW1 WAL plus fail-closed attacks:
//   - RFC 9112 CL+TE, duplicate CL, bare-LF smuggling, oversized body
//   - Unbalanced, over-nested, and OOB JSON payloads
//   - Truncated DNS headers and forward/looped compression pointers
//   - WAL replay verification, sequence break (-73), chain-tag break (-74), and single-byte tamper rejection (-75)

// End-to-end single-request pipeline gate:
// Returns encoded WAL frame size (>0) on accepted & persisted request, or negative error code on fail-closed reject.
effect(mmap)
fn svc_process_request(
  req_ptr:int, req_len:int, body_off:int, body_len:int,
  dns_ptr:int, dns_len:int,
  has_cl:int, has_te:int, cl_count:int, cl_val:int,
  max_body:int, max_depth:int,
  wal_ptr:int, wal_cap:int, seq:int, prev_tag:int
) -> int =
  let he = std_http_find_hdr_end(req_ptr, req_len) in
  he < 0 ? he :
  he == 0 ? (0 - 11) :
  let fr = std_http_check_framing(has_cl, has_te, cl_count, cl_val, max_body) in
  fr != 0 ? fr :
  let jrc = std_json_bslice_validate_depth(req_ptr + body_off, body_len, max_depth) in
  jrc != 0 ? (0 - 50) :
  let dh = std_dns_pkt_hdr_check(dns_ptr, dns_len) in
  dh != 0 ? dh :
  let dq = std_dns_qname_bounds_check(dns_ptr, dns_len, 12) in
  dq < 0 ? dq :
  std_wal_encode_frame(wal_ptr, wal_cap, seq, prev_tag, req_ptr + body_off, body_len);

effect(mmap)
fn svc_seed_http_ok(buf:int, cap:int) -> int =
  // "POST / HTTP/1.1\r\n\r\n{\"a\":1}" (header 19B, body 7B at off 19, total 26B)
  let _0 = bslice_write_u8(buf, cap, 0, 80) in
  let _1 = bslice_write_u8(buf, cap, 1, 79) in
  let _2 = bslice_write_u8(buf, cap, 2, 83) in
  let _3 = bslice_write_u8(buf, cap, 3, 84) in
  let _4 = bslice_write_u8(buf, cap, 4, 32) in
  let _5 = bslice_write_u8(buf, cap, 5, 47) in
  let _6 = bslice_write_u8(buf, cap, 6, 32) in
  let _7 = bslice_write_u8(buf, cap, 7, 72) in
  let _8 = bslice_write_u8(buf, cap, 8, 84) in
  let _9 = bslice_write_u8(buf, cap, 9, 84) in
  let _a = bslice_write_u8(buf, cap, 10, 80) in
  let _b = bslice_write_u8(buf, cap, 11, 47) in
  let _c = bslice_write_u8(buf, cap, 12, 49) in
  let _d = bslice_write_u8(buf, cap, 13, 46) in
  let _e = bslice_write_u8(buf, cap, 14, 49) in
  let _f = bslice_write_u8(buf, cap, 15, 13) in
  let _g = bslice_write_u8(buf, cap, 16, 10) in
  let _h = bslice_write_u8(buf, cap, 17, 13) in
  let _i = bslice_write_u8(buf, cap, 18, 10) in
  let _j = bslice_write_u8(buf, cap, 19, 123) in
  let _k = bslice_write_u8(buf, cap, 20, 34) in
  let _l = bslice_write_u8(buf, cap, 21, 97) in
  let _m = bslice_write_u8(buf, cap, 22, 34) in
  let _n = bslice_write_u8(buf, cap, 23, 58) in
  let _o = bslice_write_u8(buf, cap, 24, 49) in
  let _p = bslice_write_u8(buf, cap, 25, 125) in
  ((_0+_1+_2+_3+_4+_5+_6+_7+_8+_9+_a+_b+_c+_d+_e+_f+_g+_h+_i+_j+_k+_l+_m+_n+_o+_p) & 0) + 26;

effect(mmap)
fn svc_seed_dns_ok(buf:int, cap:int) -> int =
  // 12B DNS header (QDCOUNT=1) + "\x02gs\x00" = 16B
  let _0 = bslice_write_u8(buf, cap, 0, 0) in
  let _1 = bslice_write_u8(buf, cap, 1, 1) in
  let _2 = bslice_write_u8(buf, cap, 2, 1) in
  let _3 = bslice_write_u8(buf, cap, 3, 0) in
  let _4 = bslice_write_u8(buf, cap, 4, 0) in
  let _5 = bslice_write_u8(buf, cap, 5, 1) in
  let _6 = bslice_write_u8(buf, cap, 6, 0) in
  let _7 = bslice_write_u8(buf, cap, 7, 0) in
  let _8 = bslice_write_u8(buf, cap, 8, 0) in
  let _9 = bslice_write_u8(buf, cap, 9, 0) in
  let _a = bslice_write_u8(buf, cap, 10, 0) in
  let _b = bslice_write_u8(buf, cap, 11, 0) in
  let _c = bslice_write_u8(buf, cap, 12, 2) in
  let _d = bslice_write_u8(buf, cap, 13, 103) in
  let _e = bslice_write_u8(buf, cap, 14, 115) in
  let _f = bslice_write_u8(buf, cap, 15, 0) in
  ((_0+_1+_2+_3+_4+_5+_6+_7+_8+_9+_a+_b+_c+_d+_e+_f) & 0) + 16;

effect(mmap)
fn svc_seed_nested_json(buf:int, cap:int) -> int =
  // "[[[[[]]]]]" (depth 5, 10B)
  let _0 = bslice_write_u8(buf, cap, 0, 91) in
  let _1 = bslice_write_u8(buf, cap, 1, 91) in
  let _2 = bslice_write_u8(buf, cap, 2, 91) in
  let _3 = bslice_write_u8(buf, cap, 3, 91) in
  let _4 = bslice_write_u8(buf, cap, 4, 91) in
  let _5 = bslice_write_u8(buf, cap, 5, 93) in
  let _6 = bslice_write_u8(buf, cap, 6, 93) in
  let _7 = bslice_write_u8(buf, cap, 7, 93) in
  let _8 = bslice_write_u8(buf, cap, 8, 93) in
  let _9 = bslice_write_u8(buf, cap, 9, 93) in
  ((_0+_1+_2+_3+_4+_5+_6+_7+_8+_9) & 0) + 10;

effect(mmap)
fn svc_test_pipeline() -> int =
  let mem = std_io_mmap_rw(8192) in
  let a = arena_init(mem, 1024) in
  let h_req = mem + 1024 in
  let _sa = arena_alloc_slice(a, h_req, 64) in
  let req = slice_ptr(h_req) in
  let rlen = svc_seed_http_ok(req, 64) in

  let h_dns = mem + 1104 in
  let _sb = arena_alloc_slice(a, h_dns, 64) in
  let dns = slice_ptr(h_dns) in
  let dlen = svc_seed_dns_ok(dns, 64) in

  let wal = mem + 2048 in
  let scr = mem + 4096 in
  let bad = mem + 5120 in

  // Live reference to std/net canonical definitions
  let net_ok = (std_net_sys_accept4() == 288 && std_net_classify_err(0 - 38) != 0) ? 1 : 0 in

  // 1. Two valid chained requests persisted to WAL (seq=1, seq=2)
  let dz0 = (_sa + _sb) & 0 in
  let n1 = svc_process_request(req + dz0, rlen, 19, 7, dns, dlen, 1, 0, 1, 7, 1024, 4, wal, 512, 1, 0) in
  let t1 = std_wal_read_u64_le(wal, 512, 24) in
  let n2 = svc_process_request(req, rlen, 19, 7, dns, dlen, 1, 0, 1, 7, 1024, 4, wal + n1, 512, 2, t1) in
  let t2 = std_wal_read_u64_le(wal + n1, 512, 24) in
  let n3 = svc_process_request(req, rlen, 19, 7, dns, dlen, 1, 0, 1, 7, 1024, 4, wal + n1 + n2, 512, 3, t2) in
  let ch_ok = std_wal_verify_chain(wal, n1 + n2 + n3, 3, 1, 0, scr) in

  // 2. HTTP smuggling & framing rejections
  let r_clte = svc_process_request(req, rlen, 19, 7, dns, dlen, 1, 1, 1, 7, 1024, 4, wal + 256, 256, 4, t2) in
  let r_dup  = svc_process_request(req, rlen, 19, 7, dns, dlen, 1, 0, 2, 7, 1024, 4, wal + 256, 256, 4, t2) in
  let r_big  = svc_process_request(req, rlen, 19, 7, dns, dlen, 1, 0, 1, 4096, 1024, 4, wal + 256, 256, 4, t2) in
  let _lf    = bslice_write_u8(bad, 32, 0, 10) in
  let r_lf   = svc_process_request(bad + (_lf & 0), 1, 0, 0, dns, dlen, 1, 0, 1, 0, 1024, 4, wal + 256, 256, 4, t2) in

  // 3. JSON depth & unbalanced rejections
  let nj_len = svc_seed_nested_json(bad + 64, 32) in
  let r_nest = std_json_bslice_validate_depth(bad + 64, nj_len, 4) in
  let _ub    = bslice_write_u8(bad, 32, 16, 123) in
  let r_unb  = std_json_bslice_validate_depth(bad + 16 + (_ub & 0), 1, 4) in

  // 4. DNS truncation & forward compression pointer loop rejections
  let r_dtr  = svc_process_request(req, rlen, 19, 7, dns, 8, 1, 0, 1, 7, 1024, 4, wal + 256, 256, 4, t2) in
  let _lp0   = bslice_write_u8(dns, 64, 12, 192) in
  let _lp1   = bslice_write_u8(dns, 64, 13, 12) in
  let r_dlp  = svc_process_request(req, rlen, 19, 7, dns + ((_lp0 + _lp1) & 0), 14, 1, 0, 1, 7, 1024, 4, wal + 256, 256, 4, t2) in

  // 5. WAL sequence break (-73), prev_tag chain break (-74), and single-byte tamper (-75)
  let w_seq  = std_wal_verify_frame(wal, n1, 99, 0) in
  let w_lnk  = std_wal_verify_frame(wal + n1, n2, 2, t1 ^ 1) in
  let _tm    = bslice_write_u8(wal + n1 + n2, n3, 32, 90) in
  let w_tmp  = std_wal_verify_chain(wal + (_tm & 0), n1 + n2 + n3, 3, 1, 0, scr) in

  net_ok != 1 ? 10 :
  n1 != 39 ? 11 :
  n2 != 39 ? 12 :
  n3 != 39 ? 13 :
  ch_ok != 0 ? 14 :
  r_clte != (0 - 400) ? 20 :
  r_dup != (0 - 400) ? 21 :
  r_big != (0 - 413) ? 22 :
  r_lf != (0 - 22) ? 23 :
  r_nest == 0 ? 30 :
  r_unb == 0 ? 31 :
  r_dtr != (0 - 70) ? 40 :
  r_dlp != (0 - 73) ? 41 :
  w_seq != (0 - 73) ? 50 :
  w_lnk != (0 - 74) ? 51 :
  w_tmp != (0 - 75) ? 52 : 0;

effect(mmap, write)
fn svc_emit_status(rc:int) -> int =
  let b = std_io_mmap_rw(64) in
  let c0 = rc == 0 ? 80 : 70 in
  let c2 = rc == 0 ? 83 : 73 in
  let c3 = rc == 0 ? 83 : 76 in
  let _0 = bslice_set_u8(b, 0, 83) in
  let _1 = bslice_set_u8(b, 1, 86) in
  let _2 = bslice_set_u8(b, 2, 67) in
  let _3 = bslice_set_u8(b, 3, 61) in
  let _4 = bslice_set_u8(b, 4, c0) in
  let _5 = bslice_set_u8(b, 5, 65) in
  let _6 = bslice_set_u8(b, 6, c2) in
  let _7 = bslice_set_u8(b, 7, c3) in
  let _8 = bslice_set_u8(b, 8, 10) in
  let dz = (_0+_1+_2+_3+_4+_5+_6+_7+_8) & 0 in
  sys_write(1, b + dz, 9);

effect(mmap, write)
fn main() -> int =
  let rc = svc_test_pipeline() in
  let _w = svc_emit_status(rc) in
  rc + (_w & 0);
