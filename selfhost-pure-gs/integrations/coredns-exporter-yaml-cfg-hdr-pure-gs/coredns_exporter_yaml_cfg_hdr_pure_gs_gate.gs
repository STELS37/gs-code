// coredns_exporter_yaml_cfg_hdr_pure_gs_gate.gs
// Pure-GS zero-libc Prometheus CoreDNS Exporter YAML config validator
// Magic: 1128547672 ("CDEX"), 12 allowlisted top-level keys, 46 deterministic self-tests

fn is_ctl(c: int) -> int =
    ((c >= 0 && c < 9) || c == 11 || c == 12 || (c >= 14 && c < 32) || c == 127) ? 1 : 0;

fn is_key_ch(c: int) -> int =
    ((c >= 97 && c <= 122) || (c >= 65 && c <= 90) || (c >= 48 && c <= 57) || c == 95 || c == 45 || c == 46) ? 1 : 0;

fn is_k0(s: ints, n: int) -> int =
    (n == 12 && ints_get(s, 200, 0) == 109 && ints_get(s, 201, 0) == 101 && ints_get(s, 202, 0) == 116 && ints_get(s, 203, 0) == 114 && ints_get(s, 204, 0) == 105 && ints_get(s, 205, 0) == 99 && ints_get(s, 206, 0) == 115 && ints_get(s, 207, 0) == 95 && ints_get(s, 208, 0) == 97 && ints_get(s, 209, 0) == 100 && ints_get(s, 210, 0) == 100 && ints_get(s, 211, 0) == 114) ? 1 : 0;
fn is_k1(s: ints, n: int) -> int =
    (n == 12 && ints_get(s, 200, 0) == 109 && ints_get(s, 201, 0) == 101 && ints_get(s, 202, 0) == 116 && ints_get(s, 203, 0) == 114 && ints_get(s, 204, 0) == 105 && ints_get(s, 205, 0) == 99 && ints_get(s, 206, 0) == 115 && ints_get(s, 207, 0) == 95 && ints_get(s, 208, 0) == 112 && ints_get(s, 209, 0) == 97 && ints_get(s, 210, 0) == 116 && ints_get(s, 211, 0) == 104) ? 1 : 0;
fn is_k2(s: ints, n: int) -> int =
    (n == 11 && ints_get(s, 200, 0) == 99 && ints_get(s, 201, 0) == 111 && ints_get(s, 202, 0) == 114 && ints_get(s, 203, 0) == 101 && ints_get(s, 204, 0) == 100 && ints_get(s, 205, 0) == 110 && ints_get(s, 206, 0) == 115 && ints_get(s, 207, 0) == 95 && ints_get(s, 208, 0) == 117 && ints_get(s, 209, 0) == 114 && ints_get(s, 210, 0) == 108) ? 1 : 0;
fn is_k3(s: ints, n: int) -> int =
    (n == 7 && ints_get(s, 200, 0) == 116 && ints_get(s, 201, 0) == 105 && ints_get(s, 202, 0) == 109 && ints_get(s, 203, 0) == 101 && ints_get(s, 204, 0) == 111 && ints_get(s, 205, 0) == 117 && ints_get(s, 206, 0) == 116) ? 1 : 0;
fn is_k4(s: ints, n: int) -> int =
    (n == 15 && ints_get(s, 200, 0) == 115 && ints_get(s, 201, 0) == 99 && ints_get(s, 202, 0) == 114 && ints_get(s, 203, 0) == 97 && ints_get(s, 204, 0) == 112 && ints_get(s, 205, 0) == 101 && ints_get(s, 206, 0) == 95 && ints_get(s, 207, 0) == 105 && ints_get(s, 208, 0) == 110 && ints_get(s, 209, 0) == 116 && ints_get(s, 210, 0) == 101 && ints_get(s, 211, 0) == 114 && ints_get(s, 212, 0) == 118 && ints_get(s, 213, 0) == 97 && ints_get(s, 214, 0) == 108) ? 1 : 0;
fn is_k5(s: ints, n: int) -> int =
    (n == 10 && ints_get(s, 200, 0) == 116 && ints_get(s, 201, 0) == 108 && ints_get(s, 202, 0) == 115 && ints_get(s, 203, 0) == 95 && ints_get(s, 204, 0) == 99 && ints_get(s, 205, 0) == 111 && ints_get(s, 206, 0) == 110 && ints_get(s, 207, 0) == 102 && ints_get(s, 208, 0) == 105 && ints_get(s, 209, 0) == 103) ? 1 : 0;
fn is_k6(s: ints, n: int) -> int =
    (n == 18 && ints_get(s, 200, 0) == 101 && ints_get(s, 201, 0) == 110 && ints_get(s, 202, 0) == 97 && ints_get(s, 203, 0) == 98 && ints_get(s, 204, 0) == 108 && ints_get(s, 205, 0) == 101 && ints_get(s, 206, 0) == 95 && ints_get(s, 207, 0) == 99 && ints_get(s, 208, 0) == 97 && ints_get(s, 209, 0) == 99 && ints_get(s, 210, 0) == 104 && ints_get(s, 211, 0) == 101 && ints_get(s, 212, 0) == 95 && ints_get(s, 213, 0) == 115 && ints_get(s, 214, 0) == 116 && ints_get(s, 215, 0) == 97 && ints_get(s, 216, 0) == 116 && ints_get(s, 217, 0) == 115) ? 1 : 0;
fn is_k7(s: ints, n: int) -> int =
    (n == 19 && ints_get(s, 200, 0) == 101 && ints_get(s, 201, 0) == 110 && ints_get(s, 202, 0) == 97 && ints_get(s, 203, 0) == 98 && ints_get(s, 204, 0) == 108 && ints_get(s, 205, 0) == 101 && ints_get(s, 206, 0) == 95 && ints_get(s, 207, 0) == 100 && ints_get(s, 208, 0) == 110 && ints_get(s, 209, 0) == 115 && ints_get(s, 210, 0) == 115 && ints_get(s, 211, 0) == 101 && ints_get(s, 212, 0) == 99 && ints_get(s, 213, 0) == 95 && ints_get(s, 214, 0) == 115 && ints_get(s, 215, 0) == 116 && ints_get(s, 216, 0) == 97 && ints_get(s, 217, 0) == 116 && ints_get(s, 218, 0) == 115) ? 1 : 0;
fn is_k8(s: ints, n: int) -> int =
    (n == 20 && ints_get(s, 200, 0) == 101 && ints_get(s, 201, 0) == 110 && ints_get(s, 202, 0) == 97 && ints_get(s, 203, 0) == 98 && ints_get(s, 204, 0) == 108 && ints_get(s, 205, 0) == 101 && ints_get(s, 206, 0) == 95 && ints_get(s, 207, 0) == 102 && ints_get(s, 208, 0) == 111 && ints_get(s, 209, 0) == 114 && ints_get(s, 210, 0) == 119 && ints_get(s, 211, 0) == 97 && ints_get(s, 212, 0) == 114 && ints_get(s, 213, 0) == 100 && ints_get(s, 214, 0) == 95 && ints_get(s, 215, 0) == 115 && ints_get(s, 216, 0) == 116 && ints_get(s, 217, 0) == 97 && ints_get(s, 218, 0) == 116 && ints_get(s, 219, 0) == 115) ? 1 : 0;
fn is_k9(s: ints, n: int) -> int =
    (n == 6 && ints_get(s, 200, 0) == 108 && ints_get(s, 201, 0) == 97 && ints_get(s, 202, 0) == 98 && ints_get(s, 203, 0) == 101 && ints_get(s, 204, 0) == 108 && ints_get(s, 205, 0) == 115) ? 1 : 0;
fn is_k10(s: ints, n: int) -> int =
    (n == 9 && ints_get(s, 200, 0) == 108 && ints_get(s, 201, 0) == 111 && ints_get(s, 202, 0) == 103 && ints_get(s, 203, 0) == 95 && ints_get(s, 204, 0) == 108 && ints_get(s, 205, 0) == 101 && ints_get(s, 206, 0) == 118 && ints_get(s, 207, 0) == 101 && ints_get(s, 208, 0) == 108) ? 1 : 0;
fn is_k11(s: ints, n: int) -> int =
    (n == 10 && ints_get(s, 200, 0) == 108 && ints_get(s, 201, 0) == 111 && ints_get(s, 202, 0) == 103 && ints_get(s, 203, 0) == 95 && ints_get(s, 204, 0) == 102 && ints_get(s, 205, 0) == 111 && ints_get(s, 206, 0) == 114 && ints_get(s, 207, 0) == 109 && ints_get(s, 208, 0) == 97 && ints_get(s, 209, 0) == 116) ? 1 : 0;

fn match_key(s: ints, n: int) -> int =
    (is_k0(s, n) == 1) ? 0 :
    (is_k1(s, n) == 1) ? 1 :
    (is_k2(s, n) == 1) ? 2 :
    (is_k3(s, n) == 1) ? 3 :
    (is_k4(s, n) == 1) ? 4 :
    (is_k5(s, n) == 1) ? 5 :
    (is_k6(s, n) == 1) ? 6 :
    (is_k7(s, n) == 1) ? 7 :
    (is_k8(s, n) == 1) ? 8 :
    (is_k9(s, n) == 1) ? 9 :
    (is_k10(s, n) == 1) ? 10 :
    (is_k11(s, n) == 1) ? 11 :
    -1;

fn resolve_top(s: ints) -> ints =
    let n = ints_get(s, 17, 0) in
    let kid = match_key(s, n) in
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

fn step_comment(s: ints, c: int) -> ints =
    (c == 9) ? ints_set(s, 11, 11) :
    (c == 13) ? ints_set(s, 10, 6) :
    (c == 10) ? ints_set(s, 10, 0) :
    (is_ctl(c) == 1) ? ints_set(s, 11, 12) :
    s;

fn step_key(s: ints, c: int) -> ints =
    (c == 9) ? ints_set(s, 11, 11) :
    (c == 58) ? resolve_top(s) :
    (c == 10 || c == 13) ? ints_set(s, 11, 17) :
    (is_key_ch(c) == 1) ? (
        let kl = ints_get(s, 17, 0) in
        (kl >= 59) ? ints_set(s, 11, 18) :
        let s1 = ints_set(s, 200 + kl, c) in
        ints_set(s1, 17, kl + 1)
    ) :
    ints_set(s, 11, 16);

fn step_indented(s: ints, c: int) -> ints =
    (c == 9) ? ints_set(s, 11, 11) :
    (c == 13) ? ints_set(s, 10, 6) :
    (c == 10) ? ints_set(s, 10, 0) :
    (is_ctl(c) == 1) ? ints_set(s, 11, 12) :
    s;

fn step_value(s: ints, c: int) -> ints =
    (c == 9) ? ints_set(s, 11, 11) :
    (c == 13) ? ints_set(s, 10, 6) :
    (c == 10) ? ints_set(s, 10, 0) :
    (is_ctl(c) == 1) ? ints_set(s, 11, 12) :
    s;

fn step_cr_bol(s: ints, c: int) -> ints =
    (c == 10) ? ints_set(s, 10, 0) :
    ints_set(s, 11, 15);

fn step_char(s: ints, i: int, p: int) -> ints =
    let err = ints_get(s, 11, 0) in
    (err != 0) ? s :
    let c = ints_get(s, 300 + i, 0) in
    let st = ints_get(s, 10, 0) in
    (st == 6) ? step_cr_bol(s, c) :
    (c == 9) ? ints_set(s, 11, 11) :
    (is_ctl(c) == 1) ? ints_set(s, 11, 12) :
    (st == 0) ? step_bol(s, c) :
    (st == 1) ? step_comment(s, c) :
    (st == 2) ? step_key(s, c) :
    (st == 3) ? step_indented(s, c) :
    (st == 4) ? step_value(s, c) :
    ints_set(s, 11, 16);

fn reset_parser(s: ints) -> ints =
    let s1 = ints_set(s, 10, 0) in
    let s2 = ints_set(s1, 11, 0) in
    let s3 = ints_set(s2, 12, 0) in
    let s4 = ints_set(s3, 13, 0) in
    let s5 = ints_set(s4, 17, 0) in
    let z0 = ints_set(s5, 20, 0) in
    let z1 = ints_set(z0, 21, 0) in
    let z2 = ints_set(z1, 22, 0) in
    let z3 = ints_set(z2, 23, 0) in
    let z4 = ints_set(z3, 24, 0) in
    let z5 = ints_set(z4, 25, 0) in
    let z6 = ints_set(z5, 26, 0) in
    let z7 = ints_set(z6, 27, 0) in
    let z8 = ints_set(z7, 28, 0) in
    let z9 = ints_set(z8, 29, 0) in
    let z10 = ints_set(z9, 30, 0) in
    let z11 = ints_set(z10, 31, 0) in
    z11;

fn finalize_and_record(s: ints, slot: int, expect_ok: int) -> ints =
    let st = ints_get(s, 10, 0) in
    let err = ints_get(s, 11, 0) in
    let final_err = (err != 0) ? err : ((st == 2) ? 17 : ((st == 6) ? 15 : 0)) in
    let got_ok = (final_err == 0) ? 1 : 0 in
    let pass = (got_ok == expect_ok) ? 1 : 0 in
    let tot = ints_get(s, 1, 0) in
    let fail = ints_get(s, 2, 0) in
    let okc = ints_get(s, 3, 0) in
    let s1 = ints_set(s, 1, tot + 1) in
    let s2 = ints_set(s1, 2, fail + ((pass == 1) ? 0 : 1)) in
    let s3 = ints_set(s2, 3, okc + pass) in
    ints_set(s3, slot, pass);

fn load_v0(s: ints) -> ints =
    s;
fn run_v0(s: ints) -> ints =
    let s1 = reset_parser(s) in
    let s2 = load_v0(s1) in
    let s3 = iterate(step_char, 0, s2, 0) in
    finalize_and_record(s3, 40, 1);

fn load_v1(s: ints) -> ints =
    let b0 = ints_set(s, 300, 35) in
    let b1 = ints_set(b0, 301, 32) in
    let b2 = ints_set(b1, 302, 67) in
    let b3 = ints_set(b2, 303, 111) in
    let b4 = ints_set(b3, 304, 114) in
    let b5 = ints_set(b4, 305, 101) in
    let b6 = ints_set(b5, 306, 68) in
    let b7 = ints_set(b6, 307, 78) in
    let b8 = ints_set(b7, 308, 83) in
    let b9 = ints_set(b8, 309, 32) in
    let b10 = ints_set(b9, 310, 101) in
    let b11 = ints_set(b10, 311, 120) in
    let b12 = ints_set(b11, 312, 112) in
    let b13 = ints_set(b12, 313, 111) in
    let b14 = ints_set(b13, 314, 114) in
    let b15 = ints_set(b14, 315, 116) in
    let b16 = ints_set(b15, 316, 101) in
    let b17 = ints_set(b16, 317, 114) in
    let b18 = ints_set(b17, 318, 32) in
    let b19 = ints_set(b18, 319, 99) in
    let b20 = ints_set(b19, 320, 111) in
    let b21 = ints_set(b20, 321, 110) in
    let b22 = ints_set(b21, 322, 102) in
    let b23 = ints_set(b22, 323, 105) in
    let b24 = ints_set(b23, 324, 103) in
    ints_set(b24, 325, 10);
