// proftpd_conf_hdr_pure_gs_gate.gs
// Pure-GS zero-libc static ELF64 validator for ProFTPD /etc/proftpd/proftpd.conf
// Magic: 0x50465450 ("PFTP") = 1346786384
// Geometry: 8192 x int32 LE (32768 B)

fn rd(s: ints, idx: int) -> int = ints_get(s, idx, 0);
fn wr(s: ints, idx: int, v: int) -> ints = ints_set(s, idx, v);

fn is_ws(b: int) -> int = ((b == 32) || (b == 9)) ? 1 : 0;
fn is_ctrl_bad(b: int) -> int = ((b < 32 && b != 9 && b != 10 && b != 13) || b == 127) ? 1 : 0;
fn is_alpha(b: int) -> int = ((b >= 65 && b <= 90) || (b >= 97 && b <= 122)) ? 1 : 0;
fn is_digit(b: int) -> int = (b >= 48 && b <= 57) ? 1 : 0;
fn is_oct(b: int) -> int = (b >= 48 && b <= 55) ? 1 : 0;
fn is_ident_ch(b: int) -> int = (is_alpha(b) == 1 || is_digit(b) == 1 || b == 95 || b == 46 || b == 45) ? 1 : 0;
fn is_key_ch(b: int) -> int = (is_alpha(b) == 1 || is_digit(b) == 1) ? 1 : 0;

fn m2(s: ints, o: int, a: int, b: int) -> int =
    (rd(s, o) == a && rd(s, o + 1) == b) ? 1 : 0;
fn m3(s: ints, o: int, a: int, b: int, c: int) -> int =
    (m2(s, o, a, b) == 1 && rd(s, o + 2) == c) ? 1 : 0;
fn m4(s: ints, o: int, a: int, b: int, c: int, d: int) -> int =
    (m2(s, o, a, b) == 1 && m2(s, o + 2, c, d) == 1) ? 1 : 0;
fn m5(s: ints, o: int, a: int, b: int, c: int, d: int, e: int) -> int =
    (m4(s, o, a, b, c, d) == 1 && rd(s, o + 4) == e) ? 1 : 0;
fn m6(s: ints, o: int, a: int, b: int, c: int, d: int, e: int, f: int) -> int =
    (m3(s, o, a, b, c) == 1 && m3(s, o + 3, d, e, f) == 1) ? 1 : 0;
fn m8(s: ints, o: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int, h: int) -> int =
    (m4(s, o, a, b, c, d) == 1 && m4(s, o + 4, e, f, g, h) == 1) ? 1 : 0;

// Directive lookup at buffer slot 20..51
// 0: ServerName (10)
// 1: ServerType (10)
// 2: DefaultServer (13)
// 3: Port (4)
// 4: Umask (5)
// 5: MaxInstances (12)
// 6: User (4)
// 7: Group (5)
// 8: DefaultRoot (11)
// 9: AllowOverwrite (14)
// 10: UseIPv6 (7)
// 11: TimeoutIdle (11)
fn lookup_dir(s: ints, l: int) -> int =
    (l == 4 && m4(s, 20, 80, 111, 114, 116) == 1) ? 3 :
    (l == 4 && m4(s, 20, 85, 115, 101, 114) == 1) ? 6 :
    (l == 5 && m5(s, 20, 85, 109, 97, 115, 107) == 1) ? 4 :
    (l == 5 && m5(s, 20, 71, 114, 111, 117, 112) == 1) ? 7 :
    (l == 7 && m4(s, 20, 85, 115, 101, 73) == 1 && m3(s, 24, 80, 118, 54) == 1) ? 10 :
    (l == 10 && m8(s, 20, 83, 101, 114, 118, 101, 114, 78, 97) == 1 && m2(s, 28, 109, 101) == 1) ? 0 :
    (l == 10 && m8(s, 20, 83, 101, 114, 118, 101, 114, 84, 121) == 1 && m2(s, 28, 112, 101) == 1) ? 1 :
    (l == 11 && m8(s, 20, 68, 101, 102, 97, 117, 108, 116, 82) == 1 && m3(s, 28, 111, 111, 116) == 1) ? 8 :
    (l == 11 && m8(s, 20, 84, 105, 109, 101, 111, 117, 116, 73) == 1 && m3(s, 28, 100, 108, 101) == 1) ? 11 :
    (l == 12 && m8(s, 20, 77, 97, 120, 73, 110, 115, 116, 97) == 1 && m4(s, 28, 110, 99, 101, 115) == 1) ? 5 :
    (l == 13 && m8(s, 20, 68, 101, 102, 97, 117, 108, 116, 83) == 1 && m5(s, 28, 101, 114, 118, 101, 114) == 1) ? 2 :
    (l == 14 && m8(s, 20, 65, 108, 108, 111, 119, 79, 118, 101) == 1 && m6(s, 28, 114, 119, 114, 105, 116, 101) == 1) ? 9 :
    (0 - 1);

