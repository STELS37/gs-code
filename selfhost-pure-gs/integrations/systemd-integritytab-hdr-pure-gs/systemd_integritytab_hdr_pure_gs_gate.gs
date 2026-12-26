// Pure-GS zero-libc validator for systemd integritytab(5) /etc/integritytab
// Magic: 1229866068 (0x494E5447 "INTG")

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
fn is_upper(c: int) -> int = (c >= 65 && c <= 90) ? 1 : 0;
fn is_lower(c: int) -> int = (c >= 97 && c <= 122) ? 1 : 0;
fn is_alpha(c: int) -> int = (is_upper(c) == 1 || is_lower(c) == 1) ? 1 : 0;
fn is_alnum(c: int) -> int = (is_alpha(c) == 1 || is_digit(c) == 1) ? 1 : 0;
fn is_hex(c: int) -> int =
    (is_digit(c) == 1 || (c >= 65 && c <= 70) || (c >= 97 && c <= 102)) ? 1 : 0;
fn is_ctrl(c: int) -> int =
    ((c >= 0 && c < 32 && c != 9 && c != 10 && c != 13) || c == 127) ? 1 : 0;

fn is_vol_first(c: int) -> int = (is_alnum(c) == 1 || c == 95) ? 1 : 0;
fn is_vol_ch(c: int) -> int =
    (is_alnum(c) == 1 || c == 95 || c == 45 || c == 46) ? 1 : 0;
fn is_dev_ch(c: int) -> int =
    (is_alnum(c) == 1 || c == 95 || c == 45 || c == 46 || c == 47) ? 1 : 0;

fn gt(s: ints, i: int) -> int = ints_get(s, 200 + i, 0);

