// Pure-GS zero-libc validator for Prometheus Node Exporter web-config YAML
// Magic: 1313163096 (0x4E455858 "NEXX")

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
    ((c >= 97 && c <= 122) || (c >= 65 && c <= 90) || (c >= 48 && c <= 57) || c == 95 || c == 45) ? 1 : 0;

fn m_k0(s: ints, n: int) -> int = (n == 17 && ints_get(s, 200, 0) == 116 && ints_get(s, 201, 0) == 108 && ints_get(s, 202, 0) == 115 && ints_get(s, 203, 0) == 95 && ints_get(s, 204, 0) == 115 && ints_get(s, 205, 0) == 101 && ints_get(s, 206, 0) == 114 && ints_get(s, 207, 0) == 118 && ints_get(s, 208, 0) == 101 && ints_get(s, 209, 0) == 114 && ints_get(s, 210, 0) == 95 && ints_get(s, 211, 0) == 99 && ints_get(s, 212, 0) == 111 && ints_get(s, 213, 0) == 110 && ints_get(s, 214, 0) == 102 && ints_get(s, 215, 0) == 105 && ints_get(s, 216, 0) == 103) ? 1 : 0;
fn m_k1(s: ints, n: int) -> int = (n == 16 && ints_get(s, 200, 0) == 98 && ints_get(s, 201, 0) == 97 && ints_get(s, 202, 0) == 115 && ints_get(s, 203, 0) == 105 && ints_get(s, 204, 0) == 99 && ints_get(s, 205, 0) == 95 && ints_get(s, 206, 0) == 97 && ints_get(s, 207, 0) == 117 && ints_get(s, 208, 0) == 116 && ints_get(s, 209, 0) == 104 && ints_get(s, 210, 0) == 95 && ints_get(s, 211, 0) == 117 && ints_get(s, 212, 0) == 115 && ints_get(s, 213, 0) == 101 && ints_get(s, 214, 0) == 114 && ints_get(s, 215, 0) == 115) ? 1 : 0;
fn m_k2(s: ints, n: int) -> int = (n == 18 && ints_get(s, 200, 0) == 104 && ints_get(s, 201, 0) == 116 && ints_get(s, 202, 0) == 116 && ints_get(s, 203, 0) == 112 && ints_get(s, 204, 0) == 95 && ints_get(s, 205, 0) == 115 && ints_get(s, 206, 0) == 101 && ints_get(s, 207, 0) == 114 && ints_get(s, 208, 0) == 118 && ints_get(s, 209, 0) == 101 && ints_get(s, 210, 0) == 114 && ints_get(s, 211, 0) == 95 && ints_get(s, 212, 0) == 99 && ints_get(s, 213, 0) == 111 && ints_get(s, 214, 0) == 110 && ints_get(s, 215, 0) == 102 && ints_get(s, 216, 0) == 105 && ints_get(s, 217, 0) == 103) ? 1 : 0;
fn m_k3(s: ints, n: int) -> int = (n == 10 && ints_get(s, 200, 0) == 114 && ints_get(s, 201, 0) == 97 && ints_get(s, 202, 0) == 116 && ints_get(s, 203, 0) == 101 && ints_get(s, 204, 0) == 95 && ints_get(s, 205, 0) == 108 && ints_get(s, 206, 0) == 105 && ints_get(s, 207, 0) == 109 && ints_get(s, 208, 0) == 105 && ints_get(s, 209, 0) == 116) ? 1 : 0;
fn m_k4(s: ints, n: int) -> int = (n == 4 && ints_get(s, 200, 0) == 99 && ints_get(s, 201, 0) == 111 && ints_get(s, 202, 0) == 114 && ints_get(s, 203, 0) == 115) ? 1 : 0;
fn m_k5(s: ints, n: int) -> int = (n == 11 && ints_get(s, 200, 0) == 109 && ints_get(s, 201, 0) == 105 && ints_get(s, 202, 0) == 110 && ints_get(s, 203, 0) == 95 && ints_get(s, 204, 0) == 118 && ints_get(s, 205, 0) == 101 && ints_get(s, 206, 0) == 114 && ints_get(s, 207, 0) == 115 && ints_get(s, 208, 0) == 105 && ints_get(s, 209, 0) == 111 && ints_get(s, 210, 0) == 110) ? 1 : 0;
fn m_k6(s: ints, n: int) -> int = (n == 11 && ints_get(s, 200, 0) == 109 && ints_get(s, 201, 0) == 97 && ints_get(s, 202, 0) == 120 && ints_get(s, 203, 0) == 95 && ints_get(s, 204, 0) == 118 && ints_get(s, 205, 0) == 101 && ints_get(s, 206, 0) == 114 && ints_get(s, 207, 0) == 115 && ints_get(s, 208, 0) == 105 && ints_get(s, 209, 0) == 111 && ints_get(s, 210, 0) == 110) ? 1 : 0;
fn m_k7(s: ints, n: int) -> int = (n == 13 && ints_get(s, 200, 0) == 99 && ints_get(s, 201, 0) == 105 && ints_get(s, 202, 0) == 112 && ints_get(s, 203, 0) == 104 && ints_get(s, 204, 0) == 101 && ints_get(s, 205, 0) == 114 && ints_get(s, 206, 0) == 95 && ints_get(s, 207, 0) == 115 && ints_get(s, 208, 0) == 117 && ints_get(s, 209, 0) == 105 && ints_get(s, 210, 0) == 116 && ints_get(s, 211, 0) == 101 && ints_get(s, 212, 0) == 115) ? 1 : 0;
fn m_k8(s: ints, n: int) -> int = (n == 17 && ints_get(s, 200, 0) == 99 && ints_get(s, 201, 0) == 117 && ints_get(s, 202, 0) == 114 && ints_get(s, 203, 0) == 118 && ints_get(s, 204, 0) == 101 && ints_get(s, 205, 0) == 95 && ints_get(s, 206, 0) == 112 && ints_get(s, 207, 0) == 114 && ints_get(s, 208, 0) == 101 && ints_get(s, 209, 0) == 102 && ints_get(s, 210, 0) == 101 && ints_get(s, 211, 0) == 114 && ints_get(s, 212, 0) == 101 && ints_get(s, 213, 0) == 110 && ints_get(s, 214, 0) == 99 && ints_get(s, 215, 0) == 101 && ints_get(s, 216, 0) == 115) ? 1 : 0;
fn m_k9(s: ints, n: int) -> int = (n == 16 && ints_get(s, 200, 0) == 99 && ints_get(s, 201, 0) == 108 && ints_get(s, 202, 0) == 105 && ints_get(s, 203, 0) == 101 && ints_get(s, 204, 0) == 110 && ints_get(s, 205, 0) == 116 && ints_get(s, 206, 0) == 95 && ints_get(s, 207, 0) == 97 && ints_get(s, 208, 0) == 117 && ints_get(s, 209, 0) == 116 && ints_get(s, 210, 0) == 104 && ints_get(s, 211, 0) == 95 && ints_get(s, 212, 0) == 116 && ints_get(s, 213, 0) == 121 && ints_get(s, 214, 0) == 112 && ints_get(s, 215, 0) == 101) ? 1 : 0;
fn m_k10(s: ints, n: int) -> int = (n == 14 && ints_get(s, 200, 0) == 99 && ints_get(s, 201, 0) == 108 && ints_get(s, 202, 0) == 105 && ints_get(s, 203, 0) == 101 && ints_get(s, 204, 0) == 110 && ints_get(s, 205, 0) == 116 && ints_get(s, 206, 0) == 95 && ints_get(s, 207, 0) == 99 && ints_get(s, 208, 0) == 97 && ints_get(s, 209, 0) == 95 && ints_get(s, 210, 0) == 102 && ints_get(s, 211, 0) == 105 && ints_get(s, 212, 0) == 108 && ints_get(s, 213, 0) == 101) ? 1 : 0;
fn m_k11(s: ints, n: int) -> int = (n == 27 && ints_get(s, 200, 0) == 112 && ints_get(s, 201, 0) == 114 && ints_get(s, 202, 0) == 101 && ints_get(s, 203, 0) == 102 && ints_get(s, 204, 0) == 101 && ints_get(s, 205, 0) == 114 && ints_get(s, 206, 0) == 95 && ints_get(s, 207, 0) == 115 && ints_get(s, 208, 0) == 101 && ints_get(s, 209, 0) == 114 && ints_get(s, 210, 0) == 118 && ints_get(s, 211, 0) == 101 && ints_get(s, 212, 0) == 114 && ints_get(s, 213, 0) == 95 && ints_get(s, 214, 0) == 99 && ints_get(s, 215, 0) == 105 && ints_get(s, 216, 0) == 112 && ints_get(s, 217, 0) == 104 && ints_get(s, 218, 0) == 101 && ints_get(s, 219, 0) == 114 && ints_get(s, 220, 0) == 95 && ints_get(s, 221, 0) == 115 && ints_get(s, 222, 0) == 117 && ints_get(s, 223, 0) == 105 && ints_get(s, 224, 0) == 116 && ints_get(s, 225, 0) == 101 && ints_get(s, 226, 0) == 115) ? 1 : 0;

