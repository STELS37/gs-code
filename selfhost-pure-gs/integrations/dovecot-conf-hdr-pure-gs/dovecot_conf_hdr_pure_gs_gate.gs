// dovecot_conf_hdr_pure_gs_gate.gs
// Pure-GS zero-libc static ELF64 validator for Dovecot dovecot.conf
// Magic: 0x444f5643 ("DOVC") = 1146050115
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
fn is_listen_ch(b: int) -> int =
    (is_hex(b) == 1 || b == 46 || b == 58 || b == 42 || b == 44 || b == 32 || b == 91 || b == 93) ? 1 : 0;

// Byte-matching helpers on buffer at offset o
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

// Power-of-two mask for top-level directive id 1..8
fn dir_bit(id: int) -> int =
    (id == 1) ? 1 :
    (id == 2) ? 2 :
    (id == 3) ? 4 :
    (id == 4) ? 8 :
    (id == 5) ? 16 :
    (id == 6) ? 32 :
    (id == 7) ? 64 :
    (id == 8) ? 128 : 0;

fn bit_set(mask: int, b: int) -> int =
    (((mask / b) % 2) == 1) ? 1 : 0;

// Directive key lookup at slot 200 with length l
fn k_protocols(s: ints, l: int) -> int =
    (l == 9 && m8(s, 200, 112, 114, 111, 116, 111, 99, 111, 108) == 1 && rd(s, 208) == 115) ? 1 : 0;
fn k_listen(s: ints, l: int) -> int =
    (l == 6 && m6(s, 200, 108, 105, 115, 116, 101, 110) == 1) ? 1 : 0;
fn k_ssl(s: ints, l: int) -> int =
    (l == 3 && m3(s, 200, 115, 115, 108) == 1) ? 1 : 0;
fn k_mail_loc(s: ints, l: int) -> int =
    (l == 13 && m8(s, 200, 109, 97, 105, 108, 95, 108, 111, 99) == 1 &&
     m4(s, 208, 97, 116, 105, 111) == 1 && rd(s, 212) == 110) ? 1 : 0;
fn k_auth_mech(s: ints, l: int) -> int =
    (l == 15 && m8(s, 200, 97, 117, 116, 104, 95, 109, 101, 99) == 1 &&
     m6(s, 208, 104, 97, 110, 105, 115, 109) == 1 && rd(s, 214) == 115) ? 1 : 0;
fn k_dis_plain(s: ints, l: int) -> int =
    (l == 22 && m8(s, 200, 100, 105, 115, 97, 98, 108, 101, 95) == 1 &&
     m8(s, 208, 112, 108, 97, 105, 110, 116, 101, 120) == 1 &&
     m6(s, 216, 116, 95, 97, 117, 116, 104) == 1) ? 1 : 0;
fn k_log_path(s: ints, l: int) -> int =
    (l == 8 && m8(s, 200, 108, 111, 103, 95, 112, 97, 116, 104) == 1) ? 1 : 0;
fn k_login_gr(s: ints, l: int) -> int =
    (l == 14 && m8(s, 200, 108, 111, 103, 105, 110, 95, 103, 114) == 1 &&
     m6(s, 208, 101, 101, 116, 105, 110, 103) == 1) ? 1 : 0;

fn lookup_dir(s: ints, l: int) -> int =
    (k_protocols(s, l) == 1) ? 1 :
    (k_listen(s, l) == 1) ? 2 :
    (k_ssl(s, l) == 1) ? 3 :
    (k_mail_loc(s, l) == 1) ? 4 :
    (k_auth_mech(s, l) == 1) ? 5 :
    (k_dis_plain(s, l) == 1) ? 6 :
    (k_log_path(s, l) == 1) ? 7 :
    (k_login_gr(s, l) == 1) ? 8 : 0;

// Value validators at slot 120
fn is_yesno(s: ints, l: int) -> int =
    (l == 3 && m3(s, 120, 121, 101, 115) == 1) ? 1 :
    (l == 2 && m2(s, 120, 110, 111) == 1) ? 1 : 0;

fn is_ssl_val(s: ints, l: int) -> int =
    (is_yesno(s, l) == 1) ? 1 :
    (l == 8 && m8(s, 120, 114, 101, 113, 117, 105, 114, 101, 100) == 1) ? 1 : 0;