fn m_none(s: ints, base: int, n: int) -> int = (n == 4 && ints_get(s, base + 0, 0) == 110 && ints_get(s, base + 1, 0) == 111 && ints_get(s, base + 2, 0) == 110 && ints_get(s, base + 3, 0) == 101) ? 1 : 0;
fn m_k_int(s: ints, base: int, n: int) -> int = (n == 9 && ints_get(s, base + 0, 0) == 105 && ints_get(s, base + 1, 0) == 110 && ints_get(s, base + 2, 0) == 116 && ints_get(s, base + 3, 0) == 101 && ints_get(s, base + 4, 0) == 103 && ints_get(s, base + 5, 0) == 114 && ints_get(s, base + 6, 0) == 105 && ints_get(s, base + 7, 0) == 116 && ints_get(s, base + 8, 0) == 121) ? 1 : 0;
fn m_k_bs(s: ints, base: int, n: int) -> int = (n == 10 && ints_get(s, base + 0, 0) == 98 && ints_get(s, base + 1, 0) == 108 && ints_get(s, base + 2, 0) == 111 && ints_get(s, base + 3, 0) == 99 && ints_get(s, base + 4, 0) == 107 && ints_get(s, base + 5, 0) == 45 && ints_get(s, base + 6, 0) == 115 && ints_get(s, base + 7, 0) == 105 && ints_get(s, base + 8, 0) == 122 && ints_get(s, base + 9, 0) == 101) ? 1 : 0;
fn m_k_jw(s: ints, base: int, n: int) -> int = (n == 17 && ints_get(s, base + 0, 0) == 106 && ints_get(s, base + 1, 0) == 111 && ints_get(s, base + 2, 0) == 117 && ints_get(s, base + 3, 0) == 114 && ints_get(s, base + 4, 0) == 110 && ints_get(s, base + 5, 0) == 97 && ints_get(s, base + 6, 0) == 108 && ints_get(s, base + 7, 0) == 45 && ints_get(s, base + 8, 0) == 119 && ints_get(s, base + 9, 0) == 97 && ints_get(s, base + 10, 0) == 116 && ints_get(s, base + 11, 0) == 101 && ints_get(s, base + 12, 0) == 114 && ints_get(s, base + 13, 0) == 109 && ints_get(s, base + 14, 0) == 97 && ints_get(s, base + 15, 0) == 114 && ints_get(s, base + 16, 0) == 107) ? 1 : 0;
fn m_k_spb(s: ints, base: int, n: int) -> int = (n == 15 && ints_get(s, base + 0, 0) == 115 && ints_get(s, base + 1, 0) == 101 && ints_get(s, base + 2, 0) == 99 && ints_get(s, base + 3, 0) == 116 && ints_get(s, base + 4, 0) == 111 && ints_get(s, base + 5, 0) == 114 && ints_get(s, base + 6, 0) == 115 && ints_get(s, base + 7, 0) == 45 && ints_get(s, base + 8, 0) == 112 && ints_get(s, base + 9, 0) == 101 && ints_get(s, base + 10, 0) == 114 && ints_get(s, base + 11, 0) == 45 && ints_get(s, base + 12, 0) == 98 && ints_get(s, base + 13, 0) == 105 && ints_get(s, base + 14, 0) == 116) ? 1 : 0;
fn m_k_jct(s: ints, base: int, n: int) -> int = (n == 19 && ints_get(s, base + 0, 0) == 106 && ints_get(s, base + 1, 0) == 111 && ints_get(s, base + 2, 0) == 117 && ints_get(s, base + 3, 0) == 114 && ints_get(s, base + 4, 0) == 110 && ints_get(s, base + 5, 0) == 97 && ints_get(s, base + 6, 0) == 108 && ints_get(s, base + 7, 0) == 45 && ints_get(s, base + 8, 0) == 99 && ints_get(s, base + 9, 0) == 111 && ints_get(s, base + 10, 0) == 109 && ints_get(s, base + 11, 0) == 109 && ints_get(s, base + 12, 0) == 105 && ints_get(s, base + 13, 0) == 116 && ints_get(s, base + 14, 0) == 45 && ints_get(s, base + 15, 0) == 116 && ints_get(s, base + 16, 0) == 105 && ints_get(s, base + 17, 0) == 109 && ints_get(s, base + 18, 0) == 101) ? 1 : 0;
fn m_k_dd(s: ints, base: int, n: int) -> int = (n == 11 && ints_get(s, base + 0, 0) == 100 && ints_get(s, base + 1, 0) == 97 && ints_get(s, base + 2, 0) == 116 && ints_get(s, base + 3, 0) == 97 && ints_get(s, base + 4, 0) == 45 && ints_get(s, base + 5, 0) == 100 && ints_get(s, base + 6, 0) == 101 && ints_get(s, base + 7, 0) == 118 && ints_get(s, base + 8, 0) == 105 && ints_get(s, base + 9, 0) == 99 && ints_get(s, base + 10, 0) == 101) ? 1 : 0;
fn m_f_ad(s: ints, base: int, n: int) -> int = (n == 14 && ints_get(s, base + 0, 0) == 97 && ints_get(s, base + 1, 0) == 108 && ints_get(s, base + 2, 0) == 108 && ints_get(s, base + 3, 0) == 111 && ints_get(s, base + 4, 0) == 119 && ints_get(s, base + 5, 0) == 45 && ints_get(s, base + 6, 0) == 100 && ints_get(s, base + 7, 0) == 105 && ints_get(s, base + 8, 0) == 115 && ints_get(s, base + 9, 0) == 99 && ints_get(s, base + 10, 0) == 97 && ints_get(s, base + 11, 0) == 114 && ints_get(s, base + 12, 0) == 100 && ints_get(s, base + 13, 0) == 115) ? 1 : 0;
fn m_f_fp(s: ints, base: int, n: int) -> int = (n == 11 && ints_get(s, base + 0, 0) == 102 && ints_get(s, base + 1, 0) == 105 && ints_get(s, base + 2, 0) == 120 && ints_get(s, base + 3, 0) == 45 && ints_get(s, base + 4, 0) == 112 && ints_get(s, base + 5, 0) == 97 && ints_get(s, base + 6, 0) == 100 && ints_get(s, base + 7, 0) == 100 && ints_get(s, base + 8, 0) == 105 && ints_get(s, base + 9, 0) == 110 && ints_get(s, base + 10, 0) == 103) ? 1 : 0;
fn m_f_nj(s: ints, base: int, n: int) -> int = (n == 10 && ints_get(s, base + 0, 0) == 110 && ints_get(s, base + 1, 0) == 111 && ints_get(s, base + 2, 0) == 45 && ints_get(s, base + 3, 0) == 106 && ints_get(s, base + 4, 0) == 111 && ints_get(s, base + 5, 0) == 117 && ints_get(s, base + 6, 0) == 114 && ints_get(s, base + 7, 0) == 110 && ints_get(s, base + 8, 0) == 97 && ints_get(s, base + 9, 0) == 108) ? 1 : 0;
fn m_f_njc(s: ints, base: int, n: int) -> int = (n == 16 && ints_get(s, base + 0, 0) == 110 && ints_get(s, base + 1, 0) == 111 && ints_get(s, base + 2, 0) == 45 && ints_get(s, base + 3, 0) == 106 && ints_get(s, base + 4, 0) == 111 && ints_get(s, base + 5, 0) == 117 && ints_get(s, base + 6, 0) == 114 && ints_get(s, base + 7, 0) == 110 && ints_get(s, base + 8, 0) == 97 && ints_get(s, base + 9, 0) == 108 && ints_get(s, base + 10, 0) == 45 && ints_get(s, base + 11, 0) == 99 && ints_get(s, base + 12, 0) == 114 && ints_get(s, base + 13, 0) == 121 && ints_get(s, base + 14, 0) == 112 && ints_get(s, base + 15, 0) == 116) ? 1 : 0;
fn m_f_njm(s: ints, base: int, n: int) -> int = (n == 14 && ints_get(s, base + 0, 0) == 110 && ints_get(s, base + 1, 0) == 111 && ints_get(s, base + 2, 0) == 45 && ints_get(s, base + 3, 0) == 106 && ints_get(s, base + 4, 0) == 111 && ints_get(s, base + 5, 0) == 117 && ints_get(s, base + 6, 0) == 114 && ints_get(s, base + 7, 0) == 110 && ints_get(s, base + 8, 0) == 97 && ints_get(s, base + 9, 0) == 108 && ints_get(s, base + 10, 0) == 45 && ints_get(s, base + 11, 0) == 109 && ints_get(s, base + 12, 0) == 97 && ints_get(s, base + 13, 0) == 99) ? 1 : 0;
fn m_f_bm(s: ints, base: int, n: int) -> int = (n == 6 && ints_get(s, base + 0, 0) == 98 && ints_get(s, base + 1, 0) == 105 && ints_get(s, base + 2, 0) == 116 && ints_get(s, base + 3, 0) == 109 && ints_get(s, base + 4, 0) == 97 && ints_get(s, base + 5, 0) == 112) ? 1 : 0;
fn m_a_crc32(s: ints, base: int, n: int) -> int = (n == 5 && ints_get(s, base + 0, 0) == 99 && ints_get(s, base + 1, 0) == 114 && ints_get(s, base + 2, 0) == 99 && ints_get(s, base + 3, 0) == 51 && ints_get(s, base + 4, 0) == 50) ? 1 : 0;
fn m_a_crc32c(s: ints, base: int, n: int) -> int = (n == 6 && ints_get(s, base + 0, 0) == 99 && ints_get(s, base + 1, 0) == 114 && ints_get(s, base + 2, 0) == 99 && ints_get(s, base + 3, 0) == 51 && ints_get(s, base + 4, 0) == 50 && ints_get(s, base + 5, 0) == 99) ? 1 : 0;
fn m_a_sha1(s: ints, base: int, n: int) -> int = (n == 4 && ints_get(s, base + 0, 0) == 115 && ints_get(s, base + 1, 0) == 104 && ints_get(s, base + 2, 0) == 97 && ints_get(s, base + 3, 0) == 49) ? 1 : 0;
fn m_a_sha256(s: ints, base: int, n: int) -> int = (n == 6 && ints_get(s, base + 0, 0) == 115 && ints_get(s, base + 1, 0) == 104 && ints_get(s, base + 2, 0) == 97 && ints_get(s, base + 3, 0) == 50 && ints_get(s, base + 4, 0) == 53 && ints_get(s, base + 5, 0) == 54) ? 1 : 0;
fn m_a_h256(s: ints, base: int, n: int) -> int = (n == 11 && ints_get(s, base + 0, 0) == 104 && ints_get(s, base + 1, 0) == 109 && ints_get(s, base + 2, 0) == 97 && ints_get(s, base + 3, 0) == 99 && ints_get(s, base + 4, 0) == 45 && ints_get(s, base + 5, 0) == 115 && ints_get(s, base + 6, 0) == 104 && ints_get(s, base + 7, 0) == 97 && ints_get(s, base + 8, 0) == 50 && ints_get(s, base + 9, 0) == 53 && ints_get(s, base + 10, 0) == 54) ? 1 : 0;
fn m_a_h512(s: ints, base: int, n: int) -> int = (n == 11 && ints_get(s, base + 0, 0) == 104 && ints_get(s, base + 1, 0) == 109 && ints_get(s, base + 2, 0) == 97 && ints_get(s, base + 3, 0) == 99 && ints_get(s, base + 4, 0) == 45 && ints_get(s, base + 5, 0) == 115 && ints_get(s, base + 6, 0) == 104 && ints_get(s, base + 7, 0) == 97 && ints_get(s, base + 8, 0) == 53 && ints_get(s, base + 9, 0) == 49 && ints_get(s, base + 10, 0) == 50) ? 1 : 0;

