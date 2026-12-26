// mosquitto_conf_mqtt_hdr_pure_gs_gate.gs
// Eclipse Mosquitto mosquitto.conf broker configuration validator in pure GS zero-libc ELF64.

// Slot map:
//   0: magic 0x4d515443 ("MQTC")
//   1: PASS count
//   2: FAIL count
//   3: TOTAL count
//   4: ALL_OK (1 iff FAIL==0 && PASS==TOTAL && TOTAL>=42)
// 100: err_code (0=OK, 1=empty, 2=ctrl, 3=unterm_quote, 4=unknown_dir, 5=arity, 6=range/num, 7=bool/enum, 8=path/limit)
// 101: state (0=ws, 1=unquoted, 2=in_dquote, 3=in_squote, 4=comment, 9=err)
// 102: tok_count on current line (max 8)
// 103: cur_tok_start
// 104: cur_tok_len
// 105: cur_tok_quoted (0=no, 1=dquote, 2=squote)
// 106: dir_count
// 107: buf_len
// 108: esc
// 109: prev_dot (1 if previous byte in current token was '.')
// 110..117: token start offsets on current line
// 118: cur_dotdot (1 if current token contains "..")
// 120..127: token lengths on current line
// 130..137: token quoted flags on current line
// 140..147: token has_dotdot flags on current line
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
    let s10 = ints_set(s9, 109, 0) in
    ints_set(s10, 118, 0);

// Exact case-insensitive ASCII token match helpers (max arity <= 12)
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

fn m8(s: ints, o: int, l: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int, h: int) -> int =
    (l == 8 && lb(s, o) == a && lb(s, o + 1) == b && lb(s, o + 2) == c && lb(s, o + 3) == d && lb(s, o + 4) == e && lb(s, o + 5) == f && lb(s, o + 6) == g && lb(s, o + 7) == h) ? 1 : 0;

fn p8(s: ints, o: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int, h: int) -> int =
    (lb(s, o) == a && lb(s, o + 1) == b && lb(s, o + 2) == c && lb(s, o + 3) == d &&
     lb(s, o + 4) == e && lb(s, o + 5) == f && lb(s, o + 6) == g && lb(s, o + 7) == h) ? 1 : 0;

fn p4(s: ints, o: int, a: int, b: int, c: int, d: int) -> int =
    (lb(s, o) == a && lb(s, o + 1) == b && lb(s, o + 2) == c && lb(s, o + 3) == d) ? 1 : 0;

fn p5(s: ints, o: int, a: int, b: int, c: int, d: int, e: int) -> int =
    (lb(s, o) == a && lb(s, o + 1) == b && lb(s, o + 2) == c && lb(s, o + 3) == d && lb(s, o + 4) == e) ? 1 : 0;

fn p6(s: ints, o: int, a: int, b: int, c: int, d: int, e: int, f: int) -> int =
    (lb(s, o) == a && lb(s, o + 1) == b && lb(s, o + 2) == c && lb(s, o + 3) == d && lb(s, o + 4) == e && lb(s, o + 5) == f) ? 1 : 0;

