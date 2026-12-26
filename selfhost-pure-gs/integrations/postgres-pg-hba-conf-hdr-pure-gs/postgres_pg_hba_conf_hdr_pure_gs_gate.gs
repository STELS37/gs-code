// postgres_pg_hba_conf_hdr_pure_gs_gate.gs
// PostgreSQL pg_hba.conf client authentication rules table validator in pure GS zero-libc ELF64.

// Slot map:
//   0: magic 0x50474842 ("PGHB")
//   1: PASS count
//   2: FAIL count
//   3: TOTAL count
//   4: ALL_OK (1 iff FAIL==0 && PASS==TOTAL && TOTAL>=42)
// 100: err_code (0=OK, 1=empty, 2=ctrl, 3=unterm_quote, 4=unknown_type, 5=arity, 6=bad_cidr, 7=bad_auth, 8=limit)
// 101: state (0=ws, 1=unquoted, 2=in_dquote, 3=in_squote, 4=comment, 9=err)
// 102: tok_count on current line (max 8)
// 103: cur_tok_start
// 104: cur_tok_len
// 105: cur_tok_quoted
// 106: rule_count
// 107: buf_len
// 108: esc
// 110..117: token start offsets on current line
// 120..127: token lengths on current line
// 130..137: token quoted flags on current line
// 140..147: token valid_ipv4_cidr flag (1=valid, 0=invalid)
// 150: c_ok (1 while current token still matches IPv4 CIDR grammar)
// 151: c_val (current octet or prefix numeric value)
// 152: c_digs (digits in current octet/prefix)
// 153: c_dots (dots seen, max 3)
// 154: c_slashes (slashes seen, max 1)
// 300..343: per-vector pass flag (1=PASS, 0=FAIL)
// 400..443: per-vector actual err_code
// 500..755: input byte buffer (up to 256 bytes)

fn gb(s: ints, off: int) -> int = ints_get(s, 500 + off, 0);

fn sb(s: ints, off: int, val: int) -> ints = ints_set(s, 500 + off, val);

fn lc(b: int) -> int = (b >= 65 && b <= 90) ? (b + 32) : b;

fn lb(s: ints, off: int) -> int = lc(gb(s, off));

fn is_allowed(b: int) -> int =
    ((b >= 32 && b <= 126) || b == 9 || b == 10 || b == 13) ? 1 : 0;

fn set_err(s: ints, code: int) -> ints =
    let s1 = ints_set(s, 101, 9) in
    ints_set(s1, 100, code);

fn reset_cidr(s: ints) -> ints =
    let s1 = ints_set(s, 150, 1) in
    let s2 = ints_set(s1, 151, 0) in
    let s3 = ints_set(s2, 152, 0) in
    let s4 = ints_set(s3, 153, 0) in
    ints_set(s4, 154, 0);

fn init_parser(s: ints, blen: int) -> ints =
    let s1 = ints_set(s, 100, 0) in
    let s2 = ints_set(s1, 101, 0) in
    let s3 = ints_set(s2, 102, 0) in
    let s4 = ints_set(s3, 103, 0) in
    let s5 = ints_set(s4, 104, 0) in
    let s6 = ints_set(s5, 105, 0) in
    let s7 = ints_set(s6, 106, 0) in
    let s8 = ints_set(s7, 107, blen) in
    let s9 = ints_set(s8, 108, 0) in
    reset_cidr(s9);

fn m3(s: ints, o: int, l: int, a: int, b: int, c: int) -> int =
    (l == 3 && lb(s, o) == a && lb(s, o + 1) == b && lb(s, o + 2) == c) ? 1 : 0;

fn m4(s: ints, o: int, l: int, a: int, b: int, c: int, d: int) -> int =
    (l == 4 && lb(s, o) == a && lb(s, o + 1) == b && lb(s, o + 2) == c && lb(s, o + 3) == d) ? 1 : 0;

fn m5(s: ints, o: int, l: int, a: int, b: int, c: int, d: int, e: int) -> int =
    (l == 5 && lb(s, o) == a && lb(s, o + 1) == b && lb(s, o + 2) == c && lb(s, o + 3) == d && lb(s, o + 4) == e) ? 1 : 0;

