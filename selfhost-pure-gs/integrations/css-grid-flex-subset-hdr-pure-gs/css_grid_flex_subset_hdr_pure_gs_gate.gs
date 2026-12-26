// css_grid_flex_subset_hdr_pure_gs_gate.gs
// W3C CSS stylesheet rule-block framing, declaration syntax, balanced {}/()/* */
// validator & active-expression safety guard in pure GS zero-libc ELF64.

// Slot map:
//   0: magic 0x43535333 ("CSS3")
//   1: PASS count
//   2: FAIL count
//   3: TOTAL count
//   4: ALL_OK (1 iff FAIL==0 && PASS==TOTAL && TOTAL>=42)
// 100: err_code (0=OK)
// 101: state (0=selector, 1=prop, 2=value, 3=comment, 4=string, 9=error)
// 102: ret_state (return state after comment/string)
// 103: quote_ch (34='"' or 39='\'')
// 104: esc (1 if previous char in string was '\\')
// 105: paren_depth
// 106: brace_depth
// 107: sel_has_ch
// 108: prop_len
// 109: prop_phase (0=leading ws, 1=in ident, 2=after ident expecting ':')
// 110: val_has_ch
// 111: rule_count
// 112: buf_len
// 113: skip_next (1 when closing '*/' or opening '/*' consumes next byte)
// 300..343: per-vector pass flag (1=PASS, 0=FAIL)
// 400..443: per-vector actual err_code
// 500..755: input byte buffer (up to 256 bytes)

fn gb(s: ints, off: int) -> int = ints_get(s, 500 + off, 0);

fn sb(s: ints, off: int, val: int) -> ints = ints_set(s, 500 + off, val);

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
    let s8 = ints_set(s7, 107, 0) in
    let s9 = ints_set(s8, 108, 0) in
    let s10 = ints_set(s9, 109, 0) in
    let s11 = ints_set(s10, 110, 0) in
    let s12 = ints_set(s11, 111, 0) in
    let s13 = ints_set(s12, 112, blen) in
    ints_set(s13, 113, 0);

fn is_ws(b: int) -> int =
    b == 32 || b == 9 || b == 10 || b == 13 ? 1 : 0;

fn is_allowed_byte(b: int) -> int =
    (b >= 32 && b <= 126) || b == 9 || b == 10 || b == 13 ? 1 : 0;

fn to_low(b: int) -> int =
    b >= 65 && b <= 90 ? b + 32 : b;

fn is_ident_start(b: int) -> int =
    (b >= 97 && b <= 122) || (b >= 65 && b <= 90) || b == 45 ? 1 : 0;

fn is_ident_cont(b: int) -> int =
    is_ident_start(b) == 1 || (b >= 48 && b <= 57) ? 1 : 0;

// "@import" (7)
fn is_ci_import(s: ints, i: int, blen: int) -> int =
    i + 7 > blen ? 0 :
    gb(s, i + 0) == 64 &&
    to_low(gb(s, i + 1)) == 105 && to_low(gb(s, i + 2)) == 109 &&
    to_low(gb(s, i + 3)) == 112 && to_low(gb(s, i + 4)) == 111 &&
    to_low(gb(s, i + 5)) == 114 && to_low(gb(s, i + 6)) == 116 ? 1 : 0;

// "expression(" (11)
fn is_ci_expr(s: ints, i: int, blen: int) -> int =
    i + 11 > blen ? 0 :
    to_low(gb(s, i + 0)) == 101 && to_low(gb(s, i + 1)) == 120 &&
    to_low(gb(s, i + 2)) == 112 && to_low(gb(s, i + 3)) == 114 &&
    to_low(gb(s, i + 4)) == 101 && to_low(gb(s, i + 5)) == 115 &&
    to_low(gb(s, i + 6)) == 115 && to_low(gb(s, i + 7)) == 105 &&
    to_low(gb(s, i + 8)) == 111 && to_low(gb(s, i + 9)) == 110 &&
    gb(s, i + 10) == 40 ? 1 : 0;

