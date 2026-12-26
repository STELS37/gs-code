// dnscrypt_proxy_toml_hdr_pure_gs_gate.gs
// Pure-GS zero-libc ELF64 DNSCrypt-Proxy v2 dnscrypt-proxy.toml validator.
// 12 allowlisted singleton keys, 4 allowlisted singleton [sections],
// # comments, LF/CRLF, duplicate key/section rejection, tab/control-byte rejection.
// Single flat iterate, linear s:ints.

fn rd(s: ints, i: int) -> int = ints_get(s, i, 0);
fn wr(s: ints, i: int, v: int) -> ints = ints_set(s, i, v);

fn is_bad_ctrl(c: int) -> int =
  ((c < 32 && c != 10 && c != 13) || c == 127) ? 1 : 0; // rejects TAB (9) too

fn is_ident_ch(c: int) -> int =
  ((c >= 97 && c <= 122) || (c >= 48 && c <= 57) || c == 95) ? 1 : 0;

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

// 1..12 allowlisted singleton TOML keys in s[200..]
fn match_key(s: ints, kl: int) -> int =
  (kl == 16 && eq7(s, 200, 108,105,115,116,101,110,95) == 1 && eq9(s, 207, 97,100,100,114,101,115,115,101,115) == 1) ? 1 :   // listen_addresses
  (kl == 11 && eq4(s, 200, 109,97,120,95) == 1 && eq7(s, 204, 99,108,105,101,110,116,115) == 1) ? 2 :                       // max_clients
  (kl == 12 && eq5(s, 200, 105,112,118,52,95) == 1 && eq7(s, 205, 115,101,114,118,101,114,115) == 1) ? 3 :                  // ipv4_servers
  (kl == 12 && eq5(s, 200, 105,112,118,54,95) == 1 && eq7(s, 205, 115,101,114,118,101,114,115) == 1) ? 4 :                  // ipv6_servers
  (kl == 16 && eq9(s, 200, 100,110,115,99,114,121,112,116,95) == 1 && eq7(s, 209, 115,101,114,118,101,114,115) == 1) ? 5 :  // dnscrypt_servers
  (kl == 11 && eq4(s, 200, 100,111,104,95) == 1 && eq7(s, 204, 115,101,114,118,101,114,115) == 1) ? 6 :                     // doh_servers
  (kl == 14 && eq8(s, 200, 114,101,113,117,105,114,101,95) == 1 && eq6(s, 208, 100,110,115,115,101,99) == 1) ? 7 :          // require_dnssec
  (kl == 13 && eq8(s, 200, 114,101,113,117,105,114,101,95) == 1 && eq5(s, 208, 110,111,108,111,103) == 1) ? 8 :             // require_nolog
  (kl == 16 && eq8(s, 200, 114,101,113,117,105,114,101,95) == 1 && eq8(s, 208, 110,111,102,105,108,116,101,114) == 1) ? 9 : // require_nofilter
  (kl == 5 && eq5(s, 200, 99,97,99,104,101) == 1) ? 10 :                                                                    // cache
  (kl == 10 && eq10(s, 200, 99,97,99,104,101,95,115,105,122,101) == 1) ? 11 :                                               // cache_size
  (kl == 9 && eq9(s, 200, 108,111,103,95,108,101,118,101,108) == 1) ? 12 :                                                  // log_level
  0;

// 1..4 allowlisted singleton TOML [sections] in s[200..]
fn match_sec(s: ints, kl: int) -> int =
  (kl == 9 && eq9(s, 200, 113,117,101,114,121,95,108,111,103) == 1) ? 1 :   // query_log
  (kl == 6 && eq6(s, 200, 110,120,95,108,111,103) == 1) ? 2 :               // nx_log
  (kl == 9 && eq9(s, 200, 108,111,99,97,108,95,100,111,104) == 1) ? 3 :     // local_doh
  (kl == 7 && eq7(s, 200, 115,111,117,114,99,101,115) == 1) ? 4 :           // sources
  0;

