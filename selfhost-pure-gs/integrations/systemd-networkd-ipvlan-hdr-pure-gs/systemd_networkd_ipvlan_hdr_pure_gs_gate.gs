// Pure-GS zero-libc validator for systemd.netdev(5) [NetDev]+[IPVLAN]/[IPVTAP]
// Magic: 1230001740 (0x4950564C "IPVL")

fn w1(s: ints, off: int, a: int) -> ints = ints_set(s, 500 + off, a);
fn w4(s: ints, off: int, a: int, b: int, c: int, d: int) -> ints =
    let s1 = ints_set(s, 500 + off, a) in
    let s2 = ints_set(s1, 501 + off, b) in
    let s3 = ints_set(s2, 502 + off, c) in
    ints_set(s3, 503 + off, d);
fn w8(s: ints, off: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int, h: int) -> ints =
    let s1 = w4(s, off, a, b, c, d) in
    w4(s1, off + 4, e, f, g, h);

fn is_ws(c: int) -> int = (c == 32 || c == 9) ? 1 : 0;
fn is_digit(c: int) -> int = (c >= 48 && c <= 57) ? 1 : 0;
fn is_alpha(c: int) -> int = ((c >= 65 && c <= 90) || (c >= 97 && c <= 122)) ? 1 : 0;
fn is_alnum(c: int) -> int = (is_alpha(c) == 1 || is_digit(c) == 1) ? 1 : 0;
fn is_ctrl(c: int) -> int =
    ((c >= 0 && c < 32 && c != 9 && c != 10 && c != 13) || c == 127) ? 1 : 0;
fn is_name_first(c: int) -> int = (is_alnum(c) == 1 || c == 95) ? 1 : 0;
fn is_name_ch(c: int) -> int = (is_alnum(c) == 1 || c == 95 || c == 45 || c == 46) ? 1 : 0;

