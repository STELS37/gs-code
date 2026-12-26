// Linux /etc/netgroup NIS/NSS netgroup table validator in pure GS (zero-libc ELF64)
// Single-pass printable ASCII LF/CRLF validator supporting `#` comments, blank lines,
// inline `#` comments, and `<groupname> <member>...` entries:
//   - <groupname> : length 1..32, [A-Za-z0-9_.-], must not start with '-' or '.'
//   - <member>    : either a triple `(host,user,domain)` with exactly 2 commas and field chars
//                   in [A-Za-z0-9_.*-], OR a nested netgroup name (length 1..32, [A-Za-z0-9_.-])
//   - Rejects duplicate group names (up to 16 groups/doc)
//   - Requires at least 1 valid entry and at least 1 member per group; doc_len in 1..512
//   - Up to 4 tokens per line (1 groupname + 1..3 members)
// Error codes:
//   0=valid, 1=empty/oversized, 2=ctrl/DEL/bare-CR, 3=missing member,
//   4=invalid groupname, 5=invalid member, 6=duplicate groupname, 7=no valid entries
//
// Memory map (16384 ints):
//   0..511      : input document byte buffer
//   1000        : doc_len
//   1010..1016  : scanner state (prev_cr, in_tok, in_comment, err, tok_cnt, entry_cnt, gen)
//   1040..1049  : token ranges (up to 5 pairs: start, end)
//   2300..2315  : seen_group_hash (16 slots)
//   2320..2335  : seen_group_gen (16 slots)
//   4096..4139  : per-test pass flags (tid 0..43)
//   4200..4243  : per-test actual error codes
//   16000..16006: summary (all_ok, passed, 44, first_fail, group_a_passed, group_b_ok, 1314146130)

fn r(s:ints, i:int) -> int = ints_get(s, i, 0);
fn w(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);

fn is_ws(b:int) -> int = (b == 32 || b == 9) ? 1 : 0;
fn is_digit(b:int) -> int = (b >= 48 && b <= 57) ? 1 : 0;
fn is_lo(b:int) -> int = (b >= 97 && b <= 122) ? 1 : 0;
fn is_hi(b:int) -> int = (b >= 65 && b <= 90) ? 1 : 0;
fn is_alnum(b:int) -> int = (is_lo(b)==1 || is_hi(b)==1 || is_digit(b)==1) ? 1 : 0;
fn is_name_ch(b:int) -> int = (is_alnum(b)==1 || b==95 || b==46 || b==45) ? 1 : 0;
fn is_field_ch(b:int) -> int = (is_name_ch(b)==1 || b==42) ? 1 : 0;

fn tok_s(s:ints, k:int) -> int = r(s, 1040 + k * 2);
fn tok_e(s:ints, k:int) -> int = r(s, 1040 + k * 2 + 1);
fn tok_n(s:ints, k:int) -> int = tok_e(s, k) - tok_s(s, k);

fn nch_ok(s:ints, p:int, n:int, k:int) -> int =
  k >= n ? 1 : is_name_ch(r(s, p + k));

fn nch_ok8(s:ints, p:int, n:int, k:int) -> int =
  (nch_ok(s,p,n,k)==1 && nch_ok(s,p,n,k+1)==1 && nch_ok(s,p,n,k+2)==1 && nch_ok(s,p,n,k+3)==1 &&
   nch_ok(s,p,n,k+4)==1 && nch_ok(s,p,n,k+5)==1 && nch_ok(s,p,n,k+6)==1 && nch_ok(s,p,n,k+7)==1) ? 1 : 0;

fn valid_name(s:ints, p:int, n:int) -> int =
  (n < 1 || n > 32) ? 0 :
  (r(s,p) == 45 || r(s,p) == 46) ? 0 :
  (nch_ok8(s,p,n,0)==1 && nch_ok8(s,p,n,8)==1 && nch_ok8(s,p,n,16)==1 && nch_ok8(s,p,n,24)==1) ? 1 : 0;

// Triple body check (bytes inside '(' and ')', max length 32)
fn t_bad(s:ints, p:int, n:int, k:int) -> int =
  k >= n ? 0 :
  let b = r(s, p + k) in
  (b == 44 || is_field_ch(b) == 1) ? 0 : 1;

