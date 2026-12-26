// Pure-GS zero-libc validator for systemd.netdev(5) [NetDev]+[Tunnel] Kind=ip6tnl
// Magic: 1229993556 (0x49503654 "IP6T")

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
fn is_hex(c: int) -> int = (is_digit(c) == 1 || (c >= 65 && c <= 70) || (c >= 97 && c <= 102)) ? 1 : 0;
fn is_addr_ch(c: int) -> int = (is_hex(c) == 1 || c == 58 || c == 46) ? 1 : 0;
fn is_ctrl(c: int) -> int =
    ((c >= 0 && c < 32 && c != 9 && c != 10 && c != 13) || c == 127) ? 1 : 0;
fn is_name_first(c: int) -> int = (is_alnum(c) == 1 || c == 95) ? 1 : 0;
fn is_name_ch(c: int) -> int = (is_alnum(c) == 1 || c == 95 || c == 45 || c == 46) ? 1 : 0;

fn m_s_nd(s: ints, n: int) -> int = (n == 8 && ints_get(s, 200, 0) == 91 && ints_get(s, 201, 0) == 78 && ints_get(s, 202, 0) == 101 && ints_get(s, 203, 0) == 116 && ints_get(s, 204, 0) == 68 && ints_get(s, 205, 0) == 101 && ints_get(s, 206, 0) == 118 && ints_get(s, 207, 0) == 93) ? 1 : 0;
fn m_s_tn(s: ints, n: int) -> int = (n == 8 && ints_get(s, 200, 0) == 91 && ints_get(s, 201, 0) == 84 && ints_get(s, 202, 0) == 117 && ints_get(s, 203, 0) == 110 && ints_get(s, 204, 0) == 110 && ints_get(s, 205, 0) == 101 && ints_get(s, 206, 0) == 108 && ints_get(s, 207, 0) == 93) ? 1 : 0;
fn m_k_name(s: ints, n: int) -> int = (n == 4 && ints_get(s, 200, 0) == 78 && ints_get(s, 201, 0) == 97 && ints_get(s, 202, 0) == 109 && ints_get(s, 203, 0) == 101) ? 1 : 0;
fn m_k_kind(s: ints, n: int) -> int = (n == 4 && ints_get(s, 200, 0) == 75 && ints_get(s, 201, 0) == 105 && ints_get(s, 202, 0) == 110 && ints_get(s, 203, 0) == 100) ? 1 : 0;
fn m_k_mtu(s: ints, n: int) -> int = (n == 8 && ints_get(s, 200, 0) == 77 && ints_get(s, 201, 0) == 84 && ints_get(s, 202, 0) == 85 && ints_get(s, 203, 0) == 66 && ints_get(s, 204, 0) == 121 && ints_get(s, 205, 0) == 116 && ints_get(s, 206, 0) == 101 && ints_get(s, 207, 0) == 115) ? 1 : 0;
fn m_k_desc(s: ints, n: int) -> int = (n == 11 && ints_get(s, 200, 0) == 68 && ints_get(s, 201, 0) == 101 && ints_get(s, 202, 0) == 115 && ints_get(s, 203, 0) == 99 && ints_get(s, 204, 0) == 114 && ints_get(s, 205, 0) == 105 && ints_get(s, 206, 0) == 112 && ints_get(s, 207, 0) == 116 && ints_get(s, 208, 0) == 105 && ints_get(s, 209, 0) == 111 && ints_get(s, 210, 0) == 110) ? 1 : 0;
fn m_k_local(s: ints, n: int) -> int = (n == 5 && ints_get(s, 200, 0) == 76 && ints_get(s, 201, 0) == 111 && ints_get(s, 202, 0) == 99 && ints_get(s, 203, 0) == 97 && ints_get(s, 204, 0) == 108) ? 1 : 0;
fn m_k_remote(s: ints, n: int) -> int = (n == 6 && ints_get(s, 200, 0) == 82 && ints_get(s, 201, 0) == 101 && ints_get(s, 202, 0) == 109 && ints_get(s, 203, 0) == 111 && ints_get(s, 204, 0) == 116 && ints_get(s, 205, 0) == 101) ? 1 : 0;
fn m_k_ttl(s: ints, n: int) -> int = (n == 3 && ints_get(s, 200, 0) == 84 && ints_get(s, 201, 0) == 84 && ints_get(s, 202, 0) == 76) ? 1 : 0;
fn m_k_tos(s: ints, n: int) -> int = (n == 3 && ints_get(s, 200, 0) == 84 && ints_get(s, 201, 0) == 79 && ints_get(s, 202, 0) == 83) ? 1 : 0;
fn m_k_elim(s: ints, n: int) -> int = (n == 18 && ints_get(s, 200, 0) == 69 && ints_get(s, 201, 0) == 110 && ints_get(s, 202, 0) == 99 && ints_get(s, 203, 0) == 97 && ints_get(s, 204, 0) == 112 && ints_get(s, 205, 0) == 115 && ints_get(s, 206, 0) == 117 && ints_get(s, 207, 0) == 108 && ints_get(s, 208, 0) == 97 && ints_get(s, 209, 0) == 116 && ints_get(s, 210, 0) == 105 && ints_get(s, 211, 0) == 111 && ints_get(s, 212, 0) == 110 && ints_get(s, 213, 0) == 76 && ints_get(s, 214, 0) == 105 && ints_get(s, 215, 0) == 109 && ints_get(s, 216, 0) == 105 && ints_get(s, 217, 0) == 116) ? 1 : 0;
fn m_k_fl(s: ints, n: int) -> int = (n == 13 && ints_get(s, 200, 0) == 73 && ints_get(s, 201, 0) == 80 && ints_get(s, 202, 0) == 118 && ints_get(s, 203, 0) == 54 && ints_get(s, 204, 0) == 70 && ints_get(s, 205, 0) == 108 && ints_get(s, 206, 0) == 111 && ints_get(s, 207, 0) == 119 && ints_get(s, 208, 0) == 76 && ints_get(s, 209, 0) == 97 && ints_get(s, 210, 0) == 98 && ints_get(s, 211, 0) == 101 && ints_get(s, 212, 0) == 108) ? 1 : 0;
fn m_k_cdscp(s: ints, n: int) -> int = (n == 8 && ints_get(s, 200, 0) == 67 && ints_get(s, 201, 0) == 111 && ints_get(s, 202, 0) == 112 && ints_get(s, 203, 0) == 121 && ints_get(s, 204, 0) == 68 && ints_get(s, 205, 0) == 83 && ints_get(s, 206, 0) == 67 && ints_get(s, 207, 0) == 80) ? 1 : 0;
fn m_k_indep(s: ints, n: int) -> int = (n == 11 && ints_get(s, 200, 0) == 73 && ints_get(s, 201, 0) == 110 && ints_get(s, 202, 0) == 100 && ints_get(s, 203, 0) == 101 && ints_get(s, 204, 0) == 112 && ints_get(s, 205, 0) == 101 && ints_get(s, 206, 0) == 110 && ints_get(s, 207, 0) == 100 && ints_get(s, 208, 0) == 101 && ints_get(s, 209, 0) == 110 && ints_get(s, 210, 0) == 116) ? 1 : 0;
fn m_k_mode(s: ints, n: int) -> int = (n == 4 && ints_get(s, 200, 0) == 77 && ints_get(s, 201, 0) == 111 && ints_get(s, 202, 0) == 100 && ints_get(s, 203, 0) == 101) ? 1 : 0;
fn m_v_ip6tnl(s: ints, base: int, n: int) -> int = (n == 6 && ints_get(s, base + 0, 0) == 105 && ints_get(s, base + 1, 0) == 112 && ints_get(s, base + 2, 0) == 54 && ints_get(s, base + 3, 0) == 116 && ints_get(s, base + 4, 0) == 110 && ints_get(s, base + 5, 0) == 108) ? 1 : 0;
fn m_v_any(s: ints, base: int, n: int) -> int = (n == 3 && ints_get(s, base + 0, 0) == 97 && ints_get(s, base + 1, 0) == 110 && ints_get(s, base + 2, 0) == 121) ? 1 : 0;
fn m_v_inherit(s: ints, base: int, n: int) -> int = (n == 7 && ints_get(s, base + 0, 0) == 105 && ints_get(s, base + 1, 0) == 110 && ints_get(s, base + 2, 0) == 104 && ints_get(s, base + 3, 0) == 101 && ints_get(s, base + 4, 0) == 114 && ints_get(s, base + 5, 0) == 105 && ints_get(s, base + 6, 0) == 116) ? 1 : 0;
fn m_v_none(s: ints, base: int, n: int) -> int = (n == 4 && ints_get(s, base + 0, 0) == 110 && ints_get(s, base + 1, 0) == 111 && ints_get(s, base + 2, 0) == 110 && ints_get(s, base + 3, 0) == 101) ? 1 : 0;
fn m_v_yes(s: ints, base: int, n: int) -> int = (n == 3 && ints_get(s, base + 0, 0) == 121 && ints_get(s, base + 1, 0) == 101 && ints_get(s, base + 2, 0) == 115) ? 1 : 0;
fn m_v_no(s: ints, base: int, n: int) -> int = (n == 2 && ints_get(s, base + 0, 0) == 110 && ints_get(s, base + 1, 0) == 111) ? 1 : 0;
fn m_v_true(s: ints, base: int, n: int) -> int = (n == 4 && ints_get(s, base + 0, 0) == 116 && ints_get(s, base + 1, 0) == 114 && ints_get(s, base + 2, 0) == 117 && ints_get(s, base + 3, 0) == 101) ? 1 : 0;
fn m_v_false(s: ints, base: int, n: int) -> int = (n == 5 && ints_get(s, base + 0, 0) == 102 && ints_get(s, base + 1, 0) == 97 && ints_get(s, base + 2, 0) == 108 && ints_get(s, base + 3, 0) == 115 && ints_get(s, base + 4, 0) == 101) ? 1 : 0;
fn m_v_1(s: ints, base: int, n: int) -> int = (n == 1 && ints_get(s, base + 0, 0) == 49) ? 1 : 0;
fn m_v_0(s: ints, base: int, n: int) -> int = (n == 1 && ints_get(s, base + 0, 0) == 48) ? 1 : 0;
fn m_v_ip6ip6(s: ints, base: int, n: int) -> int = (n == 6 && ints_get(s, base + 0, 0) == 105 && ints_get(s, base + 1, 0) == 112 && ints_get(s, base + 2, 0) == 54 && ints_get(s, base + 3, 0) == 105 && ints_get(s, base + 4, 0) == 112 && ints_get(s, base + 5, 0) == 54) ? 1 : 0;
fn m_v_ipip6(s: ints, base: int, n: int) -> int = (n == 5 && ints_get(s, base + 0, 0) == 105 && ints_get(s, base + 1, 0) == 112 && ints_get(s, base + 2, 0) == 105 && ints_get(s, base + 3, 0) == 112 && ints_get(s, base + 4, 0) == 54) ? 1 : 0;

