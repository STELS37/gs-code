// postfix_main_cf_hdr_pure_gs_gate.gs
// Pure-GS zero-libc static ELF64 validator for Postfix /etc/postfix/main.cf
// Magic: 0x50464d43 ("PFMC") = 1346784579
// Geometry: 8192 x int32 LE (32768 B)

fn rd(s: ints, idx: int) -> int = ints_get(s, idx, 0);
fn wr(s: ints, idx: int, v: int) -> ints = ints_set(s, idx, v);

fn fail_s(s: ints, code: int) -> ints =
    let ok = rd(s, 100) in
    (ok == 0) ? s : wr(wr(s, 100, 0), 101, code);

fn is_ws(b: int) -> int = ((b == 32) || (b == 9)) ? 1 : 0;
fn is_ctrl_bad(b: int) -> int = ((b < 32 && b != 9 && b != 10 && b != 13) || b == 127) ? 1 : 0;
fn is_alpha(b: int) -> int = ((b >= 97 && b <= 122) || (b >= 65 && b <= 90)) ? 1 : 0;
fn is_digit(b: int) -> int = (b >= 48 && b <= 57) ? 1 : 0;
fn is_hex(b: int) -> int = (is_digit(b) == 1 || (b >= 97 && b <= 102) || (b >= 65 && b <= 70)) ? 1 : 0;
fn is_key_ch(b: int) -> int = (is_alpha(b) == 1 || is_digit(b) == 1 || b == 95 || b == 45) ? 1 : 0;
fn is_host_ch(b: int) -> int = (is_alpha(b) == 1 || is_digit(b) == 1 || b == 46 || b == 45) ? 1 : 0;
fn is_orig_ch(b: int) -> int = (is_host_ch(b) == 1 || b == 36) ? 1 : 0;
fn is_iface_ch(b: int) -> int = (is_host_ch(b) == 1 || b == 44 || b == 58 || b == 32) ? 1 : 0;
fn is_dest_ch(b: int) -> int = (is_host_ch(b) == 1 || b == 36 || b == 95 || b == 44 || b == 32) ? 1 : 0;
fn is_net_ch(b: int) -> int = (is_hex(b) == 1 || b == 46 || b == 58 || b == 47 || b == 44 || b == 32 || b == 91 || b == 93) ? 1 : 0;
fn is_relay_ch(b: int) -> int = (is_host_ch(b) == 1 || b == 58 || b == 91 || b == 93) ? 1 : 0;
fn is_path_ch(b: int) -> int = (is_alpha(b) == 1 || is_digit(b) == 1 || b == 46 || b == 95 || b == 45 || b == 47) ? 1 : 0;

// Byte-matching helpers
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

// Power-of-two mask for directive id 1..12
fn dir_bit(id: int) -> int =
    (id == 1) ? 1 :
    (id == 2) ? 2 :
    (id == 3) ? 4 :
    (id == 4) ? 8 :
    (id == 5) ? 16 :
    (id == 6) ? 32 :
    (id == 7) ? 64 :
    (id == 8) ? 128 :
    (id == 9) ? 256 :
    (id == 10) ? 512 :
    (id == 11) ? 1024 :
    (id == 12) ? 2048 : 0;

fn bit_set(mask: int, b: int) -> int =
    (((mask / b) % 2) == 1) ? 1 : 0;

// Key lookup at slot 200
fn k_myhostname(s: ints, l: int) -> int =
    (l == 10 && m8(s, 200, 109, 121, 104, 111, 115, 116, 110, 97) == 1 && m2(s, 208, 109, 101) == 1) ? 1 : 0;
fn k_mydomain(s: ints, l: int) -> int =
    (l == 8 && m8(s, 200, 109, 121, 100, 111, 109, 97, 105, 110) == 1) ? 1 : 0;
fn k_myorigin(s: ints, l: int) -> int =
    (l == 8 && m8(s, 200, 109, 121, 111, 114, 105, 103, 105, 110) == 1) ? 1 : 0;
