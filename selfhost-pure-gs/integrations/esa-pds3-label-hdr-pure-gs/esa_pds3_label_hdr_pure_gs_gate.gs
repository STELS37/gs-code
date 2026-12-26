// NASA/ESA PDS3 Planetary Science Label Header Validator Gate
// Standalone deterministic Pure-GS zero-libc gate (44 checks).
// Strict single-use linear s:ints, flat iterate(...) (zero nested iterate),
// zero recursion, zero signed i32 bit-31 shifts, zero reserved keyword "record",
// zero eager ints_set inside nested ternaries.
//
// Region ABI (8192 i32 words = 32768 B LE):
//   s[0..1023]    : input PDS3 ASCII label bytes (up to 1024 B)
//   s[1024..1063] : parser state & outputs
//     1024=err, 1025=line_start, 1026=line_len, 1027=line_cnt,
//     1028=saw_cr, 1029=byte_err, 1030=len_err, 1031=too_many_lines,
//     1032=p15_line, 1033=p15_col, 1034=p15_eq_col, 1035=p15_key_bad,
//     1036=p15_val_nonsp, 1037=p15_val_hash, 1038=p15_key_nonsp,
//     1039=saw_ver, 1040=bad_ver, 1041=bad_stmt,
//     1042=obj_depth, 1043=obj_overflow, 1044=obj_mismatch,
//     1045=saw_end, 1046=in_len, 1047=stmt_cnt, 1048=p15_key_sp_after
//   s[2048..2111] : (start, len) for up to 32 lines
//   s[2176..2207] : eq_col[0..31] (-1 if no '=')
//   s[2208..2239] : key_bad[0..31]
//   s[2240..2271] : val_hash[0..31] (bit-31 safe mod 1073741824)
//   s[2272..2303] : val_nonsp[0..31]
//   s[2304..2311] : obj_stack[0..7] (value hash at each OBJECT nesting depth)
//   s[7936..7943] : (overall_ok, passed, total, last_fail, hdr_ok, fmt_ok, abi_ver=1, magic=0x50445333)
//   s[7944..7987] : per-check PASS(1)/FAIL(0) flags (0..43)
//
// Error codes (s[1024]):
//   0 = OK
//   1 = truncated / empty input (< 4 B)
//   2 = control / non-ASCII byte or lone CR
//   3 = line length > 80 bytes (or > 32 lines)
//   4 = missing or invalid leading PDS_VERSION_ID = PDS3
//   5 = malformed statement (missing '=', invalid key, empty key/value, unclosed comment)
//   6 = OBJECT nesting overflow (> 8)
//   7 = END_OBJECT underflow or name mismatch
//   8 = unclosed OBJECT at END / EOF
//   9 = missing END terminator

// ---------------------------------------------------------------------------
// Low-level strictly linear helpers
// ---------------------------------------------------------------------------
fn r(s:ints, i:int) -> int = ints_get(s, i, 0);
fn w(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);
fn u8(s:ints, i:int) -> int = r(s, i) & 255;

fn zero_step(s:ints, i:int, base:int) -> ints = w(s, base + i, 0);
fn zero_range(s:ints, base:int, n:int) -> ints = iterate(zero_step, n, s, base);

fn neg1_step(s:ints, i:int, base:int) -> ints = w(s, base + i, 0 - 1);
fn neg1_range(s:ints, base:int, n:int) -> ints = iterate(neg1_step, n, s, base);

// ---------------------------------------------------------------------------
// Pass 1: Byte scan (printable ASCII 0x20..0x7E, CR/LF, line_len<=80, lines<=32)
// ---------------------------------------------------------------------------
fn push_line(s:ints, start:int, len:int) -> ints =
  let lc = r(s, 1027) in
  lc >= 32 ? w(s, 1031, 1) :
  w(w(w(s, 2048 + lc * 2, start), 2048 + lc * 2 + 1, len), 1027, lc + 1);

