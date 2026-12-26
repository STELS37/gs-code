// redis_sentinel_conf_hdr_pure_gs_gate.gs
// Redis Sentinel sentinel.conf validator in pure GS zero-libc ELF64.
//
// Slot map:
//   0: magic 0x52534e54 ("RSNT") = 1381191252
//   1: PASS count
//   2: FAIL count
//   3: TOTAL count
//   4: ALL_OK (1 iff FAIL==0 && PASS==TOTAL && TOTAL>=44)
//   100: ok (1=valid, 0=error)
//   101: err (0=OK, 1=empty, 2=ctrl, 3=oversized, 4=bad_dir, 5=bad_sub,
//             6=bad_argc, 7=bad_int, 8=bad_ip, 9=bad_val, 10=no_dirs)
//   102: dir_count
//   103: line_mode (0=start, 1=comment, 2=in_tok, 3=between_toks, 4=saw_cr)
//   104: tok_len
//   105: tok_idx
//   106: dir_id (1=port, 2=bind, 3=protected-mode, 4=daemonize,
//                5=dir, 6=logfile, 7=loglevel, 8=sentinel)
//   107: sub_id (1=monitor, 2=down-after-milliseconds, 3=parallel-syncs,
//                4=failover-timeout, 5=auth-pass, 6=resolve-hostnames, 7=announce-hostnames)
//   108: tok_is_num (0/1)
//   109: tok_num_val (capped at 999999999)
//   110: tok_num_lz (1 if leading zero on multi-digit number)
//   111: tok_is_name (1 if all [A-Za-z0-9._-])
//   112: ip_ok (0/1)
//   113: ip_dots (0..3)
//   114: ip_cur_oct (0..255)
//   115: ip_oct_digs (0..3)
//   116: ip_oct_lz (0/1)
//   200..263: token buffer (max 64 bytes)
//   300..343: per-vector pass flag
//   400..443: per-vector actual err_code
//   500..755: input byte buffer (max 256 bytes)

fn gi(s: ints, idx: int) -> int = ints_get(s, idx, 0);
fn si(s: ints, idx: int, v: int) -> ints = ints_set(s, idx, v);
fn gb(s: ints, off: int) -> int = ints_get(s, 500 + off, 0);
fn gt(s: ints, off: int) -> int = ints_get(s, 200 + off, 0);

fn is_ws(c: int) -> int = (c == 32 || c == 9) ? 1 : 0;
fn is_digit(c: int) -> int = (c >= 48 && c <= 57) ? 1 : 0;
fn is_alpha(c: int) -> int = ((c >= 97 && c <= 122) || (c >= 65 && c <= 90)) ? 1 : 0;
fn is_alnum(c: int) -> int = (is_alpha(c) == 1 || is_digit(c) == 1) ? 1 : 0;
fn is_name_ch(c: int) -> int = (is_alnum(c) == 1 || c == 46 || c == 95 || c == 45) ? 1 : 0;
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

// Directive matchers
fn d_port(s: ints, n: int) -> int = (n == 4 && m4(s, 0, 112, 111, 114, 116) == 1) ? 1 : 0;
fn d_bind(s: ints, n: int) -> int = (n == 4 && m4(s, 0, 98, 105, 110, 100) == 1) ? 1 : 0;
fn d_prot(s: ints, n: int) -> int =
    (n == 14 && m8(s, 0, 112, 114, 111, 116, 101, 99, 116, 101) == 1 &&
     m6(s, 8, 100, 45, 109, 111, 100, 101) == 1) ? 1 : 0;
fn d_daemon(s: ints, n: int) -> int =
    (n == 9 && m8(s, 0, 100, 97, 101, 109, 111, 110, 105, 122) == 1 && gt(s, 8) == 101) ? 1 : 0;
fn d_dir(s: ints, n: int) -> int = (n == 3 && m3(s, 0, 100, 105, 114) == 1) ? 1 : 0;
fn d_logfile(s: ints, n: int) -> int =
    (n == 7 && m6(s, 0, 108, 111, 103, 102, 105, 108) == 1 && gt(s, 6) == 101) ? 1 : 0;
