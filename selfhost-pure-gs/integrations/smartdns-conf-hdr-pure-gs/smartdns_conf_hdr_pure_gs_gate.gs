// smartdns_conf_hdr_pure_gs_gate.gs
// Pure-GS zero-libc ELF64 SmartDNS smartdns.conf validator.
// 10 allowlisted singleton directives (duplicate rejected), 5 repeatable
// directives, # comments, LF/CRLF, tab/control-byte rejection.
// Single flat iterate, linear s:ints.

fn rd(s: ints, i: int) -> int = ints_get(s, i, 0);
fn wr(s: ints, i: int, v: int) -> ints = ints_set(s, i, v);

fn is_bad_ctrl(c: int) -> int =
  ((c < 32 && c != 10 && c != 13) || c == 127) ? 1 : 0; // rejects TAB (9) too

fn is_key_ch(c: int) -> int =
  ((c >= 97 && c <= 122) || (c >= 48 && c <= 57) || c == 45) ? 1 : 0;

fn bit_is_set(mask: int, bit: int) -> int =
  (bit <= 0) ? 0 :
  (let q = mask / bit in
   let q2 = mask / (bit * 2) in
   (q - q2 * 2) == 1 ? 1 : 0);

fn eq2(s: ints, b: int, c0: int, c1: int) -> int =
  (rd(s, b) == c0 && rd(s, b+1) == c1) ? 1 : 0;
fn eq3(s: ints, b: int, c0: int, c1: int, c2: int) -> int =
  (eq2(s, b, c0, c1) == 1 && rd(s, b+2) == c2) ? 1 : 0;
fn eq4(s: ints, b: int, c0: int, c1: int, c2: int, c3: int) -> int =
  (eq3(s, b, c0, c1, c2) == 1 && rd(s, b+3) == c3) ? 1 : 0;
fn eq5(s: ints, b: int, c0: int, c1: int, c2: int, c3: int, c4: int) -> int =
  (eq4(s, b, c0, c1, c2, c3) == 1 && rd(s, b+4) == c4) ? 1 : 0;
fn eq6(s: ints, b: int, c0: int, c1: int, c2: int, c3: int, c4: int, c5: int) -> int =
  (eq5(s, b, c0, c1, c2, c3, c4) == 1 && rd(s, b+5) == c5) ? 1 : 0;
fn eq7(s: ints, b: int, c0: int, c1: int, c2: int, c3: int, c4: int, c5: int, c6: int) -> int =
  (eq6(s, b, c0, c1, c2, c3, c4, c5) == 1 && rd(s, b+6) == c6) ? 1 : 0;
fn eq8(s: ints, b: int, c0: int, c1: int, c2: int, c3: int, c4: int, c5: int, c6: int, c7: int) -> int =
  (eq6(s, b, c0, c1, c2, c3, c4, c5) == 1 && eq2(s, b+6, c6, c7) == 1) ? 1 : 0;
fn eq9(s: ints, b: int, c0: int, c1: int, c2: int, c3: int, c4: int, c5: int, c6: int, c7: int, c8: int) -> int =
  (eq6(s, b, c0, c1, c2, c3, c4, c5) == 1 && eq3(s, b+6, c6, c7, c8) == 1) ? 1 : 0;
fn eq10(s: ints, b: int, c0: int, c1: int, c2: int, c3: int, c4: int, c5: int, c6: int, c7: int, c8: int, c9: int) -> int =
  (eq8(s, b, c0, c1, c2, c3, c4, c5, c6, c7) == 1 && eq2(s, b+8, c8, c9) == 1) ? 1 : 0;