fn seen_hit(s: ints, h1: int, h2: int, cnt: int) -> int =
    ((cnt > 0 && ints_get(s, 600, 0) == h1 && ints_get(s, 610, 0) == h2) ||
     (cnt > 1 && ints_get(s, 601, 0) == h1 && ints_get(s, 611, 0) == h2) ||
     (cnt > 2 && ints_get(s, 602, 0) == h1 && ints_get(s, 612, 0) == h2) ||
     (cnt > 3 && ints_get(s, 603, 0) == h1 && ints_get(s, 613, 0) == h2) ||
     (cnt > 4 && ints_get(s, 604, 0) == h1 && ints_get(s, 614, 0) == h2) ||
     (cnt > 5 && ints_get(s, 605, 0) == h1 && ints_get(s, 615, 0) == h2) ||
     (cnt > 6 && ints_get(s, 606, 0) == h1 && ints_get(s, 616, 0) == h2) ||
     (cnt > 7 && ints_get(s, 607, 0) == h1 && ints_get(s, 617, 0) == h2)) ? 1 : 0;

fn save_seen(s: ints, h1: int, h2: int, cnt: int) -> ints =
    (cnt >= 8) ? s :
    let s1 = ints_set(s, 600 + cnt, h1) in
    let s2 = ints_set(s1, 610 + cnt, h2) in
    ints_set(s2, 20, cnt + 1);

fn mod_p(x: int, p: int) -> int = x - (x / p) * p;

fn update_vol_hash(s: ints, c: int) -> ints =
    let h1 = mod_p(ints_get(s, 18, 0) * 31 + c, 65521) in
    let h2 = mod_p(ints_get(s, 19, 0) * 131 + c, 65519) in
    let s1 = ints_set(s, 18, h1) in
    ints_set(s1, 19, h2);

fn is_uuid_pfx(s: ints, tlen: int) -> int =
    (tlen >= 13 && gt(s, 0) == 85 && gt(s, 1) == 85 && gt(s, 2) == 73 && gt(s, 3) == 68 && gt(s, 4) == 61) ? 1 : 0;

fn is_puuid_pfx(s: ints, tlen: int) -> int =
    (tlen >= 17 && gt(s, 0) == 80 && gt(s, 1) == 65 && gt(s, 2) == 82 && gt(s, 3) == 84 &&
     gt(s, 4) == 85 && gt(s, 5) == 85 && gt(s, 6) == 73 && gt(s, 7) == 68 && gt(s, 8) == 61) ? 1 : 0;

