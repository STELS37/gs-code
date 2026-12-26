// Adobe Font Metrics (.AFM) Header, FontBBox & CharMetrics Validator Gate
// Standalone deterministic Pure-GS zero-libc gate (44 checks).
// Strict single-use linear s:ints, flat iterate(...) (zero nested iterate),
// zero recursion, zero signed i32 bit-31 shifts, zero reserved keyword "record",
// zero eager ints_set inside nested ternaries.
//
// Region ABI (8192 i32 words = 32768 B LE):
//   s[0..1023]    : input .AFM ASCII bytes (up to 1024 B)
//   s[1024..1063] : parser state & outputs
//     1024=err, 1025=line_start, 1026=line_len, 1027=line_cnt,
//     1028=saw_cr, 1029=saw_start, 1030=ver_code(20,30,40,41),
//     1031=saw_fontname, 1032=saw_bbox, 1033=bbox_bad,
//     1034=in_cm(0=before,1=in,2=closed), 1035=cm_expected,
//     1036=cm_seen, 1037=saw_end, 1038=bad_cm_hdr,
//     1039=byte_err, 1040=len_err, 1041=too_many_lines, 1042=in_len,
//     1043=p3_line, 1044=p3_col, 1045=p3_flags, 1046=p3_last,
//     1047=p3_bad, 1048=bad_fn, 1049=llx, 1050=lly, 1051=urx, 1052=ury,
//     1053=t_pos, 1054=t_val, 1055=t_ok, 1056=t_neg,
//     1057=bad_start, 1058=cm_mismatch, 1059=saw_post_end
//   s[2048..2111] : (start, len) for up to 32 lines
//   s[2176..2207] : is_cm_line[0..31]
//   s[7936..7943] : (overall_ok, passed, total, last_fail, hdr_ok, fmt_ok, abi_ver=1, magic=0x41464D31)
//   s[7944..7987] : per-check PASS(1)/FAIL(0) flags (0..43)
//
// Error codes (s[1024]):
//   0  = OK
//   1  = truncated / empty input
//   2  = control / non-ASCII byte or lone CR
//   3  = line length > 128 bytes
//   4  = missing or invalid StartFontMetrics header/version (2.0/3.0/4.0/4.1)
//   5  = missing or invalid FontName token
//   6  = missing, malformed, or inverted FontBBox (llx<=urx, lly<=ury)
//   7  = malformed StartCharMetrics <N> header
//   8  = unclosed StartCharMetrics (missing EndCharMetrics)
//   9  = glyph metric count mismatch vs StartCharMetrics <N>
//   10 = malformed glyph metric line (expected "C <code> ; WX <w> ; N <name> ;")
//   11 = missing EndFontMetrics terminator

// ---------------------------------------------------------------------------
// Low-level strictly linear helpers
// ---------------------------------------------------------------------------
fn r(s:ints, i:int) -> int = ints_get(s, i, 0);
fn w(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);
fn u8(s:ints, i:int) -> int = r(s, i) & 255;

fn zero_step(s:ints, i:int, base:int) -> ints = w(s, base + i, 0);
fn zero_range(s:ints, base:int, n:int) -> ints = iterate(zero_step, n, s, base);

// ---------------------------------------------------------------------------
// Pass 1: Byte scan (printable ASCII 0x20..0x7E, CR/LF, line_len<=128, lines<=32)
// ---------------------------------------------------------------------------
fn push_line(s:ints, start:int, len:int) -> ints =
  let lc = r(s, 1027) in
  lc >= 32 ? w(s, 1041, 1) :
  w(w(w(s, 2048 + lc * 2, start), 2048 + lc * 2 + 1, len), 1027, lc + 1);

fn p1_lf(s:ints, i:int) -> ints =
  let s1 = push_line(s, r(s, 1025), r(s, 1026)) in
  w(w(w(s1, 1025, i + 1), 1026, 0), 1028, 0);

fn p1_cr(s:ints) -> ints =
  r(s, 1028) == 1 ? w(s, 1039, 1) : w(s, 1028, 1);

fn p1_char(s:ints, c:int) -> ints =
  let s1 = r(s, 1028) == 1 ? w(s, 1039, 1) : s in
  let bad = (c < 32 || c > 126) ? 1 : 0 in
  let l = r(s1, 1026) in
  let s2 = bad == 1 ? w(s1, 1039, 1) : s1 in
  l >= 128 ? w(s2, 1040, 1) : w(s2, 1026, l + 1);

