// Linux iproute2 /etc/iproute2/rt_protos routing protocol table validator in pure GS (zero-libc ELF64)
// Single-pass printable ASCII LF/CRLF validator supporting `#` comments, blank lines,
// inline `#` comments, and `<id> <name>` entries:
//   - <id>   : unsigned decimal 0..255 (no sign, no leading zero on multi-digit)
//   - <name> : length 1..32, [A-Za-z0-9_.-], must not start with '-' or '.'
//   - Reserved canonical IDs: 0=unspec, 1=redirect, 2=kernel, 3=boot, 4=static
//   - Rejects duplicate protocol IDs and duplicate protocol names (up to 16 entries/doc)
//   - Requires at least 1 valid entry; doc_len in 1..512
// Error codes:
//   0=valid, 1=empty/oversized, 2=ctrl/DEL/bare-CR, 3=bad token count,
//   4=invalid protocol ID, 5=invalid protocol name, 6=reserved ID mismatch,
//   7=duplicate protocol ID, 8=duplicate protocol name, 9=no valid entries
//
// Memory map (16384 ints):
//   0..511      : input document byte buffer
//   1000        : doc_len
//   1010..1016  : scanner state (prev_cr, in_tok, in_comment, err, tok_cnt, entry_cnt, gen)
//   1040..1045  : token ranges (up to 3 pairs: start, end)
//   2000..2255  : seen_id generation table (id 0..255)
//   2300..2315  : seen_name_hash (16 slots)
//   2320..2335  : seen_name_gen (16 slots)
//   4096..4139  : per-test pass flags (tid 0..43)
//   4200..4243  : per-test actual error codes
//   16000..16006: summary (all_ok, passed, 44, first_fail, group_a_passed, group_b_ok, 1381257298)

fn r(s:ints, i:int) -> int = ints_get(s, i, 0);
fn w(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);

fn is_ws(b:int) -> int = (b == 32 || b == 9) ? 1 : 0;
fn is_digit(b:int) -> int = (b >= 48 && b <= 57) ? 1 : 0;
fn is_lo(b:int) -> int = (b >= 97 && b <= 122) ? 1 : 0;
fn is_hi(b:int) -> int = (b >= 65 && b <= 90) ? 1 : 0;
fn is_alnum(b:int) -> int = (is_lo(b)==1 || is_hi(b)==1 || is_digit(b)==1) ? 1 : 0;
fn is_name_ch(b:int) -> int = (is_alnum(b)==1 || b==95 || b==46 || b==45) ? 1 : 0;

fn tok_s(s:ints, k:int) -> int = r(s, 1040 + k * 2);
fn tok_e(s:ints, k:int) -> int = r(s, 1040 + k * 2 + 1);
fn tok_n(s:ints, k:int) -> int = tok_e(s, k) - tok_s(s, k);

fn eq4(s:ints, p:int, a:int, b:int, c:int, d:int) -> int =
  (r(s,p)==a && r(s,p+1)==b && r(s,p+2)==c && r(s,p+3)==d) ? 1 : 0;
fn eq6(s:ints, p:int, a:int, b:int, c:int, d:int, e:int, f:int) -> int =
  (eq4(s,p,a,b,c,d)==1 && r(s,p+4)==e && r(s,p+5)==f) ? 1 : 0;
fn eq8(s:ints, p:int, a:int, b:int, c:int, d:int, e:int, f:int, g:int, h:int) -> int =
  (eq6(s,p,a,b,c,d,e,f)==1 && r(s,p+6)==g && r(s,p+7)==h) ? 1 : 0;

fn is_unspec(s:ints, p:int, n:int) -> int =
  (n == 6 && eq6(s,p,117,110,115,112,101,99)==1) ? 1 : 0;
fn is_redirect(s:ints, p:int, n:int) -> int =
  (n == 8 && eq8(s,p,114,101,100,105,114,101,99,116)==1) ? 1 : 0;
fn is_kernel(s:ints, p:int, n:int) -> int =
  (n == 6 && eq6(s,p,107,101,114,110,101,108)==1) ? 1 : 0;
fn is_boot(s:ints, p:int, n:int) -> int =
  (n == 4 && eq4(s,p,98,111,111,116)==1) ? 1 : 0;