fn t_comma(s:ints, p:int, n:int, k:int) -> int =
  k >= n ? 0 : (r(s, p + k) == 44 ? 1 : 0);

fn t_bad8(s:ints, p:int, n:int, k:int) -> int =
  t_bad(s,p,n,k) + t_bad(s,p,n,k+1) + t_bad(s,p,n,k+2) + t_bad(s,p,n,k+3) +
  t_bad(s,p,n,k+4) + t_bad(s,p,n,k+5) + t_bad(s,p,n,k+6) + t_bad(s,p,n,k+7);

fn t_comma8(s:ints, p:int, n:int, k:int) -> int =
  t_comma(s,p,n,k) + t_comma(s,p,n,k+1) + t_comma(s,p,n,k+2) + t_comma(s,p,n,k+3) +
  t_comma(s,p,n,k+4) + t_comma(s,p,n,k+5) + t_comma(s,p,n,k+6) + t_comma(s,p,n,k+7);

fn valid_triple(s:ints, p:int, n:int) -> int =
  (n < 4 || n > 34) ? 0 :
  (r(s, p) != 40 || r(s, p + n - 1) != 41) ? 0 :
  let ip = p + 1 in
  let in_len = n - 2 in
  let bad = t_bad8(s,ip,in_len,0) + t_bad8(s,ip,in_len,8) + t_bad8(s,ip,in_len,16) + t_bad8(s,ip,in_len,24) in
  let cc = t_comma8(s,ip,in_len,0) + t_comma8(s,ip,in_len,8) + t_comma8(s,ip,in_len,16) + t_comma8(s,ip,in_len,24) in
  (bad == 0 && cc == 2) ? 1 : 0;

fn valid_member(s:ints, p:int, n:int) -> int =
  n < 1 ? 0 :
  r(s, p) == 40 ? valid_triple(s, p, n) : valid_name(s, p, n);

fn valid_member_k(s:ints, k:int, tc:int) -> int =
  k >= tc ? 1 : valid_member(s, tok_s(s, k), tok_n(s, k));

fn h1(s:ints, p:int, n:int, k:int, h:int) -> int =
  k >= n ? h : ((h * 131 + r(s, p + k)) & 1073741823);

fn h4(s:ints, p:int, n:int, k:int, h:int) -> int =
  h1(s,p,n,k+3, h1(s,p,n,k+2, h1(s,p,n,k+1, h1(s,p,n,k, h))));

fn h8(s:ints, p:int, n:int, k:int, h:int) -> int =
  h4(s,p,n,k+4, h4(s,p,n,k, h));

fn hash_tok(s:ints, p:int, n:int) -> int =
  h8(s,p,n,24, h8(s,p,n,16, h8(s,p,n,8, h8(s,p,n,0, 5381))));

fn slot_eq(s:ints, idx:int, h:int, gen:int) -> int =
  (r(s, 2320 + idx) == gen && r(s, 2300 + idx) == h) ? 1 : 0;

fn dup_group(s:ints, h:int, gen:int) -> int =
  (slot_eq(s,0,h,gen)==1 || slot_eq(s,1,h,gen)==1 || slot_eq(s,2,h,gen)==1 || slot_eq(s,3,h,gen)==1 ||
   slot_eq(s,4,h,gen)==1 || slot_eq(s,5,h,gen)==1 || slot_eq(s,6,h,gen)==1 || slot_eq(s,7,h,gen)==1 ||
   slot_eq(s,8,h,gen)==1 || slot_eq(s,9,h,gen)==1 || slot_eq(s,10,h,gen)==1 || slot_eq(s,11,h,gen)==1 ||
   slot_eq(s,12,h,gen)==1 || slot_eq(s,13,h,gen)==1 || slot_eq(s,14,h,gen)==1 || slot_eq(s,15,h,gen)==1) ? 1 : 0;

