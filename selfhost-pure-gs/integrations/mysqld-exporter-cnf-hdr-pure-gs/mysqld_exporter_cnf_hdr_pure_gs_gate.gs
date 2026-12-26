// Pure-GS zero-libc validator for Prometheus mysqld_exporter .my.cnf INI
// Magic: 1297704536 (0x4D594558 "MYEX")

fn w1(s: ints, off: int, a: int) -> ints = ints_set(s, 500 + off, a);
fn w4(s: ints, off: int, a: int, b: int, c: int, d: int) -> ints =
    let s1 = ints_set(s, 500 + off, a) in
    let s2 = ints_set(s1, 501 + off, b) in
    let s3 = ints_set(s2, 502 + off, c) in
    ints_set(s3, 503 + off, d);
fn w8(s: ints, off: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int, h: int) -> ints =
    let s1 = w4(s, off, a, b, c, d) in
    w4(s1, off + 4, e, f, g, h);

fn is_ctrl(c: int) -> int =
    ((c >= 0 && c < 32 && c != 9 && c != 10 && c != 13) || c == 127) ? 1 : 0;
fn is_key_ch(c: int) -> int =
    ((c >= 97 && c <= 122) || (c >= 65 && c <= 90) || (c >= 48 && c <= 57) || c == 95 || c == 45 || c == 46) ? 1 : 0;

fn m_s0(s: ints, n: int) -> int = (n == 6 && ints_get(s, 200, 0) == 99 && ints_get(s, 201, 0) == 108 && ints_get(s, 202, 0) == 105 && ints_get(s, 203, 0) == 101 && ints_get(s, 204, 0) == 110 && ints_get(s, 205, 0) == 116) ? 1 : 0;
fn m_s1(s: ints, n: int) -> int = (n == 14 && ints_get(s, 200, 0) == 99 && ints_get(s, 201, 0) == 108 && ints_get(s, 202, 0) == 105 && ints_get(s, 203, 0) == 101 && ints_get(s, 204, 0) == 110 && ints_get(s, 205, 0) == 116 && ints_get(s, 206, 0) == 46 && ints_get(s, 207, 0) == 114 && ints_get(s, 208, 0) == 101 && ints_get(s, 209, 0) == 112 && ints_get(s, 210, 0) == 108 && ints_get(s, 211, 0) == 105 && ints_get(s, 212, 0) == 99 && ints_get(s, 213, 0) == 97) ? 1 : 0;
fn m_s2(s: ints, n: int) -> int = (n == 14 && ints_get(s, 200, 0) == 99 && ints_get(s, 201, 0) == 108 && ints_get(s, 202, 0) == 105 && ints_get(s, 203, 0) == 101 && ints_get(s, 204, 0) == 110 && ints_get(s, 205, 0) == 116 && ints_get(s, 206, 0) == 46 && ints_get(s, 207, 0) == 112 && ints_get(s, 208, 0) == 114 && ints_get(s, 209, 0) == 105 && ints_get(s, 210, 0) == 109 && ints_get(s, 211, 0) == 97 && ints_get(s, 212, 0) == 114 && ints_get(s, 213, 0) == 121) ? 1 : 0;

fn classify_sec(s: ints, n: int) -> int =
    (m_s0(s, n) == 1) ? 0 :
    (m_s1(s, n) == 1) ? 1 :
    (m_s2(s, n) == 1) ? 2 :
    -1;

