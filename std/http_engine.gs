// Canonical GS Standard Library: std/http_engine (ABI v1)
// Composable Pure-GS zero-libc byte-stream engines for:
//   - RFC 9112 HTTP/1.1 request/response framing parser
//   - RFC 6455 WebSocket frame header decoder, unmasker & encoder
//   - RFC 9113 HTTP/2 9-byte frame header decoder & encoder
// Reuses std/http, std/http1, std/websocket_frame, std/http2_frame.
// Strict single-use linear `s:ints`, zero recursion, flat `iterate(...)`.
import std/http
import std/http1
import std/websocket_frame
import std/http2_frame

fn he_rd(s:ints, i:int) -> int = ints_get(s, i, 0);
fn he_wr(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);
fn he_rb(s:ints, i:int) -> int = he_rd(s, i) & 255;

fn he_zero_step(s:ints, i:int, base:int) -> ints = he_wr(s, base + i, 0);
fn he_zero_range(s:ints, base:int, n:int) -> ints = iterate(he_zero_step, n, s, base);

fn he_get_u16_be(s:ints, off:int) -> int =
  (he_rb(s, off) << 8) | he_rb(s, off + 1);

fn he_get_u24_be(s:ints, off:int) -> int =
  (he_rb(s, off) << 16) | (he_rb(s, off + 1) << 8) | he_rb(s, off + 2);

fn he_get_u32_be_masked(s:ints, off:int) -> int =
  ((he_rb(s, off) & 127) << 24) | (he_rb(s, off + 1) << 16) | (he_rb(s, off + 2) << 8) | he_rb(s, off + 3);

fn he_put_u24_be(s:ints, dst:int, v:int) -> ints =
  he_wr(he_wr(he_wr(s, dst, (v >> 16) & 255), dst + 1, (v >> 8) & 255), dst + 2, v & 255);

fn he_put_u32_be(s:ints, dst:int, v:int) -> ints =
  let s1 = he_wr(he_wr(s, dst, (v >> 24) & 127), dst + 1, (v >> 16) & 255) in
  he_wr(he_wr(s1, dst + 2, (v >> 8) & 255), dst + 3, v & 255);

// ---------------------------------------------------------------------------
// 1. RFC 9112 HTTP/1.1 Framing Parser (state at s[1024..1047])
//   1024 ok, 1025 err (-1 syntax, -2 bad ver, -3 framing conflict, -4 bad hdr,
//                     -5 too many hdrs, -6 bad CL, -7 bad status, -8 incomplete)
//   1026 is_resp, 1027 ver_minor, 1028 status, 1029 has_host,
//   1030 has_cl, 1031 has_te_chunked, 1032 cl_val, 1033 hdr_count,
//   1034 keepalive, 1035 is_ws_upgrade, 1036 done, 1037 body_off,
//   1038 pos (cursor), 1039 line_end, 1040 colon_pos, 1041 name_kind
// ---------------------------------------------------------------------------
fn h1_fail(s:ints, code:int) -> ints =
  he_wr(he_wr(he_wr(s, 1024, 0), 1025, code), 1036, 1);

fn h1_find_byte_step(s:ints, i:int, base:int, end_p:int, needle:int, dst:int) -> ints =
  he_rd(s, dst) >= 0 ? s :
  (base + i >= end_p) ? s :
  (he_rb(s, base + i) == needle) ? he_wr(s, dst, base + i) : s;

fn h1_find_byte(s:ints, from:int, end_p:int, needle:int, dst:int) -> ints =
  iterate(h1_find_byte_step, end_p - from, he_wr(s, dst, -1), from, end_p, needle, dst);

fn h1_find_crlf_step(s:ints, i:int, from:int, end_p:int, dst:int) -> ints =
  he_rd(s, dst) >= 0 ? s :
  (from + i + 1 >= end_p) ? s :
  (he_rb(s, from + i) == 13 && he_rb(s, from + i + 1) == 10) ? he_wr(s, dst, from + i) : s;

fn h1_find_crlf(s:ints, from:int, end_p:int, dst:int) -> ints =
  (end_p - from < 2) ? he_wr(s, dst, -1) :
  iterate(h1_find_crlf_step, end_p - from - 1, he_wr(s, dst, -1), from, end_p, dst);