fn p1_lf(s:ints, i:int) -> ints =
  let s1 = push_line(s, r(s, 1025), r(s, 1026)) in
  w(w(w(s1, 1025, i + 1), 1026, 0), 1028, 0);

fn p1_cr(s:ints) -> ints =
  r(s, 1028) == 1 ? w(s, 1029, 1) : w(s, 1028, 1);

fn p1_char(s:ints, c:int) -> ints =
  let s1 = r(s, 1028) == 1 ? w(s, 1029, 1) : s in
  let bad = (c < 32 || c > 126) ? 1 : 0 in
  let l = r(s1, 1026) in
  let s2 = bad == 1 ? w(s1, 1029, 1) : s1 in
  l >= 80 ? w(s2, 1030, 1) : w(s2, 1026, l + 1);

fn p1_step(s:ints, i:int, _d:int) -> ints =
  let c = u8(s, i) in
  c == 10 ? p1_lf(s, i) : (c == 13 ? p1_cr(s) : p1_char(s, c));

fn p1_finish(s:ints) -> ints =
  let s1 = r(s, 1028) == 1 ? w(s, 1029, 1) : s in
  r(s1, 1026) > 0 ? push_line(s1, r(s1, 1025), r(s1, 1026)) : s1;

// ---------------------------------------------------------------------------
// Pass 1.5: Per-line '=' position, key charset check & value hash (flat)
// ---------------------------------------------------------------------------
fn is_key_ch(c:int) -> int =
  ((c >= 65 && c <= 90) || (c >= 48 && c <= 57) || c == 95 || c == 58) ? 1 : 0;

fn p15_end_line(s:ints) -> ints =
  let li = r(s, 1032) in
  let s1 = li < 32 ? w(w(w(w(s, 2176 + li, r(s, 1034)),
                               2208 + li, (r(s, 1035) != 0 || r(s, 1038) == 0) ? 1 : 0),
                               2240 + li, r(s, 1037)),
                               2272 + li, r(s, 1036)) : s in
  let s2 = w(w(w(w(s1, 1032, li + 1), 1033, 0), 1034, 0 - 1), 1035, 0) in
  w(w(w(w(s2, 1036, 0), 1037, 0), 1038, 0), 1048, 0);

fn p15_val_ch(s:ints, c:int, col:int) -> ints =
  let s1 = c != 32 ? w(w(s, 1036, 1), 1037, (r(s, 1037) * 31 + c) & 1073741823) : s in
  w(s1, 1033, col + 1);

fn p15_eq(s:ints, col:int) -> ints =
  w(w(s, 1034, col), 1033, col + 1);

fn p15_key_ch(s:ints, c:int, col:int) -> ints =
  let s1 = c == 32
    ? (r(s, 1038) == 1 ? w(s, 1048, 1) : s)
    : ((r(s, 1048) == 1 || is_key_ch(c) == 0) ? w(s, 1035, 1) : w(s, 1038, 1)) in
  w(s1, 1033, col + 1);

fn p15_step(s:ints, i:int, _d:int) -> ints =
  let c = u8(s, i) in
  let col = r(s, 1033) in
  let eqc = r(s, 1034) in
  c == 10 ? p15_end_line(s) :
  (c == 13 ? s :
  (eqc >= 0 ? p15_val_ch(s, c, col) :
  (c == 61 ? p15_eq(s, col) : p15_key_ch(s, c, col))));

fn p15_finish(s:ints) -> ints =
  r(s, 1033) > 0 ? p15_end_line(s) : s;

// ---------------------------------------------------------------------------
// Pass 2: Keyword & OBJECT/END_OBJECT stack validator (zero iterate)
// ---------------------------------------------------------------------------
fn is_comment(s:ints, o:int, len:int) -> int =
  (len >= 4 && u8(s, o)==47 && u8(s, o+1)==42 && u8(s, o+len-2)==42 && u8(s, o+len-1)==47) ? 1 : 0;

fn is_end(s:ints, o:int, len:int) -> int =
  (len == 3 && u8(s, o)==69 && u8(s, o+1)==78 && u8(s, o+2)==68) ? 1 : 0;

