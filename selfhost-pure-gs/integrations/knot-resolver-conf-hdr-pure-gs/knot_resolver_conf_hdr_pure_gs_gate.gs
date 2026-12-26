// knot_resolver_conf_hdr_pure_gs_gate.gs
// Pure-GS zero-libc ELF64 CZ.NIC Knot Resolver kresd.conf / YAML-style validator.
// Flat iterate, strict linear s:ints, zero libc, zero heap.

fn rd(s: ints, i: int) -> int = ints_get(s, i, 0);
fn wr(s: ints, i: int, v: int) -> ints = ints_set(s, i, v);

fn is_ws(c: int) -> int = (c == 32 || c == 9) ? 1 : 0;
fn is_digit(c: int) -> int = (c >= 48 && c <= 57) ? 1 : 0;
fn is_bad_ctrl(c: int) -> int = ((c < 32 && c != 9 && c != 10 && c != 13) || c == 127) ? 1 : 0;
fn is_key_ch(c: int) -> int =
  ((c >= 97 && c <= 122) || (c >= 48 && c <= 57) || c == 46 || c == 95 || c == 45) ? 1 : 0;

fn eq2(s: ints, b: int, c0: int, c1: int) -> int =
  (rd(s, b) == c0 && rd(s, b+1) == c1) ? 1 : 0;
fn eq3(s: ints, b: int, c0: int, c1: int, c2: int) -> int =
  (rd(s, b) == c0 && rd(s, b+1) == c1 && rd(s, b+2) == c2) ? 1 : 0;
fn eq4(s: ints, b: int, c0: int, c1: int, c2: int, c3: int) -> int =
  (rd(s, b) == c0 && rd(s, b+1) == c1 && rd(s, b+2) == c2 && rd(s, b+3) == c3) ? 1 : 0;
fn eq5(s: ints, b: int, c0: int, c1: int, c2: int, c3: int, c4: int) -> int =
  (eq4(s, b, c0, c1, c2, c3) == 1 && rd(s, b+4) == c4) ? 1 : 0;
fn eq6(s: ints, b: int, c0: int, c1: int, c2: int, c3: int, c4: int, c5: int) -> int =
  (eq5(s, b, c0, c1, c2, c3, c4) == 1 && rd(s, b+5) == c5) ? 1 : 0;
fn eq7(s: ints, b: int, c0: int, c1: int, c2: int, c3: int, c4: int, c5: int, c6: int) -> int =
  (eq6(s, b, c0, c1, c2, c3, c4, c5) == 1 && rd(s, b+6) == c6) ? 1 : 0;
fn eq8(s: ints, b: int, c0: int, c1: int, c2: int, c3: int, c4: int, c5: int, c6: int, c7: int) -> int =
  (eq7(s, b, c0, c1, c2, c3, c4, c5, c6) == 1 && rd(s, b+7) == c7) ? 1 : 0;
fn eq9(s: ints, b: int, c0: int, c1: int, c2: int, c3: int, c4: int, c5: int, c6: int, c7: int, c8: int) -> int =
  (eq8(s, b, c0, c1, c2, c3, c4, c5, c6, c7) == 1 && rd(s, b+8) == c8) ? 1 : 0;
fn eq10(s: ints, b: int, c0: int, c1: int, c2: int, c3: int, c4: int, c5: int, c6: int, c7: int, c8: int, c9: int) -> int =
  (eq9(s, b, c0, c1, c2, c3, c4, c5, c6, c7, c8) == 1 && rd(s, b+9) == c9) ? 1 : 0;

