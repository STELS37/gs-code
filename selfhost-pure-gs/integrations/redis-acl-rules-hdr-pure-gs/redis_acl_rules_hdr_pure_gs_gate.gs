// redis_acl_rules_hdr_pure_gs_gate.gs
// Redis users.acl ACL rule file validator in pure GS zero-libc ELF64.
//
// Slot map:
//   0: magic 0x5241434c ("RACL") = 1380008780
//   1: PASS count
//   2: FAIL count
//   3: TOTAL count
//   4: ALL_OK (1 iff FAIL==0 && PASS==TOTAL && TOTAL>=44)
//   100: ok (1=valid, 0=error)
//   101: err (0=OK, 1=empty, 2=ctrl, 3=oversized, 4=bad_kw, 5=bad_user,
//             6=dup_user, 7=bad_tok, 8=bad_hash, 9=no_users)
//   102: user_count
//   103: line_mode (0=start, 1=comment, 2=in_tok, 3=between_toks, 4=saw_cr)
//   104: tok_len
//   105: tok_idx (index of token on current line, 0-based)
//   106: h1 (rolling hash 1 mod 65521 for current token)
//   107: h2 (rolling hash 2 mod 65519 for current token)
//   108: h3 (rolling hash 3 mod 65497 for current token)
//   109: hash_ok (1 if token bytes after '#' are all hex)
//   200..279: token buffer (max 80 bytes)
//   300..343: per-vector pass flag (1=PASS, 0=FAIL)
//   400..443: per-vector actual err_code
//   500..755: input byte buffer (max 256 bytes)
//   1100..1131: seen user tuples (8 users x 4 ints: len, h1, h2, h3)

fn gi(s: ints, idx: int) -> int = ints_get(s, idx, 0);
fn si(s: ints, idx: int, v: int) -> ints = ints_set(s, idx, v);
fn gb(s: ints, off: int) -> int = ints_get(s, 500 + off, 0);
fn gt(s: ints, off: int) -> int = ints_get(s, 200 + off, 0);

fn is_ws(c: int) -> int = (c == 32 || c == 9) ? 1 : 0;
fn is_digit(c: int) -> int = (c >= 48 && c <= 57) ? 1 : 0;
fn is_lower(c: int) -> int = (c >= 97 && c <= 122) ? 1 : 0;
fn is_upper(c: int) -> int = (c >= 65 && c <= 90) ? 1 : 0;
fn is_alpha(c: int) -> int = (is_lower(c) == 1 || is_upper(c) == 1) ? 1 : 0;
fn is_alnum(c: int) -> int = (is_alpha(c) == 1 || is_digit(c) == 1) ? 1 : 0;
fn is_hex(c: int) -> int = (is_digit(c) == 1 || (c >= 97 && c <= 102) || (c >= 65 && c <= 70)) ? 1 : 0;
fn is_user_ch(c: int) -> int = (is_alnum(c) == 1 || c == 46 || c == 95 || c == 45) ? 1 : 0;
fn is_cat_ch(c: int) -> int = (is_lower(c) == 1 || is_digit(c) == 1 || c == 95) ? 1 : 0;
fn is_cmd_ch(c: int) -> int = (is_alnum(c) == 1 || c == 95 || c == 124 || c == 58 || c == 45) ? 1 : 0;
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

// Exact keyword matchers
fn kw_user(s: ints, n: int) -> int = (n == 4 && m4(s, 0, 117, 115, 101, 114) == 1) ? 1 : 0;
fn kw_on(s: ints, n: int) -> int = (n == 2 && m2(s, 0, 111, 110) == 1) ? 1 : 0;
fn kw_off(s: ints, n: int) -> int = (n == 3 && m3(s, 0, 111, 102, 102) == 1) ? 1 : 0;
fn kw_nopass(s: ints, n: int) -> int = (n == 6 && m6(s, 0, 110, 111, 112, 97, 115, 115) == 1) ? 1 : 0;
fn kw_resetpass(s: ints, n: int) -> int =
    (n == 9 && m8(s, 0, 114, 101, 115, 101, 116, 112, 97, 115) == 1 && gt(s, 8) == 115) ? 1 : 0;