fn k_inet_if(s: ints, l: int) -> int =
    (l == 15 && m8(s, 200, 105, 110, 101, 116, 95, 105, 110, 116) == 1 &&
     m6(s, 208, 101, 114, 102, 97, 99, 101) == 1 && rd(s, 214) == 115) ? 1 : 0;
fn k_inet_pro(s: ints, l: int) -> int =
    (l == 14 && m8(s, 200, 105, 110, 101, 116, 95, 112, 114, 111) == 1 &&
     m6(s, 208, 116, 111, 99, 111, 108, 115) == 1) ? 1 : 0;
fn k_mydest(s: ints, l: int) -> int =
    (l == 13 && m8(s, 200, 109, 121, 100, 101, 115, 116, 105, 110) == 1 &&
     m4(s, 208, 97, 116, 105, 111) == 1 && rd(s, 212) == 110) ? 1 : 0;
fn k_mynet(s: ints, l: int) -> int =
    (l == 10 && m8(s, 200, 109, 121, 110, 101, 116, 119, 111, 114) == 1 && m2(s, 208, 107, 115) == 1) ? 1 : 0;
fn k_relay(s: ints, l: int) -> int =
    (l == 9 && m8(s, 200, 114, 101, 108, 97, 121, 104, 111, 115) == 1 && rd(s, 208) == 116) ? 1 : 0;
fn k_tls_lvl(s: ints, l: int) -> int =
    (l == 24 && m8(s, 200, 115, 109, 116, 112, 100, 95, 116, 108) == 1 &&
     m8(s, 208, 115, 95, 115, 101, 99, 117, 114, 105) == 1 &&
     m8(s, 216, 116, 121, 95, 108, 101, 118, 101, 108) == 1) ? 1 : 0;
fn k_banner(s: ints, l: int) -> int =
    (l == 12 && m8(s, 200, 115, 109, 116, 112, 100, 95, 98, 97) == 1 &&
     m4(s, 208, 110, 110, 101, 114) == 1) ? 1 : 0;
fn k_home_mb(s: ints, l: int) -> int =
    (l == 12 && m8(s, 200, 104, 111, 109, 101, 95, 109, 97, 105) == 1 &&
     m4(s, 208, 108, 98, 111, 120) == 1) ? 1 : 0;
fn k_msg_sz(s: ints, l: int) -> int =
    (l == 18 && m8(s, 200, 109, 101, 115, 115, 97, 103, 101, 95) == 1 &&
     m8(s, 208, 115, 105, 122, 101, 95, 108, 105, 109) == 1 &&
     m2(s, 216, 105, 116) == 1) ? 1 : 0;

fn lookup_dir(s: ints, l: int) -> int =
    (k_myhostname(s, l) == 1) ? 1 :
    (k_mydomain(s, l) == 1) ? 2 :
    (k_myorigin(s, l) == 1) ? 3 :
    (k_inet_if(s, l) == 1) ? 4 :
    (k_inet_pro(s, l) == 1) ? 5 :
    (k_mydest(s, l) == 1) ? 6 :
    (k_mynet(s, l) == 1) ? 7 :
    (k_relay(s, l) == 1) ? 8 :
    (k_tls_lvl(s, l) == 1) ? 9 :
    (k_banner(s, l) == 1) ? 10 :
    (k_home_mb(s, l) == 1) ? 11 :
    (k_msg_sz(s, l) == 1) ? 12 : 0;

// Enum matchers at slot 120
fn is_tls_lvl_val(s: ints, l: int) -> int =
    (l == 3 && m3(s, 120, 109, 97, 121) == 1) ? 1 :
    (l == 4 && m4(s, 120, 110, 111, 110, 101) == 1) ? 1 :
    (l == 7 && m6(s, 120, 101, 110, 99, 114, 121, 112) == 1 && rd(s, 126) == 116) ? 1 : 0;

fn proto_tok_ok(s: ints, tl: int) -> int =
    (tl == 3 && m3(s, 120, 97, 108, 108) == 1) ? 1 :
    (tl == 4 && m4(s, 120, 105, 112, 118, 52) == 1) ? 1 :
    (tl == 4 && m4(s, 120, 105, 112, 118, 54) == 1) ? 1 : 0;