// Key buffer at s[200..263], length kl
// Returns key ID 1..12, or 0 if unknown.
// 1..8 are singletons (bits 0..7 in dup_mask at s[105]), 9..12 are repeatable.
fn match_key(s: ints, kl: int) -> int =
  // 1: user (4)
  (kl == 4 && eq4(s, 200, 117, 115, 101, 114) == 1) ? 1 :
  // 2: cache.size (10)
  (kl == 10 && eq10(s, 200, 99, 97, 99, 104, 101, 46, 115, 105, 122, 101) == 1) ? 2 :
  // 3: net.ipv6 (8)
  (kl == 8 && eq8(s, 200, 110, 101, 116, 46, 105, 112, 118, 54) == 1) ? 3 :
  // 4: net.ipv4 (8)
  (kl == 8 && eq8(s, 200, 110, 101, 116, 46, 105, 112, 118, 52) == 1) ? 4 :
  // 5: log_level (9)
  (kl == 9 && eq9(s, 200, 108, 111, 103, 95, 108, 101, 118, 101, 108) == 1) ? 5 :
  // 6: verbose (7)
  (kl == 7 && eq7(s, 200, 118, 101, 114, 98, 111, 115, 101) == 1) ? 6 :
  // 7: workers (7)
  (kl == 7 && eq7(s, 200, 119, 111, 114, 107, 101, 114, 115) == 1) ? 7 :
  // 8: rundir (6)
  (kl == 6 && eq6(s, 200, 114, 117, 110, 100, 105, 114) == 1) ? 8 :
  // 9: network.listen (14)
  (kl == 14 && eq10(s, 200, 110, 101, 116, 119, 111, 114, 107, 46, 108, 105) == 1 && eq4(s, 210, 115, 116, 101, 110) == 1) ? 9 :
  // 10: modules (7)
  (kl == 7 && eq7(s, 200, 109, 111, 100, 117, 108, 101, 115) == 1) ? 10 :
  // 11: trust_anchors (13)
  (kl == 13 && eq10(s, 200, 116, 114, 117, 115, 116, 95, 97, 110, 99, 104) == 1 && eq3(s, 210, 111, 114, 115) == 1) ? 11 :
  // 12: policy (6)
  (kl == 6 && eq6(s, 200, 112, 111, 108, 105, 99, 121) == 1) ? 12 :
  0;

// Pure bool enum: true|false|yes|no at s[300..], length vl
fn is_bool_val(s: ints, vl: int) -> int =
  (vl == 4 && eq4(s, 300, 116, 114, 117, 101) == 1) ? 1 :
  (vl == 5 && eq5(s, 300, 102, 97, 108, 115, 101) == 1) ? 1 :
  (vl == 3 && eq3(s, 300, 121, 101, 115) == 1) ? 1 :
  (vl == 2 && eq2(s, 300, 110, 111) == 1) ? 1 :
  0;

// Pure log_level enum: crit|err|warning|notice|info|debug
fn is_loglevel_val(s: ints, vl: int) -> int =
  (vl == 4 && eq4(s, 300, 99, 114, 105, 116) == 1) ? 1 :
  (vl == 3 && eq3(s, 300, 101, 114, 114) == 1) ? 1 :
  (vl == 7 && eq7(s, 300, 119, 97, 114, 110, 105, 110, 103) == 1) ? 1 :
  (vl == 6 && eq6(s, 300, 110, 111, 116, 105, 99, 101) == 1) ? 1 :
  (vl == 4 && eq4(s, 300, 105, 110, 102, 111) == 1) ? 1 :
  (vl == 5 && eq5(s, 300, 100, 101, 98, 117, 103) == 1) ? 1 :
  0;

// Pure workers int: 1..256 (no leading zero)
fn is_workers_val(s: ints, vl: int) -> int =
  let c0 = rd(s, 300) in
  let c1 = rd(s, 301) in
  let c2 = rd(s, 302) in
  (vl == 1 && is_digit(c0) == 1 && c0 > 48) ? 1 :
  (vl == 2 && is_digit(c0) == 1 && is_digit(c1) == 1 && c0 > 48) ? 1 :
  (vl == 3 && is_digit(c0) == 1 && is_digit(c1) == 1 && is_digit(c2) == 1 && c0 > 48 &&
    ((c0 - 48) * 100 + (c1 - 48) * 10 + (c2 - 48) <= 256)) ? 1 :
  0;

