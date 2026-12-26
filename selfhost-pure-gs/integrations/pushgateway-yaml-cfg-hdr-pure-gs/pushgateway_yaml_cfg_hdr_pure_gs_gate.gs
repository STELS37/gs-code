// Pure-GS zero-libc validator for Prometheus Pushgateway web.config.yml
// Magic: 1346852697 (0x50475759 "PGWY")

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

fn m_k_tls(s: ints, n: int) -> int = (n == 17 && ints_get(s, 200, 0) == 116 && ints_get(s, 201, 0) == 108 && ints_get(s, 202, 0) == 115 && ints_get(s, 203, 0) == 95 && ints_get(s, 204, 0) == 115 && ints_get(s, 205, 0) == 101 && ints_get(s, 206, 0) == 114 && ints_get(s, 207, 0) == 118 && ints_get(s, 208, 0) == 101 && ints_get(s, 209, 0) == 114 && ints_get(s, 210, 0) == 95 && ints_get(s, 211, 0) == 99 && ints_get(s, 212, 0) == 111 && ints_get(s, 213, 0) == 110 && ints_get(s, 214, 0) == 102 && ints_get(s, 215, 0) == 105 && ints_get(s, 216, 0) == 103) ? 1 : 0;
fn m_k_auth(s: ints, n: int) -> int = (n == 16 && ints_get(s, 200, 0) == 98 && ints_get(s, 201, 0) == 97 && ints_get(s, 202, 0) == 115 && ints_get(s, 203, 0) == 105 && ints_get(s, 204, 0) == 99 && ints_get(s, 205, 0) == 95 && ints_get(s, 206, 0) == 97 && ints_get(s, 207, 0) == 117 && ints_get(s, 208, 0) == 116 && ints_get(s, 209, 0) == 104 && ints_get(s, 210, 0) == 95 && ints_get(s, 211, 0) == 117 && ints_get(s, 212, 0) == 115 && ints_get(s, 213, 0) == 101 && ints_get(s, 214, 0) == 114 && ints_get(s, 215, 0) == 115) ? 1 : 0;
fn m_k_http(s: ints, n: int) -> int = (n == 18 && ints_get(s, 200, 0) == 104 && ints_get(s, 201, 0) == 116 && ints_get(s, 202, 0) == 116 && ints_get(s, 203, 0) == 112 && ints_get(s, 204, 0) == 95 && ints_get(s, 205, 0) == 115 && ints_get(s, 206, 0) == 101 && ints_get(s, 207, 0) == 114 && ints_get(s, 208, 0) == 118 && ints_get(s, 209, 0) == 101 && ints_get(s, 210, 0) == 114 && ints_get(s, 211, 0) == 95 && ints_get(s, 212, 0) == 99 && ints_get(s, 213, 0) == 111 && ints_get(s, 214, 0) == 110 && ints_get(s, 215, 0) == 102 && ints_get(s, 216, 0) == 105 && ints_get(s, 217, 0) == 103) ? 1 : 0;
fn m_n_cert(s: ints, n: int) -> int = (n == 9 && ints_get(s, 200, 0) == 99 && ints_get(s, 201, 0) == 101 && ints_get(s, 202, 0) == 114 && ints_get(s, 203, 0) == 116 && ints_get(s, 204, 0) == 95 && ints_get(s, 205, 0) == 102 && ints_get(s, 206, 0) == 105 && ints_get(s, 207, 0) == 108 && ints_get(s, 208, 0) == 101) ? 1 : 0;
fn m_n_key(s: ints, n: int) -> int = (n == 8 && ints_get(s, 200, 0) == 107 && ints_get(s, 201, 0) == 101 && ints_get(s, 202, 0) == 121 && ints_get(s, 203, 0) == 95 && ints_get(s, 204, 0) == 102 && ints_get(s, 205, 0) == 105 && ints_get(s, 206, 0) == 108 && ints_get(s, 207, 0) == 101) ? 1 : 0;
fn m_n_cauth(s: ints, n: int) -> int = (n == 16 && ints_get(s, 200, 0) == 99 && ints_get(s, 201, 0) == 108 && ints_get(s, 202, 0) == 105 && ints_get(s, 203, 0) == 101 && ints_get(s, 204, 0) == 110 && ints_get(s, 205, 0) == 116 && ints_get(s, 206, 0) == 95 && ints_get(s, 207, 0) == 97 && ints_get(s, 208, 0) == 117 && ints_get(s, 209, 0) == 116 && ints_get(s, 210, 0) == 104 && ints_get(s, 211, 0) == 95 && ints_get(s, 212, 0) == 116 && ints_get(s, 213, 0) == 121 && ints_get(s, 214, 0) == 112 && ints_get(s, 215, 0) == 101) ? 1 : 0;
fn m_n_cca(s: ints, n: int) -> int = (n == 14 && ints_get(s, 200, 0) == 99 && ints_get(s, 201, 0) == 108 && ints_get(s, 202, 0) == 105 && ints_get(s, 203, 0) == 101 && ints_get(s, 204, 0) == 110 && ints_get(s, 205, 0) == 116 && ints_get(s, 206, 0) == 95 && ints_get(s, 207, 0) == 99 && ints_get(s, 208, 0) == 97 && ints_get(s, 209, 0) == 95 && ints_get(s, 210, 0) == 102 && ints_get(s, 211, 0) == 105 && ints_get(s, 212, 0) == 108 && ints_get(s, 213, 0) == 101) ? 1 : 0;
fn m_n_minv(s: ints, n: int) -> int = (n == 11 && ints_get(s, 200, 0) == 109 && ints_get(s, 201, 0) == 105 && ints_get(s, 202, 0) == 110 && ints_get(s, 203, 0) == 95 && ints_get(s, 204, 0) == 118 && ints_get(s, 205, 0) == 101 && ints_get(s, 206, 0) == 114 && ints_get(s, 207, 0) == 115 && ints_get(s, 208, 0) == 105 && ints_get(s, 209, 0) == 111 && ints_get(s, 210, 0) == 110) ? 1 : 0;
fn m_n_maxv(s: ints, n: int) -> int = (n == 11 && ints_get(s, 200, 0) == 109 && ints_get(s, 201, 0) == 97 && ints_get(s, 202, 0) == 120 && ints_get(s, 203, 0) == 95 && ints_get(s, 204, 0) == 118 && ints_get(s, 205, 0) == 101 && ints_get(s, 206, 0) == 114 && ints_get(s, 207, 0) == 115 && ints_get(s, 208, 0) == 105 && ints_get(s, 209, 0) == 111 && ints_get(s, 210, 0) == 110) ? 1 : 0;
fn m_n_http2(s: ints, n: int) -> int = (n == 5 && ints_get(s, 200, 0) == 104 && ints_get(s, 201, 0) == 116 && ints_get(s, 202, 0) == 116 && ints_get(s, 203, 0) == 112 && ints_get(s, 204, 0) == 50) ? 1 : 0;