fn m_k0(s: ints, n: int) -> int = (n == 4 && ints_get(s, 200, 0) == 117 && ints_get(s, 201, 0) == 115 && ints_get(s, 202, 0) == 101 && ints_get(s, 203, 0) == 114) ? 1 : 0;
fn m_k1(s: ints, n: int) -> int = (n == 8 && ints_get(s, 200, 0) == 112 && ints_get(s, 201, 0) == 97 && ints_get(s, 202, 0) == 115 && ints_get(s, 203, 0) == 115 && ints_get(s, 204, 0) == 119 && ints_get(s, 205, 0) == 111 && ints_get(s, 206, 0) == 114 && ints_get(s, 207, 0) == 100) ? 1 : 0;
fn m_k2(s: ints, n: int) -> int = (n == 4 && ints_get(s, 200, 0) == 104 && ints_get(s, 201, 0) == 111 && ints_get(s, 202, 0) == 115 && ints_get(s, 203, 0) == 116) ? 1 : 0;
fn m_k3(s: ints, n: int) -> int = (n == 4 && ints_get(s, 200, 0) == 112 && ints_get(s, 201, 0) == 111 && ints_get(s, 202, 0) == 114 && ints_get(s, 203, 0) == 116) ? 1 : 0;
fn m_k4(s: ints, n: int) -> int = (n == 6 && ints_get(s, 200, 0) == 115 && ints_get(s, 201, 0) == 111 && ints_get(s, 202, 0) == 99 && ints_get(s, 203, 0) == 107 && ints_get(s, 204, 0) == 101 && ints_get(s, 205, 0) == 116) ? 1 : 0;
fn m_k5(s: ints, n: int) -> int = (n == 3 && ints_get(s, 200, 0) == 115 && ints_get(s, 201, 0) == 115 && ints_get(s, 202, 0) == 108) ? 1 : 0;
fn m_k6(s: ints, n: int) -> int = (n == 6 && ints_get(s, 200, 0) == 115 && ints_get(s, 201, 0) == 115 && ints_get(s, 202, 0) == 108 && ints_get(s, 203, 0) == 45 && ints_get(s, 204, 0) == 99 && ints_get(s, 205, 0) == 97) ? 1 : 0;
fn m_k7(s: ints, n: int) -> int = (n == 8 && ints_get(s, 200, 0) == 115 && ints_get(s, 201, 0) == 115 && ints_get(s, 202, 0) == 108 && ints_get(s, 203, 0) == 45 && ints_get(s, 204, 0) == 99 && ints_get(s, 205, 0) == 101 && ints_get(s, 206, 0) == 114 && ints_get(s, 207, 0) == 116) ? 1 : 0;
fn m_k8(s: ints, n: int) -> int = (n == 7 && ints_get(s, 200, 0) == 115 && ints_get(s, 201, 0) == 115 && ints_get(s, 202, 0) == 108 && ints_get(s, 203, 0) == 45 && ints_get(s, 204, 0) == 107 && ints_get(s, 205, 0) == 101 && ints_get(s, 206, 0) == 121) ? 1 : 0;
fn m_k9(s: ints, n: int) -> int = (n == 22 && ints_get(s, 200, 0) == 115 && ints_get(s, 201, 0) == 115 && ints_get(s, 202, 0) == 108 && ints_get(s, 203, 0) == 45 && ints_get(s, 204, 0) == 118 && ints_get(s, 205, 0) == 101 && ints_get(s, 206, 0) == 114 && ints_get(s, 207, 0) == 105 && ints_get(s, 208, 0) == 102 && ints_get(s, 209, 0) == 121 && ints_get(s, 210, 0) == 45 && ints_get(s, 211, 0) == 115 && ints_get(s, 212, 0) == 101 && ints_get(s, 213, 0) == 114 && ints_get(s, 214, 0) == 118 && ints_get(s, 215, 0) == 101 && ints_get(s, 216, 0) == 114 && ints_get(s, 217, 0) == 45 && ints_get(s, 218, 0) == 99 && ints_get(s, 219, 0) == 101 && ints_get(s, 220, 0) == 114 && ints_get(s, 221, 0) == 116) ? 1 : 0;
fn m_k10(s: ints, n: int) -> int = (n == 15 && ints_get(s, 200, 0) == 99 && ints_get(s, 201, 0) == 111 && ints_get(s, 202, 0) == 110 && ints_get(s, 203, 0) == 110 && ints_get(s, 204, 0) == 101 && ints_get(s, 205, 0) == 99 && ints_get(s, 206, 0) == 116 && ints_get(s, 207, 0) == 45 && ints_get(s, 208, 0) == 116 && ints_get(s, 209, 0) == 105 && ints_get(s, 210, 0) == 109 && ints_get(s, 211, 0) == 101 && ints_get(s, 212, 0) == 111 && ints_get(s, 213, 0) == 117 && ints_get(s, 214, 0) == 116) ? 1 : 0;
fn m_k11(s: ints, n: int) -> int = (n == 8 && ints_get(s, 200, 0) == 112 && ints_get(s, 201, 0) == 114 && ints_get(s, 202, 0) == 111 && ints_get(s, 203, 0) == 116 && ints_get(s, 204, 0) == 111 && ints_get(s, 205, 0) == 99 && ints_get(s, 206, 0) == 111 && ints_get(s, 207, 0) == 108) ? 1 : 0;

fn classify_key(s: ints, n: int) -> int =
    (m_k0(s, n) == 1) ? 0 :
    (m_k1(s, n) == 1) ? 1 :
    (m_k2(s, n) == 1) ? 2 :
    (m_k3(s, n) == 1) ? 3 :
    (m_k4(s, n) == 1) ? 4 :
    (m_k5(s, n) == 1) ? 5 :
    (m_k6(s, n) == 1) ? 6 :
    (m_k7(s, n) == 1) ? 7 :
    (m_k8(s, n) == 1) ? 8 :
    (m_k9(s, n) == 1) ? 9 :
    (m_k10(s, n) == 1) ? 10 :
    (m_k11(s, n) == 1) ? 11 :
    -1;

fn resolve_sec(s: ints) -> ints =
    let n = ints_get(s, 17, 0) in
    let sid = classify_sec(s, n) in
    (sid < 0) ? ints_set(s, 11, 13) :
    let seen = ints_get(s, 20 + sid, 0) in
    (seen == 1) ? ints_set(s, 11, 14) :
    let sc = ints_get(s, 13, 0) in
    let s1 = ints_set(s, 20 + sid, 1) in
    let s2 = ints_set(s1, 12, sid) in
    let s3 = ints_set(s2, 13, sc + 1) in
    ints_set(s3, 10, 4);

fn resolve_key(s: ints) -> ints =
    let sid = ints_get(s, 12, -1) in
    (sid < 0) ? ints_set(s, 11, 17) :
    let n = ints_get(s, 17, 0) in
    let kid = classify_key(s, n) in
    (kid < 0) ? ints_set(s, 11, 15) :
    let slot = 30 + sid * 12 + kid in
    let seen = ints_get(s, slot, 0) in
    (seen == 1) ? ints_set(s, 11, 16) :
    let kc = ints_get(s, 14, 0) in
    let s1 = ints_set(s, slot, 1) in
    let s2 = ints_set(s1, 14, kc + 1) in
    ints_set(s2, 10, 5);

fn step_bol(s: ints, c: int) -> ints =
    (c == 32 || c == 9) ? s :
    (c == 35 || c == 59) ? ints_set(s, 10, 1) :
    (c == 13) ? ints_set(s, 10, 6) :
    (c == 10) ? s :
    (c == 91) ? (
        let s1 = ints_set(s, 17, 0) in
        ints_set(s1, 10, 2)
    ) :
    (is_key_ch(c) == 1) ? (
        let s1 = ints_set(s, 200, c) in
        let s2 = ints_set(s1, 17, 1) in
        ints_set(s2, 10, 3)
    ) :
    ints_set(s, 11, 18);