fn is_pds_ver_key(s:ints, o:int, eqc:int) -> int =
  (eqc >= 14 &&
   u8(s, o)==80 && u8(s, o+1)==68 && u8(s, o+2)==83 && u8(s, o+3)==95 &&
   u8(s, o+4)==86 && u8(s, o+5)==69 && u8(s, o+6)==82 && u8(s, o+7)==83 &&
   u8(s, o+8)==73 && u8(s, o+9)==79 && u8(s, o+10)==78 && u8(s, o+11)==95 &&
   u8(s, o+12)==73 && u8(s, o+13)==68 &&
   (eqc == 14 || u8(s, o+14) == 32)) ? 1 : 0;

// Precomputed hash of "PDS3": (((80*31+68)*31+83)*31+51) = 2451252
fn is_object_key(s:ints, o:int, eqc:int) -> int =
  (eqc >= 6 &&
   u8(s, o)==79 && u8(s, o+1)==66 && u8(s, o+2)==74 && u8(s, o+3)==69 &&
   u8(s, o+4)==67 && u8(s, o+5)==84 && (eqc == 6 || u8(s, o+6) == 32)) ? 1 : 0;

fn is_end_object_key(s:ints, o:int, eqc:int) -> int =
  (eqc >= 10 &&
   u8(s, o)==69 && u8(s, o+1)==78 && u8(s, o+2)==68 && u8(s, o+3)==95 &&
   u8(s, o+4)==79 && u8(s, o+5)==66 && u8(s, o+6)==74 && u8(s, o+7)==69 &&
   u8(s, o+8)==67 && u8(s, o+9)==84 && (eqc == 10 || u8(s, o+10) == 32)) ? 1 : 0;

fn h_ver_line(s:ints, o:int, eqc:int, kbad:int, vh:int, vn:int) -> ints =
  (eqc >= 14 && kbad == 0 && vn == 1 && is_pds_ver_key(s, o, eqc) == 1 && vh == 2451252)
    ? w(s, 1039, 1)
    : w(s, 1040, 1);

fn h_obj_push(s:ints, vh:int) -> ints =
  let d = r(s, 1042) in
  d >= 8 ? w(s, 1043, 1) : w(w(s, 2304 + d, vh), 1042, d + 1);

fn h_obj_pop(s:ints, vh:int) -> ints =
  let d = r(s, 1042) in
  d <= 0 ? w(s, 1044, 1) :
  (r(s, 2304 + d - 1) != vh ? w(s, 1044, 1) : w(s, 1042, d - 1));

fn h_assign_ok(s:ints, o:int, eqc:int, vh:int) -> ints =
  is_object_key(s, o, eqc) == 1 ? h_obj_push(s, vh) :
  (is_end_object_key(s, o, eqc) == 1 ? h_obj_pop(s, vh) : s);

fn h_assign(s:ints, o:int, eqc:int, kbad:int, vh:int, vn:int) -> ints =
  (eqc < 1 || kbad != 0 || vn == 0) ? w(s, 1041, 1) : h_assign_ok(s, o, eqc, vh);

fn p2_line(s:ints, idx:int, _d:int) -> ints =
  let o = r(s, 2048 + idx * 2) in
  let len = r(s, 2048 + idx * 2 + 1) in
  let eqc = r(s, 2176 + idx) in
  let kbad = r(s, 2208 + idx) in
  let vh = r(s, 2240 + idx) in
  let vn = r(s, 2272 + idx) in
  let kind = idx == 0 ? 1 : (len == 0 ? 2 : (is_comment(s, o, len) == 1 ? 2 : (is_end(s, o, len) == 1 ? 3 : 4))) in
  let inc = (kind == 4 && eqc >= 1 && kbad == 0 && vn != 0) ? 1 : 0 in
  let s1 = w(s, 1047, r(s, 1047) + inc) in
  kind == 1 ? h_ver_line(s1, o, eqc, kbad, vh, vn) :
  (kind == 3 ? w(s1, 1045, 1) :
  (kind == 4 ? h_assign(s1, o, eqc, kbad, vh, vn) : s1));

