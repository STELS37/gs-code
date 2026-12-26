// vsftpd_conf_hdr_pure_gs_gate.gs
// Pure-GS zero-libc static ELF64 validator for vsftpd /etc/vsftpd.conf
// Magic: 0x56534654 ("VSFT") = 1448300116
// Geometry: 8192 x int32 LE (32768 B)

fn rd(s: ints, idx: int) -> int = ints_get(s, idx, 0);
fn wr(s: ints, idx: int, v: int) -> ints = ints_set(s, idx, v);

fn is_ws(b: int) -> int = ((b == 32) || (b == 9)) ? 1 : 0;
fn is_digit(b: int) -> int = (b >= 48 && b <= 57) ? 1 : 0;
fn is_oct(b: int) -> int = (b >= 48 && b <= 55) ? 1 : 0;
fn is_key_ch(b: int) -> int = ((b >= 97 && b <= 122) || (b >= 48 && b <= 57) || b == 95) ? 1 : 0;

fn m2(s: ints, o: int, a: int, b: int) -> int =
    (rd(s, o) == a && rd(s, o + 1) == b) ? 1 : 0;
fn m3(s: ints, o: int, a: int, b: int, c: int) -> int =
    (m2(s, o, a, b) == 1 && rd(s, o + 2) == c) ? 1 : 0;
fn m4(s: ints, o: int, a: int, b: int, c: int, d: int) -> int =
    (m2(s, o, a, b) == 1 && m2(s, o + 2, c, d) == 1) ? 1 : 0;
fn m6(s: ints, o: int, a: int, b: int, c: int, d: int, e: int, f: int) -> int =
    (m3(s, o, a, b, c) == 1 && m3(s, o + 3, d, e, f) == 1) ? 1 : 0;
fn m8(s: ints, o: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int, h: int) -> int =
    (m4(s, o, a, b, c, d) == 1 && m4(s, o + 4, e, f, g, h) == 1) ? 1 : 0;

// Key buffer at 20..51, value buffer at 60..91, input bytes at 100..
// Keys:
// 0: anonymous_enable (16)
// 1: local_enable (12)
// 2: write_enable (12)
// 3: chroot_local_user (17)
// 4: local_umask (11)
// 5: listen (6)
// 6: listen_ipv6 (11)
// 7: listen_port (11)
// 8: pasv_enable (11)
// 9: pasv_min_port (13)
// 10: pasv_max_port (13)
// 11: ssl_enable (10)

fn lookup_key(s: ints, klen: int) -> int =
    (klen == 6 && m6(s, 20, 108, 105, 115, 116, 101, 110) == 1) ? 5 :
    (klen == 10 && m8(s, 20, 115, 115, 108, 95, 101, 110, 97, 98) == 1 && m2(s, 28, 108, 101) == 1) ? 11 :
    (klen == 11 && m8(s, 20, 108, 111, 99, 97, 108, 95, 117, 109) == 1 && m3(s, 28, 97, 115, 107) == 1) ? 4 :
    (klen == 11 && m8(s, 20, 108, 105, 115, 116, 101, 110, 95, 105) == 1 && m3(s, 28, 112, 118, 54) == 1) ? 6 :
    (klen == 11 && m8(s, 20, 108, 105, 115, 116, 101, 110, 95, 112) == 1 && m3(s, 28, 111, 114, 116) == 1) ? 7 :
    (klen == 11 && m8(s, 20, 112, 97, 115, 118, 95, 101, 110, 97) == 1 && m3(s, 28, 98, 108, 101) == 1) ? 8 :
    (klen == 12 && m8(s, 20, 108, 111, 99, 97, 108, 95, 101, 110) == 1 && m4(s, 28, 97, 98, 108, 101) == 1) ? 1 :
    (klen == 12 && m8(s, 20, 119, 114, 105, 116, 101, 95, 101, 110) == 1 && m4(s, 28, 97, 98, 108, 101) == 1) ? 2 :
    (klen == 13 && m8(s, 20, 112, 97, 115, 118, 95, 109, 105, 110) == 1 && m4(s, 28, 95, 112, 111, 114) == 1 && rd(s, 32) == 116) ? 9 :
    (klen == 13 && m8(s, 20, 112, 97, 115, 118, 95, 109, 97, 120) == 1 && m4(s, 28, 95, 112, 111, 114) == 1 && rd(s, 32) == 116) ? 10 :
    (klen == 16 && m8(s, 20, 97, 110, 111, 110, 121, 109, 111, 117) == 1 && m8(s, 28, 115, 95, 101, 110, 97, 98, 108, 101) == 1) ? 0 :
    (klen == 17 && m8(s, 20, 99, 104, 114, 111, 111, 116, 95, 108) == 1 && m8(s, 28, 111, 99, 97, 108, 95, 117, 115, 101) == 1 && rd(s, 36) == 114) ? 3 :
    (0 - 1);