fn d_loglevel(s: ints, n: int) -> int =
    (n == 8 && m8(s, 0, 108, 111, 103, 108, 101, 118, 101, 108) == 1) ? 1 : 0;
fn d_sentinel(s: ints, n: int) -> int =
    (n == 8 && m8(s, 0, 115, 101, 110, 116, 105, 110, 101, 108) == 1) ? 1 : 0;

// Sentinel subcommand matchers
fn s_monitor(s: ints, n: int) -> int =
    (n == 7 && m6(s, 0, 109, 111, 110, 105, 116, 111) == 1 && gt(s, 6) == 114) ? 1 : 0;
fn s_down(s: ints, n: int) -> int =
    (n == 23 && m8(s, 0, 100, 111, 119, 110, 45, 97, 102, 116) == 1 &&
     m8(s, 8, 101, 114, 45, 109, 105, 108, 108, 105) == 1 &&
     m6(s, 16, 115, 101, 99, 111, 110, 100) == 1 && gt(s, 22) == 115) ? 1 : 0;
fn s_psyncs(s: ints, n: int) -> int =
    (n == 14 && m8(s, 0, 112, 97, 114, 97, 108, 108, 101, 108) == 1 &&
     m6(s, 8, 45, 115, 121, 110, 99, 115) == 1) ? 1 : 0;
fn s_fto(s: ints, n: int) -> int =
    (n == 16 && m8(s, 0, 102, 97, 105, 108, 111, 118, 101, 114) == 1 &&
     m8(s, 8, 45, 116, 105, 109, 101, 111, 117, 116) == 1) ? 1 : 0;
fn s_auth(s: ints, n: int) -> int =
    (n == 9 && m8(s, 0, 97, 117, 116, 104, 45, 112, 97, 115) == 1 && gt(s, 8) == 115) ? 1 : 0;
fn s_reshost(s: ints, n: int) -> int =
    (n == 17 && m8(s, 0, 114, 101, 115, 111, 108, 118, 101, 45) == 1 &&
     m8(s, 8, 104, 111, 115, 116, 110, 97, 109, 101) == 1 && gt(s, 16) == 115) ? 1 : 0;
fn s_annhost(s: ints, n: int) -> int =
    (n == 18 && m8(s, 0, 97, 110, 110, 111, 117, 110, 99, 101) == 1 &&
     m8(s, 8, 45, 104, 111, 115, 116, 110, 97, 109) == 1 && m2(s, 16, 101, 115) == 1) ? 1 : 0;

// Enum matchers
fn e_yesno(s: ints, n: int) -> int =
    ((n == 3 && m3(s, 0, 121, 101, 115) == 1) || (n == 2 && m2(s, 0, 110, 111) == 1)) ? 1 : 0;
fn e_loglevel(s: ints, n: int) -> int =
    ((n == 5 && m4(s, 0, 100, 101, 98, 117) == 1 && gt(s, 4) == 103) ||
     (n == 7 && m6(s, 0, 118, 101, 114, 98, 111, 115) == 1 && gt(s, 6) == 101) ||
     (n == 6 && m6(s, 0, 110, 111, 116, 105, 99, 101) == 1) ||
     (n == 7 && m6(s, 0, 119, 97, 114, 110, 105, 110) == 1 && gt(s, 6) == 103)) ? 1 : 0;

fn tok_is_int_in(s: ints, lo: int, hi: int) -> int =
    let ok = gi(s, 108) in
    let v = gi(s, 109) in
    let lz = gi(s, 110) in
    let n = gi(s, 104) in
    (ok == 1 && n >= 1 && n <= 9 && lz == 0 && v >= lo && v <= hi) ? 1 : 0;

fn tok_is_ip(s: ints) -> int =
    (gi(s, 112) == 1 && gi(s, 113) == 3 && gi(s, 115) >= 1 && gi(s, 116) == 0 && gi(s, 114) <= 255) ? 1 : 0;

