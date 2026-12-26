// pihole_toml_cfg_hdr_pure_gs_gate.gs
// Pure-GS zero-libc ELF64 Pi-hole v6 pihole.toml configuration validator.
// 9 allowlisted sections ([dns],[dhcp],[ntp],[resolver],[database],[webserver],
// [files],[misc],[debug]), # comments, LF/CRLF, duplicate section rejection,
// control-byte/tab rejection. Single flat iterate, linear s:ints.

fn rd(s: ints, i: int) -> int = ints_get(s, i, 0);
fn wr(s: ints, i: int, v: int) -> ints = ints_set(s, i, v);

fn is_bad_ctrl(c: int) -> int =
  ((c < 32 && c != 10 && c != 13) || c == 127) ? 1 : 0; // rejects TAB (9) too
fn is_sec_ch(c: int) -> int = (c >= 97 && c <= 122) ? 1 : 0;
fn is_key_ch(c: int) -> int =
  ((c >= 97 && c <= 122) || (c >= 65 && c <= 90) || (c >= 48 && c <= 57) || c == 95 || c == 45) ? 1 : 0;

// Power-of-two bit test without % or bit-31 shifts
fn pow2(k: int) -> int =
  (k == 0) ? 1 : (k == 1) ? 2 : (k == 2) ? 4 : (k == 3) ? 8 :
  (k == 4) ? 16 : (k == 5) ? 32 : (k == 6) ? 64 : (k == 7) ? 128 :
  (k == 8) ? 256 : 0;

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
fn eq8(s: ints, b: int, c0: int, c1: int, c2: int, c3: int, c4: int, c5: int, c6: int, c7: int) -> int =
  (eq4(s, b, c0, c1, c2, c3) == 1 && eq4(s, b+4, c4, c5, c6, c7) == 1) ? 1 : 0;
fn eq9(s: ints, b: int, c0: int, c1: int, c2: int, c3: int, c4: int, c5: int, c6: int, c7: int, c8: int) -> int =
  (eq8(s, b, c0, c1, c2, c3, c4, c5, c6, c7) == 1 && rd(s, b+8) == c8) ? 1 : 0;

// 9 allowlisted Pi-hole v6 sections in s[200..]
fn match_sec(s: ints, sl: int) -> int =
  (sl == 3 && eq3(s, 200, 100,110,115) == 1) ? 1 :                                 // dns
  (sl == 4 && eq4(s, 200, 100,104,99,112) == 1) ? 2 :                              // dhcp
  (sl == 3 && eq3(s, 200, 110,116,112) == 1) ? 3 :                                 // ntp
  (sl == 8 && eq8(s, 200, 114,101,115,111,108,118,101,114) == 1) ? 4 :             // resolver
  (sl == 8 && eq8(s, 200, 100,97,116,97,98,97,115,101) == 1) ? 5 :                 // database
  (sl == 9 && eq9(s, 200, 119,101,98,115,101,114,118,101,114) == 1) ? 6 :          // webserver
  (sl == 5 && eq5(s, 200, 102,105,108,101,115) == 1) ? 7 :                         // files
  (sl == 4 && eq4(s, 200, 109,105,115,99) == 1) ? 8 :                              // misc
  (sl == 5 && eq5(s, 200, 100,101,98,117,103) == 1) ? 9 :                          // debug
  0;

// State slots:
// s[100]: err (0=ok, 1=err)
// s[101]: total_len
// s[102]: sec_mask (bits 0..8)
// s[103]: saw_sec (0/1)
// s[104]: saw_cr (0/1)
// s[105]: content_lines
// s[106]: lstate (0=bol, 1=in_sec_name, 2=after_sec_rbr, 3=in_kv_key, 4=wait_eq, 5=wait_val, 6=in_val, 9=comment)
// s[107]: sl (section name len)

fn set_err(s: ints) -> ints = wr(s, 100, 1);

fn reset_line(s: ints) -> ints =
  let s1 = wr(s, 106, 0) in
  wr(s1, 107, 0);

fn finish_line(s: ints) -> ints =
  let ls = rd(s, 106) in
  (ls == 1 || ls == 3 || ls == 4 || ls == 5) ? set_err(s) :
  reset_line(s);