fn proto_tok_ok(s: ints, tl: int) -> int =
    (tl == 4 && m4(s, 120, 105, 109, 97, 112) == 1) ? 1 :
    (tl == 4 && m4(s, 120, 112, 111, 112, 51) == 1) ? 1 :
    (tl == 4 && m4(s, 120, 108, 109, 116, 112) == 1) ? 1 :
    (tl == 4 && m4(s, 120, 110, 111, 110, 101) == 1) ? 1 :
    (tl == 5 && m4(s, 120, 115, 105, 101, 118) == 1 && rd(s, 124) == 101) ? 1 :
    (tl == 10 && m8(s, 120, 115, 117, 98, 109, 105, 115, 115, 105) == 1 && m2(s, 128, 111, 110) == 1) ? 1 : 0;

fn mech_tok_ok(s: ints, tl: int) -> int =
    (tl == 5 && m4(s, 120, 112, 108, 97, 105) == 1 && rd(s, 124) == 110) ? 1 :
    (tl == 5 && m4(s, 120, 108, 111, 103, 105) == 1 && rd(s, 124) == 110) ? 1 :
    (tl == 4 && m4(s, 120, 110, 116, 108, 109) == 1) ? 1 :
    (tl == 6 && m6(s, 120, 103, 115, 115, 97, 112, 105) == 1) ? 1 :
    (tl == 7 && m6(s, 120, 120, 111, 97, 117, 116, 104) == 1 && rd(s, 126) == 50) ? 1 :
    (tl == 8 && m8(s, 120, 99, 114, 97, 109, 45, 109, 100, 53) == 1) ? 1 :
    (tl == 10 && m8(s, 120, 100, 105, 103, 101, 115, 116, 45, 109) == 1 && m2(s, 128, 100, 53) == 1) ? 1 :
    (tl == 9 && m8(s, 120, 97, 110, 111, 110, 121, 109, 111, 117) == 1 && rd(s, 128) == 115) ? 1 :
    (tl == 11 && m8(s, 120, 115, 99, 114, 97, 109, 45, 115, 104) == 1 && m3(s, 128, 97, 45, 49) == 1) ? 1 :
    (tl == 13 && m8(s, 120, 115, 99, 114, 97, 109, 45, 115, 104) == 1 && m4(s, 128, 97, 45, 50, 53) == 1 && rd(s, 132) == 54) ? 1 : 0;

fn is_mail_loc_val(s: ints, l: int) -> int =
    (l > 8 && m8(s, 120, 109, 97, 105, 108, 100, 105, 114, 58) == 1) ? 1 :
    (l > 5 && m4(s, 120, 109, 98, 111, 120) == 1 && rd(s, 124) == 58) ? 1 :
    (l > 6 && m6(s, 120, 109, 100, 98, 111, 120, 58) == 1) ? 1 :
    (l > 6 && m6(s, 120, 115, 100, 98, 111, 120, 58) == 1) ? 1 : 0;

fn is_log_path_val(s: ints, l: int) -> int =
    (l == 6 && m6(s, 120, 115, 121, 115, 108, 111, 103) == 1) ? 1 :
    (l == 6 && m6(s, 120, 115, 116, 100, 101, 114, 114) == 1) ? 1 :
    (l >= 2 && rd(s, 120) == 47) ? 1 : 0;

// Slots: 100=ok, 101=err, 102=depth, 103=dir_count, 104=line_mode,
//        105=key_len, 106=val_len/tok_len, 107=dir_id, 108=seen_mask,
//        109=last_cr, 110=tok_count, 111=val_ok, 112=saw_ws
fn reset_line(s: ints) -> ints =
    wr(wr(wr(wr(wr(wr(wr(s, 104, 0), 105, 0), 106, 0), 107, 0), 110, 0), 111, 1), 112, 0);

fn bump_dir_count(s: ints) -> ints =
    let dc = rd(s, 103) in wr(s, 103, dc + 1);

fn mark_seen_and_bump(s: ints, id: int) -> ints =
    let depth = rd(s, 102) in
    let mask = rd(s, 108) in
    let b = dir_bit(id) in
    (depth == 0 && bit_set(mask, b) == 1) ? fail_s(s, 6) :
    (depth == 0) ? bump_dir_count(wr(s, 108, mask + b)) :
    bump_dir_count(s);

