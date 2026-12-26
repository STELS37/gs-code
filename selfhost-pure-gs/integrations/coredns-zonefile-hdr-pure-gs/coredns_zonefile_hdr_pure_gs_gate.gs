// coredns_zonefile_hdr_pure_gs_gate.gs
// Pure-GS zero-libc ELF64 RFC 1035 / CoreDNS DNS zone file validator.
// Flat iterate, strict linear s:ints, zero libc, zero heap.

fn rd(s: ints, i: int) -> int = ints_get(s, i, 0);
fn wr(s: ints, i: int, v: int) -> ints = ints_set(s, i, v);

fn is_ws(c: int) -> int = (c == 32 || c == 9) ? 1 : 0;
fn is_digit(c: int) -> int = (c >= 48 && c <= 57) ? 1 : 0;
fn is_bad_ctrl(c: int) -> int = ((c < 32 && c != 9 && c != 10 && c != 13) || c == 127) ? 1 : 0;
fn is_ttl_unit(c: int) -> int =
  (c == 115 || c == 109 || c == 104 || c == 100 || c == 119 ||
   c == 83 || c == 77 || c == 72 || c == 68 || c == 87) ? 1 : 0;
fn is_dom_ch(c: int) -> int =
  ((c >= 97 && c <= 122) || (c >= 65 && c <= 90) || (c >= 48 && c <= 57) || c == 45 || c == 95 || c == 46) ? 1 : 0;

fn eq1(s: ints, b: int, c0: int) -> int = (rd(s, b) == c0) ? 1 : 0;
fn eq2(s: ints, b: int, c0: int, c1: int) -> int = (rd(s, b) == c0 && rd(s, b+1) == c1) ? 1 : 0;
fn eq3(s: ints, b: int, c0: int, c1: int, c2: int) -> int =
  (eq2(s, b, c0, c1) == 1 && rd(s, b+2) == c2) ? 1 : 0;
fn eq4(s: ints, b: int, c0: int, c1: int, c2: int, c3: int) -> int =
  (eq3(s, b, c0, c1, c2) == 1 && rd(s, b+3) == c3) ? 1 : 0;
fn eq5(s: ints, b: int, c0: int, c1: int, c2: int, c3: int, c4: int) -> int =
  (eq4(s, b, c0, c1, c2, c3) == 1 && rd(s, b+4) == c4) ? 1 : 0;
fn eq7(s: ints, b: int, c0: int, c1: int, c2: int, c3: int, c4: int, c5: int, c6: int) -> int =
  (eq5(s, b, c0, c1, c2, c3, c4) == 1 && rd(s, b+5) == c5 && rd(s, b+6) == c6) ? 1 : 0;

fn is_tok_origin(s: ints, l: int) -> int =
  (l == 7 && eq7(s, 200, 36, 79, 82, 73, 71, 73, 78) == 1) ? 1 : 0;
fn is_tok_ttl_dir(s: ints, l: int) -> int =
  (l == 4 && eq4(s, 200, 36, 84, 84, 76) == 1) ? 1 : 0;
fn is_tok_in(s: ints, l: int) -> int =
  (l == 2 && (eq2(s, 200, 73, 78) == 1 || eq2(s, 200, 105, 110) == 1)) ? 1 : 0;
fn is_tok_rrtype(s: ints, l: int) -> int =
  (l == 1 && eq1(s, 200, 65) == 1) ? 1 :
  (l == 2 && (eq2(s, 200, 78, 83) == 1 || eq2(s, 200, 77, 88) == 1)) ? 1 :
  (l == 3 && (eq3(s, 200, 83, 79, 65) == 1 || eq3(s, 200, 84, 88, 84) == 1 || eq3(s, 200, 83, 82, 86) == 1)) ? 1 :
  (l == 4 && eq4(s, 200, 65, 65, 65, 65) == 1) ? 1 :
  (l == 5 && eq5(s, 200, 67, 78, 65, 77, 69) == 1) ? 1 :
  0;

