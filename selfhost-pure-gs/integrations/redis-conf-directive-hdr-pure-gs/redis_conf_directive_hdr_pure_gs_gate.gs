// redis_conf_directive_hdr_pure_gs_gate.gs
// Redis redis.conf directive parser & bounds validator in pure GS zero-libc ELF64.

// Slot map:
//   0: magic 0x52444346 ("RDCF")
//   1: PASS count
//   2: FAIL count
//   3: TOTAL count
//   4: ALL_OK (1 iff FAIL==0 && PASS==TOTAL && TOTAL>=42)
// 100: err_code (0=OK, 1=empty, 2=ctrl, 3=unterm_quote, 4=unknown_dir, 5=arity, 6=range/num, 7=enum, 8=limit)
// 101: state (0=ws, 1=unquoted, 2=in_dquote, 3=in_squote, 4=comment, 9=err)
// 102: tok_count on current line (max 8)
// 103: cur_tok_start
// 104: cur_tok_len
// 105: cur_tok_quoted (0=no, 1=dquote, 2=squote)
// 106: dir_count (total valid directive lines seen)
// 107: buf_len
// 108: esc (1 if previous char inside dquote was backslash)
// 109: line_count
// 110..117: token start offsets on current line
// 120..127: token lengths on current line
// 130..137: token quoted flags on current line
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
    ints_set(s9, 109, 0);

fn m2(s: ints, o: int, l: int, a: int, b: int) -> int =
    (l == 2 && lb(s, o) == a && lb(s, o + 1) == b) ? 1 : 0;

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

fn m9(s: ints, o: int, l: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int, h: int, i: int) -> int =
    (l == 9 && lb(s, o) == a && lb(s, o + 1) == b && lb(s, o + 2) == c && lb(s, o + 3) == d && lb(s, o + 4) == e && lb(s, o + 5) == f && lb(s, o + 6) == g && lb(s, o + 7) == h && lb(s, o + 8) == i) ? 1 : 0;

fn m10(s: ints, o: int, l: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int, h: int, i: int, j: int) -> int =
    (l == 10 && lb(s, o) == a && lb(s, o + 1) == b && lb(s, o + 2) == c && lb(s, o + 3) == d && lb(s, o + 4) == e && lb(s, o + 5) == f && lb(s, o + 6) == g && lb(s, o + 7) == h && lb(s, o + 8) == i && lb(s, o + 9) == j) ? 1 : 0;

fn m11(s: ints, o: int, l: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int, h: int, i: int, j: int, k: int) -> int =
    (l == 11 && lb(s, o) == a && lb(s, o + 1) == b && lb(s, o + 2) == c && lb(s, o + 3) == d && lb(s, o + 4) == e && lb(s, o + 5) == f && lb(s, o + 6) == g && lb(s, o + 7) == h && lb(s, o + 8) == i && lb(s, o + 9) == j && lb(s, o + 10) == k) ? 1 : 0;

fn m12(s: ints, o: int, l: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int, h: int, i: int, j: int, k: int, n: int) -> int =
    (l == 12 && lb(s, o) == a && lb(s, o + 1) == b && lb(s, o + 2) == c && lb(s, o + 3) == d && lb(s, o + 4) == e && lb(s, o + 5) == f && lb(s, o + 6) == g && lb(s, o + 7) == h && lb(s, o + 8) == i && lb(s, o + 9) == j && lb(s, o + 10) == k && lb(s, o + 11) == n) ? 1 : 0;

fn m13(s: ints, o: int, l: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int, h: int, i: int, j: int, k: int, n: int, p: int) -> int =
    (l == 13 && lb(s, o) == a && lb(s, o + 1) == b && lb(s, o + 2) == c && lb(s, o + 3) == d && lb(s, o + 4) == e && lb(s, o + 5) == f && lb(s, o + 6) == g && lb(s, o + 7) == h && lb(s, o + 8) == i && lb(s, o + 9) == j && lb(s, o + 10) == k && lb(s, o + 11) == n && lb(s, o + 12) == p) ? 1 : 0;