fn inc_content(s: ints) -> ints =
  let cl = rd(s, 105) in
  wr(s, 105, cl + 1);

fn sec_done(s: ints) -> ints =
  let sl = rd(s, 107) in
  let sid = match_sec(s, sl) in
  (sid == 0) ? set_err(s) :
  (let bit = pow2(sid - 1) in
   let mask = rd(s, 102) in
   (bit_is_set(mask, bit) == 1) ? set_err(s) :
   (let s1 = wr(s, 102, mask + bit) in
    let s2 = wr(s1, 103, 1) in
    wr(s2, 106, 2)));

fn push_sec_ch(s: ints, c: int) -> ints =
  let sl = rd(s, 107) in
  (sl >= 16) ? set_err(s) :
  (let s1 = wr(s, 200 + sl, c) in
   wr(s1, 107, sl + 1));

fn st_bol(s: ints, c: int) -> ints =
  (c == 32) ? s :
  (c == 35) ? wr(s, 106, 9) :
  (c == 91) ? (
    let s1 = inc_content(s) in
    let s2 = wr(s1, 107, 0) in
    wr(s2, 106, 1)
  ) :
  (is_key_ch(c) == 1) ? (
    (rd(s, 103) == 0) ? set_err(s) :
    (let s1 = inc_content(s) in wr(s1, 106, 3))
  ) : set_err(s);

fn st_sec_name(s: ints, c: int) -> ints =
  (c == 93) ? sec_done(s) :
  (is_sec_ch(c) == 1) ? push_sec_ch(s, c) :
  set_err(s);

fn st_after_rbr(s: ints, c: int) -> ints =
  (c == 32) ? s :
  (c == 35) ? wr(s, 106, 9) :
  set_err(s);

fn st_kv_key(s: ints, c: int) -> ints =
  (c == 61) ? wr(s, 106, 5) :
  (c == 32) ? wr(s, 106, 4) :
  (is_key_ch(c) == 1) ? s :
  set_err(s);

fn st_wait_eq(s: ints, c: int) -> ints =
  (c == 32) ? s :
  (c == 61) ? wr(s, 106, 5) :
  set_err(s);

fn st_wait_val(s: ints, c: int) -> ints =
  (c == 32) ? s :
  (c == 35) ? set_err(s) :
  wr(s, 106, 6);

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
    (ls == 1) ? st_sec_name(s, c) :
    (ls == 2) ? st_after_rbr(s, c) :
    (ls == 3) ? st_kv_key(s, c) :
    (ls == 4) ? st_wait_eq(s, c) :
    (ls == 5) ? st_wait_val(s, c) :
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

// Section writers
fn ps_dns(s: ints, p: int) -> ints = b5(s, p, 91,100,110,115,93); // [dns] 5
fn ps_dhcp(s: ints, p: int) -> ints = b6(s, p, 91,100,104,99,112,93); // [dhcp] 6
fn ps_ntp(s: ints, p: int) -> ints = b5(s, p, 91,110,116,112,93); // [ntp] 5
fn ps_res(s: ints, p: int) -> ints = b5(b5(s, p, 91,114,101,115,111), p+5, 108,118,101,114,93); // [resolver] 10
fn ps_db(s: ints, p: int) -> ints = b5(b5(s, p, 91,100,97,116,97), p+5, 98,97,115,101,93); // [database] 10
fn ps_web(s: ints, p: int) -> ints = b6(b5(s, p, 91,119,101,98,115), p+5, 101,114,118,101,114,93); // [webserver] 11
fn ps_files(s: ints, p: int) -> ints = b7(s, p, 91,102,105,108,101,115,93); // [files] 7
fn ps_misc(s: ints, p: int) -> ints = b6(s, p, 91,109,105,115,99,93); // [misc] 6
fn ps_dbg(s: ints, p: int) -> ints = b7(s, p, 91,100,101,98,117,103,93); // [debug] 7