fn is_known_nested(s: ints, n: int) -> int =
    (m_n_cert(s, n) == 1 || m_n_key(s, n) == 1 || m_n_cauth(s, n) == 1 || m_n_cca(s, n) == 1 || m_n_minv(s, n) == 1 || m_n_maxv(s, n) == 1 || m_n_http2(s, n) == 1) ? 1 : 0;

fn resolve_top(s: ints) -> ints =
    let n = ints_get(s, 17, 0) in
    let h_tls = ints_get(s, 13, 0) in
    let h_auth = ints_get(s, 14, 0) in
    let h_http = ints_get(s, 16, 0) in
    (m_k_tls(s, n) == 1) ? (
        (h_tls == 1) ? ints_set(s, 11, 14) :
        let s1 = ints_set(s, 13, 1) in
        let s2 = ints_set(s1, 12, 1) in
        ints_set(s2, 10, 4)
    ) :
    (m_k_auth(s, n) == 1) ? (
        (h_auth == 1) ? ints_set(s, 11, 15) :
        let s1 = ints_set(s, 14, 1) in
        let s2 = ints_set(s1, 12, 2) in
        ints_set(s2, 10, 4)
    ) :
    (m_k_http(s, n) == 1) ? (
        (h_http == 1) ? ints_set(s, 11, 18) :
        let s1 = ints_set(s, 16, 1) in
        let s2 = ints_set(s1, 12, 3) in
        ints_set(s2, 10, 4)
    ) :
    ints_set(s, 11, 13);

fn resolve_nested(s: ints) -> ints =
    let n = ints_get(s, 17, 0) in
    let nc = ints_get(s, 15, 0) in
    let kc = ints_get(s, 18, 0) in
    let kn = is_known_nested(s, n) in
    let s1 = ints_set(s, 15, nc + 1) in
    let s2 = (kn == 1) ? ints_set(s1, 18, kc + 1) : s1 in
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
    (c == 45) ? (
        let nc = ints_get(s, 15, 0) in
        let s1 = ints_set(s, 15, nc + 1) in
        ints_set(s1, 10, 4)
    ) :
    (is_key_ch(c) == 1) ? (
        let s1 = ints_set(s, 200, c) in
        let s2 = ints_set(s1, 17, 1) in
        ints_set(s2, 10, 5)
    ) :
    ints_set(s, 11, 17);

fn step_nested_key(s: ints, c: int) -> ints =
    (c == 58) ? resolve_nested(s) :
    (c == 10 || c == 13) ? ints_set(s, 11, 17) :
    (is_key_ch(c) == 0) ? ints_set(s, 11, 17) :
    let n = ints_get(s, 17, 0) in
    let s1 = (n < 60) ? ints_set(s, 200 + n, c) : s in
    ints_set(s1, 17, n + 1);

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
    (lm == 5) ? step_nested_key(s, c) :
    step_cr(s, c);

fn reset_state(s: ints) -> ints =
    let s1 = ints_set(s, 10, 0) in
    let s2 = ints_set(s1, 11, 0) in
    let s3 = ints_set(s2, 12, 0) in
    let s4 = ints_set(s3, 13, 0) in
    let s5 = ints_set(s4, 14, 0) in
    let s6 = ints_set(s5, 15, 0) in
    let s7 = ints_set(s6, 16, 0) in
    let s8 = ints_set(s7, 17, 0) in
    ints_set(s8, 18, 0);