// 1..10 singleton directives, 11..15 repeatable directives, 0 unknown
fn match_dir(s: ints, kl: int) -> int =
  (kl == 4 && eq4(s, 200, 98,105,110,100) == 1) ? 1 :                                                          // bind
  (kl == 8 && eq8(s, 200, 98,105,110,100,45,116,99,112) == 1) ? 2 :                                            // bind-tcp
  (kl == 10 && eq10(s, 200, 99,97,99,104,101,45,115,105,122,101) == 1) ? 3 :                                   // cache-size
  (kl == 15 && eq8(s, 200, 112,114,101,102,101,116,99,104) == 1 && eq7(s, 208, 45,100,111,109,97,105,110) == 1) ? 4 : // prefetch-domain
  (kl == 13 && eq6(s, 200, 115,101,114,118,101,45) == 1 && eq7(s, 206, 101,120,112,105,114,101,100) == 1) ? 5 : // serve-expired
  (kl == 10 && eq10(s, 200, 114,114,45,116,116,108,45,109,105,110) == 1) ? 6 :                                 // rr-ttl-min
  (kl == 10 && eq10(s, 200, 114,114,45,116,116,108,45,109,97,120) == 1) ? 7 :                                  // rr-ttl-max
  (kl == 9 && eq9(s, 200, 108,111,103,45,108,101,118,101,108) == 1) ? 8 :                                      // log-level
  (kl == 8 && eq8(s, 200, 108,111,103,45,102,105,108,101) == 1) ? 9 :                                          // log-file
  (kl == 16 && eq6(s, 200, 115,112,101,101,100,45) == 1 && eq10(s, 206, 99,104,101,99,107,45,109,111,100,101) == 1) ? 10 : // speed-check-mode
  (kl == 6 && eq6(s, 200, 115,101,114,118,101,114) == 1) ? 11 :                                                // server
  (kl == 10 && eq10(s, 200, 115,101,114,118,101,114,45,116,108,115) == 1) ? 12 :                               // server-tls
  (kl == 12 && eq7(s, 200, 115,101,114,118,101,114,45) == 1 && eq5(s, 207, 104,116,116,112,115) == 1) ? 13 :   // server-https
  (kl == 7 && eq7(s, 200, 97,100,100,114,101,115,115) == 1) ? 14 :                                             // address
  (kl == 10 && eq10(s, 200, 110,97,109,101,115,101,114,118,101,114) == 1) ? 15 :                               // nameserver
  0;

fn singleton_bit(did: int) -> int =
  (did == 1) ? 1 : (did == 2) ? 2 : (did == 3) ? 4 : (did == 4) ? 8 :
  (did == 5) ? 16 : (did == 6) ? 32 : (did == 7) ? 64 : (did == 8) ? 128 :
  (did == 9) ? 256 : (did == 10) ? 512 : 0;

// State slots:
// s[100]: err (0=ok, 1=err)
// s[101]: line_state (0=lead_space, 1=key, 2=after_key_sp, 3=in_val, 4=comment)
// s[102]: key_len
// s[103]: prev_cr
// s[104]: singleton_mask
// s[105]: dir_count
// s[200..231]: current key bytes
// s[512..]: test input bytes

fn set_err(s: ints) -> ints = wr(s, 100, 1);

fn reset_line(s: ints) -> ints =
  let s1 = wr(s, 101, 0) in
  wr(s1, 102, 0);

fn on_key_end(s: ints) -> ints =
  let kl = rd(s, 102) in
  let did = match_dir(s, kl) in
  (did == 0) ? set_err(s) :
  (let sb = singleton_bit(did) in
   let mask = rd(s, 104) in
   (sb > 0 && bit_is_set(mask, sb) == 1) ? set_err(s) :
   (let s1 = wr(s, 104, mask + sb) in
    wr(s1, 101, 2)));

fn on_eol(s: ints) -> ints =
  let st = rd(s, 101) in
  (st == 1) ? set_err(s) :
  (st == 2) ? set_err(s) :
  (st == 3) ?
    (let dc = rd(s, 105) in
     let s1 = wr(s, 105, dc + 1) in
     reset_line(s1)) :
  reset_line(s);

fn step_char(s: ints, c: int) -> ints =
  let st = rd(s, 101) in
  let kl = rd(s, 102) in
  (st == 4) ? s :
  (st == 0) ?
    ((c == 32) ? s :
     (c == 35) ? wr(s, 101, 4) :
     (is_key_ch(c) == 1) ?
       (let s1 = wr(s, 200, c) in
        let s2 = wr(s1, 102, 1) in
        wr(s2, 101, 1)) :
     set_err(s)) :
  (st == 1) ?
    ((c == 32) ? on_key_end(s) :
     (is_key_ch(c) == 1 && kl < 24) ?
       (let s1 = wr(s, 200 + kl, c) in
        wr(s1, 102, kl + 1)) :
     set_err(s)) :
  (st == 2) ?
    ((c == 32) ? s :
     (c == 35) ? set_err(s) :
     wr(s, 101, 3)) :
  (st == 3) ?
    ((c == 35) ?
       (let dc = rd(s, 105) in
        let s1 = wr(s, 105, dc + 1) in
        wr(s1, 101, 4)) : s) :
  set_err(s);

