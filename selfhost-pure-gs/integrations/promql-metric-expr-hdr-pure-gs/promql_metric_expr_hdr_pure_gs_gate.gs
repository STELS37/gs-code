// promql_metric_expr_hdr_pure_gs_gate.gs
// Prometheus PromQL metric selector, label matcher (=, !=, =~, !~),
// range duration ([5m]/[1h]) & aggregation call validator in pure GS zero-libc ELF64.

// Slot map:
//   0: magic 0x50524f4d ("PROM")
//   1: PASS count
//   2: FAIL count
//   3: TOTAL count
//   4: ALL_OK (1 iff FAIL==0 && PASS==TOTAL && TOTAL>=42)
// 100: err_code (0=OK)
// 101: state (0=expr, 1=label_sel, 2=range_dur, 3=string, 9=error)
// 102: ret_state
// 103: has_tok
// 104: esc
// 105: depth (delimiter stack depth, max 16)
// 106: ident_start (-1 if none)
// 107: lbl_phase (0=name/}, 1=in_name, 2=expect_op, 3=saw_bang, 4=saw_eq, 5=expect_quote, 6=after_val)
// 108: dur_val
// 109: dur_dig
// 110: dur_unit
// 111: buf_len
// 112: last_ident_start (-1 if none)
// 113: last_ident_len
// 200..215: delimiter stack (1='(', 2='{', 3='[')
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
    let s7 = ints_set(s6, 106, -1) in
    let s8 = ints_set(s7, 107, 0) in
    let s9 = ints_set(s8, 108, 0) in
    let s10 = ints_set(s9, 109, 0) in
    let s11 = ints_set(s10, 110, 0) in
    let s12 = ints_set(s11, 111, blen) in
    let s13 = ints_set(s12, 112, -1) in
    ints_set(s13, 113, 0);

fn is_ws(b: int) -> int =
    b == 32 || b == 9 || b == 10 || b == 13 ? 1 : 0;

fn is_allowed(b: int) -> int =
    (b >= 32 && b <= 126) || b == 9 || b == 10 || b == 13 ? 1 : 0;

fn is_m_start(b: int) -> int =
    (b >= 97 && b <= 122) || (b >= 65 && b <= 90) || b == 95 || b == 58 ? 1 : 0;

fn is_m_cont(b: int) -> int =
    is_m_start(b) == 1 || (b >= 48 && b <= 57) ? 1 : 0;

fn is_l_start(b: int) -> int =
    (b >= 97 && b <= 122) || (b >= 65 && b <= 90) || b == 95 ? 1 : 0;

fn is_l_cont(b: int) -> int =
    is_l_start(b) == 1 || (b >= 48 && b <= 57) ? 1 : 0;

fn is_dur_unit(b: int) -> int =
    b == 115 || b == 109 || b == 104 || b == 100 || b == 119 || b == 121 ? 1 : 0;