fn m14(s: ints, o: int, l: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int, h: int, i: int, j: int, k: int, n: int, p: int, q: int) -> int =
    (l == 14 && lb(s, o) == a && lb(s, o + 1) == b && lb(s, o + 2) == c && lb(s, o + 3) == d && lb(s, o + 4) == e && lb(s, o + 5) == f && lb(s, o + 6) == g && lb(s, o + 7) == h && lb(s, o + 8) == i && lb(s, o + 9) == j && lb(s, o + 10) == k && lb(s, o + 11) == n && lb(s, o + 12) == p && lb(s, o + 13) == q) ? 1 : 0;

fn m15(s: ints, o: int, l: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int, h: int, i: int, j: int, k: int, n: int, p: int, q: int, r: int) -> int =
    (l == 15 && lb(s, o) == a && lb(s, o + 1) == b && lb(s, o + 2) == c && lb(s, o + 3) == d && lb(s, o + 4) == e && lb(s, o + 5) == f && lb(s, o + 6) == g && lb(s, o + 7) == h && lb(s, o + 8) == i && lb(s, o + 9) == j && lb(s, o + 10) == k && lb(s, o + 11) == n && lb(s, o + 12) == p && lb(s, o + 13) == q && lb(s, o + 14) == r) ? 1 : 0;

fn m_mem_policy_dir(s: ints, o: int, l: int) -> int =
    (l == 16 &&
     m8(s, o, 8, 109, 97, 120, 109, 101, 109, 111, 114) == 1 &&
     m8(s, o + 8, 8, 121, 45, 112, 111, 108, 105, 99, 121) == 1) ? 1 : 0;

fn dir_id(s: ints, o: int, l: int) -> int =
    m4(s, o, l, 112, 111, 114, 116) == 1 ? 1 :
    m4(s, o, l, 98, 105, 110, 100) == 1 ? 2 :
    m14(s, o, l, 112, 114, 111, 116, 101, 99, 116, 101, 100, 45, 109, 111, 100, 101) == 1 ? 3 :
    m7(s, o, l, 116, 105, 109, 101, 111, 117, 116) == 1 ? 4 :
    m13(s, o, l, 116, 99, 112, 45, 107, 101, 101, 112, 97, 108, 105, 118, 101) == 1 ? 5 :
    m9(s, o, l, 100, 97, 116, 97, 98, 97, 115, 101, 115) == 1 ? 6 :
    m8(s, o, l, 108, 111, 103, 108, 101, 118, 101, 108) == 1 ? 7 :
    m9(s, o, l, 100, 97, 101, 109, 111, 110, 105, 122, 101) == 1 ? 8 :
    m9(s, o, l, 109, 97, 120, 109, 101, 109, 111, 114, 121) == 1 ? 9 :
    m_mem_policy_dir(s, o, l) == 1 ? 10 :
    m10(s, o, l, 97, 112, 112, 101, 110, 100, 111, 110, 108, 121) == 1 ? 11 :
    m11(s, o, l, 97, 112, 112, 101, 110, 100, 102, 115, 121, 110, 99) == 1 ? 12 :
    m4(s, o, l, 115, 97, 118, 101) == 1 ? 13 : 0;

fn is_yes_no(s: ints, o: int, l: int) -> int =
    (m3(s, o, l, 121, 101, 115) == 1 || m2(s, o, l, 110, 111) == 1) ? 1 : 0;

fn is_loglevel(s: ints, o: int, l: int) -> int =
    (m5(s, o, l, 100, 101, 98, 117, 103) == 1 ||
     m7(s, o, l, 118, 101, 114, 98, 111, 115, 101) == 1 ||
     m6(s, o, l, 110, 111, 116, 105, 99, 101) == 1 ||
     m7(s, o, l, 119, 97, 114, 110, 105, 110, 103) == 1) ? 1 : 0;

fn is_appendfsync(s: ints, o: int, l: int) -> int =
    (m6(s, o, l, 97, 108, 119, 97, 121, 115) == 1 ||
     m8(s, o, l, 101, 118, 101, 114, 121, 115, 101, 99) == 1 ||
     m2(s, o, l, 110, 111) == 1) ? 1 : 0;