fn p1_step(s:ints, i:int, _d:int) -> ints =
  let c = u8(s, i) in
  c == 10 ? p1_lf(s, i) : (c == 13 ? p1_cr(s) : p1_char(s, c));

fn p1_finish(s:ints) -> ints =
  let s1 = r(s, 1028) == 1 ? w(s, 1039, 1) : s in
  r(s1, 1026) > 0 ? push_line(s1, r(s1, 1025), r(s1, 1026)) : s1;

// ---------------------------------------------------------------------------
// Unrolled integer parser (zero iterate, up to 6 digits)
// ---------------------------------------------------------------------------
fn is_dig(c:int) -> int = (c >= 48 && c <= 57) ? 1 : 0;

fn dig_step(s:ints, end:int) -> ints =
  let p = r(s, 1053) in
  (p < end && is_dig(u8(s, p)) == 1)
    ? w(w(w(s, 1054, r(s, 1054) * 10 + (u8(s, p) - 48)), 1053, p + 1), 1055, 1)
    : s;

fn rd_uint_from(s:ints, pos:int, end:int) -> ints =
  let s0 = w(w(w(w(s, 1053, pos), 1054, 0), 1055, 0), 1056, 0) in
  dig_step(dig_step(dig_step(dig_step(dig_step(dig_step(s0, end), end), end), end), end), end);

fn rd_sint_from(s:ints, pos:int, end:int) -> ints =
  let neg = (pos < end && u8(s, pos) == 45) ? 1 : 0 in
  let s0 = w(w(w(w(s, 1053, pos + neg), 1054, 0), 1055, 0), 1056, neg) in
  let s1 = dig_step(dig_step(dig_step(dig_step(dig_step(dig_step(s0, end), end), end), end), end), end) in
  r(s1, 1056) == 1 ? w(s1, 1054, 0 - r(s1, 1054)) : s1;

// ---------------------------------------------------------------------------
// Exact keyword prefix matchers (zero iterate)
// ---------------------------------------------------------------------------
fn m_start_fm(s:ints, o:int, len:int) -> int =
  (len >= 17 &&
   u8(s, o)==83 && u8(s, o+1)==116 && u8(s, o+2)==97 && u8(s, o+3)==114 &&
   u8(s, o+4)==116 && u8(s, o+5)==70 && u8(s, o+6)==111 && u8(s, o+7)==110 &&
   u8(s, o+8)==116 && u8(s, o+9)==77 && u8(s, o+10)==101 && u8(s, o+11)==116 &&
   u8(s, o+12)==114 && u8(s, o+13)==105 && u8(s, o+14)==99 && u8(s, o+15)==115 &&
   u8(s, o+16)==32) ? 1 : 0;

fn parse_ver(s:ints, o:int, len:int) -> int =
  (len == 20 && u8(s, o+18) == 46 && u8(s, o+19) == 48)
    ? (u8(s, o+17) == 50 ? 20 : (u8(s, o+17) == 51 ? 30 : (u8(s, o+17) == 52 ? 40 : 0)))
    : ((len == 20 && u8(s, o+17) == 52 && u8(s, o+18) == 46 && u8(s, o+19) == 49) ? 41 : 0);

fn m_fontname(s:ints, o:int, len:int) -> int =
  (len >= 9 &&
   u8(s, o)==70 && u8(s, o+1)==111 && u8(s, o+2)==110 && u8(s, o+3)==116 &&
   u8(s, o+4)==78 && u8(s, o+5)==97 && u8(s, o+6)==109 && u8(s, o+7)==101 &&
   u8(s, o+8)==32) ? 1 : 0;

fn m_fontbbox(s:ints, o:int, len:int) -> int =
  (len >= 9 &&
   u8(s, o)==70 && u8(s, o+1)==111 && u8(s, o+2)==110 && u8(s, o+3)==116 &&
   u8(s, o+4)==66 && u8(s, o+5)==66 && u8(s, o+6)==111 && u8(s, o+7)==120 &&
   u8(s, o+8)==32) ? 1 : 0;