fn m_s_nd(s: ints, n: int) -> int = (n == 8 && ints_get(s, 200, 0) == 91 && ints_get(s, 201, 0) == 78 && ints_get(s, 202, 0) == 101 && ints_get(s, 203, 0) == 116 && ints_get(s, 204, 0) == 68 && ints_get(s, 205, 0) == 101 && ints_get(s, 206, 0) == 118 && ints_get(s, 207, 0) == 93) ? 1 : 0;
fn m_s_iv(s: ints, n: int) -> int = (n == 8 && ints_get(s, 200, 0) == 91 && ints_get(s, 201, 0) == 73 && ints_get(s, 202, 0) == 80 && ints_get(s, 203, 0) == 86 && ints_get(s, 204, 0) == 76 && ints_get(s, 205, 0) == 65 && ints_get(s, 206, 0) == 78 && ints_get(s, 207, 0) == 93) ? 1 : 0;
fn m_s_it(s: ints, n: int) -> int = (n == 8 && ints_get(s, 200, 0) == 91 && ints_get(s, 201, 0) == 73 && ints_get(s, 202, 0) == 80 && ints_get(s, 203, 0) == 86 && ints_get(s, 204, 0) == 84 && ints_get(s, 205, 0) == 65 && ints_get(s, 206, 0) == 80 && ints_get(s, 207, 0) == 93) ? 1 : 0;
fn m_k_name(s: ints, n: int) -> int = (n == 4 && ints_get(s, 200, 0) == 78 && ints_get(s, 201, 0) == 97 && ints_get(s, 202, 0) == 109 && ints_get(s, 203, 0) == 101) ? 1 : 0;
fn m_k_kind(s: ints, n: int) -> int = (n == 4 && ints_get(s, 200, 0) == 75 && ints_get(s, 201, 0) == 105 && ints_get(s, 202, 0) == 110 && ints_get(s, 203, 0) == 100) ? 1 : 0;
fn m_k_mtu(s: ints, n: int) -> int = (n == 8 && ints_get(s, 200, 0) == 77 && ints_get(s, 201, 0) == 84 && ints_get(s, 202, 0) == 85 && ints_get(s, 203, 0) == 66 && ints_get(s, 204, 0) == 121 && ints_get(s, 205, 0) == 116 && ints_get(s, 206, 0) == 101 && ints_get(s, 207, 0) == 115) ? 1 : 0;
fn m_k_desc(s: ints, n: int) -> int = (n == 11 && ints_get(s, 200, 0) == 68 && ints_get(s, 201, 0) == 101 && ints_get(s, 202, 0) == 115 && ints_get(s, 203, 0) == 99 && ints_get(s, 204, 0) == 114 && ints_get(s, 205, 0) == 105 && ints_get(s, 206, 0) == 112 && ints_get(s, 207, 0) == 116 && ints_get(s, 208, 0) == 105 && ints_get(s, 209, 0) == 111 && ints_get(s, 210, 0) == 110) ? 1 : 0;
fn m_k_mode(s: ints, n: int) -> int = (n == 4 && ints_get(s, 200, 0) == 77 && ints_get(s, 201, 0) == 111 && ints_get(s, 202, 0) == 100 && ints_get(s, 203, 0) == 101) ? 1 : 0;
fn m_k_flags(s: ints, n: int) -> int = (n == 5 && ints_get(s, 200, 0) == 70 && ints_get(s, 201, 0) == 108 && ints_get(s, 202, 0) == 97 && ints_get(s, 203, 0) == 103 && ints_get(s, 204, 0) == 115) ? 1 : 0;
fn m_v_iv(s: ints, base: int, n: int) -> int = (n == 6 && ints_get(s, base + 0, 0) == 105 && ints_get(s, base + 1, 0) == 112 && ints_get(s, base + 2, 0) == 118 && ints_get(s, base + 3, 0) == 108 && ints_get(s, base + 4, 0) == 97 && ints_get(s, base + 5, 0) == 110) ? 1 : 0;
fn m_v_it(s: ints, base: int, n: int) -> int = (n == 6 && ints_get(s, base + 0, 0) == 105 && ints_get(s, base + 1, 0) == 112 && ints_get(s, base + 2, 0) == 118 && ints_get(s, base + 3, 0) == 116 && ints_get(s, base + 4, 0) == 97 && ints_get(s, base + 5, 0) == 112) ? 1 : 0;
fn m_v_l2(s: ints, base: int, n: int) -> int = (n == 2 && ints_get(s, base + 0, 0) == 76 && ints_get(s, base + 1, 0) == 50) ? 1 : 0;
fn m_v_l3(s: ints, base: int, n: int) -> int = (n == 2 && ints_get(s, base + 0, 0) == 76 && ints_get(s, base + 1, 0) == 51) ? 1 : 0;
fn m_v_l3s(s: ints, base: int, n: int) -> int = (n == 3 && ints_get(s, base + 0, 0) == 76 && ints_get(s, base + 1, 0) == 51 && ints_get(s, base + 2, 0) == 83) ? 1 : 0;
fn m_v_br(s: ints, base: int, n: int) -> int = (n == 6 && ints_get(s, base + 0, 0) == 98 && ints_get(s, base + 1, 0) == 114 && ints_get(s, base + 2, 0) == 105 && ints_get(s, base + 3, 0) == 100 && ints_get(s, base + 4, 0) == 103 && ints_get(s, base + 5, 0) == 101) ? 1 : 0;
fn m_v_pr(s: ints, base: int, n: int) -> int = (n == 7 && ints_get(s, base + 0, 0) == 112 && ints_get(s, base + 1, 0) == 114 && ints_get(s, base + 2, 0) == 105 && ints_get(s, base + 3, 0) == 118 && ints_get(s, base + 4, 0) == 97 && ints_get(s, base + 5, 0) == 116 && ints_get(s, base + 6, 0) == 101) ? 1 : 0;
fn m_v_vp(s: ints, base: int, n: int) -> int = (n == 4 && ints_get(s, base + 0, 0) == 118 && ints_get(s, base + 1, 0) == 101 && ints_get(s, base + 2, 0) == 112 && ints_get(s, base + 3, 0) == 97) ? 1 : 0;

fn pow2(bit: int) -> int =
    (bit == 0) ? 1 : (bit == 1) ? 2 : (bit == 2) ? 4 : (bit == 3) ? 8 : (bit == 4) ? 16 : 32;

fn has_bit(mask: int, bit: int) -> int =
    let p = pow2(bit) in
    let q = mask / p in
    ((q - (q / 2) * 2) == 1) ? 1 : 0;

fn set_bit(mask: int, bit: int) -> int =
    (has_bit(mask, bit) == 1) ? mask : (mask + pow2(bit));

fn sec_nd(s: ints) -> ints =
    (ints_get(s, 13, 0) == 1) ? ints_set(s, 11, 12) :
    let s1 = ints_set(s, 13, 1) in
    let s2 = ints_set(s1, 12, 1) in
    ints_set(s2, 10, 1);

fn sec_iv(s: ints) -> ints =
    (ints_get(s, 14, 0) == 1 || ints_get(s, 15, 0) == 1) ? ints_set(s, 11, 12) :
    let s1 = ints_set(s, 14, 1) in
    let s2 = ints_set(s1, 12, 2) in
    ints_set(s2, 10, 1);

fn sec_it(s: ints) -> ints =
    (ints_get(s, 14, 0) == 1 || ints_get(s, 15, 0) == 1) ? ints_set(s, 11, 12) :
    let s1 = ints_set(s, 15, 1) in
    let s2 = ints_set(s1, 12, 3) in
    ints_set(s2, 10, 1);