fn is_mem_policy(s: ints, o: int, l: int) -> int =
    (m12(s, o, l, 118, 111, 108, 97, 116, 105, 108, 101, 45, 108, 114, 117) == 1 ||
     m11(s, o, l, 97, 108, 108, 107, 101, 121, 115, 45, 108, 114, 117) == 1 ||
     m12(s, o, l, 118, 111, 108, 97, 116, 105, 108, 101, 45, 108, 102, 117) == 1 ||
     m11(s, o, l, 97, 108, 108, 107, 101, 121, 115, 45, 108, 102, 117) == 1 ||
     m15(s, o, l, 118, 111, 108, 97, 116, 105, 108, 101, 45, 114, 97, 110, 100, 111, 109) == 1 ||
     m14(s, o, l, 97, 108, 108, 107, 101, 121, 115, 45, 114, 97, 110, 100, 111, 109) == 1 ||
     m12(s, o, l, 118, 111, 108, 97, 116, 105, 108, 101, 45, 116, 116, 108) == 1 ||
     m10(s, o, l, 110, 111, 101, 118, 105, 99, 116, 105, 111, 110) == 1) ? 1 : 0;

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

fn is_mem_unit1(b: int) -> int = (b == 98 || b == 107 || b == 109 || b == 103) ? 1 : 0;

fn is_mem_unit2(b0: int, b1: int) -> int =
    (b1 == 98 && (b0 == 107 || b0 == 109 || b0 == 103)) ? 1 : 0;

fn valid_maxmemory(s: ints, o: int, l: int) -> int =
    l <= 0 ? 0 :
    parse_uint(s, o, l) >= 0 ? 1 :
    (l >= 2 && is_mem_unit1(lb(s, o + l - 1)) == 1 && parse_uint(s, o, l - 1) >= 0) ? 1 :
    (l >= 3 && is_mem_unit2(lb(s, o + l - 2), lb(s, o + l - 1)) == 1 && parse_uint(s, o, l - 2) >= 0) ? 1 : 0;

fn push_tok_ok(s: ints, start: int, len: int, qflag: int) -> ints =
    let tc = ints_get(s, 102, 0) in
    let s1 = ints_set(s, 110 + tc, start) in
    let s2 = ints_set(s1, 120 + tc, len) in
    let s3 = ints_set(s2, 130 + tc, qflag) in
    let s4 = ints_set(s3, 102, tc + 1) in
    ints_set(s4, 101, 0);

fn push_tok(s: ints, start: int, len: int, qflag: int) -> ints =
    let tc = ints_get(s, 102, 0) in
    tc >= 8 ? set_err(s, 8) : push_tok_ok(s, start, len, qflag);

fn chk_port(s: ints, o1: int, l1: int) -> int =
    let v = parse_uint(s, o1, l1) in
    (v >= 0 && v <= 65535) ? 0 : 6;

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
    let q1 = ints_get(s, 131, 0) in
    let o2 = ints_get(s, 112, 0) in
    let l2 = ints_get(s, 122, 0) in
    let ec =
        id == 0 ? 4 :
        id == 1 ? (tc != 2 ? 5 : chk_port(s, o1, l1)) :
        id == 2 ? (tc < 2 ? 5 : 0) :
        id == 3 ? (tc != 2 ? 5 : is_yes_no(s, o1, l1) == 1 ? 0 : 7) :
        id == 4 ? (tc != 2 ? 5 : parse_uint(s, o1, l1) >= 0 ? 0 : 6) :
        id == 5 ? (tc != 2 ? 5 : parse_uint(s, o1, l1) >= 0 ? 0 : 6) :
        id == 6 ? (tc != 2 ? 5 : parse_uint(s, o1, l1) >= 1 ? 0 : 6) :
        id == 7 ? (tc != 2 ? 5 : is_loglevel(s, o1, l1) == 1 ? 0 : 7) :
        id == 8 ? (tc != 2 ? 5 : is_yes_no(s, o1, l1) == 1 ? 0 : 7) :
        id == 9 ? (tc != 2 ? 5 : valid_maxmemory(s, o1, l1) == 1 ? 0 : 6) :
        id == 10 ? (tc != 2 ? 5 : is_mem_policy(s, o1, l1) == 1 ? 0 : 7) :
        id == 11 ? (tc != 2 ? 5 : is_yes_no(s, o1, l1) == 1 ? 0 : 7) :
        id == 12 ? (tc != 2 ? 5 : is_appendfsync(s, o1, l1) == 1 ? 0 : 7) :
        id == 13 ? (
            tc == 2 ? ((l1 == 0 && q1 > 0) ? 0 : 5) :
            tc == 3 ? ((parse_uint(s, o1, l1) >= 0 && parse_uint(s, o2, l2) >= 0) ? 0 : 6) : 5
        ) : 4
    in
    ec != 0 ? set_err(s, ec) :
    let dc = ints_get(s, 106, 0) in
    let s1 = ints_set(s, 106, dc + 1) in
    let s2 = ints_set(s1, 102, 0) in
    let s3 = ints_set(s2, 101, 0) in
    ints_set(s3, 109, ints_get(s2, 109, 0) + 1);

