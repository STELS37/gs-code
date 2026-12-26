// Linux iproute2 /etc/iproute2/rt_dsfield DiffServ DSCP table validator in pure GS (zero-libc ELF64)
// Single-pass printable ASCII LF/CRLF validator supporting `#` comments, blank lines,
// inline `#` comments, and `<hex_or_dec_id> <name>` entries:
//   - <id>   : hex `0x00..0xFF` / `0X00..0XFF` (1-2 hex digits) OR unsigned decimal 0..255 (no leading zero on multi-digit)
//   - <name> : length 1..32, [A-Za-z0-9_.-], must not start with '-' or '.'
//   - Rejects duplicate DSfield IDs (including hex/decimal equivalents) and duplicate names (up to 16 entries/doc)
//   - Requires at least 1 valid entry; doc_len in 1..512
// Error codes:
//   0=valid, 1=empty/oversized, 2=ctrl/DEL/bare-CR, 3=bad token count,
//   4=invalid DSfield ID, 5=invalid name, 6=duplicate DSfield ID,
//   7=duplicate name, 8=no valid entries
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
//   16000..16006: summary (all_ok, passed, 44, first_fail, group_a_passed, group_b_ok, 1381254227)

fn r(s:ints, i:int) -> int = ints_get(s, i, 0);
fn w(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);

fn is_ws(b:int) -> int = (b == 32 || b == 9) ? 1 : 0;
fn is_digit(b:int) -> int = (b >= 48 && b <= 57) ? 1 : 0;
fn is_lo(b:int) -> int = (b >= 97 && b <= 122) ? 1 : 0;
fn is_hi(b:int) -> int = (b >= 65 && b <= 90) ? 1 : 0;
fn is_alnum(b:int) -> int = (is_lo(b)==1 || is_hi(b)==1 || is_digit(b)==1) ? 1 : 0;
fn is_name_ch(b:int) -> int = (is_alnum(b)==1 || b==95 || b==46 || b==45) ? 1 : 0;

fn hex_val(b:int) -> int =
  (b >= 48 && b <= 57) ? (b - 48) :
  (b >= 65 && b <= 70) ? (b - 55) :
  (b >= 97 && b <= 102) ? (b - 87) : -1;

fn tok_s(s:ints, k:int) -> int = r(s, 1040 + k * 2);
fn tok_e(s:ints, k:int) -> int = r(s, 1040 + k * 2 + 1);
fn tok_n(s:ints, k:int) -> int = tok_e(s, k) - tok_s(s, k);

fn parse_hex(s:ints, p:int, n:int) -> int =
  let h0 = hex_val(r(s, p + 2)) in
  let h1 = hex_val(r(s, p + 3)) in
  n == 3 ? h0 :
  n == 4 ? ((h0 >= 0 && h1 >= 0) ? (h0 * 16 + h1) : -1) : -1;

fn parse_dec(s:ints, p:int, n:int) -> int =
  let d0 = r(s, p) in
  let d1 = r(s, p + 1) in
  let d2 = r(s, p + 2) in
  n == 1 ? (is_digit(d0)==1 ? (d0 - 48) : -1) :
  n == 2 ? ((d0 != 48 && is_digit(d0)==1 && is_digit(d1)==1) ? ((d0 - 48)*10 + (d1 - 48)) : -1) :
  n == 3 ? ((d0 != 48 && is_digit(d0)==1 && is_digit(d1)==1 && is_digit(d2)==1) ?
    (let v = (d0 - 48)*100 + (d1 - 48)*10 + (d2 - 48) in v <= 255 ? v : -1) : -1) : -1;

fn parse_id(s:ints, p:int, n:int) -> int =
  (n >= 2 && r(s, p) == 48 && (r(s, p + 1) == 120 || r(s, p + 1) == 88))
    ? parse_hex(s, p, n)
    : parse_dec(s, p, n);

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