fn close_sec(s: ints) -> ints =
    let n = ints_get(s, 23, 0) in
    (m_s_nd(s, n) == 1) ? sec_nd(s) :
    (m_s_iv(s, n) == 1) ? sec_iv(s) :
    (m_s_it(s, n) == 1) ? sec_it(s) :
    ints_set(s, 11, 11);

fn resolve_key(s: ints) -> ints =
    let sec = ints_get(s, 12, 0) in
    let n = ints_get(s, 17, 0) in
    let mask = ints_get(s, 22, 0) in
    let kid =
        (sec == 1 && m_k_name(s, n) == 1) ? 1 :
        (sec == 1 && m_k_kind(s, n) == 1) ? 2 :
        (sec == 1 && m_k_mtu(s, n) == 1) ? 3 :
        (sec == 1 && m_k_desc(s, n) == 1) ? 4 :
        ((sec == 2 || sec == 3) && m_k_mode(s, n) == 1) ? 5 :
        ((sec == 2 || sec == 3) && m_k_flags(s, n) == 1) ? 6 :
        0
    in
    (kid == 0) ? ints_set(s, 11, 14) :
    (has_bit(mask, kid - 1) == 1) ? ints_set(s, 11, 15) :
    let s1 = ints_set(s, 22, set_bit(mask, kid - 1)) in
    let s2 = ints_set(s1, 24, kid) in
    let s3 = ints_set(s2, 18, 0) in
    let s4 = ints_set(s3, 19, 0) in
    let s5 = ints_set(s4, 20, 1) in
    let s6 = ints_set(s5, 21, 1) in
    let s7 = ints_set(s6, 25, 0) in
    ints_set(s7, 10, 4);

fn finish_val(s: ints) -> ints =
    let kid = ints_get(s, 24, 0) in
    let vlen = ints_get(s, 25, 0) in
    let num = ints_get(s, 19, 0) in
    let all_dig = ints_get(s, 20, 0) in
    let name_ok = ints_get(s, 21, 0) in
    (vlen == 0) ? ints_set(s, 11, 23) :
    (kid == 1) ? ((vlen >= 1 && vlen <= 15 && name_ok == 1) ? s : ints_set(s, 11, 16)) :
    (kid == 2) ? (
        (m_v_iv(s, 350, vlen) == 1) ? ints_set(s, 16, 1) :
        (m_v_it(s, 350, vlen) == 1) ? ints_set(s, 16, 2) :
        ints_set(s, 11, 17)
    ) :
    (kid == 3) ? ((all_dig == 1 && num >= 68 && num <= 65535) ? s : ints_set(s, 11, 18)) :
    (kid == 4) ? ((vlen >= 1 && vlen <= 64) ? s : ints_set(s, 11, 19)) :
    (kid == 5) ? (
        (m_v_l2(s, 350, vlen) == 1 || m_v_l3(s, 350, vlen) == 1 || m_v_l3s(s, 350, vlen) == 1) ? s :
        ints_set(s, 11, 20)
    ) :
    (kid == 6) ? (
        (m_v_br(s, 350, vlen) == 1 || m_v_pr(s, 350, vlen) == 1 || m_v_vp(s, 350, vlen) == 1) ? s :
        ints_set(s, 11, 21)
    ) :
    ints_set(s, 11, 14);

fn start_key(s: ints, c: int) -> ints =
    let sec = ints_get(s, 12, 0) in
    (sec == 0) ? ints_set(s, 11, 13) :
    let s1 = ints_set(s, 200, c) in
    let s2 = ints_set(s1, 17, 1) in
    ints_set(s2, 10, 3);

fn start_sec(s: ints) -> ints =
    let s1 = ints_set(s, 200, 91) in
    let s2 = ints_set(s1, 23, 1) in
    ints_set(s2, 10, 2);

fn step_bol(s: ints, c: int) -> ints =
    (is_ws(c) == 1) ? s :
    (c == 35 || c == 59) ? ints_set(s, 10, 1) :
    (c == 13) ? ints_set(s, 10, 6) :
    (c == 10) ? s :
    (c == 91) ? start_sec(s) :
    start_key(s, c);

fn step_cmt(s: ints, c: int) -> ints =
    (c == 13) ? ints_set(s, 10, 6) :
    (c == 10) ? ints_set(s, 10, 0) :
    s;

fn step_sec(s: ints, c: int) -> ints =
    let n = ints_get(s, 23, 0) in
    (c == 10 || c == 13) ? ints_set(s, 11, 11) :
    (n >= 32) ? ints_set(s, 11, 11) :
    let s1 = ints_set(s, 200 + n, c) in
    let s2 = ints_set(s1, 23, n + 1) in
    (c == 93) ? close_sec(s2) : s2;

fn step_key(s: ints, c: int) -> ints =
    let n = ints_get(s, 17, 0) in
    (c == 10 || c == 13) ? ints_set(s, 11, 22) :
    (c == 61) ? resolve_key(s) :
    (is_ws(c) == 1) ? s :
    (n >= 32) ? ints_set(s, 11, 14) :
    let s1 = ints_set(s, 200 + n, c) in
    ints_set(s1, 17, n + 1);