// Slots: 100=ok, 101=err, 102=dir_count, 103=line_mode,
//        104=key_len, 105=val_len/tok_len, 106=dir_id, 107=seen_mask,
//        108=last_cr, 109=tok_count, 110=val_ok, 111=saw_ws,
//        112=num_val, 113=num_lz
fn reset_line(s: ints) -> ints =
    wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 103, 0), 104, 0), 105, 0), 106, 0), 109, 0), 110, 1), 111, 0), 112, 0), 113, 0);

fn bump_dir_count(s: ints) -> ints =
    let dc = rd(s, 102) in wr(s, 102, dc + 1);

fn mark_seen_and_bump(s: ints, id: int) -> ints =
    let mask = rd(s, 107) in
    let b = dir_bit(id) in
    (bit_set(mask, b) == 1) ? fail_s(s, 6) :
    bump_dir_count(wr(s, 107, mask + b));

fn flush_tok(s: ints) -> ints =
    let tl = rd(s, 105) in
    let tc = rd(s, 109) in
    (tl == 0) ? s :
    (proto_tok_ok(s, tl) == 0) ? wr(s, 110, 0) :
    wr(wr(s, 109, tc + 1), 105, 0);

fn finish_kv_proto(s: ints) -> ints =
    let s1 = flush_tok(s) in
    let vok = rd(s1, 110) in
    let tc = rd(s1, 109) in
    (vok == 1 && tc > 0) ? reset_line(mark_seen_and_bump(s1, 5)) : fail_s(s1, 5);

fn finish_kv_single(s: ints, id: int) -> ints =
    let vl = rd(s, 105) in
    let vok = rd(s, 110) in
    let nv = rd(s, 112) in
    let lz = rd(s, 113) in
    let ok_val = (vl <= 0 || vok == 0) ? 0 :
        (id == 9) ? is_tls_lvl_val(s, vl) :
        (id == 12) ? ((lz == 0 && nv >= 1024 && nv <= 2147483647) ? 1 : 0) : 1 in
    (ok_val == 1) ? reset_line(mark_seen_and_bump(s, id)) : fail_s(s, 5);

fn finish_kv(s: ints) -> ints =
    let id = rd(s, 106) in
    (id == 0) ? fail_s(s, 4) :
    (id == 5) ? finish_kv_proto(s) :
    finish_kv_single(s, id);

fn push_key(s: ints, b: int) -> ints =
    let kl = rd(s, 104) in
    (kl >= 63) ? fail_s(s, 2) :
    wr(wr(s, 200 + kl, b), 104, kl + 1);

fn ch_bad_for(id: int, b: int) -> int =
    (id == 1 || id == 2) ? ((is_host_ch(b) == 0) ? 1 : 0) :
    (id == 3) ? ((is_orig_ch(b) == 0) ? 1 : 0) :
    (id == 4) ? ((is_iface_ch(b) == 0) ? 1 : 0) :
    (id == 6) ? ((is_dest_ch(b) == 0) ? 1 : 0) :
    (id == 7) ? ((is_net_ch(b) == 0) ? 1 : 0) :
    (id == 8) ? ((is_relay_ch(b) == 0) ? 1 : 0) :
    (id == 10) ? ((b < 32 || b > 126) ? 1 : 0) :
    (id == 11) ? ((is_path_ch(b) == 0) ? 1 : 0) :
    (id == 12) ? ((is_digit(b) == 0) ? 1 : 0) : 0;

fn push_num_step(s: ints, b: int) -> ints =
    let vl = rd(s, 105) in
    let nv = rd(s, 112) in
    let d = b - 48 in
    let lz = (vl == 1 && nv == 0) ? 1 : rd(s, 113) in
    let nv2 = (nv > 200000000) ? 2147483647 : (nv * 10 + d) in
    wr(wr(s, 112, nv2), 113, lz);

