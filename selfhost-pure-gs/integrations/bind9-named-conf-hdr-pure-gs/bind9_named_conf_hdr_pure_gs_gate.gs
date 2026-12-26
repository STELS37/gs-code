// bind9_named_conf_hdr_pure_gs_gate.gs
// Pure-GS zero-libc static ELF64 validator for BIND 9 named.conf
// Magic: 0x42394e43 ("B9NC") = 1111051843
// Geometry: 8192 x int32 LE (32768 B)

fn rd(s: ints, idx: int) -> int = ints_get(s, idx, 0);
fn wr(s: ints, idx: int, v: int) -> ints = ints_set(s, idx, v);

fn is_ws(b: int) -> int = ((b == 32) || (b == 9)) ? 1 : 0;
fn is_ctrl_bad(b: int) -> int = ((b < 32 && b != 9 && b != 10 && b != 13) || b == 127) ? 1 : 0;
fn is_alpha(b: int) -> int = ((b >= 65 && b <= 90) || (b >= 97 && b <= 122)) ? 1 : 0;
fn is_digit(b: int) -> int = (b >= 48 && b <= 57) ? 1 : 0;
fn is_kw_ch(b: int) -> int = (is_alpha(b) == 1 || is_digit(b) == 1 || b == 45 || b == 95) ? 1 : 0;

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
fn m7(s: ints, o: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
    (m4(s, o, a, b, c, d) == 1 && m3(s, o + 4, e, f, g) == 1) ? 1 : 0;
fn m8(s: ints, o: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int, h: int) -> int =
    (m4(s, o, a, b, c, d) == 1 && m4(s, o + 4, e, f, g, h) == 1) ? 1 : 0;

// Block keyword IDs: 1=options, 2=logging, 3=zone, 4=acl, 5=controls
fn lookup_blk(s: ints, l: int) -> int =
    (l == 3 && m3(s, 20, 97, 99, 108) == 1) ? 4 :
    (l == 4 && m4(s, 20, 122, 111, 110, 101) == 1) ? 3 :
    (l == 7 && m7(s, 20, 111, 112, 116, 105, 111, 110, 115) == 1) ? 1 :
    (l == 7 && m7(s, 20, 108, 111, 103, 103, 105, 110, 103) == 1) ? 2 :
    (l == 8 && m8(s, 20, 99, 111, 110, 116, 114, 111, 108, 115) == 1) ? 5 :
    (0 - 1);

// Directive IDs:
// 0=directory, 1=listen-on, 2=listen-on-v6, 3=allow-query, 4=allow-recursion,
// 5=recursion, 6=dnssec-validation, 7=forwarders, 8=forward, 9=type, 10=file, 11=include
fn lookup_dir(s: ints, l: int) -> int =
    (l == 4 && m4(s, 20, 116, 121, 112, 101) == 1) ? 9 :
    (l == 4 && m4(s, 20, 102, 105, 108, 101) == 1) ? 10 :
    (l == 7 && m7(s, 20, 102, 111, 114, 119, 97, 114, 100) == 1) ? 8 :
    (l == 7 && m7(s, 20, 105, 110, 99, 108, 117, 100, 101) == 1) ? 11 :
    (l == 9 && m8(s, 20, 100, 105, 114, 101, 99, 116, 111, 114) == 1 && rd(s, 28) == 121) ? 0 :
    (l == 9 && m8(s, 20, 108, 105, 115, 116, 101, 110, 45, 111) == 1 && rd(s, 28) == 110) ? 1 :
    (l == 9 && m8(s, 20, 114, 101, 99, 117, 114, 115, 105, 111) == 1 && rd(s, 28) == 110) ? 5 :
    (l == 10 && m8(s, 20, 102, 111, 114, 119, 97, 114, 100, 101) == 1 && m2(s, 28, 114, 115) == 1) ? 7 :
    (l == 11 && m8(s, 20, 97, 108, 108, 111, 119, 45, 113, 117) == 1 && m3(s, 28, 101, 114, 121) == 1) ? 3 :
    (l == 12 && m8(s, 20, 108, 105, 115, 116, 101, 110, 45, 111) == 1 && m4(s, 28, 110, 45, 118, 54) == 1) ? 2 :
    (l == 15 && m8(s, 20, 97, 108, 108, 111, 119, 45, 114, 101) == 1 && m7(s, 28, 99, 117, 114, 115, 105, 111, 110) == 1) ? 4 :
    (l == 17 && m8(s, 20, 100, 110, 115, 115, 101, 99, 45, 118) == 1 && m8(s, 28, 97, 108, 105, 100, 97, 116, 105, 111) == 1 && rd(s, 36) == 110) ? 6 :
    (0 - 1);

fn is_yes_no(s: ints, l: int) -> int =
    (l == 2 && m2(s, 60, 110, 111) == 1) ? 1 :
    (l == 3 && m3(s, 60, 121, 101, 115) == 1) ? 1 : 0;

fn is_dnssec(s: ints, l: int) -> int =
    (is_yes_no(s, l) == 1) ? 1 :
    (l == 4 && m4(s, 60, 97, 117, 116, 111) == 1) ? 1 : 0;

fn is_fwd(s: ints, l: int) -> int =
    (l == 4 && m4(s, 60, 111, 110, 108, 121) == 1) ? 1 :
    (l == 5 && m5(s, 60, 102, 105, 114, 115, 116) == 1) ? 1 : 0;

fn is_ztype(s: ints, l: int) -> int =
    (l == 4 && m4(s, 60, 104, 105, 110, 116) == 1) ? 1 :
    (l == 5 && m5(s, 60, 115, 108, 97, 118, 101) == 1) ? 1 :
    (l == 6 && m6(s, 60, 109, 97, 115, 116, 101, 114) == 1) ? 1 :
    (l == 7 && m7(s, 60, 112, 114, 105, 109, 97, 114, 121) == 1) ? 1 :
    (l == 7 && m7(s, 60, 102, 111, 114, 119, 97, 114, 100) == 1) ? 1 :
    (l == 9 && m8(s, 60, 115, 101, 99, 111, 110, 100, 97, 114) == 1 && rd(s, 68) == 121) ? 1 : 0;

fn is_list_dir(d: int) -> int =
    (d == 1 || d == 2 || d == 3 || d == 4 || d == 7) ? 1 : 0;

fn validate_dir(s: ints) -> int =
    let d = rd(s, 4) in
    let l = rd(s, 5) in
    (l <= 0) ? 0 :
    (d == 5) ? is_yes_no(s, l) :
    (d == 6) ? is_dnssec(s, l) :
    (d == 8) ? is_fwd(s, l) :
    (d == 9) ? is_ztype(s, l) :
    (d == 0 || d == 10 || d == 11) ? 1 : 0;

fn push_stk(s: ints, kind: int, next_st: int) -> ints =
    let d = rd(s, 2) in
    (d >= 8) ? wr(s, 1, 1) :
    wr(wr(wr(s, 700 + d, kind), 2, d + 1), 0, next_st);

fn pop_blk(s: ints) -> ints =
    let d = rd(s, 2) in
    (d <= 0) ? wr(s, 1, 1) :
    let top = rd(s, 700 + d - 1) in
    ((top >= 1 && top <= 5) ? wr(wr(s, 2, d - 1), 0, 9) : wr(s, 1, 1));

fn pop_list(s: ints) -> ints =
    let d = rd(s, 2) in
    (d <= 0) ? wr(s, 1, 1) :
    let top = rd(s, 700 + d - 1) in
    ((top == 9) ? wr(wr(s, 2, d - 1), 0, 9) : wr(s, 1, 1));

// State 0: ready for statement or block closing '}'
fn st0_slash(s: ints) -> ints = wr(wr(s, 11, 0), 0, 10);
fn st0_cr(s: ints) -> ints = wr(wr(s, 11, 0), 0, 5);
fn st0(s: ints, b: int) -> ints =
    (is_ws(b) == 1 || b == 10) ? s :
    (b == 13) ? st0_cr(s) :
    (b == 35) ? wr(wr(s, 11, 0), 0, 4) :
    (b == 47) ? st0_slash(s) :
    (b == 125) ? pop_blk(s) :
    (is_alpha(b) == 1) ? wr(wr(wr(s, 20, b), 3, 1), 0, 1) :
    wr(s, 1, 1);

// State 1: reading keyword
fn st1_ws(s: ints) -> ints =
    let l = rd(s, 3) in
    let blk = lookup_blk(s, l) in
    (blk > 0) ? wr(wr(s, 4, blk), 0, 6) :
    let dir = lookup_dir(s, l) in
    ((dir < 0) ? wr(s, 1, 1) : wr(wr(wr(s, 4, dir), 5, 0), 0, 2));

fn st1_lbrace(s: ints) -> ints =
    let blk = lookup_blk(s, rd(s, 3)) in
    (blk > 0) ? push_stk(s, blk, 0) : wr(s, 1, 1);

fn st1_ch(s: ints, b: int) -> ints =
    let l = rd(s, 3) in
    (l >= 32) ? wr(s, 1, 1) : wr(wr(s, 20 + l, b), 3, l + 1);

fn st1(s: ints, b: int) -> ints =
    (is_ws(b) == 1) ? st1_ws(s) :
    (b == 123) ? st1_lbrace(s) :
    (is_kw_ch(b) == 1) ? st1_ch(s, b) :
    wr(s, 1, 1);

// State 2: expecting directive value (or '{' for list directives)
fn st2_lbrace(s: ints) -> ints =
    let d = rd(s, 4) in
    (is_list_dir(d) == 1) ? push_stk(s, 9, 12) : wr(s, 1, 1);

fn st2(s: ints, b: int) -> ints =
    (is_ws(b) == 1) ? s :
    (b == 123) ? st2_lbrace(s) :
    (b == 34) ? wr(wr(s, 5, 0), 0, 13) :
    (b == 59 || b == 10 || b == 13 || b == 125) ? wr(s, 1, 1) :
    wr(wr(wr(s, 60, b), 5, 1), 0, 3);

// State 3: reading unquoted directive value
fn st3_semi(s: ints) -> ints =
    (validate_dir(s) == 1) ? wr(s, 0, 0) : wr(s, 1, 1);

fn st3_ch(s: ints, b: int) -> ints =
    let l = rd(s, 5) in
    (l >= 32) ? wr(s, 1, 1) : wr(wr(s, 60 + l, b), 5, l + 1);

fn st3(s: ints, b: int) -> ints =
    (b == 59) ? st3_semi(s) :
    (is_ws(b) == 1) ? wr(s, 0, 14) :
    (b == 10 || b == 13) ? wr(s, 1, 1) :
    st3_ch(s, b);

// State 4: line comment (# or //)
fn st4(s: ints, b: int) -> ints =
    (b == 10) ? wr(s, 0, rd(s, 11)) :
    (b == 13) ? wr(s, 0, 5) : s;

// State 5: saw CR, require LF -> return to s[11]
fn st5(s: ints, b: int) -> ints =
    (b == 10) ? wr(s, 0, rd(s, 11)) : wr(s, 1, 1);

// State 6: block header after block keyword (expect optional name/"name" then '{')
fn st6(s: ints, b: int) -> ints =
    (is_ws(b) == 1) ? s :
    (b == 123) ? push_stk(s, rd(s, 4), 0) :
    (b == 34) ? wr(s, 0, 15) :
    (is_kw_ch(b) == 1 || b == 46 || b == 45) ? s :
    wr(s, 1, 1);

// State 9: after '}', require ';'
fn st9(s: ints, b: int) -> ints =
    (is_ws(b) == 1) ? s :
    (b == 59) ? wr(s, 0, 0) :
    wr(s, 1, 1);

// State 10: after '/', require '/' or '*'
fn st10(s: ints, b: int) -> ints =
    (b == 47) ? wr(s, 0, 4) :
    (b == 42) ? wr(s, 0, 11) :
    wr(s, 1, 1);

// State 11: inside /* ... */ comment
fn st11(s: ints, b: int) -> ints =
    (b == 42) ? wr(s, 0, 16) : s;

// State 12: inside list { ... }
fn st12(s: ints, b: int) -> ints =
    (is_ws(b) == 1 || b == 10) ? s :
    (b == 13) ? wr(wr(s, 11, 12), 0, 5) :
    (b == 35) ? wr(wr(s, 11, 12), 0, 4) :
    (b == 47) ? wr(wr(s, 11, 12), 0, 10) :
    (b == 125) ? pop_list(s) :
    s;

// State 13: quoted directive value "..."
fn st13(s: ints, b: int) -> ints =
    (b == 34) ? wr(s, 0, 14) :
    (b == 10 || b == 13) ? wr(s, 1, 1) :
    st3_ch(s, b);

// State 14: after directive value, skip ws and require ';'
fn st14(s: ints, b: int) -> ints =
    (is_ws(b) == 1) ? s :
    (b == 59) ? st3_semi(s) :
    wr(s, 1, 1);

// State 15: quoted block header name "..."
fn st15(s: ints, b: int) -> ints =
    (b == 34) ? wr(s, 0, 6) :
    (b == 10 || b == 13) ? wr(s, 1, 1) : s;

// State 16: inside /* ... */ after '*'
fn st16(s: ints, b: int) -> ints =
    (b == 47) ? wr(s, 0, rd(s, 11)) :
    (b == 42) ? s :
    wr(s, 0, 11);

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
    (st == 9) ? st9(s, b) :
    (st == 10) ? st10(s, b) :
    (st == 11) ? st11(s, b) :
    (st == 12) ? st12(s, b) :
    (st == 13) ? st13(s, b) :
    (st == 14) ? st14(s, b) :
    (st == 15) ? st15(s, b) :
    (st == 16) ? st16(s, b) :
    wr(s, 1, 1);

fn finish_parse(s: ints) -> ints =
    let err = rd(s, 1) in
    let st = rd(s, 0) in
    let d = rd(s, 2) in
    (err == 0 && d == 0 && (st == 0 || st == 4)) ? wr(s, 1, 0) : wr(s, 1, 1);

fn check_cfg(s: ints, n: int) -> ints =
    let s1 = wr(wr(wr(wr(wr(wr(wr(s, 0, 0), 1, 0), 2, 0), 3, 0), 4, 0 - 1), 5, 0), 11, 0) in
    finish_parse(iterate(step_byte, n, s1, 0));

// Input writers
fn w1(s: ints, i: int, a: int) -> ints = wr(s, 100 + i, a);
fn w2(s: ints, i: int, a: int, b: int) -> ints = w1(w1(s, i, a), i + 1, b);
fn w3(s: ints, i: int, a: int, b: int, c: int) -> ints = w1(w2(s, i, a, b), i + 2, c);
fn w4(s: ints, i: int, a: int, b: int, c: int, d: int) -> ints = w2(w2(s, i, a, b), i + 2, c, d);
fn w6(s: ints, i: int, a: int, b: int, c: int, d: int, e: int, f: int) -> ints = w2(w4(s, i, a, b, c, d), i + 4, e, f);
fn w8(s: ints, i: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int, h: int) -> ints = w4(w4(s, i, a, b, c, d), i + 4, e, f, g, h);

fn rec(s: ints, idx: int, n: int, exp: int) -> ints =
    let s1 = check_cfg(s, n) in
    let got = (rd(s1, 1) == 0) ? 1 : 0 in
    let ok = (got == exp) ? 1 : 0 in
    wr(s1, 400 + idx, ok);

// Helpers for common strings
fn s_opt_o(s: ints, i: int) -> ints = w1(w8(s, i, 111, 112, 116, 105, 111, 110, 115, 32), i + 8, 123);
fn s_close(s: ints, i: int) -> ints = w2(s, i, 125, 59);
fn s_rec_p(s: ints, i: int) -> ints = w2(w8(s, i, 114, 101, 99, 117, 114, 115, 105, 111), i + 8, 110, 32);
fn s_fwd_p(s: ints, i: int) -> ints = w8(s, i, 102, 111, 114, 119, 97, 114, 100, 32);
fn s_inc_p(s: ints, i: int) -> ints = w8(s, i, 105, 110, 99, 108, 117, 100, 101, 32);
fn s_dir_p(s: ints, i: int) -> ints = w2(w8(s, i, 100, 105, 114, 101, 99, 116, 111, 114), i + 8, 121, 32);
fn s_fil_p(s: ints, i: int) -> ints = w1(w4(s, i, 102, 105, 108, 101), i + 4, 32);
fn s_typ_p(s: ints, i: int) -> ints = w1(w4(s, i, 116, 121, 112, 101), i + 4, 32);
fn s_dns_p(s: ints, i: int) -> ints = w2(w8(w8(s, i, 100, 110, 115, 115, 101, 99, 45, 118), i + 8, 97, 108, 105, 100, 97, 116, 105, 111), i + 16, 110, 32);
fn s_aq_p(s: ints, i: int) -> ints = w4(w8(s, i, 97, 108, 108, 111, 119, 45, 113, 117), i + 8, 101, 114, 121, 32);
fn s_ar_p(s: ints, i: int) -> ints = w8(w8(s, i, 97, 108, 108, 111, 119, 45, 114, 101), i + 8, 99, 117, 114, 115, 105, 111, 110, 32);
fn s_lon_p(s: ints, i: int) -> ints = w2(w8(s, i, 108, 105, 115, 116, 101, 110, 45, 111), i + 8, 110, 32);
fn s_l6_p(s: ints, i: int) -> ints = w1(w4(w8(s, i, 108, 105, 115, 116, 101, 110, 45, 111), i + 8, 110, 45, 118, 54), i + 12, 32);
fn s_fwr_p(s: ints, i: int) -> ints = w3(w8(s, i, 102, 111, 114, 119, 97, 114, 100, 101), i + 8, 114, 115, 32);
fn s_zone_o(s: ints, i: int) -> ints = w6(w8(s, i, 122, 111, 110, 101, 32, 34, 97, 46), i + 8, 99, 34, 32, 73, 78, 32);
fn s_acl_o(s: ints, i: int) -> ints = w1(w8(s, i, 97, 99, 108, 32, 34, 108, 34, 32), i + 8, 123);
fn s_log_o(s: ints, i: int) -> ints = w1(w8(s, i, 108, 111, 103, 103, 105, 110, 103, 32), i + 8, 123);
fn s_ctl_o(s: ints, i: int) -> ints = w2(w8(s, i, 99, 111, 110, 116, 114, 111, 108, 115), i + 8, 32, 123);

// 20 Valid vectors (0..19)
fn run_a(s0: ints) -> ints =
    // 0: empty
    let s = rec(s0, 0, 0, 1) in
    // 1: '#' comment
    let s = rec(w4(s, 0, 35, 32, 97, 10), 1, 4, 1) in
    // 2: '//' comment
    let s = rec(w4(s, 0, 47, 47, 97, 10), 2, 4, 1) in
    // 3: '/* ok */' comment
    let s = rec(w8(s, 0, 47, 42, 32, 111, 107, 32, 42, 47), 3, 8, 1) in
    // 4: blank + CRLF
    let s = rec(w4(s, 0, 32, 9, 13, 10), 4, 4, 1) in
    // 5: options {};
    let s = rec(s_close(s_opt_o(s, 0), 9), 5, 11, 1) in
    // 6: options { recursion yes; };
    let s = rec(s_close(w4(s_rec_p(s_opt_o(s, 0), 9), 19, 121, 101, 115, 59), 23), 6, 25, 1) in
    // 7: options { recursion no; };
    let s = rec(s_close(w3(s_rec_p(s_opt_o(s, 0), 9), 19, 110, 111, 59), 22), 7, 24, 1) in
    // 8: options { dnssec-validation auto; };
    let s = rec(s_close(w1(w4(s_dns_p(s_opt_o(s, 0), 9), 27, 97, 117, 116, 111), 31, 59), 32), 8, 34, 1) in
    // 9: options { forward only; };
    let s = rec(s_close(w1(w4(s_fwd_p(s_opt_o(s, 0), 9), 17, 111, 110, 108, 121), 21, 59), 22), 9, 24, 1) in
    // 10: options { forward first; };
    rec(s_close(w6(s_fwd_p(s_opt_o(s, 0), 9), 17, 102, 105, 114, 115, 116, 59), 23), 10, 25, 1);

fn run_b(s0: ints) -> ints =
    // 11: options { directory "/var/cache/bind"; };
    let s = rec(s_close(w6(s_dir_p(s_opt_o(s0, 0), 9), 19, 34, 47, 118, 34, 59, 32), 25), 11, 27, 1) in
    // 12: options { allow-query { any; }; };
    let s = rec(s_close(w8(s_aq_p(s_opt_o(s, 0), 9), 21, 123, 32, 97, 110, 121, 59, 125, 59), 29), 12, 31, 1) in
    // 13: options { allow-recursion { any; }; };
    let s = rec(s_close(w8(s_ar_p(s_opt_o(s, 0), 9), 25, 123, 32, 97, 110, 121, 59, 125, 59), 33), 13, 35, 1) in
    // 14: options { listen-on { any; }; };
    let s = rec(s_close(w8(s_lon_p(s_opt_o(s, 0), 9), 19, 123, 32, 97, 110, 121, 59, 125, 59), 27), 14, 29, 1) in
    // 15: options { listen-on-v6 { none; }; };
    let s = rec(s_close(w8(s_l6_p(s_opt_o(s, 0), 9), 22, 123, 110, 111, 110, 101, 59, 125, 59), 30), 15, 32, 1) in
    // 16: options { forwarders { 1.1.1.1; }; };
    let s = rec(s_close(w4(w8(s_fwr_p(s_opt_o(s, 0), 9), 20, 123, 49, 46, 49, 46, 49, 46, 49), 28, 59, 125, 59, 32), 32), 16, 34, 1) in
    // 17: include "/a";
    let s = rec(w1(w4(s_inc_p(s, 0), 8, 34, 47, 97, 34), 12, 59), 17, 13, 1) in
    // 18: zone "a.c" IN { type primary; file "z"; };
    let s = w1(s_zone_o(s, 0), 14, 123) in
    let s = w8(s_typ_p(s, 15), 20, 112, 114, 105, 109, 97, 114, 121, 59) in
    let s = s_close(w4(s_fil_p(s, 28), 33, 34, 122, 34, 59), 37) in
    let s = rec(s, 18, 39, 1) in
    // 19: acl/logging/controls empty blocks
    let s = s_close(s_acl_o(s, 0), 9) in
    let s = s_close(s_log_o(s, 11), 20) in
    let s = s_close(s_ctl_o(s, 22), 32) in
    rec(s, 19, 34, 1);

// 24 Invalid vectors (20..43)
fn run_c(s0: ints) -> ints =
    // 20: unknown keyword "bogus yes;"
    let s = rec(w2(w8(s0, 0, 98, 111, 103, 117, 115, 32, 121, 101), 8, 115, 59), 20, 10, 0) in
    // 21: unclosed options {
    let s = rec(s_opt_o(s, 0), 21, 9, 0) in
    // 22: options {} missing ';'
    let s = rec(w1(s_opt_o(s, 0), 9, 125), 22, 10, 0) in
    // 23: stray };
    let s = rec(s_close(s, 0), 23, 2, 0) in
    // 24: recursion maybe;
    let s = rec(w6(s_rec_p(s, 0), 10, 109, 97, 121, 98, 101, 59), 24, 16, 0) in
    // 25: dnssec-validation maybe;
    let s = rec(w6(s_dns_p(s, 0), 18, 109, 97, 121, 98, 101, 59), 25, 24, 0) in
    // 26: forward both;
    let s = rec(w1(w4(s_fwd_p(s, 0), 8, 98, 111, 116, 104), 12, 59), 26, 13, 0) in
    // 27: type bad;
    let s = rec(w4(s_typ_p(s, 0), 5, 98, 97, 100, 59), 27, 9, 0) in
    // 28: missing ';' after recursion yes
    let s = rec(w3(s_rec_p(s, 0), 10, 121, 101, 115), 28, 13, 0) in
    // 29: empty value "recursion ;"
    let s = rec(w1(s_rec_p(s, 0), 10, 59), 29, 11, 0) in
    // 30: unclosed string include "/a;
    let s = rec(w4(s_inc_p(s, 0), 8, 34, 47, 97, 59), 30, 12, 0) in
    // 31: unclosed /* comment
    rec(w4(s, 0, 47, 42, 32, 97), 31, 4, 0);

fn run_d(s0: ints) -> ints =
    // 32: stray '/' without '/' or '*'
    let s = rec(w2(s0, 0, 47, 97), 32, 2, 0) in
    // 33: control byte \x07 in comment
    let s = rec(w4(s, 0, 35, 97, 7, 10), 33, 4, 0) in
    // 34: control byte \x01 at start
    let s = rec(w1(s, 0, 1), 34, 1, 0) in
    // 35: bare CR without LF
    let s = rec(w4(s, 0, 35, 97, 13, 35), 35, 4, 0) in
    // 36: trailing bare CR at EOF
    let s = rec(w3(s, 0, 35, 97, 13), 36, 3, 0) in
    // 37: list brace on non-list directive "recursion { any; };"
    let s = rec(w8(s_rec_p(s, 0), 10, 123, 32, 97, 110, 121, 59, 125, 59), 37, 18, 0) in
    // 38: missing ';' after list closing '}'
    let s = rec(w6(s_aq_p(s, 0), 12, 123, 97, 110, 121, 59, 125), 38, 18, 0) in
    // 39: unclosed list brace
    let s = rec(w4(s_aq_p(s, 0), 12, 123, 97, 59, 32), 39, 16, 0) in
    // 40: trailing garbage after '}' before ';'
    let s = rec(w4(s_opt_o(s, 0), 9, 125, 97, 59, 10), 40, 13, 0) in
    // 41: trailing garbage after directive value before ';'
    let s = rec(w6(s_rec_p(s, 0), 10, 121, 101, 115, 32, 97, 59), 41, 16, 0) in
    // 42: unclosed quoted zone name
    let s = rec(w6(s, 0, 122, 111, 110, 101, 32, 34), 42, 6, 0) in
    // 43: invalid char '@' at start
    let s = rec(w1(s, 0, 64), 43, 1, 0) in
    let s1 = wr(wr(s, 500, 0), 501, 0) in
    let s2 = iterate(sum_ok, 44, s1, 0) in
    let p = rd(s2, 500) in
    let f = rd(s2, 501) in
    let t = p + f in
    let a = (f == 0 && p == 44) ? 1 : 0 in
    wr(wr(wr(wr(wr(s2, 0, 1111051843), 1, p), 2, f), 3, t), 4, a);

fn sum_ok(s: ints, i: int, p: int) -> ints =
    let ok = rd(s, 400 + i) in
    let sp = rd(s, 500) in
    let sf = rd(s, 501) in
    wr(wr(s, 500, sp + ok), 501, sf + (1 - ok));

fn main(s: ints) -> ints = run_d(run_c(run_b(run_a(s))));