fn finish_tok_and_line(s: ints) -> ints =
    let st = ints_get(s, 101, 0) in
    st == 9 ? s :
    (st == 2 || st == 3) ? set_err(s, 3) :
    let s1 = st == 1 ? push_tok(s, ints_get(s, 103, 0), ints_get(s, 104, 0), 0) : s in
    let s2 = ints_get(s1, 101, 0) == 9 ? s1 : validate_line(s1) in
    ints_get(s2, 101, 0) == 9 ? s2 : ints_set(s2, 101, 0);

fn step_ws_dquote(s: ints, i: int) -> ints =
    let s1 = ints_set(s, 101, 2) in
    let s2 = ints_set(s1, 103, i + 1) in
    let s3 = ints_set(s2, 104, 0) in
    let s4 = ints_set(s3, 105, 1) in
    ints_set(s4, 108, 0);

fn step_ws_squote(s: ints, i: int) -> ints =
    let s1 = ints_set(s, 101, 3) in
    let s2 = ints_set(s1, 103, i + 1) in
    let s3 = ints_set(s2, 104, 0) in
    ints_set(s3, 105, 2);

fn step_ws_word(s: ints, i: int) -> ints =
    let s1 = ints_set(s, 101, 1) in
    let s2 = ints_set(s1, 103, i) in
    let s3 = ints_set(s2, 104, 1) in
    ints_set(s3, 105, 0);

fn step_ws(s: ints, i: int, b: int) -> ints =
    b == 32 ? s :
    b == 9 ? s :
    b == 35 ? ints_set(s, 101, 4) :
    b == 34 ? step_ws_dquote(s, i) :
    b == 39 ? step_ws_squote(s, i) :
    step_ws_word(s, i);

fn step_unquoted(s: ints, b: int) -> ints =
    b == 32 ? push_tok(s, ints_get(s, 103, 0), ints_get(s, 104, 0), 0) :
    b == 9 ? push_tok(s, ints_get(s, 103, 0), ints_get(s, 104, 0), 0) :
    b == 34 ? set_err(s, 3) :
    b == 39 ? set_err(s, 3) :
    ints_set(s, 104, ints_get(s, 104, 0) + 1);

fn step_dquote_unesc(s: ints) -> ints =
    let s1 = ints_set(s, 108, 0) in
    ints_set(s1, 104, ints_get(s1, 104, 0) + 1);

fn step_dquote_esc(s: ints) -> ints =
    let s1 = ints_set(s, 108, 1) in
    ints_set(s1, 104, ints_get(s1, 104, 0) + 1);

fn step_dquote(s: ints, b: int) -> ints =
    let esc = ints_get(s, 108, 0) in
    esc == 1 ? step_dquote_unesc(s) :
    b == 92 ? step_dquote_esc(s) :
    b == 34 ? push_tok(s, ints_get(s, 103, 0), ints_get(s, 104, 0), 1) :
    ints_set(s, 104, ints_get(s, 104, 0) + 1);

fn step_squote(s: ints, b: int) -> ints =
    b == 39 ? push_tok(s, ints_get(s, 103, 0), ints_get(s, 104, 0), 2) :
    ints_set(s, 104, ints_get(s, 104, 0) + 1);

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

fn wr_port(s: ints, o: int) -> ints = w5(s, o, 112, 111, 114, 116, 32);
fn wr_bind(s: ints, o: int) -> ints = w5(s, o, 98, 105, 110, 100, 32);
fn wr_save(s: ints, o: int) -> ints = w5(s, o, 115, 97, 118, 101, 32);
fn wr_timeout(s: ints, o: int) -> ints = w8(s, o, 116, 105, 109, 101, 111, 117, 116, 32);
fn wr_db(s: ints, o: int) -> ints =
    w5(w5(s, o, 100, 97, 116, 97, 98), o + 5, 97, 115, 101, 115, 32);