fn is_single_no_ws(id: int) -> int =
    (id == 1 || id == 2 || id == 3 || id == 8 || id == 9 || id == 11 || id == 12) ? 1 : 0;

fn push_val_byte(s: ints, b: int, id: int) -> ints =
    let vl = rd(s, 105) in
    let sws = rd(s, 111) in
    let bad_ws_mid = (is_single_no_ws(id) == 1 && sws == 1) ? 1 : 0 in
    let bad_ch = ch_bad_for(id, b) in
    (vl >= 63) ? fail_s(s, 2) :
    (bad_ws_mid == 1 || bad_ch == 1) ? wr(s, 110, 0) :
    let s1 = (id == 12) ? push_num_step(s, b) : s in
    wr(wr(s1, 120 + vl, b), 105, vl + 1);

fn push_val(s: ints, b: int) -> ints =
    let id = rd(s, 106) in
    (id == 5 && (is_ws(b) == 1 || b == 44)) ? flush_tok(s) :
    (is_single_no_ws(id) == 1 && is_ws(b) == 1) ? wr(s, 111, 1) :
    push_val_byte(s, b, id);

fn set_dir_from_key(s: ints) -> ints =
    let kl = rd(s, 104) in
    let id = lookup_dir(s, kl) in
    wr(s, 106, id);

fn finish_line_on_nl(s: ints) -> ints =
    let m = rd(s, 103) in
    (m == 0 || m == 1) ? reset_line(s) :
    (m == 5) ? finish_kv(s) :
    fail_s(s, 3);

// Mode handlers: 0=start, 1=comment, 2=key, 3=after_key, 4=after_eq, 5=val
fn step_m0(s: ints, b: int) -> ints =
    (is_ws(b) == 1) ? s :
    (b == 35) ? wr(s, 103, 1) :
    (is_key_ch(b) == 1) ? push_key(wr(s, 103, 2), b) :
    fail_s(s, 3);

fn step_m2(s: ints, b: int) -> ints =
    (is_key_ch(b) == 1) ? push_key(s, b) :
    (b == 61) ? wr(set_dir_from_key(s), 103, 4) :
    (is_ws(b) == 1) ? wr(set_dir_from_key(s), 103, 3) :
    fail_s(s, 3);

fn step_m3(s: ints, b: int) -> ints =
    (is_ws(b) == 1) ? s :
    (b == 61) ? wr(s, 103, 4) :
    fail_s(s, 3);

fn step_m4(s: ints, b: int) -> ints =
    (is_ws(b) == 1) ? s :
    (b == 35) ? fail_s(s, 5) :
    push_val(wr(s, 103, 5), b);

fn step_m5(s: ints, b: int) -> ints =
    (b == 35) ? finish_kv(wr(s, 103, 1)) :
    push_val(s, b);

fn step_byte_m(s: ints, b: int) -> ints =
    let m = rd(s, 103) in
    (m == 0) ? step_m0(s, b) :
    (m == 1) ? s :
    (m == 2) ? step_m2(s, b) :
    (m == 3) ? step_m3(s, b) :
    (m == 4) ? step_m4(s, b) :
    step_m5(s, b);

fn step_byte(s: ints, i: int, p: int) -> ints =
    let ok = rd(s, 100) in
    let b = rd(s, 500 + i) in
    let lcr = rd(s, 108) in
    (ok == 0) ? s :
    (lcr == 1 && b != 10) ? fail_s(s, 1) :
    (b == 13) ? wr(s, 108, 1) :
    (b == 10) ? finish_line_on_nl(wr(s, 108, 0)) :
    (is_ctrl_bad(b) == 1) ? fail_s(s, 1) :
    step_byte_m(s, b);

fn finalize_eof(s: ints) -> ints =
    let s1 = (rd(s, 108) == 1) ? fail_s(s, 1) : s in
    (rd(s1, 100) == 0) ? s1 : finish_line_on_nl(s1);