fn bit_for_key(k: int) -> int =
    (k == 0) ? 1 :
    (k == 1) ? 2 :
    (k == 2) ? 4 :
    (k == 3) ? 8 :
    (k == 4) ? 16 :
    (k == 5) ? 32 :
    (k == 6) ? 64 :
    (k == 7) ? 128 :
    (k == 8) ? 256 :
    (k == 9) ? 512 :
    (k == 10) ? 1024 :
    (k == 11) ? 2048 : 0;

fn bit_set(mask: int, b: int) -> int =
    (((mask / b) % 2) == 1) ? 1 : 0;

fn is_bool_val(s: ints, vlen: int) -> int =
    (vlen == 3 && ((m3(s, 60, 89, 69, 83) == 1) || (m3(s, 60, 121, 101, 115) == 1))) ? 1 :
    (vlen == 2 && ((m2(s, 60, 78, 79) == 1) || (m2(s, 60, 110, 111) == 1))) ? 1 : 0;

fn validate_val(s: ints) -> int =
    let k = rd(s, 5) in
    let vlen = rd(s, 6) in
    let vnum = rd(s, 7) in
    let vdig = rd(s, 8) in
    let voct = rd(s, 9) in
    (k < 0 || k > 11 || vlen <= 0) ? 0 :
    (k == 4) ? (((vlen == 3 || vlen == 4) && voct == 1) ? 1 : 0) :
    (k == 7 || k == 9 || k == 10) ? ((vlen >= 1 && vlen <= 5 && vdig == 1 && vnum >= 1 && vnum <= 65535) ? 1 : 0) :
    is_bool_val(s, vlen);

fn finalize_kv_ok(s: ints, seen: int, kb: int, next_st: int) -> ints =
    let cnt = rd(s, 3) in
    wr(wr(wr(s, 2, seen + kb), 3, cnt + 1), 0, next_st);

fn finalize_kv_st(s: ints, next_st: int) -> ints =
    let k = rd(s, 5) in
    let seen = rd(s, 2) in
    let kb = bit_for_key(k) in
    let vok = validate_val(s) in
    (k < 0 || kb == 0 || bit_set(seen, kb) == 1 || vok == 0) ? wr(s, 1, 1) :
    finalize_kv_ok(s, seen, kb, next_st);

fn finalize_kv(s: ints) -> ints = finalize_kv_st(s, 0);

fn step_st0(s: ints, b: int) -> ints =
    (is_ws(b) == 1 || b == 10) ? s :
    (b == 13) ? wr(s, 0, 5) :
    (b == 35) ? wr(s, 0, 4) :
    (is_key_ch(b) == 1) ? wr(wr(wr(s, 20, b), 4, 1), 0, 1) :
    wr(s, 1, 1);

fn step_st1_eq(s: ints) -> ints =
    let k = lookup_key(s, rd(s, 4)) in
    (k < 0) ? wr(s, 1, 1) : wr(wr(wr(wr(wr(wr(s, 5, k), 6, 0), 7, 0), 8, 1), 9, 1), 0, 2);

fn step_st1_ch(s: ints, b: int) -> ints =
    let klen = rd(s, 4) in
    (klen >= 32) ? wr(s, 1, 1) : wr(wr(s, 20 + klen, b), 4, klen + 1);

fn step_st1(s: ints, b: int) -> ints =
    (b == 61) ? step_st1_eq(s) :
    (is_key_ch(b) == 1) ? step_st1_ch(s, b) :
    wr(s, 1, 1);

fn step_st2_cr(s: ints) -> ints = finalize_kv_st(s, 5);

fn step_st2_ch(s: ints, b: int) -> ints =
    let vlen = rd(s, 6) in
    let vnum = rd(s, 7) in
    let vdig = rd(s, 8) in
    let voct = rd(s, 9) in
    let isd = is_digit(b) in
    let iso = is_oct(b) in
    let next_num = (isd == 1 && vdig == 1) ? (vnum * 10 + (b - 48)) : vnum in
    (vlen >= 32) ? wr(s, 1, 1) :
    wr(wr(wr(wr(wr(s, 60 + vlen, b), 6, vlen + 1), 7, next_num), 8, vdig * isd), 9, voct * iso);