fn finish_check(s: ints, n: int) -> int =
    let err = ints_get(s, 11, 0) in
    (n == 0) ? 1 :
    (err != 0) ? err :
    let lm = ints_get(s, 10, 0) in
    (lm == 6) ? 12 :
    (lm == 2) ? 16 :
    (lm == 5) ? 17 :
    let h_tls = ints_get(s, 13, 0) in
    let h_auth = ints_get(s, 14, 0) in
    let h_http = ints_get(s, 16, 0) in
    (h_tls == 0 && h_auth == 0 && h_http == 0) ? 20 :
    (ints_get(s, 15, 0) == 0) ? 21 :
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
    let s6 = w8(s5, 48, 99, 114, 116, 10, 32, 32, 107, 101) in
    let s7 = w8(s6, 56, 121, 95, 102, 105, 108, 101, 58, 32) in
    let s8 = w8(s7, 64, 47, 101, 116, 99, 47, 115, 115, 108) in
    let s9 = w8(s8, 72, 47, 115, 101, 114, 118, 101, 114, 46) in
    let s10 = w4(s9, 80, 107, 101, 121, 10) in
    check_vec(s10, 84, 1);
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
    let s0 = w8(s, 0, 116, 108, 115, 95, 115, 101, 114, 118) in
    let s1 = w8(s0, 8, 101, 114, 95, 99, 111, 110, 102, 105) in
    let s2 = w8(s1, 16, 103, 58, 10, 32, 32, 99, 101, 114) in
    let s3 = w8(s2, 24, 116, 95, 102, 105, 108, 101, 58, 32) in
    let s4 = w8(s3, 32, 97, 46, 99, 114, 116, 10, 32, 32) in
    let s5 = w8(s4, 40, 107, 101, 121, 95, 102, 105, 108, 101) in
    let s6 = w8(s5, 48, 58, 32, 97, 46, 107, 101, 121, 10) in
    let s7 = w8(s6, 56, 32, 32, 109, 105, 110, 95, 118, 101) in
    let s8 = w8(s7, 64, 114, 115, 105, 111, 110, 58, 32, 84) in
    let s9 = w8(s8, 72, 76, 83, 49, 50, 10, 32, 32, 109) in
    let s10 = w8(s9, 80, 97, 120, 95, 118, 101, 114, 115, 105) in
    let s11 = w8(s10, 88, 111, 110, 58, 32, 84, 76, 83, 49) in
    let s12 = w1(s11, 96, 51) in
    let s13 = w1(s12, 97, 10) in
    check_vec(s13, 98, 1);
fn run_v4(s: ints) -> ints =
    let s0 = w8(s, 0, 116, 108, 115, 95, 115, 101, 114, 118) in
    let s1 = w8(s0, 8, 101, 114, 95, 99, 111, 110, 102, 105) in
    let s2 = w8(s1, 16, 103, 58, 10, 32, 32, 99, 101, 114) in
    let s3 = w8(s2, 24, 116, 95, 102, 105, 108, 101, 58, 32) in
    let s4 = w8(s3, 32, 97, 46, 99, 114, 116, 10, 32, 32) in
    let s5 = w8(s4, 40, 107, 101, 121, 95, 102, 105, 108, 101) in
    let s6 = w8(s5, 48, 58, 32, 97, 46, 107, 101, 121, 10) in
    let s7 = w8(s6, 56, 32, 32, 99, 108, 105, 101, 110, 116) in
    let s8 = w8(s7, 64, 95, 97, 117, 116, 104, 95, 116, 121) in
    let s9 = w8(s8, 72, 112, 101, 58, 32, 82, 101, 113, 117) in
    let s10 = w8(s9, 80, 105, 114, 101, 65, 110, 100, 86, 101) in
    let s11 = w8(s10, 88, 114, 105, 102, 121, 67, 108, 105, 101) in
    let s12 = w8(s11, 96, 110, 116, 67, 101, 114, 116, 10, 32) in
    let s13 = w8(s12, 104, 32, 99, 108, 105, 101, 110, 116, 95) in
    let s14 = w8(s13, 112, 99, 97, 95, 102, 105, 108, 101, 58) in
    let s15 = w8(s14, 120, 32, 99, 97, 46, 99, 114, 116, 10) in
    check_vec(s15, 128, 1);
fn run_v5(s: ints) -> ints =
    let s0 = w8(s, 0, 116, 108, 115, 95, 115, 101, 114, 118) in
    let s1 = w8(s0, 8, 101, 114, 95, 99, 111, 110, 102, 105) in
    let s2 = w8(s1, 16, 103, 58, 10, 32, 32, 99, 101, 114) in
    let s3 = w8(s2, 24, 116, 95, 102, 105, 108, 101, 58, 32) in
    let s4 = w8(s3, 32, 115, 46, 99, 114, 116, 10, 98, 97) in
    let s5 = w8(s4, 40, 115, 105, 99, 95, 97, 117, 116, 104) in
    let s6 = w8(s5, 48, 95, 117, 115, 101, 114, 115, 58, 10) in
    let s7 = w8(s6, 56, 32, 32, 112, 114, 111, 109, 58, 32) in
    let s8 = w8(s7, 64, 36, 50, 121, 36, 49, 48, 36, 97) in
    let s9 = w8(s8, 72, 98, 99, 10, 104, 116, 116, 112, 95) in
    let s10 = w8(s9, 80, 115, 101, 114, 118, 101, 114, 95, 99) in
    let s11 = w8(s10, 88, 111, 110, 102, 105, 103, 58, 10, 32) in
    let s12 = w8(s11, 96, 32, 104, 116, 116, 112, 50, 58, 32) in
    let s13 = w4(s12, 104, 102, 97, 108, 115) in
    let s14 = w1(s13, 108, 101) in
    let s15 = w1(s14, 109, 10) in
    check_vec(s15, 110, 1);
