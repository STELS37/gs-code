// systemd_system_conf_hdr_pure_gs_gate.gs
// systemd-system.conf(5) /etc/systemd/system.conf INI validator in pure GS zero-libc ELF64.
//
// Slot map:
//   0: magic 0x53595343 ("SYSC") = 1398362947
//   1: PASS count
//   2: FAIL count
//   3: TOTAL count
//   4: ALL_OK (1 iff FAIL==0 && PASS==TOTAL && TOTAL>=44)
//   100: ok (1=valid, 0=error)
//   101: err (0=OK, 1=empty, 2=ctrl, 3=oversized, 4=bad_section, 5=bad_key,
//             6=dup_key, 7=empty_val, 8=bad_loglevel, 9=bad_logtarget,
//             10=bad_duration, 11=bad_nofile, 12=bad_bool)
//   102: saw_manager (0/1)
//   103: key_count
//   104: line_mode (0=start, 1=comment, 2=section, 3=key, 4=val, 5=saw_cr)
//   105: tok_len
//   106: cur_key (1=LogLevel, 2=LogTarget, 3=DefaultTimeoutStartSec,
//                 4=DefaultTimeoutStopSec, 5=DefaultRestartSec, 6=RuntimeWatchdogSec,
//                 7=DefaultLimitNOFILE, 8=DumpCore, 9=CrashShell, 10=ShowStatus)
//   107: val_items
//   108: in_tok
//   109..118: seen flag for key 1..10
//   200..263: token buffer (max 64 bytes)
//   300..345: per-vector pass flag (1=PASS, 0=FAIL)
//   400..445: per-vector actual err_code
//   500..755: input byte buffer (max 256 bytes)

fn gi(s: ints, idx: int) -> int = ints_get(s, idx, 0);
fn si(s: ints, idx: int, v: int) -> ints = ints_set(s, idx, v);
fn gb(s: ints, off: int) -> int = ints_get(s, 500 + off, 0);
fn gt(s: ints, off: int) -> int = ints_get(s, 200 + off, 0);

fn is_ws(c: int) -> int = (c == 32 || c == 9) ? 1 : 0;
fn is_digit(c: int) -> int = (c >= 48 && c <= 57) ? 1 : 0;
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

fn is_sec_manager(s: ints, n: int) -> int =
    (n == 9 && m8(s, 0, 91, 77, 97, 110, 97, 103, 101, 114) == 1 && gt(s, 8) == 93) ? 1 : 0;

fn k_loglevel(s: ints, n: int) -> int =
    (n == 8 && m8(s, 0, 76, 111, 103, 76, 101, 118, 101, 108) == 1) ? 1 : 0;
fn k_logtarget(s: ints, n: int) -> int =
    (n == 9 && m8(s, 0, 76, 111, 103, 84, 97, 114, 103, 101) == 1 && gt(s, 8) == 116) ? 1 : 0;
fn k_tstart(s: ints, n: int) -> int =
    (n == 22 && m8(s, 0, 68, 101, 102, 97, 117, 108, 116, 84) == 1 &&
     m8(s, 8, 105, 109, 101, 111, 117, 116, 83, 116) == 1 &&
     m6(s, 16, 97, 114, 116, 83, 101, 99) == 1) ? 1 : 0;
fn k_tstop(s: ints, n: int) -> int =
    (n == 21 && m8(s, 0, 68, 101, 102, 97, 117, 108, 116, 84) == 1 &&
     m8(s, 8, 105, 109, 101, 111, 117, 116, 83, 116) == 1 &&
     m4(s, 16, 111, 112, 83, 101) == 1 && gt(s, 20) == 99) ? 1 : 0;
fn k_restart(s: ints, n: int) -> int =
    (n == 17 && m8(s, 0, 68, 101, 102, 97, 117, 108, 116, 82) == 1 &&
     m8(s, 8, 101, 115, 116, 97, 114, 116, 83, 101) == 1 && gt(s, 16) == 99) ? 1 : 0;
fn k_wdog(s: ints, n: int) -> int =
    (n == 18 && m8(s, 0, 82, 117, 110, 116, 105, 109, 101, 87) == 1 &&
     m8(s, 8, 97, 116, 99, 104, 100, 111, 103, 83) == 1 && m2(s, 16, 101, 99) == 1) ? 1 : 0;