// Pure-int line validation -> 0 if valid, else error code 3..7
fn line_err(s:ints) -> int =
  let tc = r(s, 1014) in
  tc == 0 ? 0 :
  tc != 2 ? 3 :
  let id_p = tok_s(s, 0) in
  let id_n = tok_n(s, 0) in
  let nm_p = tok_s(s, 1) in
  let nm_n = tok_n(s, 1) in
  let id = parse_id(s, id_p, id_n) in
  id < 0 ? 4 :
  valid_name(s, nm_p, nm_n) == 0 ? 5 :
  let gen = r(s, 1016) in
  r(s, 2000 + id) == gen ? 6 :
  let h = hash_tok(s, nm_p, nm_n) in
  dup_name(s, h, gen) == 1 ? 7 : 0;

fn commit_valid_line(s:ints) -> ints =
  let id = parse_id(s, tok_s(s, 0), tok_n(s, 0)) in
  let h = hash_tok(s, tok_s(s, 1), tok_n(s, 1)) in
  let gen = r(s, 1016) in
  let cnt = r(s, 1015) in
  let slot = cnt & 15 in
  let s1 = w(s, 2000 + id, gen) in
  let s2 = w(s1, 2300 + slot, h) in
  let s3 = w(s2, 2320 + slot, gen) in
  w(s3, 1015, cnt + 1);

fn reset_line(s:ints) -> ints =
  let s1 = w(s, 1011, 0) in
  let s2 = w(s1, 1012, 0) in
  w(s2, 1014, 0);

fn apply_line_ok(s:ints, tc:int) -> ints =
  let s1 = tc == 2 ? commit_valid_line(s) : s in
  reset_line(s1);

fn finish_tok(s:ints, i:int) -> ints =
  let tc = r(s, 1014) in
  let s1 = w(s, 1011, 0) in
  tc <= 3 ? w(s1, 1040 + (tc - 1) * 2 + 1, i) : s1;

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
  tc < 3 ? w(s2, 1040 + tc * 2, i) : s2;

fn start_comment(s:ints, i:int) -> ints =
  let s1 = r(s, 1011) == 1 ? finish_tok(s, i) : s in
  w(s1, 1012, 1);

// Action code: 0=noop, 1=end_line(i-1)+clr_cr, 2=err2, 3=set_cr, 4=end_line(i), 5=comment, 6=finish_tok, 7=start_tok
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
  let new_err = err != 0 ? err : cnt == 0 ? 8 : 0 in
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

// "0x10 af11\n" (10 B)
fn wr_af11(s:ints, p:int) -> ints =
  w2(w8(s,p,48,120,49,48,32,97,102,49),p+8,49,10);

fn t00_07(s:ints) -> ints =
  // 0: "0x00 default\n" (13 B)
  let a0 = rec_res(w(w4(w8(s,0,48,120,48,48,32,100,101,102),8,97,117,108,116),12,10), 0, 13, 0) in
  // 1: "0x08 cs1\n" (9 B)
  let a1 = rec_res(w(w8(a0,0,48,120,48,56,32,99,115,49),8,10), 1, 9, 0) in
  // 2: "0x10 af11\n" (10 B)
  let a2 = rec_res(wr_af11(a1, 0), 2, 10, 0) in
  // 3: "0x2e ef\n" (8 B)
  let a3 = rec_res(w8(a2,0,48,120,50,101,32,101,102,10), 3, 8, 0) in
  // 4: "0xFF max\n" (9 B)
  let a4 = rec_res(w(w8(a3,0,48,120,70,70,32,109,97,120),8,10), 4, 9, 0) in
  // 5: "0x0 zero\n" (9 B)
  let a5 = rec_res(w(w8(a4,0,48,120,48,32,122,101,114,111),8,10), 5, 9, 0) in
  // 6: "0X1a af13\n" (10 B)
  let a6 = rec_res(w2(w8(a5,0,48,88,49,97,32,97,102,49),8,51,10), 6, 10, 0) in
  // 7: "0x0A cs1_a\n" (11 B)
  rec_res(w(w2(w8(a6,0,48,120,48,65,32,99,115,49),8,95,97),10,10), 7, 11, 0);