fn step_cmt(s: ints, c: int) -> ints =
    (c == 13) ? ints_set(s, 10, 6) :
    (c == 10) ? ints_set(s, 10, 0) :
    s;

fn step_sec_name(s: ints, c: int) -> ints =
    (c == 93) ? resolve_sec(s) :
    (is_key_ch(c) == 0) ? ints_set(s, 11, 13) :
    let n = ints_get(s, 17, 0) in
    let s1 = (n < 60) ? ints_set(s, 200 + n, c) : s in
    ints_set(s1, 17, n + 1);

fn step_after_sec(s: ints, c: int) -> ints =
    (c == 32 || c == 9) ? s :
    (c == 35 || c == 59) ? ints_set(s, 10, 1) :
    (c == 13) ? ints_set(s, 10, 6) :
    (c == 10) ? ints_set(s, 10, 0) :
    ints_set(s, 11, 13);

fn step_key_name(s: ints, c: int) -> ints =
    (c == 61) ? resolve_key(s) :
    (c == 32 || c == 9) ? ints_set(s, 10, 7) :
    (is_key_ch(c) == 0) ? ints_set(s, 11, 18) :
    let n = ints_get(s, 17, 0) in
    let s1 = (n < 60) ? ints_set(s, 200 + n, c) : s in
    ints_set(s1, 17, n + 1);

fn step_key_ws(s: ints, c: int) -> ints =
    (c == 32 || c == 9) ? s :
    (c == 61) ? resolve_key(s) :
    ints_set(s, 11, 18);

fn step_val(s: ints, c: int) -> ints =
    (c == 13) ? ints_set(s, 10, 6) :
    (c == 10) ? ints_set(s, 10, 0) :
    s;

fn step_cr(s: ints, c: int) -> ints =
    (c == 10) ? ints_set(s, 10, 0) :
    ints_set(s, 11, 12);

fn step_char(s: ints, i: int, p: int) -> ints =
    let err = ints_get(s, 11, 0) in
    (err != 0) ? s :
    let c = ints_get(s, 500 + i, 0) in
    (is_ctrl(c) == 1) ? ints_set(s, 11, 10) :
    let lm = ints_get(s, 10, 0) in
    (lm == 0) ? step_bol(s, c) :
    (lm == 1) ? step_cmt(s, c) :
    (lm == 2) ? step_sec_name(s, c) :
    (lm == 3) ? step_key_name(s, c) :
    (lm == 4) ? step_after_sec(s, c) :
    (lm == 5) ? step_val(s, c) :
    (lm == 6) ? step_cr(s, c) :
    step_key_ws(s, c);

fn reset_keys_a(s: ints) -> ints =
    let ka30 = ints_set(s, 30, 0) in
    let ka31 = ints_set(ka30, 31, 0) in
    let ka32 = ints_set(ka31, 32, 0) in
    let ka33 = ints_set(ka32, 33, 0) in
    let ka34 = ints_set(ka33, 34, 0) in
    let ka35 = ints_set(ka34, 35, 0) in
    let ka36 = ints_set(ka35, 36, 0) in
    let ka37 = ints_set(ka36, 37, 0) in
    let ka38 = ints_set(ka37, 38, 0) in
    let ka39 = ints_set(ka38, 39, 0) in
    let ka40 = ints_set(ka39, 40, 0) in
    let ka41 = ints_set(ka40, 41, 0) in
    let ka42 = ints_set(ka41, 42, 0) in
    let ka43 = ints_set(ka42, 43, 0) in
    let ka44 = ints_set(ka43, 44, 0) in
    let ka45 = ints_set(ka44, 45, 0) in
    let ka46 = ints_set(ka45, 46, 0) in
    let ka47 = ints_set(ka46, 47, 0) in
    ka47;

fn reset_keys_b(s: ints) -> ints =
    let kb48 = ints_set(s, 48, 0) in
    let kb49 = ints_set(kb48, 49, 0) in
    let kb50 = ints_set(kb49, 50, 0) in
    let kb51 = ints_set(kb50, 51, 0) in
    let kb52 = ints_set(kb51, 52, 0) in
    let kb53 = ints_set(kb52, 53, 0) in
    let kb54 = ints_set(kb53, 54, 0) in
    let kb55 = ints_set(kb54, 55, 0) in
    let kb56 = ints_set(kb55, 56, 0) in
    let kb57 = ints_set(kb56, 57, 0) in
    let kb58 = ints_set(kb57, 58, 0) in
    let kb59 = ints_set(kb58, 59, 0) in
    let kb60 = ints_set(kb59, 60, 0) in
    let kb61 = ints_set(kb60, 61, 0) in
    let kb62 = ints_set(kb61, 62, 0) in
    let kb63 = ints_set(kb62, 63, 0) in
    let kb64 = ints_set(kb63, 64, 0) in
    let kb65 = ints_set(kb64, 65, 0) in
    kb65;

fn reset_state(s: ints) -> ints =
    let s1 = ints_set(s, 10, 0) in
    let s2 = ints_set(s1, 11, 0) in
    let s3 = ints_set(s2, 12, -1) in
    let s4 = ints_set(s3, 13, 0) in
    let s5 = ints_set(s4, 14, 0) in
    let s6 = ints_set(s5, 17, 0) in
    let s7 = ints_set(s6, 20, 0) in
    let s8 = ints_set(s7, 21, 0) in
    let s9 = ints_set(s8, 22, 0) in
    let s10 = reset_keys_a(s9) in
    reset_keys_b(s10);