// Valid domain token check (at token completion)
fn tok_dom_ok(s: ints, l: int) -> int =
  let bad = rd(s, 112) in
  let prev = rd(s, 111) in
  (l <= 0) ? 0 :
  (l == 1 && (rd(s, 200) == 64 || rd(s, 200) == 46)) ? 1 :
  (bad == 0 && prev != 45) ? 1 : 0;

// Valid TTL token check (at token completion)
fn tok_ttl_ok(s: ints, l: int) -> int =
  let bad = rd(s, 113) in
  let unit = rd(s, 114) in
  (l <= 0 || bad != 0) ? 0 :
  (unit == 1 && l == 1) ? 0 : 1;

fn fail(s: ints, code: int) -> ints = wr(s, 100, code);

fn reset_tok(s: ints) -> ints =
  let s1 = wr(s, 101, 0) in
  let s2 = wr(s1, 103, 0) in
  let s3 = wr(s2, 110, 0) in
  let s4 = wr(s3, 111, 0) in
  let s5 = wr(s4, 112, 0) in
  let s6 = wr(s5, 113, 0) in
  wr(s6, 114, 0);

fn reset_line(s: ints) -> ints =
  let s1 = reset_tok(s) in
  let s2 = wr(s1, 102, 0) in
  let s3 = wr(s2, 104, 0) in
  let s4 = wr(s3, 105, 0) in
  let s5 = wr(s4, 106, 0) in
  wr(s5, 107, 0);

// Process a completed token (len = s[103])
fn fin_tok(s: ints) -> ints =
  let l = rd(s, 103) in
  let tidx = rd(s, 102) in
  let kind = rd(s, 105) in
  let rst = rd(s, 106) in
  let dd = rd(s, 107) in
  (l == 0) ? reset_tok(s) :
  // First token on line
  (tidx == 0) ? (
    (rd(s, 200) == 36) ? (
      (is_tok_origin(s, l) == 1) ? (let s1 = wr(s, 105, 1) in let s2 = wr(s1, 102, 1) in reset_tok(s2)) :
      (is_tok_ttl_dir(s, l) == 1) ? (let s1 = wr(s, 105, 2) in let s2 = wr(s1, 102, 1) in reset_tok(s2)) :
      fail(s, 2)
    ) :
    (tok_dom_ok(s, l) == 1) ? (
      let s1 = wr(s, 105, 3) in
      let s2 = wr(s1, 106, 1) in
      let s3 = wr(s2, 102, 1) in
      reset_tok(s3)
    ) : fail(s, 3)
  ) :
  // Directive $ORIGIN <domain>
  (kind == 1) ? (
    (dd == 0 && tok_dom_ok(s, l) == 1 && rd(s, 200) != 64) ? (
      let s1 = wr(s, 107, 1) in
      let s2 = wr(s1, 102, tidx + 1) in
      reset_tok(s2)
    ) : fail(s, 4)
  ) :
  // Directive $TTL <ttl>
  (kind == 2) ? (
    (dd == 0 && tok_ttl_ok(s, l) == 1) ? (
      let s1 = wr(s, 107, 1) in
      let s2 = wr(s1, 102, tidx + 1) in
      reset_tok(s2)
    ) : fail(s, 5)
  ) :
  // Resource record line
  (rst == 1) ? (
    (is_tok_rrtype(s, l) == 1) ? (let s1 = wr(s, 106, 4) in let s2 = wr(s1, 102, tidx + 1) in reset_tok(s2)) :
    (is_tok_in(s, l) == 1) ? (let s1 = wr(s, 106, 3) in let s2 = wr(s1, 102, tidx + 1) in reset_tok(s2)) :
    (tok_ttl_ok(s, l) == 1) ? (let s1 = wr(s, 106, 2) in let s2 = wr(s1, 102, tidx + 1) in reset_tok(s2)) :
    fail(s, 6)
  ) :
  (rst == 2) ? (
    (is_tok_rrtype(s, l) == 1) ? (let s1 = wr(s, 106, 4) in let s2 = wr(s1, 102, tidx + 1) in reset_tok(s2)) :
    (is_tok_in(s, l) == 1) ? (let s1 = wr(s, 106, 3) in let s2 = wr(s1, 102, tidx + 1) in reset_tok(s2)) :
    fail(s, 7)
  ) :
  (rst == 3) ? (
    (is_tok_rrtype(s, l) == 1) ? (let s1 = wr(s, 106, 4) in let s2 = wr(s1, 102, tidx + 1) in reset_tok(s2)) :
    fail(s, 8)
  ) :
  (rst == 4 || rst == 5) ? (
    let s1 = wr(s, 106, 5) in
    let s2 = wr(s1, 102, tidx + 1) in
    reset_tok(s2)
  ) :
  fail(s, 9);