// Pure-int line validation -> 0 if valid, else error code 3..6
fn line_err(s:ints) -> int =
  let tc = r(s, 1014) in
  tc == 0 ? 0 :
  tc == 1 ? 3 :
  tc > 4 ? 5 :
  let gp = tok_s(s, 0) in
  let gn = tok_n(s, 0) in
  valid_name(s, gp, gn) == 0 ? 4 :
  (valid_member_k(s, 1, tc) == 0 || valid_member_k(s, 2, tc) == 0 || valid_member_k(s, 3, tc) == 0) ? 5 :
  let gen = r(s, 1016) in
  let h = hash_tok(s, gp, gn) in
  dup_group(s, h, gen) == 1 ? 6 : 0;

fn commit_valid_line(s:ints) -> ints =
  let h = hash_tok(s, tok_s(s, 0), tok_n(s, 0)) in
  let gen = r(s, 1016) in
  let cnt = r(s, 1015) in
  let slot = cnt & 15 in
  let s1 = w(s, 2300 + slot, h) in
  let s2 = w(s1, 2320 + slot, gen) in
  w(s2, 1015, cnt + 1);

fn reset_line(s:ints) -> ints =
  let s1 = w(s, 1011, 0) in
  let s2 = w(s1, 1012, 0) in
  w(s2, 1014, 0);

fn apply_line_ok(s:ints, tc:int) -> ints =
  let s1 = tc >= 2 ? commit_valid_line(s) : s in
  reset_line(s1);

fn finish_tok(s:ints, i:int) -> ints =
  let tc = r(s, 1014) in
  let s1 = w(s, 1011, 0) in
  tc <= 4 ? w(s1, 1040 + (tc - 1) * 2 + 1, i) : s1;

fn end_line_checked(s:ints) -> ints =
  let tc = r(s, 1014) in
  let err = line_err(s) in
  err != 0 ? w(s, 1013, err) : apply_line_ok(s, tc);

fn end_line(s:ints, i:int) -> ints =
  let s1 = r(s, 1011) == 1 ? finish_tok(s, i) : s in
  end_line_checked(s1);

fn start_tok(s:ints, i:int) -> ints =
  let tc = r(s, 1014) in
  let s1 = w(s, 1011, 1) in
  let s2 = w(s1, 1014, tc + 1) in
  tc < 4 ? w(s2, 1040 + tc * 2, i) : s2;

fn start_comment(s:ints, i:int) -> ints =
  let s1 = r(s, 1011) == 1 ? finish_tok(s, i) : s in
  w(s1, 1012, 1);

// Pure-int byte classifier -> action 0..7
fn byte_act(s:ints, b:int) -> int =
  r(s, 1013) != 0 ? 0 :
  r(s, 1010) == 1 ? (b == 10 ? 1 : 2) :
  b == 13 ? 3 :
  b == 10 ? 4 :
  r(s, 1012) == 1 ? 0 :
  b == 35 ? 5 :
  is_ws(b) == 1 ? (r(s, 1011) == 1 ? 6 : 0) :
  (b < 32 || b == 127) ? 2 :
  r(s, 1011) == 0 ? 7 : 0;

fn do_act_cr(s:ints, i:int) -> ints = end_line(w(s, 1010, 0), i - 1);

fn do_act(s:ints, i:int, act:int) -> ints =
  act == 0 ? s :
  act == 1 ? do_act_cr(s, i) :
  act == 2 ? w(s, 1013, 2) :
  act == 3 ? w(s, 1010, 1) :
  act == 4 ? end_line(s, i) :
  act == 5 ? start_comment(s, i) :
  act == 6 ? finish_tok(s, i) :
  start_tok(s, i);

fn scan_byte(s:ints, i:int) -> ints =
  let act = byte_act(s, r(s, i)) in
  act == 0 ? s : do_act(s, i, act);

fn run_doc_tail(s:ints, n:int) -> ints =
  let s1 = r(s, 1010) == 1 ? w(s, 1013, 2) : end_line(s, n) in
  let err = r(s1, 1013) in
  let cnt = r(s1, 1015) in
  let new_err = err != 0 ? err : cnt == 0 ? 7 : 0 in
  w(s1, 1013, new_err);

fn run_doc(s:ints, n:int) -> ints =
  let gen = r(s, 1016) + 1 in
  let a0 = w(s, 1000, n) in
  let a1 = w(a0, 1010, 0) in
  let a2 = w(a1, 1011, 0) in
  let a3 = w(a2, 1012, 0) in
  let a4 = w(a3, 1013, 0) in
  let a5 = w(a4, 1014, 0) in
  let a6 = w(a5, 1015, 0) in
  let a7 = w(a6, 1016, gen) in
  let a8 = iterate(scan_byte, n, a7) in
  r(a8, 1013) != 0 ? a8 : run_doc_tail(a8, n);