fn finish_check(s: ints, n: int) -> int =
    let err = ints_get(s, 11, 0) in
    (n == 0) ? 1 :
    (err != 0) ? err :
    let lm = ints_get(s, 10, 0) in
    (lm == 6) ? 12 :
    (lm == 2) ? 13 :
    (lm == 3 || lm == 7) ? 18 :
    (ints_get(s, 13, 0) == 0) ? 20 :
    (ints_get(s, 14, 0) == 0) ? 21 :
    0;

fn check_vec(s: ints, n: int, want_ok: int) -> ints =
    let s1 = reset_state(s) in
    let s2 = (n > 0) ? iterate(step_char, n, s1, 0) : s1 in
    let rc = finish_check(s2, n) in
    let got_ok = (rc == 0) ? 1 : 0 in
    let total = ints_get(s2, 1, 0) in
    let fail = ints_get(s2, 2, 0) in
    let pass = ints_get(s2, 3, 0) in
    let s3 = ints_set(s2, 1, total + 1) in
    (got_ok == want_ok) ? ints_set(s3, 3, pass + 1) :
    let s4 = ints_set(s3, 2, fail + 1) in
    ints_set(s4, 100 + total, rc + 1);

fn run_v0(s: ints) -> ints =
    let s0 = w8(s, 0, 91, 99, 108, 105, 101, 110, 116, 93) in
    let s1 = w8(s0, 8, 10, 117, 115, 101, 114, 61, 101, 120) in
    let s2 = w8(s1, 16, 112, 111, 114, 116, 101, 114, 10, 112) in
    let s3 = w8(s2, 24, 97, 115, 115, 119, 111, 114, 100, 61) in
    let s4 = w4(s3, 32, 115, 101, 99, 114) in
    let s5 = w1(s4, 36, 101) in
    let s6 = w1(s5, 37, 116) in
    let s7 = w1(s6, 38, 10) in
    check_vec(s7, 39, 1);
fn run_v1(s: ints) -> ints =
    let s0 = w8(s, 0, 91, 99, 108, 105, 101, 110, 116, 93) in
    let s1 = w8(s0, 8, 10, 104, 111, 115, 116, 61, 49, 50) in
    let s2 = w8(s1, 16, 55, 46, 48, 46, 48, 46, 49, 10) in
    let s3 = w8(s2, 24, 112, 111, 114, 116, 61, 51, 51, 48) in
    let s4 = w1(s3, 32, 54) in
    let s5 = w1(s4, 33, 10) in
    check_vec(s5, 34, 1);
fn run_v2(s: ints) -> ints =
    let s0 = w8(s, 0, 91, 99, 108, 105, 101, 110, 116, 93) in
    let s1 = w8(s0, 8, 10, 115, 111, 99, 107, 101, 116, 61) in
    let s2 = w8(s1, 16, 47, 118, 97, 114, 47, 114, 117, 110) in
    let s3 = w8(s2, 24, 47, 109, 121, 115, 113, 108, 100, 47) in
    let s4 = w8(s3, 32, 109, 121, 115, 113, 108, 100, 46, 115) in
    let s5 = w4(s4, 40, 111, 99, 107, 10) in
    check_vec(s5, 44, 1);
fn run_v3(s: ints) -> ints =
    let s0 = w8(s, 0, 91, 99, 108, 105, 101, 110, 116, 93) in
    let s1 = w8(s0, 8, 10, 115, 115, 108, 61, 116, 114, 117) in
    let s2 = w8(s1, 16, 101, 10, 115, 115, 108, 45, 99, 97) in
    let s3 = w8(s2, 24, 61, 47, 101, 116, 99, 47, 115, 115) in
    let s4 = w8(s3, 32, 108, 47, 99, 97, 46, 112, 101, 109) in
    let s5 = w1(s4, 40, 10) in
    check_vec(s5, 41, 1);
fn run_v4(s: ints) -> ints =
    let s0 = w8(s, 0, 91, 99, 108, 105, 101, 110, 116, 93) in
    let s1 = w8(s0, 8, 10, 115, 115, 108, 45, 99, 101, 114) in
    let s2 = w8(s1, 16, 116, 61, 47, 101, 116, 99, 47, 115) in
    let s3 = w8(s2, 24, 115, 108, 47, 99, 46, 112, 101, 109) in
    let s4 = w8(s3, 32, 10, 115, 115, 108, 45, 107, 101, 121) in
    let s5 = w8(s4, 40, 61, 47, 101, 116, 99, 47, 115, 115) in
    let s6 = w8(s5, 48, 108, 47, 107, 46, 112, 101, 109, 10) in
    check_vec(s6, 56, 1);
fn run_v5(s: ints) -> ints =
    let s0 = w8(s, 0, 91, 99, 108, 105, 101, 110, 116, 93) in
    let s1 = w8(s0, 8, 10, 115, 115, 108, 45, 118, 101, 114) in
    let s2 = w8(s1, 16, 105, 102, 121, 45, 115, 101, 114, 118) in
    let s3 = w8(s2, 24, 101, 114, 45, 99, 101, 114, 116, 61) in
    let s4 = w4(s3, 32, 116, 114, 117, 101) in
    let s5 = w1(s4, 36, 10) in
    check_vec(s5, 37, 1);