fn step_byte(s: ints, i: int, u: int) -> ints =
  let err = rd(s, 100) in
  (err != 0) ? s :
  (let c = rd(s, 512 + i) in
   let pcr = rd(s, 103) in
   (is_bad_ctrl(c) == 1) ? set_err(s) :
   (pcr == 1 && c != 10) ? set_err(s) :
   (c == 13) ? wr(s, 103, 1) :
   (c == 10) ?
     (let s1 = wr(s, 103, 0) in
      on_eol(s1)) :
   step_char(s, c));

fn validate(s: ints, n: int) -> ints =
  let s1 = wr(s, 100, 0) in
  let s2 = wr(s1, 101, 0) in
  let s3 = wr(s2, 102, 0) in
  let s4 = wr(s3, 103, 0) in
  let s5 = wr(s4, 104, 0) in
  let s6 = wr(s5, 105, 0) in
  let s7 = iterate(step_byte, n, s6, 0) in
  let pcr = rd(s7, 103) in
  (pcr == 1) ? set_err(s7) : on_eol(s7);

fn is_valid(s: ints) -> int =
  let err = rd(s, 100) in
  let dc = rd(s, 105) in
  (err == 0 && dc > 0) ? 1 : 0;

fn run_tc(s: ints, tc: int, n: int, want: int) -> ints =
  let s1 = validate(s, n) in
  let got = is_valid(s1) in
  let ok = (got == want) ? 1 : 0 in
  wr(s1, 16 + tc, ok);

// Byte writers into s[512 + off]
fn b1(s: ints, o: int, c0: int) -> ints = wr(s, 512 + o, c0);
fn b2(s: ints, o: int, c0: int, c1: int) -> ints = b1(b1(s, o, c0), o+1, c1);
fn b3(s: ints, o: int, c0: int, c1: int, c2: int) -> ints = b1(b2(s, o, c0, c1), o+2, c2);
fn b4(s: ints, o: int, c0: int, c1: int, c2: int, c3: int) -> ints = b2(b2(s, o, c0, c1), o+2, c2, c3);
fn b5(s: ints, o: int, c0: int, c1: int, c2: int, c3: int, c4: int) -> ints = b1(b4(s, o, c0, c1, c2, c3), o+4, c4);
fn b6(s: ints, o: int, c0: int, c1: int, c2: int, c3: int, c4: int, c5: int) -> ints = b2(b4(s, o, c0, c1, c2, c3), o+4, c4, c5);
fn b7(s: ints, o: int, c0: int, c1: int, c2: int, c3: int, c4: int, c5: int, c6: int) -> ints = b1(b6(s, o, c0, c1, c2, c3, c4, c5), o+6, c6);
fn b8(s: ints, o: int, c0: int, c1: int, c2: int, c3: int, c4: int, c5: int, c6: int, c7: int) -> ints = b4(b4(s, o, c0, c1, c2, c3), o+4, c4, c5, c6, c7);