fn t08_15(s:ints) -> ints =
  // 8: "0 default\n" (10 B)
  let a8 = rec_res(w2(w8(s,0,48,32,100,101,102,97,117,108),8,116,10), 8, 10, 0) in
  // 9: "16 af11\n" (8 B)
  let a9 = rec_res(w8(a8,0,49,54,32,97,102,49,49,10), 9, 8, 0) in
  // 10: "255 top\n" (8 B)
  let a10 = rec_res(w8(a9,0,50,53,53,32,116,111,112,10), 10, 8, 0) in
  // 11: "0x10 af11\n32 cs2\n" (17 B)
  let b1 = wr_af11(a10, 0) in
  let a11 = rec_res(w(w2(w4(b1,10,51,50,32,99),14,115,50),16,10), 11, 17, 0) in
  // 12: CRLF "0x10 a\r\n0x20 b\r\n" (16 B)
  let a12 = rec_res(w8(w8(a11,0,48,120,49,48,32,97,13,10),8,48,120,50,48,32,98,13,10), 12, 16, 0) in
  // 13: "  \t0x10\t  af11  \n" (17 B)
  let c1 = w8(a12,0,32,32,9,48,120,49,48,9) in
  let a13 = rec_res(w(w8(c1,8,32,32,97,102,49,49,32,32),16,10), 13, 17, 0) in
  // 14: "# h\n0x10 af11\n# e\n" (18 B)
  let d1 = wr_af11(w4(a13,0,35,32,104,10), 4) in
  let a14 = rec_res(w4(d1,14,35,32,101,10), 14, 18, 0) in
  // 15: "\n0x10 af11\n\n32 cs2\n" (19 B)
  let e1 = w(wr_af11(w(a14,0,10), 1), 11, 10) in
  rec_res(w(w2(w4(e1,12,51,50,32,99),16,115,50),18,10), 15, 19, 0);

fn t16_23(s:ints) -> ints =
  // 16: no trailing LF "0x10 af11" (9 B)
  let a16 = rec_res(wr_af11(s, 0), 16, 9, 0) in
  // 17: inline comment "0x10 af11 # ok\n" (15 B)
  let a17 = rec_res(w2(w4(w(wr_af11(a16,0),9,32),10,35,32,111,107),14,10,0), 17, 15, 0) in
  // 18: 32-char name "0x10 " + 32*'a' + "\n" (38 B)
  let a18 = rec_res(w(wr_a32(w4(w(a17,0,48),1,120,49,48,32), 5), 37, 10), 18, 38, 0) in
  // 19: "0x1c edge.a-1\n0x24 Core_B\n" (26 B)
  let f1 = w8(a18,0,48,120,49,99,32,101,100,103) in
  let f2 = w8(f1,8,101,46,97,45,49,10,48,120) in
  let f3 = w8(f2,16,50,52,32,67,111,114,101,95) in
  let a19 = rec_res(w2(f3,24,66,10), 19, 26, 0) in
  // 20: empty -> 1
  let a20 = rec_res(a19, 20, 0, 1) in
  // 21: oversized (513) -> 1
  let a21 = rec_res(a20, 21, 513, 1) in
  // 22: NUL byte "0x10\x00a\n" -> 2
  let a22 = rec_res(w(wr_af11(a21,0),4,0), 22, 10, 2) in
  // 23: bare CR "0x10 a\r16 b\n" (12 B) -> 2
  rec_res(w4(w8(a22,0,48,120,49,48,32,97,13,49),8,54,32,98,10), 23, 12, 2);