fn classify_top(s: ints, n: int) -> int =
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

fn resolve_top(s: ints) -> ints =
    let n = ints_get(s, 17, 0) in
    let kid = classify_top(s, n) in
    (kid < 0) ? ints_set(s, 11, 13) :
    let seen = ints_get(s, 20 + kid, 0) in
    (seen == 1) ? ints_set(s, 11, 14) :
    let cnt = ints_get(s, 13, 0) in
    let s1 = ints_set(s, 20 + kid, 1) in
    let s2 = ints_set(s1, 13, cnt + 1) in
    ints_set(s2, 10, 4);

fn step_bol(s: ints, c: int) -> ints =
    (c == 9) ? ints_set(s, 11, 11) :
    (c == 32) ? ints_set(s, 10, 3) :
    (c == 35) ? ints_set(s, 10, 1) :
    (c == 13) ? ints_set(s, 10, 6) :
    (c == 10) ? s :
    (is_key_ch(c) == 1) ? (
        let s1 = ints_set(s, 200, c) in
        let s2 = ints_set(s1, 17, 1) in
        ints_set(s2, 10, 2)
    ) :
    ints_set(s, 11, 16);

fn step_cmt(s: ints, c: int) -> ints =
    (c == 13) ? ints_set(s, 10, 6) :
    (c == 10) ? ints_set(s, 10, 0) :
    s;