// Block tag lookup at buffer slot 20..51
// 1: Anonymous (9)
// 2: Global (6)
// 3: Limit (5)
// 4: Directory (9)
fn lookup_tag(s: ints, l: int) -> int =
    (l == 5 && m5(s, 20, 76, 105, 109, 105, 116) == 1) ? 3 :
    (l == 6 && m6(s, 20, 71, 108, 111, 98, 97, 108) == 1) ? 2 :
    (l == 9 && m8(s, 20, 65, 110, 111, 110, 121, 109, 111, 117) == 1 && rd(s, 28) == 115) ? 1 :
    (l == 9 && m8(s, 20, 68, 105, 114, 101, 99, 116, 111, 114) == 1 && rd(s, 28) == 121) ? 4 :
    (0 - 1);

fn is_on_off(s: ints, l: int) -> int =
    (l == 2 && m2(s, 60, 111, 110) == 1) ? 1 :
    (l == 3 && m3(s, 60, 111, 102, 102) == 1) ? 1 : 0;

fn is_srv_type(s: ints, l: int) -> int =
    (l == 5 && m5(s, 60, 105, 110, 101, 116, 100) == 1) ? 1 :
    (l == 10 && m8(s, 60, 115, 116, 97, 110, 100, 97, 108, 111) == 1 && m2(s, 68, 110, 101) == 1) ? 1 : 0;

fn validate_val(s: ints) -> int =
    let k = rd(s, 4) in
    let l = rd(s, 5) in
    let vnum = rd(s, 6) in
    let vdig = rd(s, 7) in
    let voct = rd(s, 8) in
    let vok = rd(s, 9) in
    (k < 0 || k > 11 || l <= 0) ? 0 :
    (k == 0 || k == 8) ? 1 :
    (k == 1) ? is_srv_type(s, l) :
    (k == 2 || k == 9 || k == 10) ? is_on_off(s, l) :
    (k == 3) ? ((l >= 1 && l <= 5 && vdig == 1 && vnum >= 1 && vnum <= 65535) ? 1 : 0) :
    (k == 4) ? (((l == 3 || l == 4) && voct == 1) ? 1 : 0) :
    (k == 5) ? ((l >= 1 && l <= 5 && vdig == 1 && vnum >= 1 && vnum <= 10000) ? 1 : 0) :
    (k == 11) ? ((l >= 1 && l <= 5 && vdig == 1 && vnum >= 1 && vnum <= 86400) ? 1 : 0) :
    vok;

fn fin_dir(s: ints, next_st: int) -> ints =
    let ok = validate_val(s) in
    (ok == 1) ? wr(s, 0, next_st) : wr(s, 1, 1);

fn push_tag(s: ints, tag: int, next_st: int) -> ints =
    let d = rd(s, 2) in
    (d >= 8) ? wr(s, 1, 1) :
    wr(wr(wr(s, 700 + d, tag), 2, d + 1), 0, next_st);

fn pop_tag(s: ints, tag: int) -> ints =
    let d = rd(s, 2) in
    (d <= 0) ? wr(s, 1, 1) :
    ((rd(s, 700 + d - 1) == tag) ? wr(wr(s, 2, d - 1), 0, 9) : wr(s, 1, 1));

