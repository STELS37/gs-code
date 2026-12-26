// adguard_home_yaml_cfg_hdr_pure_gs_gate.gs
// Pure-GS zero-libc ELF64 AdGuard Home AdGuardHome.yaml config validator.
// 12 allowlisted top-level keys, # comments, LF/CRLF, duplicate top-level key
// rejection, tab/control-byte rejection. Single flat iterate, linear s:ints.

fn rd(s: ints, i: int) -> int = ints_get(s, i, 0);
fn wr(s: ints, i: int, v: int) -> ints = ints_set(s, i, v);

fn is_digit(c: int) -> int = (c >= 48 && c <= 57) ? 1 : 0;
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

// 12 allowlisted AdGuardHome.yaml top-level keys stored at s[200..]
fn match_top_key(s: ints, kl: int) -> int =
  (kl == 4 && eq4(s, 200, 104,116,116,112) == 1) ? 1 :                                                    // http
  (kl == 5 && eq5(s, 200, 117,115,101,114,115) == 1) ? 2 :                                                // users
  (kl == 13 && eq5(s, 200, 97,117,116,104,95) == 1 && eq8(s, 205, 97,116,116,101,109,112,116,115) == 1) ? 3 : // auth_attempts
  (kl == 14 && eq6(s, 200, 98,108,111,99,107,95) == 1 && eq8(s, 206, 97,117,116,104,95,109,105,110) == 1) ? 4 : // block_auth_min
  (kl == 3 && eq3(s, 200, 100,110,115) == 1) ? 5 :                                                        // dns
  (kl == 3 && eq3(s, 200, 116,108,115) == 1) ? 6 :                                                        // tls
  (kl == 8 && eq8(s, 200, 113,117,101,114,121,108,111,103) == 1) ? 7 :                                    // querylog
  (kl == 10 && eq10(s, 200, 115,116,97,116,105,115,116,105,99,115) == 1) ? 8 :                            // statistics
  (kl == 7 && eq7(s, 200, 102,105,108,116,101,114,115) == 1) ? 9 :                                        // filters
  (kl == 17 && eq10(s, 200, 119,104,105,116,101,108,105,115,116,95) == 1 && eq7(s, 210, 102,105,108,116,101,114,115) == 1) ? 10 : // whitelist_filters
  (kl == 10 && eq10(s, 200, 117,115,101,114,95,114,117,108,101,115) == 1) ? 11 :                          // user_rules
  (kl == 4 && eq4(s, 200, 100,104,99,112) == 1) ? 12 :                                                    // dhcp
  0;

// State slots:
// s[100]: err (0=ok, 1=err)
// s[101]: total_len
// s[102]: top_key_mask (bits 0..11)
// s[103]: saw_any_top (0/1)
// s[104]: saw_cr (0/1)
// s[105]: content_lines
// s[106]: lstate (0=bol/indent, 1=top_key, 2=int_val, 3=blk_val, 4=sub_bol, 5=sub_key, 6=ok_rest, 9=comment)
// s[107]: indent
// s[108]: kl (top key len)
// s[109]: vp (int val phase: 0=ws, 1=digits, 2=after_ws, 3=comment)
// s[110]: bs (blk val phase: 0=ws, 1=after '[', 2=after '{', 3=done, 4=comment)

fn set_err(s: ints) -> ints = wr(s, 100, 1);

fn reset_line(s: ints) -> ints =
  let s1 = wr(s, 106, 0) in
  let s2 = wr(s1, 107, 0) in
  let s3 = wr(s2, 108, 0) in
  let s4 = wr(s3, 109, 0) in
  wr(s4, 110, 0);

fn finish_line(s: ints) -> ints =
  let ls = rd(s, 106) in
  (ls == 1 || ls == 4 || ls == 5) ? set_err(s) :
  (ls == 2 && rd(s, 109) == 0) ? set_err(s) :
  (ls == 3 && (rd(s, 110) == 1 || rd(s, 110) == 2)) ? set_err(s) :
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
    let s3 = wr(s2, 109, 0) in
    let s4 = wr(s3, 110, 0) in
    let nls = (kid == 3 || kid == 4) ? 2 : 3 in
    wr(s4, 106, nls)));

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
    // Indented line: must follow a top-level section
    (rd(s, 103) == 0) ? set_err(s) :
    (c == 45) ? (let s1 = inc_content(s) in wr(s1, 106, 6)) :
    (is_sub_key_ch(c) == 1) ? (let s1 = inc_content(s) in wr(s1, 106, 5)) :
    set_err(s)
  );

fn st_top_key(s: ints, c: int) -> ints =
  (c == 58) ? top_key_done(s) :
  (is_top_key_ch(c) == 1) ? push_top_ch(s, c) :
  set_err(s);