fn kw_resetkeys(s: ints, n: int) -> int =
    (n == 9 && m8(s, 0, 114, 101, 115, 101, 116, 107, 101, 121) == 1 && gt(s, 8) == 115) ? 1 : 0;
fn kw_allkeys(s: ints, n: int) -> int =
    (n == 7 && m6(s, 0, 97, 108, 108, 107, 101, 121) == 1 && gt(s, 6) == 115) ? 1 : 0;
fn kw_allcommands(s: ints, n: int) -> int =
    (n == 11 && m8(s, 0, 97, 108, 108, 99, 111, 109, 109, 97) == 1 && m3(s, 8, 110, 100, 115) == 1) ? 1 : 0;
fn kw_nocommands(s: ints, n: int) -> int =
    (n == 10 && m8(s, 0, 110, 111, 99, 111, 109, 109, 97, 110) == 1 && m2(s, 8, 100, 115) == 1) ? 1 : 0;

// Check if seen slot u matches current (len, h1, h2, h3)
fn slot_eq(s: ints, u: int, n: int, h1: int, h2: int, h3: int) -> int =
    let base = 1100 + u * 4 in
    (gi(s, base) == n && gi(s, base + 1) == h1 && gi(s, base + 2) == h2 && gi(s, base + 3) == h3) ? 1 : 0;

fn is_dup_user(s: ints, uc: int, n: int, h1: int, h2: int, h3: int) -> int =
    let d0 = (uc > 0 && slot_eq(s, 0, n, h1, h2, h3) == 1) ? 1 : 0 in
    let d1 = (uc > 1 && slot_eq(s, 1, n, h1, h2, h3) == 1) ? 1 : 0 in
    let d2 = (uc > 2 && slot_eq(s, 2, n, h1, h2, h3) == 1) ? 1 : 0 in
    let d3 = (uc > 3 && slot_eq(s, 3, n, h1, h2, h3) == 1) ? 1 : 0 in
    let d4 = (uc > 4 && slot_eq(s, 4, n, h1, h2, h3) == 1) ? 1 : 0 in
    let d5 = (uc > 5 && slot_eq(s, 5, n, h1, h2, h3) == 1) ? 1 : 0 in
    let d6 = (uc > 6 && slot_eq(s, 6, n, h1, h2, h3) == 1) ? 1 : 0 in
    let d7 = (uc > 7 && slot_eq(s, 7, n, h1, h2, h3) == 1) ? 1 : 0 in
    (d0 + d1 + d2 + d3 + d4 + d5 + d6 + d7 > 0) ? 1 : 0;

fn store_user(s: ints, uc: int, n: int, h1: int, h2: int, h3: int) -> ints =
    let base = 1100 + uc * 4 in
    let s1 = si(s, base, n) in
    let s2 = si(s1, base + 1, h1) in
    let s3 = si(s2, base + 2, h2) in
    let s4 = si(s3, base + 3, h3) in
    si(s4, 102, uc + 1);

fn finalize_user_tok(s: ints, n: int) -> ints =
    let uok = gi(s, 110) in
    let uc = gi(s, 102) in
    let h1 = gi(s, 106) in
    let h2 = gi(s, 107) in
    let h3 = gi(s, 108) in
    (n < 1 || n > 32 || uok == 0) ? fail_s(s, 5) :
    ((is_dup_user(s, uc, n, h1, h2, h3) == 1) ? fail_s(s, 6) :
     ((uc < 8) ? store_user(s, uc, n, h1, h2, h3) : si(s, 102, uc + 1)));

