// systemd_repart_ini_hdr_pure_gs_gate.gs
// systemd repart.d(5) /etc/repart.d/*.conf INI validator in pure GS zero-libc ELF64.

fn gi(s: ints, idx: int) -> int = ints_get(s, idx, 0);
fn si(s: ints, idx: int, v: int) -> ints = ints_set(s, idx, v);
fn gb(s: ints, off: int) -> int = ints_get(s, 500 + off, 0);
fn gt(s: ints, off: int) -> int = ints_get(s, 200 + off, 0);

fn is_ws(c: int) -> int = (c == 32 || c == 9) ? 1 : 0;
fn is_digit(c: int) -> int = (c >= 48 && c <= 57) ? 1 : 0;
fn is_alpha(c: int) -> int = ((c >= 97 && c <= 122) || (c >= 65 && c <= 90)) ? 1 : 0;
fn is_alnum(c: int) -> int = (is_alpha(c) == 1 || is_digit(c) == 1) ? 1 : 0;
fn is_hex(c: int) -> int =
    (is_digit(c) == 1 || (c >= 97 && c <= 102) || (c >= 65 && c <= 70)) ? 1 : 0;
fn is_ctrl_bad(c: int) -> int =
    (c == 9 || c == 10 || c == 13) ? 0 : ((c < 32 || c >= 127) ? 1 : 0);

fn fail_s(s: ints, code: int) -> ints =
    let s1 = si(s, 100, 0) in
    let prev = gi(s1, 101) in
    (prev == 0) ? si(s1, 101, code) : s1;

fn m2(s: ints, o: int, a: int, b: int) -> int = (gt(s, o) == a && gt(s, o + 1) == b) ? 1 : 0;
fn m3(s: ints, o: int, a: int, b: int, c: int) -> int = (m2(s, o, a, b) == 1 && gt(s, o + 2) == c) ? 1 : 0;
fn m4(s: ints, o: int, a: int, b: int, c: int, d: int) -> int = (m2(s, o, a, b) == 1 && m2(s, o + 2, c, d) == 1) ? 1 : 0;
fn m6(s: ints, o: int, a: int, b: int, c: int, d: int, e: int, f: int) -> int =
    (m4(s, o, a, b, c, d) == 1 && m2(s, o + 4, e, f) == 1) ? 1 : 0;
fn m8(s: ints, o: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int, h: int) -> int =
    (m4(s, o, a, b, c, d) == 1 && m4(s, o + 4, e, f, g, h) == 1) ? 1 : 0;

// Section: "[Partition]" (11)
fn is_sec_partition(s: ints, n: int) -> int =
    (n == 11 && m8(s, 0, 91, 80, 97, 114, 116, 105, 116, 105) == 1 && m3(s, 8, 111, 110, 93) == 1) ? 1 : 0;

// Key matchers (1..16)
fn k_type(s: ints, n: int) -> int = (n == 4 && m4(s, 0, 84, 121, 112, 101) == 1) ? 1 : 0;
fn k_label(s: ints, n: int) -> int = (n == 5 && m4(s, 0, 76, 97, 98, 101) == 1 && gt(s, 4) == 108) ? 1 : 0;
fn k_uuid(s: ints, n: int) -> int = (n == 4 && m4(s, 0, 85, 85, 73, 68) == 1) ? 1 : 0;
fn k_pri(s: ints, n: int) -> int = (n == 8 && m8(s, 0, 80, 114, 105, 111, 114, 105, 116, 121) == 1) ? 1 : 0;
fn k_wgt(s: ints, n: int) -> int = (n == 6 && m6(s, 0, 87, 101, 105, 103, 104, 116) == 1) ? 1 : 0;
fn k_pwgt(s: ints, n: int) -> int =
    (n == 13 && m8(s, 0, 80, 97, 100, 100, 105, 110, 103, 87) == 1 &&
     m4(s, 8, 101, 105, 103, 104) == 1 && gt(s, 12) == 116) ? 1 : 0;
fn k_smin(s: ints, n: int) -> int =
    (n == 12 && m8(s, 0, 83, 105, 122, 101, 77, 105, 110, 66) == 1 && m4(s, 8, 121, 116, 101, 115) == 1) ? 1 : 0;
fn k_smax(s: ints, n: int) -> int =
    (n == 12 && m8(s, 0, 83, 105, 122, 101, 77, 97, 120, 66) == 1 && m4(s, 8, 121, 116, 101, 115) == 1) ? 1 : 0;
fn k_pmin(s: ints, n: int) -> int =
    (n == 15 && m8(s, 0, 80, 97, 100, 100, 105, 110, 103, 77) == 1 &&
     m6(s, 8, 105, 110, 66, 121, 116, 101) == 1 && gt(s, 14) == 115) ? 1 : 0;
