// Pure-GS zero-libc ELF64 POSIX /etc/services service-name/port/protocol validator.
// Validates ASCII LF/CRLF lines, blank lines, '#' full/inline comments, >=1 entry:
//   <service-name> <port>/<proto> [aliases...] [# comment]
//   port in 1..65535, proto in {tcp, udp, sctp, dccp}, duplicate (port, proto) rejection.
//
// Region ABI (8192 i32 words = 32768 B LE):
//   s[0..511]      : input ASCII bytes (max 512 bytes)
//   s[1024..1071]  : parser state:
//     1024=err, 1025=len, 1026=entry_count, 1027=mode, 1028=saw_cr, 1029=alias_count
//     1030=name_len, 1031=port, 1032=port_len, 1033=proto_len, 1034=proto_id, 1035=comment_cnt
//     1048..1055=proto byte buffer (max 8 bytes)
//   s[2048..2111]  : packed (port * 8 + proto_id) table (max 64 entries)
//   s[7936..7943]  : (overall_ok, passed, total=44, last_fail, hdr_ok, fmt_ok, abi_ver, magic)
//   s[7944..7987]  : 44 per-check PASS(1)/FAIL(0) flags
//   MAGIC_HEX      : 0x53564353 ("SVCS") = 1398162259

fn r(s:ints, i:int) -> int = ints_get(s, i, 0);
fn w(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);

fn w_if(s:ints, cond:int, i:int, v:int) -> ints =
  cond != 0 ? w(s, i, v) : s;

fn inc(s:ints, i:int) -> ints = w(s, i, r(s, i) + 1);
fn inc_if(s:ints, cond:int, i:int) -> ints =
  cond != 0 ? inc(s, i) : s;

fn set_err(s:ints, code:int) -> ints =
  r(s, 1024) == 0 ? w(s, 1024, code) : s;

fn is_ws(c:int) -> int = (c == 32 || c == 9) ? 1 : 0;
fn is_digit(c:int) -> int = (c >= 48 && c <= 57) ? 1 : 0;
fn is_upper(c:int) -> int = (c >= 65 && c <= 90) ? 1 : 0;
fn is_lower(c:int) -> int = (c >= 97 && c <= 122) ? 1 : 0;
fn is_alnum(c:int) -> int = (is_upper(c) != 0 || is_lower(c) != 0 || is_digit(c) != 0) ? 1 : 0;
fn is_name_ch(c:int) -> int = (is_alnum(c) != 0 || c == 45 || c == 95 || c == 46) ? 1 : 0;
fn is_print(c:int) -> int = ((c >= 32 && c <= 126) || c == 9) ? 1 : 0;

fn zero_step(s:ints, i:int, base:int) -> ints = w(s, base + i, 0);
fn zero_range(s:ints, base:int, count:int) -> ints =
  iterate(zero_step, count, s, base);

fn clear_input(s:ints) -> ints = zero_range(s, 0, 512);
fn clear_state(s:ints) -> ints = zero_range(s, 1024, 32);
fn clear_tables(s:ints) -> ints = zero_range(s, 2048, 64);

fn reset_line(s:ints) -> ints =
  w(w(w(w(w(w(w(s, 1027, 0), 1028, 0), 1030, 0), 1031, 0), 1032, 0), 1033, 0), 1034, 0);

// Classify protocol in s[1048..]: 1=tcp, 2=udp, 3=sctp, 4=dccp, 0=unknown
fn proto_id_of(s:ints) -> int =
  let n = r(s, 1033) in
  let is_tcp  = (n == 3 && r(s, 1048) == 116 && r(s, 1049) == 99  && r(s, 1050) == 112) ? 1 : 0 in
  let is_udp  = (n == 3 && r(s, 1048) == 117 && r(s, 1049) == 100 && r(s, 1050) == 112) ? 1 : 0 in
  let is_sctp = (n == 4 && r(s, 1048) == 115 && r(s, 1049) == 99  && r(s, 1050) == 116 && r(s, 1051) == 112) ? 1 : 0 in
  let is_dccp = (n == 4 && r(s, 1048) == 100 && r(s, 1049) == 99  && r(s, 1050) == 99  && r(s, 1051) == 112) ? 1 : 0 in
  is_tcp != 0 ? 1 : is_udp != 0 ? 2 : is_sctp != 0 ? 3 : is_dccp != 0 ? 4 : 0;