fn finalize_rule_tok(s: ints, n: int) -> ints =
    let c0 = gt(s, 0) in
    let c1 = (n > 1) ? gt(s, 1) : 0 in
    let hok = gi(s, 109) in
    let cok = gi(s, 111) in
    let mok = gi(s, 112) in
    (kw_on(s, n) == 1 || kw_off(s, n) == 1 || kw_nopass(s, n) == 1 ||
     kw_resetpass(s, n) == 1 || kw_resetkeys(s, n) == 1 ||
     kw_allkeys(s, n) == 1 || kw_allcommands(s, n) == 1 || kw_nocommands(s, n) == 1) ? s :
    ((c0 == 62) ? ((n >= 2) ? s : fail_s(s, 7)) :
     ((c0 == 35) ? ((n == 65 && hok == 1) ? s : fail_s(s, 8)) :
      ((c0 == 126) ? ((n >= 2) ? s : fail_s(s, 7)) :
       ((c0 == 43 || c0 == 45) ?
         ((c1 == 64) ? ((n >= 3 && cok == 1) ? s : fail_s(s, 7)) :
                       ((n >= 2 && mok == 1) ? s : fail_s(s, 7))) :
         fail_s(s, 7)))));

fn finalize_tok_dispatch(s: ints, n: int, ti: int) -> ints =
    let is_kw = kw_user(s, n) in
    let err_kw = (ti == 0 && is_kw == 0) ? 1 : 0 in
    let s1 = (err_kw == 1) ? fail_s(s, 4) : s in
    let s2 = (ti == 1) ? finalize_user_tok(s1, n) : s1 in
    (ti >= 2) ? finalize_rule_tok(s2, n) : s2;

fn finalize_tok(s: ints) -> ints =
    let n = gi(s, 104) in
    let ti = gi(s, 105) in
    let s1 = finalize_tok_dispatch(s, n, ti) in
    let s2 = si(s1, 104, 0) in
    si(s2, 105, ti + 1);

fn finalize_line(s: ints) -> ints =
    let ti = gi(s, 105) in
    let s1 = (ti == 1) ? fail_s(s, 5) : s in
    si(s1, 105, 0);

fn reset_tok_state(s: ints) -> ints =
    let s1 = si(s, 104, 0) in
    let s2 = si(s1, 106, 0) in
    let s3 = si(s2, 107, 0) in
    let s4 = si(s3, 108, 0) in
    let s5 = si(s4, 109, 1) in
    let s6 = si(s5, 110, 1) in
    let s7 = si(s6, 111, 1) in
    si(s7, 112, 1);

fn push_tok_ok(s: ints, c: int, n: int) -> ints =
    let s1 = si(s, 200 + n, c) in
    let h1 = (gi(s1, 106) * 31 + c) % 65521 in
    let h2 = (gi(s1, 107) * 131 + c) % 65519 in
    let h3 = (gi(s1, 108) * 257 + c) % 65497 in
    let s2 = si(s1, 106, h1) in
    let s3 = si(s2, 107, h2) in
    let s4 = si(s3, 108, h3) in
    let s5 = (n >= 1 && is_hex(c) == 0) ? si(s4, 109, 0) : s4 in
    let s6 = (is_user_ch(c) == 0) ? si(s5, 110, 0) : s5 in
    let s7 = (n >= 2 && is_cat_ch(c) == 0) ? si(s6, 111, 0) : s6 in
    let s8 = (n >= 1 && is_cmd_ch(c) == 0) ? si(s7, 112, 0) : s7 in
    si(s8, 104, n + 1);

fn push_tok_byte(s: ints, c: int) -> ints =
    let n = gi(s, 104) in
    (n >= 80) ? fail_s(s, 3) : push_tok_ok(s, c, n);

fn start_tok(s: ints, c: int) -> ints =
    let s1 = reset_tok_state(s) in
    let s2 = push_tok_byte(s1, c) in
    si(s2, 103, 2);