fn is_alg_ok(s: ints, base: int, n: int) -> int =
    (m_a_crc32(s, base, n) == 1 || m_a_crc32c(s, base, n) == 1 || m_a_sha1(s, base, n) == 1 ||
     m_a_sha256(s, base, n) == 1 || m_a_h256(s, base, n) == 1 || m_a_h512(s, base, n) == 1) ? 1 : 0;

fn is_flag_ok(s: ints, n: int) -> int =
    (m_f_ad(s, 200, n) == 1 || m_f_fp(s, 200, n) == 1 || m_f_nj(s, 200, n) == 1 ||
     m_f_njc(s, 200, n) == 1 || m_f_njm(s, 200, n) == 1 || m_f_bm(s, 200, n) == 1) ? 1 : 0;

fn finish_opt_item(s: ints) -> ints =
    let eq = ints_get(s, 21, 0) in
    let klen = ints_get(s, 22, 0) in
    let vstart = ints_get(s, 23, 0) in
    let vlen = ints_get(s, 24, 0) in
    let num = ints_get(s, 25, 0) in
    let all_dig = ints_get(s, 26, 0) in
    let has_dd = ints_get(s, 27, 0) in
    let s_rst = ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(s, 21, 0), 22, 0), 23, 0), 24, 0), 25, 0), 26, 1) in
    let s_rst2 = ints_set(s_rst, 27, 0) in
    let s_rst3 = ints_set(s_rst2, 12, 0) in
    (eq == 0) ? ((is_flag_ok(s, klen) == 1) ? s_rst3 : ints_set(s, 11, 14)) :
    (m_k_int(s, 200, klen) == 1) ? ((is_alg_ok(s, 200 + vstart, vlen) == 1) ? s_rst3 : ints_set(s, 11, 15)) :
    (m_k_bs(s, 200, klen) == 1) ? ((vlen >= 1 && all_dig == 1 && num > 0) ? s_rst3 : ints_set(s, 11, 15)) :
    (m_k_jw(s, 200, klen) == 1) ? ((vlen >= 1 && all_dig == 1 && num >= 0 && num <= 100) ? s_rst3 : ints_set(s, 11, 15)) :
    (m_k_spb(s, 200, klen) == 1) ? ((vlen >= 1 && all_dig == 1 && num > 0) ? s_rst3 : ints_set(s, 11, 15)) :
    (m_k_jct(s, 200, klen) == 1) ? ((vlen >= 1 && all_dig == 1 && num > 0) ? s_rst3 : ints_set(s, 11, 15)) :
    (m_k_dd(s, 200, klen) == 1) ? ((vlen >= 2 && ints_get(s, 200 + vstart, 0) == 47 && has_dd == 0) ? s_rst3 : ints_set(s, 11, 15)) :
    ints_set(s, 11, 14);

fn check_tok_vol(s: ints) -> ints =
    let tlen = ints_get(s, 12, 0) in
    let ok = ints_get(s, 15, 0) in
    let h1 = ints_get(s, 18, 0) in
    let h2 = ints_get(s, 19, 0) in
    let cnt = ints_get(s, 20, 0) in
    (tlen < 1 || tlen > 32 || ok == 0) ? ints_set(s, 11, 11) :
    (seen_hit(s, h1, h2, cnt) == 1) ? ints_set(s, 11, 21) :
    let s1 = save_seen(s, h1, h2, cnt) in
    ints_set(s1, 12, 0);

fn check_tok_dev(s: ints, err_code: int) -> ints =
    let tlen = ints_get(s, 12, 0) in
    let ok = ints_get(s, 15, 0) in
    let c0 = gt(s, 0) in
    let is_abs = (tlen >= 2 && c0 == 47 && ok == 1) ? 1 : 0 in
    let is_u = (is_uuid_pfx(s, tlen) == 1 && ok == 1) ? 1 : 0 in
    let is_p = (is_puuid_pfx(s, tlen) == 1 && ok == 1) ? 1 : 0 in
    (is_abs == 1 || is_u == 1 || is_p == 1) ? ints_set(s, 12, 0) :
    ints_set(s, 11, err_code);

fn check_tok_key(s: ints) -> ints =
    let tlen = ints_get(s, 12, 0) in
    let ok = ints_get(s, 15, 0) in
    let c0 = gt(s, 0) in
    let is_dash = (tlen == 1 && c0 == 45) ? 1 : 0 in
    let is_n = m_none(s, 200, tlen) in
    let is_abs = (tlen >= 2 && c0 == 47 && ok == 1) ? 1 : 0 in
    (is_dash == 1 || is_n == 1 || is_abs == 1) ? ints_set(s, 12, 0) :
    ints_set(s, 11, 13);

fn finish_tok(s: ints) -> ints =
    let err = ints_get(s, 11, 0) in
    let fidx = ints_get(s, 13, 0) in
    (err != 0) ? s :
    (fidx == 1) ? check_tok_vol(s) :
    (fidx == 2) ? check_tok_dev(s, 12) :
    (fidx == 3) ? check_tok_key(s) :
    (fidx == 4) ? finish_opt_item(s) :
    ints_set(s, 11, 16);