// Pure value validator for key id kid, trimmed length vl
fn valid_val(s: ints, kid: int, vl: int) -> int =
  (vl <= 0) ? 0 :
  (kid == 3 || kid == 4 || kid == 6) ? is_bool_val(s, vl) :
  (kid == 5) ? is_loglevel_val(s, vl) :
  (kid == 7) ? is_workers_val(s, vl) :
  1;

fn singleton_bit(kid: int) -> int =
  (kid == 1) ? 1 :
  (kid == 2) ? 2 :
  (kid == 3) ? 4 :
  (kid == 4) ? 8 :
  (kid == 5) ? 16 :
  (kid == 6) ? 32 :
  (kid == 7) ? 64 :
  (kid == 8) ? 128 :
  0;

fn fail(s: ints, code: int) -> ints = wr(s, 100, code);

// Reset line state after LF
fn reset_line(s: ints) -> ints =
  let s1 = wr(s, 101, 0) in
  let s2 = wr(s1, 103, 0) in
  let s3 = wr(s2, 104, 0) in
  let s4 = wr(s3, 107, 0) in
  wr(s4, 108, 0);

// Finalize a directive line (st == 5)
fn fin_directive(s: ints) -> ints =
  let kl = rd(s, 103) in
  let vl = rd(s, 107) in
  let kid = match_key(s, kl) in
  let mask = rd(s, 105) in
  let bit = singleton_bit(kid) in
  let dcnt = rd(s, 106) in
  (kid == 0) ? fail(s, 2) :
  (bit > 0 && ((mask / bit) - ((mask / (bit * 2)) * 2)) == 1) ? fail(s, 3) :
  (valid_val(s, kid, vl) == 0) ? fail(s, 4) :
  (let s1 = wr(s, 105, mask + bit) in
   let s2 = wr(s1, 106, dcnt + 1) in
   reset_line(s2));

fn fin_line(s: ints) -> ints =
  let st = rd(s, 101) in
  (st == 0 || st == 1) ? reset_line(s) :
  (st == 5) ? fin_directive(s) :
  fail(s, 5);

// State slots:
// 100: err, 101: st (0=lead_ws, 1=comment, 2=key, 3=post_key_ws, 4=pre_val_ws, 5=val, 6=saw_dash),
// 103: key_len, 104: val_len, 105: dup_mask, 106: directives, 107: val_trim_len, 108: saw_cr
fn step_char(s: ints, c: int) -> ints =
  let err = rd(s, 100) in
  let st = rd(s, 101) in
  let kl = rd(s, 103) in
  let vl = rd(s, 104) in
  let cr = rd(s, 108) in
  (err != 0) ? s :
  (is_bad_ctrl(c) == 1) ? fail(s, 1) :
  // If previous byte was CR, only LF is valid
  (cr == 1) ? (
    (c == 10) ? fin_line(s) : fail(s, 6)
  ) :
  (c == 13) ? wr(s, 108, 1) :
  (c == 10) ? fin_line(s) :
  (st == 1) ? s :
  (st == 0) ? (
    (is_ws(c) == 1) ? s :
    (c == 35) ? wr(s, 101, 1) :
    (c == 45) ? wr(s, 101, 6) :
    (is_key_ch(c) == 1) ? (
      let s1 = wr(s, 200, c) in
      let s2 = wr(s1, 103, 1) in
      wr(s2, 101, 2)
    ) :
    fail(s, 7)
  ) :
  (st == 6) ? (
    (c == 45) ? wr(s, 101, 1) : fail(s, 8)
  ) :
  (st == 2) ? (
    (c == 58 || c == 61) ? wr(s, 101, 4) :
    (is_ws(c) == 1) ? wr(s, 101, 3) :
    (is_key_ch(c) == 1 && kl < 63) ? (
      let s1 = wr(s, 200 + kl, c) in
      wr(s1, 103, kl + 1)
    ) :
    fail(s, 9)
  ) :
  (st == 3) ? (
    (is_ws(c) == 1) ? s :
    (c == 58 || c == 61) ? wr(s, 101, 4) :
    fail(s, 10)
  ) :
  (st == 4) ? (
    (is_ws(c) == 1) ? s :
    (let s1 = wr(s, 300, c) in
     let s2 = wr(s1, 104, 1) in
     let s3 = wr(s2, 107, 1) in
     wr(s3, 101, 5))
  ) :
  (st == 5) ? (
    (vl >= 127) ? fail(s, 11) :
    (let s1 = wr(s, 300 + vl, c) in
     let s2 = wr(s1, 104, vl + 1) in
     (is_ws(c) == 1) ? s2 : wr(s2, 107, vl + 1))
  ) :
  fail(s, 12);