fn is_bool_val(s: ints, base: int, n: int) -> int =
    (m_v_yes(s, base, n) == 1 || m_v_no(s, base, n) == 1 || m_v_true(s, base, n) == 1 || m_v_false(s, base, n) == 1 || m_v_1(s, base, n) == 1 || m_v_0(s, base, n) == 1) ? 1 : 0;

fn pow2(bit: int) -> int =
    (bit == 0) ? 1 : (bit == 1) ? 2 : (bit == 2) ? 4 : (bit == 3) ? 8 :
    (bit == 4) ? 16 : (bit == 5) ? 32 : (bit == 6) ? 64 : (bit == 7) ? 128 :
    (bit == 8) ? 256 : (bit == 9) ? 512 : (bit == 10) ? 1024 : (bit == 11) ? 2048 : 4096;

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

fn sec_tn(s: ints) -> ints =
    (ints_get(s, 14, 0) == 1) ? ints_set(s, 11, 12) :
    let s1 = ints_set(s, 14, 1) in
    let s2 = ints_set(s1, 12, 2) in
    ints_set(s2, 10, 1);

fn close_sec(s: ints) -> ints =
    let n = ints_get(s, 23, 0) in
    (m_s_nd(s, n) == 1) ? sec_nd(s) :
    (m_s_tn(s, n) == 1) ? sec_tn(s) :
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
        (sec == 2 && m_k_local(s, n) == 1) ? 5 :
        (sec == 2 && m_k_remote(s, n) == 1) ? 6 :
        (sec == 2 && m_k_ttl(s, n) == 1) ? 7 :
        (sec == 2 && m_k_tos(s, n) == 1) ? 8 :
        (sec == 2 && m_k_elim(s, n) == 1) ? 9 :
        (sec == 2 && m_k_fl(s, n) == 1) ? 10 :
        (sec == 2 && m_k_cdscp(s, n) == 1) ? 11 :
        (sec == 2 && m_k_indep(s, n) == 1) ? 12 :
        (sec == 2 && m_k_mode(s, n) == 1) ? 13 :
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
    let s8 = ints_set(s7, 30, 1) in
    let s9 = ints_set(s8, 31, 1) in
    ints_set(s9, 10, 4);