fn step_top_key(s: ints, c: int) -> ints =
    (c == 58) ? resolve_top(s) :
    (c == 10 || c == 13 || c == 9 || c == 32) ? ints_set(s, 11, 16) :
    (is_key_ch(c) == 0) ? ints_set(s, 11, 16) :
    let n = ints_get(s, 17, 0) in
    let s1 = (n < 60) ? ints_set(s, 200 + n, c) : s in
    ints_set(s1, 17, n + 1);

fn step_nested_start(s: ints, c: int) -> ints =
    (c == 9) ? ints_set(s, 11, 11) :
    (c == 32) ? s :
    (c == 35) ? ints_set(s, 10, 1) :
    (c == 13) ? ints_set(s, 10, 6) :
    (c == 10) ? ints_set(s, 10, 0) :
    (ints_get(s, 13, 0) == 0) ? ints_set(s, 11, 17) :
    ints_set(s, 10, 4);

fn step_rest_ok(s: ints, c: int) -> ints =
    (c == 13) ? ints_set(s, 10, 6) :
    (c == 10) ? ints_set(s, 10, 0) :
    (c == 35) ? ints_set(s, 10, 1) :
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
    (lm == 2) ? step_top_key(s, c) :
    (lm == 3) ? step_nested_start(s, c) :
    (lm == 4) ? step_rest_ok(s, c) :
    step_cr(s, c);

fn reset_seen(s: ints) -> ints =
    let r0 = ints_set(s, 20, 0) in
    let r1 = ints_set(r0, 21, 0) in
    let r2 = ints_set(r1, 22, 0) in
    let r3 = ints_set(r2, 23, 0) in
    let r4 = ints_set(r3, 24, 0) in
    let r5 = ints_set(r4, 25, 0) in
    let r6 = ints_set(r5, 26, 0) in
    let r7 = ints_set(r6, 27, 0) in
    let r8 = ints_set(r7, 28, 0) in
    let r9 = ints_set(r8, 29, 0) in
    let r10 = ints_set(r9, 30, 0) in
    let r11 = ints_set(r10, 31, 0) in
    r11;

fn reset_state(s: ints) -> ints =
    let s1 = ints_set(s, 10, 0) in
    let s2 = ints_set(s1, 11, 0) in
    let s3 = ints_set(s2, 13, 0) in
    let s4 = ints_set(s3, 17, 0) in
    reset_seen(s4);

fn finish_check(s: ints, n: int) -> int =
    let err = ints_get(s, 11, 0) in
    (n == 0) ? 1 :
    (err != 0) ? err :
    let lm = ints_get(s, 10, 0) in
    (lm == 6) ? 12 :
    (lm == 2) ? 16 :
    (ints_get(s, 13, 0) == 0) ? 20 :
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
    let s0 = w8(s, 0, 116, 108, 115, 95, 115, 101, 114, 118) in
    let s1 = w8(s0, 8, 101, 114, 95, 99, 111, 110, 102, 105) in
    let s2 = w8(s1, 16, 103, 58, 10, 32, 32, 99, 101, 114) in
    let s3 = w8(s2, 24, 116, 95, 102, 105, 108, 101, 58, 32) in
    let s4 = w8(s3, 32, 47, 101, 116, 99, 47, 115, 115, 108) in
    let s5 = w8(s4, 40, 47, 115, 101, 114, 118, 101, 114, 46) in
    let s6 = w4(s5, 48, 99, 114, 116, 10) in
    check_vec(s6, 52, 1);
fn run_v1(s: ints) -> ints =
    let s0 = w8(s, 0, 98, 97, 115, 105, 99, 95, 97, 117) in
    let s1 = w8(s0, 8, 116, 104, 95, 117, 115, 101, 114, 115) in
    let s2 = w8(s1, 16, 58, 10, 32, 32, 97, 100, 109, 105) in
    let s3 = w8(s2, 24, 110, 58, 32, 36, 50, 121, 36, 49) in
    let s4 = w4(s3, 32, 50, 36, 104, 97) in
    let s5 = w1(s4, 36, 115) in
    let s6 = w1(s5, 37, 104) in
    let s7 = w1(s6, 38, 10) in
    check_vec(s7, 39, 1);