fn run_v6(s: ints) -> ints =
    let s0 = w8(s, 0, 91, 99, 108, 105, 101, 110, 116, 93) in
    let s1 = w8(s0, 8, 10, 99, 111, 110, 110, 101, 99, 116) in
    let s2 = w8(s1, 16, 45, 116, 105, 109, 101, 111, 117, 116) in
    let s3 = w8(s2, 24, 61, 53, 10, 112, 114, 111, 116, 111) in
    let s4 = w8(s3, 32, 99, 111, 108, 61, 116, 99, 112, 10) in
    check_vec(s4, 40, 1);
fn run_v7(s: ints) -> ints =
    let s0 = w8(s, 0, 91, 99, 108, 105, 101, 110, 116, 46) in
    let s1 = w8(s0, 8, 114, 101, 112, 108, 105, 99, 97, 93) in
    let s2 = w8(s1, 16, 10, 117, 115, 101, 114, 61, 114, 111) in
    let s3 = w8(s2, 24, 10, 112, 97, 115, 115, 119, 111, 114) in
    let s4 = w4(s3, 32, 100, 61, 112, 119) in
    let s5 = w1(s4, 36, 10) in
    check_vec(s5, 37, 1);
fn run_v8(s: ints) -> ints =
    let s0 = w8(s, 0, 91, 99, 108, 105, 101, 110, 116, 46) in
    let s1 = w8(s0, 8, 112, 114, 105, 109, 97, 114, 121, 93) in
    let s2 = w8(s1, 16, 10, 117, 115, 101, 114, 61, 114, 119) in
    let s3 = w8(s2, 24, 10, 104, 111, 115, 116, 61, 49, 48) in
    let s4 = w4(s3, 32, 46, 48, 46, 48) in
    let s5 = w1(s4, 36, 46) in
    let s6 = w1(s5, 37, 49) in
    let s7 = w1(s6, 38, 10) in
    check_vec(s7, 39, 1);
fn run_v9(s: ints) -> ints =
    let s0 = w8(s, 0, 91, 99, 108, 105, 101, 110, 116, 93) in
    let s1 = w8(s0, 8, 10, 117, 115, 101, 114, 61, 97, 10) in
    let s2 = w8(s1, 16, 91, 99, 108, 105, 101, 110, 116, 46) in
    let s3 = w8(s2, 24, 114, 101, 112, 108, 105, 99, 97, 93) in
    let s4 = w8(s3, 32, 10, 117, 115, 101, 114, 61, 98, 10) in
    let s5 = w8(s4, 40, 91, 99, 108, 105, 101, 110, 116, 46) in
    let s6 = w8(s5, 48, 112, 114, 105, 109, 97, 114, 121, 93) in
    let s7 = w8(s6, 56, 10, 117, 115, 101, 114, 61, 99, 10) in
    check_vec(s7, 64, 1);
fn run_v10(s: ints) -> ints =
    let s0 = w8(s, 0, 35, 32, 108, 101, 97, 100, 105, 110) in
    let s1 = w8(s0, 8, 103, 32, 99, 111, 109, 109, 101, 110) in
    let s2 = w8(s1, 16, 116, 10, 91, 99, 108, 105, 101, 110) in
    let s3 = w8(s2, 24, 116, 93, 10, 117, 115, 101, 114, 61) in
    let s4 = w8(s3, 32, 101, 120, 112, 111, 114, 116, 101, 114) in
    let s5 = w1(s4, 40, 10) in
    check_vec(s5, 41, 1);
fn run_v11(s: ints) -> ints =
    let s0 = w8(s, 0, 59, 32, 115, 101, 109, 105, 99, 111) in
    let s1 = w8(s0, 8, 108, 111, 110, 32, 99, 111, 109, 109) in
    let s2 = w8(s1, 16, 101, 110, 116, 10, 91, 99, 108, 105) in
    let s3 = w8(s2, 24, 101, 110, 116, 93, 10, 112, 111, 114) in
    let s4 = w4(s3, 32, 116, 61, 51, 51) in
    let s5 = w1(s4, 36, 48) in
    let s6 = w1(s5, 37, 54) in
    let s7 = w1(s6, 38, 10) in
    check_vec(s7, 39, 1);
fn run_v12(s: ints) -> ints =
    let s0 = w8(s, 0, 91, 99, 108, 105, 101, 110, 116, 93) in
    let s1 = w8(s0, 8, 32, 35, 32, 105, 110, 108, 105, 110) in
    let s2 = w8(s1, 16, 101, 10, 117, 115, 101, 114, 61, 101) in
    let s3 = w8(s2, 24, 120, 112, 111, 114, 116, 101, 114, 10) in
    check_vec(s3, 32, 1);
fn run_v13(s: ints) -> ints =
    let s0 = w8(s, 0, 91, 99, 108, 105, 101, 110, 116, 93) in
    let s1 = w8(s0, 8, 32, 59, 32, 105, 110, 108, 105, 110) in
    let s2 = w8(s1, 16, 101, 10, 117, 115, 101, 114, 61, 101) in
    let s3 = w8(s2, 24, 120, 112, 111, 114, 116, 101, 114, 10) in
    check_vec(s3, 32, 1);
fn run_v14(s: ints) -> ints =
    let s0 = w8(s, 0, 91, 99, 108, 105, 101, 110, 116, 93) in
    let s1 = w8(s0, 8, 13, 10, 117, 115, 101, 114, 61, 101) in
    let s2 = w8(s1, 16, 120, 112, 111, 114, 116, 101, 114, 13) in
    let s3 = w8(s2, 24, 10, 112, 111, 114, 116, 61, 51, 51) in
    let s4 = w4(s3, 32, 48, 54, 13, 10) in
    check_vec(s4, 36, 1);