fn flush_tok(s: ints, id: int) -> ints =
    let tl = rd(s, 106) in
    let tc = rd(s, 110) in
    let tok_ok = (id == 1) ? proto_tok_ok(s, tl) : mech_tok_ok(s, tl) in
    (tl == 0) ? s :
    (tok_ok == 0) ? wr(s, 111, 0) :
    wr(wr(s, 110, tc + 1), 106, 0);

fn finish_kv_list(s: ints, id: int) -> ints =
    let s1 = flush_tok(s, id) in
    let vok = rd(s1, 111) in
    let tc = rd(s1, 110) in
    (vok == 1 && tc > 0) ? reset_line(mark_seen_and_bump(s1, id)) : fail_s(s1, 5);

fn finish_kv_single(s: ints, id: int) -> ints =
    let vl = rd(s, 106) in
    let vok = rd(s, 111) in
    let ok_val = (vl <= 0 || vok == 0) ? 0 :
        (id == 2) ? 1 :
        (id == 3) ? is_ssl_val(s, vl) :
        (id == 4) ? is_mail_loc_val(s, vl) :
        (id == 6) ? is_yesno(s, vl) :
        (id == 7) ? is_log_path_val(s, vl) :
        (id == 8) ? 1 : 0 in
    (ok_val == 1) ? reset_line(mark_seen_and_bump(s, id)) : fail_s(s, 5);

fn finish_kv(s: ints) -> ints =
    let id = rd(s, 107) in
    (id == 0) ? fail_s(s, 4) :
    (id == 1 || id == 5) ? finish_kv_list(s, id) :
    finish_kv_single(s, id);

fn open_brace(s: ints) -> ints =
    let d = rd(s, 102) in
    (d >= 4) ? fail_s(s, 7) :
    wr(wr(s, 102, d + 1), 104, 7);

fn close_brace(s: ints) -> ints =
    let d = rd(s, 102) in
    (d <= 0) ? fail_s(s, 7) :
    wr(wr(s, 102, d - 1), 104, 7);

fn push_key(s: ints, b: int) -> ints =
    let kl = rd(s, 105) in
    (kl >= 63) ? fail_s(s, 2) :
    wr(wr(s, 200 + kl, b), 105, kl + 1);

fn push_val_byte(s: ints, b: int, id: int) -> ints =
    let vl = rd(s, 106) in
    let sws = rd(s, 112) in
    let bad_l = (id == 2 && is_listen_ch(b) == 0) ? 1 : 0 in
    let bad_g = (id == 8 && (b < 32 || b > 126)) ? 1 : 0 in
    let bad_ws_mid = ((id == 3 || id == 4 || id == 6 || id == 7) && sws == 1) ? 1 : 0 in
    (vl >= 63) ? fail_s(s, 2) :
    (bad_l == 1 || bad_g == 1 || bad_ws_mid == 1) ? wr(s, 111, 0) :
    wr(wr(s, 120 + vl, b), 106, vl + 1);

fn push_val(s: ints, b: int) -> ints =
    let id = rd(s, 107) in
    ((id == 1 || id == 5) && is_ws(b) == 1) ? flush_tok(s, id) :
    (id != 2 && id != 8 && is_ws(b) == 1) ? wr(s, 112, 1) :
    push_val_byte(s, b, id);

fn set_dir_from_key(s: ints) -> ints =
    let kl = rd(s, 105) in
    let id = lookup_dir(s, kl) in
    wr(s, 107, id);

fn finish_line_on_nl(s: ints) -> ints =
    let m = rd(s, 104) in
    (m == 0 || m == 1 || m == 7) ? reset_line(s) :
    (m == 5) ? finish_kv(s) :
    fail_s(s, 3);

// Mode handlers
fn step_m0(s: ints, b: int) -> ints =
    (is_ws(b) == 1) ? s :
    (b == 35) ? wr(s, 104, 1) :
    (b == 125) ? close_brace(s) :
    (is_key_ch(b) == 1) ? push_key(wr(s, 104, 2), b) :
    fail_s(s, 3);