fn tok_is_name(s: ints, n: int) -> int = (n >= 1 && n <= 32 && gi(s, 111) == 1) ? 1 : 0;
fn tok_is_path(s: ints, n: int) -> int = (n >= 1 && (gt(s, 0) == 47 || gt(s, 0) == 46)) ? 1 : 0;
fn tok_is_logfile(s: ints, n: int) -> int =
    (tok_is_path(s, n) == 1 || (n == 2 && gt(s, 0) == 34 && gt(s, 1) == 34)) ? 1 : 0;

fn lookup_dir(s: ints, n: int) -> int =
    (d_port(s, n) == 1) ? 1 :
    ((d_bind(s, n) == 1) ? 2 :
     ((d_prot(s, n) == 1) ? 3 :
      ((d_daemon(s, n) == 1) ? 4 :
       ((d_dir(s, n) == 1) ? 5 :
        ((d_logfile(s, n) == 1) ? 6 :
         ((d_loglevel(s, n) == 1) ? 7 :
          ((d_sentinel(s, n) == 1) ? 8 : 0)))))));

fn lookup_sub(s: ints, n: int) -> int =
    (s_monitor(s, n) == 1) ? 1 :
    ((s_down(s, n) == 1) ? 2 :
     ((s_psyncs(s, n) == 1) ? 3 :
      ((s_fto(s, n) == 1) ? 4 :
       ((s_auth(s, n) == 1) ? 5 :
        ((s_reshost(s, n) == 1) ? 6 :
         ((s_annhost(s, n) == 1) ? 7 : 0))))));

fn ft_dir(s: ints, n: int) -> ints =
    let d = lookup_dir(s, n) in
    let s1 = si(s, 106, d) in
    (d == 0) ? fail_s(s1, 4) : s1;

fn ft_sent_arg(s: ints, sub: int, ti: int, n: int) -> ints =
    (sub == 1) ?
      ((ti == 2) ? ((tok_is_name(s, n) == 1) ? s : fail_s(s, 9)) :
       ((ti == 3) ? ((tok_is_ip(s) == 1) ? s : fail_s(s, 8)) :
        ((ti == 4) ? ((tok_is_int_in(s, 1, 65535) == 1) ? s : fail_s(s, 7)) :
         ((ti == 5) ? ((tok_is_int_in(s, 1, 255) == 1) ? s : fail_s(s, 7)) : fail_s(s, 6))))) :
    ((sub == 2 || sub == 4) ?
      ((ti == 2) ? ((tok_is_name(s, n) == 1) ? s : fail_s(s, 9)) :
       ((ti == 3) ? ((tok_is_int_in(s, 1, 86400000) == 1) ? s : fail_s(s, 7)) : fail_s(s, 6))) :
     ((sub == 3) ?
       ((ti == 2) ? ((tok_is_name(s, n) == 1) ? s : fail_s(s, 9)) :
        ((ti == 3) ? ((tok_is_int_in(s, 1, 255) == 1) ? s : fail_s(s, 7)) : fail_s(s, 6))) :
      ((sub == 5) ?
        ((ti == 2) ? ((tok_is_name(s, n) == 1) ? s : fail_s(s, 9)) :
         ((ti == 3) ? ((n >= 1 && n <= 64) ? s : fail_s(s, 9)) : fail_s(s, 6))) :
       ((sub == 6 || sub == 7) ?
         ((ti == 2) ? ((e_yesno(s, n) == 1) ? s : fail_s(s, 9)) : fail_s(s, 6)) :
         fail_s(s, 5)))));

fn ft_sent_sub(s: ints, n: int) -> ints =
    let ns = lookup_sub(s, n) in
    let s1 = si(s, 107, ns) in
    (ns == 0) ? fail_s(s1, 5) : s1;

fn ft_sent(s: ints, ti: int, n: int) -> ints =
    let sub = gi(s, 107) in
    (ti == 1) ? ft_sent_sub(s, n) : ft_sent_arg(s, sub, ti, n);