fn append_val_ch(s: ints, c: int) -> ints =
    let vlen = ints_get(s, 18, 0) in
    let num = ints_get(s, 19, 0) in
    let name_ok = ints_get(s, 21, 0) in
    (vlen >= 64) ? ints_set(s, 11, 19) :
    let s1 = ints_set(s, 350 + vlen, c) in
    let s2 = ints_set(s1, 18, vlen + 1) in
    let s3 = (is_digit(c) == 1 && num < 1000000) ? ints_set(s2, 19, num * 10 + (c - 48)) : ints_set(s2, 20, 0) in
    let nok = (vlen == 0) ? is_name_first(c) : ((name_ok == 1 && is_name_ch(c) == 1) ? 1 : 0) in
    let s4 = (is_ws(c) == 1) ? s3 : ints_set(s3, 21, nok) in
    let s5 = (is_ws(c) == 1) ? s4 : ints_set(s4, 25, vlen + 1) in
    ints_set(s5, 10, 5);

fn step_eq_ws(s: ints, c: int) -> ints =
    (is_ws(c) == 1) ? s :
    (c == 10 || c == 13) ? ints_set(s, 11, 23) :
    append_val_ch(s, c);

fn step_val(s: ints, c: int) -> ints =
    (c == 13) ? ints_set(finish_val(s), 10, 6) :
    (c == 10) ? ints_set(finish_val(s), 10, 0) :
    append_val_ch(s, c);

fn step_cr(s: ints, c: int) -> ints =
    (c == 10) ? ints_set(s, 10, 0) :
    ints_set(s, 11, 26);

fn step_char(s: ints, i: int, p: int) -> ints =
    let err = ints_get(s, 11, 0) in
    let lm = ints_get(s, 10, 0) in
    let c = ints_get(s, 500 + i, 0) in
    (err != 0) ? s :
    (is_ctrl(c) == 1) ? ints_set(s, 11, 27) :
    (lm == 0) ? step_bol(s, c) :
    (lm == 1) ? step_cmt(s, c) :
    (lm == 2) ? step_sec(s, c) :
    (lm == 3) ? step_key(s, c) :
    (lm == 4) ? step_eq_ws(s, c) :
    (lm == 5) ? step_val(s, c) :
    step_cr(s, c);

fn finalize(s: ints) -> ints =
    let err = ints_get(s, 11, 0) in
    let lm = ints_get(s, 10, 0) in
    let h_nd = ints_get(s, 13, 0) in
    let h_iv = ints_get(s, 14, 0) in
    let h_it = ints_get(s, 15, 0) in
    let kv = ints_get(s, 16, 0) in
    (err != 0) ? s :
    (lm == 2) ? ints_set(s, 11, 11) :
    (lm == 3) ? ints_set(s, 11, 22) :
    (lm == 4) ? ints_set(s, 11, 23) :
    (lm == 6) ? ints_set(s, 11, 26) :
    (h_nd == 0) ? ints_set(s, 11, 24) :
    (h_iv == 0 && h_it == 0) ? ints_set(s, 11, 25) :
    (kv == 1 && h_iv == 0) ? ints_set(s, 11, 28) :
    (kv == 2 && h_it == 0) ? ints_set(s, 11, 28) :
    s;

fn validate(s: ints, n: int) -> ints =
    let s0 = ints_set(s, 10, 0) in
    let s1 = ints_set(s0, 11, 0) in
    let s2 = ints_set(s1, 12, 0) in
    let s3 = ints_set(s2, 13, 0) in
    let s4 = ints_set(s3, 14, 0) in
    let s5 = ints_set(s4, 15, 0) in
    let s6 = ints_set(s5, 16, 0) in
    let s7 = ints_set(s6, 22, 0) in
    let s8 = iterate(step_char, n, s7, 0) in
    let s9 = step_char(ints_set(s8, 500 + n, 10), n, 0) in
    finalize(s9);

fn rec_vec(s: ints, idx: int, n: int, exp_err: int) -> ints =
    let sv = validate(s, n) in
    let got = ints_get(sv, 11, 0) in
    let ok = (got == exp_err) ? 1 : 0 in
    let s1 = ints_set(sv, 300 + idx, ok) in
    let s2 = ints_set(s1, 400 + idx, got) in
    let pass = ints_get(s2, 1, 0) in
    let fail = ints_get(s2, 2, 0) in
    let tot = ints_get(s2, 3, 0) in
    let s3 = ints_set(s2, 1, pass + ok) in
    let s4 = ints_set(s3, 2, fail + (1 - ok)) in
    ints_set(s4, 3, tot + 1);