fn m6(s: ints, o: int, l: int, a: int, b: int, c: int, d: int, e: int, f: int) -> int =
    (l == 6 && lb(s, o) == a && lb(s, o + 1) == b && lb(s, o + 2) == c && lb(s, o + 3) == d && lb(s, o + 4) == e && lb(s, o + 5) == f) ? 1 : 0;

fn m7(s: ints, o: int, l: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
    (l == 7 && lb(s, o) == a && lb(s, o + 1) == b && lb(s, o + 2) == c && lb(s, o + 3) == d && lb(s, o + 4) == e && lb(s, o + 5) == f && lb(s, o + 6) == g) ? 1 : 0;

fn p6(s: ints, o: int, a: int, b: int, c: int, d: int, e: int, f: int) -> int =
    (lb(s, o) == a && lb(s, o + 1) == b && lb(s, o + 2) == c && lb(s, o + 3) == d && lb(s, o + 4) == e && lb(s, o + 5) == f) ? 1 : 0;

fn p7(s: ints, o: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
    (lb(s, o) == a && lb(s, o + 1) == b && lb(s, o + 2) == c && lb(s, o + 3) == d && lb(s, o + 4) == e && lb(s, o + 5) == f && lb(s, o + 6) == g) ? 1 : 0;

fn p5(s: ints, o: int, a: int, b: int, c: int, d: int, e: int) -> int =
    (lb(s, o) == a && lb(s, o + 1) == b && lb(s, o + 2) == c && lb(s, o + 3) == d && lb(s, o + 4) == e) ? 1 : 0;

fn p4(s: ints, o: int, a: int, b: int, c: int, d: int) -> int =
    (lb(s, o) == a && lb(s, o + 1) == b && lb(s, o + 2) == c && lb(s, o + 3) == d) ? 1 : 0;

// Rule type IDs: 1=local, 2=host, 3=hostssl, 4=hostnossl, 0=unknown
fn type_id(s: ints, o: int, l: int) -> int =
    m5(s, o, l, 108, 111, 99, 97, 108) == 1 ? 1 :
    m4(s, o, l, 104, 111, 115, 116) == 1 ? 2 :
    m7(s, o, l, 104, 111, 115, 116, 115, 115, 108) == 1 ? 3 :
    (l == 9 && p4(s, o, 104, 111, 115, 116) == 1 && p5(s, o + 4, 110, 111, 115, 115, 108) == 1) ? 4 :
    0;

// Allowlisted auth methods: peer, scram-sha-256, md5, reject, cert, trust, ident
fn is_auth_ok(s: ints, o: int, l: int) -> int =
    (m4(s, o, l, 112, 101, 101, 114) == 1 ||
     (l == 13 && p6(s, o, 115, 99, 114, 97, 109, 45) == 1 && p7(s, o + 6, 115, 104, 97, 45, 50, 53, 54) == 1) ||
     m3(s, o, l, 109, 100, 53) == 1 ||
     m6(s, o, l, 114, 101, 106, 101, 99, 116) == 1 ||
     m4(s, o, l, 99, 101, 114, 116) == 1 ||
     m5(s, o, l, 116, 114, 117, 115, 116) == 1 ||
     m5(s, o, l, 105, 100, 101, 110, 116) == 1) ? 1 : 0;

// Streaming IPv4 CIDR state machine updated per byte of token
fn cidr_bad(s: ints) -> ints = ints_set(s, 150, 0);

fn cidr_digit(s: ints, b: int) -> ints =
    let val = ints_get(s, 151, 0) in
    let digs = ints_get(s, 152, 0) in
    let sl = ints_get(s, 154, 0) in
    let nval = val * 10 + (b - 48) in
    let ndigs = digs + 1 in
    let lim_d = sl == 0 ? 3 : 2 in
    let lim_v = sl == 0 ? 255 : 32 in
    (ndigs > lim_d || nval > lim_v) ? cidr_bad(s) :
    let s1 = ints_set(s, 151, nval) in
    ints_set(s1, 152, ndigs);

fn cidr_dot(s: ints) -> ints =
    let digs = ints_get(s, 152, 0) in
    let dots = ints_get(s, 153, 0) in
    let sl = ints_get(s, 154, 0) in
    (sl != 0 || dots >= 3 || digs <= 0) ? cidr_bad(s) :
    let s1 = ints_set(s, 153, dots + 1) in
    let s2 = ints_set(s1, 151, 0) in
    ints_set(s2, 152, 0);

fn cidr_slash(s: ints) -> ints =
    let digs = ints_get(s, 152, 0) in
    let dots = ints_get(s, 153, 0) in
    let sl = ints_get(s, 154, 0) in
    (sl != 0 || dots != 3 || digs <= 0) ? cidr_bad(s) :
    let s1 = ints_set(s, 154, 1) in
    let s2 = ints_set(s1, 151, 0) in
    ints_set(s2, 152, 0);

fn cidr_step(s: ints, b: int) -> ints =
    let ok = ints_get(s, 150, 0) in
    ok == 0 ? s :
    (b >= 48 && b <= 57) ? cidr_digit(s, b) :
    b == 46 ? cidr_dot(s) :
    b == 47 ? cidr_slash(s) :
    cidr_bad(s);

fn cidr_is_valid(s: ints) -> int =
    let ok = ints_get(s, 150, 0) in
    let val = ints_get(s, 151, 0) in
    let digs = ints_get(s, 152, 0) in
    let dots = ints_get(s, 153, 0) in
    let sl = ints_get(s, 154, 0) in
    (ok == 1 && dots == 3 && sl == 1 && digs > 0 && val <= 32) ? 1 : 0;

fn push_tok_ok(s: ints, start: int, len: int, qflag: int) -> ints =
    let tc = ints_get(s, 102, 0) in
    let cv = cidr_is_valid(s) in
    let s1 = ints_set(s, 110 + tc, start) in
    let s2 = ints_set(s1, 120 + tc, len) in
    let s3 = ints_set(s2, 130 + tc, qflag) in
    let s4 = ints_set(s3, 140 + tc, cv) in
    let s5 = ints_set(s4, 102, tc + 1) in
    let s6 = reset_cidr(s5) in
    ints_set(s6, 101, 0);

fn push_tok(s: ints, start: int, len: int, qflag: int) -> ints =
    let tc = ints_get(s, 102, 0) in
    tc >= 8 ? set_err(s, 8) : push_tok_ok(s, start, len, qflag);

fn validate_line(s: ints) -> ints =
    let st = ints_get(s, 101, 0) in
    st == 9 ? s :
    let tc = ints_get(s, 102, 0) in
    tc == 0 ? s :
    let o0 = ints_get(s, 110, 0) in
    let l0 = ints_get(s, 120, 0) in
    let tid = type_id(s, o0, l0) in
    let o3 = ints_get(s, 113, 0) in
    let l3 = ints_get(s, 123, 0) in
    let c3 = ints_get(s, 143, 0) in
    let o4 = ints_get(s, 114, 0) in
    let l4 = ints_get(s, 124, 0) in
    let ec =
        tid == 0 ? 4 :
        tid == 1 ? (tc != 4 ? 5 : is_auth_ok(s, o3, l3) == 1 ? 0 : 7) :
        tc != 5 ? 5 :
        c3 != 1 ? 6 :
        is_auth_ok(s, o4, l4) == 1 ? 0 : 7
    in
    ec != 0 ? set_err(s, ec) :
    let dc = ints_get(s, 106, 0) in
    let s1 = ints_set(s, 106, dc + 1) in
    let s2 = ints_set(s1, 102, 0) in
    ints_set(s2, 101, 0);

fn finish_tok_and_line(s: ints) -> ints =
    let st = ints_get(s, 101, 0) in
    st == 9 ? s :
    (st == 2 || st == 3) ? set_err(s, 3) :
    let s1 = st == 1 ? push_tok(s, ints_get(s, 103, 0), ints_get(s, 104, 0), 0) : s in
    let s2 = ints_get(s1, 101, 0) == 9 ? s1 : validate_line(s1) in
    ints_get(s2, 101, 0) == 9 ? s2 : ints_set(s2, 101, 0);

fn add_tok_char(s: ints, b: int) -> ints =
    let len = ints_get(s, 104, 0) in
    let s1 = ints_set(s, 104, len + 1) in
    cidr_step(s1, b);

fn step_ws_dquote(s: ints, i: int) -> ints =
    let s1 = ints_set(s, 101, 2) in
    let s2 = ints_set(s1, 103, i + 1) in
    let s3 = ints_set(s2, 104, 0) in
    let s4 = ints_set(s3, 105, 1) in
    let s5 = ints_set(s4, 108, 0) in
    reset_cidr(s5);

fn step_ws_squote(s: ints, i: int) -> ints =
    let s1 = ints_set(s, 101, 3) in
    let s2 = ints_set(s1, 103, i + 1) in
    let s3 = ints_set(s2, 104, 0) in
    let s4 = ints_set(s3, 105, 2) in
    reset_cidr(s4);

fn step_ws_word(s: ints, i: int, b: int) -> ints =
    let s1 = ints_set(s, 101, 1) in
    let s2 = ints_set(s1, 103, i) in
    let s3 = ints_set(s2, 104, 1) in
    let s4 = ints_set(s3, 105, 0) in
    let s5 = reset_cidr(s4) in
    cidr_step(s5, b);

fn step_ws(s: ints, i: int, b: int) -> ints =
    b == 32 ? s :
    b == 9 ? s :
    b == 35 ? ints_set(s, 101, 4) :
    b == 34 ? step_ws_dquote(s, i) :
    b == 39 ? step_ws_squote(s, i) :
    step_ws_word(s, i, b);

fn step_unquoted(s: ints, b: int) -> ints =
    b == 32 ? push_tok(s, ints_get(s, 103, 0), ints_get(s, 104, 0), 0) :
    b == 9 ? push_tok(s, ints_get(s, 103, 0), ints_get(s, 104, 0), 0) :
    b == 34 ? set_err(s, 3) :
    b == 39 ? set_err(s, 3) :
    add_tok_char(s, b);

fn step_dquote_unesc(s: ints, b: int) -> ints =
    let s1 = ints_set(s, 108, 0) in
    add_tok_char(s1, b);

fn step_dquote_esc(s: ints) -> ints =
    let s1 = ints_set(s, 108, 1) in
    add_tok_char(s1, 92);

fn step_dquote(s: ints, b: int) -> ints =
    let esc = ints_get(s, 108, 0) in
    esc == 1 ? step_dquote_unesc(s, b) :
    b == 92 ? step_dquote_esc(s) :
    b == 34 ? push_tok(s, ints_get(s, 103, 0), ints_get(s, 104, 0), 1) :
    add_tok_char(s, b);

fn step_squote(s: ints, b: int) -> ints =
    b == 39 ? push_tok(s, ints_get(s, 103, 0), ints_get(s, 104, 0), 2) :
    add_tok_char(s, b);

fn step_byte(s: ints, i: int, p: int) -> ints =
    let st = ints_get(s, 101, 0) in
    st == 9 ? s :
    let b = gb(s, i) in
    is_allowed(b) == 0 ? set_err(s, 2) :
    (b == 10 || b == 13) ? finish_tok_and_line(s) :
    st == 0 ? step_ws(s, i, b) :
    st == 1 ? step_unquoted(s, b) :
    st == 2 ? step_dquote(s, b) :
    st == 3 ? step_squote(s, b) :
    s;

fn parse_buf(s: ints, blen: int) -> ints =
    let s0 = init_parser(s, blen) in
    let s1 = iterate(step_byte, blen, s0, 0) in
    let s2 = finish_tok_and_line(s1) in
    ints_get(s2, 101, 0) == 9 ? s2 :
    ints_get(s2, 106, 0) == 0 ? set_err(s2, 1) : s2;

fn rec_vec(s: ints, idx: int, blen: int, exp_err: int) -> ints =
    let p = ints_get(s, 1, 0) in
    let f = ints_get(s, 2, 0) in
    let t = ints_get(s, 3, 0) in
    let r = parse_buf(s, blen) in
    let got = ints_get(r, 100, 0) in
    let ok = got == exp_err ? 1 : 0 in
    let r1 = ints_set(r, 300 + idx, ok) in
    let r2 = ints_set(r1, 400 + idx, got) in
    let r3 = ints_set(r2, 1, p + ok) in
    let r4 = ints_set(r3, 2, f + (1 - ok)) in
    ints_set(r4, 3, t + 1);

// Compact byte-writer helpers
fn w4(s: ints, o: int, a: int, b: int, c: int, d: int) -> ints =
    sb(sb(sb(sb(s, o, a), o + 1, b), o + 2, c), o + 3, d);

fn w5(s: ints, o: int, a: int, b: int, c: int, d: int, e: int) -> ints =
    sb(w4(s, o, a, b, c, d), o + 4, e);

fn w6(s: ints, o: int, a: int, b: int, c: int, d: int, e: int, f: int) -> ints =
    sb(w5(s, o, a, b, c, d, e), o + 5, f);

fn w7(s: ints, o: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> ints =
    sb(w6(s, o, a, b, c, d, e, f), o + 6, g);

fn w8(s: ints, o: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int, h: int) -> ints =
    sb(w7(s, o, a, b, c, d, e, f, g), o + 7, h);

// Prefix writers
fn wr_loc(s: ints, o: int) -> ints = w6(s, o, 108, 111, 99, 97, 108, 32); // "local " (6)
fn wr_hst(s: ints, o: int) -> ints = w5(s, o, 104, 111, 115, 116, 32); // "host " (5)
fn wr_ssl(s: ints, o: int) -> ints = w8(s, o, 104, 111, 115, 116, 115, 115, 108, 32); // "hostssl " (8)
fn wr_nos(s: ints, o: int) -> ints = w5(w5(s, o, 104, 111, 115, 116, 110), o + 5, 111, 115, 115, 108, 32); // "hostnossl " (10)
fn wr_aa(s: ints, o: int) -> ints = w6(s, o, 97, 32, 98, 32, 32, 32); // wait: use exact 4-byte "a b "
fn wr_ab(s: ints, o: int) -> ints = w4(s, o, 97, 32, 98, 32); // "a b " (4)
fn wr_au(s: ints, o: int) -> ints = w8(s, o, 97, 108, 108, 32, 97, 108, 108, 32); // "all all " (8)
fn wr_c24(s: ints, o: int) -> ints = w8(w4(s, o, 49, 48, 46, 48), o + 4, 46, 48, 46, 48, 47, 50, 52, 32); // "10.0.0.0/24 " (12)
fn wr_c32(s: ints, o: int) -> ints = w8(w6(s, o, 49, 50, 55, 46, 48, 46), o + 6, 48, 46, 49, 47, 51, 50, 32, 32); // "127.0.0.1/32  " (14)
fn wr_c0(s: ints, o: int) -> ints = w6(w4(s, o, 48, 46, 48, 46), o + 4, 48, 46, 48, 47, 48, 32); // "0.0.0.0/0 " (10)
fn wr_scram(s: ints, o: int) -> ints =
    w7(w6(s, o, 115, 99, 114, 97, 109, 45), o + 6, 115, 104, 97, 45, 50, 53, 54); // 13

// Helper to write "host a b 10.0.0.0/24 <auth>" (21 + auth_len)
fn wr_h(s: ints, o: int) -> ints = wr_c24(wr_ab(wr_hst(s, o), o + 5), o + 9);
// Helper to write "local a b " (10)
fn wr_l(s: ints, o: int) -> ints = wr_ab(wr_loc(s, o), o + 6);

fn run_tests_a(s: ints) -> ints =
    // 0: local a b peer (14) -> OK
    let s0 = rec_vec(w4(wr_l(s, 0), 10, 112, 101, 101, 114), 0, 14, 0) in
    // 1: local all all peer (18) -> OK
    let s1 = rec_vec(w4(wr_au(wr_loc(s0, 0), 6), 14, 112, 101, 101, 114), 1, 18, 0) in
    // 2: local a b trust (15) -> OK
    let s2 = rec_vec(w5(wr_l(s1, 0), 10, 116, 114, 117, 115, 116), 2, 15, 0) in
    // 3: local a b ident (15) -> OK
    let s3 = rec_vec(w5(wr_l(s2, 0), 10, 105, 100, 101, 110, 116), 3, 15, 0) in
    // 4: local a b md5 (13) -> OK
    let s4 = rec_vec(w4(wr_l(s3, 0), 10, 109, 100, 53, 10), 4, 14, 0) in
    // 5: local a b reject\r\n (18) -> OK
    let s5 = rec_vec(w8(wr_l(s4, 0), 10, 114, 101, 106, 101, 99, 116, 13, 10), 5, 18, 0) in
    // 6: local a b cert (14) -> OK
    let s6 = rec_vec(w4(wr_l(s5, 0), 10, 99, 101, 114, 116), 6, 14, 0) in
    // 7: local a b scram-sha-256 (23) -> OK
    let s7 = rec_vec(wr_scram(wr_l(s6, 0), 10), 7, 23, 0) in
    // 8: host a b 10.0.0.0/24 md5 (24) -> OK
    let s8 = rec_vec(w4(wr_h(s7, 0), 21, 109, 100, 53, 10), 8, 25, 0) in
    // 9: host a b 10.0.0.0/24 scram-sha-256 (34) -> OK
    let s9 = rec_vec(wr_scram(wr_h(s8, 0), 21), 9, 34, 0) in
    // 10: host a b 127.0.0.1/32 reject (29) -> OK (note wr_c32 writes 14 B incl trailing 2 spaces)
    let s10 = rec_vec(w6(wr_c32(wr_ab(wr_hst(s9, 0), 5), 9), 23, 114, 101, 106, 101, 99, 116), 10, 29, 0) in
    // 11: host a b 0.0.0.0/0 reject (25) -> OK
    let s11 = rec_vec(w6(wr_c0(wr_ab(wr_hst(s10, 0), 5), 9), 19, 114, 101, 106, 101, 99, 116), 11, 25, 0) in
    // 12: host a b 192.168.1.0/24 trust (29) -> OK
    let s12 = rec_vec(w5(w5(w6(w5(wr_ab(wr_hst(s11, 0), 5), 9, 49, 57, 50, 46, 49), 14, 54, 56, 46, 49, 46, 48), 20, 47, 50, 52, 32, 116), 25, 114, 117, 115, 116, 10), 12, 30, 0) in
    // 13: host a b 255.255.255.255/32 cert (33) -> OK
    let t13 = w8(w8(wr_ab(wr_hst(s12, 0), 5), 9, 50, 53, 53, 46, 50, 53, 53, 46), 17, 50, 53, 53, 46, 50, 53, 53, 47) in
    let s13 = rec_vec(w8(t13, 25, 51, 50, 32, 99, 101, 114, 116, 10), 13, 33, 0) in
    // 14: hostssl a b 10.0.0.0/24 cert (28) -> OK
    let s14 = rec_vec(w4(wr_c24(wr_ab(wr_ssl(s13, 0), 8), 12), 24, 99, 101, 114, 116), 14, 28, 0) in
    // 15: hostssl a b 10.0.0.0/24 scram-sha-256 (37) -> OK
    rec_vec(wr_scram(wr_c24(wr_ab(wr_ssl(s14, 0), 8), 12), 24), 15, 37, 0);

fn run_tests_b(s: ints) -> ints =
    // 16: hostnossl a b 10.0.0.0/24 reject (32) -> OK
    let s16 = rec_vec(w6(wr_c24(wr_ab(wr_nos(s, 0), 10), 14), 26, 114, 101, 106, 101, 99, 116), 16, 32, 0) in
    // 17: hostnossl a b 0.0.0.0/0 reject (30) -> OK
    let s17 = rec_vec(w6(wr_c0(wr_ab(wr_nos(s16, 0), 10), 14), 24, 114, 101, 106, 101, 99, 116), 17, 30, 0) in
    // 18: LOCAL a b PEER (case-insensitive) (14) -> OK
    let s18 = rec_vec(w4(wr_ab(w6(s17, 0, 76, 79, 67, 65, 76, 32), 6), 10, 80, 69, 69, 82), 18, 14, 0) in
    // 19: HOST a b 10.0.0.0/24 MD5 (24) -> OK
    let s19 = rec_vec(w4(wr_c24(wr_ab(w5(s18, 0, 72, 79, 83, 84, 32), 5), 9), 21, 77, 68, 53, 10), 19, 25, 0) in
    // 20: comment + rule (20) -> OK
    let s20 = rec_vec(w4(wr_l(w6(s19, 0, 35, 32, 104, 98, 97, 10), 6), 16, 112, 101, 101, 114), 20, 20, 0) in
    // 21: blank lines + rule (18) -> OK
    let s21 = rec_vec(w4(wr_l(w4(s20, 0, 10, 13, 10, 32), 4), 14, 112, 101, 101, 114), 21, 18, 0) in
    // 22: quoted db/user: local "db1" 'u1' peer (23) -> OK
    let t22 = w8(wr_loc(s21, 0), 6, 34, 100, 98, 49, 34, 32, 39, 117) in
    let s22 = rec_vec(w8(t22, 14, 49, 39, 32, 112, 101, 101, 114, 10), 22, 22, 0) in
    // 23: comma-separated db/user: local a,b c,d peer (18) -> OK
    let t23 = w8(wr_loc(s22, 0), 6, 97, 44, 98, 32, 99, 44, 100, 32) in
    let s23 = rec_vec(w4(t23, 14, 112, 101, 101, 114), 23, 18, 0) in
    // 24: tab-separated: local\ta\tb\tpeer (14) -> OK
    let t24 = w8(w6(s23, 0, 108, 111, 99, 97, 108, 9), 6, 97, 9, 98, 9, 112, 101, 101, 114) in
    let s24 = rec_vec(t24, 24, 14, 0) in
    // 25: multi-line LF (40) -> OK
    let t25a = w5(wr_l(s24, 0), 10, 112, 101, 101, 114, 10) in
    let t25b = w4(wr_h(t25a, 15), 36, 109, 100, 53, 10) in
    let s25 = rec_vec(t25b, 25, 40, 0) in
    // 26: host a b 10.0.0.0/8 ident (25) -> OK
    let t26 = w7(w8(wr_ab(wr_hst(s25, 0), 5), 9, 49, 48, 46, 48, 46, 48, 46, 48), 17, 47, 56, 32, 105, 100, 101, 110) in
    let s26 = rec_vec(sb(t26, 24, 116), 26, 25, 0) in
    // 27: host a b 172.16.0.0/12 md5 (26) -> OK
    let t27 = w8(w8(wr_ab(wr_hst(s26, 0), 5), 9, 49, 55, 50, 46, 49, 54, 46, 48), 17, 46, 48, 47, 49, 50, 32, 109, 100) in
    let s27 = rec_vec(sb(t27, 25, 53), 27, 26, 0) in
    // 28: host a b 1.2.3.4/1 reject (24) -> OK
    let t28 = w8(w8(wr_ab(wr_hst(s27, 0), 5), 9, 49, 46, 50, 46, 51, 46, 52, 47), 17, 49, 32, 114, 101, 106, 101, 99, 116) in
    let s28 = rec_vec(t28, 28, 25, 0) in
    // 29: hostssl a b 127.0.0.1/32 trust (30) -> OK
    let t29 = w5(wr_c32(wr_ab(wr_ssl(s28, 0), 8), 12), 26, 116, 114, 117, 115, 116) in
    rec_vec(t29, 29, 31, 0);

fn run_tests_c(s: ints) -> ints =
    // 30: empty file (0) -> err=1
    let s30 = rec_vec(s, 30, 0, 1) in
    // 31: comments & whitespace only (9) -> err=1
    let s31 = rec_vec(w5(w4(s30, 0, 35, 32, 120, 13), 4, 10, 32, 9, 10, 32), 31, 9, 1) in
    // 32: control byte NUL (14) -> err=2
    let s32 = rec_vec(w4(wr_l(s31, 0), 10, 112, 0, 101, 114), 32, 14, 2) in
    // 33: control byte BEL (14) -> err=2
    let s33 = rec_vec(w4(wr_l(s32, 0), 10, 112, 101, 101, 7), 33, 14, 2) in
    // 34: unterminated double quote (10) -> err=3
    let s34 = rec_vec(w4(wr_loc(s33, 0), 6, 34, 97, 98, 99), 34, 10, 3) in
    // 35: unknown type: remote a b peer (15) -> err=4
    let s35 = rec_vec(w4(wr_ab(w7(s34, 0, 114, 101, 109, 111, 116, 101, 32), 7), 11, 112, 101, 101, 114), 35, 15, 4) in
    // 36: local wrong arity (3 fields): local a b (9) -> err=5
    let s36 = rec_vec(wr_l(s35, 0), 36, 9, 5) in
    // 37: host wrong arity (4 fields): host a b md5 (12) -> err=5
    let s37 = rec_vec(w4(wr_ab(wr_hst(s36, 0), 5), 9, 109, 100, 53, 10), 37, 13, 5) in
    // 38: invalid IPv4 octet 256: host a b 256.0.0.1/24 md5 (27) -> err=6
    let t38 = w8(w8(wr_ab(wr_hst(s37, 0), 5), 9, 50, 53, 54, 46, 48, 46, 48, 46), 17, 49, 47, 50, 52, 32, 109, 100, 53) in
    let s38 = rec_vec(t38, 38, 25, 6) in
    // 39: invalid CIDR prefix 33: host a b 10.0.0.0/33 md5 (24) -> err=6
    let t39 = w8(w8(wr_ab(wr_hst(s38, 0), 5), 9, 49, 48, 46, 48, 46, 48, 46, 48), 17, 47, 51, 51, 32, 109, 100, 53, 10) in
    let s39 = rec_vec(t39, 39, 25, 6) in
    // 40: missing CIDR prefix: host a b 10.0.0.0 md5 (21) -> err=6
    let t40 = w8(w4(wr_ab(wr_hst(s39, 0), 5), 9, 49, 48, 46, 48), 13, 46, 48, 46, 48, 32, 109, 100, 53) in
    let s40 = rec_vec(t40, 40, 21, 6) in
    // 41: malformed IPv4 (2 dots): host a b 10.0.0/24 md5 (22) -> err=6
    let t41 = w8(w5(wr_ab(wr_hst(s40, 0), 5), 9, 49, 48, 46, 48, 46), 14, 48, 47, 50, 52, 32, 109, 100, 53) in
    let s41 = rec_vec(t41, 41, 22, 6) in
    // 42: unknown auth on local: local a b password (18) -> err=7
    let s42 = rec_vec(w8(wr_l(s41, 0), 10, 112, 97, 115, 115, 119, 111, 114, 100), 42, 18, 7) in
    // 43: unknown auth on host: host a b 10.0.0.0/24 ldap (25) -> err=7
    rec_vec(w4(wr_h(s42, 0), 21, 108, 100, 97, 112), 43, 25, 7);

fn main(s: ints) -> ints =
    let s0 = ints_set(s, 0, 1346848834) in // 0x50474842 ("PGHB")
    let s1 = ints_set(s0, 1, 0) in
    let s2 = ints_set(s1, 2, 0) in
    let s3 = ints_set(s2, 3, 0) in
    let s4 = ints_set(s3, 4, 0) in
    let s5 = run_tests_a(s4) in
    let s6 = run_tests_b(s5) in
    let s7 = run_tests_c(s6) in
    let pass = ints_get(s7, 1, 0) in
    let fail = ints_get(s7, 2, 0) in
    let tot = ints_get(s7, 3, 0) in
    let ok = (fail == 0 && pass == tot && tot >= 42) ? 1 : 0 in
    ints_set(s7, 4, ok);
