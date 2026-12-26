// Linux iproute2 /etc/iproute2/rt_realms routing realms table validator in pure GS (zero-libc ELF64)
// Single-pass printable ASCII LF/CRLF validator supporting `#` comments, blank lines,
// inline `#` comments, and `<id> <name>` entries:
//   - <id>   : unsigned decimal 0..255 (no sign, no leading zero on multi-digit)
//   - <name> : length 1..32, [A-Za-z0-9_.-], must not start with '-' or '.'
//   - Reserved canonical ID: 0=unknown
//   - Rejects duplicate realm IDs and duplicate realm names (up to 16 entries/doc)
//   - Requires at least 1 valid entry; doc_len in 1..512
// Error codes:
//   0=valid, 1=empty/oversized, 2=ctrl/DEL/bare-CR, 3=bad token count,
//   4=invalid realm ID, 5=invalid realm name, 6=reserved ID mismatch,
//   7=duplicate realm ID, 8=duplicate realm name, 9=no valid entries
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
//   16000..16006: summary (all_ok, passed, 44, first_fail, group_a_passed, group_b_ok, 1381257804)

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
fn eq7(s:ints, p:int, a:int, b:int, c:int, d:int, e:int, f:int, g:int) -> int =
  (eq4(s,p,a,b,c,d)==1 && r(s,p+4)==e && r(s,p+5)==f && r(s,p+6)==g) ? 1 : 0;

fn is_unknown(s:ints, p:int, n:int) -> int =
  (n == 7 && eq7(s,p,117,110,107,110,111,119,110)==1) ? 1 : 0;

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
  id == 0 ? is_unknown(s,p,n) : 1;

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
// "10 wan\n" (7 B)
fn wr_10_wan(s:ints, p:int) -> ints = w8(s,p,49,48,32,119,97,110,10,0);
// "0 unknown\n" (10 B)
fn wr_unknown(s:ints, p:int) -> ints = w2(w8(s,p,48,32,117,110,107,110,111,119),p+8,110,10);

fn t00_07(s:ints) -> ints =
  let a0 = rec_res(wr_10_wan(s, 0), 0, 7, 0) in
  let a1 = rec_res(wr_unknown(a0, 0), 1, 10, 0) in
  // 2: "0 unknown\n10 wan\n" (17 B)
  let a2 = rec_res(wr_10_wan(wr_unknown(a1, 0), 10), 2, 17, 0) in
  // 3: "1 lan\n" (6 B)
  let a3 = rec_res(w8(a2, 0, 49,32,108,97,110,10,0,0), 3, 6, 0) in
  // 4: "2 dmz\n" (6 B)
  let a4 = rec_res(w8(a3, 0, 50,32,100,109,122,10,0,0), 4, 6, 0) in
  // 5: "255 mgmt\n" (9 B)
  let a5 = rec_res(w(w8(a4,0,50,53,53,32,109,103,109,116),8,10), 5, 9, 0) in
  // 6: "100 rlm_1\n101 rlm2\n" (19 B)
  let b1 = w8(a5, 0, 49,48,48,32,114,108,109,95) in
  let b2 = w8(b1, 8, 49,10,49,48,49,32,114,108) in
  let a6 = rec_res(w(w2(b2,16,109,50),18,10), 6, 19, 0) in
  // 7: "200 edge.a-1\n" (13 B)
  rec_res(w(w4(w8(a6,0,50,48,48,32,101,100,103,101),8,46,97,45,49),12,10), 7, 13, 0);

fn t08_15(s:ints) -> ints =
  // 8: CRLF "10 wan\r\n11 lan\r\n" (16 B)
  let a8 = rec_res(w8(w8(s,0,49,48,32,119,97,110,13,10),8,49,49,32,108,97,110,13,10), 8, 16, 0) in
  // 9: "  \t10\t  wan  \n" (14 B)
  let c1 = w8(a8, 0, 32,32,9,49,48,9,32,32) in
  let a9 = rec_res(w2(w4(c1,8,119,97,110,32),12,32,10), 9, 14, 0) in
  // 10: "# hdr\n10 wan\n# end\n" (19 B)
  let d1 = w8(a9, 0, 35,32,104,100,114,10,49,48) in
  let d2 = w8(d1, 8, 32,119,97,110,10,35,32,101) in
  let a10 = rec_res(w(w2(d2,16,110,100),18,10), 10, 19, 0) in
  // 11: "\n10 wan\n\n0 unknown\n" (19 B)
  let e1 = wr_unknown(w(wr_10_wan(a10, 1), 8, 10), 9) in
  let a11 = rec_res(w(e1, 0, 10), 11, 19, 0) in
  // 12: no trailing LF "10 wan" (6 B)
  let a12 = rec_res(wr_10_wan(a11, 0), 12, 6, 0) in
  // 13: inline comment "10 wan # ok\n" (12 B)
  let a13 = rec_res(w4(w8(a12,0,49,48,32,119,97,110,32,35),8,32,111,107,10), 13, 12, 0) in
  // 14: "5 low\n" (6 B)
  let a14 = rec_res(w8(a13,0,53,32,108,111,119,10,0,0), 14, 6, 0) in
  // 15: "252 mid\n" (8 B)
  rec_res(w8(a14,0,50,53,50,32,109,105,100,10), 15, 8, 0);