fn store_entry(s:ints, pid:int) -> ints =
  let cnt = r(s, 1026) in
  cnt >= 64 ? set_err(s, 8) :
  w(w(s, 2048 + cnt, r(s, 1031) * 8 + pid), 1026, cnt + 1);

fn store_proto_ch(s:ints, c:int) -> ints =
  let n = r(s, 1033) in
  n >= 8 ? set_err(s, 5) :
  w(w(s, 1048 + n, c), 1033, n + 1);

fn finish_proto(s:ints, next_mode:int) -> ints =
  let pid = proto_id_of(s) in
  pid == 0 ? set_err(s, 5) :
  w(store_entry(s, pid), 1027, next_mode);

// Modes:
//   0  = start of line
//   1  = reading service-name
//   2  = ws after service-name (expect port)
//   3  = reading port digits
//   4  = reading protocol after '/'
//   5  = ws after port/proto (expect alias or '#' comment)
//   6  = reading alias
//   99 = comment line (ignore until EOL)

fn handle_mode0(s:ints, c:int) -> ints =
  is_ws(c) != 0 ? s :
  c == 35 ? inc(w(s, 1027, 99), 1035) :
  is_alnum(c) != 0 ? w(w(s, 1027, 1), 1030, 1) :
  set_err(s, 3);

fn handle_name(s:ints, c:int) -> ints =
  is_ws(c) != 0 ? w(s, 1027, 2) :
  is_name_ch(c) == 0 ? set_err(s, 3) :
  r(s, 1030) >= 32 ? set_err(s, 3) :
  inc(s, 1030);

fn handle_port(s:ints, c:int) -> ints =
  c == 47 ? ((r(s, 1032) < 1 || r(s, 1031) < 1 || r(s, 1031) > 65535) ? set_err(s, 4) : w(w(s, 1027, 4), 1033, 0)) :
  is_digit(c) == 0 ? set_err(s, 4) :
  let nv = r(s, 1031) * 10 + (c - 48) in
  (nv > 65535 || r(s, 1032) >= 5) ? set_err(s, 4) :
  w(w(s, 1031, nv), 1032, r(s, 1032) + 1);

fn handle_proto(s:ints, c:int) -> ints =
  is_ws(c) != 0 ? finish_proto(s, 5) :
  c == 35 ? finish_proto(inc(s, 1035), 99) :
  is_lower(c) != 0 ? store_proto_ch(s, c) :
  set_err(s, 5);

fn handle_after(s:ints, c:int) -> ints =
  is_ws(c) != 0 ? s :
  c == 35 ? inc(w(s, 1027, 99), 1035) :
  is_alnum(c) != 0 ? inc(w(s, 1027, 6), 1029) :
  set_err(s, 6);

fn handle_alias(s:ints, c:int) -> ints =
  is_ws(c) != 0 ? w(s, 1027, 5) :
  c == 35 ? inc(w(s, 1027, 99), 1035) :
  is_name_ch(c) != 0 ? s :
  set_err(s, 6);

fn step_dispatch(s:ints, m:int, c:int) -> ints =
  m == 99 ? s :
  m == 0  ? handle_mode0(s, c) :
  m == 1  ? handle_name(s, c) :
  m == 2  ? (is_ws(c) != 0 ? s : (is_digit(c) != 0 ? w(w(w(s, 1027, 3), 1031, c - 48), 1032, 1) : set_err(s, 4))) :
  m == 3  ? handle_port(s, c) :
  m == 4  ? handle_proto(s, c) :
  m == 5  ? handle_after(s, c) :
  m == 6  ? handle_alias(s, c) :
  s;

fn finish_line_mode(s:ints, m:int) -> ints =
  (m == 0 || m == 99 || m == 5 || m == 6) ? reset_line(s) :
  (m == 1 || m == 2 || m == 3) ? set_err(s, 4) :
  m == 4 ? (proto_id_of(s) == 0 ? set_err(s, 5) : reset_line(store_entry(s, proto_id_of(s)))) :
  set_err(s, 3);