fn m_start_cm(s:ints, o:int, len:int) -> int =
  (len >= 17 &&
   u8(s, o)==83 && u8(s, o+1)==116 && u8(s, o+2)==97 && u8(s, o+3)==114 &&
   u8(s, o+4)==116 && u8(s, o+5)==67 && u8(s, o+6)==104 && u8(s, o+7)==97 &&
   u8(s, o+8)==114 && u8(s, o+9)==77 && u8(s, o+10)==101 && u8(s, o+11)==116 &&
   u8(s, o+12)==114 && u8(s, o+13)==105 && u8(s, o+14)==99 && u8(s, o+15)==115 &&
   u8(s, o+16)==32) ? 1 : 0;

fn m_end_cm(s:ints, o:int, len:int) -> int =
  (len == 14 &&
   u8(s, o)==69 && u8(s, o+1)==110 && u8(s, o+2)==100 && u8(s, o+3)==67 &&
   u8(s, o+4)==104 && u8(s, o+5)==97 && u8(s, o+6)==114 && u8(s, o+7)==77 &&
   u8(s, o+8)==101 && u8(s, o+9)==116 && u8(s, o+10)==114 && u8(s, o+11)==105 &&
   u8(s, o+12)==99 && u8(s, o+13)==115) ? 1 : 0;

fn m_end_fm(s:ints, o:int, len:int) -> int =
  (len == 14 &&
   u8(s, o)==69 && u8(s, o+1)==110 && u8(s, o+2)==100 && u8(s, o+3)==70 &&
   u8(s, o+4)==111 && u8(s, o+5)==110 && u8(s, o+6)==116 && u8(s, o+7)==77 &&
   u8(s, o+8)==101 && u8(s, o+9)==116 && u8(s, o+10)==114 && u8(s, o+11)==105 &&
   u8(s, o+12)==99 && u8(s, o+13)==115) ? 1 : 0;

// ---------------------------------------------------------------------------
// Pass 2: Line-level directive validator (zero iterate inside callback)
// ---------------------------------------------------------------------------
fn h_start_fm(s:ints, o:int, len:int) -> ints =
  let vc = parse_ver(s, o, len) in
  vc == 0 ? w(s, 1057, 1) : w(w(s, 1029, 1), 1030, vc);

fn h_fontname(s:ints, o:int, len:int) -> ints =
  (len <= 9 || u8(s, o + 9) == 32) ? w(s, 1048, 1) : w(s, 1031, 1);

fn h_bbox(s:ints, o:int, len:int) -> ints =
  let end = o + len in
  let s1 = rd_sint_from(s, o + 9, end) in
  let ok1 = r(s1, 1055) in let llx = r(s1, 1054) in let p1 = r(s1, 1053) in
  let sp1 = (p1 < end && u8(s1, p1) == 32) ? 1 : 0 in
  let s2 = rd_sint_from(s1, p1 + 1, end) in
  let ok2 = r(s2, 1055) in let lly = r(s2, 1054) in let p2 = r(s2, 1053) in
  let sp2 = (p2 < end && u8(s2, p2) == 32) ? 1 : 0 in
  let s3 = rd_sint_from(s2, p2 + 1, end) in
  let ok3 = r(s3, 1055) in let urx = r(s3, 1054) in let p3 = r(s3, 1053) in
  let sp3 = (p3 < end && u8(s3, p3) == 32) ? 1 : 0 in
  let s4 = rd_sint_from(s3, p3 + 1, end) in
  let ok4 = r(s4, 1055) in let ury = r(s4, 1054) in let p4 = r(s4, 1053) in
  let ok_all = (ok1 == 1 && ok2 == 1 && ok3 == 1 && ok4 == 1) ? 1 : 0 in
  let sp_all = (sp1 == 1 && sp2 == 1 && sp3 == 1 && p4 == end) ? 1 : 0 in
  let good = (ok_all == 1 && sp_all == 1 && llx <= urx && lly <= ury) ? 1 : 0 in
  let s5 = w(w(w(w(s4, 1049, llx), 1050, lly), 1051, urx), 1052, ury) in
  good == 1 ? w(s5, 1032, 1) : w(s5, 1033, 1);

fn h_start_cm(s:ints, o:int, len:int) -> ints =
  let end = o + len in
  let s1 = rd_uint_from(s, o + 17, end) in
  let good = (r(s1, 1055) == 1 && r(s1, 1053) == end && r(s1, 1034) == 0) ? 1 : 0 in
  good == 1 ? w(w(w(s1, 1034, 1), 1035, r(s1, 1054)), 1036, 0) : w(s1, 1038, 1);