fn vec_0(s: ints) -> ints = rec_vec(w1(w1(w1(w8(w8(w8(w8(w8(w8(s,0,91,78,101,116,68,101,118,93),8,10,78,97,109,101,61,105,112),16,118,108,97,110,48,10,75,105),24,110,100,61,105,112,118,108,97),32,110,10,91,73,80,86,76,65),40,78,93,10,77,111,100,101,61),48,76),49,50),50,10), 0, 51, 0);
fn vec_1(s: ints) -> ints = rec_vec(w1(w1(w1(w8(w8(w8(w8(w8(w8(s,0,91,78,101,116,68,101,118,93),8,10,78,97,109,101,61,105,112),16,118,108,97,110,49,10,75,105),24,110,100,61,105,112,118,108,97),32,110,10,91,73,80,86,76,65),40,78,93,10,77,111,100,101,61),48,76),49,51),50,10), 1, 51, 0);
fn vec_2(s: ints) -> ints = rec_vec(w4(w8(w8(w8(w8(w8(w8(s,0,91,78,101,116,68,101,118,93),8,10,78,97,109,101,61,105,112),16,118,108,97,110,50,10,75,105),24,110,100,61,105,112,118,108,97),32,110,10,91,73,80,86,76,65),40,78,93,10,77,111,100,101,61),48,76,51,83,10), 2, 52, 0);
fn vec_3(s: ints) -> ints = rec_vec(w1(w1(w1(w8(w8(w8(w8(w8(w8(s,0,91,78,101,116,68,101,118,93),8,10,78,97,109,101,61,105,112),16,118,116,97,112,48,10,75,105),24,110,100,61,105,112,118,116,97),32,112,10,91,73,80,86,84,65),40,80,93,10,77,111,100,101,61),48,76),49,50),50,10), 3, 51, 0);
fn vec_4(s: ints) -> ints = rec_vec(w1(w1(w1(w8(w8(w8(w8(w8(w8(s,0,91,78,101,116,68,101,118,93),8,10,78,97,109,101,61,105,112),16,118,116,97,112,49,10,75,105),24,110,100,61,105,112,118,116,97),32,112,10,91,73,80,86,84,65),40,80,93,10,77,111,100,101,61),48,76),49,51),50,10), 4, 51, 0);
fn vec_5(s: ints) -> ints = rec_vec(w4(w8(w8(w8(w8(w8(w8(s,0,91,78,101,116,68,101,118,93),8,10,78,97,109,101,61,105,112),16,118,116,97,112,50,10,75,105),24,110,100,61,105,112,118,116,97),32,112,10,91,73,80,86,84,65),40,80,93,10,77,111,100,101,61),48,76,51,83,10), 5, 52, 0);
fn vec_6(s: ints) -> ints = rec_vec(w1(w4(w8(w8(w8(w8(w8(w8(w8(s,0,91,78,101,116,68,101,118,93),8,10,78,97,109,101,61,105,112),16,118,48,10,75,105,110,100,61),24,105,112,118,108,97,110,10,91),32,73,80,86,76,65,78,93,10),40,77,111,100,101,61,76,50,10),48,70,108,97,103,115,61,98,114),56,105,100,103,101),60,10), 6, 61, 0);
fn vec_7(s: ints) -> ints = rec_vec(w1(w1(w4(w8(w8(w8(w8(w8(w8(w8(s,0,91,78,101,116,68,101,118,93),8,10,78,97,109,101,61,105,112),16,118,49,10,75,105,110,100,61),24,105,112,118,108,97,110,10,91),32,73,80,86,76,65,78,93,10),40,77,111,100,101,61,76,51,10),48,70,108,97,103,115,61,112,114),56,105,118,97,116),60,101),61,10), 7, 62, 0);
fn vec_8(s: ints) -> ints = rec_vec(w1(w1(w1(w8(w8(w8(w8(w8(w8(w8(s,0,91,78,101,116,68,101,118,93),8,10,78,97,109,101,61,105,112),16,118,50,10,75,105,110,100,61),24,105,112,118,108,97,110,10,91),32,73,80,86,76,65,78,93,10),40,77,111,100,101,61,76,50,10),48,70,108,97,103,115,61,118,101),56,112),57,97),58,10), 8, 59, 0);
fn vec_9(s: ints) -> ints = rec_vec(w1(w1(w4(w8(w8(w8(w8(w8(w8(s,0,91,78,101,116,68,101,118,93),8,10,78,97,109,101,61,105,112),16,118,51,10,75,105,110,100,61),24,105,112,118,108,97,110,10,77),32,84,85,66,121,116,101,115,61),40,49,53,48,48,10,91,73,80),48,86,76,65,78),52,93),53,10), 9, 54, 0);
fn vec_10(s: ints) -> ints = rec_vec(w1(w1(w1(w4(w8(w8(w8(w8(w8(w8(w8(s,0,91,78,101,116,68,101,118,93),8,10,78,97,109,101,61,105,112),16,118,52,10,75,105,110,100,61),24,105,112,118,108,97,110,10,77),32,84,85,66,121,116,101,115,61),40,57,48,48,48,10,91,73,80),48,86,76,65,78,93,10,77,111),56,100,101,61,76),60,51),61,83),62,10), 10, 63, 0);
fn vec_11(s: ints) -> ints = rec_vec(w8(w8(w8(w8(w8(w8(w8(w8(s,0,91,78,101,116,68,101,118,93),8,10,78,97,109,101,61,105,112),16,118,53,10,75,105,110,100,61),24,105,112,118,108,97,110,10,68),32,101,115,99,114,105,112,116,105),40,111,110,61,77,97,105,110,32),48,117,112,108,105,110,107,10,91),56,73,80,86,76,65,78,93,10), 11, 64, 0);
fn vec_12(s: ints) -> ints = rec_vec(w1(w8(w8(w8(w8(w8(w8(w8(w8(s,0,35,32,99,111,109,109,101,110),8,116,10,91,78,101,116,68,101),16,118,93,10,78,97,109,101,61),24,105,112,118,54,10,75,105,110),32,100,61,105,112,118,108,97,110),40,10,59,32,115,101,109,105,10),48,91,73,80,86,76,65,78,93),56,10,77,111,100,101,61,76,50),64,10), 12, 65, 0);
fn vec_13(s: ints) -> ints = rec_vec(w1(w1(w1(w8(w8(w8(w8(w8(w8(w8(w8(s,0,91,78,101,116,68,101,118,93),8,13,10,78,97,109,101,61,105),16,112,118,55,13,10,75,105,110),24,100,61,105,112,118,108,97,110),32,13,10,91,73,80,86,76,65),40,78,93,13,10,77,111,100,101),48,61,76,51,13,10,70,108,97),56,103,115,61,98,114,105,100,103),64,101),65,13),66,10), 13, 67, 0);
fn vec_14(s: ints) -> ints = rec_vec(w8(w8(w8(w8(w8(w8(w8(w8(w8(s,0,10,32,32,91,78,101,116,68),8,101,118,93,32,32,10,32,32),16,78,97,109,101,32,61,32,105),24,112,118,56,32,10,32,32,75),32,105,110,100,32,61,32,105,112),40,118,108,97,110,32,10,32,32),48,91,73,80,86,76,65,78,93),56,32,32,10,32,32,77,111,100),64,101,32,61,32,76,50,32,10), 14, 72, 0);
fn vec_15(s: ints) -> ints = rec_vec(w8(w8(w8(w8(w8(w8(s,0,91,73,80,86,76,65,78,93),8,10,77,111,100,101,61,76,50),16,10,91,78,101,116,68,101,118),24,93,10,78,97,109,101,61,105),32,112,118,57,10,75,105,110,100),40,61,105,112,118,108,97,110,10), 15, 48, 0);
fn vec_16(s: ints) -> ints = rec_vec(w1(w1(w8(w8(w8(w8(w8(w8(s,0,91,78,101,116,68,101,118,93),8,10,78,97,109,101,61,97,95),16,98,45,49,46,48,10,75,105),24,110,100,61,105,112,118,108,97),32,110,10,91,73,80,86,76,65),40,78,93,10,77,111,100,101,61),48,76),49,50), 16, 50, 0);
fn vec_17(s: ints) -> ints = rec_vec(w8(w8(w8(w8(w8(w8(w8(w8(w8(w8(w8(w8(s,0,91,78,101,116,68,101,118,93),8,10,78,97,109,101,61,105,112),16,118,95,102,117,108,108,10,75),24,105,110,100,61,105,112,118,116),32,97,112,10,77,84,85,66,121),40,116,101,115,61,49,52,50,48),48,10,68,101,115,99,114,105,112),56,116,105,111,110,61,84,97,112),64,10,91,73,80,86,84,65,80),72,93,10,77,111,100,101,61,76),80,51,10,70,108,97,103,115,61),88,112,114,105,118,97,116,101,10), 17, 96, 0);
fn vec_18(s: ints) -> ints = rec_vec(s, 18, 0, 24);
fn vec_19(s: ints) -> ints = rec_vec(w1(w1(w1(w4(w8(s,0,35,32,111,110,108,121,32,99),8,111,109,109,101),12,110),13,116),14,10), 19, 15, 24);
fn vec_20(s: ints) -> ints = rec_vec(w1(w1(w1(w4(w8(w8(w8(s,0,91,78,101,116,68,101,118,93),8,10,78,97,109,101,61,105,112),16,118,48,10,75,105,110,100,61),24,105,112,118,108),28,97),29,110),30,10), 20, 31, 25);
fn vec_21(s: ints) -> ints = rec_vec(w1(w8(w8(s,0,91,73,80,86,76,65,78,93),8,10,77,111,100,101,61,76,50),16,10), 21, 17, 24);
fn vec_22(s: ints) -> ints = rec_vec(w1(w4(w8(w8(w8(s,0,91,78,101,116,68,101,118,93),8,10,78,97,109,101,61,105,112),16,118,48,10,91,85,110,107,110),24,111,119,110,93),28,10), 22, 29, 11);
fn vec_23(s: ints) -> ints = rec_vec(w1(w1(w8(w8(s,0,91,78,101,116,68,101,118,10),8,78,97,109,101,61,105,112,118),16,48),17,10), 23, 18, 11);
fn vec_24(s: ints) -> ints = rec_vec(w1(w4(w8(w8(w8(w8(s,0,91,78,101,116,68,101,118,93),8,10,78,97,109,101,61,105,112),16,118,48,10,91,78,101,116,68),24,101,118,93,10,91,73,80,86),32,76,65,78,93),36,10), 24, 37, 12);
fn vec_25(s: ints) -> ints = rec_vec(w1(w1(w1(w8(w8(w8(s,0,91,78,101,116,68,101,118,93),8,10,91,73,80,86,76,65,78),16,93,10,91,73,80,86,76,65),24,78),25,93),26,10), 25, 27, 12);
fn vec_26(s: ints) -> ints = rec_vec(w1(w1(w1(w8(w8(w8(s,0,91,78,101,116,68,101,118,93),8,10,91,73,80,86,76,65,78),16,93,10,91,73,80,86,84,65),24,80),25,93),26,10), 26, 27, 12);
fn vec_27(s: ints) -> ints = rec_vec(w4(w8(w8(w8(s,0,78,97,109,101,61,105,112,118),8,48,10,91,78,101,116,68,101),16,118,93,10,91,73,80,86,76),24,65,78,93,10), 27, 28, 13);
fn vec_28(s: ints) -> ints = rec_vec(w1(w1(w8(w8(w8(s,0,91,78,101,116,68,101,118,93),8,10,70,111,111,61,98,97,114),16,10,91,73,80,86,76,65,78),24,93),25,10), 28, 26, 14);
fn vec_29(s: ints) -> ints = rec_vec(w1(w1(w8(w8(w8(s,0,91,78,101,116,68,101,118,93),8,10,77,111,100,101,61,76,50),16,10,91,73,80,86,76,65,78),24,93),25,10), 29, 26, 14);
fn vec_30(s: ints) -> ints = rec_vec(w8(w8(w8(w8(s,0,91,78,101,116,68,101,118,93),8,10,91,73,80,86,76,65,78),16,93,10,77,84,85,66,121,116),24,101,115,61,49,53,48,48,10), 30, 32, 14);
fn vec_31(s: ints) -> ints = rec_vec(w8(w8(w8(w8(s,0,91,78,101,116,68,101,118,93),8,10,78,97,109,101,61,97,10),16,78,97,109,101,61,98,10,91),24,73,80,86,76,65,78,93,10), 31, 32, 15);
fn vec_32(s: ints) -> ints = rec_vec(w1(w1(w8(w8(w8(w8(s,0,91,78,101,116,68,101,118,93),8,10,91,73,80,86,76,65,78),16,93,10,77,111,100,101,61,76),24,50,10,77,111,100,101,61,76),32,51),33,10), 32, 34, 15);
fn vec_33(s: ints) -> ints = rec_vec(w4(w8(w8(w8(s,0,91,78,101,116,68,101,118,93),8,10,78,97,109,101,61,46,98),16,97,100,10,91,73,80,86,76),24,65,78,93,10), 33, 28, 16);
fn vec_34(s: ints) -> ints = rec_vec(w4(w8(w8(w8(s,0,91,78,101,116,68,101,118,93),8,10,78,97,109,101,61,98,97),16,100,33,10,91,73,80,86,76),24,65,78,93,10), 34, 28, 16);
fn vec_35(s: ints) -> ints = rec_vec(w8(w8(w8(w8(w8(s,0,91,78,101,116,68,101,118,93),8,10,78,97,109,101,61,97,98),16,99,100,101,102,103,104,105,106),24,107,108,109,110,111,112,10,91),32,73,80,86,76,65,78,93,10), 35, 40, 16);
fn vec_36(s: ints) -> ints = rec_vec(w1(w1(w1(w4(w8(w8(w8(s,0,91,78,101,116,68,101,118,93),8,10,75,105,110,100,61,109,97),16,99,118,108,97,110,10,91,73),24,80,86,76,65),28,78),29,93),30,10), 36, 31, 17);
fn vec_37(s: ints) -> ints = rec_vec(w1(w4(w8(w8(w8(s,0,91,78,101,116,68,101,118,93),8,10,77,84,85,66,121,116,101),16,115,61,48,10,91,73,80,86),24,76,65,78,93),28,10), 37, 29, 18);
fn vec_38(s: ints) -> ints = rec_vec(w1(w1(w1(w4(w8(w8(w8(s,0,91,78,101,116,68,101,118,93),8,10,77,84,85,66,121,116,101),16,115,61,97,98,99,10,91,73),24,80,86,76,65),28,78),29,93),30,10), 38, 31, 18);
fn vec_39(s: ints) -> ints = rec_vec(w1(w1(w8(w8(w8(s,0,91,78,101,116,68,101,118,93),8,10,91,73,80,86,76,65,78),16,93,10,77,111,100,101,61,76),24,52),25,10), 39, 26, 20);
fn vec_40(s: ints) -> ints = rec_vec(w8(w8(w8(w8(s,0,91,78,101,116,68,101,118,93),8,10,91,73,80,86,76,65,78),16,93,10,70,108,97,103,115,61),24,112,114,111,109,105,115,99,10), 40, 32, 21);
fn vec_41(s: ints) -> ints = rec_vec(w1(w1(w1(w4(w8(w8(s,0,91,78,101,116,68,101,118,93),8,10,78,97,109,101,10,91,73),16,80,86,76,65),20,78),21,93),22,10), 41, 23, 22);
fn vec_42(s: ints) -> ints = rec_vec(w8(w8(w8(s,0,91,78,101,116,68,101,118,93),8,10,78,97,109,101,61,10,91),16,73,80,86,76,65,78,93,10), 42, 24, 23);
fn vec_43(s: ints) -> ints = rec_vec(w1(w1(w4(w8(w8(s,0,91,78,101,116,68,101,118,93),8,13,66,97,100,10,91,73,80),16,86,76,65,78),20,93),21,10), 43, 22, 26);
fn vec_44(s: ints) -> ints = rec_vec(w1(w1(w8(w8(w8(s,0,91,78,101,116,68,101,118,93),8,10,78,97,109,101,61,97,0),16,10,91,73,80,86,76,65,78),24,93),25,10), 44, 26, 27);
fn vec_45(s: ints) -> ints = rec_vec(w1(w1(w4(w8(w8(w8(s,0,91,78,101,116,68,101,118,93),8,10,75,105,110,100,61,105,112),16,118,116,97,112,10,91,73,80),24,86,76,65,78),28,93),29,10), 45, 30, 28);