fn h1_match_lit_http(s:ints, off:int) -> int =
  (he_rb(s, off) == 72 && he_rb(s, off + 1) == 84 && he_rb(s, off + 2) == 84 &&
   he_rb(s, off + 3) == 80 && he_rb(s, off + 4) == 47 && he_rb(s, off + 5) == 49 &&
   he_rb(s, off + 6) == 46) ? 1 : 0;

fn h1_parse_ver(s:ints, off:int) -> int =
  (h1_match_lit_http(s, off) == 0) ? -1 :
  (he_rb(s, off + 7) == 48) ? 0 :
  (he_rb(s, off + 7) == 49) ? 1 : -1;

fn h1_is_digit(b:int) -> int = (b >= 48 && b <= 57) ? 1 : 0;

fn h1_parse_u32_step(s:ints, i:int, from:int, len:int, dst:int) -> ints =
  he_rd(s, dst) < 0 ? s :
  let b = he_rb(s, from + i) in
  h1_is_digit(b) == 0 ? he_wr(s, dst, -1) :
  let cur = he_rd(s, dst) in
  (cur > 200000000) ? he_wr(s, dst, -1) :
  he_wr(s, dst, cur * 10 + (b - 48));

fn h1_parse_u32(s:ints, from:int, to:int, dst:int) -> ints =
  (to <= from) ? he_wr(s, dst, -1) :
  iterate(h1_parse_u32_step, to - from, he_wr(s, dst, 0), from, to - from, dst);

fn h1_eq_ci_4(s:ints, off:int, a:int, b:int, c:int, d:int) -> int =
  (std_http_lower(he_rb(s, off)) == a && std_http_lower(he_rb(s, off + 1)) == b &&
   std_http_lower(he_rb(s, off + 2)) == c && std_http_lower(he_rb(s, off + 3)) == d) ? 1 : 0;

fn h1_eq_ci_chunked(s:ints, off:int, len:int) -> int =
  (len != 7) ? 0 :
  (h1_eq_ci_4(s, off, 99, 104, 117, 110) == 1 &&
   std_http_lower(he_rb(s, off + 4)) == 107 &&
   std_http_lower(he_rb(s, off + 5)) == 101 &&
   std_http_lower(he_rb(s, off + 6)) == 100) ? 1 : 0;

fn h1_eq_ci_close(s:ints, off:int, len:int) -> int =
  (len != 5) ? 0 :
  (h1_eq_ci_4(s, off, 99, 108, 111, 115) == 1 && std_http_lower(he_rb(s, off + 4)) == 101) ? 1 : 0;

fn h1_eq_ci_keepalive(s:ints, off:int, len:int) -> int =
  (len != 10) ? 0 :
  (h1_eq_ci_4(s, off, 107, 101, 101, 112) == 1 &&
   he_rb(s, off + 4) == 45 &&
   h1_eq_ci_4(s, off + 5, 97, 108, 105, 118) == 1 &&
   std_http_lower(he_rb(s, off + 9)) == 101) ? 1 : 0;

fn h1_eq_ci_ws(s:ints, off:int, len:int) -> int =
  (len != 9) ? 0 :
  (h1_eq_ci_4(s, off, 119, 101, 98, 115) == 1 &&
   h1_eq_ci_4(s, off + 4, 111, 99, 107, 101) == 1 &&
   std_http_lower(he_rb(s, off + 8)) == 116) ? 1 : 0;