fn k_pmax(s: ints, n: int) -> int =
    (n == 15 && m8(s, 0, 80, 97, 100, 100, 105, 110, 103, 77) == 1 &&
     m6(s, 8, 97, 120, 66, 121, 116, 101) == 1 && gt(s, 14) == 115) ? 1 : 0;
fn k_copy(s: ints, n: int) -> int =
    (n == 9 && m8(s, 0, 67, 111, 112, 121, 70, 105, 108, 101) == 1 && gt(s, 8) == 115) ? 1 : 0;
fn k_excl(s: ints, n: int) -> int =
    (n == 12 && m8(s, 0, 69, 120, 99, 108, 117, 100, 101, 70) == 1 && m4(s, 8, 105, 108, 101, 115) == 1) ? 1 : 0;
fn k_fmt(s: ints, n: int) -> int = (n == 6 && m6(s, 0, 70, 111, 114, 109, 97, 116) == 1) ? 1 : 0;
fn k_enc(s: ints, n: int) -> int =
    (n == 7 && m6(s, 0, 69, 110, 99, 114, 121, 112) == 1 && gt(s, 6) == 116) ? 1 : 0;
fn k_freset(s: ints, n: int) -> int =
    (n == 12 && m8(s, 0, 70, 97, 99, 116, 111, 114, 121, 82) == 1 && m4(s, 8, 101, 115, 101, 116) == 1) ? 1 : 0;
fn k_grow(s: ints, n: int) -> int =
    (n == 14 && m8(s, 0, 71, 114, 111, 119, 70, 105, 108, 101) == 1 && m6(s, 8, 83, 121, 115, 116, 101, 109) == 1) ? 1 : 0;

fn lookup_key_a(s: ints, n: int) -> int =
    (k_type(s, n) == 1) ? 1 :
    ((k_label(s, n) == 1) ? 2 :
     ((k_uuid(s, n) == 1) ? 3 :
      ((k_pri(s, n) == 1) ? 4 :
       ((k_wgt(s, n) == 1) ? 5 :
        ((k_pwgt(s, n) == 1) ? 6 : 0)))));

fn lookup_key_b(s: ints, n: int) -> int =
    (k_smin(s, n) == 1) ? 7 :
    ((k_smax(s, n) == 1) ? 8 :
     ((k_pmin(s, n) == 1) ? 9 :
      ((k_pmax(s, n) == 1) ? 10 :
       ((k_copy(s, n) == 1) ? 11 : 0))));

fn lookup_key_c(s: ints, n: int) -> int =
    (k_excl(s, n) == 1) ? 12 :
    ((k_fmt(s, n) == 1) ? 13 :
     ((k_enc(s, n) == 1) ? 14 :
      ((k_freset(s, n) == 1) ? 15 :
       ((k_grow(s, n) == 1) ? 16 : 0))));

fn lookup_key_id(s: ints, n: int) -> int =
    let a = lookup_key_a(s, n) in
    let b = lookup_key_b(s, n) in
    (a != 0) ? a : ((b != 0) ? b : lookup_key_c(s, n));

// Enum validators
fn check_type_a(s: ints, n: int) -> int =
    (n == 3 && m3(s, 0, 101, 115, 112) == 1) ? 1 :
    ((n == 3 && m3(s, 0, 115, 114, 118) == 1) ? 1 :
     ((n == 3 && m3(s, 0, 118, 97, 114) == 1) ? 1 :
      ((n == 3 && m3(s, 0, 116, 109, 112) == 1) ? 1 :
       ((n == 3 && m3(s, 0, 117, 115, 114) == 1) ? 1 : 0))));

fn check_type_b(s: ints, n: int) -> int =
    (n == 4 && m4(s, 0, 115, 119, 97, 112) == 1) ? 1 :
    ((n == 4 && m4(s, 0, 104, 111, 109, 101) == 1) ? 1 :
     ((n == 4 && m4(s, 0, 114, 111, 111, 116) == 1) ? 1 :
      ((n == 8 && m8(s, 0, 120, 98, 111, 111, 116, 108, 100, 114) == 1) ? 1 :
       ((n == 13 && m8(s, 0, 108, 105, 110, 117, 120, 45, 103, 101) == 1 &&
         m4(s, 8, 110, 101, 114, 105) == 1 && gt(s, 12) == 99) ? 1 : 0))));

fn check_type_ok(s: ints, n: int) -> int =
    (check_type_a(s, n) == 1 || check_type_b(s, n) == 1) ? 1 : 0;