// ---------------------------------------------------------------------------
// Top-level PDS3 validator
// ---------------------------------------------------------------------------
fn decide_err(s:ints) -> int =
  r(s, 1029) != 0 ? 2 :
  ((r(s, 1030) != 0 || r(s, 1031) != 0) ? 3 :
  ((r(s, 1039) != 1 || r(s, 1040) != 0) ? 4 :
  (r(s, 1041) != 0 ? 5 :
  (r(s, 1043) != 0 ? 6 :
  (r(s, 1044) != 0 ? 7 :
  (r(s, 1042) != 0 ? 8 :
  (r(s, 1045) != 1 ? 9 : 0)))))));

fn parse_pds3(s:ints, n:int) -> ints =
  let sz0 = zero_range(s, 1024, 32) in
  let sz1 = zero_range(sz0, 2048, 64) in
  let sz2 = zero_range(sz1, 2208, 104) in
  let s0 = zero_range(sz2, 2176, 32) in
  let s1 = w(w(w(neg1_range(s0, 2176, 32), 1034, 0 - 1), 1046, n), 1047, 0) in
  n < 4 ? w(s1, 1024, 1) :
  let s2 = p1_finish(iterate(p1_step, n, s1, 0)) in
  let s3 = p15_finish(iterate(p15_step, n, s2, 0)) in
  let lc = r(s3, 1027) in
  let s4 = iterate(p2_line, lc, s3, 0) in
  w(s4, 1024, decide_err(s4));

// ---------------------------------------------------------------------------
// Valid base PDS3 label builder (101 B, LF terminated)
//   0..21  : "PDS_VERSION_ID = PDS3\n" (22)
//   22..35 : "/* comment */\n"         (14)
//   36..50 : "OBJECT = IMAGE\n"        (15)
//   51..63 : "LINES = 1024\n"          (13)
//   64..77 : "SAMPLES = 512\n"         (14)
//   78..96 : "END_OBJECT = IMAGE\n"    (19)
//   97..100: "END\n"                   (4)
// ---------------------------------------------------------------------------
fn wb(s:ints, i:int, a:int, b:int, c:int, d:int) -> ints =
  w(w(w(w(s, i, a), i+1, b), i+2, c), i+3, d);

fn put_l0(s:ints) -> ints =
  wb(wb(wb(wb(wb(w(w(s, 20, 51), 21, 10), 0,80,68,83,95), 4,86,69,82,83), 8,73,79,78,95), 12,73,68,32,61), 16,32,80,68,83);

fn put_l1(s:ints) -> ints =
  wb(wb(wb(w(w(s, 34, 47), 35, 10), 22,47,42,32,99), 26,111,109,109,101), 30,110,116,32,42);

fn put_l2(s:ints) -> ints =
  wb(wb(wb(w(w(w(s, 48, 71), 49, 69), 50, 10), 36,79,66,74,69), 40,67,84,32,61), 44,32,73,77,65);

fn put_l3(s:ints) -> ints =
  wb(wb(wb(w(s, 63, 10), 51,76,73,78,69), 55,83,32,61,32), 59,49,48,50,52);

fn put_l4(s:ints) -> ints =
  wb(wb(wb(w(w(s, 76, 50), 77, 10), 64,83,65,77,80), 68,76,69,83,32), 72,61,32,53,49);

fn put_l5(s:ints) -> ints =
  wb(wb(wb(wb(w(w(w(s, 94, 71), 95, 69), 96, 10), 78,69,78,68,95), 82,79,66,74,69), 86,67,84,32,61), 90,32,73,77,65);

fn put_l6(s:ints) -> ints = wb(s, 97, 69, 78, 68, 10);

fn put_valid_pds3(s:ints) -> ints =
  put_l6(put_l5(put_l4(put_l3(put_l2(put_l1(put_l0(zero_range(s, 0, 160))))))));