fn run_v2(s: ints) -> ints =
    let s0 = w8(s, 0, 104, 116, 116, 112, 95, 115, 101, 114) in
    let s1 = w8(s0, 8, 118, 101, 114, 95, 99, 111, 110, 102) in
    let s2 = w8(s1, 16, 105, 103, 58, 10, 32, 32, 104, 116) in
    let s3 = w8(s2, 24, 116, 112, 50, 58, 32, 116, 114, 117) in
    let s4 = w1(s3, 32, 101) in
    let s5 = w1(s4, 33, 10) in
    check_vec(s5, 34, 1);
fn run_v3(s: ints) -> ints =
    let s0 = w8(s, 0, 114, 97, 116, 101, 95, 108, 105, 109) in
    let s1 = w8(s0, 8, 105, 116, 58, 10, 32, 32, 114, 101) in
    let s2 = w8(s1, 16, 113, 117, 101, 115, 116, 115, 95, 112) in
    let s3 = w8(s2, 24, 101, 114, 95, 115, 101, 99, 111, 110) in
    let s4 = w4(s3, 32, 100, 58, 32, 49) in
    let s5 = w1(s4, 36, 48) in
    let s6 = w1(s5, 37, 10) in
    check_vec(s6, 38, 1);
fn run_v4(s: ints) -> ints =
    let s0 = w8(s, 0, 99, 111, 114, 115, 58, 10, 32, 32) in
    let s1 = w8(s0, 8, 97, 108, 108, 111, 119, 101, 100, 95) in
    let s2 = w8(s1, 16, 111, 114, 105, 103, 105, 110, 115, 58) in
    let s3 = w8(s2, 24, 10, 32, 32, 32, 32, 45, 32, 104) in
    let s4 = w8(s3, 32, 116, 116, 112, 115, 58, 47, 47, 101) in
    let s5 = w8(s4, 40, 120, 97, 109, 112, 108, 101, 46, 99) in
    let s6 = w1(s5, 48, 111) in
    let s7 = w1(s6, 49, 109) in
    let s8 = w1(s7, 50, 10) in
    check_vec(s8, 51, 1);
fn run_v5(s: ints) -> ints =
    let s0 = w8(s, 0, 109, 105, 110, 95, 118, 101, 114, 115) in
    let s1 = w8(s0, 8, 105, 111, 110, 58, 32, 84, 76, 83) in
    let s2 = w1(s1, 16, 49) in
    let s3 = w1(s2, 17, 50) in
    let s4 = w1(s3, 18, 10) in
    check_vec(s4, 19, 1);
fn run_v6(s: ints) -> ints =
    let s0 = w8(s, 0, 109, 97, 120, 95, 118, 101, 114, 115) in
    let s1 = w8(s0, 8, 105, 111, 110, 58, 32, 84, 76, 83) in
    let s2 = w1(s1, 16, 49) in
    let s3 = w1(s2, 17, 51) in
    let s4 = w1(s3, 18, 10) in
    check_vec(s4, 19, 1);
fn run_v7(s: ints) -> ints =
    let s0 = w8(s, 0, 99, 105, 112, 104, 101, 114, 95, 115) in
    let s1 = w8(s0, 8, 117, 105, 116, 101, 115, 58, 10, 32) in
    let s2 = w8(s1, 16, 32, 45, 32, 84, 76, 83, 95, 69) in
    let s3 = w8(s2, 24, 67, 68, 72, 69, 95, 82, 83, 65) in
    let s4 = w8(s3, 32, 95, 87, 73, 84, 72, 95, 65, 69) in
    let s5 = w8(s4, 40, 83, 95, 49, 50, 56, 95, 71, 67) in
    let s6 = w8(s5, 48, 77, 95, 83, 72, 65, 50, 53, 54) in
    let s7 = w1(s6, 56, 10) in
    check_vec(s7, 57, 1);
fn run_v8(s: ints) -> ints =
    let s0 = w8(s, 0, 99, 117, 114, 118, 101, 95, 112, 114) in
    let s1 = w8(s0, 8, 101, 102, 101, 114, 101, 110, 99, 101) in
    let s2 = w8(s1, 16, 115, 58, 10, 32, 32, 45, 32, 67) in
    let s3 = w8(s2, 24, 117, 114, 118, 101, 80, 50, 53, 54) in
    let s4 = w1(s3, 32, 10) in
    check_vec(s4, 33, 1);