// Batch 1: T0..T15 (all 9 allowlisted sections + valid KV entries)
fn run_b1(s: ints) -> ints =
  let s1 = run_tc(ps_dns(s, 0), 0, 5, 1) in
  let s2 = run_tc(ps_dhcp(s1, 0), 1, 6, 1) in
  let s3 = run_tc(ps_ntp(s2, 0), 2, 5, 1) in
  let s4 = run_tc(ps_res(s3, 0), 3, 10, 1) in
  let s5 = run_tc(ps_db(s4, 0), 4, 10, 1) in
  let s6 = run_tc(ps_web(s5, 0), 5, 11, 1) in
  let s7 = run_tc(ps_files(s6, 0), 6, 7, 1) in
  let s8 = run_tc(ps_misc(s7, 0), 7, 6, 1) in
  let s9 = run_tc(ps_dbg(s8, 0), 8, 7, 1) in
  // T9: [dns]\nport = 53
  let s10 = run_tc(b5(b5(b1(ps_dns(s9, 0), 5, 10), 6, 112,111,114,116,32), 11, 61,32,53,51,10), 9, 16, 1) in
  // T10: [dns]\na=1
  let s11 = run_tc(b3(b1(ps_dns(s10, 0), 5, 10), 6, 97,61,49), 10, 9, 1) in
  // T11: [dns] # comment
  let s12 = run_tc(b4(ps_dns(s11, 0), 5, 32,35,32,99), 11, 9, 1) in
  // T12: CRLF [dns]\r\na = 1\r\n
  let t12a = b2(ps_dns(s12, 0), 5, 13,10) in
  let s13 = run_tc(b7(t12a, 7, 97,32,61,32,49,13,10), 12, 14, 1) in
  // T13: # header\n[dns]\n
  let s14 = run_tc(b1(ps_dns(b4(s13, 0, 35,32,104,10), 4), 9, 10), 13, 10, 1) in
  // T14: blank line + [ntp]
  let s15 = run_tc(b1(ps_ntp(b2(s14, 0, 10,10), 2), 7, 10), 14, 8, 1) in
  // T15: multi section [dns]\n[dhcp]\n[ntp]
  let t15a = b1(ps_dhcp(b1(ps_dns(s15, 0), 5, 10), 6), 12, 10) in
  run_tc(ps_ntp(t15a, 13), 15, 18, 1);

// Batch 2: T16..T29 (more valid + edge valid + first negatives)
fn run_b2(s: ints) -> ints =
  // T16: [webserver]\nport = 8080 # http
  let t16a = b1(ps_web(s, 0), 11, 10) in
  let t16b = b6(t16a, 12, 112,111,114,116,32,61) in
  let s1 = run_tc(b7(t16b, 18, 32,56,48,56,48,32,35), 16, 25, 1) in
  // T17: [misc]\nAb-1 = true
  let t17a = b1(ps_misc(s1, 0), 6, 10) in
  let t17b = b5(t17a, 7, 65,98,45,49,32) in
  let s2 = run_tc(b6(t17b, 12, 61,32,116,114,117,101), 17, 18, 1) in
  // T18: [files]\np = "a"
  let t18a = b1(ps_files(s2, 0), 7, 10) in
  let s3 = run_tc(b7(t18a, 8, 112,32,61,32,34,97,34), 18, 15, 1) in
  // T19: [debug]\nflag = []
  let t19a = b1(ps_dbg(s3, 0), 7, 10) in
  let s4 = run_tc(b5(b4(t19a, 8, 102,108,97,103), 12, 32,61,32,91,93), 19, 17, 1) in
  // T20: [dns] with leading space
  let s5 = run_tc(ps_dns(b2(s4, 0, 32,32), 2), 20, 7, 1) in
  // T21: [dns] with trailing space
  let s6 = run_tc(b2(ps_dns(s5, 0), 5, 32,32), 21, 7, 1) in
  // T22: CRLF blank line + [database]
  let s7 = run_tc(b2(ps_db(b2(s6, 0, 13,10), 2), 12, 13,10), 22, 14, 1) in
  // T23: indented comment inside section
  let t23a = b5(b1(ps_dns(s7, 0), 5, 10), 6, 32,32,35,99,10) in
  let s8 = run_tc(b3(t23a, 11, 97,61,49), 23, 14, 1) in
  // T24: [resolver]\n_k = 0
  let t24a = b1(ps_res(s8, 0), 10, 10) in
  let s9 = run_tc(b6(t24a, 11, 95,107,32,61,32,48), 24, 17, 1) in
  // T25: all 9 sections in one file (5+1+6+1+5+1+10+1+10+1+11+1+7+1+6+1+7 = 75)
  let p0 = b1(ps_dns(s9, 0), 5, 10) in
  let p1 = b1(ps_dhcp(p0, 6), 12, 10) in
  let p2 = b1(ps_ntp(p1, 13), 18, 10) in
  let p3 = b1(ps_res(p2, 19), 29, 10) in
  let p4 = b1(ps_db(p3, 30), 40, 10) in
  let p5 = b1(ps_web(p4, 41), 52, 10) in
  let p6 = b1(ps_files(p5, 53), 60, 10) in
  let p7 = b1(ps_misc(p6, 61), 67, 10) in
  let s10 = run_tc(ps_dbg(p7, 68), 25, 75, 1) in
  // T26: comment-only -> FAIL
  let s11 = run_tc(b3(s10, 0, 35,32,99), 26, 3, 0) in
  // T27: whitespace-only -> FAIL
  let s12 = run_tc(b3(s11, 0, 32,32,10), 27, 3, 0) in
  // T28: unknown section [foo] -> FAIL
  let s13 = run_tc(b5(s12, 0, 91,102,111,111,93), 28, 5, 0) in
  // T29: empty section [] -> FAIL
  run_tc(b2(s13, 0, 91,93), 29, 2, 0);