fn step_byte_m(s: ints, c: int, m: int) -> ints =
    (m == 4) ? ((c == 10) ? si(finalize_line(s), 103, 0) : fail_s(s, 2)) :
    ((m == 1) ?
      ((c == 10) ? si(s, 103, 0) : ((c == 13) ? si(s, 103, 4) : s)) :
      ((m == 0) ?
        ((is_ws(c) == 1) ? s :
         ((c == 35) ? si(s, 103, 1) :
          ((c == 10) ? s :
           ((c == 13) ? si(s, 103, 4) : start_tok(s, c))))) :
        ((m == 2) ?
          ((is_ws(c) == 1) ? si(finalize_tok(s), 103, 3) :
           ((c == 10) ? si(finalize_line(finalize_tok(s)), 103, 0) :
            ((c == 13) ? si(finalize_tok(s), 103, 4) : push_tok_byte(s, c)))) :
          ((is_ws(c) == 1) ? s :
           ((c == 10) ? si(finalize_line(s), 103, 0) :
            ((c == 13) ? si(s, 103, 4) : start_tok(s, c)))))));

fn step_byte_c(s: ints, c: int) -> ints =
    let m = gi(s, 103) in
    (is_ctrl_bad(c) == 1) ? fail_s(s, 2) : step_byte_m(s, c, m);

fn step_byte(s: ints, i: int, p: int) -> ints =
    let c = gb(s, i) in
    (gi(s, 100) == 0) ? s : step_byte_c(s, c);

fn clear_seen(s: ints) -> ints =
    let s0 = si(s, 1100, 0) in
    let s1 = si(s0, 1104, 0) in
    let s2 = si(s1, 1108, 0) in
    let s3 = si(s2, 1112, 0) in
    let s4 = si(s3, 1116, 0) in
    let s5 = si(s4, 1120, 0) in
    let s6 = si(s5, 1124, 0) in
    si(s6, 1128, 0);

fn init_parse(s: ints) -> ints =
    let s1 = si(s, 100, 1) in
    let s2 = si(s1, 101, 0) in
    let s3 = si(s2, 102, 0) in
    let s4 = si(s3, 103, 0) in
    let s5 = si(s4, 104, 0) in
    let s6 = si(s5, 105, 0) in
    let s7 = reset_tok_state(s6) in
    clear_seen(s7);

fn finalize_eof_check_users(s: ints) -> ints =
    let ok = gi(s, 100) in
    let uc = gi(s, 102) in
    (ok == 1 && uc == 0) ? fail_s(s, 9) : s;

fn finalize_eof_ok(s: ints) -> ints =
    let m = gi(s, 103) in
    let s1 = (m == 4) ? fail_s(s, 2) :
             ((m == 2) ? finalize_line(finalize_tok(s)) :
              ((m == 3) ? finalize_line(s) : s)) in
    finalize_eof_check_users(s1);

fn finalize_eof(s: ints) -> ints =
    (gi(s, 100) == 0) ? s : finalize_eof_ok(s);

fn validate(s: ints, n: int) -> ints =
    let s0 = init_parse(s) in
    let s1 = (n <= 0) ? fail_s(s0, 1) : s0 in
    let s2 = (n > 256) ? fail_s(s1, 3) : s1 in
    let ok = gi(s2, 100) in
    let s3 = (ok == 1) ? iterate(step_byte, n, s2, 0) : s2 in
    finalize_eof(s3);

fn rec_vec(s: ints, vid: int, n: int, want_ok: int) -> ints =
    let s1 = validate(s, n) in
    let ok = gi(s1, 100) in
    let ec = gi(s1, 101) in
    let pass = (ok == want_ok) ? 1 : 0 in
    let s2 = si(s1, 300 + vid, pass) in
    let s3 = si(s2, 400 + vid, ec) in
    let p0 = gi(s3, 1) in
    let f0 = gi(s3, 2) in
    let t0 = gi(s3, 3) in
    let s4 = (pass == 1) ? si(s3, 1, p0 + 1) : si(s3, 2, f0 + 1) in
    si(s4, 3, t0 + 1);

// Byte writers into input buffer at 500+off
fn wb(s: ints, o: int, c: int) -> ints = si(s, 500 + o, c);
fn w2(s: ints, o: int, a: int, b: int) -> ints = wb(wb(s, o, a), o + 1, b);
fn w3(s: ints, o: int, a: int, b: int, c: int) -> ints = wb(w2(s, o, a, b), o + 2, c);
fn w4(s: ints, o: int, a: int, b: int, c: int, d: int) -> ints = w2(w2(s, o, a, b), o + 2, c, d);
fn w6(s: ints, o: int, a: int, b: int, c: int, d: int, e: int, f: int) -> ints =
    w2(w4(s, o, a, b, c, d), o + 4, e, f);