fn is_static(s:ints, p:int, n:int) -> int =
  (n == 6 && eq6(s,p,115,116,97,116,105,99)==1) ? 1 : 0;

fn parse_id(s:ints, p:int, n:int) -> int =
  let d0 = r(s, p) in
  let d1 = r(s, p + 1) in
  let d2 = r(s, p + 2) in
  n == 1 ? (is_digit(d0)==1 ? (d0 - 48) : -1) :
  n == 2 ? ((d0 != 48 && is_digit(d0)==1 && is_digit(d1)==1) ? ((d0 - 48)*10 + (d1 - 48)) : -1) :
  n == 3 ? ((d0 != 48 && is_digit(d0)==1 && is_digit(d1)==1 && is_digit(d2)==1) ?
    (let v = (d0 - 48)*100 + (d1 - 48)*10 + (d2 - 48) in v <= 255 ? v : -1) : -1) : -1;

fn nch_ok(s:ints, p:int, n:int, k:int) -> int =
  k >= n ? 1 : is_name_ch(r(s, p + k));

fn nch_ok8(s:ints, p:int, n:int, k:int) -> int =
  (nch_ok(s,p,n,k)==1 && nch_ok(s,p,n,k+1)==1 && nch_ok(s,p,n,k+2)==1 && nch_ok(s,p,n,k+3)==1 &&
   nch_ok(s,p,n,k+4)==1 && nch_ok(s,p,n,k+5)==1 && nch_ok(s,p,n,k+6)==1 && nch_ok(s,p,n,k+7)==1) ? 1 : 0;

fn valid_name(s:ints, p:int, n:int) -> int =
  (n < 1 || n > 32) ? 0 :
  (r(s,p) == 45 || r(s,p) == 46) ? 0 :
  (nch_ok8(s,p,n,0)==1 && nch_ok8(s,p,n,8)==1 && nch_ok8(s,p,n,16)==1 && nch_ok8(s,p,n,24)==1) ? 1 : 0;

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

fn dup_name(s:ints, h:int, gen:int) -> int =
  (slot_eq(s,0,h,gen)==1 || slot_eq(s,1,h,gen)==1 || slot_eq(s,2,h,gen)==1 || slot_eq(s,3,h,gen)==1 ||
   slot_eq(s,4,h,gen)==1 || slot_eq(s,5,h,gen)==1 || slot_eq(s,6,h,gen)==1 || slot_eq(s,7,h,gen)==1 ||
   slot_eq(s,8,h,gen)==1 || slot_eq(s,9,h,gen)==1 || slot_eq(s,10,h,gen)==1 || slot_eq(s,11,h,gen)==1 ||
   slot_eq(s,12,h,gen)==1 || slot_eq(s,13,h,gen)==1 || slot_eq(s,14,h,gen)==1 || slot_eq(s,15,h,gen)==1) ? 1 : 0;

fn res_ok(s:ints, id:int, p:int, n:int) -> int =
  id == 0 ? is_unspec(s,p,n) :
  id == 1 ? is_redirect(s,p,n) :
  id == 2 ? is_kernel(s,p,n) :
  id == 3 ? is_boot(s,p,n) :
  id == 4 ? is_static(s,p,n) : 1;

fn record_entry(s:ints, id:int, h:int, gen:int, cnt:int) -> ints =
  let slot = cnt & 15 in
  let s1 = w(s, 2000 + id, gen) in
  let s2 = w(s1, 2300 + slot, h) in
  let s3 = w(s2, 2320 + slot, gen) in
  w(s3, 1015, cnt + 1);

fn validate_line(s:ints) -> ints =
  let tc = r(s, 1014) in
  tc == 0 ? s :
  tc != 2 ? w(s, 1013, 3) :
  let id_p = tok_s(s, 0) in
  let id_n = tok_n(s, 0) in
  let nm_p = tok_s(s, 1) in
  let nm_n = tok_n(s, 1) in
  let id = parse_id(s, id_p, id_n) in
  id < 0 ? w(s, 1013, 4) :
  valid_name(s, nm_p, nm_n) == 0 ? w(s, 1013, 5) :
  res_ok(s, id, nm_p, nm_n) == 0 ? w(s, 1013, 6) :
  let gen = r(s, 1016) in
  r(s, 2000 + id) == gen ? w(s, 1013, 7) :
  let h = hash_tok(s, nm_p, nm_n) in
  dup_name(s, h, gen) == 1 ? w(s, 1013, 8) :
  record_entry(s, id, h, gen, r(s, 1015));