fn run_v1(s: ints) -> ints =
    let s1 = reset_parser(s) in
    let s2 = load_v1(s1) in
    let s3 = iterate(step_char, 26, s2, 0) in
    finalize_and_record(s3, 41, 1);

fn load_v2(s: ints) -> ints =
    let b0 = ints_set(s, 300, 109) in
    let b1 = ints_set(b0, 301, 101) in
    let b2 = ints_set(b1, 302, 116) in
    let b3 = ints_set(b2, 303, 114) in
    let b4 = ints_set(b3, 304, 105) in
    let b5 = ints_set(b4, 305, 99) in
    let b6 = ints_set(b5, 306, 115) in
    let b7 = ints_set(b6, 307, 95) in
    let b8 = ints_set(b7, 308, 97) in
    let b9 = ints_set(b8, 309, 100) in
    let b10 = ints_set(b9, 310, 100) in
    let b11 = ints_set(b10, 311, 114) in
    let b12 = ints_set(b11, 312, 58) in
    let b13 = ints_set(b12, 313, 32) in
    let b14 = ints_set(b13, 314, 58) in
    let b15 = ints_set(b14, 315, 57) in
    let b16 = ints_set(b15, 316, 49) in
    let b17 = ints_set(b16, 317, 53) in
    let b18 = ints_set(b17, 318, 51) in
    ints_set(b18, 319, 10);
fn run_v2(s: ints) -> ints =
    let s1 = reset_parser(s) in
    let s2 = load_v2(s1) in
    let s3 = iterate(step_char, 20, s2, 0) in
    finalize_and_record(s3, 42, 1);

fn load_v3(s: ints) -> ints =
    let b0 = ints_set(s, 300, 109) in
    let b1 = ints_set(b0, 301, 101) in
    let b2 = ints_set(b1, 302, 116) in
    let b3 = ints_set(b2, 303, 114) in
    let b4 = ints_set(b3, 304, 105) in
    let b5 = ints_set(b4, 305, 99) in
    let b6 = ints_set(b5, 306, 115) in
    let b7 = ints_set(b6, 307, 95) in
    let b8 = ints_set(b7, 308, 112) in
    let b9 = ints_set(b8, 309, 97) in
    let b10 = ints_set(b9, 310, 116) in
    let b11 = ints_set(b10, 311, 104) in
    let b12 = ints_set(b11, 312, 58) in
    let b13 = ints_set(b12, 313, 32) in
    let b14 = ints_set(b13, 314, 47) in
    let b15 = ints_set(b14, 315, 109) in
    let b16 = ints_set(b15, 316, 101) in
    let b17 = ints_set(b16, 317, 116) in
    let b18 = ints_set(b17, 318, 114) in
    let b19 = ints_set(b18, 319, 105) in
    let b20 = ints_set(b19, 320, 99) in
    let b21 = ints_set(b20, 321, 115) in
    ints_set(b21, 322, 10);
fn run_v3(s: ints) -> ints =
    let s1 = reset_parser(s) in
    let s2 = load_v3(s1) in
    let s3 = iterate(step_char, 23, s2, 0) in
    finalize_and_record(s3, 43, 1);

fn load_v4(s: ints) -> ints =
    let b0 = ints_set(s, 300, 99) in
    let b1 = ints_set(b0, 301, 111) in
    let b2 = ints_set(b1, 302, 114) in
    let b3 = ints_set(b2, 303, 101) in
    let b4 = ints_set(b3, 304, 100) in
    let b5 = ints_set(b4, 305, 110) in
    let b6 = ints_set(b5, 306, 115) in
    let b7 = ints_set(b6, 307, 95) in
    let b8 = ints_set(b7, 308, 117) in
    let b9 = ints_set(b8, 309, 114) in
    let b10 = ints_set(b9, 310, 108) in
    let b11 = ints_set(b10, 311, 58) in
    let b12 = ints_set(b11, 312, 32) in
    let b13 = ints_set(b12, 313, 104) in
    let b14 = ints_set(b13, 314, 116) in
    let b15 = ints_set(b14, 315, 116) in
    let b16 = ints_set(b15, 316, 112) in
    let b17 = ints_set(b16, 317, 58) in
    let b18 = ints_set(b17, 318, 47) in
    let b19 = ints_set(b18, 319, 47) in
    let b20 = ints_set(b19, 320, 49) in
    let b21 = ints_set(b20, 321, 50) in
    let b22 = ints_set(b21, 322, 55) in
    let b23 = ints_set(b22, 323, 46) in
    let b24 = ints_set(b23, 324, 48) in
    let b25 = ints_set(b24, 325, 46) in
    let b26 = ints_set(b25, 326, 48) in
    let b27 = ints_set(b26, 327, 46) in
    let b28 = ints_set(b27, 328, 49) in
    let b29 = ints_set(b28, 329, 58) in
    let b30 = ints_set(b29, 330, 57) in
    let b31 = ints_set(b30, 331, 49) in
    let b32 = ints_set(b31, 332, 53) in
    let b33 = ints_set(b32, 333, 51) in
    ints_set(b33, 334, 10);
fn run_v4(s: ints) -> ints =
    let s1 = reset_parser(s) in
    let s2 = load_v4(s1) in
    let s3 = iterate(step_char, 35, s2, 0) in
    finalize_and_record(s3, 44, 1);

fn load_v5(s: ints) -> ints =
    let b0 = ints_set(s, 300, 116) in
    let b1 = ints_set(b0, 301, 105) in
    let b2 = ints_set(b1, 302, 109) in
    let b3 = ints_set(b2, 303, 101) in
    let b4 = ints_set(b3, 304, 111) in
    let b5 = ints_set(b4, 305, 117) in
    let b6 = ints_set(b5, 306, 116) in
    let b7 = ints_set(b6, 307, 58) in
    let b8 = ints_set(b7, 308, 32) in
    let b9 = ints_set(b8, 309, 53) in
    let b10 = ints_set(b9, 310, 115) in
    ints_set(b10, 311, 10);
fn run_v5(s: ints) -> ints =
    let s1 = reset_parser(s) in
    let s2 = load_v5(s1) in
    let s3 = iterate(step_char, 12, s2, 0) in
    finalize_and_record(s3, 45, 1);

fn load_v6(s: ints) -> ints =
    let b0 = ints_set(s, 300, 115) in
    let b1 = ints_set(b0, 301, 99) in
    let b2 = ints_set(b1, 302, 114) in
    let b3 = ints_set(b2, 303, 97) in
    let b4 = ints_set(b3, 304, 112) in
    let b5 = ints_set(b4, 305, 101) in
    let b6 = ints_set(b5, 306, 95) in
    let b7 = ints_set(b6, 307, 105) in
    let b8 = ints_set(b7, 308, 110) in
    let b9 = ints_set(b8, 309, 116) in
    let b10 = ints_set(b9, 310, 101) in
    let b11 = ints_set(b10, 311, 114) in
    let b12 = ints_set(b11, 312, 118) in
    let b13 = ints_set(b12, 313, 97) in
    let b14 = ints_set(b13, 314, 108) in
    let b15 = ints_set(b14, 315, 58) in
    let b16 = ints_set(b15, 316, 32) in
    let b17 = ints_set(b16, 317, 49) in
    let b18 = ints_set(b17, 318, 53) in
    let b19 = ints_set(b18, 319, 115) in
    ints_set(b19, 320, 10);
fn run_v6(s: ints) -> ints =
    let s1 = reset_parser(s) in
    let s2 = load_v6(s1) in
    let s3 = iterate(step_char, 21, s2, 0) in
    finalize_and_record(s3, 46, 1);

fn load_v7(s: ints) -> ints =
    let b0 = ints_set(s, 300, 116) in
    let b1 = ints_set(b0, 301, 108) in
    let b2 = ints_set(b1, 302, 115) in
    let b3 = ints_set(b2, 303, 95) in
    let b4 = ints_set(b3, 304, 99) in
    let b5 = ints_set(b4, 305, 111) in
    let b6 = ints_set(b5, 306, 110) in
    let b7 = ints_set(b6, 307, 102) in
    let b8 = ints_set(b7, 308, 105) in
    let b9 = ints_set(b8, 309, 103) in
    let b10 = ints_set(b9, 310, 58) in
    let b11 = ints_set(b10, 311, 10) in
    let b12 = ints_set(b11, 312, 32) in
    let b13 = ints_set(b12, 313, 32) in
    let b14 = ints_set(b13, 314, 99) in
    let b15 = ints_set(b14, 315, 101) in
    let b16 = ints_set(b15, 316, 114) in
    let b17 = ints_set(b16, 317, 116) in
    let b18 = ints_set(b17, 318, 95) in
    let b19 = ints_set(b18, 319, 102) in
    let b20 = ints_set(b19, 320, 105) in
    let b21 = ints_set(b20, 321, 108) in
    let b22 = ints_set(b21, 322, 101) in
    let b23 = ints_set(b22, 323, 58) in
    let b24 = ints_set(b23, 324, 32) in
    let b25 = ints_set(b24, 325, 47) in
    let b26 = ints_set(b25, 326, 101) in
    let b27 = ints_set(b26, 327, 116) in
    let b28 = ints_set(b27, 328, 99) in
    let b29 = ints_set(b28, 329, 47) in
    let b30 = ints_set(b29, 330, 115) in
    let b31 = ints_set(b30, 331, 115) in
    let b32 = ints_set(b31, 332, 108) in
    let b33 = ints_set(b32, 333, 47) in
    let b34 = ints_set(b33, 334, 99) in
    let b35 = ints_set(b34, 335, 46) in
    let b36 = ints_set(b35, 336, 112) in
    let b37 = ints_set(b36, 337, 101) in
    let b38 = ints_set(b37, 338, 109) in
    ints_set(b38, 339, 10);
fn run_v7(s: ints) -> ints =
    let s1 = reset_parser(s) in
    let s2 = load_v7(s1) in
    let s3 = iterate(step_char, 40, s2, 0) in
    finalize_and_record(s3, 47, 1);

fn load_v8(s: ints) -> ints =
    let b0 = ints_set(s, 300, 101) in
    let b1 = ints_set(b0, 301, 110) in
    let b2 = ints_set(b1, 302, 97) in
    let b3 = ints_set(b2, 303, 98) in
    let b4 = ints_set(b3, 304, 108) in
    let b5 = ints_set(b4, 305, 101) in
    let b6 = ints_set(b5, 306, 95) in
    let b7 = ints_set(b6, 307, 99) in
    let b8 = ints_set(b7, 308, 97) in
    let b9 = ints_set(b8, 309, 99) in
    let b10 = ints_set(b9, 310, 104) in
    let b11 = ints_set(b10, 311, 101) in
    let b12 = ints_set(b11, 312, 95) in
    let b13 = ints_set(b12, 313, 115) in
    let b14 = ints_set(b13, 314, 116) in
    let b15 = ints_set(b14, 315, 97) in
    let b16 = ints_set(b15, 316, 116) in
    let b17 = ints_set(b16, 317, 115) in
    let b18 = ints_set(b17, 318, 58) in
    let b19 = ints_set(b18, 319, 32) in
    let b20 = ints_set(b19, 320, 116) in
    let b21 = ints_set(b20, 321, 114) in
    let b22 = ints_set(b21, 322, 117) in
    let b23 = ints_set(b22, 323, 101) in
    ints_set(b23, 324, 10);
fn run_v8(s: ints) -> ints =
    let s1 = reset_parser(s) in
    let s2 = load_v8(s1) in
    let s3 = iterate(step_char, 25, s2, 0) in
    finalize_and_record(s3, 48, 1);

fn load_v9(s: ints) -> ints =
    let b0 = ints_set(s, 300, 101) in
    let b1 = ints_set(b0, 301, 110) in
    let b2 = ints_set(b1, 302, 97) in
    let b3 = ints_set(b2, 303, 98) in
    let b4 = ints_set(b3, 304, 108) in
    let b5 = ints_set(b4, 305, 101) in
    let b6 = ints_set(b5, 306, 95) in
    let b7 = ints_set(b6, 307, 100) in
    let b8 = ints_set(b7, 308, 110) in
    let b9 = ints_set(b8, 309, 115) in
    let b10 = ints_set(b9, 310, 115) in
    let b11 = ints_set(b10, 311, 101) in
    let b12 = ints_set(b11, 312, 99) in
    let b13 = ints_set(b12, 313, 95) in
    let b14 = ints_set(b13, 314, 115) in
    let b15 = ints_set(b14, 315, 116) in
    let b16 = ints_set(b15, 316, 97) in
    let b17 = ints_set(b16, 317, 116) in
    let b18 = ints_set(b17, 318, 115) in
    let b19 = ints_set(b18, 319, 58) in
    let b20 = ints_set(b19, 320, 32) in
    let b21 = ints_set(b20, 321, 102) in
    let b22 = ints_set(b21, 322, 97) in
    let b23 = ints_set(b22, 323, 108) in
    let b24 = ints_set(b23, 324, 115) in
    let b25 = ints_set(b24, 325, 101) in
    ints_set(b25, 326, 10);
fn run_v9(s: ints) -> ints =
    let s1 = reset_parser(s) in
    let s2 = load_v9(s1) in
    let s3 = iterate(step_char, 27, s2, 0) in
    finalize_and_record(s3, 49, 1);

fn load_v10(s: ints) -> ints =
    let b0 = ints_set(s, 300, 101) in
    let b1 = ints_set(b0, 301, 110) in
    let b2 = ints_set(b1, 302, 97) in
    let b3 = ints_set(b2, 303, 98) in
    let b4 = ints_set(b3, 304, 108) in
    let b5 = ints_set(b4, 305, 101) in
    let b6 = ints_set(b5, 306, 95) in
    let b7 = ints_set(b6, 307, 102) in
    let b8 = ints_set(b7, 308, 111) in
    let b9 = ints_set(b8, 309, 114) in
    let b10 = ints_set(b9, 310, 119) in
    let b11 = ints_set(b10, 311, 97) in
    let b12 = ints_set(b11, 312, 114) in
    let b13 = ints_set(b12, 313, 100) in
    let b14 = ints_set(b13, 314, 95) in
    let b15 = ints_set(b14, 315, 115) in
    let b16 = ints_set(b15, 316, 116) in
    let b17 = ints_set(b16, 317, 97) in
    let b18 = ints_set(b17, 318, 116) in
    let b19 = ints_set(b18, 319, 115) in
    let b20 = ints_set(b19, 320, 58) in
    let b21 = ints_set(b20, 321, 32) in
    let b22 = ints_set(b21, 322, 116) in
    let b23 = ints_set(b22, 323, 114) in
    let b24 = ints_set(b23, 324, 117) in
    let b25 = ints_set(b24, 325, 101) in
    ints_set(b25, 326, 10);
