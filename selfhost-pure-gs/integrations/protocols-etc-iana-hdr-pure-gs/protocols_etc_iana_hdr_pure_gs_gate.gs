// Pure-GS zero-libc ELF64 POSIX /etc/protocols IANA protocol table validator.
// Validates ASCII LF/CRLF lines, blank lines, '#' full/inline comments, >=1 entry:
//   <name> <number> [aliases...] [# comment]
//   number in 0..255, duplicate number and duplicate name rejection.
//
// Region ABI (8192 i32 words = 32768 B LE):
//   s[0..511]      : input ASCII bytes (max 512 bytes)
//   s[1024..1055]  : parser state:
//     1024=err, 1025=len, 1026=entry_count, 1027=mode, 1028=saw_cr, 1029=alias_count
//     1030=name_len, 1031=num, 1032=num_len, 1033=h1, 1034=h2, 1035=h3, 1036=comment_cnt
//   s[2048..2303]  : protocol number seen bitmap (0..255)
//   s[2304..2367]  : name hash1 table (max 64 entries, mod 1000000007)
//   s[2368..2431]  : name hash2 table (max 64 entries, mod 998244353)
//   s[2432..2495]  : name hash3 table (max 64 entries, mod 1000000009)
//   s[2496..2559]  : name length table (max 64 entries)
//   s[7936..7943]  : (overall_ok, passed, total=44, last_fail, hdr_ok, fmt_ok, abi_ver, magic)
//   s[7944..7987]  : 44 per-check PASS(1)/FAIL(0) flags
//   MAGIC_HEX      : 0x50524F54 ("PROT") = 1347571540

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
fn clear_tables(s:ints) -> ints = zero_range(s, 2048, 512);

fn reset_line(s:ints) -> ints =
  w(w(w(w(w(w(w(w(s, 1027, 0), 1028, 0), 1030, 0), 1031, 0), 1032, 0), 1033, 0), 1034, 0), 1035, 0);

fn add_name_hash(s:ints, c:int) -> ints =
  w(w(w(w(s,
    1033, (r(s, 1033) * 131 + c) % 1000000007),
    1034, (r(s, 1034) * 137 + c) % 998244353),
    1035, (r(s, 1035) * 149 + c) % 1000000009),
    1030, r(s, 1030) + 1);

fn store_entry(s:ints, next_mode:int) -> ints =
  let num = r(s, 1031) in
  let cnt = r(s, 1026) in
  (r(s, 1032) < 1 || num > 255) ? set_err(s, 4) :
  r(s, 2048 + num) != 0 ? set_err(s, 6) :
  cnt >= 64 ? set_err(s, 8) :
  w(w(w(w(w(w(w(s,
    2048 + num, 1),
    2304 + cnt, r(s, 1033)),
    2368 + cnt, r(s, 1034)),
    2432 + cnt, r(s, 1035)),
    2496 + cnt, r(s, 1030)),
    1026, cnt + 1),
    1027, next_mode);

// Modes:
//   0  = start of line
//   1  = reading protocol name
//   2  = ws after name (expect number)
//   3  = reading number digits (0..255)
//   4  = ws after number (expect alias or '#' comment)
//   5  = reading alias
//   99 = comment line

fn handle_mode0(s:ints, c:int) -> ints =
  is_ws(c) != 0 ? s :
  c == 35 ? inc(w(s, 1027, 99), 1036) :
  is_alnum(c) != 0 ? add_name_hash(w(w(w(w(w(s, 1027, 1), 1030, 0), 1033, 0), 1034, 0), 1035, 0), c) :
  set_err(s, 3);

fn handle_name(s:ints, c:int) -> ints =
  is_ws(c) != 0 ? w(s, 1027, 2) :
  is_name_ch(c) == 0 ? set_err(s, 3) :
  r(s, 1030) >= 32 ? set_err(s, 3) :
  add_name_hash(s, c);

fn handle_num(s:ints, c:int) -> ints =
  is_ws(c) != 0 ? store_entry(s, 4) :
  c == 35 ? store_entry(inc(s, 1036), 99) :
  is_digit(c) == 0 ? set_err(s, 4) :
  let nv = r(s, 1031) * 10 + (c - 48) in
  (nv > 255 || r(s, 1032) >= 3) ? set_err(s, 4) :
  w(w(s, 1031, nv), 1032, r(s, 1032) + 1);

fn handle_after(s:ints, c:int) -> ints =
  is_ws(c) != 0 ? s :
  c == 35 ? inc(w(s, 1027, 99), 1036) :
  is_alnum(c) != 0 ? inc(w(s, 1027, 5), 1029) :
  set_err(s, 5);

