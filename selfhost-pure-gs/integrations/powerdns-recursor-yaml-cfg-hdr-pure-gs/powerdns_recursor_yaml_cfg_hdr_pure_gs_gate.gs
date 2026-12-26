// powerdns_recursor_yaml_cfg_hdr_pure_gs_gate.gs
// Pure-GS zero-libc ELF64 PowerDNS Recursor v5 recursor.yml YAML config validator.
// 12 allowlisted top-level keys, # comments, LF/CRLF, duplicate top-level key
// rejection, tab/control-byte rejection. Single flat iterate, linear s:ints.

fn rd(s: ints, i: int) -> int = ints_get(s, i, 0);
fn wr(s: ints, i: int, v: int) -> ints = ints_set(s, i, v);

fn is_bad_ctrl(c: int) -> int =
  ((c < 32 && c != 10 && c != 13) || c == 127) ? 1 : 0; // rejects TAB (9) too
fn is_top_key_ch(c: int) -> int =
  ((c >= 97 && c <= 122) || c == 95) ? 1 : 0;
fn is_sub_key_ch(c: int) -> int =
  ((c >= 97 && c <= 122) || (c >= 65 && c <= 90) || (c >= 48 && c <= 57) || c == 95 || c == 45) ? 1 : 0;

// Power-of-two bit test without % or bit-31 shifts
fn pow2(k: int) -> int =
  (k == 0) ? 1 : (k == 1) ? 2 : (k == 2) ? 4 : (k == 3) ? 8 :
  (k == 4) ? 16 : (k == 5) ? 32 : (k == 6) ? 64 : (k == 7) ? 128 :
  (k == 8) ? 256 : (k == 9) ? 512 : (k == 10) ? 1024 : (k == 11) ? 2048 : 0;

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
fn eq10(s: ints, b: int, c0: int, c1: int, c2: int, c3: int, c4: int, c5: int, c6: int, c7: int, c8: int, c9: int) -> int =
  (eq8(s, b, c0, c1, c2, c3, c4, c5, c6, c7) == 1 && eq2(s, b+8, c8, c9) == 1) ? 1 : 0;

// 12 allowlisted PowerDNS Recursor v5 recursor.yml top-level keys in s[200..]
fn match_top_key(s: ints, kl: int) -> int =
  (kl == 8 && eq8(s, 200, 105,110,99,111,109,105,110,103) == 1) ? 1 :                                     // incoming
  (kl == 8 && eq8(s, 200, 111,117,116,103,111,105,110,103) == 1) ? 2 :                                     // outgoing
  (kl == 8 && eq8(s, 200, 114,101,99,117,114,115,111,114) == 1) ? 3 :                                      // recursor
  (kl == 6 && eq6(s, 200, 100,110,115,115,101,99) == 1) ? 4 :                                              // dnssec
  (kl == 3 && eq3(s, 200, 101,99,115) == 1) ? 5 :                                                          // ecs
  (kl == 7 && eq7(s, 200, 108,111,103,103,105,110,103) == 1) ? 6 :                                         // logging
  (kl == 11 && eq6(s, 200, 114,101,99,111,114,100) == 1 && eq5(s, 206, 99,97,99,104,101) == 1) ? 7 :       // recordcache
  (kl == 11 && eq6(s, 200, 112,97,99,107,101,116) == 1 && eq5(s, 206, 99,97,99,104,101) == 1) ? 8 :        // packetcache
  (kl == 10 && eq10(s, 200, 119,101,98,115,101,114,118,105,99,101) == 1) ? 9 :                             // webservice
  (kl == 4 && eq4(s, 200, 115,110,109,112) == 1) ? 10 :                                                    // snmp
  (kl == 13 && eq5(s, 200, 121,97,109,108,95) == 1 && eq8(s, 205, 115,101,116,116,105,110,103,115) == 1) ? 11 : // yaml_settings
  (kl == 6 && eq6(s, 200, 99,97,114,98,111,110) == 1) ? 12 :                                               // carbon
  0;

// State slots:
// s[100]: err (0=ok, 1=err)
// s[101]: total_len
// s[102]: top_key_mask (bits 0..11)
// s[103]: saw_any_top (0/1)
// s[104]: saw_cr (0/1)
// s[105]: content_lines
// s[106]: lstate (0=bol/indent, 1=top_key, 2=blk_val, 5=sub_key, 6=ok_rest, 9=comment)
// s[107]: indent
// s[108]: kl (top key len)
// s[110]: bs (blk val phase: 0=ws, 1=after '[', 2=after '{', 3=done, 4=comment)