fn check_fmt_ok(s: ints, n: int) -> int =
    (n == 3 && m3(s, 0, 120, 102, 115) == 1) ? 1 :
    ((n == 4 && m4(s, 0, 101, 120, 116, 52) == 1) ? 1 :
     ((n == 4 && m4(s, 0, 118, 102, 97, 116) == 1) ? 1 :
      ((n == 4 && m4(s, 0, 115, 119, 97, 112) == 1) ? 1 :
       ((n == 5 && m4(s, 0, 98, 116, 114, 102) == 1 && gt(s, 4) == 115) ? 1 :
        ((n == 5 && m4(s, 0, 101, 114, 111, 102) == 1 && gt(s, 4) == 115) ? 1 :
         ((n == 5 && m4(s, 0, 101, 109, 112, 116) == 1 && gt(s, 4) == 121) ? 1 :
          ((n == 8 && m8(s, 0, 115, 113, 117, 97, 115, 104, 102, 115) == 1) ? 1 : 0)))))));

fn check_enc_ok(s: ints, n: int) -> int =
    (n == 3 && m3(s, 0, 111, 102, 102) == 1) ? 1 :
    ((n == 4 && m4(s, 0, 116, 112, 109, 50) == 1) ? 1 :
     ((n == 8 && m8(s, 0, 107, 101, 121, 45, 102, 105, 108, 101) == 1) ? 1 :
      ((n == 13 && m8(s, 0, 107, 101, 121, 45, 102, 105, 108, 101) == 1 &&
        m4(s, 8, 43, 116, 112, 109) == 1 && gt(s, 12) == 50) ? 1 : 0)));

fn check_bool_ok(s: ints, n: int) -> int =
    (n == 1 && (gt(s, 0) == 48 || gt(s, 0) == 49)) ? 1 :
    ((n == 2 && m2(s, 0, 110, 111) == 1) ? 1 :
     ((n == 2 && m2(s, 0, 111, 110) == 1) ? 1 :
      ((n == 3 && m3(s, 0, 121, 101, 115) == 1) ? 1 :
       ((n == 3 && m3(s, 0, 111, 102, 102) == 1) ? 1 :
        ((n == 4 && m4(s, 0, 116, 114, 117, 101) == 1) ? 1 :
         ((n == 5 && m4(s, 0, 102, 97, 108, 115) == 1 && gt(s, 4) == 101) ? 1 : 0))))));

// UUID: 8-4-4-4-12 (36) or "null"
fn hx4(s: ints, o: int) -> int =
    (is_hex(gt(s, o)) == 1 && is_hex(gt(s, o + 1)) == 1 &&
     is_hex(gt(s, o + 2)) == 1 && is_hex(gt(s, o + 3)) == 1) ? 1 : 0;

fn check_uuid_ok(s: ints, n: int) -> int =
    (n == 4 && m4(s, 0, 110, 117, 108, 108) == 1) ? 1 :
    ((n != 36) ? 0 :
     ((hx4(s, 0) == 1 && hx4(s, 4) == 1 && gt(s, 8) == 45 &&
       hx4(s, 9) == 1 && gt(s, 13) == 45 &&
       hx4(s, 14) == 1 && gt(s, 18) == 45 &&
       hx4(s, 19) == 1 && gt(s, 23) == 45 &&
       hx4(s, 24) == 1 && hx4(s, 28) == 1 && hx4(s, 32) == 1) ? 1 : 0));

fn dstep(s: ints, off: int, n: int, cnt: int) -> int =
    (cnt < off || off >= n) ? cnt :
    ((is_digit(gt(s, off)) == 1) ? (cnt + 1) : cnt);

fn count_digits8(s: ints, n: int) -> int =
    let c0 = dstep(s, 0, n, 0) in
    let c1 = dstep(s, 1, n, c0) in
    let c2 = dstep(s, 2, n, c1) in
    let c3 = dstep(s, 3, n, c2) in
    let c4 = dstep(s, 4, n, c3) in
    let c5 = dstep(s, 5, n, c4) in
    let c6 = dstep(s, 6, n, c5) in
    dstep(s, 7, n, c6);

fn check_uint_ok(s: ints, n: int) -> int =
    let nd = count_digits8(s, n) in
    (n >= 1 && n <= 8 && nd == n) ? 1 : 0;

fn check_size_ok(s: ints, n: int) -> int =
    let is_off = (n == 3 && m3(s, 0, 111, 102, 102) == 1) ? 1 : 0 in
    let nd = count_digits8(s, n) in
    let rem = n - nd in
    let suf = (nd < n) ? gt(s, nd) : 0 in
    (is_off == 1) ? 1 :
    ((nd < 1) ? 0 :
     ((rem == 0) ? 1 :
      ((rem == 1 && (suf == 75 || suf == 77 || suf == 71 || suf == 84 || suf == 66)) ? 1 : 0)));