fn step_st2(s: ints, b: int) -> ints =
    (b == 10) ? finalize_kv(s) :
    (b == 13) ? step_st2_cr(s) :
    (b < 33 || b > 126) ? wr(s, 1, 1) :
    step_st2_ch(s, b);

fn step_st4(s: ints, b: int) -> ints =
    (b == 10) ? wr(s, 0, 0) :
    (b == 13) ? wr(s, 0, 5) : s;

fn step_st5(s: ints, b: int) -> ints =
    (b == 10) ? wr(s, 0, 0) : wr(s, 1, 1);

fn step_byte(s: ints, i: int, p: int) -> ints =
    let err = rd(s, 1) in
    (err != 0) ? s :
    let b = rd(s, 100 + i) in
    let st = rd(s, 0) in
    (st == 5) ? step_st5(s, b) :
    (st == 4) ? step_st4(s, b) :
    (st == 0) ? step_st0(s, b) :
    (st == 1) ? step_st1(s, b) :
    (st == 2) ? step_st2(s, b) :
    wr(s, 1, 1);

fn finish_parse(s: ints) -> ints =
    let err = rd(s, 1) in
    let st = rd(s, 0) in
    (err != 0 || st == 1 || st == 5) ? wr(s, 1, 1) :
    (st == 2) ? finalize_kv(s) :
    wr(s, 1, 0);

fn check_cfg(s: ints, n: int) -> ints =
    let s1 = wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 0, 0), 1, 0), 2, 0), 3, 0), 4, 0), 5, 0 - 1), 6, 0), 7, 0), 8, 1), 9, 1) in
    finish_parse(iterate(step_byte, n, s1, 0));

fn w1(s: ints, i: int, a: int) -> ints = wr(s, 100 + i, a);
fn w4(s: ints, i: int, a: int, b: int, c: int, d: int) -> ints =
    w1(w1(w1(w1(s, i, a), i + 1, b), i + 2, c), i + 3, d);
fn w8(s: ints, i: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int, h: int) -> ints =
    w4(w4(s, i, a, b, c, d), i + 4, e, f, g, h);

fn t_yes(s: ints, i: int) -> ints = w1(w1(w1(s, i, 89), i + 1, 69), i + 2, 83);
fn t_no(s: ints, i: int) -> ints = w1(w1(s, i, 78), i + 1, 79);

fn k_listen(s: ints, i: int) -> ints = w1(w1(w1(w4(s, i, 108, 105, 115, 116), i + 4, 101), i + 5, 110), i + 6, 61);
fn k_lport(s: ints, i: int) -> ints = w4(w8(s, i, 108, 105, 115, 116, 101, 110, 95, 112), i + 8, 111, 114, 116, 61);
fn k_lipv6(s: ints, i: int) -> ints = w4(w8(s, i, 108, 105, 115, 116, 101, 110, 95, 105), i + 8, 112, 118, 54, 61);
fn k_len(s: ints, i: int) -> ints = w1(w4(w8(s, i, 108, 111, 99, 97, 108, 95, 101, 110), i + 8, 97, 98, 108, 101), i + 12, 61);
fn k_wen(s: ints, i: int) -> ints = w1(w4(w8(s, i, 119, 114, 105, 116, 101, 95, 101, 110), i + 8, 97, 98, 108, 101), i + 12, 61);
fn k_umask(s: ints, i: int) -> ints = w4(w8(s, i, 108, 111, 99, 97, 108, 95, 117, 109), i + 8, 97, 115, 107, 61);
fn k_ssl(s: ints, i: int) -> ints = w1(w1(w1(w8(s, i, 115, 115, 108, 95, 101, 110, 97, 98), i + 8, 108), i + 9, 101), i + 10, 61);
fn k_pen(s: ints, i: int) -> ints = w4(w8(s, i, 112, 97, 115, 118, 95, 101, 110, 97), i + 8, 98, 108, 101, 61);
fn k_pmin(s: ints, i: int) -> ints = w1(w1(w4(w8(s, i, 112, 97, 115, 118, 95, 109, 105, 110), i + 8, 95, 112, 111, 114), i + 12, 116), i + 13, 61);
fn k_pmax(s: ints, i: int) -> ints = w1(w1(w4(w8(s, i, 112, 97, 115, 118, 95, 109, 97, 120), i + 8, 95, 112, 111, 114), i + 12, 116), i + 13, 61);
fn k_anon(s: ints, i: int) -> ints = w1(w8(w8(s, i, 97, 110, 111, 110, 121, 109, 111, 117), i + 8, 115, 95, 101, 110, 97, 98, 108, 101), i + 16, 61);
fn k_chroot(s: ints, i: int) -> ints = w1(w1(w8(w8(s, i, 99, 104, 114, 111, 111, 116, 95, 108), i + 8, 111, 99, 97, 108, 95, 117, 115, 101), i + 16, 114), i + 17, 61);