// State 0: line start
fn st0(s: ints, b: int) -> ints =
    (is_ws(b) == 1 || b == 10) ? s :
    (b == 13) ? wr(s, 0, 5) :
    (b == 35) ? wr(s, 0, 4) :
    (b == 60) ? wr(wr(s, 3, 0), 0, 6) :
    (is_key_ch(b) == 1) ? wr(wr(wr(s, 20, b), 3, 1), 0, 1) :
    wr(s, 1, 1);

// State 1: directive name
fn st1_ws(s: ints) -> ints =
    let k = lookup_dir(s, rd(s, 3)) in
    (k < 0) ? wr(s, 1, 1) :
    wr(wr(wr(wr(wr(wr(wr(s, 4, k), 5, 0), 6, 0), 7, 1), 8, 1), 9, 1), 0, 2);

fn st1_ch(s: ints, b: int) -> ints =
    let l = rd(s, 3) in
    (l >= 32) ? wr(s, 1, 1) : wr(wr(s, 20 + l, b), 3, l + 1);

fn st1(s: ints, b: int) -> ints =
    (is_ws(b) == 1) ? st1_ws(s) :
    (is_key_ch(b) == 1) ? st1_ch(s, b) :
    wr(s, 1, 1);

// State 2: whitespace before directive value
fn st2_ch(s: ints, b: int) -> ints =
    let isd = is_digit(b) in
    let iso = is_oct(b) in
    let idi = is_ident_ch(b) in
    let num = (isd == 1) ? (b - 48) : 0 in
    wr(wr(wr(wr(wr(wr(wr(s, 60, b), 5, 1), 6, num), 7, isd), 8, iso), 9, idi), 0, 3);

fn st2(s: ints, b: int) -> ints =
    (is_ws(b) == 1) ? s :
    (b == 10 || b == 13 || b == 35) ? wr(s, 1, 1) :
    st2_ch(s, b);

// State 3: directive value
fn st3_ch(s: ints, b: int) -> ints =
    let l = rd(s, 5) in
    let vnum = rd(s, 6) in
    let vdig = rd(s, 7) in
    let voct = rd(s, 8) in
    let vok = rd(s, 9) in
    let isd = is_digit(b) in
    let iso = is_oct(b) in
    let idi = is_ident_ch(b) in
    let next_num = (isd == 1 && vdig == 1) ? (vnum * 10 + (b - 48)) : vnum in
    (l >= 32) ? wr(s, 1, 1) :
    wr(wr(wr(wr(wr(wr(s, 60 + l, b), 5, l + 1), 6, next_num), 7, vdig * isd), 8, voct * iso), 9, vok * idi);

fn st3(s: ints, b: int) -> ints =
    (b == 10) ? fin_dir(s, 0) :
    (b == 13) ? fin_dir(s, 5) :
    st3_ch(s, b);

// State 4: comment
fn st4(s: ints, b: int) -> ints =
    (b == 10) ? wr(s, 0, 0) :
    (b == 13) ? wr(s, 0, 5) : s;

// State 5: saw CR, require LF
fn st5(s: ints, b: int) -> ints =
    (b == 10) ? wr(s, 0, 0) : wr(s, 1, 1);

// State 6: opening tag name (or '/' -> state 8 closing tag)
fn st6_gt(s: ints) -> ints =
    let t = lookup_tag(s, rd(s, 3)) in
    (t == 2) ? push_tag(s, t, 9) : wr(s, 1, 1);

fn st6_ws(s: ints) -> ints =
    let t = lookup_tag(s, rd(s, 3)) in
    (t == 1 || t == 3 || t == 4) ? wr(wr(wr(s, 4, t), 10, 0), 0, 7) : wr(s, 1, 1);

fn st6(s: ints, b: int) -> ints =
    (b == 47 && rd(s, 3) == 0) ? wr(s, 0, 8) :
    (b == 62) ? st6_gt(s) :
    (is_ws(b) == 1) ? st6_ws(s) :
    (is_alpha(b) == 1) ? st1_ch(s, b) :
    wr(s, 1, 1);