fn wr_log(s: ints, o: int) -> ints =
    w5(w4(s, o, 108, 111, 103, 108), o + 4, 101, 118, 101, 108, 32);
fn wr_daemon(s: ints, o: int) -> ints =
    w5(w5(s, o, 100, 97, 101, 109, 111), o + 5, 110, 105, 122, 101, 32);
fn wr_mm(s: ints, o: int) -> ints =
    w5(w5(s, o, 109, 97, 120, 109, 101), o + 5, 109, 111, 114, 121, 32);
fn wr_mmp(s: ints, o: int) -> ints =
    w8(w5(w4(s, o, 109, 97, 120, 109), o + 4, 101, 109, 111, 114, 121), o + 9, 45, 112, 111, 108, 105, 99, 121, 32);
fn wr_aof(s: ints, o: int) -> ints =
    w6(w5(s, o, 97, 112, 112, 101, 110), o + 5, 100, 111, 110, 108, 121, 32);
fn wr_afs(s: ints, o: int) -> ints =
    w7(w5(s, o, 97, 112, 112, 101, 110), o + 5, 100, 102, 115, 121, 110, 99, 32);
fn wr_pm(s: ints, o: int) -> ints =
    w8(w7(s, o, 112, 114, 111, 116, 101, 99, 116), o + 7, 101, 100, 45, 109, 111, 100, 101, 32);
fn wr_tk(s: ints, o: int) -> ints =
    w8(w6(s, o, 116, 99, 112, 45, 107, 101), o + 6, 101, 112, 97, 108, 105, 118, 101, 32);
fn wr_lo(s: ints, o: int) -> ints =
    w5(w4(s, o, 49, 50, 55, 46), o + 4, 48, 46, 48, 46, 49);

fn run_tests_a(s: ints) -> ints =
    let s0 = rec_vec(w4(wr_port(s, 0), 5, 54, 51, 55, 57), 0, 9, 0) in
    let s1 = rec_vec(sb(wr_port(s0, 0), 5, 48), 1, 6, 0) in
    let s2 = rec_vec(w5(wr_port(s1, 0), 5, 54, 53, 53, 51, 53), 2, 10, 0) in
    let s3 = rec_vec(w4(w5(s2, 0, 80, 79, 82, 84, 32), 5, 54, 51, 55, 57), 3, 9, 0) in
    let s4 = rec_vec(wr_lo(wr_bind(s3, 0), 5), 4, 14, 0) in
    let s5 = rec_vec(w4(wr_lo(wr_bind(s4, 0), 5), 14, 32, 58, 58, 49), 5, 18, 0) in
    let s6 = rec_vec(w4(wr_pm(s5, 0), 15, 121, 101, 115, 10), 6, 19, 0) in
    let s7 = rec_vec(w4(wr_pm(s6, 0), 15, 110, 111, 13, 10), 7, 19, 0) in
    let s8 = rec_vec(sb(wr_timeout(s7, 0), 8, 48), 8, 9, 0) in
    let s9 = rec_vec(w4(wr_timeout(s8, 0), 8, 51, 48, 48, 10), 9, 12, 0) in
    let s10 = rec_vec(w4(wr_tk(s9, 0), 14, 51, 48, 48, 10), 10, 18, 0) in
    let s11 = rec_vec(sb(wr_db(s10, 0), 10, 49), 11, 11, 0) in
    let s12 = rec_vec(w4(wr_db(s11, 0), 10, 49, 54, 13, 10), 12, 14, 0) in
    let s13 = rec_vec(w5(wr_log(s12, 0), 9, 100, 101, 98, 117, 103), 13, 14, 0) in
    let s14 = rec_vec(w7(wr_log(s13, 0), 9, 118, 101, 114, 98, 111, 115, 101), 14, 16, 0) in
    rec_vec(w6(wr_log(s14, 0), 9, 110, 111, 116, 105, 99, 101), 15, 15, 0);