fn run_v10(s: ints) -> ints =
    let s1 = reset_parser(s) in
    let s2 = load_v10(s1) in
    let s3 = iterate(step_char, 27, s2, 0) in
    finalize_and_record(s3, 50, 1);

fn load_v11(s: ints) -> ints =
    let b0 = ints_set(s, 300, 108) in
    let b1 = ints_set(b0, 301, 97) in
    let b2 = ints_set(b1, 302, 98) in
    let b3 = ints_set(b2, 303, 101) in
    let b4 = ints_set(b3, 304, 108) in
    let b5 = ints_set(b4, 305, 115) in
    let b6 = ints_set(b5, 306, 58) in
    let b7 = ints_set(b6, 307, 10) in
    let b8 = ints_set(b7, 308, 32) in
    let b9 = ints_set(b8, 309, 32) in
    let b10 = ints_set(b9, 310, 101) in
    let b11 = ints_set(b10, 311, 110) in
    let b12 = ints_set(b11, 312, 118) in
    let b13 = ints_set(b12, 313, 58) in
    let b14 = ints_set(b13, 314, 32) in
    let b15 = ints_set(b14, 315, 112) in
    let b16 = ints_set(b15, 316, 114) in
    let b17 = ints_set(b16, 317, 111) in
    let b18 = ints_set(b17, 318, 100) in
    ints_set(b18, 319, 10);
fn run_v11(s: ints) -> ints =
    let s1 = reset_parser(s) in
    let s2 = load_v11(s1) in
    let s3 = iterate(step_char, 20, s2, 0) in
    finalize_and_record(s3, 51, 1);

fn load_v12(s: ints) -> ints =
    let b0 = ints_set(s, 300, 108) in
    let b1 = ints_set(b0, 301, 111) in
    let b2 = ints_set(b1, 302, 103) in
    let b3 = ints_set(b2, 303, 95) in
    let b4 = ints_set(b3, 304, 108) in
    let b5 = ints_set(b4, 305, 101) in
    let b6 = ints_set(b5, 306, 118) in
    let b7 = ints_set(b6, 307, 101) in
    let b8 = ints_set(b7, 308, 108) in
    let b9 = ints_set(b8, 309, 58) in
    let b10 = ints_set(b9, 310, 32) in
    let b11 = ints_set(b10, 311, 105) in
    let b12 = ints_set(b11, 312, 110) in
    let b13 = ints_set(b12, 313, 102) in
    let b14 = ints_set(b13, 314, 111) in
    ints_set(b14, 315, 10);
fn run_v12(s: ints) -> ints =
    let s1 = reset_parser(s) in
    let s2 = load_v12(s1) in
    let s3 = iterate(step_char, 16, s2, 0) in
    finalize_and_record(s3, 52, 1);

fn load_v13(s: ints) -> ints =
    let b0 = ints_set(s, 300, 108) in
    let b1 = ints_set(b0, 301, 111) in
    let b2 = ints_set(b1, 302, 103) in
    let b3 = ints_set(b2, 303, 95) in
    let b4 = ints_set(b3, 304, 102) in
    let b5 = ints_set(b4, 305, 111) in
    let b6 = ints_set(b5, 306, 114) in
    let b7 = ints_set(b6, 307, 109) in
    let b8 = ints_set(b7, 308, 97) in
    let b9 = ints_set(b8, 309, 116) in
    let b10 = ints_set(b9, 310, 58) in
    let b11 = ints_set(b10, 311, 32) in
    let b12 = ints_set(b11, 312, 106) in
    let b13 = ints_set(b12, 313, 115) in
    let b14 = ints_set(b13, 314, 111) in
    let b15 = ints_set(b14, 315, 110) in
    ints_set(b15, 316, 10);
fn run_v13(s: ints) -> ints =
    let s1 = reset_parser(s) in
    let s2 = load_v13(s1) in
    let s3 = iterate(step_char, 17, s2, 0) in
    finalize_and_record(s3, 53, 1);

fn load_v14(s: ints) -> ints =
    let b0 = ints_set(s, 300, 109) in
    let b1 = ints_set(b0, 301, 101) in
    let b2 = ints_set(b1, 302, 116) in
    let b3 = ints_set(b2, 303, 114) in
    let b4 = ints_set(b3, 304, 105) in
    let b5 = ints_set(b4, 305, 99) in
    let b6 = ints_set(b5, 306, 115) in
    let b7 = ints_set(b6, 307, 95) in
    let b8 = ints_set(b7, 308, 97) in
    let b9 = ints_set(b8, 309, 100) in
    let b10 = ints_set(b9, 310, 100) in
    let b11 = ints_set(b10, 311, 114) in
    let b12 = ints_set(b11, 312, 58) in
    let b13 = ints_set(b12, 313, 32) in
    let b14 = ints_set(b13, 314, 58) in
    let b15 = ints_set(b14, 315, 57) in
    let b16 = ints_set(b15, 316, 49) in
    let b17 = ints_set(b16, 317, 53) in
    let b18 = ints_set(b17, 318, 51) in
    let b19 = ints_set(b18, 319, 13) in
    let b20 = ints_set(b19, 320, 10) in
    let b21 = ints_set(b20, 321, 108) in
    let b22 = ints_set(b21, 322, 111) in
    let b23 = ints_set(b22, 323, 103) in
    let b24 = ints_set(b23, 324, 95) in
    let b25 = ints_set(b24, 325, 108) in
    let b26 = ints_set(b25, 326, 101) in
    let b27 = ints_set(b26, 327, 118) in
    let b28 = ints_set(b27, 328, 101) in
    let b29 = ints_set(b28, 329, 108) in
    let b30 = ints_set(b29, 330, 58) in
    let b31 = ints_set(b30, 331, 32) in
    let b32 = ints_set(b31, 332, 119) in
    let b33 = ints_set(b32, 333, 97) in
    let b34 = ints_set(b33, 334, 114) in
    let b35 = ints_set(b34, 335, 110) in
    let b36 = ints_set(b35, 336, 13) in
    ints_set(b36, 337, 10);
fn run_v14(s: ints) -> ints =
    let s1 = reset_parser(s) in
    let s2 = load_v14(s1) in
    let s3 = iterate(step_char, 38, s2, 0) in
    finalize_and_record(s3, 54, 1);

fn load_v15(s: ints) -> ints =
    let b0 = ints_set(s, 300, 35) in
    let b1 = ints_set(b0, 301, 32) in
    let b2 = ints_set(b1, 302, 104) in
    let b3 = ints_set(b2, 303, 101) in
    let b4 = ints_set(b3, 304, 97) in
    let b5 = ints_set(b4, 305, 100) in
    let b6 = ints_set(b5, 306, 101) in
    let b7 = ints_set(b6, 307, 114) in
    let b8 = ints_set(b7, 308, 10) in
    let b9 = ints_set(b8, 309, 109) in
    let b10 = ints_set(b9, 310, 101) in
    let b11 = ints_set(b10, 311, 116) in
    let b12 = ints_set(b11, 312, 114) in
    let b13 = ints_set(b12, 313, 105) in
    let b14 = ints_set(b13, 314, 99) in
    let b15 = ints_set(b14, 315, 115) in
    let b16 = ints_set(b15, 316, 95) in
    let b17 = ints_set(b16, 317, 112) in
    let b18 = ints_set(b17, 318, 97) in
    let b19 = ints_set(b18, 319, 116) in
    let b20 = ints_set(b19, 320, 104) in
    let b21 = ints_set(b20, 321, 58) in
    let b22 = ints_set(b21, 322, 32) in
    let b23 = ints_set(b22, 323, 47) in
    let b24 = ints_set(b23, 324, 109) in
    let b25 = ints_set(b24, 325, 101) in
    let b26 = ints_set(b25, 326, 116) in
    let b27 = ints_set(b26, 327, 114) in
    let b28 = ints_set(b27, 328, 105) in
    let b29 = ints_set(b28, 329, 99) in
    let b30 = ints_set(b29, 330, 115) in
    let b31 = ints_set(b30, 331, 10) in
    let b32 = ints_set(b31, 332, 35) in
    let b33 = ints_set(b32, 333, 32) in
    let b34 = ints_set(b33, 334, 102) in
    let b35 = ints_set(b34, 335, 111) in
    let b36 = ints_set(b35, 336, 111) in
    let b37 = ints_set(b36, 337, 116) in
    let b38 = ints_set(b37, 338, 101) in
    let b39 = ints_set(b38, 339, 114) in
    ints_set(b39, 340, 10);
fn run_v15(s: ints) -> ints =
    let s1 = reset_parser(s) in
    let s2 = load_v15(s1) in
    let s3 = iterate(step_char, 41, s2, 0) in
    finalize_and_record(s3, 55, 1);

fn load_v16(s: ints) -> ints =
    let b0 = ints_set(s, 300, 108) in
    let b1 = ints_set(b0, 301, 97) in
    let b2 = ints_set(b1, 302, 98) in
    let b3 = ints_set(b2, 303, 101) in
    let b4 = ints_set(b3, 304, 108) in
    let b5 = ints_set(b4, 305, 115) in
    let b6 = ints_set(b5, 306, 58) in
    ints_set(b6, 307, 10);
fn run_v16(s: ints) -> ints =
    let s1 = reset_parser(s) in
    let s2 = load_v16(s1) in
    let s3 = iterate(step_char, 8, s2, 0) in
    finalize_and_record(s3, 56, 1);

fn load_v17(s: ints) -> ints =
    let b0 = ints_set(s, 300, 116) in
    let b1 = ints_set(b0, 301, 105) in
    let b2 = ints_set(b1, 302, 109) in
    let b3 = ints_set(b2, 303, 101) in
    let b4 = ints_set(b3, 304, 111) in
    let b5 = ints_set(b4, 305, 117) in
    let b6 = ints_set(b5, 306, 116) in
    let b7 = ints_set(b6, 307, 58) in
    let b8 = ints_set(b7, 308, 32) in
    let b9 = ints_set(b8, 309, 35) in
    let b10 = ints_set(b9, 310, 32) in
    let b11 = ints_set(b10, 311, 100) in
    let b12 = ints_set(b11, 312, 101) in
    let b13 = ints_set(b12, 313, 102) in
    let b14 = ints_set(b13, 314, 97) in
    let b15 = ints_set(b14, 315, 117) in
    let b16 = ints_set(b15, 316, 108) in
    let b17 = ints_set(b16, 317, 116) in
    ints_set(b17, 318, 10);
fn run_v17(s: ints) -> ints =
    let s1 = reset_parser(s) in
    let s2 = load_v17(s1) in
    let s3 = iterate(step_char, 19, s2, 0) in
    finalize_and_record(s3, 57, 1);

fn load_v18(s: ints) -> ints =
    let b0 = ints_set(s, 300, 108) in
    let b1 = ints_set(b0, 301, 111) in
    let b2 = ints_set(b1, 302, 103) in
    let b3 = ints_set(b2, 303, 95) in
    let b4 = ints_set(b3, 304, 102) in
    let b5 = ints_set(b4, 305, 111) in
    let b6 = ints_set(b5, 306, 114) in
    let b7 = ints_set(b6, 307, 109) in
    let b8 = ints_set(b7, 308, 97) in
    let b9 = ints_set(b8, 309, 116) in
    let b10 = ints_set(b9, 310, 58) in
    let b11 = ints_set(b10, 311, 32) in
    let b12 = ints_set(b11, 312, 108) in
    let b13 = ints_set(b12, 313, 111) in
    let b14 = ints_set(b13, 314, 103) in
    let b15 = ints_set(b14, 315, 102) in
    let b16 = ints_set(b15, 316, 109) in
    ints_set(b16, 317, 116);
fn run_v18(s: ints) -> ints =
    let s1 = reset_parser(s) in
    let s2 = load_v18(s1) in
    let s3 = iterate(step_char, 18, s2, 0) in
    finalize_and_record(s3, 58, 1);

fn load_v19(s: ints) -> ints =
    let b0 = ints_set(s, 300, 116) in
    let b1 = ints_set(b0, 301, 108) in
    let b2 = ints_set(b1, 302, 115) in
    let b3 = ints_set(b2, 303, 95) in
    let b4 = ints_set(b3, 304, 99) in
    let b5 = ints_set(b4, 305, 111) in
    let b6 = ints_set(b5, 306, 110) in
    let b7 = ints_set(b6, 307, 102) in
    let b8 = ints_set(b7, 308, 105) in
    let b9 = ints_set(b8, 309, 103) in
    let b10 = ints_set(b9, 310, 58) in
    let b11 = ints_set(b10, 311, 10) in
    let b12 = ints_set(b11, 312, 32) in
    let b13 = ints_set(b12, 313, 32) in
    let b14 = ints_set(b13, 314, 99) in
    let b15 = ints_set(b14, 315, 97) in
    let b16 = ints_set(b15, 316, 95) in
    let b17 = ints_set(b16, 317, 102) in
    let b18 = ints_set(b17, 318, 105) in
    let b19 = ints_set(b18, 319, 108) in
    let b20 = ints_set(b19, 320, 101) in
    let b21 = ints_set(b20, 321, 58) in
    let b22 = ints_set(b21, 322, 32) in
    let b23 = ints_set(b22, 323, 47) in
    let b24 = ints_set(b23, 324, 101) in
    let b25 = ints_set(b24, 325, 116) in
    let b26 = ints_set(b25, 326, 99) in
    let b27 = ints_set(b26, 327, 47) in
    let b28 = ints_set(b27, 328, 115) in
    let b29 = ints_set(b28, 329, 115) in
    let b30 = ints_set(b29, 330, 108) in
    let b31 = ints_set(b30, 331, 47) in
    let b32 = ints_set(b31, 332, 99) in
    let b33 = ints_set(b32, 333, 97) in
    let b34 = ints_set(b33, 334, 46) in
    let b35 = ints_set(b34, 335, 112) in
    let b36 = ints_set(b35, 336, 101) in
    let b37 = ints_set(b36, 337, 109) in
    let b38 = ints_set(b37, 338, 10) in
    let b39 = ints_set(b38, 339, 32) in
    let b40 = ints_set(b39, 340, 32) in
    let b41 = ints_set(b40, 341, 105) in
    let b42 = ints_set(b41, 342, 110) in
    let b43 = ints_set(b42, 343, 115) in
    let b44 = ints_set(b43, 344, 101) in
    let b45 = ints_set(b44, 345, 99) in
    let b46 = ints_set(b45, 346, 117) in
    let b47 = ints_set(b46, 347, 114) in
    let b48 = ints_set(b47, 348, 101) in
    let b49 = ints_set(b48, 349, 58) in
    let b50 = ints_set(b49, 350, 32) in
    let b51 = ints_set(b50, 351, 102) in
    let b52 = ints_set(b51, 352, 97) in
    let b53 = ints_set(b52, 353, 108) in
    let b54 = ints_set(b53, 354, 115) in
    let b55 = ints_set(b54, 355, 101) in
    ints_set(b55, 356, 10);