fn copy_to_512_step(s:ints, i:int, _d:int) -> ints = w(s, 512 + i, u8(s, i));
fn put_crlf_step(s:ints, i:int, _d:int) -> ints =
  let c = u8(s, 512 + i) in
  let p = r(s, 1060) in
  c == 10 ? w(w(w(s, p, 13), p + 1, 10), 1060, p + 2) : w(w(s, p, c), 1060, p + 1);

fn put_valid_crlf(s:ints) -> ints =
  let s0 = put_valid_pds3(s) in
  let s1 = iterate(copy_to_512_step, 101, s0, 0) in
  iterate(put_crlf_step, 101, w(s1, 1060, 0), 0);

// Minimal valid PDS3 label ("PDS_VERSION_ID = PDS3\nEND\n", 26 B)
fn put_minimal(s:ints) -> ints =
  wb(put_l0(zero_range(s, 0, 40)), 22, 69, 78, 68, 10);

fn fill_a_step(s:ints, i:int, base:int) -> ints = w(s, base + i, 65);

fn put_obj_line(s:ints, base:int) -> ints =
  wb(wb(wb(wb(s, base, 79,66,74,69), base+4, 67,84,32,61), base+8, 32,65,65,65), base+12, 10, 0, 0, 0);

fn put_9_nested(s:ints) -> ints =
  let s0 = put_l0(zero_range(s, 0, 200)) in
  let s1 = put_obj_line(put_obj_line(put_obj_line(put_obj_line(s0, 22), 35), 48), 61) in
  let s2 = put_obj_line(put_obj_line(put_obj_line(put_obj_line(s1, 74), 87), 100), 113) in
  wb(put_obj_line(s2, 126), 139, 69, 78, 68, 10);

fn put_2_nested_ok(s:ints) -> ints =
  let s0 = put_l0(zero_range(s, 0, 120)) in
  let s1 = put_obj_line(put_obj_line(s0, 22), 35) in
  let s2 = wb(wb(wb(wb(s1, 48, 69,78,68,95), 52, 79,66,74,69), 56, 67,84,32,61), 60, 32,65,65,65) in
  let s3 = w(s2, 64, 10) in
  let s4 = wb(wb(wb(wb(s3, 65, 69,78,68,95), 69, 79,66,74,69), 73, 67,84,32,61), 77, 32,65,65,65) in
  wb(w(s4, 81, 10), 82, 69, 78, 68, 10);

fn set_flag(s:ints, idx:int, ok:int) -> ints = w(s, 7944 + idx, ok);
fn chk_eq(s:ints, idx:int, slot:int, want:int) -> ints =
  set_flag(s, idx, r(s, slot) == want ? 1 : 0);

// ---------------------------------------------------------------------------
// 44 Self-test vectors split into flat functions
// ---------------------------------------------------------------------------
fn run_h0(s:ints) -> ints =
  let s0 = chk_eq(parse_pds3(put_valid_pds3(s), 101), 0, 1024, 0) in
  let s1 = chk_eq(s0, 1, 1039, 1) in
  let s2 = chk_eq(s1, 2, 1042, 0) in
  let s3 = chk_eq(s2, 3, 1045, 1) in
  let s4 = chk_eq(s3, 4, 1047, 4) in
  let s5 = chk_eq(s4, 5, 1027, 7) in
  // 6: valid CRLF (108 B)
  let s6 = chk_eq(parse_pds3(put_valid_crlf(s5), 108), 6, 1024, 0) in
  // 7: minimal valid PDS3 (26 B)
  let s7 = chk_eq(parse_pds3(put_minimal(s6), 26), 7, 1024, 0) in
  // 8: valid without trailing LF (100 B)
  let s8 = chk_eq(parse_pds3(put_valid_pds3(s7), 100), 8, 1024, 0) in
  // 9: valid 2-level nested OBJECT/END_OBJECT (86 B)
  let s9 = chk_eq(parse_pds3(put_2_nested_ok(s8), 86), 9, 1024, 0) in
  // 10: colon prefix in key ("SPACE:LINES" valid)
  chk_eq(parse_pds3(w(put_valid_pds3(s9), 53, 58), 101), 10, 1024, 0);