fn step_m2(s: ints, b: int) -> ints =
    (is_key_ch(b) == 1) ? push_key(s, b) :
    (b == 61) ? wr(set_dir_from_key(s), 104, 4) :
    (is_ws(b) == 1) ? wr(set_dir_from_key(s), 104, 3) :
    (b == 123) ? open_brace(s) :
    fail_s(s, 3);

fn step_m3(s: ints, b: int) -> ints =
    (is_ws(b) == 1) ? s :
    (b == 61) ? wr(s, 104, 4) :
    (b == 123) ? open_brace(s) :
    (is_key_ch(b) == 1 || b == 42 || b == 47 || b == 46 || b == 58) ? wr(s, 104, 6) :
    fail_s(s, 3);

fn step_m4(s: ints, b: int) -> ints =
    (is_ws(b) == 1) ? s :
    (b == 35) ? fail_s(s, 5) :
    push_val(wr(s, 104, 5), b);

fn step_m5(s: ints, b: int) -> ints =
    (b == 35) ? finish_kv(wr(s, 104, 1)) :
    push_val(s, b);

fn step_m6(s: ints, b: int) -> ints =
    (b == 123) ? open_brace(s) :
    (b == 35) ? fail_s(s, 3) :
    s;

fn step_m7(s: ints, b: int) -> ints =
    (is_ws(b) == 1) ? s :
    (b == 35) ? wr(s, 104, 1) :
    (b == 125) ? close_brace(s) :
    fail_s(s, 3);

fn step_byte_m(s: ints, b: int) -> ints =
    let m = rd(s, 104) in
    (m == 0) ? step_m0(s, b) :
    (m == 1) ? s :
    (m == 2) ? step_m2(s, b) :
    (m == 3) ? step_m3(s, b) :
    (m == 4) ? step_m4(s, b) :
    (m == 5) ? step_m5(s, b) :
    (m == 6) ? step_m6(s, b) :
    step_m7(s, b);

fn step_byte(s: ints, i: int, p: int) -> ints =
    let ok = rd(s, 100) in
    let b = rd(s, 500 + i) in
    let lcr = rd(s, 109) in
    (ok == 0) ? s :
    (lcr == 1 && b != 10) ? fail_s(s, 1) :
    (b == 13) ? wr(s, 109, 1) :
    (b == 10) ? finish_line_on_nl(wr(s, 109, 0)) :
    (is_ctrl_bad(b) == 1) ? fail_s(s, 1) :
    step_byte_m(s, b);

fn finalize_eof(s: ints) -> ints =
    let s1 = (rd(s, 109) == 1) ? fail_s(s, 1) : s in
    let s2 = (rd(s1, 100) == 0) ? s1 : finish_line_on_nl(s1) in
    (rd(s2, 100) == 0) ? s2 :
    ((rd(s2, 102) != 0) ? fail_s(s2, 7) : s2);

fn init_parse(s: ints) -> ints =
    wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 100, 1), 101, 0), 102, 0), 103, 0), 104, 0), 105, 0), 106, 0), 107, 0), 108, 0), 109, 0), 110, 0), 111, 1), 112, 0);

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

// Common prefixes
fn wssl(s: ints, o: int) -> ints = w6(s, o, 115, 115, 108, 32, 61, 32);
fn wlis(s: ints, o: int) -> ints = wb(w8(s, o, 108, 105, 115, 116, 101, 110, 32, 61), o + 8, 32);
fn wpro(s: ints, o: int) -> ints = w4(w8(s, o, 112, 114, 111, 116, 111, 99, 111, 108), o + 8, 115, 32, 61, 32);
fn wlogp(s: ints, o: int) -> ints = w3(w8(s, o, 108, 111, 103, 95, 112, 97, 116, 104), o + 8, 32, 61, 32);
fn wmloc(s: ints, o: int) -> ints = w8(w8(s, o, 109, 97, 105, 108, 95, 108, 111, 99), o + 8, 97, 116, 105, 111, 110, 32, 61, 32);
fn wauth(s: ints, o: int) -> ints = w2(w8(w8(s, o, 97, 117, 116, 104, 95, 109, 101, 99), o + 8, 104, 97, 110, 105, 115, 109, 115, 32), o + 16, 61, 32);
fn wdpa(s: ints, o: int) -> ints = wb(w8(w8(w8(s, o, 100, 105, 115, 97, 98, 108, 101, 95), o + 8, 112, 108, 97, 105, 110, 116, 101, 120), o + 16, 116, 95, 97, 117, 116, 104, 32, 61), o + 24, 32);
fn wgrt(s: ints, o: int) -> ints = wb(w8(w8(s, o, 108, 111, 103, 105, 110, 95, 103, 114), o + 8, 101, 101, 116, 105, 110, 103, 32, 61), o + 16, 32);