fn is_fn_allowed(s: ints, st: int, n: int) -> int =
    st < 0 || n <= 0 ? 1 :
    // by (2)
    n == 2 && gb(s, st) == 98 && gb(s, st + 1) == 121 ? 1 :
    // sum (3)
    n == 3 && gb(s, st) == 115 && gb(s, st + 1) == 117 && gb(s, st + 2) == 109 ? 1 :
    // avg (3)
    n == 3 && gb(s, st) == 97 && gb(s, st + 1) == 118 && gb(s, st + 2) == 103 ? 1 :
    // min (3)
    n == 3 && gb(s, st) == 109 && gb(s, st + 1) == 105 && gb(s, st + 2) == 110 ? 1 :
    // max (3)
    n == 3 && gb(s, st) == 109 && gb(s, st + 1) == 97 && gb(s, st + 2) == 120 ? 1 :
    // rate (4)
    n == 4 && gb(s, st) == 114 && gb(s, st + 1) == 97 && gb(s, st + 2) == 116 && gb(s, st + 3) == 101 ? 1 :
    // count (5)
    n == 5 && gb(s, st) == 99 && gb(s, st + 1) == 111 && gb(s, st + 2) == 117 && gb(s, st + 3) == 110 && gb(s, st + 4) == 116 ? 1 :
    // irate (5)
    n == 5 && gb(s, st) == 105 && gb(s, st + 1) == 114 && gb(s, st + 2) == 97 && gb(s, st + 3) == 116 && gb(s, st + 4) == 101 ? 1 :
    // without (7)
    n == 7 && gb(s, st) == 119 && gb(s, st + 1) == 105 && gb(s, st + 2) == 116 && gb(s, st + 3) == 104 &&
        gb(s, st + 4) == 111 && gb(s, st + 5) == 117 && gb(s, st + 6) == 116 ? 1 :
    // increase (8)
    n == 8 && gb(s, st) == 105 && gb(s, st + 1) == 110 && gb(s, st + 2) == 99 && gb(s, st + 3) == 114 &&
        gb(s, st + 4) == 101 && gb(s, st + 5) == 97 && gb(s, st + 6) == 115 && gb(s, st + 7) == 101 ? 1 :
    // histogram_quantile (18)
    n == 18 && gb(s, st) == 104 && gb(s, st + 1) == 105 && gb(s, st + 2) == 115 && gb(s, st + 3) == 116 &&
        gb(s, st + 4) == 111 && gb(s, st + 5) == 103 && gb(s, st + 6) == 114 && gb(s, st + 7) == 97 &&
        gb(s, st + 8) == 109 && gb(s, st + 9) == 95 && gb(s, st + 10) == 113 && gb(s, st + 11) == 117 &&
        gb(s, st + 12) == 97 && gb(s, st + 13) == 110 && gb(s, st + 14) == 116 && gb(s, st + 15) == 105 &&
        gb(s, st + 16) == 108 && gb(s, st + 17) == 101 ? 1 :
    0;

fn push_d(s: ints, kind: int) -> ints =
    let d = ints_get(s, 105, 0) in
    d >= 16 ? set_err(s, 4) :
    let s1 = ints_set(s, 200 + d, kind) in
    ints_set(s1, 105, d + 1);

fn pop_d(s: ints, kind: int) -> ints =
    let d = ints_get(s, 105, 0) in
    d <= 0 ? set_err(s, 3) :
    ints_get(s, 200 + d - 1, 0) != kind ? set_err(s, 3) :
    ints_set(s, 105, d - 1);

fn end_ident(s: ints, i: int) -> ints =
    let ist = ints_get(s, 106, -1) in
    ist < 0 ? s :
    let s1 = ints_set(s, 112, ist) in
    let s2 = ints_set(s1, 113, i - ist) in
    ints_set(s2, 106, -1);

fn step_string(s: ints, b: int) -> ints =
    let esc = ints_get(s, 104, 0) in
    let ret = ints_get(s, 102, 0) in
    esc == 1 ? ints_set(s, 104, 0) :
    b == 92 ? ints_set(s, 104, 1) :
    b == 34 ?
        let s1 = ints_set(s, 101, ret) in
        ret == 1 ? ints_set(s1, 107, 6) : s1 :
    s;

fn step_range(s: ints, b: int) -> ints =
    let val = ints_get(s, 108, 0) in
    let dig = ints_get(s, 109, 0) in
    let unit = ints_get(s, 110, 0) in
    b == 93 ? // ']'
        (dig > 0 && val > 0 && unit == 1 ?
            let s1 = pop_d(s, 3) in
            ints_get(s1, 100, 0) != 0 ? s1 :
            ints_set(s1, 101, 0)
         : set_err(s, 7)) :
    unit == 1 ? set_err(s, 7) :
    b >= 48 && b <= 57 ?
        (val > 10000000 ? set_err(s, 7) :
         let s1 = ints_set(s, 108, val * 10 + (b - 48)) in
         ints_set(s1, 109, dig + 1)) :
    is_dur_unit(b) == 1 ?
        (dig > 0 && val > 0 ? ints_set(s, 110, 1) : set_err(s, 7)) :
    set_err(s, 7);