fn set_err(s: ints) -> ints = wr(s, 100, 1);

fn reset_line(s: ints) -> ints =
  let s1 = wr(s, 106, 0) in
  let s2 = wr(s1, 107, 0) in
  let s3 = wr(s2, 108, 0) in
  wr(s3, 110, 0);

fn finish_line(s: ints) -> ints =
  let ls = rd(s, 106) in
  (ls == 1 || ls == 5) ? set_err(s) :
  (ls == 2 && (rd(s, 110) == 1 || rd(s, 110) == 2)) ? set_err(s) :
  reset_line(s);

fn inc_content(s: ints) -> ints =
  let cl = rd(s, 105) in
  wr(s, 105, cl + 1);

fn top_key_done(s: ints) -> ints =
  let kl = rd(s, 108) in
  let kid = match_top_key(s, kl) in
  (kid == 0) ? set_err(s) :
  (let bit = pow2(kid - 1) in
   let mask = rd(s, 102) in
   (bit_is_set(mask, bit) == 1) ? set_err(s) :
   (let s1 = wr(s, 102, mask + bit) in
    let s2 = wr(s1, 103, 1) in
    let s3 = wr(s2, 110, 0) in
    wr(s3, 106, 2)));

fn push_top_ch(s: ints, c: int) -> ints =
  let kl = rd(s, 108) in
  (kl >= 24) ? set_err(s) :
  (let s1 = wr(s, 200 + kl, c) in
   wr(s1, 108, kl + 1));

fn st_bol(s: ints, c: int) -> ints =
  let ind = rd(s, 107) in
  (c == 32) ? wr(s, 107, ind + 1) :
  (c == 35) ? wr(s, 106, 9) :
  (ind == 0) ? (
    (is_top_key_ch(c) == 1) ? (
      let s1 = inc_content(s) in
      let s2 = wr(s1, 106, 1) in
      let s3 = wr(s2, 200, c) in
      wr(s3, 108, 1)
    ) : set_err(s)
  ) : (
    (rd(s, 103) == 0) ? set_err(s) :
    (c == 45) ? (let s1 = inc_content(s) in wr(s1, 106, 6)) :
    (is_sub_key_ch(c) == 1) ? (let s1 = inc_content(s) in wr(s1, 106, 5)) :
    set_err(s)
  );

fn st_top_key(s: ints, c: int) -> ints =
  (c == 58) ? top_key_done(s) :
  (is_top_key_ch(c) == 1) ? push_top_ch(s, c) :
  set_err(s);

fn st_blk_val(s: ints, c: int) -> ints =
  let bs = rd(s, 110) in
  (bs == 4) ? s :
  (bs == 0) ? (
    (c == 32) ? s :
    (c == 35) ? wr(s, 110, 4) :
    (c == 91) ? wr(s, 110, 1) :
    (c == 123) ? wr(s, 110, 2) :
    set_err(s)
  ) :
  (bs == 1) ? ((c == 93) ? wr(s, 110, 3) : set_err(s)) :
  (bs == 2) ? ((c == 125) ? wr(s, 110, 3) : set_err(s)) :
  (
    (c == 32) ? s :
    (c == 35) ? wr(s, 110, 4) :
    set_err(s)
  );

fn st_sub_key(s: ints, c: int) -> ints =
  (c == 58) ? wr(s, 106, 6) :
  (is_sub_key_ch(c) == 1) ? s :
  set_err(s);

fn step_byte(s: ints, i: int, u: int) -> ints =
  let n = rd(s, 101) in
  let err = rd(s, 100) in
  (err != 0 || i >= n) ? s :
  (let c = rd(s, 2000 + i) in
   let prev_cr = rd(s, 104) in
   (prev_cr == 1 && c != 10) ? set_err(s) :
   (is_bad_ctrl(c) == 1) ? set_err(s) :
   (c == 13) ? wr(s, 104, 1) :
   (c == 10) ? (let s1 = wr(s, 104, 0) in finish_line(s1)) :
   (let ls = rd(s, 106) in
    (ls == 0) ? st_bol(s, c) :
    (ls == 1) ? st_top_key(s, c) :
    (ls == 2) ? st_blk_val(s, c) :
    (ls == 5) ? st_sub_key(s, c) :
    s));