fn w8(s: ints, o: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int, h: int) -> ints =
    w4(w4(s, o, a, b, c, d), o + 4, e, f, g, h);

// Common fragment writers
// "user " (5)
fn wuser(s: ints, o: int) -> ints = wb(w4(s, o, 117, 115, 101, 114), o + 4, 32);
// "alice " (6)
fn walice(s: ints, o: int) -> ints = w6(s, o, 97, 108, 105, 99, 101, 32);
// "user alice on " (14)
fn wualiceon(s: ints, o: int) -> ints = w3(walice(wuser(s, o), o + 5), o + 11, 111, 110, 32);
// "nopass" (6)
fn wnopass(s: ints, o: int) -> ints = w6(s, o, 110, 111, 112, 97, 115, 115);
// "user alice on nopass" (20)
fn wbase(s: ints, o: int) -> ints = wnopass(wualiceon(s, o), o + 14);
// Write 16 copies of byte c at o
fn wrep16(s: ints, o: int, c: int) -> ints =
    w8(w8(s, o, c, c, c, c, c, c, c, c), o + 8, c, c, c, c, c, c, c, c);
// Write 64 copies of byte c at o
fn wrep64(s: ints, o: int, c: int) -> ints =
    wrep16(wrep16(wrep16(wrep16(s, o, c), o + 16, c), o + 32, c), o + 48, c);
// "bob " (4)
fn wbob(s: ints, o: int) -> ints = w4(s, o, 98, 111, 98, 32);