fn st_int_val(s: ints, c: int) -> ints =
  let vp = rd(s, 109) in
  (vp == 3) ? s :
  (vp == 0) ? (
    (c == 32) ? s :
    (is_digit(c) == 1) ? wr(s, 109, 1) :
    set_err(s)
  ) :
  (vp == 1) ? (
    (is_digit(c) == 1) ? s :
    (c == 32) ? wr(s, 109, 2) :
    (c == 35) ? wr(s, 109, 3) :
    set_err(s)
  ) : (
    (c == 32) ? s :
    (c == 35) ? wr(s, 109, 3) :
    set_err(s)
  );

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
    (ls == 2) ? st_int_val(s, c) :
    (ls == 3) ? st_blk_val(s, c) :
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
fn b8(s: ints, p: int, c0: int, c1: int, c2: int, c3: int, c4: int, c5: int, c6: int, c7: int) -> ints =
  b4(b4(s, p, c0, c1, c2, c3), p+4, c4, c5, c6, c7);

// Top-level key writers (including trailing ':')
fn pk_http(s: ints, p: int) -> ints = b5(s, p, 104,116,116,112,58); // 5
fn pk_users(s: ints, p: int) -> ints = b6(s, p, 117,115,101,114,115,58); // 6
fn pk_aa(s: ints, p: int) -> ints = b6(b8(s, p, 97,117,116,104,95,97,116,116), p+8, 101,109,112,116,115,58); // 14
fn pk_bam(s: ints, p: int) -> ints = b1(b6(b8(s, p, 98,108,111,99,107,95,97,117), p+8, 116,104,95,109,105,110), p+14, 58); // 15
fn pk_dns(s: ints, p: int) -> ints = b4(s, p, 100,110,115,58); // 4
fn pk_tls(s: ints, p: int) -> ints = b4(s, p, 116,108,115,58); // 4
fn pk_ql(s: ints, p: int) -> ints = b1(b8(s, p, 113,117,101,114,121,108,111,103), p+8, 58); // 9
fn pk_st(s: ints, p: int) -> ints = b3(b8(s, p, 115,116,97,116,105,115,116,105), p+8, 99,115,58); // 11
fn pk_flt(s: ints, p: int) -> ints = b8(s, p, 102,105,108,116,101,114,115,58); // 8
fn pk_wlf(s: ints, p: int) -> ints =
  b2(b8(b8(s, p, 119,104,105,116,101,108,105,115), p+8, 116,95,102,105,108,116,101,114), p+16, 115,58); // 18
fn pk_ur(s: ints, p: int) -> ints = b3(b8(s, p, 117,115,101,114,95,114,117,108), p+8, 101,115,58); // 11
fn pk_dhcp(s: ints, p: int) -> ints = b5(s, p, 100,104,99,112,58); // 5

// Batch 1: T0..T15 (all 12 allowlisted keys valid + basic combos)
fn run_b1(s: ints) -> ints =
  let s1 = run_tc(pk_http(s, 0), 0, 5, 1) in
  let s2 = run_tc(b3(pk_users(s1, 0), 6, 32,91,93), 1, 9, 1) in
  let s3 = run_tc(b2(pk_aa(s2, 0), 14, 32,53), 2, 16, 1) in
  let s4 = run_tc(b2(pk_aa(s3, 0), 14, 32,48), 3, 16, 1) in
  let s5 = run_tc(b3(pk_bam(s4, 0), 15, 32,49,53), 4, 18, 1) in
  let s6 = run_tc(pk_dns(s5, 0), 5, 4, 1) in
  let s7 = run_tc(b3(pk_tls(s6, 0), 4, 32,123,125), 6, 7, 1) in
  let s8 = run_tc(pk_ql(s7, 0), 7, 9, 1) in
  let s9 = run_tc(pk_st(s8, 0), 8, 11, 1) in
  let s10 = run_tc(b3(pk_flt(s9, 0), 8, 32,91,93), 9, 11, 1) in
  let s11 = run_tc(b3(pk_wlf(s10, 0), 18, 32,91,93), 10, 21, 1) in
  let s12 = run_tc(b3(pk_ur(s11, 0), 11, 32,91,93), 11, 14, 1) in
  let s13 = run_tc(b3(pk_dhcp(s12, 0), 5, 32,123,125), 12, 8, 1) in
  let s14 = run_tc(b6(b1(pk_http(s13, 0), 5, 10), 6, 32,32,97,58,32,49), 13, 12, 1) in
  let s15 = run_tc(b5(b1(pk_users(s14, 0), 6, 10), 7, 32,32,45,32,97), 14, 12, 1) in
  let t15a = b2(pk_dns(s15, 0), 4, 13,10) in
  let t15b = b8(t15a, 6, 32,32,112,111,114,116,58,32) in
  run_tc(b4(t15b, 14, 53,51,13,10), 15, 18, 1);