fn validate_buf(s: ints, n: int) -> ints =
  (n <= 0) ? set_err(s) :
  (let s0 = wr(s, 100, 0) in
   let s1 = wr(s0, 101, n) in
   let s2 = wr(s1, 102, 0) in
   let s3 = wr(s2, 103, 0) in
   let s4 = wr(s3, 104, 0) in
   let s5 = wr(s4, 105, 0) in
   let s6 = reset_line(s5) in
   let s7 = iterate(step_byte, n, s6, 0) in
   (rd(s7, 100) != 0) ? s7 :
   (rd(s7, 104) == 1) ? set_err(s7) :
   (let s8 = finish_line(s7) in
    (rd(s8, 100) != 0) ? s8 :
    (rd(s8, 105) == 0) ? set_err(s8) : s8));

fn run_tc(s: ints, id: int, n: int, expect_ok: int) -> ints =
  let s1 = validate_buf(s, n) in
  let got_ok = (rd(s1, 100) == 0) ? 1 : 0 in
  let pass = (got_ok == expect_ok) ? 1 : 0 in
  wr(s1, 16 + id, pass);

// Byte writers into s[2000..]
fn b1(s: ints, p: int, c0: int) -> ints = wr(s, 2000 + p, c0);
fn b2(s: ints, p: int, c0: int, c1: int) -> ints = b1(b1(s, p, c0), p+1, c1);
fn b3(s: ints, p: int, c0: int, c1: int, c2: int) -> ints = b1(b2(s, p, c0, c1), p+2, c2);
fn b4(s: ints, p: int, c0: int, c1: int, c2: int, c3: int) -> ints =
  b2(b2(s, p, c0, c1), p+2, c2, c3);
fn b5(s: ints, p: int, c0: int, c1: int, c2: int, c3: int, c4: int) -> ints =
  b1(b4(s, p, c0, c1, c2, c3), p+4, c4);
fn b6(s: ints, p: int, c0: int, c1: int, c2: int, c3: int, c4: int, c5: int) -> ints =
  b2(b4(s, p, c0, c1, c2, c3), p+4, c4, c5);
fn b7(s: ints, p: int, c0: int, c1: int, c2: int, c3: int, c4: int, c5: int, c6: int) -> ints =
  b1(b6(s, p, c0, c1, c2, c3, c4, c5), p+6, c6);
fn b8(s: ints, p: int, c0: int, c1: int, c2: int, c3: int, c4: int, c5: int, c6: int, c7: int) -> ints =
  b4(b4(s, p, c0, c1, c2, c3), p+4, c4, c5, c6, c7);

// Top-level key writers (including trailing ':')
fn pk_in(s: ints, p: int) -> ints = b1(b8(s, p, 105,110,99,111,109,105,110,103), p+8, 58); // 9
fn pk_out(s: ints, p: int) -> ints = b1(b8(s, p, 111,117,116,103,111,105,110,103), p+8, 58); // 9
fn pk_rec(s: ints, p: int) -> ints = b1(b8(s, p, 114,101,99,117,114,115,111,114), p+8, 58); // 9
fn pk_dnssec(s: ints, p: int) -> ints = b7(s, p, 100,110,115,115,101,99,58); // 7
fn pk_ecs(s: ints, p: int) -> ints = b4(s, p, 101,99,115,58); // 4
fn pk_log(s: ints, p: int) -> ints = b8(s, p, 108,111,103,103,105,110,103,58); // 8
fn pk_rc(s: ints, p: int) -> ints = b6(b6(s, p, 114,101,99,111,114,100), p+6, 99,97,99,104,101,58); // 12
fn pk_pc(s: ints, p: int) -> ints = b6(b6(s, p, 112,97,99,107,101,116), p+6, 99,97,99,104,101,58); // 12
fn pk_ws(s: ints, p: int) -> ints = b5(b6(s, p, 119,101,98,115,101,114), p+6, 118,105,99,101,58); // 11
fn pk_snmp(s: ints, p: int) -> ints = b5(s, p, 115,110,109,112,58); // 5
fn pk_ys(s: ints, p: int) -> ints = b6(b8(s, p, 121,97,109,108,95,115,101,116), p+8, 116,105,110,103,115,58); // 14
fn pk_carb(s: ints, p: int) -> ints = b7(s, p, 99,97,114,98,111,110,58); // 7