// Flat iterate step over test buffer at s[1000..]
fn step_byte(s: ints, i: int, p: int) -> ints =
  let c = rd(s, 1000 + i) in
  step_char(s, c);

fn init_val(s: ints) -> ints =
  let s1 = wr(s, 100, 0) in
  let s2 = wr(s1, 101, 0) in
  let s3 = wr(s2, 103, 0) in
  let s4 = wr(s3, 104, 0) in
  let s5 = wr(s4, 105, 0) in
  let s6 = wr(s5, 106, 0) in
  let s7 = wr(s6, 107, 0) in
  wr(s7, 108, 0);

// Run validator on s[1000 .. 1000+len-1], check expected ok (1 or 0), store verdict in s[16+tid]
fn run_tc(s: ints, tid: int, len: int, exp_ok: int) -> ints =
  let s0 = init_val(s) in
  let s1 = iterate(step_byte, len, s0, 0) in
  let err0 = rd(s1, 100) in
  let cr0 = rd(s1, 108) in
  let s2 = (err0 == 0 && cr0 == 1) ? fail(s1, 6) : ((err0 == 0) ? fin_line(s1) : s1) in
  let ok = (rd(s2, 100) == 0) ? 1 : 0 in
  let pass = (ok == exp_ok) ? 1 : 0 in
  wr(s2, 16 + tid, pass);

// Byte writers for concise test authoring into s[1000+o..]
fn w1(s: ints, o: int, a: int) -> ints = wr(s, 1000 + o, a);
fn w2(s: ints, o: int, a: int, b: int) -> ints = w1(w1(s, o, a), o+1, b);
fn w4(s: ints, o: int, a: int, b: int, c: int, d: int) -> ints = w2(w2(s, o, a, b), o+2, c, d);
fn w8(s: ints, o: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int, h: int) -> ints =
  w4(w4(s, o, a, b, c, d), o+4, e, f, g, h);

// Common key prefix writers
fn pk_user(s: ints, o: int) -> ints = w4(s, o, 117, 115, 101, 114); // user (4)
fn pk_rundir(s: ints, o: int) -> ints = w2(w4(s, o, 114, 117, 110, 100), o+4, 105, 114); // rundir (6)
fn pk_policy(s: ints, o: int) -> ints = w2(w4(s, o, 112, 111, 108, 105), o+4, 99, 121); // policy (6)
fn pk_workers(s: ints, o: int) -> ints = w1(w2(w4(s, o, 119, 111, 114, 107), o+4, 101, 114), o+6, 115); // workers (7)
fn pk_verbose(s: ints, o: int) -> ints = w1(w2(w4(s, o, 118, 101, 114, 98), o+4, 111, 115), o+6, 101); // verbose (7)
fn pk_modules(s: ints, o: int) -> ints = w1(w2(w4(s, o, 109, 111, 100, 117), o+4, 108, 101), o+6, 115); // modules (7)
fn pk_ipv6(s: ints, o: int) -> ints = w8(s, o, 110, 101, 116, 46, 105, 112, 118, 54); // net.ipv6 (8)
fn pk_ipv4(s: ints, o: int) -> ints = w8(s, o, 110, 101, 116, 46, 105, 112, 118, 52); // net.ipv4 (8)
fn pk_loglevel(s: ints, o: int) -> ints = w1(w8(s, o, 108, 111, 103, 95, 108, 101, 118, 101), o+8, 108); // log_level (9)
fn pk_cache(s: ints, o: int) -> ints = w2(w8(s, o, 99, 97, 99, 104, 101, 46, 115, 105), o+8, 122, 101); // cache.size (10)
fn pk_ta(s: ints, o: int) -> ints = w1(w4(w8(s, o, 116, 114, 117, 115, 116, 95, 97, 110), o+8, 99, 104, 111, 114), o+12, 115); // trust_anchors (13)
fn pk_listen(s: ints, o: int) -> ints = w2(w4(w8(s, o, 110, 101, 116, 119, 111, 114, 107, 46), o+8, 108, 105, 115, 116), o+12, 101, 110); // network.listen (14)