// State 7: opening tag argument (require non-empty before '>')
fn st7_gt(s: ints) -> ints =
    (rd(s, 10) == 1) ? push_tag(s, rd(s, 4), 9) : wr(s, 1, 1);

fn st7(s: ints, b: int) -> ints =
    (b == 62) ? st7_gt(s) :
    (b == 10 || b == 13) ? wr(s, 1, 1) :
    (is_ws(b) == 1) ? s :
    wr(s, 10, 1);

// State 8: closing tag name
fn st8_gt(s: ints) -> ints =
    let t = lookup_tag(s, rd(s, 3)) in
    (t < 0) ? wr(s, 1, 1) : pop_tag(s, t);

fn st8(s: ints, b: int) -> ints =
    (b == 62) ? st8_gt(s) :
    (is_alpha(b) == 1) ? st1_ch(s, b) :
    wr(s, 1, 1);

// State 9: after '>', only whitespace until LF/CRLF
fn st9(s: ints, b: int) -> ints =
    (is_ws(b) == 1) ? s :
    (b == 10) ? wr(s, 0, 0) :
    (b == 13) ? wr(s, 0, 5) :
    wr(s, 1, 1);

fn step_byte(s: ints, i: int, p: int) -> ints =
    let err = rd(s, 1) in
    (err != 0) ? s :
    let b = rd(s, 100 + i) in
    (is_ctrl_bad(b) == 1) ? wr(s, 1, 1) :
    let st = rd(s, 0) in
    (st == 0) ? st0(s, b) :
    (st == 1) ? st1(s, b) :
    (st == 2) ? st2(s, b) :
    (st == 3) ? st3(s, b) :
    (st == 4) ? st4(s, b) :
    (st == 5) ? st5(s, b) :
    (st == 6) ? st6(s, b) :
    (st == 7) ? st7(s, b) :
    (st == 8) ? st8(s, b) :
    (st == 9) ? st9(s, b) :
    wr(s, 1, 1);

fn finish_parse(s: ints) -> ints =
    let err = rd(s, 1) in
    let st = rd(s, 0) in
    let d = rd(s, 2) in
    (err != 0 || d != 0 || st == 1 || st == 2 || st == 5 || st == 6 || st == 7 || st == 8) ? wr(s, 1, 1) :
    (st == 3) ? fin_dir(s, 0) :
    wr(s, 1, 0);

fn check_cfg(s: ints, n: int) -> ints =
    let s1 = wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 0, 0), 1, 0), 2, 0), 3, 0), 4, 0 - 1), 5, 0), 6, 0), 7, 1), 8, 1), 9, 1), 10, 0) in
    finish_parse(iterate(step_byte, n, s1, 0));

// Input writers
fn w1(s: ints, i: int, a: int) -> ints = wr(s, 100 + i, a);
fn w2(s: ints, i: int, a: int, b: int) -> ints = w1(w1(s, i, a), i + 1, b);
fn w3(s: ints, i: int, a: int, b: int, c: int) -> ints = w1(w2(s, i, a, b), i + 2, c);
fn w4(s: ints, i: int, a: int, b: int, c: int, d: int) -> ints = w2(w2(s, i, a, b), i + 2, c, d);
fn w6(s: ints, i: int, a: int, b: int, c: int, d: int, e: int, f: int) -> ints = w2(w4(s, i, a, b, c, d), i + 4, e, f);
fn w8(s: ints, i: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int, h: int) -> ints = w4(w4(s, i, a, b, c, d), i + 4, e, f, g, h);