fn key_bit(kid: int) -> int =
  (kid == 1) ? 1 : (kid == 2) ? 2 : (kid == 3) ? 4 : (kid == 4) ? 8 :
  (kid == 5) ? 16 : (kid == 6) ? 32 : (kid == 7) ? 64 : (kid == 8) ? 128 :
  (kid == 9) ? 256 : (kid == 10) ? 512 : (kid == 11) ? 1024 : (kid == 12) ? 2048 : 0;

fn sec_bit(sid: int) -> int =
  (sid == 1) ? 1 : (sid == 2) ? 2 : (sid == 3) ? 4 : (sid == 4) ? 8 : 0;

// State slots:
// s[100]: err (0=ok, 1=err)
// s[101]: line_state
//   0=lead_space, 1=key, 2=after_key_sp, 3=after_eq_sp, 4=in_val, 5=comment,
//   6=in_sec, 7=after_sec
// s[102]: tok_len
// s[103]: prev_cr
// s[104]: key_mask (bits 0..11)
// s[105]: sec_mask (bits 0..3)
// s[106]: item_count
// s[200..231]: current token bytes
// s[512..]: test input bytes

fn set_err(s: ints) -> ints = wr(s, 100, 1);

fn reset_line(s: ints) -> ints =
  let s1 = wr(s, 101, 0) in
  wr(s1, 102, 0);

fn on_key_eq(s: ints) -> ints =
  let kl = rd(s, 102) in
  let kid = match_key(s, kl) in
  (kid == 0) ? set_err(s) :
  (let kb = key_bit(kid) in
   let mask = rd(s, 104) in
   (kb > 0 && bit_is_set(mask, kb) == 1) ? set_err(s) :
   (let s1 = wr(s, 104, mask + kb) in
    wr(s1, 101, 3)));

fn on_sec_close(s: ints) -> ints =
  let kl = rd(s, 102) in
  let sid = match_sec(s, kl) in
  (sid == 0) ? set_err(s) :
  (let sb = sec_bit(sid) in
   let mask = rd(s, 105) in
   (sb > 0 && bit_is_set(mask, sb) == 1) ? set_err(s) :
   (let ic = rd(s, 106) in
    let s1 = wr(s, 105, mask + sb) in
    let s2 = wr(s1, 106, ic + 1) in
    wr(s2, 101, 7)));

fn on_eol(s: ints) -> ints =
  let st = rd(s, 101) in
  (st == 1 || st == 2 || st == 3 || st == 6) ? set_err(s) :
  (st == 4) ?
    (let ic = rd(s, 106) in
     let s1 = wr(s, 106, ic + 1) in
     reset_line(s1)) :
  reset_line(s);

fn step_char(s: ints, c: int) -> ints =
  let st = rd(s, 101) in
  let tl = rd(s, 102) in
  (st == 5) ? s :
  (st == 0) ?
    ((c == 32) ? s :
     (c == 35) ? wr(s, 101, 5) :
     (c == 91) ?
       (let s1 = wr(s, 102, 0) in
        wr(s1, 101, 6)) :
     (is_ident_ch(c) == 1) ?
       (let s1 = wr(s, 200, c) in
        let s2 = wr(s1, 102, 1) in
        wr(s2, 101, 1)) :
     set_err(s)) :
  (st == 1) ?
    ((c == 61) ? on_key_eq(s) :
     (c == 32) ? wr(s, 101, 2) :
     (is_ident_ch(c) == 1 && tl < 24) ?
       (let s1 = wr(s, 200 + tl, c) in
        wr(s1, 102, tl + 1)) :
     set_err(s)) :
  (st == 2) ?
    ((c == 32) ? s :
     (c == 61) ? on_key_eq(s) :
     set_err(s)) :
  (st == 3) ?
    ((c == 32) ? s :
     (c == 35) ? set_err(s) :
     wr(s, 101, 4)) :
  (st == 4) ?
    ((c == 35) ?
       (let ic = rd(s, 106) in
        let s1 = wr(s, 106, ic + 1) in
        wr(s1, 101, 5)) : s) :
  (st == 6) ?
    ((c == 93) ? on_sec_close(s) :
     (is_ident_ch(c) == 1 && tl < 24) ?
       (let s1 = wr(s, 200 + tl, c) in
        wr(s1, 102, tl + 1)) :
     set_err(s)) :
  (st == 7) ?
    ((c == 32) ? s :
     (c == 35) ? wr(s, 101, 5) :
     set_err(s)) :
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
  let s7 = wr(s6, 106, 0) in
  let s8 = iterate(step_byte, n, s7, 0) in
  let pcr = rd(s8, 103) in
  (pcr == 1) ? set_err(s8) : on_eol(s8);