fn validate_doc(s:ints, n:int) -> ints =
  (n <= 0 || n > 512) ? w(s, 1013, 1) : run_doc(s, n);

fn rec_res(s:ints, tid:int, n:int, exp:int) -> ints =
  let s1 = validate_doc(s, n) in
  let got = r(s1, 1013) in
  let s2 = w(s1, 4200 + tid, got) in
  w(s2, 4096 + tid, got == exp ? 1 : 0);

// Byte writers
fn w2(s:ints, p:int, a:int, b:int) -> ints = w(w(s,p,a),p+1,b);
fn w4(s:ints, p:int, a:int, b:int, c:int, d:int) -> ints = w2(w2(s,p,a,b),p+2,c,d);
fn w8(s:ints, p:int, a:int, b:int, c:int, d:int, e:int, f:int, g:int, h:int) -> ints =
  w4(w4(s,p,a,b,c,d),p+4,e,f,g,h);

fn wr_a32(s:ints, p:int) -> ints =
  let s1 = w8(s, p, 97,97,97,97,97,97,97,97) in
  let s2 = w8(s1, p+8, 97,97,97,97,97,97,97,97) in
  let s3 = w8(s2, p+16, 97,97,97,97,97,97,97,97) in
  w8(s3, p+24, 97,97,97,97,97,97,97,97);

// "g (h,u,d)\n" (10 B)
fn wr_basic(s:ints, p:int) -> ints =
  w2(w8(s,p,103,32,40,104,44,117,44,100),p+8,41,10);

fn t00_07(s:ints) -> ints =
  // 0: "g (h,u,d)\n" (10 B)
  let a0 = rec_res(wr_basic(s, 0), 0, 10, 0) in
  // 1: "g (,,)\n" (7 B)
  let a1 = rec_res(w8(a0,0,103,32,40,44,44,41,10,0), 1, 7, 0) in
  // 2: "g (,bob,)\n" (9 B)
  let a2 = rec_res(w(w8(a1,0,103,32,40,44,98,111,98,44),8,41), 2, 9, 0) in
  // 3: "g (web1,,)\n" (10 B)
  let a3 = rec_res(w2(w8(a2,0,103,32,40,119,101,98,49,44),8,44,41), 3, 10, 0) in
  // 4: "g (,,ex.org)\n" (12 B)
  let a4 = rec_res(w4(w8(a3,0,103,32,40,44,44,101,120,46),8,111,114,103,41), 4, 12, 0) in
  // 5: "g other\n" (8 B) nested group ref
  let a5 = rec_res(w8(a4,0,103,32,111,116,104,101,114,10), 5, 8, 0) in
  // 6: "g a b c\n" (8 B) 3 members
  let a6 = rec_res(w8(a5,0,103,32,97,32,98,32,99,10), 6, 8, 0) in
  // 7: "g (*,*,*)\n" (10 B) wildcards
  rec_res(w2(w8(a6,0,103,32,40,42,44,42,44,42),8,41,10), 7, 10, 0);