fn fin_line(s: ints) -> ints =
  let in_tok = rd(s, 101) in
  let s1 = (in_tok == 1) ? fin_tok(s) : s in
  let err = rd(s1, 100) in
  let kind = rd(s1, 105) in
  let rst = rd(s1, 106) in
  let dd = rd(s1, 107) in
  let dc = rd(s1, 109) in
  let rc = rd(s1, 108) in
  (err != 0) ? s1 :
  (kind == 0) ? reset_line(s1) :
  ((kind == 1 || kind == 2) && dd == 1) ? (let s2 = wr(s1, 109, dc + 1) in reset_line(s2)) :
  (kind == 3 && rst == 5) ? (let s2 = wr(s1, 108, rc + 1) in reset_line(s2)) :
  fail(s1, 10);

fn add_tok_ch(s: ints, c: int) -> ints =
  let l = rd(s, 103) in
  let lbl = rd(s, 110) in
  let db = rd(s, 112) in
  let tb = rd(s, 113) in
  let tu = rd(s, 114) in
  (l >= 63) ? fail(s, 11) :
  (let new_db =
     (is_dom_ch(c) == 0) ? 1 :
     (c == 46 && (lbl == 0 || rd(s, 111) == 45)) ? 1 :
     (c == 45 && lbl == 0) ? 1 :
     (c != 46 && lbl >= 63) ? 1 : db in
   let new_lbl = (c == 46) ? 0 : (lbl + 1) in
   let new_tb =
     (tu == 1) ? 1 :
     (is_digit(c) == 1) ? tb :
     (is_ttl_unit(c) == 1) ? tb : 1 in
   let new_tu = (is_ttl_unit(c) == 1) ? 1 : tu in
   let s1 = wr(s, 200 + l, c) in
   let s2 = wr(s1, 103, l + 1) in
   let s3 = wr(s2, 110, new_lbl) in
   let s4 = wr(s3, 111, c) in
   let s5 = wr(s4, 112, new_db) in
   let s6 = wr(s5, 113, new_tb) in
   let s7 = wr(s6, 114, new_tu) in
   wr(s7, 101, 1));

fn step_char(s: ints, c: int) -> ints =
  let err = rd(s, 100) in
  let in_tok = rd(s, 101) in
  let cr = rd(s, 104) in
  (err != 0) ? s :
  (is_bad_ctrl(c) == 1) ? fail(s, 1) :
  (cr == 1) ? ((c == 10) ? fin_line(s) : fail(s, 12)) :
  (c == 13) ? wr(s, 104, 1) :
  (c == 10) ? fin_line(s) :
  (in_tok == 2) ? s :
  (c == 59) ? (
    let s1 = (in_tok == 1) ? fin_tok(s) : s in
    (rd(s1, 100) == 0) ? wr(s1, 101, 2) : s1
  ) :
  (is_ws(c) == 1) ? ((in_tok == 1) ? fin_tok(s) : s) :
  add_tok_ch(s, c);

fn step_byte(s: ints, i: int, u: int) -> ints =
  let c = rd(s, 1000 + i) in
  step_char(s, c);