fn is_valid(s: ints) -> int =
  let err = rd(s, 100) in
  let ic = rd(s, 106) in
  (err == 0 && ic > 0) ? 1 : 0;

fn run_tc(s: ints, tc: int, n: int, want: int) -> ints =
  let s1 = validate(s, n) in
  let got = is_valid(s1) in
  let ok = (got == want) ? 1 : 0 in
  wr(s1, 16 + tc, ok);

fn b1(s: ints, o: int, c0: int) -> ints = wr(s, 512 + o, c0);
fn b2(s: ints, o: int, c0: int, c1: int) -> ints = b1(b1(s, o, c0), o+1, c1);
fn b3(s: ints, o: int, c0: int, c1: int, c2: int) -> ints = b1(b2(s, o, c0, c1), o+2, c2);
fn b4(s: ints, o: int, c0: int, c1: int, c2: int, c3: int) -> ints = b2(b2(s, o, c0, c1), o+2, c2, c3);
fn b5(s: ints, o: int, c0: int, c1: int, c2: int, c3: int, c4: int) -> ints = b1(b4(s, o, c0, c1, c2, c3), o+4, c4);
fn b6(s: ints, o: int, c0: int, c1: int, c2: int, c3: int, c4: int, c5: int) -> ints = b2(b4(s, o, c0, c1, c2, c3), o+4, c4, c5);
fn b7(s: ints, o: int, c0: int, c1: int, c2: int, c3: int, c4: int, c5: int, c6: int) -> ints = b1(b6(s, o, c0, c1, c2, c3, c4, c5), o+6, c6);
fn b8(s: ints, o: int, c0: int, c1: int, c2: int, c3: int, c4: int, c5: int, c6: int, c7: int) -> ints = b4(b4(s, o, c0, c1, c2, c3), o+4, c4, c5, c6, c7);

// Common key-value emitters
fn put_la(s: ints, o: int) -> ints = b4(b8(b8(s, o, 108,105,115,116,101,110,95,97), o+8, 100,100,114,101,115,115,101,115), o+16, 32,61,32,49); // "listen_addresses = 1" (20)
fn put_mc(s: ints, o: int) -> ints = b7(b8(s, o, 109,97,120,95,99,108,105,101), o+8, 110,116,115,32,61,32,53); // "max_clients = 5" (15)
fn put_v4(s: ints, o: int) -> ints = b8(b8(s, o, 105,112,118,52,95,115,101,114), o+8, 118,101,114,115,61,116,114,117); // "ipv4_servers=tru" (16)
fn put_v6(s: ints, o: int) -> ints = b8(b8(s, o, 105,112,118,54,95,115,101,114), o+8, 118,101,114,115,61,116,114,117); // "ipv6_servers=tru" (16)
fn put_dc(s: ints, o: int) -> ints = b4(b8(b8(s, o, 100,110,115,99,114,121,112,116), o+8, 95,115,101,114,118,101,114,115), o+16, 32,61,32,49); // "dnscrypt_servers = 1" (20)
fn put_dh(s: ints, o: int) -> ints = b7(b8(s, o, 100,111,104,95,115,101,114,118), o+8, 101,114,115,32,61,32,49); // "doh_servers = 1" (15)
fn put_ds(s: ints, o: int) -> ints = b8(b8(s, o, 114,101,113,117,105,114,101,95), o+8, 100,110,115,115,101,99,61,49); // "require_dnssec=1" (16)
fn put_nl(s: ints, o: int) -> ints = b7(b8(s, o, 114,101,113,117,105,114,101,95), o+8, 110,111,108,111,103,61,49); // "require_nolog=1" (15)
fn put_nf(s: ints, o: int) -> ints = b2(b8(b8(s, o, 114,101,113,117,105,114,101,95), o+8, 110,111,102,105,108,116,101,114), o+16, 61,49); // "require_nofilter=1" (18)
fn put_ca(s: ints, o: int) -> ints = b7(s, o, 99,97,99,104,101,61,49); // "cache=1" (7)
fn put_cs(s: ints, o: int) -> ints = b4(b8(s, o, 99,97,99,104,101,95,115,105), o+8, 122,101,61,57); // "cache_size=9" (12)
fn put_ll(s: ints, o: int) -> ints = b3(b8(s, o, 108,111,103,95,108,101,118,101), o+8, 108,61,50); // "log_level=2" (11)