// Common directive prefixes
fn d_port(s: ints, i: int) -> ints = w4(w1(s, i + 4, 32), i, 80, 111, 114, 116);
fn d_user(s: ints, i: int) -> ints = w4(w1(s, i + 4, 32), i, 85, 115, 101, 114);
fn d_group(s: ints, i: int) -> ints = w6(s, i, 71, 114, 111, 117, 112, 32);
fn d_umask(s: ints, i: int) -> ints = w6(s, i, 85, 109, 97, 115, 107, 32);
fn d_ipv6(s: ints, i: int) -> ints = w8(s, i, 85, 115, 101, 73, 80, 118, 54, 32);
fn d_sname(s: ints, i: int) -> ints = w3(w8(s, i, 83, 101, 114, 118, 101, 114, 78, 97), i + 8, 109, 101, 32);
fn d_stype(s: ints, i: int) -> ints = w3(w8(s, i, 83, 101, 114, 118, 101, 114, 84, 121), i + 8, 112, 101, 32);
fn d_droot(s: ints, i: int) -> ints = w4(w8(s, i, 68, 101, 102, 97, 117, 108, 116, 82), i + 8, 111, 111, 116, 32);
fn d_tidle(s: ints, i: int) -> ints = w4(w8(s, i, 84, 105, 109, 101, 111, 117, 116, 73), i + 8, 100, 108, 101, 32);
fn d_maxin(s: ints, i: int) -> ints = w1(w4(w8(s, i, 77, 97, 120, 73, 110, 115, 116, 97), i + 8, 110, 99, 101, 115), i + 12, 32);
fn d_dsrv(s: ints, i: int) -> ints = w6(w8(s, i, 68, 101, 102, 97, 117, 108, 116, 83), i + 8, 101, 114, 118, 101, 114, 32);
fn d_aover(s: ints, i: int) -> ints = w1(w6(w8(s, i, 65, 108, 108, 111, 119, 79, 118, 101), i + 8, 114, 119, 114, 105, 116, 101), i + 14, 32);

// Tags
fn tg_glob_o(s: ints, i: int) -> ints = w8(s, i, 60, 71, 108, 111, 98, 97, 108, 62);
fn tg_glob_c(s: ints, i: int) -> ints = w1(w8(s, i, 60, 47, 71, 108, 111, 98, 97, 108), i + 8, 62);
fn tg_dir_o(s: ints, i: int) -> ints = w6(w8(s, i, 60, 68, 105, 114, 101, 99, 116, 111), i + 8, 114, 121, 32, 47, 97, 62);
fn tg_dir_c(s: ints, i: int) -> ints = w4(w8(s, i, 60, 47, 68, 105, 114, 101, 99, 116), i + 8, 111, 114, 121, 62);
fn tg_lim_o(s: ints, i: int) -> ints = w4(w8(s, i, 60, 76, 105, 109, 105, 116, 32, 87), i + 8, 82, 73, 84, 62);
fn tg_lim_c(s: ints, i: int) -> ints = w8(s, i, 60, 47, 76, 105, 109, 105, 116, 62);
fn tg_anon_o(s: ints, i: int) -> ints = w6(w8(s, i, 60, 65, 110, 111, 110, 121, 109, 111), i + 8, 117, 115, 32, 126, 102, 62);
fn tg_anon_c(s: ints, i: int) -> ints = w4(w8(s, i, 60, 47, 65, 110, 111, 110, 121, 109), i + 8, 111, 117, 115, 62);

fn rec(s: ints, idx: int, n: int, exp: int) -> ints =
    let s1 = check_cfg(s, n) in
    let got = (rd(s1, 1) == 0) ? 1 : 0 in
    let ok = (got == exp) ? 1 : 0 in
    wr(s1, 400 + idx, ok);