fn finish_line(s:ints) -> ints =
  r(s, 1024) != 0 ? s : finish_line_mode(s, r(s, 1027));

fn scan_step(s:ints, pos:int, len:int) -> ints =
  r(s, 1024) != 0 ? s :
  let c = r(s, pos) in
  (r(s, 1028) != 0 && c != 10) ? set_err(s, 2) :
  c == 13 ? w(s, 1028, 1) :
  c == 10 ? finish_line(s) :
  is_print(c) == 0 ? set_err(s, 2) :
  step_dispatch(s, r(s, 1027), c);

fn dup_check_step(s:ints, p:int, cnt:int) -> ints =
  r(s, 1024) != 0 ? s :
  let i = p / 64 in
  let j = p % 64 in
  (i < j && j < cnt && r(s, 2048 + i) == r(s, 2048 + j)) ? set_err(s, 7) : s;

fn after_cr(s:ints) -> ints =
  (r(s, 1024) == 0 && r(s, 1028) != 0) ? set_err(s, 2) : s;

fn after_eof(s:ints) -> ints =
  r(s, 1024) == 0 ? finish_line(s) : s;

fn after_empty(s:ints) -> ints =
  (r(s, 1024) == 0 && r(s, 1026) == 0) ? set_err(s, 1) : s;

fn after_dup(s:ints) -> ints =
  iterate(dup_check_step, (r(s, 1024) == 0 && r(s, 1026) > 1) ? 4096 : 0, s, r(s, 1026));

fn parse_go(s:ints, len:int) -> ints =
  len <= 0 ? set_err(s, 1) :
  len > 512 ? set_err(s, 9) :
  after_dup(after_empty(after_eof(after_cr(iterate(scan_step, len, s, len)))));

fn parse_svc(s:ints, len:int) -> ints =
  parse_go(w(clear_tables(clear_state(s)), 1025, len), len);

// --- Test harness helpers ---
fn wr_res(s:ints, idx:int, ok:int) -> ints =
  let f = ok != 0 ? 1 : 0 in
  w_if(inc_if(w(s, 7944 + idx, f), f, 7937), f == 0 ? 1 : 0, 7939, idx);

fn chk_err(s:ints, idx:int, want:int) -> ints =
  wr_res(s, idx, r(s, 1024) == want ? 1 : 0);

fn chk_ok(s:ints, idx:int, want_cnt:int) -> ints =
  wr_res(s, idx, (r(s, 1024) == 0 && r(s, 1026) == want_cnt) ? 1 : 0);

fn chk_ok_al(s:ints, idx:int, want_cnt:int, want_al:int) -> ints =
  wr_res(s, idx, (r(s, 1024) == 0 && r(s, 1026) == want_cnt && r(s, 1029) == want_al) ? 1 : 0);

fn p2(s:ints, p:int, a:int, b:int) -> ints = w(w(s, p, a), p + 1, b);
fn p3(s:ints, p:int, a:int, b:int, c:int) -> ints = w(p2(s, p, a, b), p + 2, c);
fn p4(s:ints, p:int, a:int, b:int, c:int, d:int) -> ints = w(p3(s, p, a, b, c), p + 3, d);
fn p5(s:ints, p:int, a:int, b:int, c:int, d:int, e:int) -> ints = w(p4(s, p, a, b, c, d), p + 4, e);
fn p6(s:ints, p:int, a:int, b:int, c:int, d:int, e:int, f:int) -> ints = w(p5(s, p, a, b, c, d, e), p + 5, f);
fn p7(s:ints, p:int, a:int, b:int, c:int, d:int, e:int, f:int, g:int) -> ints = w(p6(s, p, a, b, c, d, e, f), p + 6, g);
fn p8(s:ints, p:int, a:int, b:int, c:int, d:int, e:int, f:int, g:int, h:int) -> ints = w(p7(s, p, a, b, c, d, e, f, g), p + 7, h);

// Common writers
// "http 80/tcp" (11)
fn wr_http_tcp(s:ints, p:int) -> ints =
  p3(p8(s, p, 104, 116, 116, 112, 32, 56, 48, 47), p + 8, 116, 99, 112);