fn put_qlog(s: ints, o: int) -> ints = b3(b8(s, o, 91,113,117,101,114,121,95,108), o+8, 111,103,93); // "[query_log]" (11)
fn put_nlog(s: ints, o: int) -> ints = b8(s, o, 91,110,120,95,108,111,103,93); // "[nx_log]" (8)
fn put_ldoh(s: ints, o: int) -> ints = b3(b8(s, o, 91,108,111,99,97,108,95,100), o+8, 111,104,93); // "[local_doh]" (11)
fn put_srcs(s: ints, o: int) -> ints = b1(b8(s, o, 91,115,111,117,114,99,101,115), o+8, 93); // "[sources]" (9)

fn run_b1(a: ints) -> ints =
  let s0 = run_tc(put_la(a, 0), 0, 20, 1) in
  let s1 = run_tc(put_mc(s0, 0), 1, 15, 1) in
  let s2 = run_tc(put_v4(s1, 0), 2, 16, 1) in
  let s3 = run_tc(put_v6(s2, 0), 3, 16, 1) in
  let s4 = run_tc(put_dc(s3, 0), 4, 20, 1) in
  let s5 = run_tc(put_dh(s4, 0), 5, 15, 1) in
  let s6 = run_tc(put_ds(s5, 0), 6, 16, 1) in
  let s7 = run_tc(put_nl(s6, 0), 7, 15, 1) in
  let s8 = run_tc(put_nf(s7, 0), 8, 18, 1) in
  let s9 = run_tc(put_ca(s8, 0), 9, 7, 1) in
  let s10 = run_tc(put_cs(s9, 0), 10, 12, 1) in
  let s11 = run_tc(put_ll(s10, 0), 11, 11, 1) in
  let s12 = run_tc(put_qlog(s11, 0), 12, 11, 1) in
  let s13 = run_tc(put_nlog(s12, 0), 13, 8, 1) in
  let s14 = run_tc(put_ldoh(s13, 0), 14, 11, 1) in
  run_tc(put_srcs(s14, 0), 15, 9, 1);