fn handle_alias(s:ints, c:int) -> ints =
  is_ws(c) != 0 ? w(s, 1027, 4) :
  c == 35 ? inc(w(s, 1027, 99), 1036) :
  is_name_ch(c) != 0 ? s :
  set_err(s, 5);

fn step_dispatch(s:ints, m:int, c:int) -> ints =
  m == 99 ? s :
  m == 0  ? handle_mode0(s, c) :
  m == 1  ? handle_name(s, c) :
  m == 2  ? (is_ws(c) != 0 ? s : (is_digit(c) != 0 ? w(w(w(s, 1027, 3), 1031, c - 48), 1032, 1) : set_err(s, 4))) :
  m == 3  ? handle_num(s, c) :
  m == 4  ? handle_after(s, c) :
  m == 5  ? handle_alias(s, c) :
  s;

fn finish_line_mode(s:ints, m:int) -> ints =
  (m == 0 || m == 99 || m == 4 || m == 5) ? reset_line(s) :
  (m == 1 || m == 2) ? set_err(s, 4) :
  m == 3 ? reset_line(store_entry(s, 0)) :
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

fn dup_name_pair(s:ints, i:int, j:int) -> ints =
  let same = (r(s, 2496 + i) == r(s, 2496 + j) &&
              r(s, 2304 + i) == r(s, 2304 + j) &&
              r(s, 2368 + i) == r(s, 2368 + j) &&
              r(s, 2432 + i) == r(s, 2432 + j)) ? 1 : 0 in
  same != 0 ? set_err(s, 7) : s;

fn dup_name_step(s:ints, p:int, cnt:int) -> ints =
  r(s, 1024) != 0 ? s :
  let i = p / 64 in
  let j = p % 64 in
  (i < j && j < cnt) ? dup_name_pair(s, i, j) : s;

fn after_cr(s:ints) -> ints =
  (r(s, 1024) == 0 && r(s, 1028) != 0) ? set_err(s, 2) : s;

fn after_eof(s:ints) -> ints =
  r(s, 1024) == 0 ? finish_line(s) : s;

fn after_empty(s:ints) -> ints =
  (r(s, 1024) == 0 && r(s, 1026) == 0) ? set_err(s, 1) : s;

fn after_dup(s:ints) -> ints =
  iterate(dup_name_step, (r(s, 1024) == 0 && r(s, 1026) > 1) ? 4096 : 0, s, r(s, 1026));

fn parse_go(s:ints, len:int) -> ints =
  len <= 0 ? set_err(s, 1) :
  len > 512 ? set_err(s, 8) :
  after_dup(after_empty(after_eof(after_cr(iterate(scan_step, len, s, len)))));

fn parse_proto(s:ints, len:int) -> ints =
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
// "ip 0" (4)
fn wr_ip0(s:ints, p:int) -> ints = p4(s, p, 105, 112, 32, 48);
// "tcp 6" (5)
fn wr_tcp6(s:ints, p:int) -> ints = p5(s, p, 116, 99, 112, 32, 54);
// "udp 17" (6)
fn wr_udp17(s:ints, p:int) -> ints = p6(s, p, 117, 100, 112, 32, 49, 55);
// "icmp 1" (6)
fn wr_icmp1(s:ints, p:int) -> ints = p6(s, p, 105, 99, 109, 112, 32, 49);