fn finish_line(s: ints) -> ints =
    let err = ints_get(s, 11, 0) in
    let fidx = ints_get(s, 13, 0) in
    let rows = ints_get(s, 14, 0) in
    (err != 0) ? s :
    (fidx < 3) ? ints_set(s, 11, 17) :
    let s1 = ints_set(s, 14, rows + 1) in
    let s2 = ints_set(s1, 13, 0) in
    ints_set(s2, 12, 0);

fn init_tok(s: ints, new_fidx: int, c: int) -> ints =
    let s1 = ints_set(s, 200, c) in
    let s2 = ints_set(s1, 12, 1) in
    let s3 = ints_set(s2, 13, new_fidx) in
    let s4 = ints_set(s3, 10, 2) in
    let s5 = ints_set(s4, 16, c) in
    let s6 = ints_set(s5, 18, mod_p(c, 65521)) in
    let s7 = ints_set(s6, 19, mod_p(c, 65519)) in
    let ok0 =
        (new_fidx == 1) ? is_vol_first(c) :
        (new_fidx == 2) ? is_dev_ch(c) :
        (new_fidx == 3) ? is_dev_ch(c) :
        1
    in
    let s8 = ints_set(s7, 15, ok0) in
    let s9 = ints_set(s8, 21, 0) in
    let s10 = ints_set(s9, 22, 1) in
    let s11 = ints_set(s10, 23, 0) in
    let s12 = ints_set(s11, 24, 0) in
    let s13 = ints_set(s12, 25, 0) in
    let s14 = ints_set(s13, 26, 1) in
    let s15 = ints_set(s14, 27, 0) in
    (new_fidx == 4 && c == 44) ? ints_set(s15, 11, 14) : s15;

fn step_bol(s: ints, c: int) -> ints =
    (is_ws(c) == 1) ? s :
    (c == 35) ? ints_set(s, 10, 1) :
    (c == 13) ? ints_set(s, 10, 5) :
    (c == 10) ? s :
    init_tok(s, 1, c);

fn step_cmt(s: ints, c: int) -> ints =
    (c == 13) ? ints_set(s, 10, 5) :
    (c == 10) ? ints_set(s, 10, 0) :
    s;

fn append_opt_ch(s: ints, tlen: int, c: int) -> ints =
    let prev = ints_get(s, 16, 0) in
    let eq = ints_get(s, 21, 0) in
    let klen = ints_get(s, 22, 0) in
    let vlen = ints_get(s, 24, 0) in
    let num = ints_get(s, 25, 0) in
    let has_dd = ints_get(s, 27, 0) in
    let s1 = ints_set(s, 200 + tlen, c) in
    let s2 = ints_set(s1, 12, tlen + 1) in
    let s3 = ints_set(s2, 16, c) in
    (c == 44) ? ((tlen == 0) ? ints_set(s3, 11, 14) : finish_opt_item(s3)) :
    (c == 61 && eq == 0) ?
        let sa = ints_set(s3, 21, 1) in
        let sb = ints_set(sa, 23, tlen + 1) in
        let sc = ints_set(sb, 24, 0) in
        let sd = ints_set(sc, 25, 0) in
        ints_set(sd, 26, 1) :
    (eq == 0) ? ints_set(s3, 22, klen + 1) :
    let sa = ints_set(s3, 24, vlen + 1) in
    let sb = (is_digit(c) == 1 && num < 10000000) ? ints_set(sa, 25, num * 10 + (c - 48)) : ints_set(sa, 26, 0) in
    (prev == 46 && c == 46) ? ints_set(sb, 27, 1) : sb;

fn append_norm_ch(s: ints, tlen: int, c: int) -> ints =
    let fidx = ints_get(s, 13, 0) in
    let prev = ints_get(s, 16, 0) in
    let ok = ints_get(s, 15, 0) in
    let bad_dd = (prev == 46 && c == 46) ? 1 : 0 in
    let ch_ok =
        (fidx == 1) ? is_vol_ch(c) :
        (fidx == 2) ? (((is_dev_ch(c) == 1 || c == 61) && bad_dd == 0) ? 1 : 0) :
        (fidx == 3) ? ((is_dev_ch(c) == 1 && bad_dd == 0) ? 1 : 0) :
        0
    in
    let nok = (ok == 1 && ch_ok == 1) ? 1 : 0 in
    let s1 = ints_set(s, 200 + tlen, c) in
    let s2 = ints_set(s1, 12, tlen + 1) in
    let s3 = ints_set(s2, 16, c) in
    let s4 = ints_set(s3, 15, nok) in
    (fidx == 1) ? update_vol_hash(s4, c) : s4;

fn step_tok(s: ints, c: int) -> ints =
    let tlen = ints_get(s, 12, 0) in
    let fidx = ints_get(s, 13, 0) in
    (is_ws(c) == 1) ? ints_set(finish_tok(s), 10, 3) :
    (c == 13) ? ints_set(finish_tok(s), 10, 4) :
    (c == 10) ? ints_set(finish_line(finish_tok(s)), 10, 0) :
    (tlen >= 64) ? ints_set(s, 11, 14) :
    (fidx == 4) ? append_opt_ch(s, tlen, c) :
    append_norm_ch(s, tlen, c);