fn run_a(s: ints) -> ints =
    let t0 = vec_0(s) in
    let t1 = vec_1(t0) in
    let t2 = vec_2(t1) in
    let t3 = vec_3(t2) in
    let t4 = vec_4(t3) in
    let t5 = vec_5(t4) in
    let t6 = vec_6(t5) in
    let t7 = vec_7(t6) in
    let t8 = vec_8(t7) in
    let t9 = vec_9(t8) in
    let t10 = vec_10(t9) in
    let t11 = vec_11(t10) in
    let t12 = vec_12(t11) in
    let t13 = vec_13(t12) in
    let t14 = vec_14(t13) in
    let t15 = vec_15(t14) in
    let t16 = vec_16(t15) in
    vec_17(t16);
fn run_b(s: ints) -> ints =
    let t18 = vec_18(s) in
    let t19 = vec_19(t18) in
    let t20 = vec_20(t19) in
    let t21 = vec_21(t20) in
    let t22 = vec_22(t21) in
    let t23 = vec_23(t22) in
    let t24 = vec_24(t23) in
    let t25 = vec_25(t24) in
    let t26 = vec_26(t25) in
    let t27 = vec_27(t26) in
    let t28 = vec_28(t27) in
    let t29 = vec_29(t28) in
    let t30 = vec_30(t29) in
    vec_31(t30);