fn reset_line(s:ints) -> ints =
  let s1 = w(s, 1011, 0) in
  let s2 = w(s1, 1012, 0) in
  w(s2, 1014, 0);

fn finish_tok(s:ints, i:int) -> ints =
  let tc = r(s, 1014) in
  let s1 = w(s, 1011, 0) in
  tc <= 3 ? w(s1, 1040 + (tc - 1) * 2 + 1, i) : s1;

fn end_line(s:ints, i:int) -> ints =
  let s1 = r(s, 1011) == 1 ? finish_tok(s, i) : s in
  let s2 = validate_line(s1) in
  reset_line(s2);

fn start_tok(s:ints, i:int) -> ints =
  let tc = r(s, 1014) in
  let ntc = tc + 1 in
  let s1 = w(s, 1011, 1) in
  let s2 = w(s1, 1014, ntc) in
  ntc <= 3 ? w(s2, 1040 + (ntc - 1) * 2, i) : s2;

fn start_comment(s:ints, i:int) -> ints =
  let s1 = r(s, 1011) == 1 ? finish_tok(s, i) : s in
  w(s1, 1012, 1);

fn scan_non_eol(s:ints, i:int, b:int) -> ints =
  r(s, 1012) == 1 ? s :
  b == 35 ? start_comment(s, i) :
  is_ws(b) == 1 ? (r(s, 1011) == 1 ? finish_tok(s, i) : s) :
  (b < 32 || b == 127) ? w(s, 1013, 2) :
  r(s, 1011) == 0 ? start_tok(s, i) : s;

fn scan_byte(s:ints, i:int) -> ints =
  r(s, 1013) != 0 ? s :
  let b = r(s, i) in
  let prev_cr = r(s, 1010) in
  prev_cr == 1 ? (b == 10 ? end_line(w(s, 1010, 0), i - 1) : w(s, 1013, 2)) :
  b == 13 ? w(s, 1010, 1) :
  b == 10 ? end_line(s, i) :
  scan_non_eol(s, i, b);

fn validate_doc(s:ints, n:int) -> ints =
  (n <= 0 || n > 512) ? w(s, 1013, 1) :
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
  r(a8, 1013) != 0 ? a8 :
  r(a8, 1010) == 1 ? w(a8, 1013, 2) :
  let a9 = end_line(a8, n) in
  r(a9, 1013) != 0 ? a9 :
  r(a9, 1015) == 0 ? w(a9, 1013, 9) : a9;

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

// Common fragments
// "16 bird\n" (8 B)
fn wr_16_bird(s:ints, p:int) -> ints = w8(s,p,49,54,32,98,105,114,100,10);
// "0 unspec\n" (9 B)
fn wr_unspec(s:ints, p:int) -> ints = w(w8(s,p,48,32,117,110,115,112,101,99),p+8,10);
// "1 redirect\n" (11 B)
fn wr_redirect(s:ints, p:int) -> ints = w(w2(w8(s,p,49,32,114,101,100,105,114,101),p+8,99,116),p+10,10);
// "2 kernel\n" (9 B)
fn wr_kernel(s:ints, p:int) -> ints = w(w8(s,p,50,32,107,101,114,110,101,108),p+8,10);
// "3 boot\n" (7 B)
fn wr_boot(s:ints, p:int) -> ints = w8(s,p,51,32,98,111,111,116,10,0);
// "4 static\n" (9 B)
fn wr_static(s:ints, p:int) -> ints = w(w8(s,p,52,32,115,116,97,116,105,99),p+8,10);