fn k_nofile(s: ints, n: int) -> int =
    (n == 18 && m8(s, 0, 68, 101, 102, 97, 117, 108, 116, 76) == 1 &&
     m8(s, 8, 105, 109, 105, 116, 78, 79, 70, 73) == 1 && m2(s, 16, 76, 69) == 1) ? 1 : 0;
fn k_dumpcore(s: ints, n: int) -> int =
    (n == 8 && m8(s, 0, 68, 117, 109, 112, 67, 111, 114, 101) == 1) ? 1 : 0;
fn k_crashshell(s: ints, n: int) -> int =
    (n == 10 && m8(s, 0, 67, 114, 97, 115, 104, 83, 104, 101) == 1 && m2(s, 8, 108, 108) == 1) ? 1 : 0;
fn k_showstatus(s: ints, n: int) -> int =
    (n == 10 && m8(s, 0, 83, 104, 111, 119, 83, 116, 97, 116) == 1 && m2(s, 8, 117, 115) == 1) ? 1 : 0;

fn is_infinity(s: ints, n: int) -> int =
    (n == 8 && m8(s, 0, 105, 110, 102, 105, 110, 105, 116, 121) == 1) ? 1 : 0;

fn check_loglevel_ok(s: ints, n: int) -> int =
    (n == 3 && m3(s, 0, 101, 114, 114) == 1) ? 1 :
    ((n == 4 && m4(s, 0, 99, 114, 105, 116) == 1) ? 1 :
     ((n == 4 && m4(s, 0, 105, 110, 102, 111) == 1) ? 1 :
      ((n == 5 && m4(s, 0, 101, 109, 101, 114) == 1 && gt(s, 4) == 103) ? 1 :
       ((n == 5 && m4(s, 0, 97, 108, 101, 114) == 1 && gt(s, 4) == 116) ? 1 :
        ((n == 5 && m4(s, 0, 100, 101, 98, 117) == 1 && gt(s, 4) == 103) ? 1 :
         ((n == 6 && m6(s, 0, 110, 111, 116, 105, 99, 101) == 1) ? 1 :
          ((n == 7 && m6(s, 0, 119, 97, 114, 110, 105, 110) == 1 && gt(s, 6) == 103) ? 1 : 0)))))));

fn check_logtarget_ok(s: ints, n: int) -> int =
    (n == 4 && m4(s, 0, 107, 109, 115, 103) == 1) ? 1 :
    ((n == 4 && m4(s, 0, 110, 117, 108, 108) == 1) ? 1 :
     ((n == 7 && m6(s, 0, 99, 111, 110, 115, 111, 108) == 1 && gt(s, 6) == 101) ? 1 :
      ((n == 7 && m6(s, 0, 106, 111, 117, 114, 110, 97) == 1 && gt(s, 6) == 108) ? 1 :
       ((n == 15 && m8(s, 0, 106, 111, 117, 114, 110, 97, 108, 45) == 1 &&
         m6(s, 8, 111, 114, 45, 107, 109, 115) == 1 && gt(s, 14) == 103) ? 1 : 0))));

fn check_bool_ok(s: ints, n: int) -> int =
    (n == 1 && (gt(s, 0) == 48 || gt(s, 0) == 49)) ? 1 :
    ((n == 2 && m2(s, 0, 110, 111) == 1) ? 1 :
     ((n == 2 && m2(s, 0, 111, 110) == 1) ? 1 :
      ((n == 3 && m3(s, 0, 121, 101, 115) == 1) ? 1 :
       ((n == 3 && m3(s, 0, 111, 102, 102) == 1) ? 1 :
        ((n == 4 && m4(s, 0, 116, 114, 117, 101) == 1) ? 1 :
         ((n == 5 && m4(s, 0, 102, 97, 108, 115) == 1 && gt(s, 4) == 101) ? 1 : 0))))));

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

fn check_dur_unit(s: ints, o: int, rem: int) -> int =
    (rem == 0) ? 1 :
    ((rem == 1 && (gt(s, o) == 115 || gt(s, o) == 109 || gt(s, o) == 104 || gt(s, o) == 100 || gt(s, o) == 119)) ? 1 :
     ((rem == 2 && m2(s, o, 109, 115) == 1) ? 1 :
      ((rem == 3 && m3(s, o, 109, 105, 110) == 1) ? 1 : 0)));