// Helpers for common values
fn pv_true(s: ints, o: int) -> ints = w4(s, o, 116, 114, 117, 101); // true (4)
fn pv_false(s: ints, o: int) -> ints = w1(w4(s, o, 102, 97, 108, 115), o+4, 101); // false (5)
fn pv_yes(s: ints, o: int) -> ints = w1(w2(s, o, 121, 101), o+2, 115); // yes (3)
fn pv_no(s: ints, o: int) -> ints = w2(s, o, 110, 111); // no (2)
fn pv_sep_c(s: ints, o: int) -> ints = w2(s, o, 58, 32); // ": " (2)
fn pv_sep_e(s: ints, o: int) -> ints = w2(s, o, 61, 32); // "= " (2)
fn pv_val_x(s: ints, o: int) -> ints = w1(s, o, 120); // "x" (1)

// Batch 1: T0..T14 (valid keys & syntax)
fn run_b1(s: ints) -> ints =
  // T0: empty config (valid)
  let s0 = run_tc(s, 0, 0, 1) in
  // T1: blank line + LF
  let s1 = run_tc(w4(s0, 0, 32, 9, 10, 10), 1, 4, 1) in
  // T2: # comment
  let s2 = run_tc(w4(s1, 0, 35, 32, 111, 107), 2, 4, 1) in
  // T3: -- Lua comment
  let s3 = run_tc(w4(s2, 0, 45, 45, 32, 111), 3, 4, 1) in
  // T4: indented -- comment with CRLF
  let s4 = run_tc(w2(w4(s3, 0, 32, 45, 45, 97), 4, 13, 10), 4, 6, 1) in
  // T5: user: kresd
  let s5 = run_tc(w1(w4(pv_sep_c(pk_user(s4, 0), 4), 6, 107, 114, 101, 115), 10, 100), 5, 11, 1) in
  // T6: user = kresd (with = sep)
  let s6 = run_tc(w1(w4(pv_sep_e(pk_user(s5, 0), 4), 6, 107, 114, 101, 115), 10, 100), 6, 11, 1) in
  // T7: cache.size: 100M
  let s7 = run_tc(w4(pv_sep_c(pk_cache(s6, 0), 10), 12, 49, 48, 48, 77), 7, 16, 1) in
  // T8: net.ipv6: true
  let s8 = run_tc(pv_true(pv_sep_c(pk_ipv6(s7, 0), 8), 10), 8, 14, 1) in
  // T9: net.ipv4: false
  let s9 = run_tc(pv_false(pv_sep_c(pk_ipv4(s8, 0), 8), 10), 9, 15, 1) in
  // T10: net.ipv6: yes
  let s10 = run_tc(pv_yes(pv_sep_c(pk_ipv6(s9, 0), 8), 10), 10, 13, 1) in
  // T11: net.ipv4: no
  let s11 = run_tc(pv_no(pv_sep_c(pk_ipv4(s10, 0), 8), 10), 11, 12, 1) in
  // T12: verbose: true
  let s12 = run_tc(pv_true(pv_sep_c(pk_verbose(s11, 0), 7), 9), 12, 13, 1) in
  // T13: workers: 1
  let s13 = run_tc(w1(pv_sep_c(pk_workers(s12, 0), 7), 9, 49), 13, 10, 1) in
  // T14: workers: 256
  run_tc(w1(w2(pv_sep_c(pk_workers(s13, 0), 7), 9, 50, 53), 11, 54), 14, 12, 1);