fn t00_07(s:ints) -> ints =
  let a0 = rec_res(wr_16_bird(s, 0), 0, 8, 0) in
  let a1 = rec_res(wr_unspec(a0, 0), 1, 9, 0) in
  let a2 = rec_res(wr_redirect(a1, 0), 2, 11, 0) in
  let a3 = rec_res(wr_kernel(a2, 0), 3, 9, 0) in
  let a4 = rec_res(wr_boot(a3, 0), 4, 7, 0) in
  let a5 = rec_res(wr_static(a4, 0), 5, 9, 0) in
  // 6: full canonical block (9+11+9+7+9 = 45 B)
  let f0 = wr_static(wr_boot(wr_kernel(wr_redirect(wr_unspec(a5, 0), 9), 20), 29), 36) in
  let a6 = rec_res(f0, 6, 45, 0) in
  // 7: "188 bgp_1\n189 ospf\n" (19 B)
  let b1 = w8(a6, 0, 49,56,56,32,98,103,112,95) in
  let b2 = w8(b1, 8, 49,10,49,56,57,32,111,115) in
  rec_res(w(w2(b2, 16, 112, 102), 18, 10), 7, 19, 0);

fn t08_15(s:ints) -> ints =
  // 8: "200 edge.a-1\n" (13 B)
  let a8 = rec_res(w(w4(w8(s,0,50,48,48,32,101,100,103,101),8,46,97,45,49),12,10), 8, 13, 0) in
  // 9: CRLF "16 bird\r\n17 bgp\r\n" (17 B)
  let b1 = w8(a8, 0, 49,54,32,98,105,114,100,13) in
  let b2 = w8(b1, 8, 10,49,55,32,98,103,112,13) in
  let a9 = rec_res(w(b2, 16, 10), 9, 17, 0) in
  // 10: "  \t16\t  bird  \n" (15 B)
  let c1 = w8(a9, 0, 32,32,9,49,54,9,32,32) in
  let a10 = rec_res(w(w2(w4(c1,8,98,105,114,100),12,32,32),14,10), 10, 15, 0) in
  // 11: "# hdr\n16 bird\n# end\n" (20 B)
  let d1 = w8(a10, 0, 35,32,104,100,114,10,49,54) in
  let d2 = w8(d1, 8, 32,98,105,114,100,10,35,32) in
  let a11 = rec_res(w4(d2, 16, 101,110,100,10), 11, 20, 0) in
  // 12: "\n16 bird\n\n4 static\n" (19 B)
  let e1 = wr_static(w(wr_16_bird(a11, 1), 9, 10), 10) in
  let a12 = rec_res(w(e1, 0, 10), 12, 19, 0) in
  // 13: no trailing LF "16 bird" (7 B)
  let a13 = rec_res(wr_16_bird(a12, 0), 13, 7, 0) in
  // 14: inline comment "16 bird # ok\n" (13 B)
  let a14 = rec_res(w(w4(w8(a13,0,49,54,32,98,105,114,100,32),8,35,32,111,107),12,10), 14, 13, 0) in
  // 15: boundary ID 5 "5 low\n" (6 B)
  rec_res(w2(w4(a14,0,53,32,108,111),4,119,10), 15, 6, 0);

fn t16_23(s:ints) -> ints =
  // 16: boundary ID 255 "255 high\n" (9 B)
  let a16 = rec_res(w(w8(s,0,50,53,53,32,104,105,103,104),8,10), 16, 9, 0) in
  // 17: 32-char name "16 " + 32*'a' + "\n" (36 B)
  let a17 = rec_res(w(wr_a32(w4(a16,0,49,54,32,0),3),35,10), 17, 36, 0) in
  // 18: "50 Core_BGP-9\n" (14 B)
  let a18 = rec_res(w2(w4(w8(a17,0,53,48,32,67,111,114,101,95),8,66,71,80,45),12,57,10), 18, 14, 0) in
  // 19: "# c\r\n\r\n16 bird\r\n" (16 B)
  let a19 = rec_res(w8(w8(a18,0,35,32,99,13,10,13,10,49),8,54,32,98,105,114,100,13,10), 19, 16, 0) in
  // 20: empty -> 1
  let a20 = rec_res(a19, 20, 0, 1) in
  // 21: oversized (513) -> 1
  let a21 = rec_res(a20, 21, 513, 1) in
  // 22: NUL byte -> 2
  let a22 = rec_res(w(wr_16_bird(a21, 0), 3, 0), 22, 8, 2) in
  // 23: bare CR "16 a\r17 b\n" (10 B) -> 2
  rec_res(w2(w8(a22,0,49,54,32,97,13,49,55,32),8,98,10), 23, 10, 2);