// Common directive helpers (returning s)
fn put_bind(s: ints, o: int) -> ints = b8(s, o, 98,105,110,100,32,58,53,51); // "bind :53" (8)
fn put_bind_tcp(s: ints, o: int) -> ints = b4(b8(s, o, 98,105,110,100,45,116,99,112), o+8, 32,58,53,51); // "bind-tcp :53" (12)
fn put_cache(s: ints, o: int) -> ints = b4(b8(s, o, 99,97,99,104,101,45,115,105), o+8, 122,101,32,57); // "cache-size 9" (12)
fn put_pref(s: ints, o: int) -> ints = b3(b8(b8(s, o, 112,114,101,102,101,116,99,104), o+8, 45,100,111,109,97,105,110,32), o+16, 121,101,115); // "prefetch-domain yes" (19)
fn put_sexp(s: ints, o: int) -> ints = b8(b8(s, o, 115,101,114,118,101,45,101,120), o+8, 112,105,114,101,100,32,110,111); // "serve-expired no" (16)
fn put_ttlmin(s: ints, o: int) -> ints = b4(b8(s, o, 114,114,45,116,116,108,45,109), o+8, 105,110,32,53); // "rr-ttl-min 5" (12)
fn put_ttlmax(s: ints, o: int) -> ints = b4(b8(s, o, 114,114,45,116,116,108,45,109), o+8, 97,120,32,57); // "rr-ttl-max 9" (12)
fn put_logl(s: ints, o: int) -> ints = b6(b8(s, o, 108,111,103,45,108,101,118,101), o+8, 108,32,105,110,102,111); // "log-level info" (14)
fn put_logf(s: ints, o: int) -> ints = b2(b8(s, o, 108,111,103,45,102,105,108,101), o+8, 32,102); // "log-file f" (10)
fn put_scm(s: ints, o: int) -> ints = b5(b8(b8(s, o, 115,112,101,101,100,45,99,104), o+8, 101,99,107,45,109,111,100,101), o+16, 32,112,105,110,103); // "speed-check-mode ping" (21)
fn put_srv(s: ints, o: int) -> ints = b6(b8(s, o, 115,101,114,118,101,114,32,49), o+8, 46,49,46,49,46,49); // "server 1.1.1.1" (14)
fn put_tls(s: ints, o: int) -> ints = b4(b8(s, o, 115,101,114,118,101,114,45,116), o+8, 108,115,32,49); // "server-tls 1" (12)
fn put_https(s: ints, o: int) -> ints = b6(b8(s, o, 115,101,114,118,101,114,45,104), o+8, 116,116,112,115,32,104); // "server-https h" (14)
fn put_addr(s: ints, o: int) -> ints = b1(b8(s, o, 97,100,100,114,101,115,115,32), o+8, 120); // "address x" (9)
fn put_ns(s: ints, o: int) -> ints = b4(b8(s, o, 110,97,109,101,115,101,114,118), o+8, 101,114,32,103); // "nameserver g" (12)

fn run_b1(a: ints) -> ints =
  // T0..T9: all 10 singletons valid alone
  let s0 = run_tc(put_bind(a, 0), 0, 8, 1) in
  let s1 = run_tc(put_bind_tcp(s0, 0), 1, 12, 1) in
  let s2 = run_tc(put_cache(s1, 0), 2, 12, 1) in
  let s3 = run_tc(put_pref(s2, 0), 3, 19, 1) in
  let s4 = run_tc(put_sexp(s3, 0), 4, 16, 1) in
  let s5 = run_tc(put_ttlmin(s4, 0), 5, 12, 1) in
  let s6 = run_tc(put_ttlmax(s5, 0), 6, 12, 1) in
  let s7 = run_tc(put_logl(s6, 0), 7, 14, 1) in
  let s8 = run_tc(put_logf(s7, 0), 8, 10, 1) in
  let s9 = run_tc(put_scm(s8, 0), 9, 21, 1) in
  // T10..T14: all 5 repeatables valid alone
  let s10 = run_tc(put_srv(s9, 0), 10, 14, 1) in
  let s11 = run_tc(put_tls(s10, 0), 11, 12, 1) in
  let s12 = run_tc(put_https(s11, 0), 12, 14, 1) in
  let s13 = run_tc(put_addr(s12, 0), 13, 9, 1) in
  run_tc(put_ns(s13, 0), 14, 12, 1);