fn rec(s: ints, idx: int, n: int, exp: int) -> ints =
    let s1 = check_cfg(s, n) in
    let got = (rd(s1, 1) == 0) ? 1 : 0 in
    let ok = (got == exp) ? 1 : 0 in
    let p = rd(s1, 500) in
    let f = rd(s1, 501) in
    let s2 = wr(s1, 400 + idx, ok) in
    let s3 = wr(s2, 500, p + ok) in
    wr(s3, 501, f + (1 - ok));

fn run_a(s0: ints) -> ints =
    let s = wr(wr(s0, 500, 0), 501, 0) in
    let s = rec(s, 0, 0, 1) in
    let s = w1(w4(s, 0, 35, 32, 111, 107), 4, 10) in
    let s = rec(s, 1, 5, 1) in
    let s = w4(s, 0, 10, 32, 9, 10) in
    let s = rec(s, 2, 4, 1) in
    let s = w1(t_yes(k_listen(s, 0), 7), 10, 10) in
    let s = rec(s, 3, 11, 1) in
    let s = t_no(k_listen(s, 0), 7) in
    let s = rec(s, 4, 9, 1) in
    let s = w1(w4(k_listen(s, 0), 7, 121, 101, 115, 13), 11, 10) in
    let s = rec(s, 5, 12, 1) in
    let s = w1(w1(w1(k_listen(s, 0), 7, 110), 8, 111), 9, 10) in
    let s = rec(s, 6, 10, 1) in
    let s = w1(t_no(k_anon(s, 0), 17), 19, 10) in
    let s = rec(s, 7, 20, 1) in
    let s = w1(t_yes(k_len(s, 0), 13), 16, 10) in
    let s = rec(s, 8, 17, 1) in
    let s = w1(t_yes(k_wen(s, 0), 13), 16, 10) in
    let s = rec(s, 9, 17, 1) in
    let s = w1(t_yes(k_chroot(s, 0), 18), 21, 10) in
    rec(s, 10, 22, 1);

fn run_b(s0: ints) -> ints =
    let s = w4(k_umask(s0, 0), 12, 48, 50, 50, 10) in
    let s = rec(s, 11, 16, 1) in
    let s = w1(w4(k_umask(s, 0), 12, 48, 48, 50, 50), 16, 10) in
    let s = rec(s, 12, 17, 1) in
    let s = w1(t_no(k_lipv6(s, 0), 12), 14, 10) in
    let s = rec(s, 13, 15, 1) in
    let s = w1(w1(w1(k_lport(s, 0), 12, 50), 13, 49), 14, 10) in
    let s = rec(s, 14, 15, 1) in
    let s = w1(w1(k_lport(s, 0), 12, 49), 13, 10) in
    let s = rec(s, 15, 14, 1) in
    let s = w1(w1(w4(k_lport(s, 0), 12, 54, 53, 53, 51), 16, 53), 17, 10) in
    let s = rec(s, 16, 18, 1) in
    let s = w1(t_yes(k_pen(s, 0), 12), 15, 10) in
    let s = w1(w1(w4(k_pmin(s, 16), 30, 52, 48, 48, 48), 34, 48), 35, 10) in
    let s = w1(w1(w4(k_pmax(s, 36), 50, 52, 48, 49, 48), 54, 48), 55, 10) in
    let s = rec(s, 17, 56, 1) in
    let s = w1(t_yes(k_ssl(s, 0), 11), 14, 10) in
    let s = rec(s, 18, 15, 1) in
    let s = w4(s, 0, 35, 97, 13, 10) in
    let s = w1(w1(t_no(k_ssl(w1(s, 4, 32), 5), 16), 18, 13), 19, 10) in
    rec(s, 19, 20, 1);