fn run_v9(s: ints) -> ints =
    let s0 = w8(s, 0, 99, 108, 105, 101, 110, 116, 95, 97) in
    let s1 = w8(s0, 8, 117, 116, 104, 95, 116, 121, 112, 101) in
    let s2 = w8(s1, 16, 58, 32, 82, 101, 113, 117, 105, 114) in
    let s3 = w8(s2, 24, 101, 65, 110, 100, 86, 101, 114, 105) in
    let s4 = w8(s3, 32, 102, 121, 67, 108, 105, 101, 110, 116) in
    let s5 = w4(s4, 40, 67, 101, 114, 116) in
    let s6 = w1(s5, 44, 10) in
    check_vec(s6, 45, 1);
fn run_v10(s: ints) -> ints =
    let s0 = w8(s, 0, 99, 108, 105, 101, 110, 116, 95, 99) in
    let s1 = w8(s0, 8, 97, 95, 102, 105, 108, 101, 58, 32) in
    let s2 = w8(s1, 16, 47, 101, 116, 99, 47, 115, 115, 108) in
    let s3 = w8(s2, 24, 47, 99, 97, 46, 99, 114, 116, 10) in
    check_vec(s3, 32, 1);
fn run_v11(s: ints) -> ints =
    let s0 = w8(s, 0, 112, 114, 101, 102, 101, 114, 95, 115) in
    let s1 = w8(s0, 8, 101, 114, 118, 101, 114, 95, 99, 105) in
    let s2 = w8(s1, 16, 112, 104, 101, 114, 95, 115, 117, 105) in
    let s3 = w8(s2, 24, 116, 101, 115, 58, 32, 116, 114, 117) in
    let s4 = w1(s3, 32, 101) in
    let s5 = w1(s4, 33, 10) in
    check_vec(s5, 34, 1);
fn run_v12(s: ints) -> ints =
    let s0 = w8(s, 0, 109, 105, 110, 95, 118, 101, 114, 115) in
    let s1 = w8(s0, 8, 105, 111, 110, 58, 32, 84, 76, 83) in
    let s2 = w8(s1, 16, 49, 50, 10, 109, 97, 120, 95, 118) in
    let s3 = w8(s2, 24, 101, 114, 115, 105, 111, 110, 58, 32) in
    let s4 = w4(s3, 32, 84, 76, 83, 49) in
    let s5 = w1(s4, 36, 51) in
    let s6 = w1(s5, 37, 10) in
    check_vec(s6, 38, 1);
fn run_v13(s: ints) -> ints =
    let s0 = w8(s, 0, 35, 32, 108, 101, 97, 100, 105, 110) in
    let s1 = w8(s0, 8, 103, 32, 99, 111, 109, 109, 101, 110) in
    let s2 = w8(s1, 16, 116, 10, 109, 105, 110, 95, 118, 101) in
    let s3 = w8(s2, 24, 114, 115, 105, 111, 110, 58, 32, 84) in
    let s4 = w4(s3, 32, 76, 83, 49, 50) in
    let s5 = w1(s4, 36, 10) in
    check_vec(s5, 37, 1);
fn run_v14(s: ints) -> ints =
    let s0 = w8(s, 0, 109, 105, 110, 95, 118, 101, 114, 115) in
    let s1 = w8(s0, 8, 105, 111, 110, 58, 32, 84, 76, 83) in
    let s2 = w8(s1, 16, 49, 50, 13, 10, 109, 97, 120, 95) in
    let s3 = w8(s2, 24, 118, 101, 114, 115, 105, 111, 110, 58) in
    let s4 = w8(s3, 32, 32, 84, 76, 83, 49, 51, 13, 10) in
    check_vec(s4, 40, 1);
fn run_v15(s: ints) -> ints =
    let s0 = w8(s, 0, 112, 114, 101, 102, 101, 114, 95, 115) in
    let s1 = w8(s0, 8, 101, 114, 118, 101, 114, 95, 99, 105) in
    let s2 = w8(s1, 16, 112, 104, 101, 114, 95, 115, 117, 105) in
    let s3 = w8(s2, 24, 116, 101, 115, 58, 32, 102, 97, 108) in
    let s4 = w4(s3, 32, 115, 101, 13, 10) in
    check_vec(s4, 36, 1);
fn run_v16(s: ints) -> ints =
    let s0 = w8(s, 0, 10, 10, 109, 105, 110, 95, 118, 101) in
    let s1 = w8(s0, 8, 114, 115, 105, 111, 110, 58, 32, 84) in
    let s2 = w4(s1, 16, 76, 83, 49, 51) in
    let s3 = w1(s2, 20, 10) in
    let s4 = w1(s3, 21, 10) in
    check_vec(s4, 22, 1);
fn run_v17(s: ints) -> ints =
    let s0 = w8(s, 0, 109, 105, 110, 95, 118, 101, 114, 115) in
    let s1 = w8(s0, 8, 105, 111, 110, 58, 32, 84, 76, 83) in
    let s2 = w1(s1, 16, 49) in
    let s3 = w1(s2, 17, 50) in
    check_vec(s3, 18, 1);