fn init_parse(s: ints) -> ints =
    wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 100, 1), 101, 0), 102, 0), 103, 0), 104, 0), 105, 0), 106, 0), 107, 0), 108, 0), 109, 0), 110, 1), 111, 0), 112, 0), 113, 0);

fn validate(s: ints, n: int) -> ints =
    (n <= 0 || n > 256) ? fail_s(init_parse(s), 2) :
    finalize_eof(iterate(step_byte, n, init_parse(s), 0));

fn rec_vec(s: ints, vid: int, n: int, expect_ok: int) -> ints =
    let sv = validate(s, n) in
    let ok = rd(sv, 100) in
    let er = rd(sv, 101) in
    let passed = (ok == expect_ok) ? 1 : 0 in
    let pcnt = rd(sv, 1) in
    let fcnt = rd(sv, 2) in
    let tcnt = rd(sv, 3) in
    let s1 = wr(wr(sv, 300 + vid, passed), 400 + vid, er) in
    let s2 = wr(s1, 1, pcnt + passed) in
    let s3 = wr(s2, 2, fcnt + (1 - passed)) in
    wr(s3, 3, tcnt + 1);

// Compact byte writers into input buffer at slot 500
fn wb(s: ints, o: int, a: int) -> ints = wr(s, 500 + o, a);
fn w2(s: ints, o: int, a: int, b: int) -> ints = wr(wb(s, o, a), 501 + o, b);
fn w3(s: ints, o: int, a: int, b: int, c: int) -> ints = wb(w2(s, o, a, b), o + 2, c);
fn w4(s: ints, o: int, a: int, b: int, c: int, d: int) -> ints = w2(w2(s, o, a, b), o + 2, c, d);
fn w6(s: ints, o: int, a: int, b: int, c: int, d: int, e: int, f: int) -> ints = w3(w3(s, o, a, b, c), o + 3, d, e, f);
fn w8(s: ints, o: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int, h: int) -> ints = w4(w4(s, o, a, b, c, d), o + 4, e, f, g, h);

// Common key prefixes
// "myhostname = " (13)
fn wmhn(s: ints, o: int) -> ints = w6(w8(s, o, 109, 121, 104, 111, 115, 116, 110, 97), o + 8, 109, 101, 32, 61, 32, 0);
// "mydomain = " (11)
fn wmdm(s: ints, o: int) -> ints = w3(w8(s, o, 109, 121, 100, 111, 109, 97, 105, 110), o + 8, 32, 61, 32);
// "myorigin = " (11)
fn wmor(s: ints, o: int) -> ints = w3(w8(s, o, 109, 121, 111, 114, 105, 103, 105, 110), o + 8, 32, 61, 32);
// "inet_interfaces = " (18)
fn wii(s: ints, o: int) -> ints = w2(w8(w8(s, o, 105, 110, 101, 116, 95, 105, 110, 116), o + 8, 101, 114, 102, 97, 99, 101, 115, 32), o + 16, 61, 32);
// "inet_protocols = " (17)
fn wip(s: ints, o: int) -> ints = wb(w8(w8(s, o, 105, 110, 101, 116, 95, 112, 114, 111), o + 8, 116, 111, 99, 111, 108, 115, 32, 61), o + 16, 32);
// "mydestination = " (16)
fn wmds(s: ints, o: int) -> ints = w8(w8(s, o, 109, 121, 100, 101, 115, 116, 105, 110), o + 8, 97, 116, 105, 111, 110, 32, 61, 32);
// "mynetworks = " (13)
fn wmyn(s: ints, o: int) -> ints = w6(w8(s, o, 109, 121, 110, 101, 116, 119, 111, 114), o + 8, 107, 115, 32, 61, 32, 0);
// "relayhost = " (12)
fn wrel(s: ints, o: int) -> ints = w4(w8(s, o, 114, 101, 108, 97, 121, 104, 111, 115), o + 8, 116, 32, 61, 32);
// "smtpd_tls_security_level = " (27)
fn wtls(s: ints, o: int) -> ints = w3(w8(w8(w8(s, o, 115, 109, 116, 112, 100, 95, 116, 108), o + 8, 115, 95, 115, 101, 99, 117, 114, 105), o + 16, 116, 121, 95, 108, 101, 118, 101, 108), o + 24, 32, 61, 32);
// "smtpd_banner = " (15)
fn wban(s: ints, o: int) -> ints = w8(w8(s, o, 115, 109, 116, 112, 100, 95, 98, 97), o + 8, 110, 110, 101, 114, 32, 61, 32, 0);
// "home_mailbox = " (15)
fn whmb(s: ints, o: int) -> ints = w8(w8(s, o, 104, 111, 109, 101, 95, 109, 97, 105), o + 8, 108, 98, 111, 120, 32, 61, 32, 0);
// "message_size_limit = " (21)
fn wmsz(s: ints, o: int) -> ints = w6(w8(w8(s, o, 109, 101, 115, 115, 97, 103, 101, 95), o + 8, 115, 105, 122, 101, 95, 108, 105, 109), o + 16, 105, 116, 32, 61, 32, 0);