fn t24_31(s:ints) -> ints =
  // 24: ctrl 0x01 -> 2
  let a24 = rec_res(w(wr_af11(s,0),4,1), 24, 10, 2) in
  // 25: DEL 0x7f -> 2
  let a25 = rec_res(w(wr_af11(a24,0),4,127), 25, 10, 2) in
  // 26: 1 token "0x10\n" (5 B) -> 3
  let a26 = rec_res(w(w4(a25,0,48,120,49,48),4,10), 26, 5, 3) in
  // 27: 3 tokens "0x10 a b\n" (9 B) -> 3
  let a27 = rec_res(w(w8(a26,0,48,120,49,48,32,97,32,98),8,10), 27, 9, 3) in
  // 28: malformed hex "0x a\n" (5 B) -> 4
  let a28 = rec_res(w(w4(a27,0,48,120,32,97),4,10), 28, 5, 4) in
  // 29: malformed hex "0x100 a\n" (8 B) -> 4
  let a29 = rec_res(w8(a28,0,48,120,49,48,48,32,97,10), 29, 8, 4) in
  // 30: malformed hex "0x1g a\n" (7 B) -> 4
  let a30 = rec_res(w8(a29,0,48,120,49,103,32,97,10,0), 30, 7, 4) in
  // 31: malformed hex "0xGG a\n" (7 B) -> 4
  rec_res(w8(a30,0,48,120,71,71,32,97,10,0), 31, 7, 4);

fn t32_39(s:ints) -> ints =
  // 32: leading zero dec "01 a\n" (5 B) -> 4
  let a32 = rec_res(w(w4(s,0,48,49,32,97),4,10), 32, 5, 4) in
  // 33: leading zero dec "00 a\n" (5 B) -> 4
  let a33 = rec_res(w(w4(a32,0,48,48,32,97),4,10), 33, 5, 4) in
  // 34: out of range dec "256 a\n" (6 B) -> 4
  let a34 = rec_res(w8(a33,0,50,53,54,32,97,10,0,0), 34, 6, 4) in
  // 35: negative dec "-1 a\n" (5 B) -> 4
  let a35 = rec_res(w(w4(a34,0,45,49,32,97),4,10), 35, 5, 4) in
  // 36: 33-char name -> 5
  let a36 = rec_res(w2(wr_a32(w4(w(a35,0,48),1,120,49,48,32), 5), 37, 97, 10), 36, 39, 5) in
  // 37: invalid char '/' "0x10 a/b\n" (9 B) -> 5
  let a37 = rec_res(w(w8(a36,0,48,120,49,48,32,97,47,98),8,10), 37, 9, 5) in
  // 38: name starts with '-' "0x10 -bad\n" (10 B) -> 5
  let a38 = rec_res(w2(w8(a37,0,48,120,49,48,32,45,98,97),8,100,10), 38, 10, 5) in
  // 39: name starts with '.' "0x10 .bad\n" (10 B) -> 5
  rec_res(w2(w8(a38,0,48,120,49,48,32,46,98,97),8,100,10), 39, 10, 5);

fn t40_43(s:ints) -> ints =
  // 40: dup hex ID "0x10 a\n0x10 b\n" (14 B) -> 6
  let a40 = rec_res(w2(w4(w8(s,0,48,120,49,48,32,97,10,48),8,120,49,48,32),12,98,10), 40, 14, 6) in
  // 41: dup hex/dec ID "0x10 a\n16 b\n" (12 B) -> 6
  let a41 = rec_res(w4(w8(a40,0,48,120,49,48,32,97,10,49),8,54,32,98,10), 41, 12, 6) in
  // 42: dup name "0x10 dup\n0x20 dup\n" (18 B) -> 7
  let g1 = w8(a41,0,48,120,49,48,32,100,117,112) in
  let g2 = w8(g1,8,10,48,120,50,48,32,100,117) in
  let a42 = rec_res(w2(g2,16,112,10), 42, 18, 7) in
  // 43: comment-only "# x\n   \n" (8 B) -> 8
  rec_res(w8(a42,0,35,32,120,10,32,32,32,10), 43, 8, 8);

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
  let u6 = w(u5, 16006, 1381254227) in
  let u7 = iterate(sum_step, 44, u6) in
  let passed = r(u7, 16001) in
  w(u7, 16000, passed == 44 ? 1 : 0);