fn run_v6(s: ints) -> ints =
    let s0 = w8(s, 0, 35, 32, 108, 101, 97, 100, 105, 110) in
    let s1 = w8(s0, 8, 103, 32, 99, 111, 109, 109, 101, 110) in
    let s2 = w8(s1, 16, 116, 10, 116, 108, 115, 95, 115, 101) in
    let s3 = w8(s2, 24, 114, 118, 101, 114, 95, 99, 111, 110) in
    let s4 = w8(s3, 32, 102, 105, 103, 58, 10, 32, 32, 99) in
    let s5 = w8(s4, 40, 101, 114, 116, 95, 102, 105, 108, 101) in
    let s6 = w8(s5, 48, 58, 32, 115, 46, 99, 114, 116, 10) in
    check_vec(s6, 56, 1);
fn run_v7(s: ints) -> ints =
    let s0 = w8(s, 0, 116, 108, 115, 95, 115, 101, 114, 118) in
    let s1 = w8(s0, 8, 101, 114, 95, 99, 111, 110, 102, 105) in
    let s2 = w8(s1, 16, 103, 58, 13, 10, 32, 32, 99, 101) in
    let s3 = w8(s2, 24, 114, 116, 95, 102, 105, 108, 101, 58) in
    let s4 = w8(s3, 32, 32, 115, 46, 99, 114, 116, 13, 10) in
    let s5 = w8(s4, 40, 32, 32, 107, 101, 121, 95, 102, 105) in
    let s6 = w8(s5, 48, 108, 101, 58, 32, 115, 46, 107, 101) in
    let s7 = w1(s6, 56, 121) in
    let s8 = w1(s7, 57, 13) in
    let s9 = w1(s8, 58, 10) in
    check_vec(s9, 59, 1);
fn run_v8(s: ints) -> ints =
    let s0 = w8(s, 0, 98, 97, 115, 105, 99, 95, 97, 117) in
    let s1 = w8(s0, 8, 116, 104, 95, 117, 115, 101, 114, 115) in
    let s2 = w8(s1, 16, 58, 13, 10, 32, 32, 111, 112, 115) in
    let s3 = w8(s2, 24, 58, 32, 36, 50, 98, 36, 49, 48) in
    let s4 = w4(s3, 32, 36, 120, 121, 122) in
    let s5 = w1(s4, 36, 13) in
    let s6 = w1(s5, 37, 10) in
    check_vec(s6, 38, 1);
fn run_v9(s: ints) -> ints =
    let s0 = w8(s, 0, 104, 116, 116, 112, 95, 115, 101, 114) in
    let s1 = w8(s0, 8, 118, 101, 114, 95, 99, 111, 110, 102) in
    let s2 = w8(s1, 16, 105, 103, 58, 13, 10, 32, 32, 104) in
    let s3 = w8(s2, 24, 116, 116, 112, 50, 58, 32, 116, 114) in
    let s4 = w4(s3, 32, 117, 101, 13, 10) in
    check_vec(s4, 36, 1);
fn run_v10(s: ints) -> ints =
    let s0 = w8(s, 0, 10, 10, 116, 108, 115, 95, 115, 101) in
    let s1 = w8(s0, 8, 114, 118, 101, 114, 95, 99, 111, 110) in
    let s2 = w8(s1, 16, 102, 105, 103, 58, 10, 32, 32, 99) in
    let s3 = w8(s2, 24, 101, 114, 116, 95, 102, 105, 108, 101) in
    let s4 = w8(s3, 32, 58, 32, 99, 46, 112, 101, 109, 10) in
    let s5 = w1(s4, 40, 10) in
    check_vec(s5, 41, 1);
fn run_v11(s: ints) -> ints =
    let s0 = w8(s, 0, 104, 116, 116, 112, 95, 115, 101, 114) in
    let s1 = w8(s0, 8, 118, 101, 114, 95, 99, 111, 110, 102) in
    let s2 = w8(s1, 16, 105, 103, 58, 10, 32, 32, 104, 116) in
    let s3 = w8(s2, 24, 116, 112, 50, 58, 32, 102, 97, 108) in
    let s4 = w1(s3, 32, 115) in
    let s5 = w1(s4, 33, 101) in
    check_vec(s5, 34, 1);
fn run_v12(s: ints) -> ints =
    let s0 = w8(s, 0, 116, 108, 115, 95, 115, 101, 114, 118) in
    let s1 = w8(s0, 8, 101, 114, 95, 99, 111, 110, 102, 105) in
    let s2 = w8(s1, 16, 103, 58, 32, 35, 32, 105, 110, 108) in
    let s3 = w8(s2, 24, 105, 110, 101, 10, 32, 32, 99, 101) in
    let s4 = w8(s3, 32, 114, 116, 95, 102, 105, 108, 101, 58) in
    let s5 = w4(s4, 40, 32, 99, 46, 112) in
    let s6 = w1(s5, 44, 101) in
    let s7 = w1(s6, 45, 109) in
    let s8 = w1(s7, 46, 10) in
    check_vec(s8, 47, 1);