// Valid vectors (0..10)
fn run_tests_a(s: ints) -> ints =
    // 0: myhostname = mail.example.com\n (30)
    let s0 = rec_vec(wb(w8(w8(wmhn(s, 0), 13, 109, 97, 105, 108, 46, 101, 120, 97), 21, 109, 112, 108, 101, 46, 99, 111, 109), 29, 10), 0, 30, 1) in
    // 1: mydomain = example.com\n (23)
    let s1 = rec_vec(w4(w8(wmdm(s0, 0), 11, 101, 120, 97, 109, 112, 108, 101, 46), 19, 99, 111, 109, 10), 1, 23, 1) in
    // 2: myorigin = $mydomain\n (21)
    let s2 = rec_vec(w2(w8(wmor(s1, 0), 11, 36, 109, 121, 100, 111, 109, 97, 105), 19, 110, 10), 2, 21, 1) in
    // 3: inet_interfaces = all\n (22)
    let s3 = rec_vec(w4(wii(s2, 0), 18, 97, 108, 108, 10), 3, 22, 1) in
    // 4: inet_interfaces = loopback-only\n (32)
    let s4 = rec_vec(w6(w8(wii(s3, 0), 18, 108, 111, 111, 112, 98, 97, 99, 107), 26, 45, 111, 110, 108, 121, 10), 4, 32, 1) in
    // 5: inet_protocols = all\n (21)
    let s5 = rec_vec(w4(wip(s4, 0), 17, 97, 108, 108, 10), 5, 21, 1) in
    // 6: inet_protocols = ipv4, ipv6\n (28)
    let s6 = rec_vec(w3(w8(wip(s5, 0), 17, 105, 112, 118, 52, 44, 32, 105, 112), 25, 118, 54, 10), 6, 28, 1) in
    // 7: mydestination = $myhostname, localhost\n (39)
    let s7 = rec_vec(w8(w8(w8(wmds(s6, 0), 16, 36, 109, 121, 104, 111, 115, 116, 110), 24, 97, 109, 101, 44, 32, 108, 111, 99), 32, 97, 108, 104, 111, 115, 116, 10, 0), 7, 39, 1) in
    // 8: mynetworks = 127.0.0.0/8 [::1]/128\n (36)
    let s8 = rec_vec(w8(w8(w8(wmyn(s7, 0), 13, 49, 50, 55, 46, 48, 46, 48, 46), 21, 48, 47, 56, 32, 91, 58, 58, 49), 29, 93, 47, 49, 50, 56, 10, 0, 0), 8, 35, 1) in
    // 9: relayhost = [smtp.example.com]:587\n (35)
    let s9 = rec_vec(w8(w8(w8(wrel(s8, 0), 12, 91, 115, 109, 116, 112, 46, 101, 120), 20, 97, 109, 112, 108, 101, 46, 99, 111), 28, 109, 93, 58, 53, 56, 55, 10, 0), 9, 35, 1) in
    // 10: smtpd_tls_security_level = may\n (31)
    rec_vec(w4(wtls(s9, 0), 27, 109, 97, 121, 10), 10, 31, 1);