// Batch 3: T30..T43 (all negative rejections)
fn run_b3(s: ints) -> ints =
  // T30: duplicate section [dns]\n[dns] -> FAIL
  let s1 = run_tc(ps_dns(b1(ps_dns(s, 0), 5, 10), 6), 30, 11, 0) in
  // T31: duplicate section [dns]\n[ntp]\n[dns] -> FAIL
  let t31a = b1(ps_ntp(b1(ps_dns(s1, 0), 5, 10), 6), 11, 10) in
  let s2 = run_tc(ps_dns(t31a, 12), 31, 17, 0) in
  // T32: unclosed section [dns -> FAIL
  let s3 = run_tc(b4(s2, 0, 91,100,110,115), 32, 4, 0) in
  // T33: trailing garbage after ] [dns]x -> FAIL
  let s4 = run_tc(b1(ps_dns(s3, 0), 5, 120), 33, 6, 0) in
  // T34: kv before any section a = 1 -> FAIL
  let s5 = run_tc(b5(s4, 0, 97,32,61,32,49), 34, 5, 0) in
  // T35: missing '=' [dns]\nfoo -> FAIL
  let s6 = run_tc(b3(b1(ps_dns(s5, 0), 5, 10), 6, 102,111,111), 35, 9, 0) in
  // T36: empty value [dns]\na = -> FAIL
  let s7 = run_tc(b3(b1(ps_dns(s6, 0), 5, 10), 6, 97,32,61), 36, 9, 0) in
  // T37: comment-only value [dns]\na = # c -> FAIL
  let s8 = run_tc(b6(b1(ps_dns(s7, 0), 5, 10), 6, 97,32,61,32,35,99), 37, 12, 0) in
  // T38: tab char inside section name [\tdns] -> FAIL
  let s9 = run_tc(b6(s8, 0, 91,9,100,110,115,93), 38, 6, 0) in
  // T39: tab char in kv [dns]\n\ta=1 -> FAIL
  let s10 = run_tc(b4(b1(ps_dns(s9, 0), 5, 10), 6, 9,97,61,49), 39, 10, 0) in
  // T40: bare CR [dns]\r -> FAIL
  let s11 = run_tc(b1(ps_dns(s10, 0), 5, 13), 40, 6, 0) in
  // T41: control byte NUL in comment #\x00 -> FAIL
  let s12 = run_tc(b2(s11, 0, 35,0), 41, 2, 0) in
  // T42: control byte DEL \x7f -> FAIL
  let s13 = run_tc(b1(s12, 0, 127), 42, 1, 0) in
  // T43: invalid char in section [dn-s] -> FAIL
  run_tc(b6(s13, 0, 91,100,110,45,115,93), 43, 6, 0);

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
  // MAGIC = 0x50494854 = 1346979924 ("PIHT")
  let s6 = wr(s5, 0, 1346979924) in
  let s7 = wr(s6, 1, pass_cnt) in
  let s8 = wr(s7, 2, fail_cnt) in
  let s9 = wr(s8, 3, 44) in
  wr(s9, 4, all_ok);