fn h_end_cm(s:ints) -> ints =
  r(s, 1034) != 1 ? w(s, 1038, 1) :
  (r(s, 1036) != r(s, 1035) ? w(w(s, 1034, 2), 1058, 1) : w(s, 1034, 2));

fn h_cm_line(s:ints, idx:int) -> ints =
  w(w(s, 2176 + idx, 1), 1036, r(s, 1036) + 1);

fn p2_line(s:ints, idx:int, _d:int) -> ints =
  let o = r(s, 2048 + idx * 2) in
  let len = r(s, 2048 + idx * 2 + 1) in
  idx == 0 ? (m_start_fm(s, o, len) == 1 ? h_start_fm(s, o, len) : w(s, 1057, 1)) :
  (r(s, 1034) == 1
    ? (m_end_cm(s, o, len) == 1 ? h_end_cm(s) : h_cm_line(s, idx))
    : (m_fontname(s, o, len) == 1 ? h_fontname(s, o, len) :
      (m_fontbbox(s, o, len) == 1 ? h_bbox(s, o, len) :
      (m_start_cm(s, o, len) == 1 ? h_start_cm(s, o, len) :
      (m_end_fm(s, o, len) == 1 ? w(s, 1037, 1) : s)))));

// ---------------------------------------------------------------------------
// Pass 3: Glyph metric line validator ("C <code> ; WX <w> ; N <name> ;")
// ---------------------------------------------------------------------------
fn is_wx_at(s:ints, i:int) -> int =
  (u8(s, i)==59 && u8(s, i+1)==32 && u8(s, i+2)==87 && u8(s, i+3)==88 && u8(s, i+4)==32) ? 1 : 0;

fn is_n_at(s:ints, i:int) -> int =
  (u8(s, i)==59 && u8(s, i+1)==32 && u8(s, i+2)==78 && u8(s, i+3)==32) ? 1 : 0;

fn p3_end_line(s:ints) -> ints =
  let li = r(s, 1043) in
  let is_cm = r(s, 2176 + li) in
  let fl = r(s, 1045) in
  let last = r(s, 1046) in
  let ok = (fl == 7 && last == 59) ? 1 : 0 in
  let s1 = (is_cm == 1 && ok == 0) ? w(s, 1047, 1) : s in
  w(w(w(w(s1, 1043, li + 1), 1044, 0), 1045, 0), 1046, 0);

fn p3_char(s:ints, i:int, c:int) -> ints =
  let li = r(s, 1043) in
  let is_cm = r(s, 2176 + li) in
  let col = r(s, 1044) in
  let fl = r(s, 1045) in
  let nf0 = (is_cm == 1 && col == 0 && c == 67 && u8(s, i + 1) == 32) ? (fl | 1) : fl in
  let nf1 = (is_cm == 1 && is_wx_at(s, i) == 1) ? (nf0 | 2) : nf0 in
  let nf2 = (is_cm == 1 && is_n_at(s, i) == 1) ? (nf1 | 4) : nf1 in
  w(w(w(s, 1044, col + 1), 1045, nf2), 1046, c);

fn p3_step(s:ints, i:int, _d:int) -> ints =
  let c = u8(s, i) in
  c == 10 ? p3_end_line(s) : (c == 13 ? s : p3_char(s, i, c));

fn p3_finish(s:ints) -> ints =
  r(s, 1044) > 0 ? p3_end_line(s) : s;

// ---------------------------------------------------------------------------
// Top-level AFM validator
// ---------------------------------------------------------------------------
fn decide_err(s:ints) -> int =
  r(s, 1039) != 0 ? 2 :
  (r(s, 1040) != 0 ? 3 :
  (r(s, 1041) != 0 ? 3 :
  ((r(s, 1029) != 1 || r(s, 1057) != 0) ? 4 :
  ((r(s, 1031) != 1 || r(s, 1048) != 0) ? 5 :
  ((r(s, 1032) != 1 || r(s, 1033) != 0) ? 6 :
  (r(s, 1038) != 0 ? 7 :
  (r(s, 1034) == 1 ? 8 :
  (r(s, 1058) != 0 ? 9 :
  (r(s, 1047) != 0 ? 10 :
  (r(s, 1037) != 1 ? 11 :
  (r(s, 1034) != 2 ? 7 : 0)))))))))));