fn run_v19(s: ints) -> ints =
    let s1 = reset_parser(s) in
    let s2 = load_v19(s1) in
    let s3 = iterate(step_char, 57, s2, 0) in
    finalize_and_record(s3, 59, 1);

fn load_v20(s: ints) -> ints =
    let b0 = ints_set(s, 300, 10) in
    let b1 = ints_set(b0, 301, 10) in
    let b2 = ints_set(b1, 302, 109) in
    let b3 = ints_set(b2, 303, 101) in
    let b4 = ints_set(b3, 304, 116) in
    let b5 = ints_set(b4, 305, 114) in
    let b6 = ints_set(b5, 306, 105) in
    let b7 = ints_set(b6, 307, 99) in
    let b8 = ints_set(b7, 308, 115) in
    let b9 = ints_set(b8, 309, 95) in
    let b10 = ints_set(b9, 310, 97) in
    let b11 = ints_set(b10, 311, 100) in
    let b12 = ints_set(b11, 312, 100) in
    let b13 = ints_set(b12, 313, 114) in
    let b14 = ints_set(b13, 314, 58) in
    let b15 = ints_set(b14, 315, 32) in
    let b16 = ints_set(b15, 316, 58) in
    let b17 = ints_set(b16, 317, 57) in
    let b18 = ints_set(b17, 318, 49) in
    let b19 = ints_set(b18, 319, 53) in
    let b20 = ints_set(b19, 320, 51) in
    let b21 = ints_set(b20, 321, 10) in
    let b22 = ints_set(b21, 322, 10) in
    let b23 = ints_set(b22, 323, 108) in
    let b24 = ints_set(b23, 324, 111) in
    let b25 = ints_set(b24, 325, 103) in
    let b26 = ints_set(b25, 326, 95) in
    let b27 = ints_set(b26, 327, 108) in
    let b28 = ints_set(b27, 328, 101) in
    let b29 = ints_set(b28, 329, 118) in
    let b30 = ints_set(b29, 330, 101) in
    let b31 = ints_set(b30, 331, 108) in
    let b32 = ints_set(b31, 332, 58) in
    let b33 = ints_set(b32, 333, 32) in
    let b34 = ints_set(b33, 334, 100) in
    let b35 = ints_set(b34, 335, 101) in
    let b36 = ints_set(b35, 336, 98) in
    let b37 = ints_set(b36, 337, 117) in
    let b38 = ints_set(b37, 338, 103) in
    let b39 = ints_set(b38, 339, 10) in
    ints_set(b39, 340, 10);
fn run_v20(s: ints) -> ints =
    let s1 = reset_parser(s) in
    let s2 = load_v20(s1) in
    let s3 = iterate(step_char, 41, s2, 0) in
    finalize_and_record(s3, 60, 1);

fn load_v21(s: ints) -> ints =
    let b0 = ints_set(s, 300, 109) in
    let b1 = ints_set(b0, 301, 101) in
    let b2 = ints_set(b1, 302, 116) in
    let b3 = ints_set(b2, 303, 114) in
    let b4 = ints_set(b3, 304, 105) in
    let b5 = ints_set(b4, 305, 99) in
    let b6 = ints_set(b5, 306, 115) in
    let b7 = ints_set(b6, 307, 95) in
    let b8 = ints_set(b7, 308, 97) in
    let b9 = ints_set(b8, 309, 100) in
    let b10 = ints_set(b9, 310, 100) in
    let b11 = ints_set(b10, 311, 114) in
    let b12 = ints_set(b11, 312, 58) in
    let b13 = ints_set(b12, 313, 32) in
    let b14 = ints_set(b13, 314, 58) in
    let b15 = ints_set(b14, 315, 57) in
    let b16 = ints_set(b15, 316, 49) in
    let b17 = ints_set(b16, 317, 53) in
    let b18 = ints_set(b17, 318, 51) in
    let b19 = ints_set(b18, 319, 10) in
    let b20 = ints_set(b19, 320, 109) in
    let b21 = ints_set(b20, 321, 101) in
    let b22 = ints_set(b21, 322, 116) in
    let b23 = ints_set(b22, 323, 114) in
    let b24 = ints_set(b23, 324, 105) in
    let b25 = ints_set(b24, 325, 99) in
    let b26 = ints_set(b25, 326, 115) in
    let b27 = ints_set(b26, 327, 95) in
    let b28 = ints_set(b27, 328, 112) in
    let b29 = ints_set(b28, 329, 97) in
    let b30 = ints_set(b29, 330, 116) in
    let b31 = ints_set(b30, 331, 104) in
    let b32 = ints_set(b31, 332, 58) in
    let b33 = ints_set(b32, 333, 32) in
    let b34 = ints_set(b33, 334, 47) in
    let b35 = ints_set(b34, 335, 109) in
    let b36 = ints_set(b35, 336, 101) in
    let b37 = ints_set(b36, 337, 116) in
    let b38 = ints_set(b37, 338, 114) in
    let b39 = ints_set(b38, 339, 105) in
    let b40 = ints_set(b39, 340, 99) in
    let b41 = ints_set(b40, 341, 115) in
    let b42 = ints_set(b41, 342, 10) in
    let b43 = ints_set(b42, 343, 99) in
    let b44 = ints_set(b43, 344, 111) in
    let b45 = ints_set(b44, 345, 114) in
    let b46 = ints_set(b45, 346, 101) in
    let b47 = ints_set(b46, 347, 100) in
    let b48 = ints_set(b47, 348, 110) in
    let b49 = ints_set(b48, 349, 115) in
    let b50 = ints_set(b49, 350, 95) in
    let b51 = ints_set(b50, 351, 117) in
    let b52 = ints_set(b51, 352, 114) in
    let b53 = ints_set(b52, 353, 108) in
    let b54 = ints_set(b53, 354, 58) in
    let b55 = ints_set(b54, 355, 32) in
    let b56 = ints_set(b55, 356, 104) in
    let b57 = ints_set(b56, 357, 116) in
    let b58 = ints_set(b57, 358, 116) in
    let b59 = ints_set(b58, 359, 112) in
    let b60 = ints_set(b59, 360, 58) in
    let b61 = ints_set(b60, 361, 47) in
    let b62 = ints_set(b61, 362, 47) in
    let b63 = ints_set(b62, 363, 49) in
    let b64 = ints_set(b63, 364, 50) in
    let b65 = ints_set(b64, 365, 55) in
    let b66 = ints_set(b65, 366, 46) in
    let b67 = ints_set(b66, 367, 48) in
    let b68 = ints_set(b67, 368, 46) in
    let b69 = ints_set(b68, 369, 48) in
    let b70 = ints_set(b69, 370, 46) in
    let b71 = ints_set(b70, 371, 49) in
    let b72 = ints_set(b71, 372, 58) in
    let b73 = ints_set(b72, 373, 57) in
    let b74 = ints_set(b73, 374, 49) in
    let b75 = ints_set(b74, 375, 53) in
    let b76 = ints_set(b75, 376, 51) in
    let b77 = ints_set(b76, 377, 10) in
    let b78 = ints_set(b77, 378, 116) in
    let b79 = ints_set(b78, 379, 105) in
    let b80 = ints_set(b79, 380, 109) in
    let b81 = ints_set(b80, 381, 101) in
    let b82 = ints_set(b81, 382, 111) in
    let b83 = ints_set(b82, 383, 117) in
    let b84 = ints_set(b83, 384, 116) in
    let b85 = ints_set(b84, 385, 58) in
    let b86 = ints_set(b85, 386, 32) in
    let b87 = ints_set(b86, 387, 53) in
    let b88 = ints_set(b87, 388, 115) in
    let b89 = ints_set(b88, 389, 10) in
    let b90 = ints_set(b89, 390, 115) in
    let b91 = ints_set(b90, 391, 99) in
    let b92 = ints_set(b91, 392, 114) in
    let b93 = ints_set(b92, 393, 97) in
    let b94 = ints_set(b93, 394, 112) in
    let b95 = ints_set(b94, 395, 101) in
    let b96 = ints_set(b95, 396, 95) in
    let b97 = ints_set(b96, 397, 105) in
    let b98 = ints_set(b97, 398, 110) in
    let b99 = ints_set(b98, 399, 116) in
    let b100 = ints_set(b99, 400, 101) in
    let b101 = ints_set(b100, 401, 114) in
    let b102 = ints_set(b101, 402, 118) in
    let b103 = ints_set(b102, 403, 97) in
    let b104 = ints_set(b103, 404, 108) in
    let b105 = ints_set(b104, 405, 58) in
    let b106 = ints_set(b105, 406, 32) in
    let b107 = ints_set(b106, 407, 51) in
    let b108 = ints_set(b107, 408, 48) in
    let b109 = ints_set(b108, 409, 115) in
    let b110 = ints_set(b109, 410, 10) in
    let b111 = ints_set(b110, 411, 116) in
    let b112 = ints_set(b111, 412, 108) in
    let b113 = ints_set(b112, 413, 115) in
    let b114 = ints_set(b113, 414, 95) in
    let b115 = ints_set(b114, 415, 99) in
    let b116 = ints_set(b115, 416, 111) in
    let b117 = ints_set(b116, 417, 110) in
    let b118 = ints_set(b117, 418, 102) in
    let b119 = ints_set(b118, 419, 105) in
    let b120 = ints_set(b119, 420, 103) in
    let b121 = ints_set(b120, 421, 58) in
    let b122 = ints_set(b121, 422, 32) in
    let b123 = ints_set(b122, 423, 115) in
    let b124 = ints_set(b123, 424, 116) in
    let b125 = ints_set(b124, 425, 114) in
    let b126 = ints_set(b125, 426, 105) in
    let b127 = ints_set(b126, 427, 99) in
    let b128 = ints_set(b127, 428, 116) in
    let b129 = ints_set(b128, 429, 10) in
    let b130 = ints_set(b129, 430, 101) in
    let b131 = ints_set(b130, 431, 110) in
    let b132 = ints_set(b131, 432, 97) in
    let b133 = ints_set(b132, 433, 98) in
    let b134 = ints_set(b133, 434, 108) in
    let b135 = ints_set(b134, 435, 101) in
    let b136 = ints_set(b135, 436, 95) in
    let b137 = ints_set(b136, 437, 99) in
    let b138 = ints_set(b137, 438, 97) in
    let b139 = ints_set(b138, 439, 99) in
    let b140 = ints_set(b139, 440, 104) in
    let b141 = ints_set(b140, 441, 101) in
    let b142 = ints_set(b141, 442, 95) in
    let b143 = ints_set(b142, 443, 115) in
    let b144 = ints_set(b143, 444, 116) in
    let b145 = ints_set(b144, 445, 97) in
    let b146 = ints_set(b145, 446, 116) in
    let b147 = ints_set(b146, 447, 115) in
    let b148 = ints_set(b147, 448, 58) in
    let b149 = ints_set(b148, 449, 32) in
    let b150 = ints_set(b149, 450, 116) in
    let b151 = ints_set(b150, 451, 114) in
    let b152 = ints_set(b151, 452, 117) in
    let b153 = ints_set(b152, 453, 101) in
    let b154 = ints_set(b153, 454, 10) in
    let b155 = ints_set(b154, 455, 101) in
    let b156 = ints_set(b155, 456, 110) in
    let b157 = ints_set(b156, 457, 97) in
    let b158 = ints_set(b157, 458, 98) in
    let b159 = ints_set(b158, 459, 108) in
    let b160 = ints_set(b159, 460, 101) in
    let b161 = ints_set(b160, 461, 95) in
    let b162 = ints_set(b161, 462, 100) in
    let b163 = ints_set(b162, 463, 110) in
    let b164 = ints_set(b163, 464, 115) in
    let b165 = ints_set(b164, 465, 115) in
    let b166 = ints_set(b165, 466, 101) in
    let b167 = ints_set(b166, 467, 99) in
    let b168 = ints_set(b167, 468, 95) in
    let b169 = ints_set(b168, 469, 115) in
    let b170 = ints_set(b169, 470, 116) in
    let b171 = ints_set(b170, 471, 97) in
    let b172 = ints_set(b171, 472, 116) in
    let b173 = ints_set(b172, 473, 115) in
    let b174 = ints_set(b173, 474, 58) in
    let b175 = ints_set(b174, 475, 32) in
    let b176 = ints_set(b175, 476, 116) in
    let b177 = ints_set(b176, 477, 114) in
    let b178 = ints_set(b177, 478, 117) in
    let b179 = ints_set(b178, 479, 101) in
    let b180 = ints_set(b179, 480, 10) in
    let b181 = ints_set(b180, 481, 101) in
    let b182 = ints_set(b181, 482, 110) in
    let b183 = ints_set(b182, 483, 97) in
    let b184 = ints_set(b183, 484, 98) in
    let b185 = ints_set(b184, 485, 108) in
    let b186 = ints_set(b185, 486, 101) in
    let b187 = ints_set(b186, 487, 95) in
    let b188 = ints_set(b187, 488, 102) in
    let b189 = ints_set(b188, 489, 111) in
    let b190 = ints_set(b189, 490, 114) in
    let b191 = ints_set(b190, 491, 119) in
    let b192 = ints_set(b191, 492, 97) in
    let b193 = ints_set(b192, 493, 114) in
    let b194 = ints_set(b193, 494, 100) in
    let b195 = ints_set(b194, 495, 95) in
    let b196 = ints_set(b195, 496, 115) in
    let b197 = ints_set(b196, 497, 116) in
    let b198 = ints_set(b197, 498, 97) in
    let b199 = ints_set(b198, 499, 116) in
    let b200 = ints_set(b199, 500, 115) in
    let b201 = ints_set(b200, 501, 58) in
    let b202 = ints_set(b201, 502, 32) in
    let b203 = ints_set(b202, 503, 102) in
    let b204 = ints_set(b203, 504, 97) in
    let b205 = ints_set(b204, 505, 108) in
    let b206 = ints_set(b205, 506, 115) in
    let b207 = ints_set(b206, 507, 101) in
    let b208 = ints_set(b207, 508, 10) in
    let b209 = ints_set(b208, 509, 108) in
    let b210 = ints_set(b209, 510, 97) in
    let b211 = ints_set(b210, 511, 98) in
    let b212 = ints_set(b211, 512, 101) in
    let b213 = ints_set(b212, 513, 108) in
    let b214 = ints_set(b213, 514, 115) in
    let b215 = ints_set(b214, 515, 58) in
    let b216 = ints_set(b215, 516, 32) in
    let b217 = ints_set(b216, 517, 99) in
    let b218 = ints_set(b217, 518, 108) in
    let b219 = ints_set(b218, 519, 117) in
    let b220 = ints_set(b219, 520, 115) in
    let b221 = ints_set(b220, 521, 116) in
    let b222 = ints_set(b221, 522, 101) in
    let b223 = ints_set(b222, 523, 114) in
    let b224 = ints_set(b223, 524, 61) in
    let b225 = ints_set(b224, 525, 101) in
    let b226 = ints_set(b225, 526, 117) in
    let b227 = ints_set(b226, 527, 49) in
    let b228 = ints_set(b227, 528, 10) in
    let b229 = ints_set(b228, 529, 108) in
    let b230 = ints_set(b229, 530, 111) in
    let b231 = ints_set(b230, 531, 103) in
    let b232 = ints_set(b231, 532, 95) in
    let b233 = ints_set(b232, 533, 108) in
    let b234 = ints_set(b233, 534, 101) in
    let b235 = ints_set(b234, 535, 118) in
    let b236 = ints_set(b235, 536, 101) in
    let b237 = ints_set(b236, 537, 108) in
    let b238 = ints_set(b237, 538, 58) in
    let b239 = ints_set(b238, 539, 32) in
    let b240 = ints_set(b239, 540, 105) in
    let b241 = ints_set(b240, 541, 110) in
    let b242 = ints_set(b241, 542, 102) in
    let b243 = ints_set(b242, 543, 111) in
    let b244 = ints_set(b243, 544, 10) in
    let b245 = ints_set(b244, 545, 108) in
    let b246 = ints_set(b245, 546, 111) in
    let b247 = ints_set(b246, 547, 103) in
    let b248 = ints_set(b247, 548, 95) in
    let b249 = ints_set(b248, 549, 102) in
    let b250 = ints_set(b249, 550, 111) in
    let b251 = ints_set(b250, 551, 114) in
    let b252 = ints_set(b251, 552, 109) in
    let b253 = ints_set(b252, 553, 97) in
    let b254 = ints_set(b253, 554, 116) in
    let b255 = ints_set(b254, 555, 58) in
    let b256 = ints_set(b255, 556, 32) in
    let b257 = ints_set(b256, 557, 106) in
    let b258 = ints_set(b257, 558, 115) in
    let b259 = ints_set(b258, 559, 111) in
    let b260 = ints_set(b259, 560, 110) in
    ints_set(b260, 561, 10);