fn run_v13(s: ints) -> ints =
    let s0 = w8(s, 0, 98, 97, 115, 105, 99, 95, 97, 117) in
    let s1 = w8(s0, 8, 116, 104, 95, 117, 115, 101, 114, 115) in
    let s2 = w8(s1, 16, 58, 10, 32, 32, 117, 115, 101, 114) in
    let s3 = w8(s2, 24, 95, 49, 58, 32, 104, 97, 115, 104) in
    let s4 = w8(s3, 32, 49, 10, 32, 32, 117, 115, 101, 114) in
    let s5 = w8(s4, 40, 95, 50, 58, 32, 104, 97, 115, 104) in
    let s6 = w1(s5, 48, 50) in
    let s7 = w1(s6, 49, 10) in
    check_vec(s7, 50, 1);
fn run_v14(s: ints) -> ints =
    let s0 = w8(s, 0, 98, 97, 115, 105, 99, 95, 97, 117) in
    let s1 = w8(s0, 8, 116, 104, 95, 117, 115, 101, 114, 115) in
    let s2 = w8(s1, 16, 58, 10, 32, 32, 115, 118, 99, 45) in
    let s3 = w8(s2, 24, 114, 111, 58, 32, 104, 97, 115, 104) in
    let s4 = w1(s3, 32, 10) in
    check_vec(s4, 33, 1);
fn run_v15(s: ints) -> ints =
    let s0 = w8(s, 0, 98, 97, 115, 105, 99, 95, 97, 117) in
    let s1 = w8(s0, 8, 116, 104, 95, 117, 115, 101, 114, 115) in
    let s2 = w8(s1, 16, 58, 10, 32, 32, 115, 118, 99, 46) in
    let s3 = w8(s2, 24, 114, 111, 58, 32, 104, 97, 115, 104) in
    let s4 = w1(s3, 32, 10) in
    check_vec(s4, 33, 1);
fn run_v16(s: ints) -> ints =
    let s0 = w8(s, 0, 116, 108, 115, 95, 115, 101, 114, 118) in
    let s1 = w8(s0, 8, 101, 114, 95, 99, 111, 110, 102, 105) in
    let s2 = w8(s1, 16, 103, 58, 10, 32, 32, 32, 32, 99) in
    let s3 = w8(s2, 24, 101, 114, 116, 95, 102, 105, 108, 101) in
    let s4 = w8(s3, 32, 58, 32, 47, 112, 47, 99, 46, 112) in
    let s5 = w8(s4, 40, 101, 109, 10, 32, 32, 32, 32, 107) in
    let s6 = w8(s5, 48, 101, 121, 95, 102, 105, 108, 101, 58) in
    let s7 = w8(s6, 56, 32, 47, 112, 47, 107, 46, 112, 101) in
    let s8 = w1(s7, 64, 109) in
    let s9 = w1(s8, 65, 10) in
    check_vec(s9, 66, 1);
fn run_v17(s: ints) -> ints =
    let s0 = w8(s, 0, 116, 108, 115, 95, 115, 101, 114, 118) in
    let s1 = w8(s0, 8, 101, 114, 95, 99, 111, 110, 102, 105) in
    let s2 = w8(s1, 16, 103, 58, 10, 32, 32, 35, 32, 99) in
    let s3 = w8(s2, 24, 111, 109, 109, 101, 110, 116, 32, 105) in
    let s4 = w8(s3, 32, 110, 115, 105, 100, 101, 10, 32, 32) in
    let s5 = w8(s4, 40, 99, 101, 114, 116, 95, 102, 105, 108) in
    let s6 = w8(s5, 48, 101, 58, 32, 99, 46, 112, 101, 109) in
    let s7 = w1(s6, 56, 10) in
    check_vec(s7, 57, 1);
fn run_v18(s: ints) -> ints =
    let s0 = w8(s, 0, 116, 108, 115, 95, 115, 101, 114, 118) in
    let s1 = w8(s0, 8, 101, 114, 95, 99, 111, 110, 102, 105) in
    let s2 = w8(s1, 16, 103, 58, 10, 32, 32, 32, 10, 32) in
    let s3 = w8(s2, 24, 32, 99, 101, 114, 116, 95, 102, 105) in
    let s4 = w8(s3, 32, 108, 101, 58, 32, 99, 46, 112, 101) in
    let s5 = w1(s4, 40, 109) in
    let s6 = w1(s5, 41, 10) in
    check_vec(s6, 42, 1);
fn run_v19(s: ints) -> ints =
    let s0 = w8(s, 0, 98, 97, 115, 105, 99, 95, 97, 117) in
    let s1 = w8(s0, 8, 116, 104, 95, 117, 115, 101, 114, 115) in
    let s2 = w8(s1, 16, 58, 10, 32, 32, 97, 100, 109, 105) in
    let s3 = w8(s2, 24, 110, 58, 32, 104, 97, 115, 104, 32) in
    let s4 = w8(s3, 32, 32, 35, 32, 105, 110, 108, 105, 110) in
    let s5 = w8(s4, 40, 101, 32, 99, 111, 109, 109, 101, 110) in
    let s6 = w1(s5, 48, 116) in
    let s7 = w1(s6, 49, 10) in
    check_vec(s7, 50, 1);