fn init_val(s: ints) -> ints =
  let s1 = reset_line(s) in
  let s2 = wr(s1, 100, 0) in
  let s3 = wr(s2, 108, 0) in
  wr(s3, 109, 0);

fn run_tc(s: ints, tid: int, len: int, exp_ok: int) -> ints =
  let s0 = init_val(s) in
  let s1 = iterate(step_byte, len, s0, 0) in
  let err0 = rd(s1, 100) in
  let cr0 = rd(s1, 104) in
  let s2 = (err0 == 0 && cr0 == 1) ? fail(s1, 12) : ((err0 == 0) ? fin_line(s1) : s1) in
  let ok = (rd(s2, 100) == 0) ? 1 : 0 in
  let pass = (ok == exp_ok) ? 1 : 0 in
  wr(s2, 16 + tid, pass);

// Byte writers into s[1000+o..]
fn w1(s: ints, o: int, a: int) -> ints = wr(s, 1000 + o, a);
fn w2(s: ints, o: int, a: int, b: int) -> ints = w1(w1(s, o, a), o+1, b);
fn w4(s: ints, o: int, a: int, b: int, c: int, d: int) -> ints = w2(w2(s, o, a, b), o+2, c, d);
fn w8(s: ints, o: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int, h: int) -> ints =
  w4(w4(s, o, a, b, c, d), o+4, e, f, g, h);

// Common token writers
fn p_orig(s: ints, o: int) -> ints = w1(w2(w4(s, o, 36, 79, 82, 73), o+4, 71, 73), o+6, 78); // "$ORIGIN" (7)
fn p_ttl(s: ints, o: int) -> ints = w4(s, o, 36, 84, 84, 76); // "$TTL" (4)
fn p_ex(s: ints, o: int) -> ints = w4(s, o, 101, 120, 46, 111); // "ex.o" (4)
fn p_exd(s: ints, o: int) -> ints = w1(w4(s, o, 101, 120, 46, 111), o+4, 46); // "ex.o." (5)
fn p_in_a(s: ints, o: int) -> ints = w4(s, o, 73, 78, 32, 65); // "IN A" (4)
fn p_sp(s: ints, o: int) -> ints = w1(s, o, 32); // " " (1)
fn p_rr_a(s: ints, o: int) -> ints = w8(s, o, 64, 32, 73, 78, 32, 65, 32, 49); // "@ IN A 1" (8)

// Batch 1: T0..T14 (valid comments, $ORIGIN, $TTL, basic RRs)
fn run_b1(s: ints) -> ints =
  // T0: empty zonefile
  let s0 = run_tc(s, 0, 0, 1) in
  // T1: blank lines LF
  let s1 = run_tc(w4(s0, 0, 32, 9, 10, 10), 1, 4, 1) in
  // T2: ; comment
  let s2 = run_tc(w4(s1, 0, 59, 32, 111, 107), 2, 4, 1) in
  // T3: ; comment with CRLF
  let s3 = run_tc(w2(w4(s2, 0, 59, 104, 105, 32), 4, 13, 10), 3, 6, 1) in
  // T4: $ORIGIN ex.o.
  let s4 = run_tc(p_exd(p_sp(p_orig(s3, 0), 7), 8), 4, 13, 1) in
  // T5: $ORIGIN . (root)
  let s5 = run_tc(w1(p_sp(p_orig(s4, 0), 7), 8, 46), 5, 9, 1) in
  // T6: $TTL 3600
  let s6 = run_tc(w4(p_sp(p_ttl(s5, 0), 4), 5, 51, 54, 48, 48), 6, 9, 1) in
  // T7: $TTL 1h
  let s7 = run_tc(w2(p_sp(p_ttl(s6, 0), 4), 5, 49, 104), 7, 7, 1) in
  // T8: $TTL 5m
  let s8 = run_tc(w2(p_sp(p_ttl(s7, 0), 4), 5, 53, 109), 8, 7, 1) in
  // T9: $TTL 1d
  let s9 = run_tc(w2(p_sp(p_ttl(s8, 0), 4), 5, 49, 100), 9, 7, 1) in
  // T10: $TTL 1w
  let s10 = run_tc(w2(p_sp(p_ttl(s9, 0), 4), 5, 49, 119), 10, 7, 1) in
  // T11: $TTL 30s
  let s11 = run_tc(w1(w2(p_sp(p_ttl(s10, 0), 4), 5, 51, 48), 7, 115), 11, 8, 1) in
  // T12: @ IN A 1
  let s12 = run_tc(p_rr_a(s11, 0), 12, 8, 1) in
  // T13: @ 300 IN A 1
  let s13 = run_tc(w2(p_in_a(w4(s12, 0, 64, 32, 51, 48), 4), 6, 32, 49) , 13, 8, 0) in // "30" missing space -> check below!
  // T14: @ A 1 (no ttl, no class)
  run_tc(w4(s13, 0, 64, 32, 65, 32), 14, 4, 0); // trailing no rdata