fn run_h1(s:ints) -> ints =
  // 11: underscore in key ("L_NES" valid)
  let s11 = chk_eq(parse_pds3(w(put_valid_pds3(s), 52, 95), 101), 11, 1024, 0) in
  // 12: digit in key ("L1NES" valid)
  let s12 = chk_eq(parse_pds3(w(put_valid_pds3(s11), 52, 49), 101), 12, 1024, 0) in
  // 13: comment with spaces/punct valid
  let s13 = chk_eq(parse_pds3(w(put_valid_pds3(s12), 25, 45), 101), 13, 1024, 0) in
  // 14: truncated n=0 -> err=1
  let s14 = chk_eq(parse_pds3(put_valid_pds3(s13), 0), 14, 1024, 1) in
  // 15: truncated n=3 -> err=1
  let s15 = chk_eq(parse_pds3(put_valid_pds3(s14), 3), 15, 1024, 1) in
  // 16: control byte NUL (0) -> err=2
  let s16 = chk_eq(parse_pds3(w(put_valid_pds3(s15), 55, 0), 101), 16, 1024, 2) in
  // 17: control byte TAB (9) -> err=2
  let s17 = chk_eq(parse_pds3(w(put_valid_pds3(s16), 55, 9), 101), 17, 1024, 2) in
  // 18: DEL byte (127) -> err=2
  let s18 = chk_eq(parse_pds3(w(put_valid_pds3(s17), 55, 127), 101), 18, 1024, 2) in
  // 19: high byte (128) -> err=2
  let s19 = chk_eq(parse_pds3(w(put_valid_pds3(s18), 55, 128), 101), 19, 1024, 2) in
  // 20: lone CR -> err=2
  let s20 = chk_eq(parse_pds3(w(put_valid_pds3(s19), 55, 13), 101), 20, 1024, 2) in
  // 21: double CR before LF -> err=2
  chk_eq(parse_pds3(w(w(put_valid_pds3(s20), 61, 13), 62, 13), 101), 21, 1024, 2);

fn run_g0(s:ints) -> ints =
  // 22: line length 81 (> 80) -> err=3
  let s22 = chk_eq(parse_pds3(iterate(fill_a_step, 89, put_valid_pds3(s), 51), 140), 22, 1024, 3) in
  // 23: wrong PDS version "PDS2" -> err=4
  let s23 = chk_eq(parse_pds3(w(put_valid_pds3(s22), 20, 50), 101), 23, 1024, 4) in
  // 24: wrong PDS version "PDS4" -> err=4
  let s24 = chk_eq(parse_pds3(w(put_valid_pds3(s23), 20, 52), 101), 24, 1024, 4) in
  // 25: missing leading PDS_VERSION_ID ("XDS_VERSION_ID") -> err=4
  let s25 = chk_eq(parse_pds3(w(put_valid_pds3(s24), 0, 88), 101), 25, 1024, 4) in
  // 26: missing '=' in version line -> err=4
  let s26 = chk_eq(parse_pds3(w(put_valid_pds3(s25), 15, 32), 101), 26, 1024, 4) in
  // 27: lowercase key in PDS_VERSION_ID -> err=4
  let s27 = chk_eq(parse_pds3(w(put_valid_pds3(s26), 0, 112), 101), 27, 1024, 4) in
  // 28: lowercase key in assignment ("lINES") -> err=5
  let s28 = chk_eq(parse_pds3(w(put_valid_pds3(s27), 51, 108), 101), 28, 1024, 5) in
  // 29: missing '=' in assignment -> err=5
  let s29 = chk_eq(parse_pds3(w(put_valid_pds3(s28), 57, 32), 101), 29, 1024, 5) in
  // 30: empty value in assignment ("LINES =     \n") -> err=5
  let s30 = chk_eq(parse_pds3(wb(put_valid_pds3(s29), 59, 32, 32, 32, 32), 101), 30, 1024, 5) in
  // 31: empty key ("= 1024\n") -> err=5
  let s31 = chk_eq(parse_pds3(wb(wb(put_valid_pds3(s30), 51, 32, 32, 32, 32), 53, 32, 32, 32, 32), 101), 31, 1024, 5) in
  // 32: unclosed comment ("/* comment  \n") -> err=5
  chk_eq(parse_pds3(w(put_valid_pds3(s31), 34, 32), 101), 32, 1024, 5);