// --- Valid tests 0..19 ---
// 0: "ip 0"
fn t00(s:ints) -> ints = chk_ok(parse_proto(wr_ip0(clear_input(s), 0), 4), 0, 1);
// 1: "ip 0\n"
fn t01(s:ints) -> ints = chk_ok(parse_proto(w(wr_ip0(clear_input(s), 0), 4, 10), 5), 1, 1);
// 2: "ip 0\r\n"
fn t02(s:ints) -> ints = chk_ok(parse_proto(p2(wr_ip0(clear_input(s), 0), 4, 13, 10), 6), 2, 1);
// 3: "tcp 6"
fn t03(s:ints) -> ints = chk_ok(parse_proto(wr_tcp6(clear_input(s), 0), 5), 3, 1);
// 4: "udp 17"
fn t04(s:ints) -> ints = chk_ok(parse_proto(wr_udp17(clear_input(s), 0), 6), 4, 1);
// 5: "res 255" (max number 255)
fn t05(s:ints) -> ints = chk_ok(parse_proto(p7(clear_input(s), 0, 114, 101, 115, 32, 50, 53, 53), 7), 5, 1);
// 6: "ip 0 IP" (1 alias)
fn t06(s:ints) -> ints = chk_ok_al(parse_proto(p3(wr_ip0(clear_input(s), 0), 4, 32, 73, 80), 7), 6, 1, 1);
// 7: "tcp 6 TCP t1" (2 aliases)
fn t07(s:ints) -> ints = chk_ok_al(parse_proto(p7(wr_tcp6(clear_input(s), 0), 5, 32, 84, 67, 80, 32, 116, 49), 12), 7, 1, 2);
// 8: "tcp 6 # c" (inline comment after ws)
fn t08(s:ints) -> ints = chk_ok(parse_proto(p4(wr_tcp6(clear_input(s), 0), 5, 32, 35, 32, 99), 9), 8, 1);
// 9: "tcp 6#c" (inline comment directly after number)
fn t09(s:ints) -> ints = chk_ok(parse_proto(p2(wr_tcp6(clear_input(s), 0), 5, 35, 99), 7), 9, 1);
// 10: "tcp 6 TCP # c" (alias + inline comment)
fn t10(s:ints) -> ints = chk_ok(parse_proto(p8(wr_tcp6(clear_input(s), 0), 5, 32, 84, 67, 80, 32, 35, 32, 99), 13), 10, 1);
// 11: "# h\n\nip 0\n"
fn t11(s:ints) -> ints = chk_ok(parse_proto(w(wr_ip0(p5(clear_input(s), 0, 35, 32, 104, 10, 10), 5), 9, 10), 10), 11, 1);
// 12: multi-line LF (ip 0, icmp 1, tcp 6, udp 17)
fn t12(s:ints) -> ints = chk_ok(parse_proto(wr_udp17(w(wr_tcp6(w(wr_icmp1(w(wr_ip0(clear_input(s), 0), 4, 10), 5), 11, 10), 12), 17, 10), 18), 24), 12, 4);
// 13: multi-line CRLF
fn t13(s:ints) -> ints = chk_ok(parse_proto(p2(wr_tcp6(p2(wr_ip0(clear_input(s), 0), 4, 13, 10), 6), 11, 13, 10), 13), 13, 2);
// 14: tabs "ip\t0\tIP\n"
fn t14(s:ints) -> ints = chk_ok(parse_proto(p8(clear_input(s), 0, 105, 112, 9, 48, 9, 73, 80, 10), 8), 14, 1);
// 15: leading spaces "  ip 0"
fn t15(s:ints) -> ints = chk_ok(parse_proto(wr_ip0(p2(clear_input(s), 0, 32, 32), 2), 6), 15, 1);
// 16: hyphen/underscore/dot in name "my-p_1.0 99"
fn t16(s:ints) -> ints = chk_ok(parse_proto(p3(p8(clear_input(s), 0, 109, 121, 45, 112, 95, 49, 46, 48), 8, 32, 57, 57), 11), 16, 1);
// 17: trailing spaces "ip 0   "
fn t17(s:ints) -> ints = chk_ok(parse_proto(p3(wr_ip0(clear_input(s), 0), 4, 32, 32, 32), 7), 17, 1);
// 18: digit-starting name "3pc 34"
fn t18(s:ints) -> ints = chk_ok(parse_proto(p6(clear_input(s), 0, 51, 112, 99, 32, 51, 52), 6), 18, 1);
// 19: alias with hyphen/dot "ip 0 a-b.c"
fn t19(s:ints) -> ints = chk_ok(parse_proto(p6(wr_ip0(clear_input(s), 0), 4, 32, 97, 45, 98, 46, 99), 10), 19, 1);