fn step_label(s: ints, b: int) -> ints =
    let ph = ints_get(s, 107, 0) in
    ph == 0 ?
        (is_ws(b) == 1 ? s :
         b == 125 ?
             let s1 = pop_d(s, 2) in
             ints_get(s1, 100, 0) != 0 ? s1 :
             ints_set(s1, 101, 0) :
         is_l_start(b) == 1 ? ints_set(s, 107, 1) :
         set_err(s, 5)) :
    ph == 1 ?
        (is_l_cont(b) == 1 ? s :
         is_ws(b) == 1 ? ints_set(s, 107, 2) :
         b == 61 ? ints_set(s, 107, 4) :
         b == 33 ? ints_set(s, 107, 3) :
         set_err(s, 5)) :
    ph == 2 ?
        (is_ws(b) == 1 ? s :
         b == 61 ? ints_set(s, 107, 4) :
         b == 33 ? ints_set(s, 107, 3) :
         set_err(s, 5)) :
    ph == 3 ? // saw '!'
        (b == 61 || b == 126 ? ints_set(s, 107, 5) : set_err(s, 5)) :
    ph == 4 ? // saw '='
        (b == 126 ? ints_set(s, 107, 5) :
         is_ws(b) == 1 ? ints_set(s, 107, 5) :
         b == 34 ?
             let s1 = ints_set(s, 102, 1) in
             let s2 = ints_set(s1, 104, 0) in
             ints_set(s2, 101, 3) :
         set_err(s, 5)) :
    ph == 5 ? // expect '"'
        (is_ws(b) == 1 ? s :
         b == 34 ?
             let s1 = ints_set(s, 102, 1) in
             let s2 = ints_set(s1, 104, 0) in
             ints_set(s2, 101, 3) :
         set_err(s, 5)) :
    // ph == 6: expect ',' or '}'
    is_ws(b) == 1 ? s :
    b == 44 ? ints_set(s, 107, 0) :
    b == 125 ?
        let s1 = pop_d(s, 2) in
        ints_get(s1, 100, 0) != 0 ? s1 :
        ints_set(s1, 101, 0) :
    set_err(s, 5);

fn step_expr(s: ints, i: int, b: int) -> ints =
    let ist = ints_get(s, 106, -1) in
    is_ws(b) == 1 ? end_ident(s, i) :
    let s0 = ints_set(s, 103, 1) in
    b == 40 ? // '('
        let s1 = end_ident(s0, i) in
        let lst = ints_get(s1, 112, -1) in
        let lln = ints_get(s1, 113, 0) in
        lst >= 0 && is_fn_allowed(s1, lst, lln) == 0 ? set_err(s1, 8) :
        let s2 = ints_set(s1, 112, -1) in
        let s3 = ints_set(s2, 113, 0) in
        push_d(s3, 1) :
    b == 41 ? // ')'
        let s1 = end_ident(s0, i) in
        let s2 = ints_set(s1, 112, -1) in
        let s3 = ints_set(s2, 113, 0) in
        pop_d(s3, 1) :
    b == 123 ? // '{'
        let s1 = end_ident(s0, i) in
        let s2 = ints_set(s1, 112, -1) in
        let s3 = ints_set(s2, 113, 0) in
        let s4 = push_d(s3, 2) in
        ints_get(s4, 100, 0) != 0 ? s4 :
        let s5 = ints_set(s4, 101, 1) in
        ints_set(s5, 107, 0) :
    b == 125 ? set_err(s0, 3) : // stray '}'
    b == 91 ? // '['
        let s1 = end_ident(s0, i) in
        let s2 = ints_set(s1, 112, -1) in
        let s3 = ints_set(s2, 113, 0) in
        let s4 = push_d(s3, 3) in
        ints_get(s4, 100, 0) != 0 ? s4 :
        let s5 = ints_set(s4, 101, 2) in
        let s6 = ints_set(s5, 108, 0) in
        let s7 = ints_set(s6, 109, 0) in
        ints_set(s7, 110, 0) :
    b == 93 ? set_err(s0, 3) : // stray ']'
    b == 34 ?
        let s1 = end_ident(s0, i) in
        let s2 = ints_set(s1, 102, 0) in
        let s3 = ints_set(s2, 104, 0) in
        ints_set(s3, 101, 3) :
    ist >= 0 ?
        (is_m_cont(b) == 1 ? s0 :
         let s1 = end_ident(s0, i) in
         let s2 = ints_set(s1, 112, -1) in
         ints_set(s2, 113, 0)) :
    is_m_start(b) == 1 ? ints_set(s0, 106, i) :
    let s1 = ints_set(s0, 112, -1) in
    ints_set(s1, 113, 0);