// Classify header name: 1=Host, 2=Content-Length, 3=Transfer-Encoding, 4=Connection, 5=Upgrade, 0=other
fn h1_name_kind(s:ints, from:int, len:int) -> int =
  (len == 4 && h1_eq_ci_4(s, from, 104, 111, 115, 116) == 1) ? 1 :
  (len == 14 && h1_eq_ci_4(s, from, 99, 111, 110, 116) == 1 &&
   h1_eq_ci_4(s, from + 4, 101, 110, 116, 45) == 1 &&
   h1_eq_ci_4(s, from + 8, 108, 101, 110, 103) == 1 &&
   std_http_lower(he_rb(s, from + 12)) == 116 &&
   std_http_lower(he_rb(s, from + 13)) == 104) ? 2 :
  (len == 17 && h1_eq_ci_4(s, from, 116, 114, 97, 110) == 1 &&
   h1_eq_ci_4(s, from + 4, 115, 102, 101, 114) == 1 &&
   he_rb(s, from + 8) == 45 &&
   h1_eq_ci_4(s, from + 9, 101, 110, 99, 111) == 1 &&
   h1_eq_ci_4(s, from + 13, 100, 105, 110, 103) == 1) ? 3 :
  (len == 10 && h1_eq_ci_4(s, from, 99, 111, 110, 110) == 1 &&
   h1_eq_ci_4(s, from + 4, 101, 99, 116, 105) == 1 &&
   std_http_lower(he_rb(s, from + 8)) == 111 &&
   std_http_lower(he_rb(s, from + 9)) == 110) ? 4 :
  (len == 7 && h1_eq_ci_4(s, from, 117, 112, 103, 114) == 1 &&
   std_http_lower(he_rb(s, from + 4)) == 97 &&
   std_http_lower(he_rb(s, from + 5)) == 100 &&
   std_http_lower(he_rb(s, from + 6)) == 101) ? 5 : 0;

fn h1_chk_tchar_step(s:ints, i:int, from:int, dst:int) -> ints =
  std_http1_is_tchar(he_rb(s, from + i)) == 0 ? he_wr(s, dst, 0) : s;

fn h1_chk_vchar_step(s:ints, i:int, from:int, dst:int) -> ints =
  std_http1_is_header_value_char(he_rb(s, from + i)) == 0 ? he_wr(s, dst, 0) : s;

fn h1_trim_l_step(s:ints, i:int, end_p:int, dst:int) -> ints =
  let p = he_rd(s, dst) in
  (p >= end_p) ? s :
  (he_rb(s, p) == 32 || he_rb(s, p) == 9) ? he_wr(s, dst, p + 1) : s;

fn h1_trim_r_step(s:ints, i:int, start_p:int, dst:int) -> ints =
  let p = he_rd(s, dst) in
  (p <= start_p) ? s :
  (he_rb(s, p - 1) == 32 || he_rb(s, p - 1) == 9) ? he_wr(s, dst, p - 1) : s;

fn h1_apply_cl_done(s:ints, end_p:int) -> ints =
  let v = he_rd(s, 1042) in
  v < 0 ? h1_fail(s, -6) :
  let dup = he_rd(s, 1030) in
  (dup == 1 && he_rd(s, 1032) != v) ? h1_fail(s, -6) :
  (std_http1_framing_conflict(1, 1, he_rd(s, 1031), he_rd(s, 1031)) == 1) ? h1_fail(s, -3) :
  he_wr(he_wr(he_wr(s, 1030, 1), 1032, v), 1038, end_p + 2);

fn h1_apply_hdr(s:ints, kind:int, vs:int, ve:int, le:int) -> ints =
  let vlen = ve - vs in
  (kind == 1) ?
    (vlen == 0 ? h1_fail(s, -4) : he_wr(he_wr(s, 1029, 1), 1038, le + 2)) :
  (kind == 2) ?
    h1_apply_cl_done(h1_parse_u32(s, vs, ve, 1042), le) :
  (kind == 3) ?
    (h1_eq_ci_chunked(s, vs, vlen) == 0 ? h1_fail(s, -4) :
     std_http1_framing_conflict(he_rd(s, 1030), he_rd(s, 1030), 1, 1) == 1 ? h1_fail(s, -3) :
     he_wr(he_wr(s, 1031, 1), 1038, le + 2)) :
  (kind == 4) ?
    (h1_eq_ci_close(s, vs, vlen) == 1 ? he_wr(he_wr(s, 1034, 0), 1038, le + 2) :
     h1_eq_ci_keepalive(s, vs, vlen) == 1 ? he_wr(he_wr(s, 1034, 1), 1038, le + 2) :
     he_wr(s, 1038, le + 2)) :
  (kind == 5) ?
    (h1_eq_ci_ws(s, vs, vlen) == 1 ? he_wr(he_wr(s, 1035, 1), 1038, le + 2) :
     he_wr(s, 1038, le + 2)) :
  he_wr(s, 1038, le + 2);