fn lbl_ch(c: int) -> int = (is_alnum(c) == 1 || c == 46 || c == 95 || c == 45) ? 1 : 0;
fn lbl_chk8(s: ints, o: int, n: int, ok: int) -> int =
    let a0 = (o < n && ok == 1) ? lbl_ch(gt(s, o)) : ok in
    let a1 = (o + 1 < n && a0 == 1) ? lbl_ch(gt(s, o + 1)) : a0 in
    let a2 = (o + 2 < n && a1 == 1) ? lbl_ch(gt(s, o + 2)) : a1 in
    let a3 = (o + 3 < n && a2 == 1) ? lbl_ch(gt(s, o + 3)) : a2 in
    let a4 = (o + 4 < n && a3 == 1) ? lbl_ch(gt(s, o + 4)) : a3 in
    let a5 = (o + 5 < n && a4 == 1) ? lbl_ch(gt(s, o + 5)) : a4 in
    let a6 = (o + 6 < n && a5 == 1) ? lbl_ch(gt(s, o + 6)) : a5 in
    (o + 7 < n && a6 == 1) ? lbl_ch(gt(s, o + 7)) : a6;

fn check_label_ok(s: ints, n: int) -> int =
    (n < 1 || n > 24) ? 0 :
    let a = lbl_chk8(s, 0, n, 1) in
    let b = lbl_chk8(s, 8, n, a) in
    lbl_chk8(s, 16, n, b);

fn check_path_ok(s: ints, n: int) -> int =
    (n >= 1 && gt(s, 0) == 47) ? 1 : 0;

fn reset_tok(s: ints) -> ints =
    let s1 = si(s, 105, 0) in
    si(s1, 108, 0);

fn push_tok_char(s: ints, c: int) -> ints =
    let n = gi(s, 105) in
    (n >= 63) ? fail_s(s, 3) :
    let s1 = si(s, 200 + n, c) in
    let s2 = si(s1, 105, n + 1) in
    si(s2, 108, 1);

fn finish_section(s: ints) -> ints =
    let n = gi(s, 105) in
    let sp = gi(s, 102) in
    let s1 = (is_sec_partition(s, n) == 1) ?
             ((sp == 1) ? fail_s(s, 4) : si(s, 102, 1)) :
             fail_s(s, 4) in
    reset_tok(s1);

fn finish_key_eq(s: ints) -> ints =
    let sp = gi(s, 102) in
    let n = gi(s, 105) in
    let kid = lookup_key_id(s, n) in
    let dup = (kid > 0) ? gi(s, 108 + kid) : 0 in
    (sp == 0) ? fail_s(s, 4) :
    ((kid == 0) ? fail_s(s, 5) :
     ((dup == 1) ? fail_s(s, 6) :
      let s1 = si(s, 108 + kid, 1) in
      let s2 = si(s1, 106, kid) in
      let s3 = si(s2, 107, 0) in
      let kc = gi(s3, 103) in
      let s4 = si(s3, 103, kc + 1) in
      let s5 = si(s4, 104, 4) in
      reset_tok(s5)));

fn check_val_err_a(s: ints, kid: int, n: int) -> int =
    (kid == 1) ? ((check_type_ok(s, n) == 1) ? 0 : 8) :
    ((kid == 2) ? ((check_label_ok(s, n) == 1) ? 0 : 9) :
     ((kid == 3) ? ((check_uuid_ok(s, n) == 1) ? 0 : 10) :
      ((kid >= 4 && kid <= 6) ? ((check_uint_ok(s, n) == 1) ? 0 : 11) :
       ((kid >= 7 && kid <= 10) ? ((check_size_ok(s, n) == 1) ? 0 : 12) : 0))));

fn check_val_err_b(s: ints, kid: int, n: int) -> int =
    (kid == 11 || kid == 12) ? ((check_path_ok(s, n) == 1) ? 0 : 13) :
    ((kid == 13) ? ((check_fmt_ok(s, n) == 1) ? 0 : 14) :
     ((kid == 14) ? ((check_enc_ok(s, n) == 1) ? 0 : 15) :
      ((kid == 15 || kid == 16) ? ((check_bool_ok(s, n) == 1) ? 0 : 16) : 5)));

fn check_val_err(s: ints, kid: int, n: int, vc: int) -> int =
    (vc >= 1) ? 8 :
    ((kid <= 10) ? check_val_err_a(s, kid, n) : check_val_err_b(s, kid, n));

fn finish_val_tok_active(s: ints) -> ints =
    let n = gi(s, 105) in
    let kid = gi(s, 106) in
    let vc = gi(s, 107) in
    let ec = check_val_err(s, kid, n, vc) in
    let s1 = (ec != 0) ? fail_s(s, ec) : s in
    let s2 = si(s1, 107, vc + 1) in
    reset_tok(s2);

fn finish_val_tok(s: ints) -> ints =
    (gi(s, 108) == 0) ? s : finish_val_tok_active(s);

fn finish_val_line(s: ints) -> ints =
    let s1 = finish_val_tok(s) in
    let vc = gi(s1, 107) in
    (vc < 1) ? fail_s(s1, 7) : s1;