fn promql_step(s: ints, i: int, p: int) -> ints =
    let st = ints_get(s, 101, 0) in
    st == 9 ? s :
    let b = gb(s, i) in
    is_allowed(b) == 0 ? set_err(s, 2) :
    st == 3 ? step_string(s, b) :
    st == 2 ? step_range(s, b) :
    st == 1 ? step_label(s, b) :
    step_expr(s, i, b);

fn validate_promql(s: ints, blen: int) -> ints =
    let s0 = init_parser(s, blen) in
    blen <= 0 ? set_err(s0, 1) :
    let s1 = iterate(promql_step, blen, s0, 0) in
    let err = ints_get(s1, 100, 0) in
    let st = ints_get(s1, 101, 0) in
    let ht = ints_get(s1, 103, 0) in
    let d = ints_get(s1, 105, 0) in
    err != 0 ? s1 :
    st == 3 ? set_err(s1, 6) :
    d != 0 || st != 0 ? set_err(s1, 3) :
    ht == 0 ? set_err(s1, 1) :
    s1;

// --- Compact byte writer helpers ---
fn p1(s: ints, p: int, a: int) -> ints = sb(s, p, a);
fn p2(s: ints, p: int, a: int, b: int) -> ints = sb(sb(s, p, a), p + 1, b);
fn p3(s: ints, p: int, a: int, b: int, c: int) -> ints = sb(p2(s, p, a, b), p + 2, c);
fn p4(s: ints, p: int, a: int, b: int, c: int, d: int) -> ints = sb(p3(s, p, a, b, c), p + 3, d);
fn p5(s: ints, p: int, a: int, b: int, c: int, d: int, e: int) -> ints = p2(p3(s, p, a, b, c), p + 3, d, e);
fn p6(s: ints, p: int, a: int, b: int, c: int, d: int, e: int, f: int) -> ints = p3(p3(s, p, a, b, c), p + 3, d, e, f);
fn p7(s: ints, p: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> ints = p3(p4(s, p, a, b, c, d), p + 4, e, f, g);
fn p8(s: ints, p: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int, h: int) -> ints = p4(p4(s, p, a, b, c, d), p + 4, e, f, g, h);

// "up" (2)
fn w_up(s: ints, p: int) -> ints = p2(s, p, 117, 112);

// "sum(up)" (7)
fn w_fn3_up(s: ints, c0: int, c1: int, c2: int) -> ints =
    p7(s, 0, c0, c1, c2, 40, 117, 112, 41);

// "up[5u]" (6)
fn w_rng(s: ints, d: int, u: int) -> ints =
    p6(s, 0, 117, 112, 91, d, u, 93);

// "up{a=\"b\"}" (9)
fn w_lbl1(s: ints, op: int) -> ints =
    p8(sb(s, 8, 125), 0, 117, 112, 123, 97, op, 34, 98, 34);

// "up{a!=\"b\"}" (10)
fn w_lbl2(s: ints, op0: int, op1: int) -> ints =
    p2(p8(s, 0, 117, 112, 123, 97, op0, op1, 34, 98), 8, 34, 125);

fn rec_vec(s: ints, idx: int, blen: int, exp_err: int) -> ints =
    let p = ints_get(s, 1, 0) in
    let f = ints_get(s, 2, 0) in
    let t = ints_get(s, 3, 0) in
    let s_run = validate_promql(s, blen) in
    let err = ints_get(s_run, 100, 0) in
    let ok = err == exp_err ? 1 : 0 in
    let np = ok == 1 ? p + 1 : p in
    let nf = ok == 1 ? f : f + 1 in
    let s1 = ints_set(s_run, 1, np) in
    let s2 = ints_set(s1, 2, nf) in
    let s3 = ints_set(s2, 3, t + 1) in
    let s4 = ints_set(s3, 300 + idx, ok) in
    ints_set(s4, 400 + idx, err);

fn run_tests_a(s: ints) -> ints =
    // 0: Valid simple metric "up"
    let s0 = rec_vec(w_up(s, 0), 0, 2, 0) in
    // 1: Valid metric with ':' ":a:b_1" (6)
    let s1 = rec_vec(p6(s0, 0, 58, 97, 58, 98, 95, 49), 1, 6, 0) in
    // 2: Valid empty selector "up{}" (4)
    let s2 = rec_vec(p4(s1, 0, 117, 112, 123, 125), 2, 4, 0) in
    // 3: Valid label '=' -> up{a="b"} (9)
    let s3 = rec_vec(w_lbl1(s2, 61), 3, 9, 0) in
    // 4: Valid label '!=' -> up{a!="b"} (10)
    let s4 = rec_vec(w_lbl2(s3, 33, 61), 4, 10, 0) in
    // 5: Valid label '=~' -> up{a=~"b"} (10)
    let s5 = rec_vec(w_lbl2(s4, 61, 126), 5, 10, 0) in
    // 6: Valid label '!~' -> up{a!~"b"} (10)
    let s6 = rec_vec(w_lbl2(s5, 33, 126), 6, 10, 0) in
    // 7: Valid two label matchers up{a="b",c="d"} (15)
    let r7 = p7(p8(s6, 0, 117, 112, 123, 97, 61, 34, 98, 34), 8, 44, 99, 61, 34, 100, 34, 125) in
    let s7 = rec_vec(r7, 7, 15, 0) in
    // 8..13: Valid range units s, m, h, d, w, y
    let s8 = rec_vec(w_rng(s7, 53, 115), 8, 6, 0) in
    let s9 = rec_vec(w_rng(s8, 53, 109), 9, 6, 0) in
    let s10 = rec_vec(w_rng(s9, 49, 104), 10, 6, 0) in
    let s11 = rec_vec(w_rng(s10, 50, 100), 11, 6, 0) in
    let s12 = rec_vec(w_rng(s11, 49, 119), 12, 6, 0) in
    let s13 = rec_vec(w_rng(s12, 49, 121), 13, 6, 0) in
    // 14: Valid sum(up)
    let s14 = rec_vec(w_fn3_up(s13, 115, 117, 109), 14, 7, 0) in
    // 15: Valid avg(up)
    let s15 = rec_vec(w_fn3_up(s14, 97, 118, 103), 15, 7, 0) in
    s15;

fn run_tests_b(s: ints) -> ints =
    // 16: Valid min(up)
    let s16 = rec_vec(w_fn3_up(s, 109, 105, 110), 16, 7, 0) in
    // 17: Valid max(up)
    let s17 = rec_vec(w_fn3_up(s16, 109, 97, 120), 17, 7, 0) in
    // 18: Valid count(up) (9)
    let r18 = p4(p5(s17, 0, 99, 111, 117, 110, 116), 5, 40, 117, 112, 41) in
    let s18 = rec_vec(r18, 18, 9, 0) in
    // 19: Valid rate(up[5m]) (12)
    let r19 = p8(p4(s18, 0, 114, 97, 116, 101), 4, 40, 117, 112, 91, 53, 109, 93, 41) in
    let s19 = rec_vec(r19, 19, 12, 0) in
    // 20: Valid irate(up[5m]) (13)
    let r20 = p8(p5(s19, 0, 105, 114, 97, 116, 101), 5, 40, 117, 112, 91, 53, 109, 93, 41) in
    let s20 = rec_vec(r20, 20, 13, 0) in
    // 21: Valid increase(up[1h]) (16)
    let r21 = p8(p8(s20, 0, 105, 110, 99, 114, 101, 97, 115, 101), 8, 40, 117, 112, 91, 49, 104, 93, 41) in
    let s21 = rec_vec(r21, 21, 16, 0) in
    // 22: Valid histogram_quantile(0.9,up) (26)
    let r22a = p8(s21, 0, 104, 105, 115, 116, 111, 103, 114, 97) in
    let r22b = p8(r22a, 8, 109, 95, 113, 117, 97, 110, 116, 105) in
    let r22c = p2(r22b, 16, 108, 101) in
    let r22d = p8(r22c, 18, 40, 48, 46, 57, 44, 117, 112, 41) in
    let s22 = rec_vec(r22d, 22, 26, 0) in
    // 23: Valid sum by (a) (up) (15)
    let r23 = p7(p8(s22, 0, 115, 117, 109, 32, 98, 121, 32, 40), 8, 97, 41, 32, 40, 117, 112, 41) in
    let s23 = rec_vec(r23, 23, 15, 0) in
    // 24: Valid sum without (a) (up) (20)
    let r24a = p8(s23, 0, 115, 117, 109, 32, 119, 105, 116, 104) in
    let r24b = p8(r24a, 8, 111, 117, 116, 32, 40, 97, 41, 32) in
    let r24c = p4(r24b, 16, 40, 117, 112, 41) in
    let s24 = rec_vec(r24c, 24, 20, 0) in
    // 25: Valid escaped quote in label value up{a="\"b\""} (13)
    let r25 = p5(p8(s24, 0, 117, 112, 123, 97, 61, 34, 92, 34), 8, 98, 92, 34, 34, 125) in
    let s25 = rec_vec(r25, 25, 13, 0) in
    s25;

fn run_tests_c(s: ints) -> ints =
    // 26: Reject empty query -> err=1
    let s26 = rec_vec(s, 26, 0, 1) in
    // 27: Reject whitespace-only "   \n" -> err=1
    let s27 = rec_vec(p4(s26, 0, 32, 32, 32, 10), 27, 4, 1) in
    // 28: Reject control byte BEL (0x07) -> err=2
    let s28 = rec_vec(p3(s27, 0, 117, 7, 112), 28, 3, 2) in
    // 29: Reject non-ASCII (0x80) -> err=2
    let s29 = rec_vec(p3(s28, 0, 117, 128, 112), 29, 3, 2) in
    // 30: Reject unbalanced '(' -> err=3
    let s30 = rec_vec(p6(s29, 0, 115, 117, 109, 40, 117, 112), 30, 6, 3) in
    // 31: Reject stray ')' -> err=3
    let s31 = rec_vec(p3(s30, 0, 117, 112, 41), 31, 3, 3) in
    // 32: Reject stray '}' -> err=3
    let s32 = rec_vec(p3(s31, 0, 117, 112, 125), 32, 3, 3) in
    // 33: Reject stray ']' -> err=3
    let s33 = rec_vec(p3(s32, 0, 117, 112, 93), 33, 3, 3) in
    // 34: Reject depth > 16 (17 '(') -> err=4
    let r34a = p8(p8(s33, 0, 40, 40, 40, 40, 40, 40, 40, 40), 8, 40, 40, 40, 40, 40, 40, 40, 40) in
    let s34 = rec_vec(p1(r34a, 16, 40), 34, 17, 4) in
    // 35: Reject invalid label op "==" -> up{a=="b"} (10) -> err=5
    let s35 = rec_vec(w_lbl2(s34, 61, 61), 35, 10, 5) in
    // 36: Reject invalid label op "~~" -> up{a~~"b"} (10) -> err=5
    let s36 = rec_vec(w_lbl2(s35, 126, 126), 36, 10, 5) in
    // 37: Reject invalid label name starting with digit -> up{1="b"} (9) -> err=5
    let r37 = p8(sb(s36, 8, 125), 0, 117, 112, 123, 49, 61, 34, 98, 34) in
    let s37 = rec_vec(r37, 37, 9, 5) in
    // 38: Reject unterminated string -> up{a="b} (8) -> err=6
    let r38 = p8(s37, 0, 117, 112, 123, 97, 61, 34, 98, 125) in
    let s38 = rec_vec(r38, 38, 8, 6) in
    // 39: Reject zero range duration -> up[0s] (6) -> err=7
    let s39 = rec_vec(w_rng(s38, 48, 115), 39, 6, 7) in
    // 40: Reject invalid range unit -> up[5x] (6) -> err=7
    let s40 = rec_vec(w_rng(s39, 53, 120), 40, 6, 7) in
    // 41: Reject empty range -> up[] (4) -> err=7
    let s41 = rec_vec(p4(s40, 0, 117, 112, 91, 93), 41, 4, 7) in
    // 42: Reject negative range -> up[-5m] (7) -> err=7
    let s42 = rec_vec(p7(s41, 0, 117, 112, 91, 45, 53, 109, 93), 42, 7, 7) in
    // 43: Reject disallowed function -> foo(up) (7) -> err=8
    let s43 = rec_vec(w_fn3_up(s42, 102, 111, 111), 43, 7, 8) in
    s43;

fn main(s: ints) -> ints =
    let s0 = ints_set(s, 0, 1347571533) in // 0x50524f4d ("PROM")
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
    let ok = fail == 0 && pass == tot && tot >= 42 ? 1 : 0 in
    ints_set(s7, 4, ok);