// "http 80/udp" (11)
fn wr_http_udp(s:ints, p:int) -> ints =
  p3(p8(s, p, 104, 116, 116, 112, 32, 56, 48, 47), p + 8, 117, 100, 112);
// "a 1/tcp" (7)
fn wr_a1t(s:ints, p:int) -> ints =
  p7(s, p, 97, 32, 49, 47, 116, 99, 112);
// "b 2/udp" (7)
fn wr_b2u(s:ints, p:int) -> ints =
  p7(s, p, 98, 32, 50, 47, 117, 100, 112);
// "c 3/sctp" (8)
fn wr_c3s(s:ints, p:int) -> ints =
  p8(s, p, 99, 32, 51, 47, 115, 99, 116, 112);
// "d 4/dccp" (8)
fn wr_d4d(s:ints, p:int) -> ints =
  p8(s, p, 100, 32, 52, 47, 100, 99, 99, 112);

// --- Valid tests 0..19 ---
// 0: "http 80/tcp"
fn t00(s:ints) -> ints = chk_ok(parse_svc(wr_http_tcp(clear_input(s), 0), 11), 0, 1);
// 1: "http 80/tcp\n"
fn t01(s:ints) -> ints = chk_ok(parse_svc(w(wr_http_tcp(clear_input(s), 0), 11, 10), 12), 1, 1);
// 2: "http 80/tcp\r\n"
fn t02(s:ints) -> ints = chk_ok(parse_svc(p2(wr_http_tcp(clear_input(s), 0), 11, 13, 10), 13), 2, 1);
// 3: "http 80/udp"
fn t03(s:ints) -> ints = chk_ok(parse_svc(wr_http_udp(clear_input(s), 0), 11), 3, 1);
// 4: "c 3/sctp"
fn t04(s:ints) -> ints = chk_ok(parse_svc(wr_c3s(clear_input(s), 0), 8), 4, 1);
// 5: "d 4/dccp"
fn t05(s:ints) -> ints = chk_ok(parse_svc(wr_d4d(clear_input(s), 0), 8), 5, 1);
// 6: "http 80/tcp www" (1 alias)
fn t06(s:ints) -> ints = chk_ok_al(parse_svc(p4(wr_http_tcp(clear_input(s), 0), 11, 32, 119, 119, 119), 15), 6, 1, 1);
// 7: "http 80/tcp a b" (2 aliases)
fn t07(s:ints) -> ints = chk_ok_al(parse_svc(p4(wr_http_tcp(clear_input(s), 0), 11, 32, 97, 32, 98), 15), 7, 1, 2);
// 8: "http 80/tcp # web" (inline comment after ws)
fn t08(s:ints) -> ints = chk_ok(parse_svc(p6(wr_http_tcp(clear_input(s), 0), 11, 32, 35, 32, 119, 101, 98), 17), 8, 1);
// 9: "http 80/tcp#web" (inline comment directly after proto)
fn t09(s:ints) -> ints = chk_ok(parse_svc(p4(wr_http_tcp(clear_input(s), 0), 11, 35, 119, 101, 98), 15), 9, 1);
// 10: "http 80/tcp www # c" (alias + inline comment)
fn t10(s:ints) -> ints = chk_ok(parse_svc(p8(wr_http_tcp(clear_input(s), 0), 11, 32, 119, 119, 119, 32, 35, 32, 99), 19), 10, 1);
// 11: "# hdr\n\nhttp 80/tcp\n"
fn t11(s:ints) -> ints = chk_ok(parse_svc(w(wr_http_tcp(p7(clear_input(s), 0, 35, 32, 104, 100, 114, 10, 10), 7), 18, 10), 19), 11, 1);
// 12: same port 80 with tcp AND udp (distinct port/proto)
fn t12(s:ints) -> ints = chk_ok(parse_svc(wr_http_udp(w(wr_http_tcp(clear_input(s), 0), 11, 10), 12), 23), 12, 2);
// 13: 4 protocols across 4 lines
fn t13(s:ints) -> ints = chk_ok(parse_svc(wr_d4d(w(wr_c3s(w(wr_b2u(w(wr_a1t(clear_input(s), 0), 7, 10), 8), 15, 10), 16), 24, 10), 25), 33), 13, 4);
// 14: min port 1 "a 1/tcp"
fn t14(s:ints) -> ints = chk_ok(parse_svc(wr_a1t(clear_input(s), 0), 7), 14, 1);
// 15: max port 65535 "x 65535/udp"
fn t15(s:ints) -> ints = chk_ok(parse_svc(p3(p8(clear_input(s), 0, 120, 32, 54, 53, 53, 51, 53, 47), 8, 117, 100, 112), 11), 15, 1);
// 16: tabs as separator "a\t1/tcp\tb\n"
fn t16(s:ints) -> ints = chk_ok(parse_svc(p3(p7(clear_input(s), 0, 97, 9, 49, 47, 116, 99, 112), 7, 9, 98, 10), 10), 16, 1);
// 17: leading spaces "  a 1/tcp"
fn t17(s:ints) -> ints = chk_ok(parse_svc(wr_a1t(p2(clear_input(s), 0, 32, 32), 2), 9), 17, 1);
// 18: hyphen/underscore/dot in service name "my-s_1.0 9/tcp"
fn t18(s:ints) -> ints = chk_ok(parse_svc(p6(p8(clear_input(s), 0, 109, 121, 45, 115, 95, 49, 46, 48), 8, 32, 57, 47, 116, 99, 112), 14), 18, 1);
// 19: CRLF multi-line "a 1/tcp\r\nb 2/udp\r\n"
fn t19(s:ints) -> ints = chk_ok(parse_svc(p2(wr_b2u(p2(wr_a1t(clear_input(s), 0), 7, 13, 10), 9), 16, 13, 10), 18), 19, 2);