fn check_duration_ok(s: ints, n: int, allow_off: int) -> int =
    let nd = count_digits8(s, n) in
    let inf = is_infinity(s, n) in
    let off = (allow_off == 1 && n == 3 && m3(s, 0, 111, 102, 102) == 1) ? 1 : 0 in
    (inf == 1 || off == 1) ? 1 :
    ((nd < 1) ? 0 : check_dur_unit(s, nd, n - nd));

fn nofile_le_1048576(s: ints) -> int =
    let d0 = gt(s, 0) in
    let d1 = gt(s, 1) in
    let d2 = gt(s, 2) in
    let d3 = gt(s, 3) in
    let d4 = gt(s, 4) in
    let d5 = gt(s, 5) in
    let d6 = gt(s, 6) in
    (d0 != 49) ? 0 :
    ((d1 != 48) ? 0 :
     ((d2 < 52) ? 1 :
      ((d2 > 52) ? 0 :
       ((d3 < 56) ? 1 :
        ((d3 > 56) ? 0 :
         ((d4 < 53) ? 1 :
          ((d4 > 53) ? 0 :
           ((d5 < 55) ? 1 :
            ((d5 > 55) ? 0 : ((d6 <= 54) ? 1 : 0))))))))));

fn check_nofile_ok(s: ints, n: int) -> int =
    let inf = is_infinity(s, n) in
    let nd = count_digits8(s, n) in
    let d0 = gt(s, 0) in
    (inf == 1) ? 1 :
    ((nd != n || n < 1 || n > 7 || d0 == 48) ? 0 :
     ((n < 7) ? 1 : nofile_le_1048576(s)));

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
    let sm = gi(s, 102) in
    let s1 = (is_sec_manager(s, n) == 1) ?
             ((sm == 1) ? fail_s(s, 4) : si(s, 102, 1)) :
             fail_s(s, 4) in
    reset_tok(s1);

fn lookup_key_a(s: ints, n: int) -> int =
    (k_loglevel(s, n) == 1) ? 1 :
    ((k_logtarget(s, n) == 1) ? 2 :
     ((k_tstart(s, n) == 1) ? 3 :
      ((k_tstop(s, n) == 1) ? 4 :
       ((k_restart(s, n) == 1) ? 5 : 0))));

fn lookup_key_b(s: ints, n: int) -> int =
    (k_wdog(s, n) == 1) ? 6 :
    ((k_nofile(s, n) == 1) ? 7 :
     ((k_dumpcore(s, n) == 1) ? 8 :
      ((k_crashshell(s, n) == 1) ? 9 :
       ((k_showstatus(s, n) == 1) ? 10 : 0))));

fn lookup_key_id(s: ints, n: int) -> int =
    let a = lookup_key_a(s, n) in
    (a != 0) ? a : lookup_key_b(s, n);

fn finish_key_eq(s: ints) -> ints =
    let sm = gi(s, 102) in
    let n = gi(s, 105) in
    let kid = lookup_key_id(s, n) in
    let dup = (kid > 0) ? gi(s, 108 + kid) : 0 in
    (sm == 0) ? fail_s(s, 4) :
    ((kid == 0) ? fail_s(s, 5) :
     ((dup == 1) ? fail_s(s, 6) :
      let s1 = si(s, 108 + kid, 1) in
      let s2 = si(s1, 106, kid) in
      let s3 = si(s2, 107, 0) in
      let kc = gi(s3, 103) in
      let s4 = si(s3, 103, kc + 1) in
      let s5 = si(s4, 104, 4) in
      reset_tok(s5)));

fn check_val_err(s: ints, kid: int, n: int, vc: int) -> int =
    (vc >= 1) ? ((kid == 1) ? 8 : ((kid == 2) ? 9 : ((kid == 7) ? 11 : ((kid >= 8) ? 12 : 10)))) :
    ((kid == 1) ? ((check_loglevel_ok(s, n) == 1) ? 0 : 8) :
     ((kid == 2) ? ((check_logtarget_ok(s, n) == 1) ? 0 : 9) :
      ((kid == 3 || kid == 4 || kid == 5) ? ((check_duration_ok(s, n, 0) == 1) ? 0 : 10) :
       ((kid == 6) ? ((check_duration_ok(s, n, 1) == 1) ? 0 : 10) :
        ((kid == 7) ? ((check_nofile_ok(s, n) == 1) ? 0 : 11) :
         ((kid >= 8 && kid <= 10) ? ((check_bool_ok(s, n) == 1) ? 0 : 12) : 5))))));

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