fn run_b2(a: ints) -> ints =
  // T15..T19: each repeatable twice
  let s0 = run_tc(put_srv(b1(put_srv(a, 0), 14, 10), 15), 15, 29, 1) in
  let s1 = run_tc(put_tls(b1(put_tls(s0, 0), 12, 10), 13), 16, 25, 1) in
  let s2 = run_tc(put_https(b1(put_https(s1, 0), 14, 10), 15), 17, 29, 1) in
  let s3 = run_tc(put_addr(b1(put_addr(s2, 0), 9, 10), 10), 18, 19, 1) in
  let s4 = run_tc(put_ns(b1(put_ns(s3, 0), 12, 10), 13), 19, 25, 1) in
  // T20: CRLF "bind :53\r\n" (10)
  let s5 = run_tc(b2(put_bind(s4, 0), 8, 13, 10), 20, 10, 1) in
  // T21: comment before directive "# s\nbind :53" (12)
  let s6 = run_tc(put_bind(b4(s5, 0, 35,32,115,10), 4), 21, 12, 1) in
  // T22: inline comment "bind :53 # ok" (13)
  let s7 = run_tc(b5(put_bind(s6, 0), 8, 32,35,32,111,107), 22, 13, 1) in
  // T23: leading spaces "  bind :53" (10)
  let s8 = run_tc(put_bind(b2(s7, 0, 32,32), 2), 23, 10, 1) in
  // T24: bind + bind-tcp (21)
  let s9 = run_tc(put_bind_tcp(b1(put_bind(s8, 0), 8, 10), 9), 24, 21, 1) in
  // T25: cache-size + rr-ttl-min (25)
  run_tc(put_ttlmin(b1(put_cache(s9, 0), 12, 10), 13), 25, 25, 1);

fn run_b3(a: ints) -> ints =
  // T26: empty -> FAIL
  let s0 = run_tc(a, 26, 0, 0) in
  // T27: comment-only "# x\n" -> FAIL
  let s1 = run_tc(b4(s0, 0, 35,32,120,10), 27, 4, 0) in
  // T28..T37: duplicate of each of the 10 singletons -> FAIL
  let s2 = run_tc(put_bind(b1(put_bind(s1, 0), 8, 10), 9), 28, 17, 0) in
  let s3 = run_tc(put_bind_tcp(b1(put_bind_tcp(s2, 0), 12, 10), 13), 29, 25, 0) in
  let s4 = run_tc(put_cache(b1(put_cache(s3, 0), 12, 10), 13), 30, 25, 0) in
  let s5 = run_tc(put_pref(b1(put_pref(s4, 0), 19, 10), 20), 31, 39, 0) in
  let s6 = run_tc(put_sexp(b1(put_sexp(s5, 0), 16, 10), 17), 32, 33, 0) in
  let s7 = run_tc(put_ttlmin(b1(put_ttlmin(s6, 0), 12, 10), 13), 33, 25, 0) in
  let s8 = run_tc(put_ttlmax(b1(put_ttlmax(s7, 0), 12, 10), 13), 34, 25, 0) in
  let s9 = run_tc(put_logl(b1(put_logl(s8, 0), 14, 10), 15), 35, 29, 0) in
  let s10 = run_tc(put_logf(b1(put_logf(s9, 0), 10, 10), 11), 36, 21, 0) in
  let s11 = run_tc(put_scm(b1(put_scm(s10, 0), 21, 10), 22), 37, 43, 0) in
  // T38: unknown directive "bogus 1" -> FAIL
  let s12 = run_tc(b7(s11, 0, 98,111,103,117,115,32,49), 38, 7, 0) in
  // T39: directive missing value "bind" -> FAIL
  let s13 = run_tc(b4(s12, 0, 98,105,110,100), 39, 4, 0) in
  // T40: directive only spaces after key "bind   " -> FAIL
  let s14 = run_tc(b7(s13, 0, 98,105,110,100,32,32,32), 40, 7, 0) in
  // T41: bare CR "bind :53\r" -> FAIL
  let s15 = run_tc(b1(put_bind(s14, 0), 8, 13), 41, 9, 0) in
  // T42: tab byte "bind\t:53" -> FAIL
  let s16 = run_tc(b8(s15, 0, 98,105,110,100,9,58,53,51), 42, 8, 0) in
  // T43: control byte NUL "#\x00" -> FAIL
  run_tc(b2(s16, 0, 35, 0), 43, 2, 0);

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
  // MAGIC = 0x534d444e = 1397572686 ("SMDN")
  let s6 = wr(s5, 0, 1397572686) in
  let s7 = wr(s6, 1, pass_cnt) in
  let s8 = wr(s7, 2, fail_cnt) in
  let s9 = wr(s8, 3, 44) in
  wr(s9, 4, all_ok);