fn finish_line(s: ints) -> ints =
    let lm = gi(s, 104) in
    let s1 = (lm == 2) ? fail_s(s, 4) :
             ((lm == 3) ? fail_s(s, 5) :
              ((lm == 4) ? finish_val_line(s) : s)) in
    let s2 = si(s1, 104, 0) in
    let s3 = si(s2, 106, 0) in
    let s4 = si(s3, 107, 0) in
    reset_tok(s4);

fn step_cr(s: ints) -> ints =
    let s1 = finish_line(s) in
    si(s1, 104, 5);

fn step_comment(s: ints, lm: int) -> ints =
    let s1 = (lm == 4) ? finish_val_line(s) :
             ((lm == 2) ? fail_s(s, 4) :
              ((lm == 3) ? fail_s(s, 5) : s)) in
    si(s1, 104, 1);

fn step_sec_ch(s: ints, c: int) -> ints =
    (c == 93) ? si(finish_section(push_tok_char(s, c)), 104, 1) :
    push_tok_char(s, c);

fn step_key_ch(s: ints, c: int) -> ints =
    (c == 61) ? finish_key_eq(s) :
    ((is_ws(c) == 1) ? s : push_tok_char(s, c));

fn step_val_ch(s: ints, c: int) -> ints =
    (is_ws(c) == 1) ? finish_val_tok(s) : push_tok_char(s, c);

fn step_start_ch(s: ints, c: int) -> ints =
    (is_ws(c) == 1) ? s :
    ((c == 91) ? push_tok_char(si(s, 104, 2), c) :
     push_tok_char(si(s, 104, 3), c));

fn step_byte(s: ints, i: int, p: int) -> ints =
    let ok = gi(s, 100) in
    let c = gb(s, i) in
    let lm = gi(s, 104) in
    (ok == 0) ? s :
    ((is_ctrl_bad(c) == 1) ? fail_s(s, 2) :
     ((c == 13) ? step_cr(s) :
      ((c == 10) ? ((lm == 5) ? si(s, 104, 0) : finish_line(s)) :
       ((lm == 5) ? fail_s(s, 2) :
        ((lm == 1) ? s :
         ((c == 35 || c == 59) ? step_comment(s, lm) :
          ((lm == 0) ? step_start_ch(s, c) :
           ((lm == 2) ? step_sec_ch(s, c) :
            ((lm == 3) ? step_key_ch(s, c) :
             step_val_ch(s, c))))))))));

fn clear_seen_a(s: ints) -> ints =
    let s1 = si(s, 109, 0) in
    let s2 = si(s1, 110, 0) in
    let s3 = si(s2, 111, 0) in
    let s4 = si(s3, 112, 0) in
    let s5 = si(s4, 113, 0) in
    let s6 = si(s5, 114, 0) in
    let s7 = si(s6, 115, 0) in
    si(s7, 116, 0);

fn clear_seen_b(s: ints) -> ints =
    let s1 = si(s, 117, 0) in
    let s2 = si(s1, 118, 0) in
    let s3 = si(s2, 119, 0) in
    let s4 = si(s3, 120, 0) in
    let s5 = si(s4, 121, 0) in
    let s6 = si(s5, 122, 0) in
    let s7 = si(s6, 123, 0) in
    si(s7, 124, 0);

fn init_parser(s: ints) -> ints =
    let s1 = si(s, 100, 1) in
    let s2 = si(s1, 101, 0) in
    let s3 = si(s2, 102, 0) in
    let s4 = si(s3, 103, 0) in
    let s5 = si(s4, 104, 0) in
    let s6 = si(s5, 106, 0) in
    let s7 = si(s6, 107, 0) in
    let s8 = clear_seen_a(s7) in
    let s9 = clear_seen_b(s8) in
    reset_tok(s9);

fn parse_buf(s: ints, n: int) -> ints =
    let s0 = init_parser(s) in
    (n > 256) ? fail_s(s0, 3) :
    let s1 = iterate(step_byte, n, s0, 0) in
    let ok1 = gi(s1, 100) in
    let lm1 = gi(s1, 104) in
    let s2 = (ok1 == 1 && lm1 == 5) ? fail_s(s1, 2) :
             ((ok1 == 1) ? finish_line(s1) : s1) in
    let ok2 = gi(s2, 100) in
    let sp = gi(s2, 102) in
    let kc = gi(s2, 103) in
    (ok2 == 1 && (sp == 0 || kc < 1)) ? fail_s(s2, 1) : s2;

fn rec_vec(s: ints, idx: int, n: int, want_ok: int) -> ints =
    let s1 = parse_buf(s, n) in
    let got_ok = gi(s1, 100) in
    let err = gi(s1, 101) in
    let pv = (got_ok == want_ok) ? 1 : 0 in
    let s2 = si(s1, 300 + idx, pv) in
    let s3 = si(s2, 400 + idx, err) in
    let pass = gi(s3, 1) in
    let fail = gi(s3, 2) in
    let tot = gi(s3, 3) in
    let s4 = (pv == 1) ? si(s3, 1, pass + 1) : si(s3, 2, fail + 1) in
    si(s4, 3, tot + 1);