fn ft_arg(s: ints, d: int, ti: int, n: int) -> ints =
    (d == 8) ? ft_sent(s, ti, n) :
    ((d == 2) ? ((tok_is_ip(s) == 1) ? s : fail_s(s, 8)) :
     ((ti >= 2) ? fail_s(s, 6) :
      ((d == 1) ? ((tok_is_int_in(s, 1, 65535) == 1) ? s : fail_s(s, 7)) :
       ((d == 3 || d == 4) ? ((e_yesno(s, n) == 1) ? s : fail_s(s, 9)) :
        ((d == 5) ? ((tok_is_path(s, n) == 1) ? s : fail_s(s, 9)) :
         ((d == 6) ? ((tok_is_logfile(s, n) == 1) ? s : fail_s(s, 9)) :
          ((d == 7) ? ((e_loglevel(s, n) == 1) ? s : fail_s(s, 9)) : fail_s(s, 4))))))));

fn finalize_tok(s: ints) -> ints =
    let n = gi(s, 104) in
    let ti = gi(s, 105) in
    let d = gi(s, 106) in
    let s1 = (ti == 0) ? ft_dir(s, n) : ft_arg(s, d, ti, n) in
    let s2 = si(s1, 104, 0) in
    si(s2, 105, ti + 1);

fn check_argc(s: ints, d: int, sub: int, ti: int) -> ints =
    let need = (d == 8) ?
      ((sub == 1) ? 6 :
       ((sub == 2 || sub == 3 || sub == 4 || sub == 5) ? 4 :
        ((sub == 6 || sub == 7) ? 3 : 99))) : 2 in
    (d == 2) ? ((ti >= 2) ? s : fail_s(s, 6)) :
    ((ti == need) ? s : fail_s(s, 6));

fn finalize_line_ok(s: ints, ti: int) -> ints =
    let d = gi(s, 106) in
    let sub = gi(s, 107) in
    let dc = gi(s, 102) in
    let s1 = check_argc(s, d, sub, ti) in
    let s2 = si(s1, 102, dc + 1) in
    let s3 = si(s2, 105, 0) in
    let s4 = si(s3, 106, 0) in
    si(s4, 107, 0);

fn finalize_line(s: ints) -> ints =
    let ti = gi(s, 105) in
    (ti == 0) ? s : finalize_line_ok(s, ti);

fn reset_tok_state(s: ints) -> ints =
    let s1 = si(s, 104, 0) in
    let s2 = si(s1, 108, 1) in
    let s3 = si(s2, 109, 0) in
    let s4 = si(s3, 110, 0) in
    let s5 = si(s4, 111, 1) in
    let s6 = si(s5, 112, 1) in
    let s7 = si(s6, 113, 0) in
    let s8 = si(s7, 114, 0) in
    let s9 = si(s8, 115, 0) in
    si(s9, 116, 0);

fn ip_dot_ok(s: ints, dots: int) -> ints =
    let s1 = si(s, 113, dots + 1) in
    let s2 = si(s1, 114, 0) in
    let s3 = si(s2, 115, 0) in
    si(s3, 116, 0);

fn ip_dig_ok(s: ints, ncur: int, digs: int, nlz: int) -> ints =
    let s1 = si(s, 114, ncur) in
    let s2 = si(s1, 115, digs + 1) in
    si(s2, 116, nlz);

fn ip_dig(s: ints, c: int, cur: int, digs: int, lz: int) -> ints =
    let ncur = cur * 10 + (c - 48) in
    let nlz = (digs == 1 && cur == 0) ? 1 : lz in
    (digs >= 3 || ncur > 255 || nlz == 1) ? si(s, 112, 0) : ip_dig_ok(s, ncur, digs, nlz);

fn push_ip_byte(s: ints, c: int) -> ints =
    let ok = gi(s, 112) in
    let dots = gi(s, 113) in
    let cur = gi(s, 114) in
    let digs = gi(s, 115) in
    let lz = gi(s, 116) in
    (ok == 0) ? s :
    ((c == 46) ?
      ((digs < 1 || digs > 3 || dots >= 3 || cur > 255 || lz == 1) ? si(s, 112, 0) : ip_dot_ok(s, dots)) :
      ((is_digit(c) == 1) ? ip_dig(s, c, cur, digs, lz) : si(s, 112, 0)));