fn run_b2(a: ints) -> ints =
  // T16: CRLF "cache=1\r\n" (9)
  let s0 = run_tc(b2(put_ca(a, 0), 7, 13, 10), 16, 9, 1) in
  // T17: comment before key "# c\ncache=1" (11)
  let s1 = run_tc(put_ca(b4(s0, 0, 35,32,99,10), 4), 17, 11, 1) in
  // T18: inline comment "cache=1 # ok" (12)
  let s2 = run_tc(b5(put_ca(s1, 0), 7, 32,35,32,111,107), 18, 12, 1) in
  // T19: leading spaces "  cache=1" (9)
  let s3 = run_tc(put_ca(b2(s2, 0, 32,32), 2), 19, 9, 1) in
  // T20: multi-key "cache=1\ncache_size=9" (20)
  let s4 = run_tc(put_cs(b1(put_ca(s3, 0), 7, 10), 8), 20, 20, 1) in
  // T21: section + key "[query_log]\nlog_level=2" (23)
  let s5 = run_tc(put_ll(b1(put_qlog(s4, 0), 11, 10), 12), 21, 23, 1) in
  // T22: empty -> FAIL
  let s6 = run_tc(s5, 22, 0, 0) in
  // T23: comment-only "# x\n" -> FAIL
  let s7 = run_tc(b4(s6, 0, 35,32,120,10), 23, 4, 0) in
  // T24..T29: duplicate keys 1..6 -> FAIL
  let s8 = run_tc(put_la(b1(put_la(s7, 0), 20, 10), 21), 24, 41, 0) in
  let s9 = run_tc(put_mc(b1(put_mc(s8, 0), 15, 10), 16), 25, 31, 0) in
  let s10 = run_tc(put_v4(b1(put_v4(s9, 0), 16, 10), 17), 26, 33, 0) in
  let s11 = run_tc(put_v6(b1(put_v6(s10, 0), 16, 10), 17), 27, 33, 0) in
  let s12 = run_tc(put_dc(b1(put_dc(s11, 0), 20, 10), 21), 28, 41, 0) in
  run_tc(put_dh(b1(put_dh(s12, 0), 15, 10), 16), 29, 31, 0);

fn run_b3(a: ints) -> ints =
  // T30..T35: duplicate keys 7..12 -> FAIL
  let s0 = run_tc(put_ds(b1(put_ds(a, 0), 16, 10), 17), 30, 33, 0) in
  let s1 = run_tc(put_nl(b1(put_nl(s0, 0), 15, 10), 16), 31, 31, 0) in
  let s2 = run_tc(put_nf(b1(put_nf(s1, 0), 18, 10), 19), 32, 37, 0) in
  let s3 = run_tc(put_ca(b1(put_ca(s2, 0), 7, 10), 8), 33, 15, 0) in
  let s4 = run_tc(put_cs(b1(put_cs(s3, 0), 12, 10), 13), 34, 25, 0) in
  let s5 = run_tc(put_ll(b1(put_ll(s4, 0), 11, 10), 12), 35, 23, 0) in
  // T36: duplicate section [query_log] -> FAIL
  let s6 = run_tc(put_qlog(b1(put_qlog(s5, 0), 11, 10), 12), 36, 23, 0) in
  // T37: unknown key "bogus=1" -> FAIL
  let s7 = run_tc(b7(s6, 0, 98,111,103,117,115,61,49), 37, 7, 0) in
  // T38: unknown section "[bogus]" -> FAIL
  let s8 = run_tc(b7(s7, 0, 91,98,111,103,117,115,93), 38, 7, 0) in
  // T39: missing '=' "cache" -> FAIL
  let s9 = run_tc(b5(s8, 0, 99,97,99,104,101), 39, 5, 0) in
  // T40: missing value "cache=" -> FAIL
  let s10 = run_tc(b6(s9, 0, 99,97,99,104,101,61), 40, 6, 0) in
  // T41: unclosed '[' "[sources" -> FAIL
  let s11 = run_tc(b8(s10, 0, 91,115,111,117,114,99,101,115), 41, 8, 0) in
  // T42: tab byte "cache\t=1" -> FAIL
  let s12 = run_tc(b8(s11, 0, 99,97,99,104,101,9,61,49), 42, 8, 0) in
  // T43: bare CR "cache=1\r" -> FAIL
  run_tc(b1(put_ca(s12, 0), 7, 13), 43, 8, 0);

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
  // MAGIC = 0x444e4350 = 1145980240 ("DNCP")
  let s6 = wr(s5, 0, 1145980240) in
  let s7 = wr(s6, 1, pass_cnt) in
  let s8 = wr(s7, 2, fail_cnt) in
  let s9 = wr(s8, 3, 44) in
  wr(s9, 4, all_ok);