fn run_g1(s:ints) -> ints =
  // 33: space inside key ("LI ES = 1024") -> err=5
  let s33 = chk_eq(parse_pds3(w(put_valid_pds3(s), 53, 32), 101), 33, 1024, 5) in
  // 34: invalid punctuation in key ("LI-ES = 1024") -> err=5
  let s34 = chk_eq(parse_pds3(w(put_valid_pds3(s33), 53, 45), 101), 34, 1024, 5) in
  // 35: OBJECT nesting overflow (9 deep) -> err=6
  let s35 = chk_eq(parse_pds3(put_9_nested(s34), 143), 35, 1024, 6) in
  // 36: END_OBJECT name mismatch ("IMAGE" vs "IMAGX") -> err=7
  let s36 = chk_eq(parse_pds3(w(put_valid_pds3(s35), 95, 88), 101), 36, 1024, 7) in
  // 37: END_OBJECT underflow (no opening OBJECT) -> err=7
  let s37 = chk_eq(parse_pds3(w(put_valid_pds3(s36), 36, 88), 101), 37, 1024, 7) in
  // 38: unclosed OBJECT (END_OBJECT renamed to XND_OBJECT) -> err=8
  let s38 = chk_eq(parse_pds3(w(put_valid_pds3(s37), 78, 88), 101), 38, 1024, 8) in
  // 39: missing END terminator (truncated to 97 B) -> err=9
  let s39 = chk_eq(parse_pds3(put_valid_pds3(s38), 97), 39, 1024, 9) in
  // 40: bad END terminator ("ENX\n") -> err=5
  let s40 = chk_eq(parse_pds3(w(put_valid_pds3(s39), 99, 88), 101), 40, 1024, 5) in
  // 41: non-empty junk line at end (no END) -> err=5
  let s41 = chk_eq(parse_pds3(wb(put_valid_pds3(s40), 97, 88, 89, 90, 10), 101), 41, 1024, 5) in
  // 42: exact line length 80? verify valid 40-char comment still OK
  let s42 = chk_eq(parse_pds3(w(put_valid_pds3(s41), 26, 88), 101), 42, 1024, 0) in
  // 43: verify trailing blank line after END stays valid -> err=0
  chk_eq(parse_pds3(w(put_valid_pds3(s42), 101, 10), 102), 43, 1024, 0);

// ---------------------------------------------------------------------------
// Summary aggregation over s[7944..7987] (44 checks)
// ---------------------------------------------------------------------------
fn sum_step(s:ints, i:int, _d:int) -> ints =
  let ok = r(s, 7944 + i) in
  ok == 1 ? w(w(s, 7937, r(s, 7937) + 1), 7938, r(s, 7938) + 1)
          : w(w(s, 7939, i + 1), 7938, r(s, 7938) + 1);

fn finalize_sum(s:ints) -> ints =
  let ok = (r(s, 7937) == 44 && r(s, 7938) == 44 && r(s, 7939) == 0) ? 1 : 0 in
  w(w(w(w(w(s, 7936, ok), 7940, ok), 7941, ok), 7942, 1), 7943, 1346655027);

fn main(s:ints) -> ints =
  finalize_sum(iterate(sum_step, 44,
    run_g1(run_g0(run_h1(run_h0(zero_range(s, 7936, 56))))), 0));