// Valid vectors (11..19)
fn run_tests_b(s: ints) -> ints =
    // 11: smtpd_tls_security_level = none\n (32)
    let s11 = rec_vec(w6(wtls(s, 0), 27, 110, 111, 110, 101, 10, 0), 11, 32, 1) in
    // 12: smtpd_tls_security_level = encrypt\n (35)
    let s12 = rec_vec(w8(wtls(s11, 0), 27, 101, 110, 99, 114, 121, 112, 116, 10), 12, 35, 1) in
    // 13: smtpd_banner = $myhostname ESMTP\n (33)
    let s13 = rec_vec(w2(w8(w8(wban(s12, 0), 15, 36, 109, 121, 104, 111, 115, 116, 110), 23, 97, 109, 101, 32, 69, 83, 77, 84), 31, 80, 10), 13, 33, 1) in
    // 14: home_mailbox = Maildir/\n (24)
    let s14 = rec_vec(wb(w8(whmb(s13, 0), 15, 77, 97, 105, 108, 100, 105, 114, 47), 23, 10), 14, 24, 1) in
    // 15: message_size_limit = 10240000\n (30)
    let s15 = rec_vec(wb(w8(wmsz(s14, 0), 21, 49, 48, 50, 52, 48, 48, 48, 48), 29, 10), 15, 30, 1) in
    // 16: # comment\nmydomain = a.b\n (27)
    let s16 = rec_vec(w4(wmdm(w2(w8(s15, 0, 35, 32, 99, 111, 109, 109, 101, 110), 8, 116, 10), 10), 21, 97, 46, 98, 10), 16, 25, 1) in
    // 17: mydomain = a.b\r\n (16, CRLF)
    let s17 = rec_vec(w6(wmdm(s16, 0), 11, 97, 46, 98, 13, 10, 0), 17, 16, 1) in
    // 18: mydomain=a.b (12, no spaces, no trailing LF)
    let s18 = rec_vec(w4(w8(s17, 0, 109, 121, 100, 111, 109, 97, 105, 110), 8, 61, 97, 46, 98), 18, 12, 1) in
    // 19: two keys mydomain = a.b\nmyorigin = a.b\n (30)
    rec_vec(w4(wmor(w4(wmdm(s18, 0), 11, 97, 46, 98, 10), 15), 26, 97, 46, 98, 10), 19, 30, 1);

// Invalid vectors (20..31)
fn run_tests_c(s: ints) -> ints =
    // 20: empty input (0)
    let s20 = rec_vec(s, 20, 0, 0) in
    // 21: oversized (257)
    let s21 = rec_vec(s20, 21, 257, 0) in
    // 22: control byte NUL "mydomain = \0\n" (13)
    let s22 = rec_vec(w2(wmdm(s21, 0), 11, 0, 10), 22, 13, 0) in
    // 23: bare CR "mydomain = a\r" (13)
    let s23 = rec_vec(w2(wmdm(s22, 0), 11, 97, 13), 23, 13, 0) in
    // 24: unknown key "foo = bar\n" (10)
    let s24 = rec_vec(w2(w8(s23, 0, 102, 111, 111, 32, 61, 32, 98, 97), 8, 114, 10), 24, 10, 0) in
    // 25: missing '=' "mydomain a.b\n" (13)
    let s25 = rec_vec(w6(w8(s24, 0, 109, 121, 100, 111, 109, 97, 105, 110), 8, 32, 97, 46, 98, 10, 0), 25, 13, 0) in
    // 26: empty value "mydomain = \n" (12)
    let s26 = rec_vec(wb(wmdm(s25, 0), 11, 10), 26, 12, 0) in
    // 27: bad tls enum "smtpd_tls_security_level = auto\n" (32)
    let s27 = rec_vec(w6(wtls(s26, 0), 27, 97, 117, 116, 111, 10, 0), 27, 32, 0) in
    // 28: bad inet_protocols "inet_protocols = ipv5\n" (22)
    let s28 = rec_vec(w6(wip(s27, 0), 17, 105, 112, 118, 53, 10, 0), 28, 22, 0) in
    // 29: message_size_limit too small "message_size_limit = 512\n" (25)
    let s29 = rec_vec(w4(wmsz(s28, 0), 21, 53, 49, 50, 10), 29, 25, 0) in
    // 30: message_size_limit non-digit "message_size_limit = 10M\n" (25)
    let s30 = rec_vec(w4(wmsz(s29, 0), 21, 49, 48, 77, 10), 30, 25, 0) in
    // 31: message_size_limit leading zero "message_size_limit = 01024\n" (27)
    rec_vec(w6(wmsz(s30, 0), 21, 48, 49, 48, 50, 52, 10), 31, 27, 0);