// 20 Valid vectors (0..19)
fn run_a(s0: ints) -> ints =
    // 0: empty
    let s = rec(s0, 0, 0, 1) in
    // 1: comment only "# ok\n"
    let s = rec(w1(w4(s, 0, 35, 32, 111, 107), 4, 10), 1, 5, 1) in
    // 2: blank lines
    let s = rec(w4(s, 0, 10, 32, 9, 10), 2, 4, 1) in
    // 3: ServerName "FTP"\n
    let s = rec(w6(d_sname(s, 0), 11, 34, 70, 84, 80, 34, 10), 3, 17, 1) in
    // 4: ServerType standalone\n
    let s = rec(w3(w8(d_stype(s, 0), 11, 115, 116, 97, 110, 100, 97, 108, 111), 19, 110, 101, 10), 4, 22, 1) in
    // 5: ServerType inetd\r\n (CRLF)
    let s = rec(w1(w6(d_stype(s, 0), 11, 105, 110, 101, 116, 100, 13), 17, 10), 5, 18, 1) in
    // 6: DefaultServer on\n
    let s = rec(w3(d_dsrv(s, 0), 14, 111, 110, 10), 6, 17, 1) in
    // 7: Port 21\n
    let s = rec(w3(d_port(s, 0), 5, 50, 49, 10), 7, 8, 1) in
    // 8: Port 65535 (no LF)
    let s = rec(w1(w4(d_port(s, 0), 5, 54, 53, 53, 51), 9, 53), 8, 10, 1) in
    // 9: Umask 022\n
    let s = rec(w4(d_umask(s, 0), 6, 48, 50, 50, 10), 9, 10, 1) in
    // 10: Umask 0022\n
    rec(w1(w4(d_umask(s, 0), 6, 48, 48, 50, 50), 10, 10), 10, 11, 1);

fn run_b(s0: ints) -> ints =
    // 11: MaxInstances 30\n
    let s = rec(w3(d_maxin(s0, 0), 13, 51, 48, 10), 11, 16, 1) in
    // 12: User nobody\n
    let s = rec(w1(w6(d_user(s, 0), 5, 110, 111, 98, 111, 100, 121), 11, 10), 12, 12, 1) in
    // 13: Group nogroup\n
    let s = rec(w8(d_group(s, 0), 6, 110, 111, 103, 114, 111, 117, 112, 10), 13, 14, 1) in
    // 14: DefaultRoot ~\n
    let s = rec(w2(d_droot(s, 0), 12, 126, 10), 14, 14, 1) in
    // 15: AllowOverwrite off\n
    let s = rec(w4(d_aover(s, 0), 15, 111, 102, 102, 10), 15, 19, 1) in
    // 16: UseIPv6 on\r\n (CRLF)
    let s = rec(w4(d_ipv6(s, 0), 8, 111, 110, 13, 10), 16, 12, 1) in
    // 17: TimeoutIdle 600\n
    let s = rec(w4(d_tidle(s, 0), 12, 54, 48, 48, 10), 17, 16, 1) in
    // 18: <Global>\nPort 21\n</Global>\n
    let s = w1(tg_glob_o(s, 0), 8, 10) in
    let s = w3(d_port(s, 9), 14, 50, 49, 10) in
    let s = w1(tg_glob_c(s, 17), 26, 10) in
    let s = rec(s, 18, 27, 1) in
    // 19: nested <Directory /a>\n<Limit WRIT>\nAllowOverwrite off\n</Limit>\n</Directory>\n
    let s = w1(tg_dir_o(s, 0), 14, 10) in
    let s = w1(tg_lim_o(s, 15), 27, 10) in
    let s = w4(d_aover(s, 28), 43, 111, 102, 102, 10) in
    let s = w1(tg_lim_c(s, 47), 55, 10) in
    let s = w1(tg_dir_c(s, 56), 68, 10) in
    rec(s, 19, 69, 1);