// Batch 2: T15..T28 (more valid enums, repeatable keys, CRLF, ws trimming)
fn run_b2(s: ints) -> ints =
  // T15: workers: 42
  let s0 = run_tc(w2(pv_sep_c(pk_workers(s, 0), 7), 9, 52, 50), 15, 11, 1) in
  // T16: rundir: /run
  let s1 = run_tc(w4(pv_sep_c(pk_rundir(s0, 0), 6), 8, 47, 114, 117, 110), 16, 12, 1) in
  // T17: log_level: crit
  let s2 = run_tc(w4(pv_sep_c(pk_loglevel(s1, 0), 9), 11, 99, 114, 105, 116), 17, 15, 1) in
  // T18: log_level: err
  let s3 = run_tc(w1(w2(pv_sep_c(pk_loglevel(s2, 0), 9), 11, 101, 114), 13, 114), 18, 14, 1) in
  // T19: log_level: warning
  let s4 = run_tc(w1(w2(w4(pv_sep_c(pk_loglevel(s3, 0), 9), 11, 119, 97, 114, 110), 15, 105, 110), 17, 103), 19, 18, 1) in
  // T20: log_level: notice
  let s5 = run_tc(w2(w4(pv_sep_c(pk_loglevel(s4, 0), 9), 11, 110, 111, 116, 105), 15, 99, 101), 20, 17, 1) in
  // T21: log_level: info
  let s6 = run_tc(w4(pv_sep_c(pk_loglevel(s5, 0), 9), 11, 105, 110, 102, 111), 21, 15, 1) in
  // T22: log_level: debug
  let s7 = run_tc(w1(w4(pv_sep_c(pk_loglevel(s6, 0), 9), 11, 100, 101, 98, 117), 15, 103), 22, 16, 1) in
  // T23: network.listen: 127.0.0.1
  let s8 = run_tc(w1(w8(pv_sep_c(pk_listen(s7, 0), 14), 16, 49, 50, 55, 46, 48, 46, 48, 46), 24, 49), 23, 25, 1) in
  // T24: duplicate network.listen allowed
  let sa = w1(pv_val_x(pv_sep_c(pk_listen(s8, 0), 14), 16), 17, 10) in
  let s9 = run_tc(pv_val_x(pv_sep_c(pk_listen(sa, 18), 32), 34), 24, 35, 1) in
  // T25: duplicate modules allowed
  let sb = w1(pv_val_x(pv_sep_c(pk_modules(s9, 0), 7), 9), 10, 10) in
  let s10 = run_tc(pv_val_x(pv_sep_c(pk_modules(sb, 11), 18), 20), 25, 21, 1) in
  // T26: duplicate trust_anchors allowed
  let sc = w1(pv_val_x(pv_sep_c(pk_ta(s10, 0), 13), 15), 16, 10) in
  let s11 = run_tc(pv_val_x(pv_sep_c(pk_ta(sc, 17), 30), 32), 26, 33, 1) in
  // T27: duplicate policy allowed
  let sd = w1(pv_val_x(pv_sep_c(pk_policy(s11, 0), 6), 8), 9, 10) in
  let s12 = run_tc(pv_val_x(pv_sep_c(pk_policy(sd, 10), 16), 18), 27, 19, 1) in
  // T28: trailing spaces on value trimmed + CRLF
  let se = w2(pv_true(pv_sep_c(pk_ipv6(s12, 0), 8), 10), 14, 32, 32) in
  run_tc(w2(se, 16, 13, 10), 28, 18, 1);