// Invalid vectors (32..43)
fn run_tests_d(s: ints) -> ints =
    // 32: duplicate mydomain (30)
    let s32 = rec_vec(w4(wmdm(w4(wmdm(s, 0), 11, 97, 46, 98, 10), 15), 26, 99, 46, 100, 10), 32, 30, 0) in
    // 33: duplicate smtpd_tls_security_level (63)
    let s33 = rec_vec(w4(wtls(w4(wtls(s32, 0), 27, 109, 97, 121, 10), 31), 58, 109, 97, 121, 10), 33, 62, 0) in
    // 34: bad hostname char "myhostname = a$b\n" (17)
    let s34 = rec_vec(w4(wmhn(s33, 0), 13, 97, 36, 98, 10), 34, 17, 0) in
    // 35: bad mynetworks char "mynetworks = 1.2.3$\n" (20)
    let s35 = rec_vec(w8(wmyn(s34, 0), 13, 49, 46, 50, 46, 51, 36, 10, 0), 35, 20, 0) in
    // 36: bad relayhost char "relayhost = a/b\n" (16)
    let s36 = rec_vec(w4(wrel(s35, 0), 12, 97, 47, 98, 10), 36, 16, 0) in
    // 37: bad home_mailbox char "home_mailbox = a$b\n" (19)
    let s37 = rec_vec(w4(whmb(s36, 0), 15, 97, 36, 98, 10), 37, 19, 0) in
    // 38: bad key char "my@domain = a\n" (14)
    let s38 = rec_vec(w6(w8(s37, 0, 109, 121, 64, 100, 111, 109, 97, 105), 8, 110, 32, 61, 32, 97, 10), 38, 14, 0) in
    // 39: comment-only after '=' "mydomain = # x\n" (15)
    let s39 = rec_vec(w4(wmdm(s38, 0), 11, 35, 32, 120, 10), 39, 15, 0) in
    // 40: space inside myhostname "myhostname = a b\n" (17)
    let s40 = rec_vec(w4(wmhn(s39, 0), 13, 97, 32, 98, 10), 40, 17, 0) in
    // 41: smtpd_banner with ctrl byte \x07 (18)
    let s41 = rec_vec(w3(wban(s40, 0), 15, 97, 7, 10), 41, 18, 0) in
    // 42: inet_interfaces bad char "inet_interfaces = *\n" (20)
    let s42 = rec_vec(w2(wii(s41, 0), 18, 42, 10), 42, 20, 0) in
    // 43: trailing lone key "mydomain\n" (9)
    rec_vec(wb(w8(s42, 0, 109, 121, 100, 111, 109, 97, 105, 110), 8, 10), 43, 9, 0);

fn main(s: ints) -> ints =
    let s0 = wr(wr(wr(wr(wr(s, 0, 1346784579), 1, 0), 2, 0), 3, 0), 4, 0) in
    let s1 = run_tests_a(s0) in
    let s2 = run_tests_b(s1) in
    let s3 = run_tests_c(s2) in
    let s4 = run_tests_d(s3) in
    let p = rd(s4, 1) in
    let f = rd(s4, 2) in
    let t = rd(s4, 3) in
    wr(s4, 4, (p == 44 && f == 0 && t == 44) ? 1 : 0);