fn run_v20(s: ints) -> ints =
    let s0 = w8(s, 0, 104, 116, 116, 112, 95, 115, 101, 114) in
    let s1 = w8(s0, 8, 118, 101, 114, 95, 99, 111, 110, 102) in
    let s2 = w8(s1, 16, 105, 103, 58, 10, 32, 32, 104, 116) in
    let s3 = w8(s2, 24, 116, 112, 50, 58, 32, 116, 114, 117) in
    let s4 = w8(s3, 32, 101, 13, 10, 98, 97, 115, 105, 99) in
    let s5 = w8(s4, 40, 95, 97, 117, 116, 104, 95, 117, 115) in
    let s6 = w8(s5, 48, 101, 114, 115, 58, 13, 10, 32, 32) in
    let s7 = w4(s6, 56, 97, 58, 32, 98) in
    let s8 = w1(s7, 60, 10) in
    check_vec(s8, 61, 1);
fn run_v21(s: ints) -> ints =
    let s0 = w8(s, 0, 116, 108, 115, 95, 115, 101, 114, 118) in
    let s1 = w8(s0, 8, 101, 114, 95, 99, 111, 110, 102, 105) in
    let s2 = w8(s1, 16, 103, 58, 10, 32, 32, 99, 108, 105) in
    let s3 = w8(s2, 24, 101, 110, 116, 95, 99, 97, 95, 102) in
    let s4 = w8(s3, 32, 105, 108, 101, 58, 32, 47, 101, 116) in
    let s5 = w8(s4, 40, 99, 47, 99, 97, 46, 112, 101, 109) in
    let s6 = w1(s5, 48, 10) in
    check_vec(s6, 49, 1);
fn run_v22(s: ints) -> ints =
    let s0 = w8(s, 0, 116, 108, 115, 95, 115, 101, 114, 118) in
    let s1 = w8(s0, 8, 101, 114, 95, 99, 111, 110, 102, 105) in
    let s2 = w8(s1, 16, 103, 58, 10, 32, 32, 109, 105, 110) in
    let s3 = w8(s2, 24, 95, 118, 101, 114, 115, 105, 111, 110) in
    let s4 = w8(s3, 32, 58, 32, 84, 76, 83, 49, 51, 10) in
    let s5 = w8(s4, 40, 32, 32, 99, 108, 105, 101, 110, 116) in
    let s6 = w8(s5, 48, 95, 97, 117, 116, 104, 95, 116, 121) in
    let s7 = w8(s6, 56, 112, 101, 58, 32, 78, 111, 67, 108) in
    let s8 = w8(s7, 64, 105, 101, 110, 116, 67, 101, 114, 116) in
    let s9 = w1(s8, 72, 10) in
    check_vec(s9, 73, 1);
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
    let s0 = w8(s, 0, 109, 111, 100, 117, 108, 101, 115, 58) in
    let s1 = w8(s0, 8, 10, 32, 32, 105, 102, 95, 109, 105) in
    let s2 = w8(s1, 16, 98, 58, 10, 32, 32, 32, 32, 119) in
    let s3 = w8(s2, 24, 97, 108, 107, 58, 32, 91, 93, 10) in
    check_vec(s3, 32, 0);
fn run_v28(s: ints) -> ints =
    let s0 = w8(s, 0, 103, 108, 111, 98, 97, 108, 58, 10) in
    let s1 = w8(s0, 8, 32, 32, 115, 99, 114, 97, 112, 101) in
    let s2 = w8(s1, 16, 95, 105, 110, 116, 101, 114, 118, 97) in
    let s3 = w4(s2, 24, 108, 58, 32, 49) in
    let s4 = w1(s3, 28, 53) in
    let s5 = w1(s4, 29, 115) in
    let s6 = w1(s5, 30, 10) in
    check_vec(s6, 31, 0);
fn run_v29(s: ints) -> ints =
    let s0 = w8(s, 0, 116, 108, 115, 95, 115, 101, 114, 118) in
    let s1 = w8(s0, 8, 101, 114, 95, 99, 111, 110, 102, 105) in
    let s2 = w8(s1, 16, 103, 58, 10, 32, 32, 99, 101, 114) in
    let s3 = w8(s2, 24, 116, 95, 102, 105, 108, 101, 58, 32) in
    let s4 = w8(s3, 32, 97, 46, 112, 101, 109, 10, 116, 108) in
    let s5 = w8(s4, 40, 115, 95, 115, 101, 114, 118, 101, 114) in
    let s6 = w8(s5, 48, 95, 99, 111, 110, 102, 105, 103, 58) in
    let s7 = w8(s6, 56, 10, 32, 32, 99, 101, 114, 116, 95) in
    let s8 = w8(s7, 64, 102, 105, 108, 101, 58, 32, 98, 46) in
    let s9 = w4(s8, 72, 112, 101, 109, 10) in
    check_vec(s9, 76, 0);
fn run_v30(s: ints) -> ints =
    let s0 = w8(s, 0, 98, 97, 115, 105, 99, 95, 97, 117) in
    let s1 = w8(s0, 8, 116, 104, 95, 117, 115, 101, 114, 115) in
    let s2 = w8(s1, 16, 58, 10, 32, 32, 97, 58, 32, 104) in
    let s3 = w8(s2, 24, 49, 10, 98, 97, 115, 105, 99, 95) in
    let s4 = w8(s3, 32, 97, 117, 116, 104, 95, 117, 115, 101) in
    let s5 = w8(s4, 40, 114, 115, 58, 10, 32, 32, 98, 58) in
    let s6 = w4(s5, 48, 32, 104, 50, 10) in
    check_vec(s6, 52, 0);