fn h1_hdr_after_val(s:ints, kind:int, vs:int, ve:int, le:int) -> ints =
  he_rd(s, 1043) == 0 ? h1_fail(s, -4) :
  h1_apply_hdr(s, kind, vs, ve, le);

fn h1_hdr_after_trim(s:ints, kind:int, le:int) -> ints =
  let vs = he_rd(s, 1044) in
  let ve = he_rd(s, 1045) in
  let vlen = ve - vs in
  let s1 = (vlen > 0) ? iterate(h1_chk_vchar_step, vlen, he_wr(s, 1043, 1), vs, 1043) : he_wr(s, 1043, 1) in
  h1_hdr_after_val(s1, kind, vs, ve, le);

fn h1_hdr_after_name(s:ints, ls:int, col:int, le:int, nlen:int) -> ints =
  he_rd(s, 1043) == 0 ? h1_fail(s, -4) :
  let kind = h1_name_kind(s, ls, nlen) in
  let s1 = iterate(h1_trim_l_step, le - (col + 1), he_wr(s, 1044, col + 1), le, 1044) in
  let vs = he_rd(s1, 1044) in
  let s2 = iterate(h1_trim_r_step, le - vs, he_wr(s1, 1045, le), vs, 1045) in
  h1_hdr_after_trim(s2, kind, le);

fn h1_hdr_after_col(s:ints, ls:int, le:int) -> ints =
  let col = he_rd(s, 1040) in
  (col <= ls) ? h1_fail(s, -4) :
  let nlen = col - ls in
  let s1 = iterate(h1_chk_tchar_step, nlen, he_wr(s, 1043, 1), ls, 1043) in
  h1_hdr_after_name(s1, ls, col, le, nlen);

fn h1_hdr_after_crlf(s:ints, ls:int) -> ints =
  let le = he_rd(s, 1039) in
  (le < 0) ? h1_fail(s, -8) :
  (le == ls) ?
    he_wr(he_wr(he_wr(s, 1024, 1), 1036, 1), 1037, le + 2) :
  (he_rd(s, 1033) >= std_http1_max_headers()) ? h1_fail(s, -5) :
  let s1 = he_wr(s, 1033, he_rd(s, 1033) + 1) in
  h1_hdr_after_col(h1_find_byte(s1, ls, le, 58, 1040), ls, le);

fn h1_hdr_step(s:ints, i:int, end_p:int) -> ints =
  he_rd(s, 1036) != 0 ? s :
  let ls = he_rd(s, 1038) in
  h1_hdr_after_crlf(h1_find_crlf(s, ls, end_p, 1039), ls);

fn h1_parse_resp_start(s:ints, ls:int, le:int, end_p:int) -> ints =
  let l_len = le - ls in
  (l_len < 12) ? h1_fail(s, -1) :
  let vm = h1_parse_ver(s, ls) in
  (vm < 0) ? h1_fail(s, -2) :
  (he_rb(s, ls + 8) != 32) ? h1_fail(s, -1) :
  let d1 = he_rb(s, ls + 9) in
  let d2 = he_rb(s, ls + 10) in
  let d3 = he_rb(s, ls + 11) in
  (h1_is_digit(d1) == 0 || h1_is_digit(d2) == 0 || h1_is_digit(d3) == 0) ? h1_fail(s, -7) :
  let st = (d1 - 48) * 100 + (d2 - 48) * 10 + (d3 - 48) in
  (std_http1_status_valid(st) == 0) ? h1_fail(s, -7) :
  let s1 = he_wr(he_wr(he_wr(he_wr(he_wr(s, 1026, 1), 1027, vm), 1028, st), 1034, std_http1_is_keepalive(vm, 0)), 1038, le + 2) in
  iterate(h1_hdr_step, std_http1_max_headers() + 2, s1, end_p);

fn h1_req_after_sp2(s:ints, ls:int, sp1:int, le:int, end_p:int) -> ints =
  let sp2 = he_rd(s, 1041) in
  (sp2 <= sp1 + 1 || le - (sp2 + 1) != 8) ? h1_fail(s, -1) :
  let vm = h1_parse_ver(s, sp2 + 1) in
  (vm < 0) ? h1_fail(s, -2) :
  let s1 = he_wr(he_wr(he_wr(he_wr(s, 1026, 0), 1027, vm), 1034, std_http1_is_keepalive(vm, 0)), 1038, le + 2) in
  iterate(h1_hdr_step, std_http1_max_headers() + 2, s1, end_p);