fn run_v21(s: ints) -> ints =
    let s1 = reset_parser(s) in
    let s2 = load_v21(s1) in
    let s3 = iterate(step_char, 262, s2, 0) in
    finalize_and_record(s3, 61, 1);

fn load_v22(s: ints) -> ints =
    let b0 = ints_set(s, 300, 35) in
    let b1 = ints_set(b0, 301, 32) in
    let b2 = ints_set(b1, 302, 102) in
    let b3 = ints_set(b2, 303, 117) in
    let b4 = ints_set(b3, 304, 108) in
    let b5 = ints_set(b4, 305, 108) in
    let b6 = ints_set(b5, 306, 32) in
    let b7 = ints_set(b6, 307, 67) in
    let b8 = ints_set(b7, 308, 82) in
    let b9 = ints_set(b8, 309, 76) in
    let b10 = ints_set(b9, 310, 70) in
    let b11 = ints_set(b10, 311, 13) in
    let b12 = ints_set(b11, 312, 10) in
    let b13 = ints_set(b12, 313, 109) in
    let b14 = ints_set(b13, 314, 101) in
    let b15 = ints_set(b14, 315, 116) in
    let b16 = ints_set(b15, 316, 114) in
    let b17 = ints_set(b16, 317, 105) in
    let b18 = ints_set(b17, 318, 99) in
    let b19 = ints_set(b18, 319, 115) in
    let b20 = ints_set(b19, 320, 95) in
    let b21 = ints_set(b20, 321, 97) in
    let b22 = ints_set(b21, 322, 100) in
    let b23 = ints_set(b22, 323, 100) in
    let b24 = ints_set(b23, 324, 114) in
    let b25 = ints_set(b24, 325, 58) in
    let b26 = ints_set(b25, 326, 32) in
    let b27 = ints_set(b26, 327, 58) in
    let b28 = ints_set(b27, 328, 57) in
    let b29 = ints_set(b28, 329, 49) in
    let b30 = ints_set(b29, 330, 53) in
    let b31 = ints_set(b30, 331, 51) in
    let b32 = ints_set(b31, 332, 13) in
    let b33 = ints_set(b32, 333, 10) in
    let b34 = ints_set(b33, 334, 109) in
    let b35 = ints_set(b34, 335, 101) in
    let b36 = ints_set(b35, 336, 116) in
    let b37 = ints_set(b36, 337, 114) in
    let b38 = ints_set(b37, 338, 105) in
    let b39 = ints_set(b38, 339, 99) in
    let b40 = ints_set(b39, 340, 115) in
    let b41 = ints_set(b40, 341, 95) in
    let b42 = ints_set(b41, 342, 112) in
    let b43 = ints_set(b42, 343, 97) in
    let b44 = ints_set(b43, 344, 116) in
    let b45 = ints_set(b44, 345, 104) in
    let b46 = ints_set(b45, 346, 58) in
    let b47 = ints_set(b46, 347, 32) in
    let b48 = ints_set(b47, 348, 47) in
    let b49 = ints_set(b48, 349, 109) in
    let b50 = ints_set(b49, 350, 13) in
    let b51 = ints_set(b50, 351, 10) in
    let b52 = ints_set(b51, 352, 99) in
    let b53 = ints_set(b52, 353, 111) in
    let b54 = ints_set(b53, 354, 114) in
    let b55 = ints_set(b54, 355, 101) in
    let b56 = ints_set(b55, 356, 100) in
    let b57 = ints_set(b56, 357, 110) in
    let b58 = ints_set(b57, 358, 115) in
    let b59 = ints_set(b58, 359, 95) in
    let b60 = ints_set(b59, 360, 117) in
    let b61 = ints_set(b60, 361, 114) in
    let b62 = ints_set(b61, 362, 108) in
    let b63 = ints_set(b62, 363, 58) in
    let b64 = ints_set(b63, 364, 32) in
    let b65 = ints_set(b64, 365, 104) in
    let b66 = ints_set(b65, 366, 116) in
    let b67 = ints_set(b66, 367, 116) in
    let b68 = ints_set(b67, 368, 112) in
    let b69 = ints_set(b68, 369, 58) in
    let b70 = ints_set(b69, 370, 47) in
    let b71 = ints_set(b70, 371, 47) in
    let b72 = ints_set(b71, 372, 108) in
    let b73 = ints_set(b72, 373, 111) in
    let b74 = ints_set(b73, 374, 99) in
    let b75 = ints_set(b74, 375, 97) in
    let b76 = ints_set(b75, 376, 108) in
    let b77 = ints_set(b76, 377, 104) in
    let b78 = ints_set(b77, 378, 111) in
    let b79 = ints_set(b78, 379, 115) in
    let b80 = ints_set(b79, 380, 116) in
    let b81 = ints_set(b80, 381, 58) in
    let b82 = ints_set(b81, 382, 57) in
    let b83 = ints_set(b82, 383, 49) in
    let b84 = ints_set(b83, 384, 53) in
    let b85 = ints_set(b84, 385, 51) in
    let b86 = ints_set(b85, 386, 13) in
    let b87 = ints_set(b86, 387, 10) in
    let b88 = ints_set(b87, 388, 116) in
    let b89 = ints_set(b88, 389, 105) in
    let b90 = ints_set(b89, 390, 109) in
    let b91 = ints_set(b90, 391, 101) in
    let b92 = ints_set(b91, 392, 111) in
    let b93 = ints_set(b92, 393, 117) in
    let b94 = ints_set(b93, 394, 116) in
    let b95 = ints_set(b94, 395, 58) in
    let b96 = ints_set(b95, 396, 32) in
    let b97 = ints_set(b96, 397, 51) in
    let b98 = ints_set(b97, 398, 115) in
    let b99 = ints_set(b98, 399, 13) in
    let b100 = ints_set(b99, 400, 10) in
    let b101 = ints_set(b100, 401, 115) in
    let b102 = ints_set(b101, 402, 99) in
    let b103 = ints_set(b102, 403, 114) in
    let b104 = ints_set(b103, 404, 97) in
    let b105 = ints_set(b104, 405, 112) in
    let b106 = ints_set(b105, 406, 101) in
    let b107 = ints_set(b106, 407, 95) in
    let b108 = ints_set(b107, 408, 105) in
    let b109 = ints_set(b108, 409, 110) in
    let b110 = ints_set(b109, 410, 116) in
    let b111 = ints_set(b110, 411, 101) in
    let b112 = ints_set(b111, 412, 114) in
    let b113 = ints_set(b112, 413, 118) in
    let b114 = ints_set(b113, 414, 97) in
    let b115 = ints_set(b114, 415, 108) in
    let b116 = ints_set(b115, 416, 58) in
    let b117 = ints_set(b116, 417, 32) in
    let b118 = ints_set(b117, 418, 49) in
    let b119 = ints_set(b118, 419, 53) in
    let b120 = ints_set(b119, 420, 115) in
    let b121 = ints_set(b120, 421, 13) in
    let b122 = ints_set(b121, 422, 10) in
    let b123 = ints_set(b122, 423, 116) in
    let b124 = ints_set(b123, 424, 108) in
    let b125 = ints_set(b124, 425, 115) in
    let b126 = ints_set(b125, 426, 95) in
    let b127 = ints_set(b126, 427, 99) in
    let b128 = ints_set(b127, 428, 111) in
    let b129 = ints_set(b128, 429, 110) in
    let b130 = ints_set(b129, 430, 102) in
    let b131 = ints_set(b130, 431, 105) in
    let b132 = ints_set(b131, 432, 103) in
    let b133 = ints_set(b132, 433, 58) in
    let b134 = ints_set(b133, 434, 32) in
    let b135 = ints_set(b134, 435, 110) in
    let b136 = ints_set(b135, 436, 111) in
    let b137 = ints_set(b136, 437, 110) in
    let b138 = ints_set(b137, 438, 101) in
    let b139 = ints_set(b138, 439, 13) in
    let b140 = ints_set(b139, 440, 10) in
    let b141 = ints_set(b140, 441, 101) in
    let b142 = ints_set(b141, 442, 110) in
    let b143 = ints_set(b142, 443, 97) in
    let b144 = ints_set(b143, 444, 98) in
    let b145 = ints_set(b144, 445, 108) in
    let b146 = ints_set(b145, 446, 101) in
    let b147 = ints_set(b146, 447, 95) in
    let b148 = ints_set(b147, 448, 99) in
    let b149 = ints_set(b148, 449, 97) in
    let b150 = ints_set(b149, 450, 99) in
    let b151 = ints_set(b150, 451, 104) in
    let b152 = ints_set(b151, 452, 101) in
    let b153 = ints_set(b152, 453, 95) in
    let b154 = ints_set(b153, 454, 115) in
    let b155 = ints_set(b154, 455, 116) in
    let b156 = ints_set(b155, 456, 97) in
    let b157 = ints_set(b156, 457, 116) in
    let b158 = ints_set(b157, 458, 115) in
    let b159 = ints_set(b158, 459, 58) in
    let b160 = ints_set(b159, 460, 32) in
    let b161 = ints_set(b160, 461, 102) in
    let b162 = ints_set(b161, 462, 97) in
    let b163 = ints_set(b162, 463, 108) in
    let b164 = ints_set(b163, 464, 115) in
    let b165 = ints_set(b164, 465, 101) in
    let b166 = ints_set(b165, 466, 13) in
    let b167 = ints_set(b166, 467, 10) in
    let b168 = ints_set(b167, 468, 101) in
    let b169 = ints_set(b168, 469, 110) in
    let b170 = ints_set(b169, 470, 97) in
    let b171 = ints_set(b170, 471, 98) in
    let b172 = ints_set(b171, 472, 108) in
    let b173 = ints_set(b172, 473, 101) in
    let b174 = ints_set(b173, 474, 95) in
    let b175 = ints_set(b174, 475, 100) in
    let b176 = ints_set(b175, 476, 110) in
    let b177 = ints_set(b176, 477, 115) in
    let b178 = ints_set(b177, 478, 115) in
    let b179 = ints_set(b178, 479, 101) in
    let b180 = ints_set(b179, 480, 99) in
    let b181 = ints_set(b180, 481, 95) in
    let b182 = ints_set(b181, 482, 115) in
    let b183 = ints_set(b182, 483, 116) in
    let b184 = ints_set(b183, 484, 97) in
    let b185 = ints_set(b184, 485, 116) in
    let b186 = ints_set(b185, 486, 115) in
    let b187 = ints_set(b186, 487, 58) in
    let b188 = ints_set(b187, 488, 32) in
    let b189 = ints_set(b188, 489, 102) in
    let b190 = ints_set(b189, 490, 97) in
    let b191 = ints_set(b190, 491, 108) in
    let b192 = ints_set(b191, 492, 115) in
    let b193 = ints_set(b192, 493, 101) in
    let b194 = ints_set(b193, 494, 13) in
    let b195 = ints_set(b194, 495, 10) in
    let b196 = ints_set(b195, 496, 101) in
    let b197 = ints_set(b196, 497, 110) in
    let b198 = ints_set(b197, 498, 97) in
    let b199 = ints_set(b198, 499, 98) in
    let b200 = ints_set(b199, 500, 108) in
    let b201 = ints_set(b200, 501, 101) in
    let b202 = ints_set(b201, 502, 95) in
    let b203 = ints_set(b202, 503, 102) in
    let b204 = ints_set(b203, 504, 111) in
    let b205 = ints_set(b204, 505, 114) in
    let b206 = ints_set(b205, 506, 119) in
    let b207 = ints_set(b206, 507, 97) in
    let b208 = ints_set(b207, 508, 114) in
    let b209 = ints_set(b208, 509, 100) in
    let b210 = ints_set(b209, 510, 95) in
    let b211 = ints_set(b210, 511, 115) in
    let b212 = ints_set(b211, 512, 116) in
    let b213 = ints_set(b212, 513, 97) in
    let b214 = ints_set(b213, 514, 116) in
    let b215 = ints_set(b214, 515, 115) in
    let b216 = ints_set(b215, 516, 58) in
    let b217 = ints_set(b216, 517, 32) in
    let b218 = ints_set(b217, 518, 116) in
    let b219 = ints_set(b218, 519, 114) in
    let b220 = ints_set(b219, 520, 117) in
    let b221 = ints_set(b220, 521, 101) in
    let b222 = ints_set(b221, 522, 13) in
    let b223 = ints_set(b222, 523, 10) in
    let b224 = ints_set(b223, 524, 108) in
    let b225 = ints_set(b224, 525, 97) in
    let b226 = ints_set(b225, 526, 98) in
    let b227 = ints_set(b226, 527, 101) in
    let b228 = ints_set(b227, 528, 108) in
    let b229 = ints_set(b228, 529, 115) in
    let b230 = ints_set(b229, 530, 58) in
    let b231 = ints_set(b230, 531, 32) in
    let b232 = ints_set(b231, 532, 114) in
    let b233 = ints_set(b232, 533, 111) in
    let b234 = ints_set(b233, 534, 108) in
    let b235 = ints_set(b234, 535, 101) in
    let b236 = ints_set(b235, 536, 61) in
    let b237 = ints_set(b236, 537, 100) in
    let b238 = ints_set(b237, 538, 110) in
    let b239 = ints_set(b238, 539, 115) in
    let b240 = ints_set(b239, 540, 13) in
    let b241 = ints_set(b240, 541, 10) in
    let b242 = ints_set(b241, 542, 108) in
    let b243 = ints_set(b242, 543, 111) in
    let b244 = ints_set(b243, 544, 103) in
    let b245 = ints_set(b244, 545, 95) in
    let b246 = ints_set(b245, 546, 108) in
    let b247 = ints_set(b246, 547, 101) in
    let b248 = ints_set(b247, 548, 118) in
    let b249 = ints_set(b248, 549, 101) in
    let b250 = ints_set(b249, 550, 108) in
    let b251 = ints_set(b250, 551, 58) in
    let b252 = ints_set(b251, 552, 32) in
    let b253 = ints_set(b252, 553, 101) in
    let b254 = ints_set(b253, 554, 114) in
    let b255 = ints_set(b254, 555, 114) in
    let b256 = ints_set(b255, 556, 111) in
    let b257 = ints_set(b256, 557, 114) in
    let b258 = ints_set(b257, 558, 13) in
    let b259 = ints_set(b258, 559, 10) in
    let b260 = ints_set(b259, 560, 108) in
    let b261 = ints_set(b260, 561, 111) in
    let b262 = ints_set(b261, 562, 103) in
    let b263 = ints_set(b262, 563, 95) in
    let b264 = ints_set(b263, 564, 102) in
    let b265 = ints_set(b264, 565, 111) in
    let b266 = ints_set(b265, 566, 114) in
    let b267 = ints_set(b266, 567, 109) in
    let b268 = ints_set(b267, 568, 97) in
    let b269 = ints_set(b268, 569, 116) in
    let b270 = ints_set(b269, 570, 58) in
    let b271 = ints_set(b270, 571, 32) in
    let b272 = ints_set(b271, 572, 116) in
    let b273 = ints_set(b272, 573, 101) in
    let b274 = ints_set(b273, 574, 120) in
    let b275 = ints_set(b274, 575, 116) in
    let b276 = ints_set(b275, 576, 13) in
    ints_set(b276, 577, 10);