fn run_c(s0: ints) -> ints =
    let s = w1(t_yes(w4(s0, 0, 102, 111, 111, 61), 4), 7, 10) in
    let s = rec(s, 20, 8, 0) in
    let s = w1(w1(w1(w4(s, 0, 108, 105, 115, 116), 4, 101), 5, 110), 6, 10) in
    let s = rec(s, 21, 7, 0) in
    let s = rec(s, 22, 6, 0) in
    let s = w1(k_listen(s, 0), 7, 10) in
    let s = rec(s, 23, 8, 0) in
    let s = w1(w1(w4(k_listen(s, 0), 7, 77, 65, 89, 66), 11, 69), 12, 10) in
    let s = rec(s, 24, 13, 0) in
    let s = w1(w1(k_listen(s, 0), 7, 49), 8, 10) in
    let s = rec(s, 25, 9, 0) in
    let s = w1(t_no(k_listen(w1(t_yes(k_listen(s, 0), 7), 10, 10), 11), 18), 20, 10) in
    let s = rec(s, 26, 21, 0) in
    let s = w1(t_yes(k_ssl(w1(t_yes(k_ssl(s, 0), 11), 14, 10), 15), 26), 29, 10) in
    let s = rec(s, 27, 30, 0) in
    let s = w1(w1(k_lport(s, 0), 12, 48), 13, 10) in
    let s = rec(s, 28, 14, 0) in
    let s = w1(w1(w4(k_lport(s, 0), 12, 54, 53, 53, 51), 16, 54), 17, 10) in
    let s = rec(s, 29, 18, 0) in
    let s = w4(k_lport(s, 0), 12, 45, 50, 49, 10) in
    let s = rec(s, 30, 16, 0) in
    let s = w4(k_lport(s, 0), 12, 50, 49, 97, 10) in
    rec(s, 31, 16, 0);

fn run_d(s0: ints) -> ints =
    let s = w1(w1(w1(w4(k_lport(s0, 0), 12, 49, 48, 48, 48), 16, 48), 17, 48), 18, 10) in
    let s = rec(s, 32, 19, 0) in
    let s = w4(k_umask(s, 0), 12, 48, 56, 56, 10) in
    let s = rec(s, 33, 16, 0) in
    let s = w1(w1(w1(k_umask(s, 0), 12, 50), 13, 50), 14, 10) in
    let s = rec(s, 34, 15, 0) in
    let s = w1(w1(w4(k_umask(s, 0), 12, 48, 48, 48, 50), 16, 50), 17, 10) in
    let s = rec(s, 35, 18, 0) in
    let s = w1(t_yes(w8(s, 0, 108, 105, 115, 116, 101, 110, 32, 61), 8), 11, 10) in
    let s = rec(s, 36, 12, 0) in
    let s = w1(t_yes(w1(k_listen(s, 0), 7, 32), 8), 11, 10) in
    let s = rec(s, 37, 12, 0) in
    let s = w1(w1(t_yes(k_listen(s, 0), 7), 10, 13), 11, 35) in
    let s = rec(s, 38, 12, 0) in
    let s = w1(t_yes(k_listen(s, 0), 7), 10, 13) in
    let s = rec(s, 39, 11, 0) in
    let s = w1(w1(w1(w8(s, 0, 76, 73, 83, 84, 69, 78, 61, 89), 8, 69), 9, 83), 10, 10) in
    let s = rec(s, 40, 11, 0) in
    let s = w1(t_yes(k_listen(w1(s, 0, 64), 1), 8), 11, 10) in
    let s = rec(s, 41, 12, 0) in
    let s = w1(w1(k_pmin(s, 0), 14, 48), 15, 10) in
    let s = rec(s, 42, 16, 0) in
    let s = w1(w1(w4(k_pmax(s, 0), 14, 55, 48, 48, 48), 18, 48), 19, 10) in
    let s = rec(s, 43, 20, 0) in
    let s1 = wr(wr(s, 502, 0), 503, 0) in
    let s2 = iterate(sum_ok, 44, s1, 0) in
    let p = rd(s2, 502) in
    let f = rd(s2, 503) in
    let t = p + f in
    let a = (f == 0 && p == 44) ? 1 : 0 in
    wr(wr(wr(wr(wr(s2, 0, 1448298068), 1, p), 2, f), 3, t), 4, a);

fn sum_ok(s: ints, i: int, p: int) -> ints =
    let ok = rd(s, 400 + i) in
    let sp = rd(s, 502) in
    let sf = rd(s, 503) in
    wr(wr(s, 502, sp + ok), 503, sf + (1 - ok));

fn main(s: ints) -> ints = run_d(run_c(run_b(run_a(s))));