fn step_gap(s: ints, c: int) -> ints =
    let fidx = ints_get(s, 13, 0) in
    (is_ws(c) == 1) ? s :
    (c == 13) ? ints_set(s, 10, 4) :
    (c == 10) ? ints_set(finish_line(s), 10, 0) :
    (fidx >= 4) ? ints_set(s, 11, 16) :
    init_tok(s, fidx + 1, c);

fn step_cr_data(s: ints, c: int) -> ints =
    (c == 10) ? ints_set(finish_line(s), 10, 0) :
    ints_set(s, 11, 19);

fn step_cr_nop(s: ints, c: int) -> ints =
    (c == 10) ? ints_set(s, 10, 0) :
    ints_set(s, 11, 19);

fn step_char(s: ints, i: int, p: int) -> ints =
    let err = ints_get(s, 11, 0) in
    let phase = ints_get(s, 10, 0) in
    let c = ints_get(s, 500 + i, 0) in
    (err != 0) ? s :
    (is_ctrl(c) == 1) ? ints_set(s, 11, 20) :
    (phase == 0) ? step_bol(s, c) :
    (phase == 1) ? step_cmt(s, c) :
    (phase == 2) ? step_tok(s, c) :
    (phase == 3) ? step_gap(s, c) :
    (phase == 4) ? step_cr_data(s, c) :
    step_cr_nop(s, c);

fn finalize(s: ints) -> ints =
    let err = ints_get(s, 11, 0) in
    let phase = ints_get(s, 10, 0) in
    let s1 =
        (err != 0) ? s :
        (phase == 2) ? finish_line(finish_tok(s)) :
        (phase == 3) ? finish_line(s) :
        (phase == 4 || phase == 5) ? ints_set(s, 11, 19) :
        s
    in
    let e2 = ints_get(s1, 11, 0) in
    let rows = ints_get(s1, 14, 0) in
    (e2 != 0) ? s1 :
    (rows == 0) ? ints_set(s1, 11, 18) :
    s1;