fn t16_23(s:ints) -> ints =
  // 16: 32-char name "10 " + 32*'a' + "\n" (36 B)
  let a16 = rec_res(w(wr_a32(w4(s,0,49,48,32,0),3),35,10), 16, 36, 0) in
  // 17: "50 Core_RLM-9\n" (14 B)
  let a17 = rec_res(w2(w4(w8(a16,0,53,48,32,67,111,114,101,95),8,82,76,77,45),12,57,10), 17, 14, 0) in
  // 18: "# c\r\n\r\n10 wan\r\n" (15 B)
  let a18 = rec_res(w(w4(w2(w8(a17,0,35,32,99,13,10,13,10,49),8,48,32),10,119,97,110,13),14,10), 18, 15, 0) in
  // 19: "200 b\n10 a\n150 c\n" (17 B)
  let d1 = w8(a18, 0, 50,48,48,32,98,10,49,48) in
  let d2 = w8(d1, 8, 32,97,10,49,53,48,32,99) in
  let a19 = rec_res(w(d2, 16, 10), 19, 17, 0) in
  // 20: empty -> 1
  let a20 = rec_res(a19, 20, 0, 1) in
  // 21: oversized (513) -> 1
  let a21 = rec_res(a20, 21, 513, 1) in
  // 22: NUL byte -> 2
  let a22 = rec_res(w(wr_10_wan(a21, 0), 3, 0), 22, 7, 2) in
  // 23: bare CR "10 a\r11 b\n" (10 B) -> 2
  rec_res(w2(w8(a22,0,49,48,32,97,13,49,49,32),8,98,10), 23, 10, 2);

fn t24_31(s:ints) -> ints =
  // 24: ctrl 0x01 -> 2
  let a24 = rec_res(w(wr_10_wan(s, 0), 3, 1), 24, 7, 2) in
  // 25: DEL 0x7f -> 2
  let a25 = rec_res(w(wr_10_wan(a24, 0), 3, 127), 25, 7, 2) in
  // 26: 1 token "10\n" -> 3
  let a26 = rec_res(w4(a25, 0, 49,48,10,0), 26, 3, 3) in
  // 27: 3 tokens "10 a b\n" -> 3
  let a27 = rec_res(w8(a26, 0, 49,48,32,97,32,98,10,0), 27, 7, 3) in
  // 28: "1a wan\n" -> 4
  let a28 = rec_res(w(wr_10_wan(a27, 0), 1, 97), 28, 7, 4) in
  // 29: "-1 wan\n" -> 4
  let a29 = rec_res(w8(a28, 0, 45,49,32,119,97,110,10,0), 29, 7, 4) in
  // 30: "256 wan\n" -> 4
  let a30 = rec_res(w8(a29,0,50,53,54,32,119,97,110,10), 30, 8, 4) in
  // 31: "999 wan\n" -> 4
  rec_res(w8(a30,0,57,57,57,32,119,97,110,10), 31, 8, 4);

fn t32_39(s:ints) -> ints =
  // 32: leading zero "01 wan\n" -> 4
  let a32 = rec_res(w8(s, 0, 48,49,32,119,97,110,10,0), 32, 7, 4) in
  // 33: 33-char name -> 5
  let a33 = rec_res(w2(wr_a32(w4(a32,0,49,48,32,0),3),35,97,10), 33, 37, 5) in
  // 34: invalid char '/' "10 a/b\n" -> 5
  let a34 = rec_res(w8(a33, 0, 49,48,32,97,47,98,10,0), 34, 7, 5) in
  // 35: name starts with '-' "10 -bad\n" -> 5
  let a35 = rec_res(w8(a34, 0, 49,48,32,45,98,97,100,10), 35, 8, 5) in
  // 36: name starts with '.' "10 .bad\n" -> 5
  let a36 = rec_res(w8(a35, 0, 49,48,32,46,98,97,100,10), 36, 8, 5) in
  // 37: reserved 0 wrong "0 none\n" -> 6
  let a37 = rec_res(w8(a36, 0, 48,32,110,111,110,101,10,0), 37, 7, 6) in
  // 38: reserved 0 wrong "0 main\n" -> 6
  let a38 = rec_res(w8(a37, 0, 48,32,109,97,105,110,10,0), 38, 7, 6) in
  // 39: reserved 0 wrong "0 Unknown\n" -> 6
  rec_res(w2(w8(a38, 0, 48,32,85,110,107,110,111,119), 8, 110,10), 39, 10, 6);

fn t40_43(s:ints) -> ints =
  // 40: dup ID "10 a\n10 b\n" (10 B) -> 7
  let a40 = rec_res(w2(w8(s,0,49,48,32,97,10,49,48,32),8,98,10), 40, 10, 7) in
  // 41: dup reserved ID "0 unknown\n0 unknown\n" (20 B) -> 7
  let a41 = rec_res(wr_unknown(wr_unknown(a40, 0), 10), 41, 20, 7) in
  // 42: dup name "10 dup\n11 dup\n" (14 B) -> 8
  let a42 = rec_res(w(w4(w8(a41,0,49,48,32,100,117,112,10,49),8,49,32,100,117),12,112), 42, 13, 8) in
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
  let u6 = w(u5, 16006, 1381257804) in
  let u7 = iterate(sum_step, 44, u6) in
  let passed = r(u7, 16001) in
  w(u7, 16000, passed == 44 ? 1 : 0);