fn parse_afm(s:ints, n:int) -> ints =
  let s0 = w(zero_range(zero_range(zero_range(s, 1024, 36), 2048, 64), 2176, 32), 1042, n) in
  n < 17 ? w(s0, 1024, 1) :
  let s1 = p1_finish(iterate(p1_step, n, s0, 0)) in
  let lc = r(s1, 1027) in
  let s2 = iterate(p2_line, lc, s1, 0) in
  let s3 = p3_finish(iterate(p3_step, n, s2, 0)) in
  w(s3, 1024, decide_err(s3));

// ---------------------------------------------------------------------------
// Valid base .AFM builder (160 B, LF terminated)
//   0..20   : "StartFontMetrics 4.1\n" (21)
//   21..38  : "FontName TestFont\n"    (18)
//   39..66  : "FontBBox -100 -200 1000 800\n" (28)
//   67..85  : "StartCharMetrics 2\n"   (19)
//   86..107 : "C 65 ; WX 600 ; N A ;\n" (22)
//   108..129: "C 66 ; WX 550 ; N B ;\n" (22)
//   130..144: "EndCharMetrics\n"       (15)
//   145..159: "EndFontMetrics\n"       (15)
// ---------------------------------------------------------------------------
fn wb(s:ints, i:int, a:int, b:int, c:int, d:int) -> ints =
  w(w(w(w(s, i, a), i+1, b), i+2, c), i+3, d);

fn put_l0(s:ints) -> ints =
  wb(wb(wb(wb(wb(w(s, 20, 10), 0,83,116,97,114), 4,116,70,111,110), 8,116,77,101,116), 12,114,105,99,115), 16,32,52,46,49);

fn put_l1(s:ints) -> ints =
  wb(wb(wb(wb(w(w(s, 37, 116), 38, 10), 21,70,111,110,116), 25,78,97,109,101), 29,32,84,101,115), 33,116,70,111,110);

fn put_l2(s:ints) -> ints =
  wb(wb(wb(wb(wb(wb(wb(s, 39,70,111,110,116), 43,66,66,111,120), 47,32,45,49,48), 51,48,32,45,50), 55,48,48,32,49), 59,48,48,48,32), 63,56,48,48,10);

fn put_l3(s:ints) -> ints =
  wb(wb(wb(wb(w(w(w(s, 83, 32), 84, 50), 85, 10), 67,83,116,97,114), 71,116,67,104,97), 75,114,77,101,116), 79,114,105,99,115);

fn put_l4(s:ints) -> ints =
  wb(wb(wb(wb(wb(w(w(s, 106, 59), 107, 10), 86,67,32,54,53), 90,32,59,32,87), 94,88,32,54,48), 98,48,32,59,32), 102,78,32,65,32);

fn put_l5(s:ints) -> ints =
  wb(wb(wb(wb(wb(w(w(s, 128, 59), 129, 10), 108,67,32,54,54), 112,32,59,32,87), 116,88,32,53,53), 120,48,32,59,32), 124,78,32,66,32);

fn put_l6(s:ints) -> ints =
  wb(wb(wb(w(w(w(s, 142, 99), 143, 115), 144, 10), 130,69,110,100,67), 134,104,97,114,77), 138,101,116,114,105);

fn put_l7(s:ints) -> ints =
  wb(wb(wb(w(w(w(s, 157, 99), 158, 115), 159, 10), 145,69,110,100,70), 149,111,110,116,77), 153,101,116,114,105);

fn put_valid_afm(s:ints) -> ints =
  put_l7(put_l6(put_l5(put_l4(put_l3(put_l2(put_l1(put_l0(zero_range(s, 0, 200)))))))));

// Valid CRLF variant (inserts CR before each LF by copying into 0..167)
fn put_crlf_step(s:ints, i:int, _d:int) -> ints =
  let c = u8(s, 512 + i) in
  let p = r(s, 1060) in
  c == 10 ? w(w(w(s, p, 13), p + 1, 10), 1060, p + 2) : w(w(s, p, c), 1060, p + 1);

fn copy_to_512_step(s:ints, i:int, _d:int) -> ints = w(s, 512 + i, u8(s, i));

fn put_valid_crlf(s:ints) -> ints =
  let s0 = put_valid_afm(s) in
  let s1 = iterate(copy_to_512_step, 160, s0, 0) in
  iterate(put_crlf_step, 160, w(s1, 1060, 0), 0);