// Batch 1: T0..T15 (all 12 allowlisted keys valid + nested child lines + CRLF)
fn run_b1(s: ints) -> ints =
  let s1 = run_tc(pk_in(s, 0), 0, 9, 1) in
  let s2 = run_tc(pk_out(s1, 0), 1, 9, 1) in
  let s3 = run_tc(pk_rec(s2, 0), 2, 9, 1) in
  let s4 = run_tc(pk_dnssec(s3, 0), 3, 7, 1) in
  let s5 = run_tc(pk_ecs(s4, 0), 4, 4, 1) in
  let s6 = run_tc(pk_log(s5, 0), 5, 8, 1) in
  let s7 = run_tc(pk_rc(s6, 0), 6, 12, 1) in
  let s8 = run_tc(pk_pc(s7, 0), 7, 12, 1) in
  let s9 = run_tc(pk_ws(s8, 0), 8, 11, 1) in
  let s10 = run_tc(pk_snmp(s9, 0), 9, 5, 1) in
  let s11 = run_tc(pk_ys(s10, 0), 10, 14, 1) in
  let s12 = run_tc(pk_carb(s11, 0), 11, 7, 1) in
  // T12: incoming:\n  port: 53
  let t12a = b1(pk_in(s12, 0), 9, 10) in
  let s13 = run_tc(b8(t12a, 10, 32,32,112,111,114,116,58,53), 12, 18, 1) in
  // T13: incoming:\n  - 127.0.0.1
  let s14 = run_tc(b5(b1(pk_in(s13, 0), 9, 10), 10, 32,32,45,32,49), 13, 15, 1) in
  // T14: CRLF ecs:\r\n  enabled: true\r\n
  let t14a = b2(pk_ecs(s14, 0), 4, 13,10) in
  let s15 = run_tc(b7(t14a, 6, 32,32,97,58,49,13,10), 14, 13, 1) in
  // T15: snmp: {}
  run_tc(b3(pk_snmp(s15, 0), 5, 32,123,125), 15, 8, 1);

// Batch 2: T16..T29 (comments, inline [], blank lines, all 12 keys, first negatives)
fn run_b2(s: ints) -> ints =
  // T16: carbon: []
  let s1 = run_tc(b3(pk_carb(s, 0), 7, 32,91,93), 16, 10, 1) in
  // T17: # c\necs:\n
  let s2 = run_tc(b1(pk_ecs(b4(s1, 0, 35,32,99,10), 4), 8, 10), 17, 9, 1) in
  // T18: snmp: # ok
  let s3 = run_tc(b5(pk_snmp(s2, 0), 5, 32,35,32,111,107), 18, 10, 1) in
  // T19: carbon: {} # map
  let s4 = run_tc(b6(pk_carb(s3, 0), 7, 32,123,125,32,35,99), 19, 13, 1) in
  // T20: blank line + ecs:
  let s5 = run_tc(b1(pk_ecs(b2(s4, 0, 10,10), 2), 6, 10), 20, 7, 1) in
  // T21: CRLF blank line + dnssec:\r\n
  let s6 = run_tc(b2(pk_dnssec(b2(s5, 0, 13,10), 2), 9, 13,10), 21, 11, 1) in
  // T22: indented comment under ecs:
  let t22a = b6(b1(pk_ecs(s6, 0), 4, 10), 5, 32,32,35,32,99,10) in
  let s7 = run_tc(b6(t22a, 11, 32,32,97,58,32,49), 22, 17, 1) in
  // T23: child key with hyphen/upper/digit under logging:
  let s8 = run_tc(b8(b1(pk_log(s7, 0), 8, 10), 9, 32,32,65,98,45,49,58,50), 23, 17, 1) in
  // T24: multiple top-level keys
  let t24a = b1(pk_in(s8, 0), 9, 10) in
  let t24b = b1(pk_out(t24a, 10), 19, 10) in
  let s9 = run_tc(pk_rec(t24b, 20), 24, 29, 1) in
  // T25: all 12 top-level keys in one file (sum len + 11 newlines = 117)
  let p0 = b1(pk_in(s9, 0), 9, 10) in
  let p1 = b1(pk_out(p0, 10), 19, 10) in
  let p2 = b1(pk_rec(p1, 20), 29, 10) in
  let p3 = b1(pk_dnssec(p2, 30), 37, 10) in
  let p4 = b1(pk_ecs(p3, 38), 42, 10) in
  let p5 = b1(pk_log(p4, 43), 51, 10) in
  let p6 = b1(pk_rc(p5, 52), 64, 10) in
  let p7 = b1(pk_pc(p6, 65), 77, 10) in
  let p8 = b1(pk_ws(p7, 78), 89, 10) in
  let p9 = b1(pk_snmp(p8, 90), 95, 10) in
  let p10 = b1(pk_ys(p9, 96), 110, 10) in
  let s10 = run_tc(pk_carb(p10, 111), 25, 118, 1) in
  // T26: comment-only -> FAIL
  let s11 = run_tc(b3(s10, 0, 35,32,99), 26, 3, 0) in
  // T27: whitespace-only -> FAIL
  let s12 = run_tc(b3(s11, 0, 32,32,10), 27, 3, 0) in
  // T28: unknown top-level key foo: -> FAIL
  let s13 = run_tc(b4(s12, 0, 102,111,111,58), 28, 4, 0) in
  // T29: duplicate top-level key ecs:\necs: -> FAIL
  run_tc(pk_ecs(b1(pk_ecs(s13, 0), 4, 10), 5), 29, 9, 0);