// 24 Invalid vectors (20..43)
fn run_c(s0: ints) -> ints =
    // 20: unknown directive "Foo bar\n"
    let s = rec(w8(s0, 0, 70, 111, 111, 32, 98, 97, 114, 10), 20, 8, 0) in
    // 21: missing value "Port\n"
    let s = rec(w1(w4(s, 0, 80, 111, 114, 116), 4, 10), 21, 5, 0) in
    // 22: empty value after space "Port \n"
    let s = rec(w6(s, 0, 80, 111, 114, 116, 32, 10), 22, 6, 0) in
    // 23: Port 0
    let s = rec(w2(d_port(s, 0), 5, 48, 10), 23, 7, 0) in
    // 24: Port 65536
    let s = rec(w6(d_port(s, 0), 5, 54, 53, 53, 51, 54, 10), 24, 11, 0) in
    // 25: Port abc
    let s = rec(w4(d_port(s, 0), 5, 97, 98, 99, 10), 25, 9, 0) in
    // 26: Umask 088
    let s = rec(w4(d_umask(s, 0), 6, 48, 56, 56, 10), 26, 10, 0) in
    // 27: Umask 22 (too short)
    let s = rec(w3(d_umask(s, 0), 6, 50, 50, 10), 27, 9, 0) in
    // 28: Umask 00022 (too long)
    let s = rec(w6(d_umask(s, 0), 6, 48, 48, 48, 50, 50, 10), 28, 12, 0) in
    // 29: ServerType daemon (bad enum)
    let s = rec(w1(w6(d_stype(s, 0), 11, 100, 97, 101, 109, 111, 110), 17, 10), 29, 18, 0) in
    // 30: DefaultServer yes (bad bool)
    let s = rec(w4(d_dsrv(s, 0), 14, 121, 101, 115, 10), 30, 18, 0) in
    // 31: AllowOverwrite 1 (bad bool)
    rec(w2(d_aover(s, 0), 15, 49, 10), 31, 17, 0);

fn run_d(s0: ints) -> ints =
    // 32: UseIPv6 maybe
    let s = rec(w6(d_ipv6(s0, 0), 8, 109, 97, 121, 98, 101, 10), 32, 14, 0) in
    // 33: MaxInstances 0
    let s = rec(w2(d_maxin(s, 0), 13, 48, 10), 33, 15, 0) in
    // 34: MaxInstances 20000
    let s = rec(w6(d_maxin(s, 0), 13, 50, 48, 48, 48, 48, 10), 34, 19, 0) in
    // 35: TimeoutIdle 0
    let s = rec(w2(d_tidle(s, 0), 12, 48, 10), 35, 14, 0) in
    // 36: TimeoutIdle 90000
    let s = rec(w6(d_tidle(s, 0), 12, 57, 48, 48, 48, 48, 10), 36, 18, 0) in
    // 37: unclosed <Global>\n
    let s = rec(w1(tg_glob_o(s, 0), 8, 10), 37, 9, 0) in
    // 38: stray </Global>\n
    let s = rec(w1(tg_glob_c(s, 0), 9, 10), 38, 10, 0) in
    // 39: mismatched <Global>\n</Limit>\n
    let s = w1(tg_glob_o(s, 0), 8, 10) in
    let s = rec(w1(tg_lim_c(s, 9), 17, 10), 39, 18, 0) in
    // 40: <Anonymous> without arg
    let s = rec(w4(w8(s, 0, 60, 65, 110, 111, 110, 121, 109, 111), 8, 117, 115, 62, 10), 40, 12, 0) in
    // 41: <Global x> with unexpected arg
    let s = rec(w3(w8(s, 0, 60, 71, 108, 111, 98, 97, 108, 32), 8, 120, 62, 10), 41, 11, 0) in
    // 42: control byte \x07 in value
    let s = rec(w3(d_sname(s, 0), 11, 65, 7, 10), 42, 14, 0) in
    // 43: bare CR without LF
    let s = rec(w4(d_port(s, 0), 5, 50, 49, 13, 35), 43, 9, 0) in
    let s1 = wr(wr(s, 500, 0), 501, 0) in
    let s2 = iterate(sum_ok, 44, s1, 0) in
    let p = rd(s2, 500) in
    let f = rd(s2, 501) in
    let t = p + f in
    let a = (f == 0 && p == 44) ? 1 : 0 in
    wr(wr(wr(wr(wr(s2, 0, 1346786384), 1, p), 2, f), 3, t), 4, a);

fn sum_ok(s: ints, i: int, p: int) -> ints =
    let ok = rd(s, 400 + i) in
    let sp = rd(s, 500) in
    let sf = rd(s, 501) in
    wr(wr(s, 500, sp + ok), 501, sf + (1 - ok));

fn main(s: ints) -> ints = run_d(run_c(run_b(run_a(s))));