// Valid vectors (0..11)
fn run_tests_a(s: ints) -> ints =
    // 0: "user default on nopass ~* +@all\n" (32)
    let t0 = w8(w8(w8(w8(s, 0,
        117, 115, 101, 114, 32, 100, 101, 102), 8,
        97, 117, 108, 116, 32, 111, 110, 32), 16,
        110, 111, 112, 97, 115, 115, 32, 126), 24,
        42, 32, 43, 64, 97, 108, 108, 10) in
    let s0 = rec_vec(t0, 0, 32, 1) in
    // 1: "user alice on >secret ~app:* +@read -@dangerous\n" (48)
    let t1 = w8(w4(w6(w8(w8(wualiceon(s0, 0), 14,
        62, 115, 101, 99, 114, 101, 116, 32), 22,
        126, 97, 112, 112, 58, 42, 32, 43), 30,
        64, 114, 101, 97, 100, 32), 36,
        45, 64, 100, 97), 40,
        110, 103, 101, 114, 111, 117, 115, 10) in
    let s1 = rec_vec(t1, 1, 48, 1) in
    // 2: "user bob off nocommands\n" (24)
    let t2 = w8(w3(w4(wbob(wuser(s1, 0), 5), 9, 111, 102, 102, 32), 13, 110, 111, 99), 16,
        111, 109, 109, 97, 110, 100, 115, 10) in
    let s2 = rec_vec(t2, 2, 24, 1) in
    // 3: "user alice on #<64x'a'> allkeys allcommands\n" (100)
    let t3 = w4(w8(w8(wrep64(wb(wualiceon(s2, 0), 14, 35), 15, 97), 79,
        32, 97, 108, 108, 107, 101, 121, 115), 87,
        32, 97, 108, 108, 99, 111, 109, 109), 95,
        97, 110, 100, 115) in
    let s3 = rec_vec(wb(t3, 99, 10), 3, 100, 1) in
    // 4: "user alice on #<64x'A'> +get +set\n" (90)
    let t4 = w2(w8(wrep64(wb(wualiceon(s3, 0), 14, 35), 15, 65), 79,
        32, 43, 103, 101, 116, 32, 43, 115), 87, 101, 116) in
    let s4 = rec_vec(wb(t4, 89, 10), 4, 90, 1) in
    // 5: "user alice on resetpass resetkeys nopass\n" (41)
    let t5 = wb(w6(w8(w8(w4(wualiceon(s4, 0), 14,
        114, 101, 115, 101), 18,
        116, 112, 97, 115, 115, 32, 114, 101), 26,
        115, 101, 116, 107, 101, 121, 115, 32), 34,
        110, 111, 112, 97, 115, 115), 40, 10) in
    let s5 = rec_vec(t5, 5, 41, 1) in
    // 6: "user u1 on ~cache:* +get -flushall\n" (35)
    let t6 = w3(w8(w8(w8(w8(s5, 0,
        117, 115, 101, 114, 32, 117, 49, 32), 8,
        111, 110, 32, 126, 99, 97, 99, 104), 16,
        101, 58, 42, 32, 43, 103, 101, 116), 24,
        32, 45, 102, 108, 117, 115, 104, 97), 32, 108, 108, 10) in
    let s6 = rec_vec(t6, 6, 35, 1) in
    // 7: "user svc-01.a on >p@ss! ~t:* +acl|whoami\n" (41)
    let t7 = wb(w8(w8(w8(w8(w8(s6, 0,
        117, 115, 101, 114, 32, 115, 118, 99), 8,
        45, 48, 49, 46, 97, 32, 111, 110), 16,
        32, 62, 112, 64, 115, 115, 33, 32), 24,
        126, 116, 58, 42, 32, 43, 97, 99), 32,
        108, 124, 119, 104, 111, 97, 109, 105), 40, 10) in
    let s7 = rec_vec(t7, 7, 41, 1) in
    // 8: "# comment\nuser alice on nopass +get\n" (36)
    let t8 = wb(w4(wbase(w2(w8(s7, 0, 35, 32, 99, 111, 109, 109, 101, 110), 8, 116, 10), 10), 30,
        32, 43, 103, 101), 34, 116) in
    let s8 = rec_vec(wb(t8, 35, 10), 8, 36, 1) in
    // 9: "user alice on nopass\r\nuser bob off +get\r\n" (41)
    let t9 = wb(w8(w8(w2(wbase(s8, 0), 20, 13, 10), 22,
        117, 115, 101, 114, 32, 98, 111, 98), 30,
        32, 111, 102, 102, 32, 43, 103, 101), 38, 116) in
    let s9 = rec_vec(w2(t9, 39, 13, 10), 9, 41, 1) in
    // 10: "\n  \t \n# h\nuser alice on nopass\n\n" (32)
    let t10 = w2(wbase(w4(w6(s9, 0, 10, 32, 32, 9, 32, 10), 6, 35, 32, 104, 10), 10), 30, 10, 10) in
    let s10 = rec_vec(t10, 10, 32, 1) in
    // 11: "user alice on nopass" (20, no trailing LF)
    rec_vec(wbase(s10, 0), 11, 20, 1);

// Valid vectors (12..17)
fn run_tests_b1(s: ints) -> ints =
    // 12: "user alice on nopass +get -@write ~a:*\n" (39)
    let t12 = wb(w6(w8(w4(wbase(s, 0), 20, 32, 43, 103, 101), 24,
        116, 32, 45, 64, 119, 114, 105, 116), 32, 101, 32, 126, 97, 58, 42), 38, 10) in
    let s12 = rec_vec(t12, 12, 39, 1) in
    // 13: "user\talice\ton\tnopass\t+@read\n" (28)
    let t13 = w4(w8(w8(w8(s12, 0,
        117, 115, 101, 114, 9, 97, 108, 105), 8,
        99, 101, 9, 111, 110, 9, 110, 111), 16,
        112, 97, 115, 115, 9, 43, 64, 114), 24, 101, 97, 100, 10) in
    let s13 = rec_vec(t13, 13, 28, 1) in
    // 14: "user alice on >a ~*\n" (20)
    let t14 = w6(wualiceon(s13, 0), 14, 62, 97, 32, 126, 42, 10) in
    let s14 = rec_vec(t14, 14, 20, 1) in
    // 15: "user alice on nopass +@all -@admin\n" (35)
    let t15 = wb(w6(w8(wbase(s14, 0), 20, 32, 43, 64, 97, 108, 108, 32, 45), 28,
        64, 97, 100, 109, 105, 110), 34, 10) in
    let s15 = rec_vec(t15, 15, 35, 1) in
    // 16: "user alice on\n" (14)
    let t16 = w3(walice(wuser(s15, 0), 5), 11, 111, 110, 10) in
    let s16 = rec_vec(t16, 16, 14, 1) in
    // 17: "user u1 on\nuser u2 off\nuser u3 on >x\n" (37)
    let t17 = wb(w4(w8(w8(w8(w8(s16, 0,
        117, 115, 101, 114, 32, 117, 49, 32), 8,
        111, 110, 10, 117, 115, 101, 114, 32), 16,
        117, 50, 32, 111, 102, 102, 10, 117), 24,
        115, 101, 114, 32, 117, 51, 32, 111), 32,
        110, 32, 62, 120), 36, 10) in
    rec_vec(t17, 17, 37, 1);