fn run_v22(s: ints) -> ints =
    let s1 = reset_parser(s) in
    let s2 = load_v22(s1) in
    let s3 = iterate(step_char, 278, s2, 0) in
    finalize_and_record(s3, 62, 1);

fn load_v23(s: ints) -> ints =
    let b0 = ints_set(s, 300, 117) in
    let b1 = ints_set(b0, 301, 110) in
    let b2 = ints_set(b1, 302, 107) in
    let b3 = ints_set(b2, 303, 110) in
    let b4 = ints_set(b3, 304, 111) in
    let b5 = ints_set(b4, 305, 119) in
    let b6 = ints_set(b5, 306, 110) in
    let b7 = ints_set(b6, 307, 95) in
    let b8 = ints_set(b7, 308, 107) in
    let b9 = ints_set(b8, 309, 101) in
    let b10 = ints_set(b9, 310, 121) in
    let b11 = ints_set(b10, 311, 58) in
    let b12 = ints_set(b11, 312, 32) in
    let b13 = ints_set(b12, 313, 49) in
    ints_set(b13, 314, 10);
fn run_v23(s: ints) -> ints =
    let s1 = reset_parser(s) in
    let s2 = load_v23(s1) in
    let s3 = iterate(step_char, 15, s2, 0) in
    finalize_and_record(s3, 63, 0);

fn load_v24(s: ints) -> ints =
    let b0 = ints_set(s, 300, 109) in
    let b1 = ints_set(b0, 301, 101) in
    let b2 = ints_set(b1, 302, 116) in
    let b3 = ints_set(b2, 303, 114) in
    let b4 = ints_set(b3, 304, 105) in
    let b5 = ints_set(b4, 305, 99) in
    let b6 = ints_set(b5, 306, 115) in
    let b7 = ints_set(b6, 307, 95) in
    let b8 = ints_set(b7, 308, 112) in
    let b9 = ints_set(b8, 309, 111) in
    let b10 = ints_set(b9, 310, 114) in
    let b11 = ints_set(b10, 311, 116) in
    let b12 = ints_set(b11, 312, 58) in
    let b13 = ints_set(b12, 313, 32) in
    let b14 = ints_set(b13, 314, 57) in
    let b15 = ints_set(b14, 315, 49) in
    let b16 = ints_set(b15, 316, 53) in
    let b17 = ints_set(b16, 317, 51) in
    ints_set(b17, 318, 10);
fn run_v24(s: ints) -> ints =
    let s1 = reset_parser(s) in
    let s2 = load_v24(s1) in
    let s3 = iterate(step_char, 19, s2, 0) in
    finalize_and_record(s3, 64, 0);

fn load_v25(s: ints) -> ints =
    let b0 = ints_set(s, 300, 109) in
    let b1 = ints_set(b0, 301, 101) in
    let b2 = ints_set(b1, 302, 116) in
    let b3 = ints_set(b2, 303, 114) in
    let b4 = ints_set(b3, 304, 105) in
    let b5 = ints_set(b4, 305, 99) in
    let b6 = ints_set(b5, 306, 115) in
    let b7 = ints_set(b6, 307, 95) in
    let b8 = ints_set(b7, 308, 97) in
    let b9 = ints_set(b8, 309, 100) in
    let b10 = ints_set(b9, 310, 100) in
    let b11 = ints_set(b10, 311, 114) in
    let b12 = ints_set(b11, 312, 58) in
    let b13 = ints_set(b12, 313, 32) in
    let b14 = ints_set(b13, 314, 58) in
    let b15 = ints_set(b14, 315, 57) in
    let b16 = ints_set(b15, 316, 49) in
    let b17 = ints_set(b16, 317, 53) in
    let b18 = ints_set(b17, 318, 51) in
    let b19 = ints_set(b18, 319, 10) in
    let b20 = ints_set(b19, 320, 109) in
    let b21 = ints_set(b20, 321, 101) in
    let b22 = ints_set(b21, 322, 116) in
    let b23 = ints_set(b22, 323, 114) in
    let b24 = ints_set(b23, 324, 105) in
    let b25 = ints_set(b24, 325, 99) in
    let b26 = ints_set(b25, 326, 115) in
    let b27 = ints_set(b26, 327, 95) in
    let b28 = ints_set(b27, 328, 97) in
    let b29 = ints_set(b28, 329, 100) in
    let b30 = ints_set(b29, 330, 100) in
    let b31 = ints_set(b30, 331, 114) in
    let b32 = ints_set(b31, 332, 58) in
    let b33 = ints_set(b32, 333, 32) in
    let b34 = ints_set(b33, 334, 58) in
    let b35 = ints_set(b34, 335, 57) in
    let b36 = ints_set(b35, 336, 49) in
    let b37 = ints_set(b36, 337, 53) in
    let b38 = ints_set(b37, 338, 52) in
    ints_set(b38, 339, 10);
fn run_v25(s: ints) -> ints =
    let s1 = reset_parser(s) in
    let s2 = load_v25(s1) in
    let s3 = iterate(step_char, 40, s2, 0) in
    finalize_and_record(s3, 65, 0);

fn load_v26(s: ints) -> ints =
    let b0 = ints_set(s, 300, 109) in
    let b1 = ints_set(b0, 301, 101) in
    let b2 = ints_set(b1, 302, 116) in
    let b3 = ints_set(b2, 303, 114) in
    let b4 = ints_set(b3, 304, 105) in
    let b5 = ints_set(b4, 305, 99) in
    let b6 = ints_set(b5, 306, 115) in
    let b7 = ints_set(b6, 307, 95) in
    let b8 = ints_set(b7, 308, 112) in
    let b9 = ints_set(b8, 309, 97) in
    let b10 = ints_set(b9, 310, 116) in
    let b11 = ints_set(b10, 311, 104) in
    let b12 = ints_set(b11, 312, 58) in
    let b13 = ints_set(b12, 313, 32) in
    let b14 = ints_set(b13, 314, 47) in
    let b15 = ints_set(b14, 315, 97) in
    let b16 = ints_set(b15, 316, 10) in
    let b17 = ints_set(b16, 317, 109) in
    let b18 = ints_set(b17, 318, 101) in
    let b19 = ints_set(b18, 319, 116) in
    let b20 = ints_set(b19, 320, 114) in
    let b21 = ints_set(b20, 321, 105) in
    let b22 = ints_set(b21, 322, 99) in
    let b23 = ints_set(b22, 323, 115) in
    let b24 = ints_set(b23, 324, 95) in
    let b25 = ints_set(b24, 325, 112) in
    let b26 = ints_set(b25, 326, 97) in
    let b27 = ints_set(b26, 327, 116) in
    let b28 = ints_set(b27, 328, 104) in
    let b29 = ints_set(b28, 329, 58) in
    let b30 = ints_set(b29, 330, 32) in
    let b31 = ints_set(b30, 331, 47) in
    let b32 = ints_set(b31, 332, 98) in
    ints_set(b32, 333, 10);
fn run_v26(s: ints) -> ints =
    let s1 = reset_parser(s) in
    let s2 = load_v26(s1) in
    let s3 = iterate(step_char, 34, s2, 0) in
    finalize_and_record(s3, 66, 0);

fn load_v27(s: ints) -> ints =
    let b0 = ints_set(s, 300, 99) in
    let b1 = ints_set(b0, 301, 111) in
    let b2 = ints_set(b1, 302, 114) in
    let b3 = ints_set(b2, 303, 101) in
    let b4 = ints_set(b3, 304, 100) in
    let b5 = ints_set(b4, 305, 110) in
    let b6 = ints_set(b5, 306, 115) in
    let b7 = ints_set(b6, 307, 95) in
    let b8 = ints_set(b7, 308, 117) in
    let b9 = ints_set(b8, 309, 114) in
    let b10 = ints_set(b9, 310, 108) in
    let b11 = ints_set(b10, 311, 58) in
    let b12 = ints_set(b11, 312, 32) in
    let b13 = ints_set(b12, 313, 104) in
    let b14 = ints_set(b13, 314, 116) in
    let b15 = ints_set(b14, 315, 116) in
    let b16 = ints_set(b15, 316, 112) in
    let b17 = ints_set(b16, 317, 58) in
    let b18 = ints_set(b17, 318, 47) in
    let b19 = ints_set(b18, 319, 47) in
    let b20 = ints_set(b19, 320, 97) in
    let b21 = ints_set(b20, 321, 10) in
    let b22 = ints_set(b21, 322, 99) in
    let b23 = ints_set(b22, 323, 111) in
    let b24 = ints_set(b23, 324, 114) in
    let b25 = ints_set(b24, 325, 101) in
    let b26 = ints_set(b25, 326, 100) in
    let b27 = ints_set(b26, 327, 110) in
    let b28 = ints_set(b27, 328, 115) in
    let b29 = ints_set(b28, 329, 95) in
    let b30 = ints_set(b29, 330, 117) in
    let b31 = ints_set(b30, 331, 114) in
    let b32 = ints_set(b31, 332, 108) in
    let b33 = ints_set(b32, 333, 58) in
    let b34 = ints_set(b33, 334, 32) in
    let b35 = ints_set(b34, 335, 104) in
    let b36 = ints_set(b35, 336, 116) in
    let b37 = ints_set(b36, 337, 116) in
    let b38 = ints_set(b37, 338, 112) in
    let b39 = ints_set(b38, 339, 58) in
    let b40 = ints_set(b39, 340, 47) in
    let b41 = ints_set(b40, 341, 47) in
    let b42 = ints_set(b41, 342, 98) in
    ints_set(b42, 343, 10);
fn run_v27(s: ints) -> ints =
    let s1 = reset_parser(s) in
    let s2 = load_v27(s1) in
    let s3 = iterate(step_char, 44, s2, 0) in
    finalize_and_record(s3, 67, 0);

fn load_v28(s: ints) -> ints =
    let b0 = ints_set(s, 300, 116) in
    let b1 = ints_set(b0, 301, 105) in
    let b2 = ints_set(b1, 302, 109) in
    let b3 = ints_set(b2, 303, 101) in
    let b4 = ints_set(b3, 304, 111) in
    let b5 = ints_set(b4, 305, 117) in
    let b6 = ints_set(b5, 306, 116) in
    let b7 = ints_set(b6, 307, 58) in
    let b8 = ints_set(b7, 308, 32) in
    let b9 = ints_set(b8, 309, 53) in
    let b10 = ints_set(b9, 310, 115) in
    let b11 = ints_set(b10, 311, 10) in
    let b12 = ints_set(b11, 312, 116) in
    let b13 = ints_set(b12, 313, 105) in
    let b14 = ints_set(b13, 314, 109) in
    let b15 = ints_set(b14, 315, 101) in
    let b16 = ints_set(b15, 316, 111) in
    let b17 = ints_set(b16, 317, 117) in
    let b18 = ints_set(b17, 318, 116) in
    let b19 = ints_set(b18, 319, 58) in
    let b20 = ints_set(b19, 320, 32) in
    let b21 = ints_set(b20, 321, 49) in
    let b22 = ints_set(b21, 322, 48) in
    let b23 = ints_set(b22, 323, 115) in
    ints_set(b23, 324, 10);
fn run_v28(s: ints) -> ints =
    let s1 = reset_parser(s) in
    let s2 = load_v28(s1) in
    let s3 = iterate(step_char, 25, s2, 0) in
    finalize_and_record(s3, 68, 0);