// Valid vectors (0..10)
fn run_tests_a(s: ints) -> ints =
    let s0 = rec_vec(w4(wssl(s, 0), 6, 121, 101, 115, 10), 0, 10, 1) in
    let s1 = rec_vec(w3(wssl(s0, 0), 6, 110, 111, 10), 1, 9, 1) in
    let s2 = rec_vec(wb(w8(wssl(s1, 0), 6, 114, 101, 113, 117, 105, 114, 101, 100), 14, 10), 2, 15, 1) in
    let s3 = rec_vec(w8(s2, 0, 115, 115, 108, 61, 121, 101, 115, 10), 3, 8, 1) in
    let s4 = rec_vec(w6(wlis(s3, 0), 9, 42, 44, 32, 58, 58, 10), 4, 15, 1) in
    let s5 = rec_vec(w2(w8(wlis(s4, 0), 9, 49, 50, 55, 46, 48, 46, 48, 46), 17, 49, 10), 5, 19, 1) in
    let s6 = rec_vec(w8(w8(wpro(s5, 0), 12, 105, 109, 97, 112, 32, 112, 111, 112), 20, 51, 32, 108, 109, 116, 112, 10, 0), 6, 27, 1) in
    let s7 = rec_vec(w6(wpro(s6, 0), 12, 110, 111, 110, 101, 10, 0), 7, 17, 1) in
    let s8 = rec_vec(w6(w8(w8(wlogp(s7, 0), 11, 47, 118, 97, 114, 47, 108, 111, 103), 19, 47, 100, 111, 118, 101, 99, 111, 116), 27, 46, 108, 111, 103, 10, 0), 8, 32, 1) in
    let s9 = rec_vec(w8(wlogp(s8, 0), 11, 115, 121, 115, 108, 111, 103, 10, 0), 9, 18, 1) in
    rec_vec(w8(wlogp(s9, 0), 11, 115, 116, 100, 101, 114, 114, 10, 0), 10, 18, 1);

// Valid vectors (11..19)
fn run_tests_b(s: ints) -> ints =
    let s11 = rec_vec(w2(w8(w8(wmloc(s, 0), 16, 109, 97, 105, 108, 100, 105, 114, 58), 24, 126, 47, 77, 97, 105, 108, 100, 105), 32, 114, 10), 11, 34, 1) in
    let s12 = rec_vec(w4(w8(wmloc(s11, 0), 16, 109, 98, 111, 120, 58, 126, 47, 109), 24, 97, 105, 108, 10), 12, 28, 1) in
    let s13 = rec_vec(w4(w8(wauth(s12, 0), 18, 112, 108, 97, 105, 110, 32, 108, 111), 26, 103, 105, 110, 10), 13, 30, 1) in
    let s14 = rec_vec(w4(wdpa(s13, 0), 25, 121, 101, 115, 10), 14, 29, 1) in
    let s15 = rec_vec(w8(w8(wgrt(s14, 0), 17, 68, 111, 118, 101, 99, 111, 116, 32), 25, 114, 101, 97, 100, 121, 46, 10, 0), 15, 32, 1) in
    let s16 = rec_vec(w4(wssl(w2(w8(s15, 0, 35, 32, 99, 111, 109, 109, 101, 110), 8, 116, 10), 10), 16, 121, 101, 115, 10), 16, 20, 1) in
    let s17 = rec_vec(w6(wssl(s16, 0), 6, 121, 101, 115, 13, 10, 0), 17, 11, 1) in
    let s18 = rec_vec(w3(wssl(s17, 0), 6, 121, 101, 115), 18, 9, 1) in
    rec_vec(w2(w4(wssl(w2(w8(w8(s18, 0, 115, 101, 114, 118, 105, 99, 101, 32), 8, 97, 117, 116, 104, 32, 123, 10, 32), 16, 32, 0), 17), 23, 121, 101, 115, 10), 27, 125, 10), 19, 29, 1);