fn w1(s: ints, o: int, a: int) -> ints = ints_set(s, 500 + o, a);
fn w2(s: ints, o: int, a: int, b: int) -> ints = w1(w1(s, o, a), o + 1, b);
fn w3(s: ints, o: int, a: int, b: int, c: int) -> ints = w1(w2(s, o, a, b), o + 2, c);
fn w4(s: ints, o: int, a: int, b: int, c: int, d: int) -> ints = w2(w2(s, o, a, b), o + 2, c, d);
fn w6(s: ints, o: int, a: int, b: int, c: int, d: int, e: int, f: int) -> ints =
    w2(w4(s, o, a, b, c, d), o + 4, e, f);
fn w8(s: ints, o: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int, h: int) -> ints =
    w4(w4(s, o, a, b, c, d), o + 4, e, f, g, h);

// Common fragments
fn w_part(s: ints, o: int) -> ints = w4(w8(s, o, 91, 80, 97, 114, 116, 105, 116, 105), o + 8, 111, 110, 93, 10); // "[Partition]\n" (12)
fn w_type_eq(s: ints, o: int) -> ints = w4(s, o, 84, 121, 112, 101); // "Type" (4)
fn w_lbl_eq(s: ints, o: int) -> ints = w6(s, o, 76, 97, 98, 101, 108, 61); // "Label=" (6)
fn w_uuid_eq(s: ints, o: int) -> ints = w4(s, o, 85, 85, 73, 68); // "UUID" (4)
fn w_pri_eq(s: ints, o: int) -> ints = w1(w8(s, o, 80, 114, 105, 111, 114, 105, 116, 121), o + 8, 61); // "Priority=" (9)
fn w_wgt_eq(s: ints, o: int) -> ints = w1(w6(s, o, 87, 101, 105, 103, 104, 116), o + 6, 61); // "Weight=" (7)
fn w_pwgt_eq(s: ints, o: int) -> ints = w6(w8(s, o, 80, 97, 100, 100, 105, 110, 103, 87), o + 8, 101, 105, 103, 104, 116, 61); // "PaddingWeight=" (14)
fn w_smin_eq(s: ints, o: int) -> ints = w4(w8(s, o, 83, 105, 122, 101, 77, 105, 110, 66), o + 8, 121, 116, 101, 115); // "SizeMinBytes" (12)
fn w_smax_eq(s: ints, o: int) -> ints = w4(w8(s, o, 83, 105, 122, 101, 77, 97, 120, 66), o + 8, 121, 116, 101, 115); // "SizeMaxBytes" (12)
fn w_pmin_eq(s: ints, o: int) -> ints = w8(w8(s, o, 80, 97, 100, 100, 105, 110, 103, 77), o + 8, 105, 110, 66, 121, 116, 101, 115, 61); // "PaddingMinBytes=" (16)
fn w_copy_eq(s: ints, o: int) -> ints = w2(w8(s, o, 67, 111, 112, 121, 70, 105, 108, 101), o + 8, 115, 61); // "CopyFiles=" (10)
fn w_excl_eq(s: ints, o: int) -> ints = w4(w8(s, o, 69, 120, 99, 108, 117, 100, 101, 70), o + 8, 105, 108, 101, 115); // "ExcludeFiles" (12)
fn w_fmt_eq(s: ints, o: int) -> ints = w6(s, o, 70, 111, 114, 109, 97, 116); // "Format" (6)
fn w_enc_eq(s: ints, o: int) -> ints = w8(s, o, 69, 110, 99, 114, 121, 112, 116, 61); // "Encrypt=" (8)
fn w_fr_eq(s: ints, o: int) -> ints = w4(w8(s, o, 70, 97, 99, 116, 111, 114, 121, 82), o + 8, 101, 115, 101, 116); // "FactoryReset" (12)
fn w_gr_eq(s: ints, o: int) -> ints = w6(w8(s, o, 71, 114, 111, 119, 70, 105, 108, 101), o + 8, 83, 121, 115, 116, 101, 109); // "GrowFileSystem" (14)

fn w_esp_nl(s: ints, o: int) -> ints = w4(s, o, 101, 115, 112, 10); // "esp\n" (4)
fn w_uuid_val(s: ints, o: int) -> ints =
    w4(w8(w8(w8(w8(s, o, 49, 50, 51, 52, 53, 54, 55, 56), o + 8, 45, 49, 50, 51, 52, 45, 53, 54),
       o + 16, 55, 56, 45, 57, 97, 98, 99, 45), o + 24, 48, 49, 50, 51, 52, 53, 54, 55), o + 32, 56, 57, 97, 98); // 36