fn t24_31(s:ints) -> ints =
  // 24: ctrl 0x01 -> 2
  let a24 = rec_res(w(wr_16_bird(s, 0), 3, 1), 24, 8, 2) in
  // 25: DEL 0x7f -> 2
  let a25 = rec_res(w(wr_16_bird(a24, 0), 3, 127), 25, 8, 2) in
  // 26: 1 token "16\n" -> 3
  let a26 = rec_res(w4(a25, 0, 49,54,10,0), 26, 3, 3) in
  // 27: 3 tokens "16 a b\n" -> 3
  let a27 = rec_res(w8(a26, 0, 49,54,32,97,32,98,10,0), 27, 7, 3) in
  // 28: "1a bird\n" -> 4
  let a28 = rec_res(w(wr_16_bird(a27, 0), 1, 97), 28, 8, 4) in
  // 29: "-1 bird\n" -> 4
  let a29 = rec_res(w8(a28, 0, 45,49,32,98,105,114,100,10), 29, 8, 4) in
  // 30: "256 bird\n" -> 4
  let a30 = rec_res(w(w8(a29,0,50,53,54,32,98,105,114,100),8,10), 30, 9, 4) in
  // 31: leading zero "01 bird\n" -> 4
  rec_res(w8(a30, 0, 48,49,32,98,105,114,100,10), 31, 8, 4);

fn t32_39(s:ints) -> ints =
  // 32: 33-char name -> 5
  let a32 = rec_res(w2(wr_a32(w4(s,0,49,54,32,0),3),35,97,10), 32, 37, 5) in
  // 33: invalid char '/' "16 a/b\n" -> 5
  let a33 = rec_res(w8(a32, 0, 49,54,32,97,47,98,10,0), 33, 7, 5) in
  // 34: name starts with '-' "16 -bad\n" -> 5
  let a34 = rec_res(w8(a33, 0, 49,54,32,45,98,97,100,10), 34, 8, 5) in
  // 35: name starts with '.' "16 .bad\n" -> 5
  let a35 = rec_res(w8(a34, 0, 49,54,32,46,98,97,100,10), 35, 8, 5) in
  // 36: reserved 0 wrong "0 none\n" -> 6
  let a36 = rec_res(w8(a35, 0, 48,32,110,111,110,101,10,0), 36, 7, 6) in
  // 37: reserved 1 wrong "1 bad\n" -> 6
  let a37 = rec_res(w8(a36, 0, 49,32,98,97,100,10,0,0), 37, 6, 6) in
  // 38: reserved 2 wrong "2 bad\n" -> 6
  let a38 = rec_res(w8(a37, 0, 50,32,98,97,100,10,0,0), 38, 6, 6) in
  // 39: reserved 3 wrong "3 bad\n" -> 6
  rec_res(w8(a38, 0, 51,32,98,97,100,10,0,0), 39, 6, 6);

fn t40_43(s:ints) -> ints =
  // 40: reserved 4 wrong "4 bad\n" -> 6
  let a40 = rec_res(w8(s, 0, 52,32,98,97,100,10,0,0), 40, 6, 6) in
  // 41: dup ID "16 a\n16 b\n" (10 B) -> 7
  let a41 = rec_res(w2(w8(a40,0,49,54,32,97,10,49,54,32),8,98,10), 41, 10, 7) in
  // 42: dup name "16 dup\n17 dup\n" (14 B) -> 8
  let a42 = rec_res(w(w4(w8(a41,0,49,54,32,100,117,112,10,49),8,55,32,100,117),12,112), 42, 13, 8) in
  // 43: comment-only "# x\n   \n" (8 B) -> 9
  rec_res(w8(a42, 0, 35,32,120,10,32,32,32,10), 43, 8, 9);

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
  let u6 = w(u5, 16006, 1381257298) in
  let u7 = iterate(sum_step, 44, u6) in
  let passed = r(u7, 16001) in
  w(u7, 16000, passed == 44 ? 1 : 0);