// Invalid vectors (20..31)
fn run_tests_c(s: ints) -> ints =
    let s20 = rec_vec(s, 20, 0, 0) in
    let s21 = rec_vec(s20, 21, 257, 0) in
    let s22 = rec_vec(w2(wssl(s21, 0), 6, 0, 10), 22, 8, 0) in
    let s23 = rec_vec(w4(wssl(s22, 0), 6, 121, 101, 115, 13), 23, 10, 0) in
    let s24 = rec_vec(w2(w8(s23, 0, 102, 111, 111, 32, 61, 32, 98, 97), 8, 114, 10), 24, 10, 0) in
    let s25 = rec_vec(w8(s24, 0, 115, 115, 108, 32, 121, 101, 115, 10), 25, 8, 0) in
    let s26 = rec_vec(w6(wssl(s25, 0), 6, 109, 97, 121, 98, 101, 10), 26, 12, 0) in
    let s27 = rec_vec(wb(wssl(s26, 0), 6, 10), 27, 7, 0) in
    let s28 = rec_vec(w4(wpro(s27, 0), 12, 102, 116, 112, 10), 28, 16, 0) in
    let s29 = rec_vec(w4(wauth(s28, 0), 18, 102, 111, 111, 10), 29, 22, 0) in
    let s30 = rec_vec(w2(wdpa(s29, 0), 25, 49, 10), 30, 27, 0) in
    rec_vec(w8(wlogp(s30, 0), 11, 118, 97, 114, 47, 108, 111, 103, 10), 31, 19, 0);

// Invalid vectors (32..43)
fn run_tests_d(s: ints) -> ints =
    let s32 = rec_vec(w2(wlogp(s, 0), 11, 47, 10), 32, 13, 0) in
    let s33 = rec_vec(w6(wmloc(s32, 0), 16, 47, 116, 109, 112, 10, 0), 33, 21, 0) in
    let s34 = rec_vec(wb(w8(wmloc(s33, 0), 16, 109, 97, 105, 108, 100, 105, 114, 58), 24, 10), 34, 25, 0) in
    let s35 = rec_vec(w8(wlis(s34, 0), 9, 49, 46, 50, 46, 51, 36, 10, 0), 35, 16, 0) in
    let s36 = rec_vec(w3(wssl(w4(wssl(s35, 0), 6, 121, 101, 115, 10), 10), 16, 110, 111, 10), 36, 19, 0) in
    let s37 = rec_vec(w8(wlogp(w8(wlogp(s36, 0), 11, 115, 121, 115, 108, 111, 103, 10, 0), 18), 29, 115, 116, 100, 101, 114, 114, 10, 0), 37, 36, 0) in
    let s38 = rec_vec(w8(w8(s37, 0, 115, 101, 114, 118, 105, 99, 101, 32), 8, 97, 117, 116, 104, 32, 123, 10, 0), 38, 15, 0) in
    let s39 = rec_vec(w2(s38, 0, 125, 10), 39, 2, 0) in
    let s40 = rec_vec(w4(w8(w8(s39, 0, 115, 101, 114, 118, 105, 99, 101, 32), 8, 97, 117, 116, 104, 32, 123, 10, 125), 16, 10, 125, 10, 0), 40, 19, 0) in
    let s41 = rec_vec(w4(wgrt(s40, 0), 17, 104, 105, 1, 10), 41, 21, 0) in
    let s42 = rec_vec(w4(wssl(s41, 0), 6, 35, 32, 120, 10), 42, 10, 0) in
    rec_vec(w3(w8(s42, 0, 115, 115, 108, 64, 32, 61, 32, 121), 8, 101, 115, 10), 43, 11, 0);

fn main(s: ints) -> ints =
    let s0 = wr(wr(wr(wr(wr(s, 0, 1146050115), 1, 0), 2, 0), 3, 0), 4, 0) in
    let s1 = run_tests_a(s0) in
    let s2 = run_tests_b(s1) in
    let s3 = run_tests_c(s2) in
    let s4 = run_tests_d(s3) in
    let p = rd(s4, 1) in
    let f = rd(s4, 2) in
    let t = rd(s4, 3) in
    wr(s4, 4, (p == 44 && f == 0 && t == 44) ? 1 : 0);