// Invalid vectors (18..25)
fn run_tests_b(s: ints) -> ints =
    let s17 = run_tests_b1(s) in
    // 18: empty (n=0)
    let s18 = rec_vec(s17, 18, 0, 0) in
    // 19: oversized (n=257)
    let s19 = rec_vec(s18, 19, 257, 0) in
    // 20: comments only "# only\n" (7)
    let s20 = rec_vec(wb(w6(s19, 0, 35, 32, 111, 110, 108, 121), 6, 10), 20, 7, 0) in
    // 21: missing 'user' keyword: "alice on nopass\n" (16)
    let s21 = rec_vec(wb(wnopass(w3(walice(s20, 0), 6, 111, 110, 32), 9), 15, 10), 21, 16, 0) in
    // 22: wrong keyword: "role alice on\n" (14)
    let s22 = rec_vec(w3(walice(w6(s21, 0, 114, 111, 108, 101, 32, 97), 5), 11, 111, 110, 10), 22, 14, 0) in
    // 23: missing username: "user\n" (5)
    let s23 = rec_vec(wb(w4(s22, 0, 117, 115, 101, 114), 4, 10), 23, 5, 0) in
    // 24: invalid username char: "user al!ce on\n" (14)
    let s24 = rec_vec(w3(w6(wuser(s23, 0), 5, 97, 108, 33, 99, 101, 32), 11, 111, 110, 10), 24, 14, 0) in
    // 25: duplicate username: "user alice on\nuser alice off\n" (29)
    let t25 = w4(walice(wuser(w3(walice(wuser(s24, 0), 5), 11, 111, 110, 10), 14), 19), 25, 111, 102, 102, 10) in
    rec_vec(t25, 25, 29, 0);

// Invalid vectors (26..35)
fn run_tests_c(s: ints) -> ints =
    // 26: duplicate user with comment between: "user bob on\n# m\nuser bob on\n" (28)
    let t26b = w8(w8(w8(w4(s, 0,
        117, 115, 101, 114), 4,
        32, 98, 111, 98, 32, 111, 110, 10), 12,
        35, 32, 109, 10, 117, 115, 101, 114), 20,
        32, 98, 111, 98, 32, 111, 110, 10) in
    let s26 = rec_vec(t26b, 26, 28, 0) in
    // 27: bad token: "user alice maybe\n" (17)
    let s27 = rec_vec(w6(walice(wuser(s26, 0), 5), 11, 109, 97, 121, 98, 101, 10), 27, 17, 0) in
    // 28: uppercase ALLKEYS: "user alice on ALLKEYS\n" (22)
    let s28 = rec_vec(w8(wualiceon(s27, 0), 14, 65, 76, 76, 75, 69, 89, 83, 10), 28, 22, 0) in
    // 29: bare '>': "user alice on >\n" (16)
    let s29 = rec_vec(w2(wualiceon(s28, 0), 14, 62, 10), 29, 16, 0) in
    // 30: bare '~': "user alice on ~\n" (16)
    let s30 = rec_vec(w2(wualiceon(s29, 0), 14, 126, 10), 30, 16, 0) in
    // 31: bare '+': "user alice on +\n" (16)
    let s31 = rec_vec(w2(wualiceon(s30, 0), 14, 43, 10), 31, 16, 0) in
    // 32: bare '-': "user alice on -\n" (16)
    let s32 = rec_vec(w2(wualiceon(s31, 0), 14, 45, 10), 32, 16, 0) in
    // 33: bare '+@': "user alice on +@\n" (17)
    let s33 = rec_vec(w3(wualiceon(s32, 0), 14, 43, 64, 10), 33, 17, 0) in
    // 34: uppercase category: "user alice on +@READ\n" (21)
    let s34 = rec_vec(wb(w6(wualiceon(s33, 0), 14, 43, 64, 82, 69, 65, 68), 20, 10), 34, 21, 0) in
    // 35: bad cmd char: "user alice on +get!\n" (20)
    rec_vec(w6(wualiceon(s34, 0), 14, 43, 103, 101, 116, 33, 10), 35, 20, 0);