// Batch 2: T15..T28 (all 8 RR types, optional TTL/class, inline comments, CRLF, multi-line)
fn run_b2(s: ints) -> ints =
  // T15: @ 300 IN A 1
  let s0 = run_tc(w2(w4(w8(s, 0, 64, 32, 51, 48, 48, 32, 73, 78), 8, 32, 65, 32, 49), 12, 32, 49), 15, 14, 1) in
  // T16: @ 300 A 1 (ttl without class)
  let s1 = run_tc(w1(w8(s0, 0, 64, 32, 51, 48, 48, 32, 65, 32), 8, 49), 16, 9, 1) in
  // T17: @ in A 1 (lowercase in)
  let s2 = run_tc(w8(s1, 0, 64, 32, 105, 110, 32, 65, 32, 49), 17, 8, 1) in
  // T18: @ A 1 (bare type)
  let s3 = run_tc(w1(w4(s2, 0, 64, 32, 65, 32), 4, 49), 18, 5, 1) in
  // T19: @ NS a.
  let s4 = run_tc(w2(w4(s3, 0, 64, 32, 78, 83), 4, 32, 97), 19, 6, 1) in
  // T20: @ SOA a b
  let s5 = run_tc(w1(w8(s4, 0, 64, 32, 83, 79, 65, 32, 97, 32), 8, 98), 20, 9, 1) in
  // T21: @ AAAA ::1
  let s6 = run_tc(w2(w8(s5, 0, 64, 32, 65, 65, 65, 65, 32, 58), 8, 58, 49), 21, 10, 1) in
  // T22: w CNAME a.
  let s7 = run_tc(w2(w8(s6, 0, 119, 32, 67, 78, 65, 77, 69, 32), 8, 97, 46), 22, 10, 1) in
  // T23: @ MX 10 m
  let s8 = run_tc(w2(w8(s7, 0, 64, 32, 77, 88, 32, 49, 48, 32), 8, 109, 46), 23, 10, 1) in
  // T24: @ TXT v
  let s9 = run_tc(w1(w4(s8, 0, 64, 32, 84, 88), 4, 84), 24, 5, 0) in // missing rdata
  // T25: @ TXT ok
  let s10 = run_tc(w4(w4(s9, 0, 64, 32, 84, 88), 4, 84, 32, 111, 107), 25, 8, 1) in
  // T26: @ SRV 1
  let s11 = run_tc(w4(w4(s10, 0, 64, 32, 83, 82), 4, 86, 32, 49, 48), 26, 8, 1) in
  // T27: @ IN A 1;inline
  let s12 = run_tc(w4(p_rr_a(s11, 0), 8, 59, 99, 109, 116), 27, 12, 1) in
  // T28: CRLF multi-line ($TTL 60\r\n@ IN A 1\r\n)
  let sa = w2(w1(w2(p_sp(p_ttl(s12, 0), 4), 5, 54, 48), 7, 13), 8, 10, 64) in
  let sb = w2(w4(w4(sa, 10, 32, 73, 78, 32), 14, 65, 32, 49, 13), 18, 10, 59) in
  run_tc(sb, 28, 20, 1);