fn run_v18(s: ints) -> ints =
    let s0 = w8(s, 0, 109, 105, 110, 95, 118, 101, 114, 115) in
    let s1 = w8(s0, 8, 105, 111, 110, 58, 32, 84, 76, 83) in
    let s2 = w8(s1, 16, 49, 50, 32, 35, 32, 105, 110, 108) in
    let s3 = w8(s2, 24, 105, 110, 101, 32, 99, 111, 109, 109) in
    let s4 = w4(s3, 32, 101, 110, 116, 10) in
    check_vec(s4, 36, 1);
fn run_v19(s: ints) -> ints =
    let s0 = w8(s, 0, 116, 108, 115, 95, 115, 101, 114, 118) in
    let s1 = w8(s0, 8, 101, 114, 95, 99, 111, 110, 102, 105) in
    let s2 = w8(s1, 16, 103, 58, 10, 32, 32, 99, 101, 114) in
    let s3 = w8(s2, 24, 116, 95, 102, 105, 108, 101, 58, 32) in
    let s4 = w8(s3, 32, 99, 46, 99, 114, 116, 10, 98, 97) in
    let s5 = w8(s4, 40, 115, 105, 99, 95, 97, 117, 116, 104) in
    let s6 = w8(s5, 48, 95, 117, 115, 101, 114, 115, 58, 10) in
    let s7 = w4(s6, 56, 32, 32, 117, 58) in
    let s8 = w1(s7, 60, 32) in
    let s9 = w1(s8, 61, 104) in
    let s10 = w1(s9, 62, 10) in
    check_vec(s10, 63, 1);
fn run_v20(s: ints) -> ints =
    let s0 = w8(s, 0, 104, 116, 116, 112, 95, 115, 101, 114) in
    let s1 = w8(s0, 8, 118, 101, 114, 95, 99, 111, 110, 102) in
    let s2 = w8(s1, 16, 105, 103, 58, 10, 32, 32, 104, 116) in
    let s3 = w8(s2, 24, 116, 112, 50, 58, 32, 102, 97, 108) in
    let s4 = w8(s3, 32, 115, 101, 10, 114, 97, 116, 101, 95) in
    let s5 = w8(s4, 40, 108, 105, 109, 105, 116, 58, 10, 32) in
    let s6 = w8(s5, 48, 32, 98, 117, 114, 115, 116, 58, 32) in
    let s7 = w1(s6, 56, 50) in
    let s8 = w1(s7, 57, 48) in
    let s9 = w1(s8, 58, 10) in
    check_vec(s9, 59, 1);
fn run_v21(s: ints) -> ints =
    let s0 = w8(s, 0, 99, 108, 105, 101, 110, 116, 95, 97) in
    let s1 = w8(s0, 8, 117, 116, 104, 95, 116, 121, 112, 101) in
    let s2 = w8(s1, 16, 58, 32, 78, 111, 67, 108, 105, 101) in
    let s3 = w8(s2, 24, 110, 116, 67, 101, 114, 116, 10, 99) in
    let s4 = w8(s3, 32, 108, 105, 101, 110, 116, 95, 99, 97) in
    let s5 = w8(s4, 40, 95, 102, 105, 108, 101, 58, 32, 99) in
    let s6 = w4(s5, 48, 97, 46, 112, 101) in
    let s7 = w1(s6, 52, 109) in
    let s8 = w1(s7, 53, 10) in
    check_vec(s8, 54, 1);
fn run_v22(s: ints) -> ints =
    let s0 = w8(s, 0, 99, 111, 114, 115, 58, 13, 10, 32) in
    let s1 = w8(s0, 8, 32, 97, 108, 108, 111, 119, 95, 99) in
    let s2 = w8(s1, 16, 114, 101, 100, 101, 110, 116, 105, 97) in
    let s3 = w8(s2, 24, 108, 115, 58, 32, 102, 97, 108, 115) in
    let s4 = w1(s3, 32, 101) in
    let s5 = w1(s4, 33, 10) in
    check_vec(s5, 34, 1);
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
    let s0 = w1(s, 0, 10) in
    let s1 = w1(s0, 1, 10) in
    check_vec(s1, 2, 0);
fn run_v26(s: ints) -> ints =
    let s0 = w4(s, 0, 32, 32, 32, 10) in
    check_vec(s0, 4, 0);
fn run_v27(s: ints) -> ints =
    let s0 = w8(s, 0, 117, 110, 107, 110, 111, 119, 110, 95) in
    let s1 = w4(s0, 8, 107, 101, 121, 58) in
    let s2 = w1(s1, 12, 32) in
    let s3 = w1(s2, 13, 49) in
    let s4 = w1(s3, 14, 10) in
    check_vec(s4, 15, 0);