fn run_v15(s: ints) -> ints =
    let s0 = w8(s, 0, 91, 99, 108, 105, 101, 110, 116, 93) in
    let s1 = w8(s0, 8, 10, 117, 115, 101, 114, 32, 61, 32) in
    let s2 = w8(s1, 16, 101, 120, 112, 111, 114, 116, 101, 114) in
    let s3 = w8(s2, 24, 10, 112, 111, 114, 116, 32, 61, 32) in
    let s4 = w4(s3, 32, 51, 51, 48, 54) in
    let s5 = w1(s4, 36, 10) in
    check_vec(s5, 37, 1);
fn run_v16(s: ints) -> ints =
    let s0 = w8(s, 0, 91, 99, 108, 105, 101, 110, 116, 93) in
    let s1 = w8(s0, 8, 10, 117, 115, 101, 114, 61, 101, 120) in
    let s2 = w4(s1, 16, 112, 111, 114, 116) in
    let s3 = w1(s2, 20, 101) in
    let s4 = w1(s3, 21, 114) in
    check_vec(s4, 22, 1);
fn run_v17(s: ints) -> ints =
    let s0 = w8(s, 0, 10, 10, 91, 99, 108, 105, 101, 110) in
    let s1 = w8(s0, 8, 116, 93, 10, 117, 115, 101, 114, 61) in
    let s2 = w8(s1, 16, 101, 120, 112, 111, 114, 116, 101, 114) in
    let s3 = w1(s2, 24, 10) in
    let s4 = w1(s3, 25, 10) in
    check_vec(s4, 26, 1);
fn run_v18(s: ints) -> ints =
    let s0 = w8(s, 0, 32, 32, 91, 99, 108, 105, 101, 110) in
    let s1 = w8(s0, 8, 116, 93, 10, 32, 32, 117, 115, 101) in
    let s2 = w8(s1, 16, 114, 61, 101, 120, 112, 111, 114, 116) in
    let s3 = w1(s2, 24, 101) in
    let s4 = w1(s3, 25, 114) in
    let s5 = w1(s4, 26, 10) in
    check_vec(s5, 27, 1);
fn run_v19(s: ints) -> ints =
    let s0 = w8(s, 0, 91, 99, 108, 105, 101, 110, 116, 93) in
    let s1 = w8(s0, 8, 10, 115, 115, 108, 61, 49, 10, 112) in
    let s2 = w8(s1, 16, 114, 111, 116, 111, 99, 111, 108, 61) in
    let s3 = w4(s2, 24, 115, 111, 99, 107) in
    let s4 = w1(s3, 28, 101) in
    let s5 = w1(s4, 29, 116) in
    let s6 = w1(s5, 30, 10) in
    check_vec(s6, 31, 1);
fn run_v20(s: ints) -> ints =
    let s0 = w8(s, 0, 91, 99, 108, 105, 101, 110, 116, 46) in
    let s1 = w8(s0, 8, 114, 101, 112, 108, 105, 99, 97, 93) in
    let s2 = w8(s1, 16, 10, 112, 111, 114, 116, 61, 51, 51) in
    let s3 = w8(s2, 24, 48, 55, 10, 99, 111, 110, 110, 101) in
    let s4 = w8(s3, 32, 99, 116, 45, 116, 105, 109, 101, 111) in
    let s5 = w4(s4, 40, 117, 116, 61, 49) in
    let s6 = w1(s5, 44, 48) in
    let s7 = w1(s6, 45, 10) in
    check_vec(s7, 46, 1);
fn run_v21(s: ints) -> ints =
    let s0 = w8(s, 0, 91, 99, 108, 105, 101, 110, 116, 46) in
    let s1 = w8(s0, 8, 112, 114, 105, 109, 97, 114, 121, 93) in
    let s2 = w8(s1, 16, 10, 115, 115, 108, 45, 118, 101, 114) in
    let s3 = w8(s2, 24, 105, 102, 121, 45, 115, 101, 114, 118) in
    let s4 = w8(s3, 32, 101, 114, 45, 99, 101, 114, 116, 61) in
    let s5 = w4(s4, 40, 102, 97, 108, 115) in
    let s6 = w1(s5, 44, 101) in
    let s7 = w1(s6, 45, 10) in
    check_vec(s7, 46, 1);
fn run_v22(s: ints) -> ints =
    let s0 = w8(s, 0, 91, 99, 108, 105, 101, 110, 116, 93) in
    let s1 = w8(s0, 8, 10, 117, 115, 101, 114, 61, 117, 49) in
    let s2 = w8(s1, 16, 13, 10, 91, 99, 108, 105, 101, 110) in
    let s3 = w8(s2, 24, 116, 46, 114, 101, 112, 108, 105, 99) in
    let s4 = w8(s3, 32, 97, 93, 13, 10, 117, 115, 101, 114) in
    let s5 = w4(s4, 40, 61, 117, 50, 10) in
    check_vec(s5, 44, 1);
fn run_v23(s: ints) -> ints =
    check_vec(s, 0, 0);
fn run_v24(s: ints) -> ints =
    let s0 = w8(s, 0, 35, 32, 111, 110, 108, 121, 32, 99) in
    let s1 = w4(s0, 8, 111, 109, 109, 101) in
    let s2 = w1(s1, 12, 110) in
    let s3 = w1(s2, 13, 116) in
    let s4 = w1(s3, 14, 10) in
    check_vec(s4, 15, 0);