fn finish_val(s: ints) -> ints =
    let kid = ints_get(s, 24, 0) in
    let vlen = ints_get(s, 25, 0) in
    let num = ints_get(s, 19, 0) in
    let all_dig = ints_get(s, 20, 0) in
    let name_ok = ints_get(s, 21, 0) in
    let addr_ok = (ints_get(s, 30, 0) == 1 && vlen >= 2 && vlen <= 39) ? 1 : 0 in
    let hex_ok = (ints_get(s, 31, 0) == 1 && vlen >= 1 && vlen <= 5) ? 1 : 0 in
    (vlen == 0) ? ints_set(s, 11, 23) :
    (kid == 1) ? ((vlen >= 1 && vlen <= 15 && name_ok == 1) ? ints_set(s, 26, 1) : ints_set(s, 11, 16)) :
    (kid == 2) ? ((m_v_ip6tnl(s, 350, vlen) == 1) ? ints_set(s, 16, 1) : ints_set(s, 11, 17)) :
    (kid == 3) ? ((all_dig == 1 && num >= 68 && num <= 65535) ? s : ints_set(s, 11, 18)) :
    (kid == 4) ? ((vlen >= 1 && vlen <= 64) ? s : ints_set(s, 11, 19)) :
    (kid == 5) ? ((m_v_any(s, 350, vlen) == 1 || addr_ok == 1) ? s : ints_set(s, 11, 20)) :
    (kid == 6) ? ((m_v_any(s, 350, vlen) == 1 || addr_ok == 1) ? s : ints_set(s, 11, 21)) :
    (kid == 7) ? ((all_dig == 1 && num >= 0 && num <= 255) ? s : ints_set(s, 11, 28)) :
    (kid == 8) ? ((m_v_inherit(s, 350, vlen) == 1 || (all_dig == 1 && num >= 0 && num <= 255)) ? s : ints_set(s, 11, 29)) :
    (kid == 9) ? ((m_v_none(s, 350, vlen) == 1 || (all_dig == 1 && num >= 0 && num <= 255)) ? s : ints_set(s, 11, 30)) :
    (kid == 10) ? ((m_v_inherit(s, 350, vlen) == 1 || hex_ok == 1) ? s : ints_set(s, 11, 31)) :
    (kid == 11) ? ((is_bool_val(s, 350, vlen) == 1) ? s : ints_set(s, 11, 32)) :
    (kid == 12) ? ((is_bool_val(s, 350, vlen) == 1) ? s : ints_set(s, 11, 33)) :
    (kid == 13) ? ((m_v_ip6ip6(s, 350, vlen) == 1 || m_v_ipip6(s, 350, vlen) == 1 || m_v_any(s, 350, vlen) == 1) ? s : ints_set(s, 11, 34)) :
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
    let s3 = (is_ws(c) == 1) ? s2 : ((is_digit(c) == 1 && num < 1000000) ? ints_set(s2, 19, num * 10 + (c - 48)) : ints_set(s2, 20, 0)) in
    let nok = (vlen == 0) ? is_name_first(c) : ((name_ok == 1 && is_name_ch(c) == 1) ? 1 : 0) in
    let s4 = (is_ws(c) == 1) ? s3 : ints_set(s3, 21, nok) in
    let s5 = (is_ws(c) == 1) ? s4 : ints_set(s4, 25, vlen + 1) in
    let s6 = (is_ws(c) == 1 || is_addr_ch(c) == 1) ? s5 : ints_set(s5, 30, 0) in
    let s7 = (is_ws(c) == 1 || is_hex(c) == 1) ? s6 : ints_set(s6, 31, 0) in
    ints_set(s7, 10, 5);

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
    let h_nd = ints_get(s, 13, 0) in
    let h_kind = ints_get(s, 16, 0) in
    let h_name = ints_get(s, 26, 0) in
    (err != 0) ? s :
    (h_nd == 0) ? ints_set(s, 11, 24) :
    (h_name == 0 || h_kind == 0) ? ints_set(s, 11, 25) :
    s;