// Batch 3: T29..T43 (rejections: unknown key, dup singletons, bad enums/ints, bare CR, ctrl, bad comment/sep)
fn run_b3(s: ints) -> ints =
  // T29: unknown key "foo: bar" -> FAIL
  let s0 = run_tc(w8(s, 0, 102, 111, 111, 58, 32, 98, 97, 114), 29, 8, 0) in
  // T30: duplicate user -> FAIL
  let sa = w1(pv_val_x(pv_sep_c(pk_user(s0, 0), 4), 6), 7, 10) in
  let s1 = run_tc(pv_val_x(pv_sep_c(pk_user(sa, 8), 12), 14), 30, 15, 0) in
  // T31: duplicate cache.size -> FAIL
  let sb = w1(pv_val_x(pv_sep_c(pk_cache(s1, 0), 10), 12), 13, 10) in
  let s2 = run_tc(pv_val_x(pv_sep_c(pk_cache(sb, 14), 24), 26), 31, 27, 0) in
  // T32: duplicate workers -> FAIL
  let sc = w2(pv_sep_c(pk_workers(s2, 0), 7), 9, 49, 10) in
  let s3 = run_tc(w1(pv_sep_c(pk_workers(sc, 11), 18), 20, 50), 32, 21, 0) in
  // T33: duplicate log_level -> FAIL
  let sd = w1(w4(pv_sep_c(pk_loglevel(s3, 0), 9), 11, 105, 110, 102, 111), 15, 10) in
  let s4 = run_tc(w4(pv_sep_c(pk_loglevel(sd, 16), 25), 27, 105, 110, 102, 111), 33, 31, 0) in
  // T34: duplicate rundir -> FAIL
  let se = w1(pv_val_x(pv_sep_c(pk_rundir(s4, 0), 6), 8), 9, 10) in
  let s5 = run_tc(pv_val_x(pv_sep_c(pk_rundir(se, 10), 16), 18), 34, 19, 0) in
  // T35: workers: 0 -> FAIL
  let s6 = run_tc(w1(pv_sep_c(pk_workers(s5, 0), 7), 9, 48), 35, 10, 0) in
  // T36: workers: 257 -> FAIL
  let s7 = run_tc(w1(w2(pv_sep_c(pk_workers(s6, 0), 7), 9, 50, 53), 11, 55), 36, 12, 0) in
  // T37: workers: 01 (leading zero) -> FAIL
  let s8 = run_tc(w2(pv_sep_c(pk_workers(s7, 0), 7), 9, 48, 49), 37, 11, 0) in
  // T38: net.ipv6: maybe -> FAIL
  let s9 = run_tc(w1(w4(pv_sep_c(pk_ipv6(s8, 0), 8), 10, 109, 97, 121, 98), 14, 101), 38, 15, 0) in
  // T39: log_level: trace -> FAIL
  let s10 = run_tc(w1(w4(pv_sep_c(pk_loglevel(s9, 0), 9), 11, 116, 114, 97, 99), 15, 101), 39, 16, 0) in
  // T40: bare CR -> FAIL
  let s11 = run_tc(w4(s10, 0, 35, 97, 13, 98), 40, 4, 0) in
  // T41: control byte NUL -> FAIL
  let s12 = run_tc(w4(s11, 0, 35, 97, 0, 98), 41, 4, 0) in
  // T42: single dash "- bad" -> FAIL
  let s13 = run_tc(w4(s12, 0, 45, 32, 97, 98), 42, 4, 0) in
  // T43: empty value "user: " -> FAIL
  run_tc(pv_sep_c(pk_user(s13, 0), 4), 43, 6, 0);

fn sum_pass(s: ints, i: int, u: int) -> ints =
  let p = rd(s, 16 + i) in
  let v5 = rd(s, 5) in
  wr(s, 5, v5 + p);

fn main(a: ints) -> ints =
  let s1 = run_b1(a) in
  let s2 = run_b2(s1) in
  let s3 = run_b3(s2) in
  let s4a = wr(s3, 1, 0) in
  let s4b = wr(s4a, 2, 0) in
  let s4c = wr(s4b, 5, 0) in
  let s5 = iterate(sum_pass, 44, s4c, 0) in
  let pass_cnt = rd(s5, 5) in
  let fail_cnt = 44 - pass_cnt in
  let all_ok = (pass_cnt == 44 && fail_cnt == 0) ? 1 : 0 in
  // MAGIC = 0x4b524553 = 1263682899 ("KRES")
  let s6 = wr(s5, 0, 1263682899) in
  let s7 = wr(s6, 1, pass_cnt) in
  let s8 = wr(s7, 2, fail_cnt) in
  let s9 = wr(s8, 3, 44) in
  wr(s9, 4, all_ok);