fn clear_seen(s: ints) -> ints =
    let s1 = si(s, 109, 0) in
    let s2 = si(s1, 110, 0) in
    let s3 = si(s2, 111, 0) in
    let s4 = si(s3, 112, 0) in
    let s5 = si(s4, 113, 0) in
    let s6 = si(s5, 114, 0) in
    let s7 = si(s6, 115, 0) in
    let s8 = si(s7, 116, 0) in
    let s9 = si(s8, 117, 0) in
    si(s9, 118, 0);

fn init_parser(s: ints) -> ints =
    let s1 = si(s, 100, 1) in
    let s2 = si(s1, 101, 0) in
    let s3 = si(s2, 102, 0) in
    let s4 = si(s3, 103, 0) in
    let s5 = si(s4, 104, 0) in
    let s6 = si(s5, 106, 0) in
    let s7 = si(s6, 107, 0) in
    let s8 = clear_seen(s7) in
    reset_tok(s8);

fn parse_buf(s: ints, n: int) -> ints =
    let s0 = init_parser(s) in
    (n > 256) ? fail_s(s0, 3) :
    let s1 = iterate(step_byte, n, s0, 0) in
    let ok1 = gi(s1, 100) in
    let lm1 = gi(s1, 104) in
    let s2 = (ok1 == 1 && lm1 == 5) ? fail_s(s1, 2) :
             ((ok1 == 1) ? finish_line(s1) : s1) in
    let ok2 = gi(s2, 100) in
    let sm = gi(s2, 102) in
    let kc = gi(s2, 103) in
    (ok2 == 1 && (sm == 0 || kc < 1)) ? fail_s(s2, 1) : s2;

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

fn w_mgr(s: ints, o: int) -> ints = w2(w8(s, o, 91, 77, 97, 110, 97, 103, 101, 114), o + 8, 93, 10);
fn w_ll_eq(s: ints, o: int) -> ints = w1(w8(s, o, 76, 111, 103, 76, 101, 118, 101, 108), o + 8, 61);
fn w_lt_eq(s: ints, o: int) -> ints = w2(w8(s, o, 76, 111, 103, 84, 97, 114, 103, 101), o + 8, 116, 61);
fn w_ts_eq(s: ints, o: int) -> ints =
    w1(w6(w8(w8(s, o, 68, 101, 102, 97, 117, 108, 116, 84), o + 8, 105, 109, 101, 111, 117, 116, 83, 116), o + 16, 97, 114, 116, 83, 101, 99), o + 22, 61);
fn w_tp_eq(s: ints, o: int) -> ints =
    w6(w8(w8(s, o, 68, 101, 102, 97, 117, 108, 116, 84), o + 8, 105, 109, 101, 111, 117, 116, 83, 116), o + 16, 111, 112, 83, 101, 99, 61);
fn w_rs_eq(s: ints, o: int) -> ints =
    w2(w8(w8(s, o, 68, 101, 102, 97, 117, 108, 116, 82), o + 8, 101, 115, 116, 97, 114, 116, 83, 101), o + 16, 99, 61);
fn w_wd_eq(s: ints, o: int) -> ints =
    w3(w8(w8(s, o, 82, 117, 110, 116, 105, 109, 101, 87), o + 8, 97, 116, 99, 104, 100, 111, 103, 83), o + 16, 101, 99, 61);
fn w_nf_eq(s: ints, o: int) -> ints =
    w3(w8(w8(s, o, 68, 101, 102, 97, 117, 108, 116, 76), o + 8, 105, 109, 105, 116, 78, 79, 70, 73), o + 16, 76, 69, 61);
fn w_dc_eq(s: ints, o: int) -> ints = w1(w8(s, o, 68, 117, 109, 112, 67, 111, 114, 101), o + 8, 61);
fn w_cs_eq(s: ints, o: int) -> ints = w3(w8(s, o, 67, 114, 97, 115, 104, 83, 104, 101), o + 8, 108, 108, 61);
fn w_ss_eq(s: ints, o: int) -> ints = w3(w8(s, o, 83, 104, 111, 119, 83, 116, 97, 116), o + 8, 117, 115, 61);
fn w_info_nl(s: ints, o: int) -> ints = w4(s, o, 105, 110, 102, 111);
fn w_inf_nl(s: ints, o: int) -> ints = w1(w8(s, o, 105, 110, 102, 105, 110, 105, 116, 121), o + 8, 10);