fn run_tests_b(s: ints) -> ints =
    let s16 = rec_vec(w7(wr_log(s, 0), 9, 119, 97, 114, 110, 105, 110, 103), 16, 16, 0) in
    let s17 = rec_vec(w4(wr_daemon(s16, 0), 10, 110, 111, 10, 10), 17, 14, 0) in
    let s18 = rec_vec(sb(wr_mm(s17, 0), 10, 48), 18, 11, 0) in
    let s19 = rec_vec(w5(wr_mm(s18, 0), 10, 50, 53, 54, 109, 98), 19, 15, 0) in
    let s20 = rec_vec(w4(wr_mm(s19, 0), 10, 50, 71, 13, 10), 20, 14, 0) in
    let s21 = rec_vec(w6(w4(wr_mmp(s20, 0), 17, 110, 111, 101, 118), 21, 105, 99, 116, 105, 111, 110), 21, 27, 0) in
    let s22 = rec_vec(w7(w4(wr_mmp(s21, 0), 17, 97, 108, 108, 107), 21, 101, 121, 115, 45, 108, 114, 117), 22, 28, 0) in
    let s23 = rec_vec(w4(wr_aof(s22, 0), 11, 121, 101, 115, 10), 23, 15, 0) in
    let s24 = rec_vec(w6(wr_afs(s23, 0), 12, 97, 108, 119, 97, 121, 115), 24, 18, 0) in
    let s25 = rec_vec(w8(wr_afs(s24, 0), 12, 101, 118, 101, 114, 121, 115, 101, 99), 25, 20, 0) in
    let s26 = rec_vec(w4(wr_afs(s25, 0), 12, 110, 111, 13, 10), 26, 16, 0) in
    let s27 = rec_vec(w5(wr_save(s26, 0), 5, 57, 48, 48, 32, 49), 27, 10, 0) in
    let s28 = rec_vec(w4(wr_save(s27, 0), 5, 34, 34, 10, 32), 28, 9, 0) in
    let t29a = w6(s28, 0, 35, 32, 99, 102, 103, 10) in
    let t29b = w5(wr_port(t29a, 6), 11, 54, 51, 55, 57, 10) in
    let t29c = w4(wr_aof(t29b, 16), 27, 110, 111, 10, 32) in
    rec_vec(t29c, 29, 30, 0);

fn run_tests_c(s: ints) -> ints =
    let s30 = rec_vec(s, 30, 0, 1) in
    let s31 = rec_vec(w5(w5(s30, 0, 35, 32, 104, 105, 13), 5, 10, 32, 32, 32, 10), 31, 10, 1) in
    let s32 = rec_vec(w5(wr_port(s31, 0), 5, 54, 51, 0, 55, 57), 32, 10, 2) in
    let s33 = rec_vec(w5(wr_port(s32, 0), 5, 54, 51, 55, 57, 7), 33, 10, 2) in
    let s34 = rec_vec(sb(wr_save(s33, 0), 5, 34), 34, 6, 3) in
    let s35 = rec_vec(w4(wr_bind(s34, 0), 5, 39, 49, 50, 55), 35, 9, 3) in
    let s36 = rec_vec(w7(s35, 0, 102, 111, 111, 32, 98, 97, 114), 36, 7, 4) in
    let s37 = rec_vec(w4(s36, 0, 112, 111, 114, 116), 37, 4, 5) in
    let s38 = rec_vec(w4(wr_save(s37, 0), 5, 57, 48, 48, 10), 38, 9, 5) in
    let s39 = rec_vec(w5(wr_port(s38, 0), 5, 54, 53, 53, 51, 54), 39, 10, 6) in
    let s40 = rec_vec(w4(wr_port(s39, 0), 5, 45, 49, 10, 32), 40, 8, 6) in
    let s41 = rec_vec(sb(wr_db(s40, 0), 10, 48), 41, 11, 6) in
    let s42 = rec_vec(w5(wr_log(s41, 0), 9, 116, 114, 97, 99, 101), 42, 14, 7) in
    rec_vec(w5(wr_afs(s42, 0), 12, 109, 97, 121, 98, 101), 43, 17, 7);

fn main(s: ints) -> ints =
    let s0 = ints_set(s, 0, 1380205382) in // 0x52444346 ("RDCF")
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