fn run_v31(s: ints) -> ints =
    let s0 = w8(s, 0, 104, 116, 116, 112, 95, 115, 101, 114) in
    let s1 = w8(s0, 8, 118, 101, 114, 95, 99, 111, 110, 102) in
    let s2 = w8(s1, 16, 105, 103, 58, 10, 32, 32, 104, 116) in
    let s3 = w8(s2, 24, 116, 112, 50, 58, 32, 116, 114, 117) in
    let s4 = w8(s3, 32, 101, 10, 104, 116, 116, 112, 95, 115) in
    let s5 = w8(s4, 40, 101, 114, 118, 101, 114, 95, 99, 111) in
    let s6 = w8(s5, 48, 110, 102, 105, 103, 58, 10, 32, 32) in
    let s7 = w8(s6, 56, 104, 116, 116, 112, 50, 58, 32, 102) in
    let s8 = w4(s7, 64, 97, 108, 115, 101) in
    let s9 = w1(s8, 68, 10) in
    check_vec(s9, 69, 0);
fn run_v32(s: ints) -> ints =
    let s0 = w8(s, 0, 116, 108, 115, 95, 115, 101, 114, 118) in
    let s1 = w8(s0, 8, 101, 114, 95, 99, 111, 110, 102, 105) in
    let s2 = w8(s1, 16, 103, 58, 10, 9, 99, 101, 114, 116) in
    let s3 = w8(s2, 24, 95, 102, 105, 108, 101, 58, 32, 97) in
    let s4 = w4(s3, 32, 46, 112, 101, 109) in
    let s5 = w1(s4, 36, 10) in
    check_vec(s5, 37, 0);
fn run_v33(s: ints) -> ints =
    let s0 = w8(s, 0, 116, 108, 115, 95, 115, 101, 114, 118) in
    let s1 = w8(s0, 8, 101, 114, 95, 99, 111, 110, 102, 105) in
    let s2 = w8(s1, 16, 103, 58, 10, 32, 32, 9, 99, 101) in
    let s3 = w8(s2, 24, 114, 116, 95, 102, 105, 108, 101, 58) in
    let s4 = w4(s3, 32, 32, 97, 46, 112) in
    let s5 = w1(s4, 36, 101) in
    let s6 = w1(s5, 37, 109) in
    let s7 = w1(s6, 38, 10) in
    check_vec(s7, 39, 0);
fn run_v34(s: ints) -> ints =
    let s0 = w8(s, 0, 9, 116, 108, 115, 95, 115, 101, 114) in
    let s1 = w8(s0, 8, 118, 101, 114, 95, 99, 111, 110, 102) in
    let s2 = w8(s1, 16, 105, 103, 58, 10, 32, 32, 99, 101) in
    let s3 = w8(s2, 24, 114, 116, 95, 102, 105, 108, 101, 58) in
    let s4 = w4(s3, 32, 32, 97, 46, 112) in
    let s5 = w1(s4, 36, 101) in
    let s6 = w1(s5, 37, 109) in
    let s7 = w1(s6, 38, 10) in
    check_vec(s7, 39, 0);
fn run_v35(s: ints) -> ints =
    let s0 = w8(s, 0, 116, 108, 115, 95, 115, 101, 114, 118) in
    let s1 = w8(s0, 8, 101, 114, 95, 99, 111, 110, 102, 105) in
    let s2 = w8(s1, 16, 103, 58, 13, 32, 32, 99, 101, 114) in
    let s3 = w8(s2, 24, 116, 95, 102, 105, 108, 101, 58, 32) in
    let s4 = w4(s3, 32, 97, 46, 112, 101) in
    let s5 = w1(s4, 36, 109) in
    let s6 = w1(s5, 37, 10) in
    check_vec(s6, 38, 0);
fn run_v36(s: ints) -> ints =
    let s0 = w8(s, 0, 116, 108, 115, 95, 115, 101, 114, 118) in
    let s1 = w8(s0, 8, 101, 114, 95, 99, 111, 110, 102, 105) in
    let s2 = w8(s1, 16, 103, 58, 10, 32, 32, 99, 101, 114) in
    let s3 = w8(s2, 24, 116, 95, 102, 105, 108, 101, 58, 32) in
    let s4 = w4(s3, 32, 97, 46, 112, 101) in
    let s5 = w1(s4, 36, 109) in
    let s6 = w1(s5, 37, 13) in
    check_vec(s6, 38, 0);
fn run_v37(s: ints) -> ints =
    let s0 = w8(s, 0, 116, 108, 115, 95, 115, 101, 114, 118) in
    let s1 = w8(s0, 8, 101, 114, 95, 99, 111, 110, 102, 105) in
    let s2 = w8(s1, 16, 103, 58, 10, 32, 32, 99, 101, 114) in
    let s3 = w8(s2, 24, 116, 95, 102, 105, 108, 101, 58, 32) in
    let s4 = w4(s3, 32, 97, 46, 112, 101) in
    let s5 = w1(s4, 36, 109) in
    let s6 = w1(s5, 37, 0) in
    let s7 = w1(s6, 38, 10) in
    check_vec(s7, 39, 0);