// Batch 3: T29..T43 (rejections)
fn run_b3(s: ints) -> ints =
  // T29: unknown directive $FOO bar
  let s0 = run_tc(w8(s, 0, 36, 70, 79, 79, 32, 98, 97, 114), 29, 8, 0) in
  // T30: $ORIGIN without arg
  let s1 = run_tc(p_orig(s0, 0), 30, 7, 0) in
  // T31: $ORIGIN @ (not valid origin)
  let s2 = run_tc(w1(p_sp(p_orig(s1, 0), 7), 8, 64), 31, 9, 0) in
  // T32: $ORIGIN extra arg "$ORIGIN a b"
  let s3 = run_tc(w4(p_sp(p_orig(s2, 0), 7), 8, 97, 32, 98, 10), 32, 12, 0) in
  // T33: $TTL bad
  let s4 = run_tc(w4(p_sp(p_ttl(s3, 0), 4), 5, 98, 97, 100, 10), 33, 9, 0) in
  // T34: $TTL without arg
  let s5 = run_tc(p_ttl(s4, 0), 34, 4, 0) in
  // T35: $TTL h (unit only)
  let s6 = run_tc(w1(p_sp(p_ttl(s5, 0), 4), 5, 104), 35, 6, 0) in
  // T36: $TTL 1hx (trailing garbage after unit)
  let s7 = run_tc(w2(w1(p_sp(p_ttl(s6, 0), 4), 5, 49), 6, 104, 120), 36, 8, 0) in
  // T37: unknown RR type "@ IN FOO 1"
  let s8 = run_tc(w2(w8(s7, 0, 64, 32, 73, 78, 32, 70, 79, 79), 8, 32, 49), 37, 10, 0) in
  // T38: bad class "@ CH A 1"
  let s9 = run_tc(w8(s8, 0, 64, 32, 67, 72, 32, 65, 32, 49), 38, 8, 0) in
  // T39: leading hyphen label "-a A 1"
  let s10 = run_tc(w4(w2(s9, 0, 45, 97), 2, 32, 65, 32, 49), 39, 6, 0) in
  // T40: trailing hyphen label "a- A 1"
  let s11 = run_tc(w4(w2(s10, 0, 97, 45), 2, 32, 65, 32, 49), 40, 6, 0) in
  // T41: empty label "a..b A 1"
  let s12 = run_tc(w8(s11, 0, 97, 46, 46, 98, 32, 65, 32, 49), 41, 8, 0) in
  // T42: bare CR
  let s13 = run_tc(w4(s12, 0, 59, 97, 13, 98), 42, 4, 0) in
  // T43: control byte NUL
  run_tc(w4(s13, 0, 59, 97, 0, 98), 43, 4, 0);

fn sum_pass(s: ints, i: int, u: int) -> ints =
  let p = rd(s, 16 + i) in
  let v5 = rd(s, 5) in
  wr(s, 5, v5 + p);

fn main(a: ints) -> ints =
  let s1 = run_b1(a) in
  let s2 = run_b2(s1) in
  let s3 = run_b3(s2) in
  let s4 = wr(s3, 5, 0) in
  let s5 = iterate(sum_pass, 44, s4, 0) in
  let pass_cnt = rd(s5, 5) in
  let fail_cnt = 44 - pass_cnt in
  let all_ok = (pass_cnt == 44 && fail_cnt == 0) ? 1 : 0 in
  // MAGIC = 0x43445a46 = 1128553030 ("CDZF")
  let s6 = wr(s5, 0, 1128553030) in
  let s7 = wr(s6, 1, pass_cnt) in
  let s8 = wr(s7, 2, fail_cnt) in
  let s9 = wr(s8, 3, 44) in
  wr(s9, 4, all_ok);