fn run_v25(s: ints) -> ints =
    let s0 = w8(s, 0, 59, 32, 111, 110, 108, 121, 32, 99) in
    let s1 = w4(s0, 8, 111, 109, 109, 101) in
    let s2 = w1(s1, 12, 110) in
    let s3 = w1(s2, 13, 116) in
    let s4 = w1(s3, 14, 10) in
    check_vec(s4, 15, 0);
fn run_v26(s: ints) -> ints =
    let s0 = w1(s, 0, 10) in
    let s1 = w1(s0, 1, 10) in
    check_vec(s1, 2, 0);
fn run_v27(s: ints) -> ints =
    let s0 = w8(s, 0, 117, 115, 101, 114, 61, 101, 120, 112) in
    let s1 = w4(s0, 8, 111, 114, 116, 101) in
    let s2 = w1(s1, 12, 114) in
    let s3 = w1(s2, 13, 10) in
    check_vec(s3, 14, 0);
fn run_v28(s: ints) -> ints =
    let s0 = w8(s, 0, 91, 109, 121, 115, 113, 108, 100, 93) in
    let s1 = w8(s0, 8, 10, 117, 115, 101, 114, 61, 109, 121) in
    let s2 = w4(s1, 16, 115, 113, 108, 10) in
    check_vec(s2, 20, 0);
fn run_v29(s: ints) -> ints =
    let s0 = w8(s, 0, 91, 115, 101, 114, 118, 101, 114, 93) in
    let s1 = w8(s0, 8, 10, 104, 111, 115, 116, 61, 48, 46) in
    let s2 = w4(s1, 16, 48, 46, 48, 46) in
    let s3 = w1(s2, 20, 48) in
    let s4 = w1(s3, 21, 10) in
    check_vec(s4, 22, 0);
fn run_v30(s: ints) -> ints =
    let s0 = w8(s, 0, 91, 99, 108, 105, 101, 110, 116, 93) in
    let s1 = w8(s0, 8, 10, 117, 115, 101, 114, 61, 97, 10) in
    let s2 = w8(s1, 16, 91, 99, 108, 105, 101, 110, 116, 93) in
    let s3 = w8(s2, 24, 10, 112, 111, 114, 116, 61, 51, 51) in
    let s4 = w1(s3, 32, 48) in
    let s5 = w1(s4, 33, 54) in
    let s6 = w1(s5, 34, 10) in
    check_vec(s6, 35, 0);
fn run_v31(s: ints) -> ints =
    let s0 = w8(s, 0, 91, 99, 108, 105, 101, 110, 116, 46) in
    let s1 = w8(s0, 8, 114, 101, 112, 108, 105, 99, 97, 93) in
    let s2 = w8(s1, 16, 10, 117, 115, 101, 114, 61, 97, 10) in
    let s3 = w8(s2, 24, 91, 99, 108, 105, 101, 110, 116, 46) in
    let s4 = w8(s3, 32, 114, 101, 112, 108, 105, 99, 97, 93) in
    let s5 = w8(s4, 40, 10, 117, 115, 101, 114, 61, 98, 10) in
    check_vec(s5, 48, 0);
fn run_v32(s: ints) -> ints =
    let s0 = w8(s, 0, 91, 99, 108, 105, 101, 110, 116, 46) in
    let s1 = w8(s0, 8, 112, 114, 105, 109, 97, 114, 121, 93) in
    let s2 = w8(s1, 16, 10, 117, 115, 101, 114, 61, 97, 10) in
    let s3 = w8(s2, 24, 91, 99, 108, 105, 101, 110, 116, 46) in
    let s4 = w8(s3, 32, 112, 114, 105, 109, 97, 114, 121, 93) in
    let s5 = w8(s4, 40, 10, 117, 115, 101, 114, 61, 98, 10) in
    check_vec(s5, 48, 0);
fn run_v33(s: ints) -> ints =
    let s0 = w8(s, 0, 91, 99, 108, 105, 101, 110, 116, 93) in
    let s1 = w8(s0, 8, 10, 117, 115, 101, 114, 61, 97, 10) in
    let s2 = w4(s1, 16, 117, 115, 101, 114) in
    let s3 = w1(s2, 20, 61) in
    let s4 = w1(s3, 21, 98) in
    let s5 = w1(s4, 22, 10) in
    check_vec(s5, 23, 0);
fn run_v34(s: ints) -> ints =
    let s0 = w8(s, 0, 91, 99, 108, 105, 101, 110, 116, 93) in
    let s1 = w8(s0, 8, 10, 112, 111, 114, 116, 61, 51, 51) in
    let s2 = w8(s1, 16, 48, 54, 10, 112, 111, 114, 116, 61) in
    let s3 = w4(s2, 24, 51, 51, 48, 55) in
    let s4 = w1(s3, 28, 10) in
    check_vec(s4, 29, 0);
fn run_v35(s: ints) -> ints =
    let s0 = w8(s, 0, 91, 99, 108, 105, 101, 110, 116, 93) in
    let s1 = w8(s0, 8, 10, 98, 97, 100, 107, 101, 121, 61) in
    let s2 = w1(s1, 16, 49) in
    let s3 = w1(s2, 17, 10) in
    check_vec(s3, 18, 0);
fn run_v36(s: ints) -> ints =
    let s0 = w8(s, 0, 91, 99, 108, 105, 101, 110, 116, 10) in
    let s1 = w4(s0, 8, 117, 115, 101, 114) in
    let s2 = w1(s1, 12, 61) in
    let s3 = w1(s2, 13, 97) in
    let s4 = w1(s3, 14, 10) in
    check_vec(s4, 15, 0);