fn run_v38(s: ints) -> ints =
    let s0 = w8(s, 0, 116, 108, 115, 95, 115, 101, 114, 118) in
    let s1 = w8(s0, 8, 101, 114, 95, 99, 111, 110, 102, 105) in
    let s2 = w8(s1, 16, 103, 58, 10, 32, 32, 99, 101, 114) in
    let s3 = w8(s2, 24, 116, 95, 102, 105, 108, 101, 58, 32) in
    let s4 = w4(s3, 32, 97, 46, 112, 101) in
    let s5 = w1(s4, 36, 109) in
    let s6 = w1(s5, 37, 1) in
    let s7 = w1(s6, 38, 10) in
    check_vec(s7, 39, 0);
fn run_v39(s: ints) -> ints =
    let s0 = w8(s, 0, 116, 108, 115, 95, 115, 101, 114, 118) in
    let s1 = w8(s0, 8, 101, 114, 95, 99, 111, 110, 102, 105) in
    let s2 = w8(s1, 16, 103, 58, 10, 32, 32, 99, 101, 114) in
    let s3 = w8(s2, 24, 116, 95, 102, 105, 108, 101, 58, 32) in
    let s4 = w4(s3, 32, 97, 46, 112, 101) in
    let s5 = w1(s4, 36, 109) in
    let s6 = w1(s5, 37, 7) in
    let s7 = w1(s6, 38, 10) in
    check_vec(s7, 39, 0);
fn run_v40(s: ints) -> ints =
    let s0 = w8(s, 0, 116, 108, 115, 95, 115, 101, 114, 118) in
    let s1 = w8(s0, 8, 101, 114, 95, 99, 111, 110, 102, 105) in
    let s2 = w8(s1, 16, 103, 58, 10, 32, 32, 99, 101, 114) in
    let s3 = w8(s2, 24, 116, 95, 102, 105, 108, 101, 58, 32) in
    let s4 = w4(s3, 32, 97, 46, 112, 101) in
    let s5 = w1(s4, 36, 109) in
    let s6 = w1(s5, 37, 11) in
    let s7 = w1(s6, 38, 10) in
    check_vec(s7, 39, 0);
fn run_v41(s: ints) -> ints =
    let s0 = w8(s, 0, 116, 108, 115, 95, 115, 101, 114, 118) in
    let s1 = w8(s0, 8, 101, 114, 95, 99, 111, 110, 102, 105) in
    let s2 = w8(s1, 16, 103, 58, 10, 32, 32, 99, 101, 114) in
    let s3 = w8(s2, 24, 116, 95, 102, 105, 108, 101, 58, 32) in
    let s4 = w4(s3, 32, 97, 46, 112, 101) in
    let s5 = w1(s4, 36, 109) in
    let s6 = w1(s5, 37, 12) in
    let s7 = w1(s6, 38, 10) in
    check_vec(s7, 39, 0);
fn run_v42(s: ints) -> ints =
    let s0 = w8(s, 0, 116, 108, 115, 95, 115, 101, 114, 118) in
    let s1 = w8(s0, 8, 101, 114, 95, 99, 111, 110, 102, 105) in
    let s2 = w8(s1, 16, 103, 58, 10, 32, 32, 99, 101, 114) in
    let s3 = w8(s2, 24, 116, 95, 102, 105, 108, 101, 58, 32) in
    let s4 = w4(s3, 32, 97, 46, 112, 101) in
    let s5 = w1(s4, 36, 109) in
    let s6 = w1(s5, 37, 27) in
    let s7 = w1(s6, 38, 10) in
    check_vec(s7, 39, 0);
fn run_v43(s: ints) -> ints =
    let s0 = w8(s, 0, 116, 108, 115, 95, 115, 101, 114, 118) in
    let s1 = w8(s0, 8, 101, 114, 95, 99, 111, 110, 102, 105) in
    let s2 = w8(s1, 16, 103, 58, 10, 32, 32, 99, 101, 114) in
    let s3 = w8(s2, 24, 116, 95, 102, 105, 108, 101, 58, 32) in
    let s4 = w4(s3, 32, 97, 46, 112, 101) in
    let s5 = w1(s4, 36, 109) in
    let s6 = w1(s5, 37, 127) in
    let s7 = w1(s6, 38, 10) in
    check_vec(s7, 39, 0);
fn run_v44(s: ints) -> ints =
    let s0 = w8(s, 0, 116, 108, 115, 95, 115, 101, 114, 118) in
    let s1 = w8(s0, 8, 101, 114, 95, 99, 111, 110, 102, 105) in
    let s2 = w1(s1, 16, 103) in
    let s3 = w1(s2, 17, 58) in
    let s4 = w1(s3, 18, 10) in
    check_vec(s4, 19, 0);
fn run_v45(s: ints) -> ints =
    let s0 = w8(s, 0, 104, 116, 116, 112, 95, 115, 101, 114) in
    let s1 = w8(s0, 8, 118, 101, 114, 95, 99, 111, 110, 102) in
    let s2 = w1(s1, 16, 105) in
    let s3 = w1(s2, 17, 103) in
    let s4 = w1(s3, 18, 10) in
    check_vec(s4, 19, 0);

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
    let s1 = ints_set(s, 0, 1346852697) in
    let s2 = ints_set(s1, 1, 0) in
    let s3 = ints_set(s2, 2, 0) in
    let s4 = ints_set(s3, 3, 0) in
    let s5 = run_all(s4) in
    let ok = (ints_get(s5, 2, 0) == 0 && ints_get(s5, 1, 0) == 46) ? 1 : 0 in
    ints_set(s5, 4, ok);