// --- Invalid tests 20..43 ---
// 20: empty input (err=1)
fn t20(s:ints) -> ints = chk_err(parse_svc(clear_input(s), 0), 20, 1);
// 21: blank lines only "  \n\t\n" (err=1)
fn t21(s:ints) -> ints = chk_err(parse_svc(p5(clear_input(s), 0, 32, 32, 10, 9, 10), 5), 21, 1);
// 22: comments only "# c\n" (err=1)
fn t22(s:ints) -> ints = chk_err(parse_svc(p4(clear_input(s), 0, 35, 32, 99, 10), 4), 22, 1);
// 23: NUL byte (err=2)
fn t23(s:ints) -> ints = chk_err(parse_svc(w(wr_a1t(clear_input(s), 0), 7, 0), 8), 23, 2);
// 24: control byte 0x01 (err=2)
fn t24(s:ints) -> ints = chk_err(parse_svc(w(wr_a1t(clear_input(s), 0), 7, 1), 8), 24, 2);
// 25: DEL byte 0x7F (err=2)
fn t25(s:ints) -> ints = chk_err(parse_svc(w(wr_a1t(clear_input(s), 0), 7, 127), 8), 25, 2);
// 26: bare CR "a 1/tcp\r" (err=2)
fn t26(s:ints) -> ints = chk_err(parse_svc(w(wr_a1t(clear_input(s), 0), 7, 13), 8), 26, 2);
// 27: invalid service name start "-a 1/tcp" (err=3)
fn t27(s:ints) -> ints = chk_err(parse_svc(wr_a1t(w(clear_input(s), 0, 45), 1), 8), 27, 3);
// 28: invalid char in service name "a! 1/tcp" (err=3)
fn t28(s:ints) -> ints = chk_err(parse_svc(p8(clear_input(s), 0, 97, 33, 32, 49, 47, 116, 99, 112), 8), 28, 3);
// 29: missing port/proto "http" (err=4)
fn t29(s:ints) -> ints = chk_err(parse_svc(p4(clear_input(s), 0, 104, 116, 116, 112), 4), 29, 4);
// 30: port 0 "a 0/tcp" (err=4)
fn t30(s:ints) -> ints = chk_err(parse_svc(p7(clear_input(s), 0, 97, 32, 48, 47, 116, 99, 112), 7), 30, 4);
// 31: port 65536 "a 65536/tcp" (err=4)
fn t31(s:ints) -> ints = chk_err(parse_svc(p3(p8(clear_input(s), 0, 97, 32, 54, 53, 53, 51, 54, 47), 8, 116, 99, 112), 11), 31, 4);
// 32: missing '/' separator "a 80 tcp" (err=4)
fn t32(s:ints) -> ints = chk_err(parse_svc(p8(clear_input(s), 0, 97, 32, 56, 48, 32, 116, 99, 112), 8), 32, 4);
// 33: non-digit port "a xx/tcp" (err=4)
fn t33(s:ints) -> ints = chk_err(parse_svc(p8(clear_input(s), 0, 97, 32, 120, 120, 47, 116, 99, 112), 8), 33, 4);
// 34: port only without '/proto' "a 80" (err=4)
fn t34(s:ints) -> ints = chk_err(parse_svc(p4(clear_input(s), 0, 97, 32, 56, 48), 4), 34, 4);
// 35: empty proto "a 80/" (err=5)
fn t35(s:ints) -> ints = chk_err(parse_svc(p5(clear_input(s), 0, 97, 32, 56, 48, 47), 5), 35, 5);
// 36: unknown proto "a 80/icmp" (err=5)
fn t36(s:ints) -> ints = chk_err(parse_svc(w(p8(clear_input(s), 0, 97, 32, 56, 48, 47, 105, 99, 109), 8, 112), 9), 36, 5);
// 37: unknown proto "a 80/foo" (err=5)
fn t37(s:ints) -> ints = chk_err(parse_svc(p8(clear_input(s), 0, 97, 32, 56, 48, 47, 102, 111, 111), 8), 37, 5);
// 38: uppercase proto "a 80/TCP" (err=5)
fn t38(s:ints) -> ints = chk_err(parse_svc(p8(clear_input(s), 0, 97, 32, 56, 48, 47, 84, 67, 80), 8), 38, 5);
// 39: invalid alias start "a 1/tcp -bad" (err=6)
fn t39(s:ints) -> ints = chk_err(parse_svc(p5(wr_a1t(clear_input(s), 0), 7, 32, 45, 98, 97, 100), 12), 39, 6);
// 40: invalid alias char "a 1/tcp bad!" (err=6)
fn t40(s:ints) -> ints = chk_err(parse_svc(p5(wr_a1t(clear_input(s), 0), 7, 32, 98, 97, 100, 33), 12), 40, 6);
// 41: duplicate port/proto "a 1/tcp\nb 1/tcp" (err=7)
fn t41(s:ints) -> ints = chk_err(parse_svc(w(wr_a1t(w(wr_a1t(clear_input(s), 0), 7, 10), 8), 8, 98), 15), 41, 7);
// 42: duplicate port/proto with different alias "http 80/tcp\nwww 80/tcp alt" (err=7)
fn t42(s:ints) -> ints = chk_err(parse_svc(p4(wr_http_tcp(w(wr_http_tcp(clear_input(s), 0), 11, 10), 12), 23, 32, 97, 108, 116), 27), 42, 7);
// 43: oversized input len=513 (err=9)
fn t43(s:ints) -> ints = chk_err(parse_svc(clear_input(s), 513), 43, 9);

fn run_a(s:ints) -> ints = t10(t09(t08(t07(t06(t05(t04(t03(t02(t01(t00(s)))))))))));
fn run_b(s:ints) -> ints = t21(t20(t19(t18(t17(t16(t15(t14(t13(t12(t11(s)))))))))));
fn run_c(s:ints) -> ints = t32(t31(t30(t29(t28(t27(t26(t25(t24(t23(t22(s)))))))))));
fn run_d(s:ints) -> ints = t43(t42(t41(t40(t39(t38(t37(t36(t35(t34(t33(s)))))))))));

fn finalize(s:ints) -> ints =
  let overall = r(s, 7937) == 44 ? 1 : 0 in
  w(w(w(w(w(w(s, 7936, overall), 7938, 44), 7940, 1), 7941, 1), 7942, 1), 7943, 1398162259);

fn main(s:ints) -> ints =
  finalize(run_d(run_c(run_b(run_a(w(w(w(s, 7937, 0), 7939, 999), 7936, 0))))));