// "javascript:" (11)
fn is_ci_js(s: ints, i: int, blen: int) -> int =
    i + 11 > blen ? 0 :
    to_low(gb(s, i + 0)) == 106 && to_low(gb(s, i + 1)) == 97 &&
    to_low(gb(s, i + 2)) == 118 && to_low(gb(s, i + 3)) == 97 &&
    to_low(gb(s, i + 4)) == 115 && to_low(gb(s, i + 5)) == 99 &&
    to_low(gb(s, i + 6)) == 114 && to_low(gb(s, i + 7)) == 105 &&
    to_low(gb(s, i + 8)) == 112 && to_low(gb(s, i + 9)) == 116 &&
    gb(s, i + 10) == 58 ? 1 : 0;

fn enter_comment(s: ints, ret_st: int) -> ints =
    let s1 = ints_set(s, 102, ret_st) in
    let s2 = ints_set(s1, 101, 3) in
    ints_set(s2, 113, 1);

fn enter_string(s: ints, ret_st: int, q: int) -> ints =
    let s1 = ints_set(s, 102, ret_st) in
    let s2 = ints_set(s1, 103, q) in
    let s3 = ints_set(s2, 104, 0) in
    ints_set(s3, 101, 4);

fn step_comment(s: ints, i: int, b: int, blen: int) -> ints =
    let ret = ints_get(s, 102, 0) in
    b == 42 && (i + 1) < blen && gb(s, i + 1) == 47 ?
        let s1 = ints_set(s, 101, ret) in
        ints_set(s1, 113, 1)
    : s;

fn step_string(s: ints, b: int) -> ints =
    let esc = ints_get(s, 104, 0) in
    let q = ints_get(s, 103, 0) in
    let ret = ints_get(s, 102, 0) in
    esc == 1 ? ints_set(s, 104, 0) :
    b == 92 ? ints_set(s, 104, 1) :
    b == q ? ints_set(s, 101, ret) :
    s;

fn step_selector(s: ints, i: int, b: int, blen: int) -> ints =
    let sel = ints_get(s, 107, 0) in
    let pd = ints_get(s, 105, 0) in
    b == 47 && (i + 1) < blen && gb(s, i + 1) == 42 ? enter_comment(s, 0) :
    b == 34 || b == 39 ? enter_string(ints_set(s, 107, 1), 0, b) :
    b == 123 ? // '{'
        (pd != 0 ? set_err(s, 7) :
         sel == 0 ? set_err(s, 8) :
         let s1 = ints_set(s, 101, 1) in
         let s2 = ints_set(s1, 106, 1) in
         let s3 = ints_set(s2, 108, 0) in
         let s4 = ints_set(s3, 109, 0) in
         ints_set(s4, 107, 0)) :
    b == 125 ? set_err(s, 6) : // unmatched '}'
    b == 40 ?
        let s1 = ints_set(s, 105, pd + 1) in
        ints_set(s1, 107, 1) :
    b == 41 ?
        (pd <= 0 ? set_err(s, 7) : ints_set(s, 105, pd - 1)) :
    is_ws(b) == 1 ? s :
    ints_set(s, 107, 1);

fn step_prop(s: ints, i: int, b: int, blen: int) -> ints =
    let plen = ints_get(s, 108, 0) in
    let pph = ints_get(s, 109, 0) in
    let rc = ints_get(s, 111, 0) in
    let pd = ints_get(s, 105, 0) in
    b == 47 && (i + 1) < blen && gb(s, i + 1) == 42 ? enter_comment(s, 1) :
    b == 125 ? // '}'
        (plen != 0 ? set_err(s, 9) :
         pd != 0 ? set_err(s, 7) :
         let s1 = ints_set(s, 111, rc + 1) in
         let s2 = ints_set(s1, 106, 0) in
         let s3 = ints_set(s2, 107, 0) in
         ints_set(s3, 101, 0)) :
    b == 123 ? set_err(s, 6) : // nested '{'
    b == 58 ? // ':'
        (plen <= 0 ? set_err(s, 9) :
         let s1 = ints_set(s, 101, 2) in
         ints_set(s1, 110, 0)) :
    b == 59 ? set_err(s, 9) : // ';' without ':'
    is_ws(b) == 1 ?
        (pph == 1 ? ints_set(s, 109, 2) : s) :
    pph == 0 ?
        (is_ident_start(b) == 1 ?
            let s1 = ints_set(s, 108, 1) in
            ints_set(s1, 109, 1)
         : set_err(s, 9)) :
    pph == 1 ?
        (is_ident_cont(b) == 1 ? ints_set(s, 108, plen + 1) : set_err(s, 9)) :
    set_err(s, 9);