fn validate(s: ints, n: int) -> ints =
    let s0 = ints_set(s, 10, 0) in
    let s1 = ints_set(s0, 11, 0) in
    let s2 = ints_set(s1, 12, 0) in
    let s3 = ints_set(s2, 13, 0) in
    let s4 = ints_set(s3, 14, 0) in
    let s5 = ints_set(s4, 16, 0) in
    let s6 = ints_set(s5, 22, 0) in
    let s7 = ints_set(s6, 26, 0) in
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
fn vec_0(s: ints) -> ints = rec_vec(w1(w1(w8(w8(w8(w8(s,0,91,78,101,116,68,101,118,93),8,10,78,97,109,101,61,105,112),16,54,116,110,108,48,10,75,105),24,110,100,61,105,112,54,116,110),32,108),33,10), 0, 34, 0);
fn vec_1(s: ints) -> ints = rec_vec(w8(w8(w8(w8(w8(w8(s,0,91,78,101,116,68,101,118,93),8,10,78,97,109,101,61,105,112),16,54,116,110,108,49,10,75,105),24,110,100,61,105,112,54,116,110),32,108,10,77,84,85,66,121,116),40,101,115,61,49,52,53,50,10), 1, 48, 0);
fn vec_2(s: ints) -> ints = rec_vec(w1(w1(w4(w8(w8(w8(w8(w8(s,0,91,78,101,116,68,101,118,93),8,10,78,97,109,101,61,105,112),16,54,116,110,108,50,10,75,105),24,110,100,61,105,112,54,116,110),32,108,10,77,84,85,66,121,116),40,101,115,61,54),44,56),45,10), 2, 46, 0);
fn vec_3(s: ints) -> ints = rec_vec(w1(w8(w8(w8(w8(w8(w8(s,0,91,78,101,116,68,101,118,93),8,10,78,97,109,101,61,105,112),16,54,116,110,108,51,10,75,105),24,110,100,61,105,112,54,116,110),32,108,10,77,84,85,66,121,116),40,101,115,61,54,53,53,51,53),48,10), 3, 49, 0);
fn vec_4(s: ints) -> ints = rec_vec(w1(w1(w8(w8(w8(w8(w8(w8(w8(s,0,91,78,101,116,68,101,118,93),8,10,78,97,109,101,61,105,112),16,54,116,110,108,52,10,75,105),24,110,100,61,105,112,54,116,110),32,108,10,68,101,115,99,114,105),40,112,116,105,111,110,61,73,80),48,118,54,32,116,117,110,110,101),56,108),57,10), 4, 58, 0);
fn vec_5(s: ints) -> ints = rec_vec(w1(w1(w4(w8(w8(w8(w8(w8(w8(w8(w8(w8(s,0,91,78,101,116,68,101,118,93),8,10,78,97,109,101,61,105,112),16,54,116,53,10,75,105,110,100),24,61,105,112,54,116,110,108,10),32,91,84,117,110,110,101,108,93),40,10,76,111,99,97,108,61,50),48,48,48,49,58,100,98,56,58),56,58,49,10,82,101,109,111,116),64,101,61,50,48,48,49,58,100),72,98,56,58,58),76,50),77,10), 5, 78, 0);
fn vec_6(s: ints) -> ints = rec_vec(w1(w1(w4(w8(w8(w8(w8(w8(w8(w8(s,0,91,78,101,116,68,101,118,93),8,10,78,97,109,101,61,105,112),16,54,116,54,10,75,105,110,100),24,61,105,112,54,116,110,108,10),32,91,84,117,110,110,101,108,93),40,10,76,111,99,97,108,61,97),48,110,121,10,82,101,109,111,116),56,101,61,58,58),60,49),61,10), 6, 62, 0);
fn vec_7(s: ints) -> ints = rec_vec(w4(w8(w8(w8(w8(w8(w8(w8(s,0,91,78,101,116,68,101,118,93),8,10,78,97,109,101,61,105,112),16,54,116,55,10,75,105,110,100),24,61,105,112,54,116,110,108,10),32,91,84,117,110,110,101,108,93),40,10,84,84,76,61,54,52,10),48,84,79,83,61,105,110,104,101),56,114,105,116,10), 7, 60, 0);
fn vec_8(s: ints) -> ints = rec_vec(w1(w1(w1(w4(w8(w8(w8(w8(w8(w8(s,0,91,78,101,116,68,101,118,93),8,10,78,97,109,101,61,105,112),16,54,116,56,10,75,105,110,100),24,61,105,112,54,116,110,108,10),32,91,84,117,110,110,101,108,93),40,10,84,84,76,61,48,10,84),48,79,83,61,49),52,56),53,52),54,10), 8, 55, 0);
fn vec_9(s: ints) -> ints = rec_vec(w1(w1(w4(w8(w8(w8(w8(w8(w8(w8(s,0,91,78,101,116,68,101,118,93),8,10,78,97,109,101,61,105,112),16,54,116,57,10,75,105,110,100),24,61,105,112,54,116,110,108,10),32,91,84,117,110,110,101,108,93),40,10,69,110,99,97,112,115,117),48,108,97,116,105,111,110,76,105),56,109,105,116,61),60,52),61,10), 9, 62, 0);
fn vec_10(s: ints) -> ints = rec_vec(w1(w1(w8(w8(w8(w8(w8(w8(w8(w8(s,0,91,78,101,116,68,101,118,93),8,10,78,97,109,101,61,105,112),16,54,116,49,48,10,75,105,110),24,100,61,105,112,54,116,110,108),32,10,91,84,117,110,110,101,108),40,93,10,69,110,99,97,112,115),48,117,108,97,116,105,111,110,76),56,105,109,105,116,61,110,111,110),64,101),65,10), 10, 66, 0);
fn vec_11(s: ints) -> ints = rec_vec(w8(w8(w8(w8(w8(w8(w8(w8(s,0,91,78,101,116,68,101,118,93),8,10,78,97,109,101,61,105,112),16,54,116,49,49,10,75,105,110),24,100,61,105,112,54,116,110,108),32,10,91,84,117,110,110,101,108),40,93,10,73,80,118,54,70,108),48,111,119,76,97,98,101,108,61),56,105,110,104,101,114,105,116,10), 11, 64, 0);
fn vec_12(s: ints) -> ints = rec_vec(w1(w1(w4(w8(w8(w8(w8(w8(w8(w8(s,0,91,78,101,116,68,101,118,93),8,10,78,97,109,101,61,105,112),16,54,116,49,50,10,75,105,110),24,100,61,105,112,54,116,110,108),32,10,91,84,117,110,110,101,108),40,93,10,73,80,118,54,70,108),48,111,119,76,97,98,101,108,61),56,49,97,50,98),60,51),61,10), 12, 62, 0);
fn vec_13(s: ints) -> ints = rec_vec(w1(w1(w4(w8(w8(w8(w8(w8(w8(w8(w8(s,0,91,78,101,116,68,101,118,93),8,10,78,97,109,101,61,105,112),16,54,116,49,51,10,75,105,110),24,100,61,105,112,54,116,110,108),32,10,91,84,117,110,110,101,108),40,93,10,67,111,112,121,68,83),48,67,80,61,121,101,115,10,73),56,110,100,101,112,101,110,100,101),64,110,116,61,110),68,111),69,10), 13, 70, 0);
fn vec_14(s: ints) -> ints = rec_vec(w1(w1(w8(w8(w8(w8(w8(w8(w8(w8(w8(s,0,91,78,101,116,68,101,118,93),8,10,78,97,109,101,61,105,112),16,54,116,49,52,10,75,105,110),24,100,61,105,112,54,116,110,108),32,10,91,84,117,110,110,101,108),40,93,10,67,111,112,121,68,83),48,67,80,61,116,114,117,101,10),56,73,110,100,101,112,101,110,100),64,101,110,116,61,102,97,108,115),72,101),73,10), 14, 74, 0);
fn vec_15(s: ints) -> ints = rec_vec(w1(w1(w4(w8(w8(w8(w8(w8(w8(s,0,91,78,101,116,68,101,118,93),8,10,78,97,109,101,61,105,112),16,54,116,49,53,10,75,105,110),24,100,61,105,112,54,116,110,108),32,10,91,84,117,110,110,101,108),40,93,10,77,111,100,101,61,105),48,112,54,105,112),52,54),53,10), 15, 54, 0);
fn vec_16(s: ints) -> ints = rec_vec(w1(w4(w8(w8(w8(w8(w8(w8(s,0,91,78,101,116,68,101,118,93),8,10,78,97,109,101,61,105,112),16,54,116,49,54,10,75,105,110),24,100,61,105,112,54,116,110,108),32,10,91,84,117,110,110,101,108),40,93,10,77,111,100,101,61,105),48,112,105,112,54),52,10), 16, 53, 0);
fn vec_17(s: ints) -> ints = rec_vec(w8(w8(w8(w8(w8(w8(w8(s,0,91,78,101,116,68,101,118,93),8,13,10,78,97,109,101,61,105),16,112,54,116,49,55,13,10,75),24,105,110,100,61,105,112,54,116),32,110,108,13,10,91,84,117,110),40,110,101,108,93,13,10,77,111),48,100,101,61,97,110,121,13,10), 17, 56, 0);
fn vec_18(s: ints) -> ints = rec_vec(w8(w8(w8(w8(w8(w8(w8(w8(s,0,35,32,99,109,116,10,91,78),8,101,116,68,101,118,93,10,78),16,97,109,101,61,97,95,98,45),24,49,46,48,10,75,105,110,100),32,61,105,112,54,116,110,108,10),40,59,32,115,101,109,105,10,91),48,84,117,110,110,101,108,93,10),56,84,84,76,61,50,53,53,10), 18, 64, 0);
fn vec_19(s: ints) -> ints = rec_vec(s, 19, 0, 24);
fn vec_20(s: ints) -> ints = rec_vec(w1(w1(w1(w4(w8(s,0,35,32,111,110,108,121,32,99),8,111,109,109,101),12,110),13,116),14,10), 20, 15, 24);
fn vec_21(s: ints) -> ints = rec_vec(w1(w4(w8(w8(s,0,91,84,117,110,110,101,108,93),8,10,77,111,100,101,61,105,112),16,54,105,112,54),20,10), 21, 21, 24);
fn vec_22(s: ints) -> ints = rec_vec(w1(w1(w8(w8(w8(w8(w8(s,0,91,78,101,116,68,101,118,93),8,10,78,97,109,101,61,105,112),16,54,116,48,10,75,105,110,100),24,61,105,112,54,116,110,108,10),32,91,85,110,107,110,111,119,110),40,93),41,10), 22, 42, 11);
fn vec_23(s: ints) -> ints = rec_vec(w1(w1(w1(w4(w8(w8(w8(s,0,91,78,101,116,68,101,118,10),8,78,97,109,101,61,105,112,54),16,116,48,10,75,105,110,100,61),24,105,112,54,116),28,110),29,108),30,10), 23, 31, 11);
fn vec_24(s: ints) -> ints = rec_vec(w1(w8(w8(w8(w8(w8(s,0,91,78,101,116,68,101,118,93),8,10,78,97,109,101,61,105,112),16,54,116,48,10,75,105,110,100),24,61,105,112,54,116,110,108,10),32,91,78,101,116,68,101,118,93),40,10), 24, 41, 12);
fn vec_25(s: ints) -> ints = rec_vec(w1(w1(w8(w8(w8(w8(w8(w8(s,0,91,78,101,116,68,101,118,93),8,10,78,97,109,101,61,105,112),16,54,116,48,10,75,105,110,100),24,61,105,112,54,116,110,108,10),32,91,84,117,110,110,101,108,93),40,10,91,84,117,110,110,101,108),48,93),49,10), 25, 50, 12);
fn vec_26(s: ints) -> ints = rec_vec(w4(w8(w8(s,0,78,97,109,101,61,105,112,54),8,116,48,10,91,78,101,116,68),16,101,118,93,10), 26, 20, 13);
fn vec_27(s: ints) -> ints = rec_vec(w1(w8(w8(s,0,91,78,101,116,68,101,118,93),8,10,70,111,111,61,98,97,114),16,10), 27, 17, 14);
fn vec_28(s: ints) -> ints = rec_vec(w1(w8(w8(w8(w8(w8(w8(s,0,91,78,101,116,68,101,118,93),8,10,78,97,109,101,61,105,112),16,54,116,48,10,75,105,110,100),24,61,105,112,54,116,110,108,10),32,91,84,117,110,110,101,108,93),40,10,70,111,111,61,98,97,114),48,10), 28, 49, 14);
fn vec_29(s: ints) -> ints = rec_vec(w1(w1(w1(w8(w8(w8(w8(w8(s,0,91,78,101,116,68,101,118,93),8,10,78,97,109,101,61,105,112),16,54,116,48,10,78,97,109,101),24,61,105,112,54,116,49,10,75),32,105,110,100,61,105,112,54,116),40,110),41,108),42,10), 29, 43, 15);
fn vec_30(s: ints) -> ints = rec_vec(w1(w4(w8(w8(w8(w8(w8(w8(s,0,91,78,101,116,68,101,118,93),8,10,78,97,109,101,61,105,112),16,54,116,48,10,75,105,110,100),24,61,105,112,54,116,110,108,10),32,91,84,117,110,110,101,108,93),40,10,84,84,76,61,49,10,84),48,84,76,61,50),52,10), 30, 53, 15);
fn vec_31(s: ints) -> ints = rec_vec(w1(w1(w1(w4(w8(w8(w8(w8(w8(s,0,91,78,101,116,68,101,118,93),8,10,78,97,109,101,61,116,111),16,111,108,111,110,103,105,110,116),24,101,114,102,97,99,101,110,97),32,109,101,10,75,105,110,100,61),40,105,112,54,116),44,110),45,108),46,10), 31, 47, 16);
fn vec_32(s: ints) -> ints = rec_vec(w1(w4(w8(w8(w8(s,0,91,78,101,116,68,101,118,93),8,10,78,97,109,101,61,105,112),16,54,116,48,10,75,105,110,100),24,61,103,114,101),28,10), 32, 29, 17);
fn vec_33(s: ints) -> ints = rec_vec(w4(w8(w8(w8(w8(w8(s,0,91,78,101,116,68,101,118,93),8,10,78,97,109,101,61,105,112),16,54,116,48,10,75,105,110,100),24,61,105,112,54,116,110,108,10),32,77,84,85,66,121,116,101,115),40,61,54,55,10), 33, 44, 18);
fn vec_34(s: ints) -> ints = rec_vec(w1(w1(w1(w4(w8(w8(w8(w8(w8(s,0,91,78,101,116,68,101,118,93),8,10,78,97,109,101,61,105,112),16,54,116,48,10,75,105,110,100),24,61,105,112,54,116,110,108,10),32,77,84,85,66,121,116,101,115),40,61,54,53,53),44,51),45,54),46,10), 34, 47, 18);
fn vec_35(s: ints) -> ints = rec_vec(w1(w8(w8(w8(w8(w8(w8(w8(s,0,91,78,101,116,68,101,118,93),8,10,78,97,109,101,61,105,112),16,54,116,48,10,75,105,110,100),24,61,105,112,54,116,110,108,10),32,91,84,117,110,110,101,108,93),40,10,76,111,99,97,108,61,98),48,97,100,95,104,111,115,116,33),56,10), 35, 57, 20);
fn vec_36(s: ints) -> ints = rec_vec(w4(w8(w8(w8(w8(w8(w8(s,0,91,78,101,116,68,101,118,93),8,10,78,97,109,101,61,105,112),16,54,116,48,10,75,105,110,100),24,61,105,112,54,116,110,108,10),32,91,84,117,110,110,101,108,93),40,10,82,101,109,111,116,101,61),48,120,121,122,10), 36, 52, 21);
fn vec_37(s: ints) -> ints = rec_vec(w1(w1(w8(w8(w8(s,0,91,78,101,116,68,101,118,93),8,10,78,97,109,101,10,75,105),16,110,100,61,105,112,54,116,110),24,108),25,10), 37, 26, 22);
fn vec_38(s: ints) -> ints = rec_vec(w1(w1(w1(w8(w8(w8(s,0,91,78,101,116,68,101,118,93),8,10,78,97,109,101,61,10,75),16,105,110,100,61,105,112,54,116),24,110),25,108),26,10), 38, 27, 23);
fn vec_39(s: ints) -> ints = rec_vec(w4(w8(w8(s,0,91,78,101,116,68,101,118,93),8,10,78,97,109,101,61,105,112),16,54,116,48,10), 39, 20, 25);
fn vec_40(s: ints) -> ints = rec_vec(w1(w8(w8(w8(w8(w8(w8(s,0,91,78,101,116,68,101,118,93),8,10,78,97,109,101,61,105,112),16,54,116,48,10,75,105,110,100),24,61,105,112,54,116,110,108,10),32,91,84,117,110,110,101,108,93),40,10,84,84,76,61,50,53,54),48,10), 40, 49, 28);
fn vec_41(s: ints) -> ints = rec_vec(w1(w1(w8(w8(w8(w8(w8(w8(s,0,91,78,101,116,68,101,118,93),8,10,78,97,109,101,61,105,112),16,54,116,48,10,75,105,110,100),24,61,105,112,54,116,110,108,10),32,91,84,117,110,110,101,108,93),40,10,84,79,83,61,97,117,116),48,111),49,10), 41, 50, 29);
fn vec_42(s: ints) -> ints = rec_vec(w8(w8(w8(w8(w8(w8(w8(w8(s,0,91,78,101,116,68,101,118,93),8,10,78,97,109,101,61,105,112),16,54,116,48,10,75,105,110,100),24,61,105,112,54,116,110,108,10),32,91,84,117,110,110,101,108,93),40,10,69,110,99,97,112,115,117),48,108,97,116,105,111,110,76,105),56,109,105,116,61,50,53,54,10), 42, 64, 30);
fn vec_43(s: ints) -> ints = rec_vec(w4(w8(w8(w8(w8(w8(w8(w8(s,0,91,78,101,116,68,101,118,93),8,10,78,97,109,101,61,105,112),16,54,116,48,10,75,105,110,100),24,61,105,112,54,116,110,108,10),32,91,84,117,110,110,101,108,93),40,10,73,80,118,54,70,108,111),48,119,76,97,98,101,108,61,122),56,122,122,122,10), 43, 60, 31);
fn vec_44(s: ints) -> ints = rec_vec(w8(w8(w8(w8(w8(w8(w8(s,0,91,78,101,116,68,101,118,93),8,10,78,97,109,101,61,105,112),16,54,116,48,10,75,105,110,100),24,61,105,112,54,116,110,108,10),32,91,84,117,110,110,101,108,93),40,10,67,111,112,121,68,83,67),48,80,61,109,97,121,98,101,10), 44, 56, 32);
fn vec_45(s: ints) -> ints = rec_vec(w1(w1(w8(w8(w8(w8(w8(w8(s,0,91,78,101,116,68,101,118,93),8,10,78,97,109,101,61,105,112),16,54,116,48,10,75,105,110,100),24,61,105,112,54,116,110,108,10),32,91,84,117,110,110,101,108,93),40,10,77,111,100,101,61,103,114),48,101),49,10), 45, 50, 34);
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
    vec_15(t14);
fn run_b(s: ints) -> ints =
    let t16 = vec_16(s) in
    let t17 = vec_17(t16) in
    let t18 = vec_18(t17) in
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
    let s0 = ints_set(s, 0, 1229993556) in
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