fn push_tok_ok(s: ints, c: int, n: int) -> ints =
    let s1 = si(s, 200 + n, c) in
    let isd = is_digit(c) in
    let cur = gi(s1, 109) in
    let nval = (cur < 99999999) ? (cur * 10 + (c - 48)) : 999999999 in
    let s2 = (isd == 0) ? si(s1, 108, 0) : s1 in
    let s3 = (isd == 1) ? si(s2, 109, nval) : s2 in
    let s4 = (n == 1 && isd == 1 && cur == 0) ? si(s3, 110, 1) : s3 in
    let s5 = (is_name_ch(c) == 0) ? si(s4, 111, 0) : s4 in
    let s6 = push_ip_byte(s5, c) in
    si(s6, 104, n + 1);

fn push_tok_byte(s: ints, c: int) -> ints =
    let n = gi(s, 104) in
    (n >= 64) ? fail_s(s, 3) : push_tok_ok(s, c, n);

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

fn init_parse(s: ints) -> ints =
    let s1 = si(s, 100, 1) in
    let s2 = si(s1, 101, 0) in
    let s3 = si(s2, 102, 0) in
    let s4 = si(s3, 103, 0) in
    let s5 = si(s4, 104, 0) in
    let s6 = si(s5, 105, 0) in
    let s7 = si(s6, 106, 0) in
    let s8 = si(s7, 107, 0) in
    reset_tok_state(s8);

fn finalize_eof_check(s: ints) -> ints =
    let ok = gi(s, 100) in
    let dc = gi(s, 102) in
    (ok == 1 && dc == 0) ? fail_s(s, 10) : s;

fn finalize_eof_ok(s: ints) -> ints =
    let m = gi(s, 103) in
    let s1 = (m == 4) ? fail_s(s, 2) :
             ((m == 2) ? finalize_line(finalize_tok(s)) :
              ((m == 3) ? finalize_line(s) : s)) in
    finalize_eof_check(s1);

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

// Byte writers
fn wb(s: ints, o: int, c: int) -> ints = si(s, 500 + o, c);
fn w2(s: ints, o: int, a: int, b: int) -> ints = wb(wb(s, o, a), o + 1, b);
fn w3(s: ints, o: int, a: int, b: int, c: int) -> ints = wb(w2(s, o, a, b), o + 2, c);
fn w4(s: ints, o: int, a: int, b: int, c: int, d: int) -> ints = w2(w2(s, o, a, b), o + 2, c, d);
fn w6(s: ints, o: int, a: int, b: int, c: int, d: int, e: int, f: int) -> ints =
    w2(w4(s, o, a, b, c, d), o + 4, e, f);
fn w8(s: ints, o: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int, h: int) -> ints =
    w4(w4(s, o, a, b, c, d), o + 4, e, f, g, h);

// Common fragments
// "sentinel " (9)
fn wsent(s: ints, o: int) -> ints = wb(w8(s, o, 115, 101, 110, 116, 105, 110, 101, 108), o + 8, 32);
// "sentinel monitor m1 " (20)
fn wmon(s: ints, o: int) -> ints =
    w3(w8(wsent(s, o), o + 9, 109, 111, 110, 105, 116, 111, 114, 32), o + 17, 109, 49, 32);
// "127.0.0.1 " (10)
fn w127(s: ints, o: int) -> ints = w2(w8(s, o, 49, 50, 55, 46, 48, 46, 48, 46), o + 8, 49, 32);
// "port " (5)
fn wport(s: ints, o: int) -> ints = wb(w4(s, o, 112, 111, 114, 116), o + 4, 32);
// "port 26379\n" (11)
fn wp26379(s: ints, o: int) -> ints = w6(wport(s, o), o + 5, 50, 54, 51, 55, 57, 10);