fn load_v29(s: ints) -> ints =
    let b0 = ints_set(s, 300, 115) in
    let b1 = ints_set(b0, 301, 99) in
    let b2 = ints_set(b1, 302, 114) in
    let b3 = ints_set(b2, 303, 97) in
    let b4 = ints_set(b3, 304, 112) in
    let b5 = ints_set(b4, 305, 101) in
    let b6 = ints_set(b5, 306, 95) in
    let b7 = ints_set(b6, 307, 105) in
    let b8 = ints_set(b7, 308, 110) in
    let b9 = ints_set(b8, 309, 116) in
    let b10 = ints_set(b9, 310, 101) in
    let b11 = ints_set(b10, 311, 114) in
    let b12 = ints_set(b11, 312, 118) in
    let b13 = ints_set(b12, 313, 97) in
    let b14 = ints_set(b13, 314, 108) in
    let b15 = ints_set(b14, 315, 58) in
    let b16 = ints_set(b15, 316, 32) in
    let b17 = ints_set(b16, 317, 53) in
    let b18 = ints_set(b17, 318, 115) in
    let b19 = ints_set(b18, 319, 10) in
    let b20 = ints_set(b19, 320, 115) in
    let b21 = ints_set(b20, 321, 99) in
    let b22 = ints_set(b21, 322, 114) in
    let b23 = ints_set(b22, 323, 97) in
    let b24 = ints_set(b23, 324, 112) in
    let b25 = ints_set(b24, 325, 101) in
    let b26 = ints_set(b25, 326, 95) in
    let b27 = ints_set(b26, 327, 105) in
    let b28 = ints_set(b27, 328, 110) in
    let b29 = ints_set(b28, 329, 116) in
    let b30 = ints_set(b29, 330, 101) in
    let b31 = ints_set(b30, 331, 114) in
    let b32 = ints_set(b31, 332, 118) in
    let b33 = ints_set(b32, 333, 97) in
    let b34 = ints_set(b33, 334, 108) in
    let b35 = ints_set(b34, 335, 58) in
    let b36 = ints_set(b35, 336, 32) in
    let b37 = ints_set(b36, 337, 49) in
    let b38 = ints_set(b37, 338, 53) in
    let b39 = ints_set(b38, 339, 115) in
    ints_set(b39, 340, 10);
fn run_v29(s: ints) -> ints =
    let s1 = reset_parser(s) in
    let s2 = load_v29(s1) in
    let s3 = iterate(step_char, 41, s2, 0) in
    finalize_and_record(s3, 69, 0);

fn load_v30(s: ints) -> ints =
    let b0 = ints_set(s, 300, 116) in
    let b1 = ints_set(b0, 301, 108) in
    let b2 = ints_set(b1, 302, 115) in
    let b3 = ints_set(b2, 303, 95) in
    let b4 = ints_set(b3, 304, 99) in
    let b5 = ints_set(b4, 305, 111) in
    let b6 = ints_set(b5, 306, 110) in
    let b7 = ints_set(b6, 307, 102) in
    let b8 = ints_set(b7, 308, 105) in
    let b9 = ints_set(b8, 309, 103) in
    let b10 = ints_set(b9, 310, 58) in
    let b11 = ints_set(b10, 311, 32) in
    let b12 = ints_set(b11, 312, 97) in
    let b13 = ints_set(b12, 313, 10) in
    let b14 = ints_set(b13, 314, 116) in
    let b15 = ints_set(b14, 315, 108) in
    let b16 = ints_set(b15, 316, 115) in
    let b17 = ints_set(b16, 317, 95) in
    let b18 = ints_set(b17, 318, 99) in
    let b19 = ints_set(b18, 319, 111) in
    let b20 = ints_set(b19, 320, 110) in
    let b21 = ints_set(b20, 321, 102) in
    let b22 = ints_set(b21, 322, 105) in
    let b23 = ints_set(b22, 323, 103) in
    let b24 = ints_set(b23, 324, 58) in
    let b25 = ints_set(b24, 325, 32) in
    let b26 = ints_set(b25, 326, 98) in
    ints_set(b26, 327, 10);
fn run_v30(s: ints) -> ints =
    let s1 = reset_parser(s) in
    let s2 = load_v30(s1) in
    let s3 = iterate(step_char, 28, s2, 0) in
    finalize_and_record(s3, 70, 0);

fn load_v31(s: ints) -> ints =
    let b0 = ints_set(s, 300, 101) in
    let b1 = ints_set(b0, 301, 110) in
    let b2 = ints_set(b1, 302, 97) in
    let b3 = ints_set(b2, 303, 98) in
    let b4 = ints_set(b3, 304, 108) in
    let b5 = ints_set(b4, 305, 101) in
    let b6 = ints_set(b5, 306, 95) in
    let b7 = ints_set(b6, 307, 99) in
    let b8 = ints_set(b7, 308, 97) in
    let b9 = ints_set(b8, 309, 99) in
    let b10 = ints_set(b9, 310, 104) in
    let b11 = ints_set(b10, 311, 101) in
    let b12 = ints_set(b11, 312, 95) in
    let b13 = ints_set(b12, 313, 115) in
    let b14 = ints_set(b13, 314, 116) in
    let b15 = ints_set(b14, 315, 97) in
    let b16 = ints_set(b15, 316, 116) in
    let b17 = ints_set(b16, 317, 115) in
    let b18 = ints_set(b17, 318, 58) in
    let b19 = ints_set(b18, 319, 32) in
    let b20 = ints_set(b19, 320, 116) in
    let b21 = ints_set(b20, 321, 114) in
    let b22 = ints_set(b21, 322, 117) in
    let b23 = ints_set(b22, 323, 101) in
    let b24 = ints_set(b23, 324, 10) in
    let b25 = ints_set(b24, 325, 101) in
    let b26 = ints_set(b25, 326, 110) in
    let b27 = ints_set(b26, 327, 97) in
    let b28 = ints_set(b27, 328, 98) in
    let b29 = ints_set(b28, 329, 108) in
    let b30 = ints_set(b29, 330, 101) in
    let b31 = ints_set(b30, 331, 95) in
    let b32 = ints_set(b31, 332, 99) in
    let b33 = ints_set(b32, 333, 97) in
    let b34 = ints_set(b33, 334, 99) in
    let b35 = ints_set(b34, 335, 104) in
    let b36 = ints_set(b35, 336, 101) in
    let b37 = ints_set(b36, 337, 95) in
    let b38 = ints_set(b37, 338, 115) in
    let b39 = ints_set(b38, 339, 116) in
    let b40 = ints_set(b39, 340, 97) in
    let b41 = ints_set(b40, 341, 116) in
    let b42 = ints_set(b41, 342, 115) in
    let b43 = ints_set(b42, 343, 58) in
    let b44 = ints_set(b43, 344, 32) in
    let b45 = ints_set(b44, 345, 102) in
    let b46 = ints_set(b45, 346, 97) in
    let b47 = ints_set(b46, 347, 108) in
    let b48 = ints_set(b47, 348, 115) in
    let b49 = ints_set(b48, 349, 101) in
    ints_set(b49, 350, 10);
fn run_v31(s: ints) -> ints =
    let s1 = reset_parser(s) in
    let s2 = load_v31(s1) in
    let s3 = iterate(step_char, 51, s2, 0) in
    finalize_and_record(s3, 71, 0);

fn load_v32(s: ints) -> ints =
    let b0 = ints_set(s, 300, 101) in
    let b1 = ints_set(b0, 301, 110) in
    let b2 = ints_set(b1, 302, 97) in
    let b3 = ints_set(b2, 303, 98) in
    let b4 = ints_set(b3, 304, 108) in
    let b5 = ints_set(b4, 305, 101) in
    let b6 = ints_set(b5, 306, 95) in
    let b7 = ints_set(b6, 307, 100) in
    let b8 = ints_set(b7, 308, 110) in
    let b9 = ints_set(b8, 309, 115) in
    let b10 = ints_set(b9, 310, 115) in
    let b11 = ints_set(b10, 311, 101) in
    let b12 = ints_set(b11, 312, 99) in
    let b13 = ints_set(b12, 313, 95) in
    let b14 = ints_set(b13, 314, 115) in
    let b15 = ints_set(b14, 315, 116) in
    let b16 = ints_set(b15, 316, 97) in
    let b17 = ints_set(b16, 317, 116) in
    let b18 = ints_set(b17, 318, 115) in
    let b19 = ints_set(b18, 319, 58) in
    let b20 = ints_set(b19, 320, 32) in
    let b21 = ints_set(b20, 321, 116) in
    let b22 = ints_set(b21, 322, 114) in
    let b23 = ints_set(b22, 323, 117) in
    let b24 = ints_set(b23, 324, 101) in
    let b25 = ints_set(b24, 325, 10) in
    let b26 = ints_set(b25, 326, 101) in
    let b27 = ints_set(b26, 327, 110) in
    let b28 = ints_set(b27, 328, 97) in
    let b29 = ints_set(b28, 329, 98) in
    let b30 = ints_set(b29, 330, 108) in
    let b31 = ints_set(b30, 331, 101) in
    let b32 = ints_set(b31, 332, 95) in
    let b33 = ints_set(b32, 333, 100) in
    let b34 = ints_set(b33, 334, 110) in
    let b35 = ints_set(b34, 335, 115) in
    let b36 = ints_set(b35, 336, 115) in
    let b37 = ints_set(b36, 337, 101) in
    let b38 = ints_set(b37, 338, 99) in
    let b39 = ints_set(b38, 339, 95) in
    let b40 = ints_set(b39, 340, 115) in
    let b41 = ints_set(b40, 341, 116) in
    let b42 = ints_set(b41, 342, 97) in
    let b43 = ints_set(b42, 343, 116) in
    let b44 = ints_set(b43, 344, 115) in
    let b45 = ints_set(b44, 345, 58) in
    let b46 = ints_set(b45, 346, 32) in
    let b47 = ints_set(b46, 347, 102) in
    let b48 = ints_set(b47, 348, 97) in
    let b49 = ints_set(b48, 349, 108) in
    let b50 = ints_set(b49, 350, 115) in
    let b51 = ints_set(b50, 351, 101) in
    ints_set(b51, 352, 10);
fn run_v32(s: ints) -> ints =
    let s1 = reset_parser(s) in
    let s2 = load_v32(s1) in
    let s3 = iterate(step_char, 53, s2, 0) in
    finalize_and_record(s3, 72, 0);

fn load_v33(s: ints) -> ints =
    let b0 = ints_set(s, 300, 101) in
    let b1 = ints_set(b0, 301, 110) in
    let b2 = ints_set(b1, 302, 97) in
    let b3 = ints_set(b2, 303, 98) in
    let b4 = ints_set(b3, 304, 108) in
    let b5 = ints_set(b4, 305, 101) in
    let b6 = ints_set(b5, 306, 95) in
    let b7 = ints_set(b6, 307, 102) in
    let b8 = ints_set(b7, 308, 111) in
    let b9 = ints_set(b8, 309, 114) in
    let b10 = ints_set(b9, 310, 119) in
    let b11 = ints_set(b10, 311, 97) in
    let b12 = ints_set(b11, 312, 114) in
    let b13 = ints_set(b12, 313, 100) in
    let b14 = ints_set(b13, 314, 95) in
    let b15 = ints_set(b14, 315, 115) in
    let b16 = ints_set(b15, 316, 116) in
    let b17 = ints_set(b16, 317, 97) in
    let b18 = ints_set(b17, 318, 116) in
    let b19 = ints_set(b18, 319, 115) in
    let b20 = ints_set(b19, 320, 58) in
    let b21 = ints_set(b20, 321, 32) in
    let b22 = ints_set(b21, 322, 116) in
    let b23 = ints_set(b22, 323, 114) in
    let b24 = ints_set(b23, 324, 117) in
    let b25 = ints_set(b24, 325, 101) in
    let b26 = ints_set(b25, 326, 10) in
    let b27 = ints_set(b26, 327, 101) in
    let b28 = ints_set(b27, 328, 110) in
    let b29 = ints_set(b28, 329, 97) in
    let b30 = ints_set(b29, 330, 98) in
    let b31 = ints_set(b30, 331, 108) in
    let b32 = ints_set(b31, 332, 101) in
    let b33 = ints_set(b32, 333, 95) in
    let b34 = ints_set(b33, 334, 102) in
    let b35 = ints_set(b34, 335, 111) in
    let b36 = ints_set(b35, 336, 114) in
    let b37 = ints_set(b36, 337, 119) in
    let b38 = ints_set(b37, 338, 97) in
    let b39 = ints_set(b38, 339, 114) in
    let b40 = ints_set(b39, 340, 100) in
    let b41 = ints_set(b40, 341, 95) in
    let b42 = ints_set(b41, 342, 115) in
    let b43 = ints_set(b42, 343, 116) in
    let b44 = ints_set(b43, 344, 97) in
    let b45 = ints_set(b44, 345, 116) in
    let b46 = ints_set(b45, 346, 115) in
    let b47 = ints_set(b46, 347, 58) in
    let b48 = ints_set(b47, 348, 32) in
    let b49 = ints_set(b48, 349, 102) in
    let b50 = ints_set(b49, 350, 97) in
    let b51 = ints_set(b50, 351, 108) in
    let b52 = ints_set(b51, 352, 115) in
    let b53 = ints_set(b52, 353, 101) in
    ints_set(b53, 354, 10);
fn run_v33(s: ints) -> ints =
    let s1 = reset_parser(s) in
    let s2 = load_v33(s1) in
    let s3 = iterate(step_char, 55, s2, 0) in
    finalize_and_record(s3, 73, 0);

fn load_v34(s: ints) -> ints =
    let b0 = ints_set(s, 300, 108) in
    let b1 = ints_set(b0, 301, 97) in
    let b2 = ints_set(b1, 302, 98) in
    let b3 = ints_set(b2, 303, 101) in
    let b4 = ints_set(b3, 304, 108) in
    let b5 = ints_set(b4, 305, 115) in
    let b6 = ints_set(b5, 306, 58) in
    let b7 = ints_set(b6, 307, 32) in
    let b8 = ints_set(b7, 308, 97) in
    let b9 = ints_set(b8, 309, 61) in
    let b10 = ints_set(b9, 310, 49) in
    let b11 = ints_set(b10, 311, 10) in
    let b12 = ints_set(b11, 312, 108) in
    let b13 = ints_set(b12, 313, 97) in
    let b14 = ints_set(b13, 314, 98) in
    let b15 = ints_set(b14, 315, 101) in
    let b16 = ints_set(b15, 316, 108) in
    let b17 = ints_set(b16, 317, 115) in
    let b18 = ints_set(b17, 318, 58) in
    let b19 = ints_set(b18, 319, 32) in
    let b20 = ints_set(b19, 320, 98) in
    let b21 = ints_set(b20, 321, 61) in
    let b22 = ints_set(b21, 322, 50) in
    ints_set(b22, 323, 10);
fn run_v34(s: ints) -> ints =
    let s1 = reset_parser(s) in
    let s2 = load_v34(s1) in
    let s3 = iterate(step_char, 24, s2, 0) in
    finalize_and_record(s3, 74, 0);