fn h1_req_after_meth(s:ints, ls:int, sp1:int, le:int, end_p:int) -> ints =
  he_rd(s, 1043) == 0 ? h1_fail(s, -1) :
  h1_req_after_sp2(h1_find_byte(s, sp1 + 1, le, 32, 1041), ls, sp1, le, end_p);

fn h1_req_after_sp1(s:ints, ls:int, le:int, end_p:int) -> ints =
  let sp1 = he_rd(s, 1040) in
  (sp1 <= ls) ? h1_fail(s, -1) :
  let s1 = iterate(h1_chk_tchar_step, sp1 - ls, he_wr(s, 1043, 1), ls, 1043) in
  h1_req_after_meth(s1, ls, sp1, le, end_p);

fn h1_after_start_crlf(s:ints, base:int, end_p:int) -> ints =
  let le = he_rd(s, 1039) in
  (le < 0) ? h1_fail(s, -8) :
  (le - base >= 5 && h1_match_lit_http(s, base) == 1) ?
    h1_parse_resp_start(s, base, le, end_p) :
  h1_req_after_sp1(h1_find_byte(s, base, le, 32, 1040), base, le, end_p);

fn http1_parse(s:ints, base:int, len:int) -> ints =
  let s0 = he_zero_range(s, 1024, 24) in
  (len <= 0) ? h1_fail(s0, -8) :
  h1_after_start_crlf(h1_find_crlf(s0, base, base + len, 1039), base, base + len);

// ---------------------------------------------------------------------------
// 2. RFC 6455 WebSocket Frame Codec (state at s[1056..1071])
//   1056 ok, 1057 err (-1 trunc, -2 bad rsv/op, -3 ctrl len>125/frag, -4 bad 64b)
//   1058 fin, 1059 rsv, 1060 opcode, 1061 masked, 1062 payload_len,
//   1063 hdr_len, 1064 total_len, 1065..1068 mask key bytes
// ---------------------------------------------------------------------------
fn ws_fail(s:ints, code:int) -> ints =
  he_wr(he_wr(s, 1056, 0), 1057, code);

fn ws_unmask_step(s:ints, i:int, src:int, dst:int) -> ints =
  let k = he_rb(s, 1065 + (i & 3)) in
  he_wr(s, dst + i, he_rb(s, src + i) ^ k);

fn ws_finish_dec(s:ints, base:int, len:int, fin:int, rsv:int, op:int, masked:int,
                 plen:int, plen_off:int, out_dst:int) -> ints =
  let hdr_len = plen_off + (masked == 1 ? 4 : 0) in
  let total = hdr_len + plen in
  let v = wsf_validate_header(fin, rsv, op, masked, plen, masked == 1, 65535) in
  (v != 0) ? ws_fail(s, v) :
  (len < total) ? ws_fail(s, -1) :
  let m0 = masked == 1 ? he_rb(s, base + plen_off) : 0 in
  let m1 = masked == 1 ? he_rb(s, base + plen_off + 1) : 0 in
  let m2 = masked == 1 ? he_rb(s, base + plen_off + 2) : 0 in
  let m3 = masked == 1 ? he_rb(s, base + plen_off + 3) : 0 in
  let s1 = he_wr(he_wr(he_wr(he_wr(he_wr(he_wr(he_wr(he_wr(he_wr(s,
    1056, 1), 1057, 0), 1058, fin), 1059, rsv), 1060, op),
    1061, masked), 1062, plen), 1063, hdr_len), 1064, total) in
  let s2 = he_wr(he_wr(he_wr(he_wr(s1, 1065, m0), 1066, m1), 1067, m2), 1068, m3) in
  (plen > 0 && out_dst >= 0) ?
    iterate(ws_unmask_step, plen, s2, base + hdr_len, out_dst) : s2;