// Invalid vectors (36..43)
fn run_tests_d(s: ints) -> ints =
    // 36: hash too short (63 hex): "user alice on #" + 63*'a' + "\n" (79)
    let t36 = wb(wrep16(wrep16(wrep16(w8(w4(w3(wb(wualiceon(s, 0), 14, 35), 15, 97, 97, 97), 18, 97, 97, 97, 97), 22, 97, 97, 97, 97, 97, 97, 97, 97), 30, 97), 46, 97), 62, 97), 78, 10) in
    let s36 = rec_vec(t36, 36, 79, 0) in
    // 37: hash too long (65 hex): "user alice on #" + 65*'a' + "\n" (81)
    let t37 = w2(wrep64(wb(wualiceon(s36, 0), 14, 35), 15, 97), 79, 97, 10) in
    let s37 = rec_vec(t37, 37, 81, 0) in
    // 38: hash non-hex (63*'a' + 'g'): (80)
    let t38 = w2(wrep64(wb(wualiceon(s37, 0), 14, 35), 15, 97), 78, 103, 10) in
    let s38 = rec_vec(t38, 38, 80, 0) in
    // 39: empty hash '#': "user alice on #\n" (16)
    let s39 = rec_vec(w2(wualiceon(s38, 0), 14, 35, 10), 39, 16, 0) in
    // 40: control byte NUL: "user alice on nopass\0\n" (22)
    let s40 = rec_vec(w2(wbase(s39, 0), 20, 0, 10), 40, 22, 0) in
    // 41: control byte DEL 127: "user alice on nopass\x7f\n" (22)
    let s41 = rec_vec(w2(wbase(s40, 0), 20, 127, 10), 41, 22, 0) in
    // 42: bare CR without LF: "user alice on nopass\r" (21)
    let s42 = rec_vec(wb(wbase(s41, 0), 20, 13), 42, 21, 0) in
    // 43: non-ASCII byte 200: "user alice on nopass\xc8\n" (22)
    rec_vec(w2(wbase(s42, 0), 20, 200, 10), 43, 22, 0);

fn main(s: ints) -> ints =
    let s0 = ints_set(s, 0, 1380008780) in // 0x5241434c ("RACL")
    let s1 = ints_set(s0, 1, 0) in
    let s2 = ints_set(s1, 2, 0) in
    let s3 = ints_set(s2, 3, 0) in
    let s4 = ints_set(s3, 4, 0) in
    let s5 = run_tests_a(s4) in
    let s6 = run_tests_b(s5) in
    let s7 = run_tests_c(s6) in
    let s8 = run_tests_d(s7) in
    let pass = ints_get(s8, 1, 0) in
    let fail = ints_get(s8, 2, 0) in
    let tot = ints_get(s8, 3, 0) in
    let ok = (fail == 0 && pass == tot && tot >= 44) ? 1 : 0 in
    ints_set(s8, 4, ok);