fn step_value(s: ints, i: int, b: int, blen: int) -> ints =
    let vh = ints_get(s, 110, 0) in
    let pd = ints_get(s, 105, 0) in
    let rc = ints_get(s, 111, 0) in
    b == 47 && (i + 1) < blen && gb(s, i + 1) == 42 ? enter_comment(s, 2) :
    b == 34 || b == 39 ? enter_string(ints_set(s, 110, 1), 2, b) :
    b == 40 ?
        let s1 = ints_set(s, 105, pd + 1) in
        ints_set(s1, 110, 1) :
    b == 41 ?
        (pd <= 0 ? set_err(s, 7) : ints_set(s, 105, pd - 1)) :
    b == 123 ? set_err(s, 6) : // unexpected '{'
    b == 59 ? // ';'
        (pd != 0 ? set_err(s, 7) :
         vh == 0 ? set_err(s, 10) :
         let s1 = ints_set(s, 101, 1) in
         let s2 = ints_set(s1, 108, 0) in
         let s3 = ints_set(s2, 109, 0) in
         ints_set(s3, 110, 0)) :
    b == 125 ? // '}'
        (pd != 0 ? set_err(s, 7) :
         vh == 0 ? set_err(s, 10) :
         let s1 = ints_set(s, 111, rc + 1) in
         let s2 = ints_set(s1, 106, 0) in
         let s3 = ints_set(s2, 107, 0) in
         let s4 = ints_set(s3, 108, 0) in
         let s5 = ints_set(s4, 109, 0) in
         let s6 = ints_set(s5, 110, 0) in
         ints_set(s6, 101, 0)) :
    is_ws(b) == 1 ? s :
    ints_set(s, 110, 1);

fn css_step(s: ints, i: int, p: int) -> ints =
    let st = ints_get(s, 101, 0) in
    st == 9 ? s :
    let skip = ints_get(s, 113, 0) in
    skip == 1 ? ints_set(s, 113, 0) :
    let blen = ints_get(s, 112, 0) in
    let b = gb(s, i) in
    is_allowed_byte(b) == 0 ? set_err(s, 2) :
    st == 3 ? step_comment(s, i, b, blen) :
    st == 4 ? step_string(s, b) :
    is_ci_import(s, i, blen) == 1 || is_ci_expr(s, i, blen) == 1 || is_ci_js(s, i, blen) == 1 ? set_err(s, 5) :
    st == 0 ? step_selector(s, i, b, blen) :
    st == 1 ? step_prop(s, i, b, blen) :
    st == 2 ? step_value(s, i, b, blen) :
    s;

fn validate_css(s: ints, blen: int) -> ints =
    let s0 = init_parser(s, blen) in
    blen <= 0 ? set_err(s0, 1) :
    let s1 = iterate(css_step, blen, s0, 0) in
    let err = ints_get(s1, 100, 0) in
    let st = ints_get(s1, 101, 0) in
    let pd = ints_get(s1, 105, 0) in
    let bd = ints_get(s1, 106, 0) in
    let sel = ints_get(s1, 107, 0) in
    let rc = ints_get(s1, 111, 0) in
    err != 0 ? s1 :
    st == 3 ? set_err(s1, 3) :
    st == 4 ? set_err(s1, 4) :
    bd != 0 || st != 0 || sel != 0 ? set_err(s1, 6) :
    pd != 0 ? set_err(s1, 7) :
    rc <= 0 ? set_err(s1, 1) :
    s1;

// --- Compact byte writer helpers ---

fn put1(s: ints, p: int, a: int) -> ints = sb(s, p, a);
fn put2(s: ints, p: int, a: int, b: int) -> ints = sb(sb(s, p, a), p + 1, b);
fn put3(s: ints, p: int, a: int, b: int, c: int) -> ints = sb(put2(s, p, a, b), p + 2, c);
fn put4(s: ints, p: int, a: int, b: int, c: int, d: int) -> ints = sb(put3(s, p, a, b, c), p + 3, d);
fn put6(s: ints, p: int, a: int, b: int, c: int, d: int, e: int, f: int) -> ints =
    put2(put4(s, p, a, b, c, d), p + 4, e, f);