// Valid vectors (0..10)
fn run_tests_a(s: ints) -> ints =
    // 0: "port 26379\n" (11)
    let s0 = rec_vec(wp26379(s, 0), 0, 11, 1) in
    // 1: "port 1\n" (7)
    let s1 = rec_vec(w2(wport(s0, 0), 5, 49, 10), 1, 7, 1) in
    // 2: "port 65535\n" (11)
    let s2 = rec_vec(w6(wport(s1, 0), 5, 54, 53, 53, 51, 53, 10), 2, 11, 1) in
    // 3: "bind 127.0.0.1 10.0.0.1\n" (24)
    let s3 = rec_vec(w2(w8(w8(w6(s2, 0, 98, 105, 110, 100, 32, 49), 6, 50, 55, 46, 48, 46, 48, 46, 49), 14, 32, 49, 48, 46, 48, 46, 48, 46), 22, 49, 10), 3, 24, 1) in
    // 4: "protected-mode yes\n" (19)
    let s4 = rec_vec(w3(w8(w8(s3, 0, 112, 114, 111, 116, 101, 99, 116, 101), 8, 100, 45, 109, 111, 100, 101, 32, 121), 16, 101, 115, 10), 4, 19, 1) in
    // 5: "daemonize no\n" (13)
    let s5 = rec_vec(w4(wb(w8(s4, 0, 100, 97, 101, 109, 111, 110, 105, 122), 8, 101), 9, 32, 110, 111, 10), 5, 13, 1) in
    // 6: "dir /tmp\n" (9)
    let s6 = rec_vec(wb(w8(s5, 0, 100, 105, 114, 32, 47, 116, 109, 112), 8, 10), 6, 9, 1) in
    // 7: "logfile \"\"\n" (11)
    let s7 = rec_vec(w3(w8(s6, 0, 108, 111, 103, 102, 105, 108, 101, 32), 8, 34, 34, 10), 7, 11, 1) in
    // 8: "loglevel notice\n" (16)
    let s8 = rec_vec(w8(w8(s7, 0, 108, 111, 103, 108, 101, 118, 101, 108), 8, 32, 110, 111, 116, 105, 99, 101, 10), 8, 16, 1) in
    // 9: "sentinel monitor m1 127.0.0.1 6379 2\n" (37)
    let s9 = rec_vec(w8(w127(wmon(s8, 0), 20), 30, 54, 51, 55, 57, 32, 50, 10, 0), 9, 37, 1) in
    // 10: "sentinel monitor my-master 10.0.0.2 6379 1\n" (43)
    rec_vec(w3(w8(w8(w8(w8(w8(s9, 0,
        115, 101, 110, 116, 105, 110, 101, 108), 8,
        32, 109, 111, 110, 105, 116, 111, 114), 16,
        32, 109, 121, 45, 109, 97, 115, 116), 24,
        101, 114, 32, 49, 48, 46, 48, 46), 32,
        48, 46, 50, 32, 54, 51, 55, 57), 40, 32, 49, 10), 10, 43, 1);