fn p7(s: ints, o: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
    (lb(s, o) == a && lb(s, o + 1) == b && lb(s, o + 2) == c && lb(s, o + 3) == d && lb(s, o + 4) == e && lb(s, o + 5) == f && lb(s, o + 6) == g) ? 1 : 0;

fn m_listener(s: ints, o: int, l: int) -> int =
    m8(s, o, l, 108, 105, 115, 116, 101, 110, 101, 114);

fn m_protocol(s: ints, o: int, l: int) -> int =
    m8(s, o, l, 112, 114, 111, 116, 111, 99, 111, 108);

fn m_allow_anon(s: ints, o: int, l: int) -> int =
    (l == 15 &&
     p8(s, o, 97, 108, 108, 111, 119, 95, 97, 110) == 1 &&
     p7(s, o + 8, 111, 110, 121, 109, 111, 117, 115) == 1) ? 1 : 0;

fn m_persistence(s: ints, o: int, l: int) -> int =
    (l == 11 &&
     p6(s, o, 112, 101, 114, 115, 105, 115) == 1 &&
     p5(s, o + 6, 116, 101, 110, 99, 101) == 1) ? 1 : 0;

fn m_log_dest(s: ints, o: int, l: int) -> int =
    m8(s, o, l, 108, 111, 103, 95, 100, 101, 115, 116);

fn m_log_type(s: ints, o: int, l: int) -> int =
    m8(s, o, l, 108, 111, 103, 95, 116, 121, 112, 101);

fn m_max_conn(s: ints, o: int, l: int) -> int =
    (l == 15 &&
     p8(s, o, 109, 97, 120, 95, 99, 111, 110, 110) == 1 &&
     p7(s, o + 8, 101, 99, 116, 105, 111, 110, 115) == 1) ? 1 : 0;

fn m_max_qmsg(s: ints, o: int, l: int) -> int =
    (l == 19 &&
     p8(s, o, 109, 97, 120, 95, 113, 117, 101, 117) == 1 &&
     p6(s, o + 8, 101, 100, 95, 109, 101, 115) == 1 &&
     p5(s, o + 14, 115, 97, 103, 101, 115) == 1) ? 1 : 0;

fn m_pers_loc(s: ints, o: int, l: int) -> int =
    (l == 20 &&
     p8(s, o, 112, 101, 114, 115, 105, 115, 116, 101) == 1 &&
     p6(s, o + 8, 110, 99, 101, 95, 108, 111) == 1 &&
     p6(s, o + 14, 99, 97, 116, 105, 111, 110) == 1) ? 1 : 0;

fn dir_id(s: ints, o: int, l: int) -> int =
    m_listener(s, o, l) == 1 ? 1 :
    m_protocol(s, o, l) == 1 ? 2 :
    m_allow_anon(s, o, l) == 1 ? 3 :
    m_persistence(s, o, l) == 1 ? 4 :
    m_log_dest(s, o, l) == 1 ? 5 :
    m_log_type(s, o, l) == 1 ? 6 :
    m_max_conn(s, o, l) == 1 ? 7 :
    m_max_qmsg(s, o, l) == 1 ? 8 :
    m_pers_loc(s, o, l) == 1 ? 9 : 0;

fn is_bool(s: ints, o: int, l: int) -> int =
    (m4(s, o, l, 116, 114, 117, 101) == 1 ||
     m5(s, o, l, 102, 97, 108, 115, 101) == 1) ? 1 : 0;

fn is_proto(s: ints, o: int, l: int) -> int =
    (m4(s, o, l, 109, 113, 116, 116) == 1 ||
     (l == 10 && p5(s, o, 119, 101, 98, 115, 111) == 1 && p5(s, o + 5, 99, 107, 101, 116, 115) == 1)) ? 1 : 0;

fn is_log_dest(s: ints, o: int, l: int) -> int =
    (m6(s, o, l, 115, 116, 100, 111, 117, 116) == 1 ||
     m6(s, o, l, 115, 116, 100, 101, 114, 114) == 1 ||
     m6(s, o, l, 115, 121, 115, 108, 111, 103) == 1 ||
     m4(s, o, l, 110, 111, 110, 101) == 1) ? 1 : 0;

fn is_log_type(s: ints, o: int, l: int) -> int =
    (m5(s, o, l, 101, 114, 114, 111, 114) == 1 ||
     m7(s, o, l, 119, 97, 114, 110, 105, 110, 103) == 1 ||
     m6(s, o, l, 110, 111, 116, 105, 99, 101) == 1 ||
     (l == 11 && p6(s, o, 105, 110, 102, 111, 114, 109) == 1 && p5(s, o + 6, 97, 116, 105, 111, 110) == 1) ||
     m3(s, o, l, 97, 108, 108) == 1) ? 1 : 0;

fn d_at(s: ints, o: int, l: int, idx: int) -> int =
    idx >= l ? -2 :
    let b = gb(s, o + idx) in
    (b >= 48 && b <= 57) ? (b - 48) : -1;

fn uint_step(acc: int, d: int) -> int =
    acc < 0 ? -1 :
    d == -2 ? acc :
    d == -1 ? -1 :
    acc * 10 + d;

fn parse_uint(s: ints, o: int, l: int) -> int =
    (l <= 0 || l > 9) ? -1 :
    let a0 = uint_step(0, d_at(s, o, l, 0)) in
    let a1 = uint_step(a0, d_at(s, o, l, 1)) in
    let a2 = uint_step(a1, d_at(s, o, l, 2)) in
    let a3 = uint_step(a2, d_at(s, o, l, 3)) in
    let a4 = uint_step(a3, d_at(s, o, l, 4)) in
    let a5 = uint_step(a4, d_at(s, o, l, 5)) in
    let a6 = uint_step(a5, d_at(s, o, l, 6)) in
    let a7 = uint_step(a6, d_at(s, o, l, 7)) in
    uint_step(a7, d_at(s, o, l, 8));

fn chk_range_1_65535(s: ints, o: int, l: int) -> int =
    let v = parse_uint(s, o, l) in
    (v >= 1 && v <= 65535) ? 0 : 6;

fn chk_range_0_65535(s: ints, o: int, l: int) -> int =
    let v = parse_uint(s, o, l) in
    (v >= 0 && v <= 65535) ? 0 : 6;

fn chk_max_conn(s: ints, o: int, l: int) -> int =
    (l == 2 && gb(s, o) == 45 && gb(s, o + 1) == 49) ? 0 :
    chk_range_1_65535(s, o, l);

fn chk_abs_path(s: ints, o: int, l: int, dotdot: int) -> int =
    (l <= 0 || gb(s, o) != 47 || dotdot != 0) ? 8 : 0;

fn push_tok_ok(s: ints, start: int, len: int, qflag: int) -> ints =
    let tc = ints_get(s, 102, 0) in
    let dd = ints_get(s, 118, 0) in
    let s1 = ints_set(s, 110 + tc, start) in
    let s2 = ints_set(s1, 120 + tc, len) in
    let s3 = ints_set(s2, 130 + tc, qflag) in
    let s4 = ints_set(s3, 140 + tc, dd) in
    let s5 = ints_set(s4, 102, tc + 1) in
    let s6 = ints_set(s5, 109, 0) in
    let s7 = ints_set(s6, 118, 0) in
    ints_set(s7, 101, 0);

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
    let id = dir_id(s, o0, l0) in
    let o1 = ints_get(s, 111, 0) in
    let l1 = ints_get(s, 121, 0) in
    let dd1 = ints_get(s, 141, 0) in
    let ec =
        id == 0 ? 4 :
        id == 1 ? ((tc == 2 || tc == 3) ? chk_range_1_65535(s, o1, l1) : 5) :
        id == 2 ? (tc != 2 ? 5 : is_proto(s, o1, l1) == 1 ? 0 : 7) :
        id == 3 ? (tc != 2 ? 5 : is_bool(s, o1, l1) == 1 ? 0 : 7) :
        id == 4 ? (tc != 2 ? 5 : is_bool(s, o1, l1) == 1 ? 0 : 7) :
        id == 5 ? (tc != 2 ? 5 : is_log_dest(s, o1, l1) == 1 ? 0 : 7) :
        id == 6 ? (tc != 2 ? 5 : is_log_type(s, o1, l1) == 1 ? 0 : 7) :
        id == 7 ? (tc != 2 ? 5 : chk_max_conn(s, o1, l1)) :
        id == 8 ? (tc != 2 ? 5 : chk_range_0_65535(s, o1, l1)) :
        id == 9 ? (tc != 2 ? 5 : chk_abs_path(s, o1, l1, dd1)) : 4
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

fn add_char_dot(s: ints, b: int) -> ints =
    let len = ints_get(s, 104, 0) in
    let pd = ints_get(s, 109, 0) in
    let is_d = b == 46 ? 1 : 0 in
    let dd = ints_get(s, 118, 0) in
    let new_dd = (pd == 1 && is_d == 1) ? 1 : dd in
    let s1 = ints_set(s, 104, len + 1) in
    let s2 = ints_set(s1, 109, is_d) in
    ints_set(s2, 118, new_dd);

fn step_ws_dquote(s: ints, i: int) -> ints =
    let s1 = ints_set(s, 101, 2) in
    let s2 = ints_set(s1, 103, i + 1) in
    let s3 = ints_set(s2, 104, 0) in
    let s4 = ints_set(s3, 105, 1) in
    let s5 = ints_set(s4, 108, 0) in
    let s6 = ints_set(s5, 109, 0) in
    ints_set(s6, 118, 0);

fn step_ws_squote(s: ints, i: int) -> ints =
    let s1 = ints_set(s, 101, 3) in
    let s2 = ints_set(s1, 103, i + 1) in
    let s3 = ints_set(s2, 104, 0) in
    let s4 = ints_set(s3, 105, 2) in
    let s5 = ints_set(s4, 109, 0) in
    ints_set(s5, 118, 0);

fn step_ws_word(s: ints, i: int, b: int) -> ints =
    let is_d = b == 46 ? 1 : 0 in
    let s1 = ints_set(s, 101, 1) in
    let s2 = ints_set(s1, 103, i) in
    let s3 = ints_set(s2, 104, 1) in
    let s4 = ints_set(s3, 105, 0) in
    let s5 = ints_set(s4, 109, is_d) in
    ints_set(s5, 118, 0);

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
    add_char_dot(s, b);

fn step_dquote_unesc(s: ints, b: int) -> ints =
    let s1 = ints_set(s, 108, 0) in
    add_char_dot(s1, b);

fn step_dquote_esc(s: ints) -> ints =
    let s1 = ints_set(s, 108, 1) in
    add_char_dot(s1, 92);

fn step_dquote(s: ints, b: int) -> ints =
    let esc = ints_get(s, 108, 0) in
    esc == 1 ? step_dquote_unesc(s, b) :
    b == 92 ? step_dquote_esc(s) :
    b == 34 ? push_tok(s, ints_get(s, 103, 0), ints_get(s, 104, 0), 1) :
    add_char_dot(s, b);

fn step_squote(s: ints, b: int) -> ints =
    b == 39 ? push_tok(s, ints_get(s, 103, 0), ints_get(s, 104, 0), 2) :
    add_char_dot(s, b);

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

// Directive prefix writers (including trailing space)
fn wr_lst(s: ints, o: int) -> ints = w5(w4(s, o, 108, 105, 115, 116), o + 4, 101, 110, 101, 114, 32); // 9
fn wr_pro(s: ints, o: int) -> ints = w5(w4(s, o, 112, 114, 111, 116), o + 4, 111, 99, 111, 108, 32); // 9
fn wr_aan(s: ints, o: int) -> ints =
    w8(w8(s, o, 97, 108, 108, 111, 119, 95, 97, 110), o + 8, 111, 110, 121, 109, 111, 117, 115, 32); // 16
fn wr_per(s: ints, o: int) -> ints =
    w6(w6(s, o, 112, 101, 114, 115, 105, 115), o + 6, 116, 101, 110, 99, 101, 32); // 12
fn wr_lds(s: ints, o: int) -> ints = w5(w4(s, o, 108, 111, 103, 95), o + 4, 100, 101, 115, 116, 32); // 9
fn wr_lty(s: ints, o: int) -> ints = w5(w4(s, o, 108, 111, 103, 95), o + 4, 116, 121, 112, 101, 32); // 9
fn wr_mcn(s: ints, o: int) -> ints =
    w8(w8(s, o, 109, 97, 120, 95, 99, 111, 110, 110), o + 8, 101, 99, 116, 105, 111, 110, 115, 32); // 16
fn wr_mqm(s: ints, o: int) -> ints =
    w6(w6(w8(s, o, 109, 97, 120, 95, 113, 117, 101, 117), o + 8, 101, 100, 95, 109, 101, 115), o + 14, 115, 97, 103, 101, 115, 32); // 20
fn wr_plo(s: ints, o: int) -> ints =
    w7(w6(w8(s, o, 112, 101, 114, 115, 105, 115, 116, 101), o + 8, 110, 99, 101, 95, 108, 111), o + 14, 99, 97, 116, 105, 111, 110, 32); // 21

fn run_tests_a(s: ints) -> ints =
    // 0: listener 1883 (13) -> OK
    let s0 = rec_vec(w4(wr_lst(s, 0), 9, 49, 56, 56, 51), 0, 13, 0) in
    // 1: listener 1 (10) -> OK
    let s1 = rec_vec(sb(wr_lst(s0, 0), 9, 49), 1, 10, 0) in
    // 2: listener 65535 (14) -> OK
    let s2 = rec_vec(w5(wr_lst(s1, 0), 9, 54, 53, 53, 51, 53), 2, 14, 0) in
    // 3: listener 8883 127.0.0.1 (23) -> OK
    let s3 = rec_vec(w5(w5(w4(wr_lst(s2, 0), 9, 56, 56, 56, 51), 13, 32, 49, 50, 55, 46), 18, 48, 46, 48, 46, 49), 3, 23, 0) in
    // 4: LISTENER 1883 (case-insensitive) (13) -> OK
    let s4 = rec_vec(w4(w5(w4(s3, 0, 76, 73, 83, 84), 4, 69, 78, 69, 82, 32), 9, 49, 56, 56, 51), 4, 13, 0) in
    // 5: protocol mqtt (13) -> OK
    let s5 = rec_vec(w4(wr_pro(s4, 0), 9, 109, 113, 116, 116), 5, 13, 0) in
    // 6: protocol websockets (19) -> OK
    let s6 = rec_vec(w5(w5(wr_pro(s5, 0), 9, 119, 101, 98, 115, 111), 14, 99, 107, 101, 116, 115), 6, 19, 0) in
    // 7: allow_anonymous true\n (21) -> OK
    let s7 = rec_vec(w5(wr_aan(s6, 0), 16, 116, 114, 117, 101, 10), 7, 21, 0) in
    // 8: allow_anonymous false\r\n (23) -> OK
    let s8 = rec_vec(w7(wr_aan(s7, 0), 16, 102, 97, 108, 115, 101, 13, 10), 8, 23, 0) in
    // 9: persistence true (16) -> OK
    let s9 = rec_vec(w4(wr_per(s8, 0), 12, 116, 114, 117, 101), 9, 16, 0) in
    // 10: persistence false\n (18) -> OK
    let s10 = rec_vec(w6(wr_per(s9, 0), 12, 102, 97, 108, 115, 101, 10), 10, 18, 0) in
    // 11: log_dest stdout (15) -> OK
    let s11 = rec_vec(w6(wr_lds(s10, 0), 9, 115, 116, 100, 111, 117, 116), 11, 15, 0) in
    // 12: log_dest stderr (15) -> OK
    let s12 = rec_vec(w6(wr_lds(s11, 0), 9, 115, 116, 100, 101, 114, 114), 12, 15, 0) in
    // 13: log_dest syslog (15) -> OK
    let s13 = rec_vec(w6(wr_lds(s12, 0), 9, 115, 121, 115, 108, 111, 103), 13, 15, 0) in
    // 14: log_dest none (13) -> OK
    let s14 = rec_vec(w4(wr_lds(s13, 0), 9, 110, 111, 110, 101), 14, 13, 0) in
    // 15: log_type error (14) -> OK
    rec_vec(w5(wr_lty(s14, 0), 9, 101, 114, 114, 111, 114), 15, 14, 0);

fn run_tests_b(s: ints) -> ints =
    // 16: log_type warning (16) -> OK
    let s16 = rec_vec(w7(wr_lty(s, 0), 9, 119, 97, 114, 110, 105, 110, 103), 16, 16, 0) in
    // 17: log_type notice (15) -> OK
    let s17 = rec_vec(w6(wr_lty(s16, 0), 9, 110, 111, 116, 105, 99, 101), 17, 15, 0) in
    // 18: log_type information (20) -> OK
    let s18 = rec_vec(w5(w6(wr_lty(s17, 0), 9, 105, 110, 102, 111, 114, 109), 15, 97, 116, 105, 111, 110), 18, 20, 0) in
    // 19: log_type all (12) -> OK
    let s19 = rec_vec(w4(wr_lty(s18, 0), 9, 97, 108, 108, 10), 19, 13, 0) in
    // 20: max_connections -1 (18) -> OK
    let s20 = rec_vec(w4(wr_mcn(s19, 0), 16, 45, 49, 13, 10), 20, 20, 0) in
    // 21: max_connections 1 (17) -> OK
    let s21 = rec_vec(sb(wr_mcn(s20, 0), 16, 49), 21, 17, 0) in
    // 22: max_connections 65535 (21) -> OK
    let s22 = rec_vec(w5(wr_mcn(s21, 0), 16, 54, 53, 53, 51, 53), 22, 21, 0) in
    // 23: max_queued_messages 0 (21) -> OK
    let s23 = rec_vec(sb(wr_mqm(s22, 0), 20, 48), 23, 21, 0) in
    // 24: max_queued_messages 1000 (24) -> OK
    let s24 = rec_vec(w4(wr_mqm(s23, 0), 20, 49, 48, 48, 48), 24, 24, 0) in
    // 25: max_queued_messages 65535 (25) -> OK
    let s25 = rec_vec(w5(wr_mqm(s24, 0), 20, 54, 53, 53, 51, 53), 25, 25, 0) in
    // 26: persistence_location /var/lib/m/ (32) -> OK
    let s26 = rec_vec(w5(w6(wr_plo(s25, 0), 21, 47, 118, 97, 114, 47, 108), 27, 105, 98, 47, 109, 47), 26, 32, 0) in
    // 27: persistence_location "/tmp/mq" (30) -> OK (quoted abs path)
    let s27 = rec_vec(w4(w5(wr_plo(s26, 0), 21, 34, 47, 116, 109, 112), 26, 47, 109, 113, 34), 27, 30, 0) in
    // 28: blank lines + comment + listener 1883 (21) -> OK
    let s28 = rec_vec(w4(wr_lst(w8(s27, 0, 35, 32, 99, 102, 103, 10, 10, 32), 8), 17, 49, 56, 56, 51), 28, 21, 0) in
    // 29: multi-line: "listener 1883\nallow_anonymous false\n" (36) -> OK
    let t29a = w5(wr_lst(s28, 0), 9, 49, 56, 56, 51, 10) in
    let t29b = w6(wr_aan(t29a, 14), 30, 102, 97, 108, 115, 101, 10) in
    rec_vec(t29b, 29, 36, 0);

fn run_tests_c(s: ints) -> ints =
    // 30: empty file (0) -> err=1
    let s30 = rec_vec(s, 30, 0, 1) in
    // 31: comments & blanks only (9) -> err=1
    let s31 = rec_vec(w5(w4(s30, 0, 35, 32, 97, 13), 4, 10, 32, 9, 10, 32), 31, 9, 1) in
    // 32: control byte NUL (13) -> err=2
    let s32 = rec_vec(w4(wr_lst(s31, 0), 9, 49, 0, 56, 51), 32, 13, 2) in
    // 33: control byte BEL (13) -> err=2
    let s33 = rec_vec(w4(wr_lst(s32, 0), 9, 49, 56, 56, 7), 33, 13, 2) in
    // 34: unterminated double quote (25) -> err=3
    let s34 = rec_vec(w4(wr_plo(s33, 0), 21, 34, 47, 97, 98), 34, 25, 3) in
    // 35: unknown directive: foo bar (7) -> err=4
    let s35 = rec_vec(w7(s34, 0, 102, 111, 111, 32, 98, 97, 114), 35, 7, 4) in
    // 36: missing argument: listener (8) -> err=5
    let s36 = rec_vec(w8(s35, 0, 108, 105, 115, 116, 101, 110, 101, 114), 36, 8, 5) in
    // 37: listener 0 (10) -> err=6
    let s37 = rec_vec(sb(wr_lst(s36, 0), 9, 48), 37, 10, 6) in
    // 38: listener 65536 (14) -> err=6
    let s38 = rec_vec(w5(wr_lst(s37, 0), 9, 54, 53, 53, 51, 54), 38, 14, 6) in
    // 39: max_connections 0 (17) -> err=6
    let s39 = rec_vec(sb(wr_mcn(s38, 0), 16, 48), 39, 17, 6) in
    // 40: max_queued_messages 65536 (25) -> err=6
    let s40 = rec_vec(w5(wr_mqm(s39, 0), 20, 54, 53, 53, 51, 54), 40, 25, 6) in
    // 41: allow_anonymous yes (invalid bool) (19) -> err=7
    let s41 = rec_vec(w4(wr_aan(s40, 0), 16, 121, 101, 115, 10), 41, 20, 7) in
    // 42: log_dest file (invalid enum) (13) -> err=7
    let s42 = rec_vec(w4(wr_lds(s41, 0), 9, 102, 105, 108, 101), 42, 13, 7) in
    // 43: persistence_location /var/../etc (33) -> err=8 (dotdot traversal)
    rec_vec(w6(w6(wr_plo(s42, 0), 21, 47, 118, 97, 114, 47, 46), 27, 46, 47, 101, 116, 99, 10), 43, 33, 8);

fn main(s: ints) -> ints =
    let s0 = ints_set(s, 0, 1297175619) in // 0x4d515443 ("MQTC")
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