// Batch 2: T16..T29 (comments, whitespace, multi-key valid, inline comments)
fn run_b2(s: ints) -> ints =
  let s1 = run_tc(b1(pk_http(b4(s, 0, 35,32,99,10), 4), 9, 10), 16, 10, 1) in
  let s2 = run_tc(b5(pk_http(s1, 0), 5, 32,35,32,111,107), 17, 10, 1) in
  let s3 = run_tc(b6(pk_aa(s2, 0), 14, 32,51,32,35,32,99), 18, 20, 1) in
  let s4 = run_tc(b6(pk_users(s3, 0), 6, 32,91,93,32,35,99), 19, 12, 1) in
  let s5 = run_tc(b1(pk_http(b2(s4, 0, 10,10), 2), 7, 10), 20, 8, 1) in
  let s6 = run_tc(b2(pk_dns(b2(s5, 0, 13,10), 2), 6, 13,10), 21, 8, 1) in
  let t22a = b6(b1(pk_http(s6, 0), 5, 10), 6, 32,32,35,32,99,10) in
  let s7 = run_tc(b6(t22a, 12, 32,32,97,58,32,49), 22, 18, 1) in
  let t23a = b3(pk_aa(s7, 0), 14, 32,53,10) in
  let t23b = b4(pk_bam(t23a, 17), 32, 32,49,48,10) in
  let s8 = run_tc(b1(pk_dns(t23b, 36), 40, 10), 23, 41, 1) in
  let s9 = run_tc(b8(b1(pk_dns(s8, 0), 4, 10), 5, 32,32,65,98,45,49,58,50), 24, 13, 1) in
  let s10 = run_tc(b6(pk_dns(s9, 0), 4, 32,123,125,32,35,99), 25, 10, 1) in
  let t26a = b6(b1(pk_flt(s10, 0), 8, 10), 9, 32,32,45,32,97,10) in
  let s11 = run_tc(b5(t26a, 15, 32,32,45,32,98), 26, 20, 1) in
  let s12 = run_tc(b3(s11, 0, 35,32,99), 27, 3, 0) in
  let s13 = run_tc(b3(s12, 0, 32,32,10), 28, 3, 0) in
  run_tc(b4(s13, 0, 102,111,111,58), 29, 4, 0);

// Batch 3: T30..T43 (negative / security / strict YAML rejections)
fn run_b3(s: ints) -> ints =
  let s1 = run_tc(pk_http(b1(pk_http(s, 0), 5, 10), 6), 30, 11, 0) in
  let t31a = b1(pk_tls(b1(pk_dns(s1, 0), 4, 10), 5), 9, 10) in
  let s2 = run_tc(pk_dns(t31a, 10), 31, 14, 0) in
  let s3 = run_tc(b4(s2, 0, 104,116,116,112), 32, 4, 0) in
  let s4 = run_tc(b6(s3, 0, 32,32,97,58,32,49), 33, 6, 0) in
  let s5 = run_tc(pk_aa(s4, 0), 34, 14, 0) in
  let s6 = run_tc(b3(pk_aa(s5, 0), 14, 32,45,49), 35, 17, 0) in
  let s7 = run_tc(b4(pk_bam(s6, 0), 15, 32,97,98,99), 36, 19, 0) in
  let s8 = run_tc(b5(b1(pk_http(s7, 0), 5, 10), 6, 9,97,58,32,49), 37, 11, 0) in
  let s9 = run_tc(b1(pk_http(s8, 0), 5, 9), 38, 6, 0) in
  let s10 = run_tc(b1(pk_http(s9, 0), 5, 13), 39, 6, 0) in
  let s11 = run_tc(b2(s10, 0, 35,0), 40, 2, 0) in
  let s12 = run_tc(b1(s11, 0, 127), 41, 1, 0) in
  let s13 = run_tc(b2(pk_users(s12, 0), 6, 32,91), 42, 8, 0) in
  run_tc(b2(pk_tls(s13, 0), 4, 32,123), 43, 6, 0);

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
  // MAGIC = 0x41474859 = 1095190617 ("AGHY")
  let s6 = wr(s5, 0, 1095190617) in
  let s7 = wr(s6, 1, pass_cnt) in
  let s8 = wr(s7, 2, fail_cnt) in
  let s9 = wr(s8, 3, 44) in
  wr(s9, 4, all_ok);