fn run_valid(s: ints) -> ints =
    let s0 = rec_vec(w6(w_ll_eq(w_mgr(s, 0), 10), 19, 101, 109, 101, 114, 103, 10), 0, 25, 1) in
    let s1 = rec_vec(w6(w_ll_eq(w_mgr(s0, 0), 10), 19, 97, 108, 101, 114, 116, 10), 1, 25, 1) in
    let s2 = rec_vec(w1(w4(w_ll_eq(w_mgr(s1, 0), 10), 19, 99, 114, 105, 116), 23, 10), 2, 24, 1) in
    let s3 = rec_vec(w4(w_ll_eq(w_mgr(s2, 0), 10), 19, 101, 114, 114, 10), 3, 23, 1) in
    let s4 = rec_vec(w8(w_ll_eq(w_mgr(s3, 0), 10), 19, 119, 97, 114, 110, 105, 110, 103, 10), 4, 27, 1) in
    let s5 = rec_vec(w1(w6(w_ll_eq(w_mgr(s4, 0), 10), 19, 110, 111, 116, 105, 99, 101), 25, 10), 5, 26, 1) in
    let s6 = rec_vec(w1(w_info_nl(w_ll_eq(w_mgr(s5, 0), 10), 19), 23, 10), 6, 24, 1) in
    let s7 = rec_vec(w6(w_ll_eq(w_mgr(s6, 0), 10), 19, 100, 101, 98, 117, 103, 10), 7, 25, 1) in
    let s8 = rec_vec(w8(w_lt_eq(w_mgr(s7, 0), 10), 20, 99, 111, 110, 115, 111, 108, 101, 10), 8, 28, 1) in
    let s9 = rec_vec(w8(w8(w_lt_eq(w_mgr(s8, 0), 10), 20, 106, 111, 117, 114, 110, 97, 108, 45), 28, 111, 114, 45, 107, 109, 115, 103, 10), 9, 36, 1) in
    let s10 = rec_vec(w1(w4(w_lt_eq(w_mgr(s9, 0), 10), 20, 110, 117, 108, 108), 24, 10), 10, 25, 1) in
    let s11 = rec_vec(w4(w_ts_eq(w_mgr(s10, 0), 10), 33, 57, 48, 115, 10), 11, 37, 1) in
    let s12 = rec_vec(w6(w_tp_eq(w_mgr(s11, 0), 10), 32, 53, 48, 48, 109, 115, 10), 12, 38, 1) in
    let s13 = rec_vec(w1(w4(w_rs_eq(w_mgr(s12, 0), 10), 28, 50, 109, 105, 110), 32, 10), 13, 33, 1) in
    let s14 = rec_vec(w_inf_nl(w_wd_eq(w_mgr(s13, 0), 10), 29), 14, 38, 1) in
    let s15 = rec_vec(w6(w_nf_eq(w_mgr(s14, 0), 10), 29, 54, 53, 53, 51, 54, 10), 15, 35, 1) in
    let t16 = w1(w4(w_ss_eq(w3(w_cs_eq(w4(w_dc_eq(w_mgr(s15, 0), 10), 19, 121, 101, 115, 10), 23), 34, 110, 111, 10), 37), 48, 116, 114, 117, 101), 52, 10) in
    let s16 = rec_vec(t16, 16, 53, 1) in
    let t17 = w4(w8(w3(w8(w4(w8(s16, 0, 35, 32, 99, 13, 10, 59, 32, 100), 8, 13, 10, 13, 10), 12, 91, 77, 97, 110, 97, 103, 101, 114), 20, 93, 13, 10), 23, 68, 117, 109, 112, 67, 111, 114, 101), 31, 32, 61, 32, 49) in
    rec_vec(t17, 17, 35, 1);