fn put7(s: ints, p: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> ints =
    put3(put4(s, p, a, b, c, d), p + 4, e, f, g);

// "a{b:c;}" (7 bytes)
fn put_min_rule(s: ints, p: int) -> ints =
    put7(s, p, 97, 123, 98, 58, 99, 59, 125);

fn put_str_expr(s: ints, p: int, up: int) -> ints =
    // "a{w:expression(1)}" (19) or uppercase
    let d = up == 1 ? -32 : 0 in
    let s1 = put4(s, p, 97, 123, 119, 58) in
    let s2 = put4(s1, p + 4, 101 + d, 120 + d, 112 + d, 114 + d) in
    let s3 = put4(s2, p + 8, 101 + d, 115 + d, 115 + d, 105 + d) in
    let s4 = put4(s3, p + 12, 111 + d, 110 + d, 40, 49) in
    put2(s4, p + 16, 41, 125); // 18 bytes

fn put_str_js(s: ints, p: int, up: int) -> ints =
    // "a{b:javascript:1}" (17 bytes)
    let d = up == 1 ? -32 : 0 in
    let s1 = put4(s, p, 97, 123, 98, 58) in
    let s2 = put4(s1, p + 4, 106 + d, 97 + d, 118 + d, 97 + d) in
    let s3 = put4(s2, p + 8, 115 + d, 99 + d, 114 + d, 105 + d) in
    let s4 = put4(s3, p + 12, 112 + d, 116 + d, 58, 49) in
    put1(s4, p + 16, 125); // 17 bytes

fn put_str_import(s: ints, p: int, up: int) -> ints =
    // "@import 'x';a{b:c;}" (19 bytes)
    let d = up == 1 ? -32 : 0 in
    let s1 = put4(s, p, 64, 105 + d, 109 + d, 112 + d) in
    let s2 = put4(s1, p + 4, 111 + d, 114 + d, 116 + d, 32) in
    let s3 = put4(s2, p + 8, 39, 120, 39, 59) in
    put_min_rule(s3, p + 12); // 19 bytes

fn rec_vec(s: ints, idx: int, blen: int, exp_err: int) -> ints =
    let p = ints_get(s, 1, 0) in
    let f = ints_get(s, 2, 0) in
    let t = ints_get(s, 3, 0) in
    let s_run = validate_css(s, blen) in
    let err = ints_get(s_run, 100, 0) in
    let ok = err == exp_err ? 1 : 0 in
    let np = ok == 1 ? p + 1 : p in
    let nf = ok == 1 ? f : f + 1 in
    let s1 = ints_set(s_run, 1, np) in
    let s2 = ints_set(s1, 2, nf) in
    let s3 = ints_set(s2, 3, t + 1) in
    let s4 = ints_set(s3, 300 + idx, ok) in
    ints_set(s4, 400 + idx, err);

fn run_tests_a_clean(s: ints) -> ints =
    // 0: "a{b:c;}" (7)
    let s0 = rec_vec(put_min_rule(s, 0), 0, 7, 0) in
    // 1: "a{b:c}" (6)
    let s1 = rec_vec(put6(s0, 0, 97, 123, 98, 58, 99, 125), 1, 6, 0) in
    // 2: "a{}" (3)
    let s2 = rec_vec(put3(s1, 0, 97, 123, 125), 2, 3, 0) in
    // 3: "a{b:c;}a{b:c;}" (14)
    let s3 = rec_vec(put_min_rule(put_min_rule(s2, 0), 7), 3, 14, 0) in
    // 4: "/*x*/a{b:c;}" (12)
    let r4 = put_min_rule(sb(put4(s3, 0, 47, 42, 120, 42), 4, 47), 5) in
    let s4 = rec_vec(r4, 4, 12, 0) in
    // 5: "a{/*x*/b:c;}" (12)
    let r5 = put6(put7(s4, 0, 97, 123, 47, 42, 120, 42, 47), 7, 98, 58, 99, 59, 125, 32) in
    let s5 = rec_vec(r5, 5, 12, 0) in
    // 6: "a{b:/*x*/c;}" (12)
    let r6 = put4(put4(put4(s5, 0, 97, 123, 98, 58), 4, 47, 42, 120, 42), 8, 47, 99, 59, 125) in
    let s6 = rec_vec(r6, 6, 12, 0) in
    // 7: "a{b:c;}/*x*/" (12)
    let r7 = sb(put4(put_min_rule(s6, 0), 7, 47, 42, 120, 42), 11, 47) in
    let s7 = rec_vec(r7, 7, 12, 0) in
    // 8: double-quoted string with escape "a{b:\"x\";}" (10)
    let r8 = put6(put4(s7, 0, 97, 123, 98, 58), 4, 34, 92, 34, 120, 34, 125) in
    let s8 = rec_vec(r8, 8, 10, 0) in
    // 9: single-quoted string "a{b:'x';}" (9)
    let r9 = put4(sb(put4(s8, 0, 97, 123, 98, 58), 4, 39), 5, 120, 39, 59, 125) in
    let s9 = rec_vec(r9, 9, 9, 0) in
    // 10: balanced parens "a{b:f(1);}" (10)
    let r10 = put6(put4(s9, 0, 97, 123, 98, 58), 4, 102, 40, 49, 41, 59, 125) in
    let s10 = rec_vec(r10, 10, 10, 0) in
    // 11: nested parens "a{b:f(g(1));}" (13)
    let r11 = put3(put6(put4(s10, 0, 97, 123, 98, 58), 4, 102, 40, 103, 40, 49, 41), 10, 41, 59, 125) in
    let s11 = rec_vec(r11, 11, 13, 0) in
    // 12: custom property "a{--g:8px;}" (11)
    let r12 = put7(put4(s11, 0, 97, 123, 45, 45), 4, 103, 58, 56, 112, 120, 59, 125) in
    let s12 = rec_vec(r12, 12, 11, 0) in
    // 13: two declarations "a{b:1;c:2;}" (11)
    let r13 = put7(put4(s12, 0, 97, 123, 98, 58), 4, 49, 59, 99, 58, 50, 59, 125) in
    let s13 = rec_vec(r13, 13, 11, 0) in
    // 14: whitespace "\t\n a { b : c ; }\r\n" (18)
    let r14 = put6(put6(put6(s13, 0, 9, 10, 32, 97, 32, 123), 6, 32, 98, 32, 58, 32, 99), 12, 32, 59, 32, 125, 13, 10) in
    let s14 = rec_vec(r14, 14, 18, 0) in
    // 15: selector with parens "a(x){b:c;}" (10)
    let r15 = put6(put4(s14, 0, 97, 40, 120, 41), 4, 123, 98, 58, 99, 59, 125) in
    let s15 = rec_vec(r15, 15, 10, 0) in
    s15;

fn run_tests_b(s: ints) -> ints =
    // 16: Empty buffer -> err=1
    let s16 = rec_vec(s, 16, 0, 1) in
    // 17: Whitespace-only "   \n" -> err=1
    let s17 = rec_vec(put4(s16, 0, 32, 32, 32, 10), 17, 4, 1) in
    // 18: Comment-only "/*x*/" -> err=1
    let s18 = rec_vec(sb(put4(s17, 0, 47, 42, 120, 42), 4, 47), 18, 5, 1) in
    // 19: Control byte BEL (0x07) -> err=2
    let s19 = rec_vec(sb(put_min_rule(s18, 0), 4, 7), 19, 7, 2) in
    // 20: Control byte NUL (0x00) -> err=2
    let s20 = rec_vec(sb(put_min_rule(s19, 0), 4, 0), 20, 7, 2) in
    // 21: DEL byte (0x7F) -> err=2
    let s21 = rec_vec(sb(put_min_rule(s20, 0), 4, 127), 21, 7, 2) in
    // 22: Non-ASCII byte (0x80) -> err=2
    let s22 = rec_vec(sb(put_min_rule(s21, 0), 4, 128), 22, 7, 2) in
    // 23: Unterminated comment "/*x" -> err=3
    let s23 = rec_vec(put3(s22, 0, 47, 42, 120), 23, 3, 3) in
    // 24: Unterminated comment inside rule "a{/*x" -> err=3
    let s24 = rec_vec(put4(sb(s23, 0, 97), 1, 123, 47, 42, 120), 24, 5, 3) in
    // 25: Unterminated double-quoted string "a{b:\"x" -> err=4
    let s25 = rec_vec(put6(s24, 0, 97, 123, 98, 58, 34, 120), 25, 6, 4) in
    // 26: Unterminated single-quoted string "a{b:'x" -> err=4
    let s26 = rec_vec(put6(s25, 0, 97, 123, 98, 58, 39, 120), 26, 6, 4) in
    // 27: Dangerous "expression(" lowercase -> err=5
    let s27 = rec_vec(put_str_expr(s26, 0, 0), 27, 18, 5) in
    // 28: Dangerous "EXPRESSION(" uppercase -> err=5
    let s28 = rec_vec(put_str_expr(s27, 0, 1), 28, 18, 5) in
    // 29: Dangerous "javascript:" lowercase -> err=5
    let s29 = rec_vec(put_str_js(s28, 0, 0), 29, 17, 5) in
    s29;

fn run_tests_c(s: ints) -> ints =
    // 30: Dangerous "JAVASCRIPT:" uppercase -> err=5
    let s30 = rec_vec(put_str_js(s, 0, 1), 30, 17, 5) in
    // 31: Dangerous "@import" lowercase -> err=5
    let s31 = rec_vec(put_str_import(s30, 0, 0), 31, 19, 5) in
    // 32: Dangerous "@IMPORT" uppercase -> err=5
    let s32 = rec_vec(put_str_import(s31, 0, 1), 32, 19, 5) in
    // 33: Unbalanced '{' "a{b:c;" -> err=6
    let s33 = rec_vec(put_min_rule(s32, 0), 33, 6, 6) in
    // 34: Unmatched '}' "a}b:c;" -> err=6
    let s34 = rec_vec(put6(s33, 0, 97, 125, 98, 58, 99, 59), 34, 6, 6) in
    // 35: Nested '{' "a{b{c:d;}}" -> err=6
    let s35 = rec_vec(put4(put6(s34, 0, 97, 123, 98, 123, 99, 58), 6, 100, 59, 125, 125), 35, 10, 6) in
    // 36: Unbalanced '(' "a{b:f(1;}" -> err=7
    let s36 = rec_vec(put3(put6(s35, 0, 97, 123, 98, 58, 102, 40), 6, 49, 59, 125), 36, 9, 7) in
    // 37: Unmatched ')' "a{b:1);}" -> err=7
    let s37 = rec_vec(put2(put6(s36, 0, 97, 123, 98, 58, 49, 41), 6, 59, 125), 37, 8, 7) in
    // 38: Empty selector "{b:c;}" -> err=8
    let s38 = rec_vec(put6(s37, 0, 123, 98, 58, 99, 59, 125), 38, 6, 8) in
    // 39: Missing colon "a{b;}" -> err=9
    let s39 = rec_vec(put4(sb(s38, 0, 97), 1, 123, 98, 59, 125), 39, 5, 9) in
    // 40: Empty property "a{:c;}" -> err=9
    let s40 = rec_vec(put6(s39, 0, 97, 123, 58, 99, 59, 125), 40, 6, 9) in
    // 41: Invalid property start digit "a{1b:c;}" -> err=9
    let s41 = rec_vec(put4(put4(s40, 0, 97, 123, 49, 98), 4, 58, 99, 59, 125), 41, 8, 9) in
    // 42: Invalid property char "a{b$c:d;}" -> err=9
    let s42 = rec_vec(put3(put6(s41, 0, 97, 123, 98, 36, 99, 58), 6, 100, 59, 125), 42, 9, 9) in
    // 43: Empty value "a{b:;}" -> err=10
    let s43 = rec_vec(put6(s42, 0, 97, 123, 98, 58, 59, 125), 43, 6, 10) in
    s43;

fn main(s: ints) -> ints =
    let s0 = ints_set(s, 0, 1129534259) in // 0x43535333 ("CSS3")
    let s1 = ints_set(s0, 1, 0) in
    let s2 = ints_set(s1, 2, 0) in
    let s3 = ints_set(s2, 3, 0) in
    let s4 = ints_set(s3, 4, 0) in
    let s5 = run_tests_a_clean(s4) in
    let s6 = run_tests_b(s5) in
    let s7 = run_tests_c(s6) in
    let pass = ints_get(s7, 1, 0) in
    let fail = ints_get(s7, 2, 0) in
    let tot = ints_get(s7, 3, 0) in
    let ok = fail == 0 && pass == tot && tot >= 42 ? 1 : 0 in
    ints_set(s7, 4, ok);