fn load_v35(s: ints) -> ints =
    let b0 = ints_set(s, 300, 108) in
    let b1 = ints_set(b0, 301, 111) in
    let b2 = ints_set(b1, 302, 103) in
    let b3 = ints_set(b2, 303, 95) in
    let b4 = ints_set(b3, 304, 108) in
    let b5 = ints_set(b4, 305, 101) in
    let b6 = ints_set(b5, 306, 118) in
    let b7 = ints_set(b6, 307, 101) in
    let b8 = ints_set(b7, 308, 108) in
    let b9 = ints_set(b8, 309, 58) in
    let b10 = ints_set(b9, 310, 32) in
    let b11 = ints_set(b10, 311, 105) in
    let b12 = ints_set(b11, 312, 110) in
    let b13 = ints_set(b12, 313, 102) in
    let b14 = ints_set(b13, 314, 111) in
    let b15 = ints_set(b14, 315, 10) in
    let b16 = ints_set(b15, 316, 108) in
    let b17 = ints_set(b16, 317, 111) in
    let b18 = ints_set(b17, 318, 103) in
    let b19 = ints_set(b18, 319, 95) in
    let b20 = ints_set(b19, 320, 108) in
    let b21 = ints_set(b20, 321, 101) in
    let b22 = ints_set(b21, 322, 118) in
    let b23 = ints_set(b22, 323, 101) in
    let b24 = ints_set(b23, 324, 108) in
    let b25 = ints_set(b24, 325, 58) in
    let b26 = ints_set(b25, 326, 32) in
    let b27 = ints_set(b26, 327, 100) in
    let b28 = ints_set(b27, 328, 101) in
    let b29 = ints_set(b28, 329, 98) in
    let b30 = ints_set(b29, 330, 117) in
    let b31 = ints_set(b30, 331, 103) in
    ints_set(b31, 332, 10);
fn run_v35(s: ints) -> ints =
    let s1 = reset_parser(s) in
    let s2 = load_v35(s1) in
    let s3 = iterate(step_char, 33, s2, 0) in
    finalize_and_record(s3, 75, 0);

fn load_v36(s: ints) -> ints =
    let b0 = ints_set(s, 300, 108) in
    let b1 = ints_set(b0, 301, 111) in
    let b2 = ints_set(b1, 302, 103) in
    let b3 = ints_set(b2, 303, 95) in
    let b4 = ints_set(b3, 304, 102) in
    let b5 = ints_set(b4, 305, 111) in
    let b6 = ints_set(b5, 306, 114) in
    let b7 = ints_set(b6, 307, 109) in
    let b8 = ints_set(b7, 308, 97) in
    let b9 = ints_set(b8, 309, 116) in
    let b10 = ints_set(b9, 310, 58) in
    let b11 = ints_set(b10, 311, 32) in
    let b12 = ints_set(b11, 312, 106) in
    let b13 = ints_set(b12, 313, 115) in
    let b14 = ints_set(b13, 314, 111) in
    let b15 = ints_set(b14, 315, 110) in
    let b16 = ints_set(b15, 316, 10) in
    let b17 = ints_set(b16, 317, 108) in
    let b18 = ints_set(b17, 318, 111) in
    let b19 = ints_set(b18, 319, 103) in
    let b20 = ints_set(b19, 320, 95) in
    let b21 = ints_set(b20, 321, 102) in
    let b22 = ints_set(b21, 322, 111) in
    let b23 = ints_set(b22, 323, 114) in
    let b24 = ints_set(b23, 324, 109) in
    let b25 = ints_set(b24, 325, 97) in
    let b26 = ints_set(b25, 326, 116) in
    let b27 = ints_set(b26, 327, 58) in
    let b28 = ints_set(b27, 328, 32) in
    let b29 = ints_set(b28, 329, 116) in
    let b30 = ints_set(b29, 330, 101) in
    let b31 = ints_set(b30, 331, 120) in
    let b32 = ints_set(b31, 332, 116) in
    ints_set(b32, 333, 10);
fn run_v36(s: ints) -> ints =
    let s1 = reset_parser(s) in
    let s2 = load_v36(s1) in
    let s3 = iterate(step_char, 34, s2, 0) in
    finalize_and_record(s3, 76, 0);

fn load_v37(s: ints) -> ints =
    let b0 = ints_set(s, 300, 9) in
    let b1 = ints_set(b0, 301, 109) in
    let b2 = ints_set(b1, 302, 101) in
    let b3 = ints_set(b2, 303, 116) in
    let b4 = ints_set(b3, 304, 114) in
    let b5 = ints_set(b4, 305, 105) in
    let b6 = ints_set(b5, 306, 99) in
    let b7 = ints_set(b6, 307, 115) in
    let b8 = ints_set(b7, 308, 95) in
    let b9 = ints_set(b8, 309, 97) in
    let b10 = ints_set(b9, 310, 100) in
    let b11 = ints_set(b10, 311, 100) in
    let b12 = ints_set(b11, 312, 114) in
    let b13 = ints_set(b12, 313, 58) in
    let b14 = ints_set(b13, 314, 32) in
    let b15 = ints_set(b14, 315, 58) in
    let b16 = ints_set(b15, 316, 57) in
    let b17 = ints_set(b16, 317, 49) in
    let b18 = ints_set(b17, 318, 53) in
    let b19 = ints_set(b18, 319, 51) in
    ints_set(b19, 320, 10);
fn run_v37(s: ints) -> ints =
    let s1 = reset_parser(s) in
    let s2 = load_v37(s1) in
    let s3 = iterate(step_char, 21, s2, 0) in
    finalize_and_record(s3, 77, 0);

fn load_v38(s: ints) -> ints =
    let b0 = ints_set(s, 300, 108) in
    let b1 = ints_set(b0, 301, 97) in
    let b2 = ints_set(b1, 302, 98) in
    let b3 = ints_set(b2, 303, 101) in
    let b4 = ints_set(b3, 304, 108) in
    let b5 = ints_set(b4, 305, 115) in
    let b6 = ints_set(b5, 306, 58) in
    let b7 = ints_set(b6, 307, 32) in
    let b8 = ints_set(b7, 308, 97) in
    let b9 = ints_set(b8, 309, 9) in
    let b10 = ints_set(b9, 310, 98) in
    ints_set(b10, 311, 10);
fn run_v38(s: ints) -> ints =
    let s1 = reset_parser(s) in
    let s2 = load_v38(s1) in
    let s3 = iterate(step_char, 12, s2, 0) in
    finalize_and_record(s3, 78, 0);

fn load_v39(s: ints) -> ints =
    let b0 = ints_set(s, 300, 116) in
    let b1 = ints_set(b0, 301, 105) in
    let b2 = ints_set(b1, 302, 109) in
    let b3 = ints_set(b2, 303, 101) in
    let b4 = ints_set(b3, 304, 111) in
    let b5 = ints_set(b4, 305, 117) in
    let b6 = ints_set(b5, 306, 116) in
    let b7 = ints_set(b6, 307, 58) in
    let b8 = ints_set(b7, 308, 32) in
    let b9 = ints_set(b8, 309, 53) in
    let b10 = ints_set(b9, 310, 115) in
    let b11 = ints_set(b10, 311, 0) in
    ints_set(b11, 312, 10);
fn run_v39(s: ints) -> ints =
    let s1 = reset_parser(s) in
    let s2 = load_v39(s1) in
    let s3 = iterate(step_char, 13, s2, 0) in
    finalize_and_record(s3, 79, 0);

fn load_v40(s: ints) -> ints =
    let b0 = ints_set(s, 300, 108) in
    let b1 = ints_set(b0, 301, 111) in
    let b2 = ints_set(b1, 302, 103) in
    let b3 = ints_set(b2, 303, 95) in
    let b4 = ints_set(b3, 304, 108) in
    let b5 = ints_set(b4, 305, 101) in
    let b6 = ints_set(b5, 306, 118) in
    let b7 = ints_set(b6, 307, 101) in
    let b8 = ints_set(b7, 308, 108) in
    let b9 = ints_set(b8, 309, 58) in
    let b10 = ints_set(b9, 310, 32) in
    let b11 = ints_set(b10, 311, 105) in
    let b12 = ints_set(b11, 312, 110) in
    let b13 = ints_set(b12, 313, 102) in
    let b14 = ints_set(b13, 314, 111) in
    let b15 = ints_set(b14, 315, 7) in
    ints_set(b15, 316, 10);
fn run_v40(s: ints) -> ints =
    let s1 = reset_parser(s) in
    let s2 = load_v40(s1) in
    let s3 = iterate(step_char, 17, s2, 0) in
    finalize_and_record(s3, 80, 0);

fn load_v41(s: ints) -> ints =
    let b0 = ints_set(s, 300, 108) in
    let b1 = ints_set(b0, 301, 111) in
    let b2 = ints_set(b1, 302, 103) in
    let b3 = ints_set(b2, 303, 95) in
    let b4 = ints_set(b3, 304, 102) in
    let b5 = ints_set(b4, 305, 111) in
    let b6 = ints_set(b5, 306, 114) in
    let b7 = ints_set(b6, 307, 109) in
    let b8 = ints_set(b7, 308, 97) in
    let b9 = ints_set(b8, 309, 116) in
    let b10 = ints_set(b9, 310, 58) in
    let b11 = ints_set(b10, 311, 32) in
    let b12 = ints_set(b11, 312, 106) in
    let b13 = ints_set(b12, 313, 115) in
    let b14 = ints_set(b13, 314, 111) in
    let b15 = ints_set(b14, 315, 110) in
    let b16 = ints_set(b15, 316, 127) in
    ints_set(b16, 317, 10);
fn run_v41(s: ints) -> ints =
    let s1 = reset_parser(s) in
    let s2 = load_v41(s1) in
    let s3 = iterate(step_char, 18, s2, 0) in
    finalize_and_record(s3, 81, 0);

fn load_v42(s: ints) -> ints =
    let b0 = ints_set(s, 300, 109) in
    let b1 = ints_set(b0, 301, 101) in
    let b2 = ints_set(b1, 302, 116) in
    let b3 = ints_set(b2, 303, 114) in
    let b4 = ints_set(b3, 304, 105) in
    let b5 = ints_set(b4, 305, 99) in
    let b6 = ints_set(b5, 306, 115) in
    let b7 = ints_set(b6, 307, 95) in
    let b8 = ints_set(b7, 308, 97) in
    let b9 = ints_set(b8, 309, 100) in
    let b10 = ints_set(b9, 310, 100) in
    let b11 = ints_set(b10, 311, 114) in
    let b12 = ints_set(b11, 312, 58) in
    let b13 = ints_set(b12, 313, 32) in
    let b14 = ints_set(b13, 314, 58) in
    let b15 = ints_set(b14, 315, 57) in
    let b16 = ints_set(b15, 316, 49) in
    let b17 = ints_set(b16, 317, 53) in
    let b18 = ints_set(b17, 318, 51) in
    let b19 = ints_set(b18, 319, 13) in
    let b20 = ints_set(b19, 320, 108) in
    let b21 = ints_set(b20, 321, 111) in
    let b22 = ints_set(b21, 322, 103) in
    let b23 = ints_set(b22, 323, 95) in
    let b24 = ints_set(b23, 324, 108) in
    let b25 = ints_set(b24, 325, 101) in
    let b26 = ints_set(b25, 326, 118) in
    let b27 = ints_set(b26, 327, 101) in
    let b28 = ints_set(b27, 328, 108) in
    let b29 = ints_set(b28, 329, 58) in
    let b30 = ints_set(b29, 330, 32) in
    let b31 = ints_set(b30, 331, 105) in
    let b32 = ints_set(b31, 332, 110) in
    let b33 = ints_set(b32, 333, 102) in
    let b34 = ints_set(b33, 334, 111) in
    ints_set(b34, 335, 10);
fn run_v42(s: ints) -> ints =
    let s1 = reset_parser(s) in
    let s2 = load_v42(s1) in
    let s3 = iterate(step_char, 36, s2, 0) in
    finalize_and_record(s3, 82, 0);

fn load_v43(s: ints) -> ints =
    let b0 = ints_set(s, 300, 109) in
    let b1 = ints_set(b0, 301, 101) in
    let b2 = ints_set(b1, 302, 116) in
    let b3 = ints_set(b2, 303, 114) in
    let b4 = ints_set(b3, 304, 105) in
    let b5 = ints_set(b4, 305, 99) in
    let b6 = ints_set(b5, 306, 115) in
    let b7 = ints_set(b6, 307, 95) in
    let b8 = ints_set(b7, 308, 97) in
    let b9 = ints_set(b8, 309, 100) in
    let b10 = ints_set(b9, 310, 100) in
    let b11 = ints_set(b10, 311, 114) in
    let b12 = ints_set(b11, 312, 58) in
    let b13 = ints_set(b12, 313, 32) in
    let b14 = ints_set(b13, 314, 58) in
    let b15 = ints_set(b14, 315, 57) in
    let b16 = ints_set(b15, 316, 49) in
    let b17 = ints_set(b16, 317, 53) in
    let b18 = ints_set(b17, 318, 51) in
    ints_set(b18, 319, 13);
fn run_v43(s: ints) -> ints =
    let s1 = reset_parser(s) in
    let s2 = load_v43(s1) in
    let s3 = iterate(step_char, 20, s2, 0) in
    finalize_and_record(s3, 83, 0);

fn load_v44(s: ints) -> ints =
    let b0 = ints_set(s, 300, 109) in
    let b1 = ints_set(b0, 301, 101) in
    let b2 = ints_set(b1, 302, 116) in
    let b3 = ints_set(b2, 303, 114) in
    let b4 = ints_set(b3, 304, 105) in
    let b5 = ints_set(b4, 305, 99) in
    let b6 = ints_set(b5, 306, 115) in
    let b7 = ints_set(b6, 307, 95) in
    let b8 = ints_set(b7, 308, 97) in
    let b9 = ints_set(b8, 309, 100) in
    let b10 = ints_set(b9, 310, 100) in
    let b11 = ints_set(b10, 311, 114) in
    ints_set(b11, 312, 10);
fn run_v44(s: ints) -> ints =
    let s1 = reset_parser(s) in
    let s2 = load_v44(s1) in
    let s3 = iterate(step_char, 13, s2, 0) in
    finalize_and_record(s3, 84, 0);

fn load_v45(s: ints) -> ints =
    let b0 = ints_set(s, 300, 64) in
    let b1 = ints_set(b0, 301, 98) in
    let b2 = ints_set(b1, 302, 97) in
    let b3 = ints_set(b2, 303, 100) in
    let b4 = ints_set(b3, 304, 58) in
    let b5 = ints_set(b4, 305, 32) in
    let b6 = ints_set(b5, 306, 49) in
    ints_set(b6, 307, 10);
fn run_v45(s: ints) -> ints =
    let s1 = reset_parser(s) in
    let s2 = load_v45(s1) in
    let s3 = iterate(step_char, 8, s2, 0) in
    finalize_and_record(s3, 85, 0);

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
    let s1 = ints_set(s, 0, 1128547672) in
    let s2 = ints_set(s1, 1, 0) in
    let s3 = ints_set(s2, 2, 0) in
    let s4 = ints_set(s3, 3, 0) in
    let s5 = run_all(s4) in
    let ok = (ints_get(s5, 2, 0) == 0 && ints_get(s5, 1, 0) == 46) ? 1 : 0 in
    ints_set(s5, 4, ok);