// Long line (>128 B) helper
fn fill_x_step(s:ints, i:int, base:int) -> ints = w(s, base + i, 88);

fn set_flag(s:ints, idx:int, ok:int) -> ints = w(s, 7944 + idx, ok);
fn chk_eq(s:ints, idx:int, slot:int, want:int) -> ints =
  set_flag(s, idx, r(s, slot) == want ? 1 : 0);

// ---------------------------------------------------------------------------
// 44 Self-test vectors split into flat functions
// ---------------------------------------------------------------------------
fn run_h0(s:ints) -> ints =
  let s0 = chk_eq(parse_afm(put_valid_afm(s), 160), 0, 1024, 0) in
  let s1 = chk_eq(s0, 1, 1030, 41) in
  let s2 = chk_eq(s1, 2, 1031, 1) in
  let s3 = chk_eq(s2, 3, 1032, 1) in
  let s4 = chk_eq(s3, 4, 1049, 0 - 100) in
  let s5 = chk_eq(s4, 5, 1050, 0 - 200) in
  let s6 = chk_eq(s5, 6, 1051, 1000) in
  let s7 = chk_eq(s6, 7, 1052, 800) in
  let s8 = chk_eq(s7, 8, 1035, 2) in
  let s9 = chk_eq(s8, 9, 1036, 2) in
  chk_eq(s9, 10, 1037, 1);

fn run_h1(s:ints) -> ints =
  // 11: valid CRLF (168 B)
  let s11 = chk_eq(parse_afm(put_valid_crlf(s), 168), 11, 1024, 0) in
  // 12: valid version 2.0
  let s12 = chk_eq(parse_afm(w(w(put_valid_afm(s11), 17, 50), 19, 48), 160), 12, 1024, 0) in
  // 13: ver_code == 20
  let s13 = chk_eq(s12, 13, 1030, 20) in
  // 14: valid version 3.0
  let s14 = chk_eq(parse_afm(w(w(put_valid_afm(s13), 17, 51), 19, 48), 160), 14, 1024, 0) in
  // 15: ver_code == 30
  let s15 = chk_eq(s14, 15, 1030, 30) in
  // 16: valid version 4.0
  let s16 = chk_eq(parse_afm(w(put_valid_afm(s15), 19, 48), 160), 16, 1024, 0) in
  // 17: ver_code == 40
  let s17 = chk_eq(s16, 17, 1030, 40) in
  // 18: valid without trailing LF (159 B)
  let s18 = chk_eq(parse_afm(put_valid_afm(s17), 159), 18, 1024, 0) in
  // 19: FontBBox equal bounds (0 0 0 0) valid
  let s19 = chk_eq(parse_afm(wb(wb(wb(wb(w(w(put_valid_afm(s18), 64, 48), 65, 48), 48,48,48,48,48), 52,32,48,48,48), 56,48,32,48,48), 60,48,48,32,48), 160), 19, 1024, 0) in
  // 20: truncated n=0 -> err=1
  let s20 = chk_eq(parse_afm(put_valid_afm(s19), 0), 20, 1024, 1) in
  // 21: truncated n=16 -> err=1
  chk_eq(parse_afm(put_valid_afm(s20), 16), 21, 1024, 1);