fn t08_15(s:ints) -> ints =
  // 8: "ops (h1,u1,d1) sub\n" (19 B)
  let b1 = w8(s,0,111,112,115,32,40,104,49,44) in
  let b2 = w8(b1,8,117,49,44,100,49,41,32,115) in
  let a8 = rec_res(w(w2(b2,16,117,98),18,10), 8, 19, 0) in
  // 9: CRLF "g1 (,,)\r\ng2 (,,)\r\n" (18 B)
  let c1 = w8(a8,0,103,49,32,40,44,44,41,13) in
  let c2 = w8(c1,8,10,103,50,32,40,44,44,41) in
  let a9 = rec_res(w2(c2,16,13,10), 9, 18, 0) in
  // 10: "  \tg\t  (h,u,d)  \n" (17 B)
  let d1 = w8(a9,0,32,32,9,103,9,32,32,40) in
  let a10 = rec_res(w(w8(d1,8,104,44,117,44,100,41,32,32),16,10), 10, 17, 0) in
  // 11: "# h\ng (h,u,d)\n# e\n" (18 B)
  let a11 = rec_res(w4(wr_basic(w4(a10,0,35,32,104,10),4),14,35,32,101,10), 11, 18, 0) in
  // 12: "\ng1 sub\n\ng2 (,,)\n" (17 B)
  let e1 = w8(a11,0,10,103,49,32,115,117,98,10) in
  let a12 = rec_res(w(w8(e1,8,10,103,50,32,40,44,44,41),16,10), 12, 17, 0) in
  // 13: no trailing LF "g (h,u,d)" (9 B)
  let a13 = rec_res(wr_basic(a12, 0), 13, 9, 0) in
  // 14: inline comment "g (h,u,d) # ok\n" (15 B)
  let a14 = rec_res(w2(w4(w(wr_basic(a13,0),9,32),10,35,32,111,107),14,10,0), 14, 15, 0) in
  // 15: "Web_Grp.1-a (h-1,u_2,d.3)\n" (26 B)
  let f1 = w8(a14,0,87,101,98,95,71,114,112,46) in
  let f2 = w8(f1,8,49,45,97,32,40,104,45,49) in
  let f3 = w8(f2,16,44,117,95,50,44,100,46,51) in
  rec_res(w2(f3,24,41,10), 15, 26, 0);

fn t16_23(s:ints) -> ints =
  // 16: 32-char groupname + " sub\n" (37 B)
  let a16 = rec_res(w(w4(wr_a32(s,0),32,32,115,117,98),36,10), 16, 37, 0) in
  // 17: "g " + 32-char member + "\n" (35 B)
  let a17 = rec_res(w(wr_a32(w2(a16,0,103,32),2),34,10), 17, 35, 0) in
  // 18: "# c\r\n\r\ng1 sub\r\n" (15 B)
  let a18 = rec_res(w(w4(w2(w8(a17,0,35,32,99,13,10,13,10,103),8,49,32),10,115,117,98,13),14,10), 18, 15, 0) in
  // 19: "g1 a\ng2 b\ng3 c\n" (15 B)
  let a19 = rec_res(w(w4(w2(w8(a18,0,103,49,32,97,10,103,50,32),8,98,10),10,103,51,32,99),14,10), 19, 15, 0) in
  // 20: empty -> 1
  let a20 = rec_res(a19, 20, 0, 1) in
  // 21: oversized (513) -> 1
  let a21 = rec_res(a20, 21, 513, 1) in
  // 22: NUL byte -> 2
  let a22 = rec_res(w(wr_basic(a21,0),2,0), 22, 10, 2) in
  // 23: bare CR "g sub\r\ng2 sub\n" with bare CR "g a\rh b\n" (8 B) -> 2
  rec_res(w8(a22,0,103,32,97,13,104,32,98,10), 23, 8, 2);

fn t24_31(s:ints) -> ints =
  // 24: ctrl 0x01 -> 2
  let a24 = rec_res(w(wr_basic(s,0),2,1), 24, 10, 2) in
  // 25: DEL 0x7f -> 2
  let a25 = rec_res(w(wr_basic(a24,0),2,127), 25, 10, 2) in
  // 26: missing member "g\n" (2 B) -> 3
  let a26 = rec_res(w2(a25,0,103,10), 26, 2, 3) in
  // 27: missing member "onlygrp # comment\n" (18 B) -> 3
  let a27 = rec_res(w2(w8(w8(a26,0,111,110,108,121,103,114,112,32),8,35,32,99,111,109,109,101,110),16,116,10), 27, 18, 3) in
  // 28: invalid groupname starts with '-' "-g sub\n" (7 B) -> 4
  let a28 = rec_res(w8(a27,0,45,103,32,115,117,98,10,0), 28, 7, 4) in
  // 29: invalid groupname starts with '.' ".g sub\n" (7 B) -> 4
  let a29 = rec_res(w8(a28,0,46,103,32,115,117,98,10,0), 29, 7, 4) in
  // 30: invalid groupname char '/' "a/b sub\n" (8 B) -> 4
  let a30 = rec_res(w8(a29,0,97,47,98,32,115,117,98,10), 30, 8, 4) in
  // 31: 33-char groupname -> 4
  rec_res(w2(w4(wr_a32(a30,0),32,97,32,115,117),36,98,10), 31, 38, 4);