// Valid vectors 0..17 (18 total)
fn run_valid(s: ints) -> ints =
    let s0 = rec_vec(w_esp_nl(w1(w_type_eq(w_part(s, 0), 12), 16, 61), 17), 0, 21, 1) in
    let s1 = rec_vec(w1(w4(w1(w_type_eq(w_part(s0, 0), 12), 16, 61), 17, 114, 111, 111, 116), 21, 10), 1, 22, 1) in
    let s2 = rec_vec(w1(w4(w1(w_type_eq(w_part(s1, 0), 12), 16, 61), 17, 115, 119, 97, 112), 21, 10), 2, 22, 1) in
    let s3 = rec_vec(w1(w4(w1(w_type_eq(w_part(s2, 0), 12), 16, 61), 17, 104, 111, 109, 101), 21, 10), 3, 22, 1) in
    let s4 = rec_vec(w4(w1(w_type_eq(w_part(s3, 0), 12), 16, 61), 17, 118, 97, 114, 10), 4, 21, 1) in
    let s5 = rec_vec(w4(w1(w_type_eq(w_part(s4, 0), 12), 16, 61), 17, 117, 115, 114, 10), 5, 21, 1) in
    let s6 = rec_vec(w4(w_lbl_eq(w_part(s5, 0), 12), 18, 69, 70, 73, 10), 6, 22, 1) in
    let s7 = rec_vec(w1(w_uuid_val(w1(w_uuid_eq(w_part(s6, 0), 12), 16, 61), 17), 53, 10), 7, 54, 1) in
    let s8 = rec_vec(w4(w_pri_eq(w_part(s7, 0), 12), 21, 49, 48, 48, 10), 8, 25, 1) in
    let s9 = rec_vec(w1(w4(w_wgt_eq(w_part(s8, 0), 12), 19, 49, 48, 48, 48), 23, 10), 9, 24, 1) in
    let s10 = rec_vec(w3(w_pwgt_eq(w_part(s9, 0), 12), 26, 53, 48, 10), 10, 29, 1) in
    let s11 = rec_vec(w1(w4(w1(w_smin_eq(w_part(s10, 0), 12), 24, 61), 25, 53, 49, 50, 77), 29, 10), 11, 30, 1) in
    let s12 = rec_vec(w3(w1(w_smax_eq(w_part(s11, 0), 12), 24, 61), 25, 52, 71, 10), 12, 28, 1) in
    let s13 = rec_vec(w2(w_pmin_eq(w_part(s12, 0), 12), 28, 48, 10), 13, 30, 1) in
    let s14 = rec_vec(w1(w4(w_copy_eq(w_part(s13, 0), 12), 22, 47, 101, 116, 99), 26, 10), 14, 27, 1) in
    let s15 = rec_vec(w1(w4(w1(w_fmt_eq(w_part(s14, 0), 12), 18, 61), 19, 101, 120, 116, 52), 23, 10), 15, 24, 1) in
    let s16 = rec_vec(w1(w4(w_enc_eq(w_part(s15, 0), 12), 20, 116, 112, 109, 50), 24, 10), 16, 25, 1) in
    // 17: CRLF + '#' + ';' + blank + spaces + bools + no trailing LF
    let t17 = w3(w1(w_fr_eq(w2(w8(w4(w8(s16, 0, 35, 32, 99, 13, 10, 59, 32, 100), 8, 13, 10, 13, 10), 12, 91, 80, 97, 114, 116, 105, 116, 105), 20, 111, 110), 22), 34, 93), 35, 13, 10, 61) in
    let u17 = w4(w1(w_fr_eq(w2(w4(w8(w4(w8(s16, 0, 35, 32, 99, 13, 10, 59, 32, 100), 8, 13, 10, 13, 10), 12, 91, 80, 97, 114, 116, 105, 116, 105), 20, 111, 110, 93, 13), 24, 10, 70), 25), 37, 61), 38, 121, 101, 115, 10) in
    let v17 = w3(w1(w_gr_eq(w1(w_part(s16, 0), 12, 32), 13), 27, 61), 28, 32, 110, 111) in
    rec_vec(w3(w1(w_gr_eq(w4(w_part(s16, 0), 12, 35, 32, 99, 10), 16), 30, 61), 31, 32, 110, 111), 17, 34, 1);