fn run_c(s: ints) -> ints =
    let t32 = vec_32(s) in
    let t33 = vec_33(t32) in
    let t34 = vec_34(t33) in
    let t35 = vec_35(t34) in
    let t36 = vec_36(t35) in
    let t37 = vec_37(t36) in
    let t38 = vec_38(t37) in
    let t39 = vec_39(t38) in
    let t40 = vec_40(t39) in
    let t41 = vec_41(t40) in
    let t42 = vec_42(t41) in
    let t43 = vec_43(t42) in
    let t44 = vec_44(t43) in
    vec_45(t44);

fn main(s: ints) -> ints =
    let s0 = ints_set(s, 0, 1230001740) in
    let s1 = ints_set(s0, 1, 0) in
    let s2 = ints_set(s1, 2, 0) in
    let s3 = ints_set(s2, 3, 0) in
    let s4 = ints_set(s3, 4, 0) in
    let s5 = run_a(s4) in
    let s6 = run_b(s5) in
    let s7 = run_c(s6) in
    let pass = ints_get(s7, 1, 0) in
    let fail = ints_get(s7, 2, 0) in
    let tot = ints_get(s7, 3, 0) in
    let ok = (fail == 0 && pass == tot && tot >= 44) ? 1 : 0 in
    ints_set(s7, 4, ok);