// Valid vectors (11..19)
fn run_tests_b(s: ints) -> ints =
    // 11: "sentinel down-after-milliseconds m1 5000\n" (41)
    let t11 = w8(w8(w8(w8(wsent(s, 0), 9,
        100, 111, 119, 110, 45, 97, 102, 116), 17,
        101, 114, 45, 109, 105, 108, 108, 105), 25,
        115, 101, 99, 111, 110, 100, 115, 32), 33,
        109, 49, 32, 53, 48, 48, 48, 10) in
    let s11b = rec_vec(t11, 11, 41, 1) in
    // 12: "sentinel parallel-syncs m1 2\n" (29)
    let s12 = rec_vec(w4(w8(w8(wsent(s11b, 0), 9,
        112, 97, 114, 97, 108, 108, 101, 108), 17,
        45, 115, 121, 110, 99, 115, 32, 109), 25, 49, 32, 50, 10), 12, 29, 1) in
    // 13: "sentinel failover-timeout m1 60000\n" (35)
    let s13 = rec_vec(w2(w8(w8(w8(wsent(s12, 0), 9,
        102, 97, 105, 108, 111, 118, 101, 114), 17,
        45, 116, 105, 109, 101, 111, 117, 116), 25,
        32, 109, 49, 32, 54, 48, 48, 48), 33, 48, 10), 13, 35, 1) in
    // 14: "sentinel auth-pass m1 s3cr3t\n" (29)
    let s14 = rec_vec(w4(w8(w8(wsent(s13, 0), 9,
        97, 117, 116, 104, 45, 112, 97, 115), 17,
        115, 32, 109, 49, 32, 115, 51, 99), 25, 114, 51, 116, 10), 14, 29, 1) in
    // 15: "sentinel resolve-hostnames yes\n" (31)
    let s15 = rec_vec(w6(w8(w8(wsent(s14, 0), 9,
        114, 101, 115, 111, 108, 118, 101, 45), 17,
        104, 111, 115, 116, 110, 97, 109, 101), 25, 115, 32, 121, 101, 115, 10), 15, 31, 1) in
    // 16: "sentinel announce-hostnames no\n" (31)
    let s16 = rec_vec(w6(w8(w8(wsent(s15, 0), 9,
        97, 110, 110, 111, 117, 110, 99, 101), 17,
        45, 104, 111, 115, 116, 110, 97, 109), 25, 101, 115, 32, 110, 111, 10), 16, 31, 1) in
    // 17: "# comment\nport 26379\n" (21)
    let s17 = rec_vec(wp26379(w2(w8(s16, 0, 35, 32, 99, 111, 109, 109, 101, 110), 8, 116, 10), 10), 17, 21, 1) in
    // 18: "port 26379\r\ndir /tmp\r\n" (22)
    let s18 = rec_vec(w2(w8(w2(w6(wport(s17, 0), 5, 50, 54, 51, 55, 57, 13), 11, 10, 100), 13, 105, 114, 32, 47, 116, 109, 112, 13), 21, 10, 0), 18, 22, 1) in
    // 19: "port 26379" (10, no trailing LF)
    rec_vec(w6(wport(s18, 0), 5, 50, 54, 51, 55, 57, 0), 19, 10, 1);

// Invalid vectors (20..31)
fn run_tests_c(s: ints) -> ints =
    // 20: empty (n=0)
    let s20 = rec_vec(s, 20, 0, 0) in
    // 21: oversized (n=257)
    let s21 = rec_vec(s20, 21, 257, 0) in
    // 22: comment only "# hi\n" (5)
    let s22 = rec_vec(wb(w4(s21, 0, 35, 32, 104, 105), 4, 10), 22, 5, 0) in
    // 23: unknown directive "foo 1\n" (6)
    let s23 = rec_vec(w6(s22, 0, 102, 111, 111, 32, 49, 10), 23, 6, 0) in
    // 24: unknown sentinel subcommand "sentinel bogus\n" (15)
    let s24 = rec_vec(w6(wsent(s23, 0), 9, 98, 111, 103, 117, 115, 10), 24, 15, 0) in
    // 25: port missing arg "port\n" (5)
    let s25 = rec_vec(wb(w4(s24, 0, 112, 111, 114, 116), 4, 10), 25, 5, 0) in
    // 26: port extra arg "port 1 2\n" (9)
    let s26 = rec_vec(w4(wport(s25, 0), 5, 49, 32, 50, 10), 26, 9, 0) in
    // 27: port 0 "port 0\n" (7)
    let s27 = rec_vec(w2(wport(s26, 0), 5, 48, 10), 27, 7, 0) in
    // 28: port 65536 "port 65536\n" (11)
    let s28 = rec_vec(w6(wport(s27, 0), 5, 54, 53, 53, 51, 54, 10), 28, 11, 0) in
    // 29: port non-numeric "port abc\n" (9)
    let s29 = rec_vec(w4(wport(s28, 0), 5, 97, 98, 99, 10), 29, 9, 0) in
    // 30: port leading zero "port 080\n" (9)
    let s30 = rec_vec(w4(wport(s29, 0), 5, 48, 56, 48, 10), 30, 9, 0) in
    // 31: protected-mode bad bool "protected-mode on\n" (18)
    rec_vec(w2(w8(w8(s30, 0, 112, 114, 111, 116, 101, 99, 116, 101), 8, 100, 45, 109, 111, 100, 101, 32, 111), 16, 110, 10), 31, 18, 0);