fn ws_decode_frame(s:ints, base:int, len:int, out_dst:int) -> ints =
  let s0 = he_zero_range(s, 1056, 16) in
  (len < 2) ? ws_fail(s0, -1) :
  let b0 = he_rb(s0, base) in
  let b1 = he_rb(s0, base + 1) in
  let fin = (b0 >> 7) & 1 in
  let rsv = (b0 >> 4) & 7 in
  let op = b0 & 15 in
  let masked = (b1 >> 7) & 1 in
  let len7 = b1 & 127 in
  (len7 <= 125) ?
    ws_finish_dec(s0, base, len, fin, rsv, op, masked, len7, 2, out_dst) :
  (len7 == 126) ?
    (len < 4 ? ws_fail(s0, -1) :
     ws_finish_dec(s0, base, len, fin, rsv, op, masked, he_get_u16_be(s0, base + 2), 4, out_dst)) :
  ws_fail(s0, -4);

fn ws_encode_copy(s:ints, i:int, src:int, dst:int) -> ints =
  he_wr(s, dst + i, he_rb(s, src + i));

fn ws_enc_small(s:ints, b0:int, src:int, plen:int, dst:int) -> ints =
  let s1 = he_wr(he_wr(s, dst, b0), dst + 1, plen) in
  let s2 = (plen > 0) ? iterate(ws_encode_copy, plen, s1, src, dst + 2) : s1 in
  he_wr(he_wr(s2, 1056, 1), 1064, plen + 2);

fn ws_enc_ext16(s:ints, b0:int, src:int, plen:int, dst:int) -> ints =
  let s1 = he_wr(he_wr(he_wr(he_wr(s, dst, b0), dst + 1, 126), dst + 2, (plen >> 8) & 255), dst + 3, plen & 255) in
  let s2 = iterate(ws_encode_copy, plen, s1, src, dst + 4) in
  he_wr(he_wr(s2, 1056, 1), 1064, plen + 4);

fn ws_encode_frame(s:ints, fin:int, op:int, src:int, plen:int, dst:int) -> ints =
  let b0 = ((fin & 1) << 7) | (op & 15) in
  (plen < 0 || plen > 65535) ? ws_fail(s, -3) :
  (wsf_validate_header(fin, 0, op, 0, plen, false, 65535) != 0) ? ws_fail(s, -2) :
  (plen <= 125) ? ws_enc_small(s, b0, src, plen, dst) :
  ws_enc_ext16(s, b0, src, plen, dst);

// ---------------------------------------------------------------------------
// 3. RFC 9113 HTTP/2 9-Byte Frame Header Codec (state at s[1080..1091])
//   1080 ok, 1081 err, 1082 length, 1083 ftype, 1084 flags,
//   1085 stream_id, 1086 rbit
// ---------------------------------------------------------------------------
fn h2_decode_header(s:ints, base:int, len:int, max_frame:int) -> ints =
  let s0 = he_zero_range(s, 1080, 12) in
  (len < h2f_header_len()) ?
    he_wr(he_wr(s0, 1080, 0), 1081, -1) :
  let flen = he_get_u24_be(s0, base) in
  let ftype = he_rb(s0, base + 3) in
  let flags = he_rb(s0, base + 4) in
  let rbit = (he_rb(s0, base + 5) >> 7) & 1 in
  let sid = he_get_u32_be_masked(s0, base + 5) in
  let v = h2f_validate_header(flen, ftype, flags, sid, max_frame) in
  (rbit != 0) ? he_wr(he_wr(s0, 1080, 0), 1081, -6) :
  (v != 0) ? he_wr(he_wr(s0, 1080, 0), 1081, v) :
  he_wr(he_wr(he_wr(he_wr(he_wr(he_wr(he_wr(s0,
    1080, 1), 1081, 0), 1082, flen), 1083, ftype), 1084, flags), 1085, sid), 1086, rbit);

fn h2_encode_header(s:ints, dst:int, flen:int, ftype:int, flags:int, sid:int, max_frame:int) -> ints =
  let v = h2f_validate_header(flen, ftype, flags, sid, max_frame) in
  (v != 0) ? he_wr(he_wr(s, 1080, 0), 1081, v) :
  let s1 = he_put_u24_be(s, dst, flen) in
  let s2 = he_wr(he_wr(s1, dst + 3, ftype & 255), dst + 4, flags & 255) in
  he_wr(he_wr(he_put_u32_be(s2, dst + 5, sid), 1080, 1), 1081, 0);