fn run_v37(s: ints) -> ints =
    let s0 = w8(s, 0, 91, 99, 108, 105, 101, 110, 116, 93) in
    let s1 = w8(s0, 8, 10, 117, 115, 101, 114, 61, 97, 13) in
    let s2 = w8(s1, 16, 112, 111, 114, 116, 61, 51, 51, 48) in
    let s3 = w1(s2, 24, 54) in
    let s4 = w1(s3, 25, 10) in
    check_vec(s4, 26, 0);
fn run_v38(s: ints) -> ints =
    let s0 = w8(s, 0, 91, 99, 108, 105, 101, 110, 116, 93) in
    let s1 = w8(s0, 8, 10, 117, 115, 101, 114, 61, 97, 13) in
    check_vec(s1, 16, 0);
fn run_v39(s: ints) -> ints =
    let s0 = w8(s, 0, 91, 99, 108, 105, 101, 110, 116, 93) in
    let s1 = w8(s0, 8, 10, 117, 115, 101, 114, 61, 97, 0) in
    let s2 = w1(s1, 16, 10) in
    check_vec(s2, 17, 0);
fn run_v40(s: ints) -> ints =
    let s0 = w8(s, 0, 91, 99, 108, 105, 101, 110, 116, 93) in
    let s1 = w8(s0, 8, 10, 117, 115, 101, 114, 61, 97, 1) in
    let s2 = w1(s1, 16, 10) in
    check_vec(s2, 17, 0);
fn run_v41(s: ints) -> ints =
    let s0 = w8(s, 0, 91, 99, 108, 105, 101, 110, 116, 93) in
    let s1 = w8(s0, 8, 10, 117, 115, 101, 114, 61, 97, 7) in
    let s2 = w1(s1, 16, 10) in
    check_vec(s2, 17, 0);
fn run_v42(s: ints) -> ints =
    let s0 = w8(s, 0, 91, 99, 108, 105, 101, 110, 116, 93) in
    let s1 = w8(s0, 8, 10, 117, 115, 101, 114, 61, 97, 11) in
    let s2 = w1(s1, 16, 10) in
    check_vec(s2, 17, 0);
fn run_v43(s: ints) -> ints =
    let s0 = w8(s, 0, 91, 99, 108, 105, 101, 110, 116, 93) in
    let s1 = w8(s0, 8, 10, 117, 115, 101, 114, 61, 97, 27) in
    let s2 = w1(s1, 16, 10) in
    check_vec(s2, 17, 0);
fn run_v44(s: ints) -> ints =
    let s0 = w8(s, 0, 91, 99, 108, 105, 101, 110, 116, 93) in
    let s1 = w8(s0, 8, 10, 117, 115, 101, 114, 61, 97, 127) in
    let s2 = w1(s1, 16, 10) in
    check_vec(s2, 17, 0);
fn run_v45(s: ints) -> ints =
    let s0 = w8(s, 0, 91, 99, 108, 105, 101, 110, 116, 93) in
    let s1 = w1(s0, 8, 10) in
    check_vec(s1, 9, 0);

fn run_all(s: ints) -> ints =
    let t0 = run_v0(s) in
    let t1 = run_v1(t0) in
    let t2 = run_v2(t1) in
    let t3 = run_v3(t2) in
    let t4 = run_v4(t3) in
    let t5 = run_v5(t4) in
    let t6 = run_v6(t5) in
    let t7 = run_v7(t6) in
    let t8 = run_v8(t7) in
    let t9 = run_v9(t8) in
    let t10 = run_v10(t9) in
    let t11 = run_v11(t10) in
    let t12 = run_v12(t11) in
    let t13 = run_v13(t12) in
    let t14 = run_v14(t13) in
    let t15 = run_v15(t14) in
    let t16 = run_v16(t15) in
    let t17 = run_v17(t16) in
    let t18 = run_v18(t17) in
    let t19 = run_v19(t18) in
    let t20 = run_v20(t19) in
    let t21 = run_v21(t20) in
    let t22 = run_v22(t21) in
    let t23 = run_v23(t22) in
    let t24 = run_v24(t23) in
    let t25 = run_v25(t24) in
    let t26 = run_v26(t25) in
    let t27 = run_v27(t26) in
    let t28 = run_v28(t27) in
    let t29 = run_v29(t28) in
    let t30 = run_v30(t29) in
    let t31 = run_v31(t30) in
    let t32 = run_v32(t31) in
    let t33 = run_v33(t32) in
    let t34 = run_v34(t33) in
    let t35 = run_v35(t34) in
    let t36 = run_v36(t35) in
    let t37 = run_v37(t36) in
    let t38 = run_v38(t37) in
    let t39 = run_v39(t38) in
    let t40 = run_v40(t39) in
    let t41 = run_v41(t40) in
    let t42 = run_v42(t41) in
    let t43 = run_v43(t42) in
    let t44 = run_v44(t43) in
    let t45 = run_v45(t44) in
    t45;

fn main(s: ints) -> ints =
    let s1 = ints_set(s, 0, 1297704536) in
    let s2 = ints_set(s1, 1, 0) in
    let s3 = ints_set(s2, 2, 0) in
    let s4 = ints_set(s3, 3, 0) in
    let s5 = run_all(s4) in
    let ok = (ints_get(s5, 2, 0) == 0 && ints_get(s5, 1, 0) == 46) ? 1 : 0 in
    ints_set(s5, 4, ok);