// Invalid vectors (32..43)
fn run_tests_d(s: ints) -> ints =
    // 32: daemonize bad bool "daemonize maybe\n" (16)
    let s32 = rec_vec(w8(w8(s, 0, 100, 97, 101, 109, 111, 110, 105, 122), 8, 101, 32, 109, 97, 121, 98, 101, 10), 32, 16, 0) in
    // 33: bad loglevel "loglevel info\n" (14)
    let s33 = rec_vec(w6(w8(s32, 0, 108, 111, 103, 108, 101, 118, 101, 108), 8, 32, 105, 110, 102, 111, 10), 33, 14, 0) in
    // 34: bad dir (not starting with / or .) "dir tmp\n" (8)
    let s34 = rec_vec(w8(s33, 0, 100, 105, 114, 32, 116, 109, 112, 10), 34, 8, 0) in
    // 35: bind bad IP "bind 256.0.0.1\n" (15)
    let s35 = rec_vec(w2(w8(w4(s34, 0, 98, 105, 110, 100), 5, 50, 53, 54, 46, 48, 46, 48, 46), 13, 49, 10), 35, 15, 0) in
    // 36: monitor missing quorum "sentinel monitor m1 127.0.0.1 6379\n" (35)
    let s36 = rec_vec(w6(w127(wmon(s35, 0), 20), 30, 54, 51, 55, 57, 10, 0), 36, 35, 0) in
    // 37: monitor quorum 0 "sentinel monitor m1 127.0.0.1 6379 0\n" (37)
    let s37 = rec_vec(w8(w127(wmon(s36, 0), 20), 30, 54, 51, 55, 57, 32, 48, 10, 0), 37, 37, 0) in
    // 38: monitor bad port 70000 "sentinel monitor m1 127.0.0.1 70000 1\n" (38)
    let s38 = rec_vec(w8(w127(wmon(s37, 0), 20), 30, 55, 48, 48, 48, 48, 32, 49, 10), 38, 38, 0) in
    // 39: monitor bad IP "sentinel monitor m1 1.2.3 6379 2\n" (33)
    let s39 = rec_vec(wb(w4(w8(wmon(s38, 0), 20, 49, 46, 50, 46, 51, 32, 54, 51), 28, 55, 57, 32, 50), 32, 10), 39, 33, 0) in
    // 40: parallel-syncs 0 "sentinel parallel-syncs m1 0\n" (29)
    let s40 = rec_vec(w4(w8(w8(wsent(s39, 0), 9,
        112, 97, 114, 97, 108, 108, 101, 108), 17,
        45, 115, 121, 110, 99, 115, 32, 109), 25, 49, 32, 48, 10), 40, 29, 0) in
    // 41: resolve-hostnames bad bool "sentinel resolve-hostnames 1\n" (29)
    let s41 = rec_vec(w4(w8(w8(wsent(s40, 0), 9,
        114, 101, 115, 111, 108, 118, 101, 45), 17,
        104, 111, 115, 116, 110, 97, 109, 101), 25, 115, 32, 49, 10), 41, 29, 0) in
    // 42: control byte NUL "port 26379\0\n" (12)
    let s42 = rec_vec(w2(w6(wport(s41, 0), 5, 50, 54, 51, 55, 57, 0), 11, 10, 0), 42, 11, 0) in
    // 43: bare CR "port 26379\r" (11)
    rec_vec(w6(wport(s42, 0), 5, 50, 54, 51, 55, 57, 13), 43, 11, 0);

fn main(s: ints) -> ints =
    let s0 = ints_set(s, 0, 1381191252) in // 0x52534e54 ("RSNT")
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