fn validate(s: ints, n: int) -> ints =
    let s0 = ints_set(s, 10, 0) in
    let s1 = ints_set(s0, 11, 0) in
    let s2 = ints_set(s1, 12, 0) in
    let s3 = ints_set(s2, 13, 0) in
    let s4 = ints_set(s3, 14, 0) in
    let s5 = ints_set(s4, 20, 0) in
    let s6 = iterate(step_char, n, s5, 0) in
    let s7 = step_char(ints_set(s6, 500 + n, 10), n, 0) in
    finalize(s7);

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
fn vec_0(s: ints) -> ints = rec_vec(w1(w8(w8(s,0,104,111,109,101,32,47,100,101),8,118,47,115,100,97,50,32,45),16,10), 0, 17, 0);
fn vec_1(s: ints) -> ints = rec_vec(w1(w8(w8(w8(s,0,100,97,116,97,32,47,100,101),8,118,47,110,118,109,101,48,110),16,49,112,51,32,110,111,110,101),24,10), 1, 25, 0);
fn vec_2(s: ints) -> ints = rec_vec(w8(w8(w8(w8(s,0,118,97,114,32,47,100,101,118),8,47,118,100,97,50,32,47,101),16,116,99,47,107,101,121,115,47),24,118,97,114,46,107,101,121,10), 2, 32, 0);
fn vec_3(s: ints) -> ints = rec_vec(w8(w8(w8(w8(w8(w8(s,0,97,112,112,32,85,85,73,68),8,61,49,50,51,52,53,54,55),16,56,45,49,50,51,52,45,49),24,50,51,52,45,49,50,51,52),32,45,49,50,51,52,53,54,55),40,56,57,97,98,99,32,45,10), 3, 48, 0);
fn vec_4(s: ints) -> ints = rec_vec(w4(w8(w8(w8(w8(w8(w8(s,0,115,114,118,32,80,65,82,84),8,85,85,73,68,61,97,98,99),16,100,101,102,48,49,45,50,51),24,52,53,45,54,55,56,57,45),32,97,98,99,100,45,101,102,48),40,49,50,51,52,53,54,55,56),48,57,32,45,10), 4, 52, 0);
fn vec_5(s: ints) -> ints = rec_vec(w8(w8(w8(w8(s,0,118,49,32,47,100,101,118,47),8,115,100,97,49,32,45,32,105),16,110,116,101,103,114,105,116,121),24,61,99,114,99,51,50,99,10), 5, 32, 0);
fn vec_6(s: ints) -> ints = rec_vec(w8(w8(w8(w8(s,0,118,50,32,47,100,101,118,47),8,115,100,97,49,32,45,32,105),16,110,116,101,103,114,105,116,121),24,61,115,104,97,50,53,54,10), 6, 32, 0);
fn vec_7(s: ints) -> ints = rec_vec(w1(w1(w1(w8(w8(w8(w8(w8(s,0,118,51,32,47,100,101,118,47),8,115,100,97,49,32,47,101,116),16,99,47,107,49,32,105,110,116),24,101,103,114,105,116,121,61,104),32,109,97,99,45,115,104,97,50),40,53),41,54),42,10), 7, 43, 0);
fn vec_8(s: ints) -> ints = rec_vec(w1(w1(w1(w4(w8(w8(w8(s,0,118,52,32,47,100,101,118,47),8,115,100,97,49,32,45,32,98),16,108,111,99,107,45,115,105,122),24,101,61,52,48),28,57),29,54),30,10), 8, 31, 0);
fn vec_9(s: ints) -> ints = rec_vec(w4(w8(w8(w8(w8(s,0,118,53,32,47,100,101,118,47),8,115,100,97,49,32,45,32,106),16,111,117,114,110,97,108,45,119),24,97,116,101,114,109,97,114,107),32,61,53,48,10), 9, 36, 0);
fn vec_10(s: ints) -> ints = rec_vec(w1(w1(w8(w8(w8(w8(s,0,118,54,32,47,100,101,118,47),8,115,100,97,49,32,45,32,115),16,101,99,116,111,114,115,45,112),24,101,114,45,98,105,116,61,54),32,52),33,10), 10, 34, 0);
fn vec_11(s: ints) -> ints = rec_vec(w1(w8(w8(w8(w8(w8(w8(w8(w8(w8(w8(w8(s,0,118,55,32,47,100,101,118,47),8,115,100,97,49,32,45,32,105),16,110,116,101,103,114,105,116,121),24,61,115,104,97,50,53,54,44),32,98,108,111,99,107,45,115,105),40,122,101,61,52,48,57,54,44),48,106,111,117,114,110,97,108,45),56,119,97,116,101,114,109,97,114),64,107,61,55,53,44,115,101,99),72,116,111,114,115,45,112,101,114),80,45,98,105,116,61,49,50,56),88,10), 11, 89, 0);
fn vec_12(s: ints) -> ints = rec_vec(w1(w4(w8(w8(w8(w8(w8(w8(s,0,118,56,32,47,100,101,118,47),8,115,100,97,49,32,45,32,97),16,108,108,111,119,45,100,105,115),24,99,97,114,100,115,44,102,105),32,120,45,112,97,100,100,105,110),40,103,44,110,111,45,106,111,117),48,114,110,97,108),52,10), 12, 53, 0);
fn vec_13(s: ints) -> ints = rec_vec(w1(w1(w8(w8(w8(w8(w8(s,0,35,32,104,100,114,10,10,9),8,118,111,108,95,97,9,47,100),16,101,118,47,115,100,98,49,9),24,45,9,105,110,116,101,103,114),32,105,116,121,61,99,114,99,51),40,50),41,10), 13, 42, 0);
fn vec_14(s: ints) -> ints = rec_vec(w1(w1(w1(w8(w8(w8(w8(w8(s,0,35,32,99,114,108,102,13,10),8,118,111,108,95,98,32,47,100),16,101,118,47,115,100,98,50,32),24,45,32,98,108,111,99,107,45),32,115,105,122,101,61,49,48,50),40,52),41,13),42,10), 14, 43, 0);
fn vec_15(s: ints) -> ints = rec_vec(w4(w8(w8(w8(w8(w8(w8(s,0,97,108,112,104,97,32,47,100),8,101,118,47,115,100,97,49,32),16,45,10,98,101,116,97,32,47),24,100,101,118,47,115,100,97,50),32,32,45,32,105,110,116,101,103),40,114,105,116,121,61,115,104,97),48,50,53,54,10), 15, 52, 0);
fn vec_16(s: ints) -> ints = rec_vec(w4(w8(w8(w8(w8(s,0,108,97,115,116,118,111,108,32),8,47,100,101,118,47,115,100,97),16,51,32,45,32,105,110,116,101),24,103,114,105,116,121,61,99,114),32,99,51,50,99), 16, 36, 0);
fn vec_17(s: ints) -> ints = rec_vec(w1(w4(w8(w8(w8(w8(w8(w8(w8(s,0,32,32,118,111,108,46,49,45),8,120,32,47,100,101,118,47,109),16,97,112,112,101,114,47,100,32),24,45,32,98,105,116,109,97,112),32,44,106,111,117,114,110,97,108),40,45,99,111,109,109,105,116,45),48,116,105,109,101,61,49,48,48),56,48,48,32,32),60,10), 17, 61, 0);
fn vec_18(s: ints) -> ints = rec_vec(s, 18, 0, 18);
fn vec_19(s: ints) -> ints = rec_vec(w1(w1(w1(w4(w8(s,0,35,32,111,110,108,121,32,99),8,111,109,109,101),12,110),13,116),14,10), 19, 15, 18);
fn vec_20(s: ints) -> ints = rec_vec(w1(w4(s,0,32,32,10,9),4,10), 20, 5, 18);
fn vec_21(s: ints) -> ints = rec_vec(w1(w8(w8(s,0,46,98,97,100,32,47,100,101),8,118,47,115,100,97,49,32,45),16,10), 21, 17, 11);
fn vec_22(s: ints) -> ints = rec_vec(w1(w8(w8(s,0,45,98,97,100,32,47,100,101),8,118,47,115,100,97,49,32,45),16,10), 22, 17, 11);
fn vec_23(s: ints) -> ints = rec_vec(w1(w8(w8(s,0,98,97,100,36,32,47,100,101),8,118,47,115,100,97,49,32,45),16,10), 23, 17, 11);
fn vec_24(s: ints) -> ints = rec_vec(w1(w8(s,0,118,32,115,100,97,49,32,45),8,10), 24, 9, 12);
fn vec_25(s: ints) -> ints = rec_vec(w1(w8(w8(s,0,118,32,47,100,101,118,47,46),8,46,47,115,100,97,49,32,45),16,10), 25, 17, 12);
fn vec_26(s: ints) -> ints = rec_vec(w1(w4(w8(s,0,118,32,85,85,73,68,61,120),8,121,122,32,45),12,10), 26, 13, 12);
fn vec_27(s: ints) -> ints = rec_vec(w8(w8(s,0,118,32,80,65,82,84,85,85),8,73,68,61,122,122,32,45,10), 27, 16, 12);
fn vec_28(s: ints) -> ints = rec_vec(w4(w8(w8(s,0,118,32,47,100,101,118,47,115),8,100,97,49,32,107,101,121,46),16,98,105,110,10), 28, 20, 13);
fn vec_29(s: ints) -> ints = rec_vec(w1(w1(w4(w8(w8(s,0,118,32,47,100,101,118,47,115),8,100,97,49,32,47,101,116,99),16,47,46,46,47),20,107),21,10), 29, 22, 13);
fn vec_30(s: ints) -> ints = rec_vec(w1(w1(w4(w8(w8(s,0,118,32,47,100,101,118,47,115),8,100,97,49,32,45,32,98,111),16,103,117,115,61),20,49),21,10), 30, 22, 14);
fn vec_31(s: ints) -> ints = rec_vec(w8(w8(w8(w8(s,0,118,32,47,100,101,118,47,115),8,100,97,49,32,45,32,44,105),16,110,116,101,103,114,105,116,121),24,61,99,114,99,51,50,99,10), 31, 32, 14);
fn vec_32(s: ints) -> ints = rec_vec(w8(w8(w8(w8(s,0,118,32,47,100,101,118,47,115),8,100,97,49,32,45,32,105,110),16,116,101,103,114,105,116,121,61),24,99,114,99,51,50,99,44,10), 32, 32, 14);
fn vec_33(s: ints) -> ints = rec_vec(w1(w4(w8(w8(w8(w8(s,0,118,32,47,100,101,118,47,115),8,100,97,49,32,45,32,97,108),16,108,111,119,45,100,105,115,99),24,97,114,100,115,44,44,98,105),32,116,109,97,112),36,10), 33, 37, 14);
fn vec_34(s: ints) -> ints = rec_vec(w4(w8(w8(w8(s,0,118,32,47,100,101,118,47,115),8,100,97,49,32,45,32,105,110),16,116,101,103,114,105,116,121,61),24,109,100,53,10), 34, 28, 15);
fn vec_35(s: ints) -> ints = rec_vec(w1(w8(w8(w8(s,0,118,32,47,100,101,118,47,115),8,100,97,49,32,45,32,105,110),16,116,101,103,114,105,116,121,61),24,10), 35, 25, 15);
fn vec_36(s: ints) -> ints = rec_vec(w1(w4(w8(w8(w8(s,0,118,32,47,100,101,118,47,115),8,100,97,49,32,45,32,98,108),16,111,99,107,45,115,105,122,101),24,61,97,98,99),28,10), 36, 29, 15);
fn vec_37(s: ints) -> ints = rec_vec(w1(w1(w1(w8(w8(w8(s,0,118,32,47,100,101,118,47,115),8,100,97,49,32,45,32,98,108),16,111,99,107,45,115,105,122,101),24,61),25,48),26,10), 37, 27, 15);
fn vec_38(s: ints) -> ints = rec_vec(w4(w8(w8(w8(w8(s,0,118,32,47,100,101,118,47,115),8,100,97,49,32,45,32,106,111),16,117,114,110,97,108,45,119,97),24,116,101,114,109,97,114,107,61),32,49,48,49,10), 38, 36, 15);
fn vec_39(s: ints) -> ints = rec_vec(w8(w8(w8(w8(s,0,118,32,47,100,101,118,47,115),8,100,97,49,32,45,32,115,101),16,99,116,111,114,115,45,112,101),24,114,45,98,105,116,61,120,10), 39, 32, 15);
fn vec_40(s: ints) -> ints = rec_vec(w1(w1(w1(w8(w8(w8(w8(s,0,118,32,47,100,101,118,47,115),8,100,97,49,32,45,32,97,108),16,108,111,119,45,100,105,115,99),24,97,114,100,115,32,101,120,116),32,114),33,97),34,10), 40, 35, 16);
fn vec_41(s: ints) -> ints = rec_vec(w4(w8(s,0,118,32,47,100,101,118,47,115),8,100,97,49,10), 41, 12, 17);
fn vec_42(s: ints) -> ints = rec_vec(w1(w1(s,0,118),1,10), 42, 2, 17);
fn vec_43(s: ints) -> ints = rec_vec(w8(w8(s,0,118,32,47,100,101,118,47,115),8,100,97,49,32,45,13,120,10), 43, 16, 19);
fn vec_44(s: ints) -> ints = rec_vec(w1(w1(w1(w4(w8(s,0,118,32,47,100,101,118,47,115),8,100,97,49,32),12,45),13,0),14,10), 44, 15, 20);
fn vec_45(s: ints) -> ints = rec_vec(w8(w8(w8(w8(s,0,100,117,112,32,47,100,101,118),8,47,115,100,97,49,32,45,10),16,100,117,112,32,47,100,101,118),24,47,115,100,97,50,32,45,10), 45, 32, 21);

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
    let s0 = ints_set(s, 0, 1229866068) in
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