fn run_v28(s: ints) -> ints =
    let s0 = w8(s, 0, 109, 111, 100, 117, 108, 101, 115, 58) in
    let s1 = w8(s0, 8, 10, 32, 32, 105, 102, 95, 109, 105) in
    let s2 = w8(s1, 16, 98, 58, 10, 32, 32, 32, 32, 119) in
    let s3 = w8(s2, 24, 97, 108, 107, 58, 32, 91, 93, 10) in
    check_vec(s3, 32, 0);
fn run_v29(s: ints) -> ints =
    let s0 = w8(s, 0, 109, 105, 110, 95, 118, 101, 114, 115) in
    let s1 = w8(s0, 8, 105, 111, 110, 58, 32, 84, 76, 83) in
    let s2 = w8(s1, 16, 49, 50, 10, 109, 105, 110, 95, 118) in
    let s3 = w8(s2, 24, 101, 114, 115, 105, 111, 110, 58, 32) in
    let s4 = w4(s3, 32, 84, 76, 83, 49) in
    let s5 = w1(s4, 36, 51) in
    let s6 = w1(s5, 37, 10) in
    check_vec(s6, 38, 0);
fn run_v30(s: ints) -> ints =
    let s0 = w8(s, 0, 109, 97, 120, 95, 118, 101, 114, 115) in
    let s1 = w8(s0, 8, 105, 111, 110, 58, 32, 84, 76, 83) in
    let s2 = w8(s1, 16, 49, 50, 10, 109, 97, 120, 95, 118) in
    let s3 = w8(s2, 24, 101, 114, 115, 105, 111, 110, 58, 32) in
    let s4 = w4(s3, 32, 84, 76, 83, 49) in
    let s5 = w1(s4, 36, 51) in
    let s6 = w1(s5, 37, 10) in
    check_vec(s6, 38, 0);
fn run_v31(s: ints) -> ints =
    let s0 = w8(s, 0, 99, 108, 105, 101, 110, 116, 95, 97) in
    let s1 = w8(s0, 8, 117, 116, 104, 95, 116, 121, 112, 101) in
    let s2 = w8(s1, 16, 58, 32, 97, 10, 99, 108, 105, 101) in
    let s3 = w8(s2, 24, 110, 116, 95, 97, 117, 116, 104, 95) in
    let s4 = w8(s3, 32, 116, 121, 112, 101, 58, 32, 98, 10) in
    check_vec(s4, 40, 0);
fn run_v32(s: ints) -> ints =
    let s0 = w8(s, 0, 99, 108, 105, 101, 110, 116, 95, 99) in
    let s1 = w8(s0, 8, 97, 95, 102, 105, 108, 101, 58, 32) in
    let s2 = w8(s1, 16, 97, 10, 99, 108, 105, 101, 110, 116) in
    let s3 = w8(s2, 24, 95, 99, 97, 95, 102, 105, 108, 101) in
    let s4 = w4(s3, 32, 58, 32, 98, 10) in
    check_vec(s4, 36, 0);
fn run_v33(s: ints) -> ints =
    let s0 = w8(s, 0, 116, 108, 115, 95, 115, 101, 114, 118) in
    let s1 = w8(s0, 8, 101, 114, 95, 99, 111, 110, 102, 105) in
    let s2 = w8(s1, 16, 103, 58, 10, 32, 32, 99, 101, 114) in
    let s3 = w8(s2, 24, 116, 95, 102, 105, 108, 101, 58, 32) in
    let s4 = w8(s3, 32, 97, 10, 116, 108, 115, 95, 115, 101) in
    let s5 = w8(s4, 40, 114, 118, 101, 114, 95, 99, 111, 110) in
    let s6 = w8(s5, 48, 102, 105, 103, 58, 10, 32, 32, 99) in
    let s7 = w8(s6, 56, 101, 114, 116, 95, 102, 105, 108, 101) in
    let s8 = w4(s7, 64, 58, 32, 98, 10) in
    check_vec(s8, 68, 0);
fn run_v34(s: ints) -> ints =
    let s0 = w8(s, 0, 9, 109, 105, 110, 95, 118, 101, 114) in
    let s1 = w8(s0, 8, 115, 105, 111, 110, 58, 32, 84, 76) in
    let s2 = w4(s1, 16, 83, 49, 50, 10) in
    check_vec(s2, 20, 0);
fn run_v35(s: ints) -> ints =
    let s0 = w8(s, 0, 116, 108, 115, 95, 115, 101, 114, 118) in
    let s1 = w8(s0, 8, 101, 114, 95, 99, 111, 110, 102, 105) in
    let s2 = w8(s1, 16, 103, 58, 10, 9, 99, 101, 114, 116) in
    let s3 = w8(s2, 24, 95, 102, 105, 108, 101, 58, 32, 97) in
    let s4 = w4(s3, 32, 46, 99, 114, 116) in
    let s5 = w1(s4, 36, 10) in
    check_vec(s5, 37, 0);