// --- Invalid tests 20..43 ---
// 20: empty input (err=1)
fn t20(s:ints) -> ints = chk_err(parse_proto(clear_input(s), 0), 20, 1);
// 21: blank lines only "  \n\t\n" (err=1)
fn t21(s:ints) -> ints = chk_err(parse_proto(p5(clear_input(s), 0, 32, 32, 10, 9, 10), 5), 21, 1);
// 22: comments only "# c\n" (err=1)
fn t22(s:ints) -> ints = chk_err(parse_proto(p4(clear_input(s), 0, 35, 32, 99, 10), 4), 22, 1);
// 23: NUL byte (err=2)
fn t23(s:ints) -> ints = chk_err(parse_proto(w(wr_ip0(clear_input(s), 0), 4, 0), 5), 23, 2);
// 24: control byte 0x01 (err=2)
fn t24(s:ints) -> ints = chk_err(parse_proto(w(wr_ip0(clear_input(s), 0), 4, 1), 5), 24, 2);
// 25: DEL byte 0x7F (err=2)
fn t25(s:ints) -> ints = chk_err(parse_proto(w(wr_ip0(clear_input(s), 0), 4, 127), 5), 25, 2);
// 26: bare CR "ip 0\r" (err=2)
fn t26(s:ints) -> ints = chk_err(parse_proto(w(wr_ip0(clear_input(s), 0), 4, 13), 5), 26, 2);
// 27: invalid name start "-ip 0" (err=3)
fn t27(s:ints) -> ints = chk_err(parse_proto(wr_ip0(w(clear_input(s), 0, 45), 1), 5), 27, 3);
// 28: invalid char in name "ip! 0" (err=3)
fn t28(s:ints) -> ints = chk_err(parse_proto(p5(clear_input(s), 0, 105, 112, 33, 32, 48), 5), 28, 3);
// 29: missing number "ip" (err=4)
fn t29(s:ints) -> ints = chk_err(parse_proto(p2(clear_input(s), 0, 105, 112), 2), 29, 4);
// 30: missing number with trailing space "ip   " (err=4)
fn t30(s:ints) -> ints = chk_err(parse_proto(p5(clear_input(s), 0, 105, 112, 32, 32, 32), 5), 30, 4);
// 31: non-digit number "ip abc" (err=4)
fn t31(s:ints) -> ints = chk_err(parse_proto(p6(clear_input(s), 0, 105, 112, 32, 97, 98, 99), 6), 31, 4);
// 32: number 256 out of range "ip 256" (err=4)
fn t32(s:ints) -> ints = chk_err(parse_proto(p6(clear_input(s), 0, 105, 112, 32, 50, 53, 54), 6), 32, 4);
// 33: number 999 out of range "ip 999" (err=4)
fn t33(s:ints) -> ints = chk_err(parse_proto(p6(clear_input(s), 0, 105, 112, 32, 57, 57, 57), 6), 33, 4);
// 34: negative number "ip -1" (err=4)
fn t34(s:ints) -> ints = chk_err(parse_proto(p5(clear_input(s), 0, 105, 112, 32, 45, 49), 5), 34, 4);
// 35: 4-digit number "ip 1000" (err=4)
fn t35(s:ints) -> ints = chk_err(parse_proto(p7(clear_input(s), 0, 105, 112, 32, 49, 48, 48, 48), 7), 35, 4);
// 36: invalid alias start "ip 0 -bad" (err=5)
fn t36(s:ints) -> ints = chk_err(parse_proto(p5(wr_ip0(clear_input(s), 0), 4, 32, 45, 98, 97, 100), 9), 36, 5);
// 37: invalid alias char "ip 0 bad!" (err=5)
fn t37(s:ints) -> ints = chk_err(parse_proto(p5(wr_ip0(clear_input(s), 0), 4, 32, 98, 97, 100, 33), 9), 37, 5);
// 38: duplicate number "ip 0\nalt 0" (err=6)
fn t38(s:ints) -> ints = chk_err(parse_proto(p5(w(wr_ip0(clear_input(s), 0), 4, 10), 5, 97, 108, 116, 32, 48), 10), 38, 6);
// 39: duplicate number 6 "tcp 6\nalt 6\n" (err=6)
fn t39(s:ints) -> ints = chk_err(parse_proto(p6(w(wr_tcp6(clear_input(s), 0), 5, 10), 6, 97, 108, 116, 32, 54, 10), 12), 39, 6);
// 40: duplicate name "ip 0\nip 1" (err=7)
fn t40(s:ints) -> ints = chk_err(parse_proto(p4(w(wr_ip0(clear_input(s), 0), 4, 10), 5, 105, 112, 32, 49), 9), 40, 7);
// 41: duplicate name "tcp 6\ntcp 17\n" (err=7)
fn t41(s:ints) -> ints = chk_err(parse_proto(p7(w(wr_tcp6(clear_input(s), 0), 5, 10), 6, 116, 99, 112, 32, 49, 55, 10), 13), 41, 7);
// 42: trailing junk after number "ip 0/foo" (err=4)
fn t42(s:ints) -> ints = chk_err(parse_proto(p4(wr_ip0(clear_input(s), 0), 4, 47, 102, 111, 111), 8), 42, 4);
// 43: oversized input len=513 (err=8)
fn t43(s:ints) -> ints = chk_err(parse_proto(clear_input(s), 513), 43, 8);

fn run_a(s:ints) -> ints = t10(t09(t08(t07(t06(t05(t04(t03(t02(t01(t00(s)))))))))));
fn run_b(s:ints) -> ints = t21(t20(t19(t18(t17(t16(t15(t14(t13(t12(t11(s)))))))))));
fn run_c(s:ints) -> ints = t32(t31(t30(t29(t28(t27(t26(t25(t24(t23(t22(s)))))))))));
fn run_d(s:ints) -> ints = t43(t42(t41(t40(t39(t38(t37(t36(t35(t34(t33(s)))))))))));

fn finalize(s:ints) -> ints =
  let overall = r(s, 7937) == 44 ? 1 : 0 in
  w(w(w(w(w(w(s, 7936, overall), 7938, 44), 7940, 1), 7941, 1), 7942, 1), 7943, 1347571540);

fn main(s:ints) -> ints =
  finalize(run_d(run_c(run_b(run_a(w(w(w(s, 7937, 0), 7939, 999), 7936, 0))))));