// Batch 3: T30..T43 (all negative rejections)
fn run_b3(s: ints) -> ints =
  // T30: duplicate top-level key incoming:\nsnmp:\nincoming: -> FAIL
  let t30a = b1(pk_snmp(b1(pk_in(s, 0), 9, 10), 10), 15, 10) in
  let s1 = run_tc(pk_in(t30a, 16), 30, 25, 0) in
  // T31: missing ':' "ecs" -> FAIL
  let s2 = run_tc(b3(s1, 0, 101,99,115), 31, 3, 0) in
  // T32: orphaned indent before top-level key "  a: 1" -> FAIL
  let s3 = run_tc(b6(s2, 0, 32,32,97,58,32,49), 32, 6, 0) in
  // T33: tab indent under ecs: "\ta: 1" -> FAIL
  let s4 = run_tc(b5(b1(pk_ecs(s3, 0), 4, 10), 5, 9,97,58,32,49), 33, 10, 0) in
  // T34: inline tab "ecs:\t" -> FAIL
  let s5 = run_tc(b1(pk_ecs(s4, 0), 4, 9), 34, 5, 0) in
  // T35: bare CR "ecs:\r" -> FAIL
  let s6 = run_tc(b1(pk_ecs(s5, 0), 4, 13), 35, 5, 0) in
  // T36: control byte NUL in comment "#\x00" -> FAIL
  let s7 = run_tc(b2(s6, 0, 35,0), 36, 2, 0) in
  // T37: control byte DEL "\x7f" -> FAIL
  let s8 = run_tc(b1(s7, 0, 127), 37, 1, 0) in
  // T38: unclosed '[' "carbon: [" -> FAIL
  let s9 = run_tc(b2(pk_carb(s8, 0), 7, 32,91), 38, 9, 0) in
  // T39: unclosed '{' "snmp: {" -> FAIL
  let s10 = run_tc(b2(pk_snmp(s9, 0), 5, 32,123), 39, 7, 0) in
  // T40: inline scalar on block key "ecs: foo" -> FAIL
  let s11 = run_tc(b4(pk_ecs(s10, 0), 4, 32,102,111,111), 40, 8, 0) in
  // T41: child key missing ':' "ecs:\n  foo" -> FAIL
  let s12 = run_tc(b5(b1(pk_ecs(s11, 0), 4, 10), 5, 32,32,102,111,111), 41, 10, 0) in
  // T42: trailing garbage after {} "snmp: {}x" -> FAIL
  let s13 = run_tc(b4(pk_snmp(s12, 0), 5, 32,123,125,120), 42, 9, 0) in
  // T43: empty input (n=0) -> FAIL
  run_tc(s13, 43, 0, 0);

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
  // MAGIC = 0x50445259 = 1346654809 ("PDRY")
  let s6 = wr(s5, 0, 1346654809) in
  let s7 = wr(s6, 1, pass_cnt) in
  let s8 = wr(s7, 2, fail_cnt) in
  let s9 = wr(s8, 3, 44) in
  wr(s9, 4, all_ok);