fn run_bad_struct(s: ints) -> ints =
    let s18 = rec_vec(s, 18, 0, 0) in
    let s19 = rec_vec(w8(s18, 0, 35, 32, 97, 10, 59, 32, 98, 10), 19, 8, 0) in
    let s20 = rec_vec(s19, 20, 257, 0) in
    let s21 = rec_vec(w_mgr(s20, 0), 21, 10, 0) in
    let s22 = rec_vec(w3(w_dc_eq(s21, 0), 9, 110, 111, 10), 22, 12, 0) in
    let s23 = rec_vec(w3(w_dc_eq(w2(w8(s22, 0, 91, 83, 101, 114, 118, 105, 99, 101), 8, 93, 10), 10), 19, 110, 111, 10), 23, 22, 0) in
    let s24 = rec_vec(w3(w_dc_eq(w1(w8(s23, 0, 91, 77, 97, 110, 97, 103, 101, 114), 8, 10), 9), 18, 110, 111, 10), 24, 21, 0) in
    let s25 = rec_vec(w3(w_dc_eq(w_mgr(w_mgr(s24, 0), 10), 20), 29, 110, 111, 10), 25, 32, 0) in
    let s26 = rec_vec(w8(w_mgr(s25, 0), 10, 70, 111, 111, 61, 98, 97, 114, 10), 26, 18, 0) in
    let s27 = rec_vec(w1(w_info_nl(w_ll_eq(w1(w_info_nl(w_ll_eq(w_mgr(s26, 0), 10), 19), 23, 10), 24), 33), 37, 10), 27, 38, 0) in
    let s28 = rec_vec(w3(w_dc_eq(w3(w_dc_eq(w_mgr(s27, 0), 10), 19, 110, 111, 10), 22), 31, 110, 111, 10), 28, 34, 0) in
    let s29 = rec_vec(w1(w8(w_mgr(s28, 0), 10, 68, 117, 109, 112, 67, 111, 114, 101), 18, 10), 29, 19, 0) in
    let s30 = rec_vec(w1(w_ll_eq(w_mgr(s29, 0), 10), 19, 10), 30, 20, 0) in
    rec_vec(w1(w_nf_eq(w_mgr(s30, 0), 10), 29, 10), 31, 30, 0);

fn run_bad_vals(s: ints) -> ints =
    let s32 = rec_vec(w6(w_ll_eq(w_mgr(s, 0), 10), 19, 116, 114, 97, 99, 101, 10), 32, 25, 0) in
    let s33 = rec_vec(w1(w6(w_lt_eq(w_mgr(s32, 0), 10), 20, 115, 121, 115, 108, 111, 103), 26, 10), 33, 27, 0) in
    let s34 = rec_vec(w2(w4(w_info_nl(w_ll_eq(w_mgr(s33, 0), 10), 19), 23, 32, 100, 101, 98), 27, 117, 103), 34, 29, 0) in
    let s35 = rec_vec(w6(w_dc_eq(w_mgr(s34, 0), 10), 19, 109, 97, 121, 98, 101, 10), 35, 25, 0) in
    let s36 = rec_vec(w2(w_cs_eq(w_mgr(s35, 0), 10), 21, 50, 10), 36, 23, 0) in
    let s37 = rec_vec(w1(w4(w_ss_eq(w_mgr(s36, 0), 10), 21, 97, 117, 116, 111), 25, 10), 37, 26, 0) in
    let s38 = rec_vec(w1(w4(w_ts_eq(w_mgr(s37, 0), 10), 33, 48, 120, 49, 48), 37, 10), 38, 38, 0) in
    let s39 = rec_vec(w4(w_tp_eq(w_mgr(s38, 0), 10), 32, 49, 48, 120, 10), 39, 36, 0) in
    let s40 = rec_vec(w3(w_rs_eq(w_mgr(s39, 0), 10), 28, 109, 115, 10), 40, 31, 0) in
    let s41 = rec_vec(w4(w_wd_eq(w_mgr(s40, 0), 10), 29, 45, 53, 115, 10), 41, 33, 0) in
    let s42 = rec_vec(w2(w_nf_eq(w_mgr(s41, 0), 10), 29, 48, 10), 42, 31, 0) in
    let s43 = rec_vec(w8(w_nf_eq(w_mgr(s42, 0), 10), 29, 57, 57, 57, 57, 57, 57, 57, 10), 43, 37, 0) in
    let s44 = rec_vec(w4(w_dc_eq(w_mgr(s43, 0), 10), 19, 110, 111, 0, 10), 44, 23, 0) in
    rec_vec(w3(w_dc_eq(w_mgr(s44, 0), 10), 19, 110, 111, 13), 45, 22, 0);

fn main(s: ints) -> ints =
    let s0 = ints_set(s, 0, 1398362947) in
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