fn run_v36(s: ints) -> ints =
    let s0 = w8(s, 0, 116, 108, 115, 95, 115, 101, 114, 118) in
    let s1 = w8(s0, 8, 101, 114, 95, 99, 111, 110, 102, 105) in
    let s2 = w8(s1, 16, 103, 58, 10, 32, 32, 9, 99, 101) in
    let s3 = w8(s2, 24, 114, 116, 95, 102, 105, 108, 101, 58) in
    let s4 = w4(s3, 32, 32, 97, 46, 99) in
    let s5 = w1(s4, 36, 114) in
    let s6 = w1(s5, 37, 116) in
    let s7 = w1(s6, 38, 10) in
    check_vec(s7, 39, 0);
fn run_v37(s: ints) -> ints =
    let s0 = w8(s, 0, 109, 105, 110, 95, 118, 101, 114, 115) in
    let s1 = w8(s0, 8, 105, 111, 110, 58, 32, 84, 76, 83) in
    let s2 = w8(s1, 16, 49, 50, 13, 109, 97, 120, 95, 118) in
    let s3 = w8(s2, 24, 101, 114, 115, 105, 111, 110, 58, 32) in
    let s4 = w4(s3, 32, 84, 76, 83, 49) in
    let s5 = w1(s4, 36, 51) in
    let s6 = w1(s5, 37, 10) in
    check_vec(s6, 38, 0);
fn run_v38(s: ints) -> ints =
    let s0 = w8(s, 0, 109, 105, 110, 95, 118, 101, 114, 115) in
    let s1 = w8(s0, 8, 105, 111, 110, 58, 32, 84, 76, 83) in
    let s2 = w1(s1, 16, 49) in
    let s3 = w1(s2, 17, 50) in
    let s4 = w1(s3, 18, 13) in
    check_vec(s4, 19, 0);
fn run_v39(s: ints) -> ints =
    let s0 = w8(s, 0, 109, 105, 110, 95, 118, 101, 114, 115) in
    let s1 = w8(s0, 8, 105, 111, 110, 58, 32, 84, 76, 83) in
    let s2 = w4(s1, 16, 49, 50, 0, 10) in
    check_vec(s2, 20, 0);
fn run_v40(s: ints) -> ints =
    let s0 = w8(s, 0, 109, 105, 110, 95, 118, 101, 114, 115) in
    let s1 = w8(s0, 8, 105, 111, 110, 58, 32, 84, 76, 83) in
    let s2 = w4(s1, 16, 49, 50, 1, 10) in
    check_vec(s2, 20, 0);
fn run_v41(s: ints) -> ints =
    let s0 = w8(s, 0, 109, 105, 110, 95, 118, 101, 114, 115) in
    let s1 = w8(s0, 8, 105, 111, 110, 58, 32, 84, 76, 83) in
    let s2 = w4(s1, 16, 49, 50, 7, 10) in
    check_vec(s2, 20, 0);
fn run_v42(s: ints) -> ints =
    let s0 = w8(s, 0, 109, 105, 110, 95, 118, 101, 114, 115) in
    let s1 = w8(s0, 8, 105, 111, 110, 58, 32, 84, 76, 83) in
    let s2 = w4(s1, 16, 49, 50, 11, 10) in
    check_vec(s2, 20, 0);
fn run_v43(s: ints) -> ints =
    let s0 = w8(s, 0, 109, 105, 110, 95, 118, 101, 114, 115) in
    let s1 = w8(s0, 8, 105, 111, 110, 58, 32, 84, 76, 83) in
    let s2 = w4(s1, 16, 49, 50, 12, 10) in
    check_vec(s2, 20, 0);
fn run_v44(s: ints) -> ints =
    let s0 = w8(s, 0, 109, 105, 110, 95, 118, 101, 114, 115) in
    let s1 = w8(s0, 8, 105, 111, 110, 58, 32, 84, 76, 83) in
    let s2 = w4(s1, 16, 49, 50, 27, 10) in
    check_vec(s2, 20, 0);
fn run_v45(s: ints) -> ints =
    let s0 = w8(s, 0, 109, 105, 110, 95, 118, 101, 114, 115) in
    let s1 = w8(s0, 8, 105, 111, 110, 58, 32, 84, 76, 83) in
    let s2 = w4(s1, 16, 49, 50, 127, 10) in
    check_vec(s2, 20, 0);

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
    let s1 = ints_set(s, 0, 1313163096) in
    let s2 = ints_set(s1, 1, 0) in
    let s3 = ints_set(s2, 2, 0) in
    let s4 = ints_set(s3, 3, 0) in
    let s5 = run_all(s4) in
    let ok = (ints_get(s5, 2, 0) == 0 && ints_get(s5, 1, 0) == 46) ? 1 : 0 in
    ints_set(s5, 4, ok);