fn t32_39(s:ints) -> ints =
  // 32: unclosed triple "g (h,u,d\n" (9 B) -> 5
  let a32 = rec_res(w(w8(s,0,103,32,40,104,44,117,44,100),8,10), 32, 9, 5) in
  // 33: 1 comma triple "g (h,u)\n" (8 B) -> 5
  let a33 = rec_res(w8(a32,0,103,32,40,104,44,117,41,10), 33, 8, 5) in
  // 34: 3 commas triple "g (h,u,d,x)\n" (12 B) -> 5
  let a34 = rec_res(w4(w8(a33,0,103,32,40,104,44,117,44,100),8,44,120,41,10), 34, 12, 5) in
  // 35: bad char '$' in triple "g (h$,u,d)\n" (11 B) -> 5
  let a35 = rec_res(w(w2(w8(a34,0,103,32,40,104,36,44,117,44),8,100,41),10,10), 35, 11, 5) in
  // 36: nested ref starts with '-' "g -bad\n" (7 B) -> 5
  let a36 = rec_res(w8(a35,0,103,32,45,98,97,100,10,0), 36, 7, 5) in
  // 37: nested ref bad char '/' "g a/b\n" (6 B) -> 5
  let a37 = rec_res(w8(a36,0,103,32,97,47,98,10,0,0), 37, 6, 5) in
  // 38: 33-char nested ref -> 5
  let a38 = rec_res(w2(wr_a32(w2(a37,0,103,32),2),34,97,10), 38, 36, 5) in
  // 39: empty triple "g ()\n" (5 B) -> 5
  rec_res(w(w4(a38,0,103,32,40,41),4,10), 39, 5, 5);

fn t40_43(s:ints) -> ints =
  // 40: dup group "g a\ng b\n" (8 B) -> 6
  let a40 = rec_res(w8(s,0,103,32,97,10,103,32,98,10), 40, 8, 6) in
  // 41: dup group with triple "g (,,)\ng (h,u,d)\n" (17 B) -> 6
  let a41 = rec_res(wr_basic(w8(a40,0,103,32,40,44,44,41,10,0),7), 41, 17, 6) in
  // 42: 4 members (>3 max) "g a b c d\n" (10 B) -> 5
  let a42 = rec_res(w2(w8(a41,0,103,32,97,32,98,32,99,32),8,100,10), 42, 10, 5) in
  // 43: comment-only "# x\n   \n" (8 B) -> 7
  rec_res(w8(a42,0,35,32,120,10,32,32,32,10), 43, 8, 7);

fn sum_step(s:ints, i:int) -> ints =
  let ok = r(s, 4096 + i) in
  let passed = r(s, 16001) in
  let ff = r(s, 16003) in
  let ga = r(s, 16004) in
  let gb = r(s, 16005) in
  let s1 = w(s, 16001, passed + ok) in
  let s2 = w(s1, 16003, (ok == 0 && ff == 0) ? (i + 1) : ff) in
  let s3 = w(s2, 16004, (i < 20 && ok == 1) ? (ga + 1) : ga) in
  w(s3, 16005, (i >= 20 && ok == 0) ? 0 : gb);

fn main(s:ints) -> ints =
  let s0 = t00_07(s) in
  let s1 = t08_15(s0) in
  let s2 = t16_23(s1) in
  let s3 = t24_31(s2) in
  let s4 = t32_39(s3) in
  let s5 = t40_43(s4) in
  let u0 = w(s5, 16000, 0) in
  let u1 = w(u0, 16001, 0) in
  let u2 = w(u1, 16002, 44) in
  let u3 = w(u2, 16003, 0) in
  let u4 = w(u3, 16004, 0) in
  let u5 = w(u4, 16005, 1) in
  let u6 = w(u5, 16006, 1314146130) in
  let u7 = iterate(sum_step, 44, u6) in
  let passed = r(u7, 16001) in
  w(u7, 16000, passed == 44 ? 1 : 0);