// Structural rejections 18..31 (14 total)
fn run_bad_struct(s: ints) -> ints =
    let s18 = rec_vec(s, 18, 0, 0) in
    let s19 = rec_vec(w8(s18, 0, 35, 32, 97, 10, 59, 32, 98, 10), 19, 8, 0) in
    let s20 = rec_vec(s19, 20, 257, 0) in
    let s21 = rec_vec(w_part(s20, 0), 21, 12, 0) in
    let s22 = rec_vec(w_esp_nl(w1(w_type_eq(s21, 0), 4, 61), 5), 22, 9, 0) in
    let s23 = rec_vec(w_esp_nl(w1(w_type_eq(w2(w8(s22, 0, 91, 83, 101, 114, 118, 105, 99, 101), 8, 93, 10), 10), 14, 61), 15), 23, 19, 0) in
    let s24 = rec_vec(w_esp_nl(w1(w_type_eq(w4(w8(s23, 0, 91, 80, 97, 114, 116, 105, 116, 105), 8, 111, 110, 10, 84), 11), 15, 61), 16), 24, 20, 0) in
    let s25 = rec_vec(w_esp_nl(w1(w_type_eq(w_part(w_part(s24, 0), 12), 24), 28, 61), 29), 25, 33, 0) in
    let s26 = rec_vec(w8(w_part(s25, 0), 12, 70, 111, 111, 61, 98, 97, 114, 10), 26, 20, 0) in
    let s27 = rec_vec(w_esp_nl(w1(w_type_eq(w_esp_nl(w1(w_type_eq(w_part(s26, 0), 12), 16, 61), 17), 21), 25, 61), 26), 27, 30, 0) in
    let s28 = rec_vec(w4(w1(w_fmt_eq(w1(w4(w1(w_fmt_eq(w_part(s27, 0), 12), 18, 61), 19, 101, 120, 116, 52), 23, 10), 24), 30, 61), 31, 120, 102, 115, 10), 28, 35, 0) in
    let s29 = rec_vec(w1(w_type_eq(w_part(s28, 0), 12), 16, 10), 29, 17, 0) in
    let s30 = rec_vec(w2(w_type_eq(w_part(s29, 0), 12), 16, 61, 10), 30, 18, 0) in
    rec_vec(w1(w_lbl_eq(w_part(s30, 0), 12), 18, 10), 31, 19, 0);

// Value/encoding rejections 32..45 (14 total)
fn run_bad_vals(s: ints) -> ints =
    let s32 = rec_vec(w1(w4(w1(w_type_eq(w_part(s, 0), 12), 16, 61), 17, 110, 116, 102, 115), 21, 10), 32, 22, 0) in
    let s33 = rec_vec(w6(w1(w_fmt_eq(w_part(s32, 0), 12), 18, 61), 19, 102, 97, 116, 51, 50, 10), 33, 25, 0) in
    let s34 = rec_vec(w4(w_enc_eq(w_part(s33, 0), 12), 20, 97, 101, 115, 10), 34, 24, 0) in
    let s35 = rec_vec(w4(w1(w_uuid_eq(w_part(s34, 0), 12), 16, 61), 17, 98, 97, 100, 10), 35, 21, 0) in
    let s36 = rec_vec(w4(w_pri_eq(w_part(s35, 0), 12), 21, 97, 98, 99, 10), 36, 25, 0) in
    let s37 = rec_vec(w3(w_wgt_eq(w_part(s36, 0), 12), 19, 45, 53, 10), 37, 22, 0) in
    let s38 = rec_vec(w4(w1(w_smin_eq(w_part(s37, 0), 12), 24, 61), 25, 49, 48, 88, 10), 38, 29, 0) in
    let s39 = rec_vec(w4(w_copy_eq(w_part(s38, 0), 12), 22, 114, 101, 108, 10), 39, 26, 0) in
    let s40 = rec_vec(w4(w1(w_excl_eq(w_part(s39, 0), 12), 24, 61), 25, 114, 101, 108, 10), 40, 29, 0) in
    let s41 = rec_vec(w6(w1(w_fr_eq(w_part(s40, 0), 12), 24, 61), 25, 109, 97, 121, 98, 101, 10), 41, 31, 0) in
    let s42 = rec_vec(w2(w1(w_gr_eq(w_part(s41, 0), 12), 26, 61), 27, 50, 10), 42, 29, 0) in
    let s43 = rec_vec(w6(w1(w_type_eq(w_part(s42, 0), 12), 16, 61), 17, 101, 115, 112, 32, 120, 10), 43, 23, 0) in
    let s44 = rec_vec(w4(w1(w_fmt_eq(w_part(s43, 0), 12), 18, 61), 19, 120, 102, 115, 0), 44, 23, 0) in
    rec_vec(w4(w1(w_fmt_eq(w_part(s44, 0), 12), 18, 61), 19, 120, 102, 115, 13), 45, 23, 0);

fn main(s: ints) -> ints =
    let s0 = ints_set(s, 0, 1380995668) in
    let s1 = ints_set(s0, 1, 0) in
    let s2 = ints_set(s1, 2, 0) in
    let s3 = ints_set(s2, 3, 0) in
    let s4 = ints_set(s3, 4, 0) in
    let s5 = run_valid(s4) in
    let s6 = run_bad_struct(s5) in
    let s7 = run_bad_vals(s6) in
    let pass = ints_get(s7, 1, 0) in
    let fail = ints_get(s7, 2, 0) in
    let tot = ints_get(s7, 3, 0) in
    let ok = (fail == 0 && pass == tot && tot >= 44) ? 1 : 0 in
    ints_set(s7, 4, ok);