fn run_g0(s:ints) -> ints =
  // 22: control byte NUL (0) in middle -> err=2
  let s22 = chk_eq(parse_afm(w(put_valid_afm(s), 31, 0), 160), 22, 1024, 2) in
  // 23: control byte TAB (9) -> err=2
  let s23 = chk_eq(parse_afm(w(put_valid_afm(s22), 31, 9), 160), 23, 1024, 2) in
  // 24: DEL byte (127) -> err=2
  let s24 = chk_eq(parse_afm(w(put_valid_afm(s23), 31, 127), 160), 24, 1024, 2) in
  // 25: high byte (128) -> err=2
  let s25 = chk_eq(parse_afm(w(put_valid_afm(s24), 31, 128), 160), 25, 1024, 2) in
  // 26: lone CR not followed by LF -> err=2
  let s26 = chk_eq(parse_afm(w(put_valid_afm(s25), 31, 13), 160), 26, 1024, 2) in
  // 27: line length > 128 -> err=3
  let s27 = chk_eq(parse_afm(iterate(fill_x_step, 130, put_valid_afm(s26), 21), 160), 27, 1024, 3) in
  // 28: bad version 4.2 -> err=4
  let s28 = chk_eq(parse_afm(w(put_valid_afm(s27), 19, 50), 160), 28, 1024, 4) in
  // 29: bad version 1.0 -> err=4
  let s29 = chk_eq(parse_afm(w(w(put_valid_afm(s28), 17, 49), 19, 48), 160), 29, 1024, 4) in
  // 30: wrong leading keyword ("XartFontMetrics") -> err=4
  let s30 = chk_eq(parse_afm(w(put_valid_afm(s29), 0, 88), 160), 30, 1024, 4) in
  // 31: missing FontName (renamed to XontName) -> err=5
  let s31 = chk_eq(parse_afm(w(put_valid_afm(s30), 21, 88), 160), 31, 1024, 5) in
  // 32: empty FontName token ("FontName \n") -> err=5
  chk_eq(parse_afm(w(put_valid_afm(s31), 30, 32), 160), 32, 1024, 5);

fn run_g1(s:ints) -> ints =
  // 33: missing FontBBox -> err=6
  let s33 = chk_eq(parse_afm(w(put_valid_afm(s), 39, 88), 160), 33, 1024, 6) in
  // 34: inverted FontBBox llx > urx (1000 vs -100 -> make urx = -200) -> err=6
  let s34 = chk_eq(parse_afm(wb(put_valid_afm(s33), 58, 45, 50, 48, 48), 160), 34, 1024, 6) in
  // 35: inverted FontBBox lly > ury (make ury = -300) -> err=6
  let s35 = chk_eq(parse_afm(wb(put_valid_afm(s34), 53, 48, 57, 48, 48), 160), 35, 1024, 6) in
  // 36: bad FontBBox non-digit -> err=6
  let s36 = chk_eq(parse_afm(w(put_valid_afm(s35), 48, 65), 160), 36, 1024, 6) in
  // 37: missing StartCharMetrics -> err=7
  let s37 = chk_eq(parse_afm(w(put_valid_afm(s36), 67, 88), 160), 37, 1024, 7) in
  // 38: malformed StartCharMetrics X -> err=7
  let s38 = chk_eq(parse_afm(w(put_valid_afm(s37), 84, 88), 160), 38, 1024, 7) in
  // 39: unclosed StartCharMetrics (EndCharMetrics renamed) -> err=8
  let s39 = chk_eq(parse_afm(w(put_valid_afm(s38), 130, 88), 160), 39, 1024, 8) in
  // 40: char metric count mismatch (declared 3, saw 2) -> err=9
  let s40 = chk_eq(parse_afm(w(put_valid_afm(s39), 84, 51), 160), 40, 1024, 9) in
  // 41: malformed glyph metric line (missing leading "C ") -> err=10
  let s41 = chk_eq(parse_afm(w(put_valid_afm(s40), 86, 88), 160), 41, 1024, 10) in
  // 42: malformed glyph metric line (missing trailing ";") -> err=10
  let s42 = chk_eq(parse_afm(w(put_valid_afm(s41), 106, 32), 160), 42, 1024, 10) in
  // 43: missing EndFontMetrics (truncated to 145 B) -> err=11
  chk_eq(parse_afm(put_valid_afm(s42), 145), 43, 1024, 11);

// ---------------------------------------------------------------------------
// Summary aggregation over s[7944..7987] (44 checks)
// ---------------------------------------------------------------------------
fn sum_step(s:ints, i:int, _d:int) -> ints =
  let ok = r(s, 7944 + i) in
  ok == 1 ? w(w(s, 7937, r(s, 7937) + 1), 7938, r(s, 7938) + 1)
          : w(w(s, 7939, i + 1), 7938, r(s, 7938) + 1);

fn finalize_sum(s:ints) -> ints =
  let ok = (r(s, 7937) == 44 && r(s, 7938) == 44 && r(s, 7939) == 0) ? 1 : 0 in
  w(w(w(w(w(s, 7936, ok), 7940, ok), 7941, ok), 7942, 1), 7943, 1095126321);

fn main(s:ints) -> ints =
  finalize_sum(iterate(sum_step, 44,
    run_g1(run_g0(run_h1(run_h0(zero_range(s, 7936, 56))))), 0));
