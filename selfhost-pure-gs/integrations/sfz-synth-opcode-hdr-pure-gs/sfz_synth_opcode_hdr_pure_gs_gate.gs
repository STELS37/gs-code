// SFZ v1/v2 Audio Sampler Instrument Definition Security Verifier Gate
// Standalone deterministic Pure-GS zero-libc gate (44 checks).
// Strict single-use linear s:ints, zero recursion, zero nested iterate,
// zero signed i32 bit-31 shifts, no reserved keyword `record`.
// Region ABI (8192 i32 words = 32768 B LE):
//   s[0..255]     : input SFZ ASCII bytes
//   s[1024..1045] : parser state & outputs
//   s[1100..1115] : current header / opcode key scratch
//   s[7936..7943] : (overall_ok, passed, total=44, last_fail, hdr_ok, sec_ok, abi_ver=1, magic=0x53465A31)
//   s[7944..7987] : per-check PASS(1)/FAIL(0) flags (0..43)

// ---------------------------------------------------------------------------
// Low-level strictly linear helpers
// ---------------------------------------------------------------------------
fn r(s:ints, i:int) -> int = ints_get(s, i, 0);
fn w(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);
fn u8(s:ints, i:int) -> int = r(s, i) & 255;

fn zero_step(s:ints, i:int, base:int) -> ints = w(s, base + i, 0);
fn zero_range(s:ints, base:int, n:int) -> ints = iterate(zero_step, n, s, base);

fn fail(s:ints, code:int) -> ints = w(s, 1024, code);

// ---------------------------------------------------------------------------
// Exact ASCII matchers against s[1100..]
// ---------------------------------------------------------------------------
fn is_global(s:ints, n:int) -> int =
  (n == 6 && r(s,1100)==103 && r(s,1101)==108 && r(s,1102)==111 &&
   r(s,1103)==98 && r(s,1104)==97 && r(s,1105)==108) ? 1 : 0;

fn is_control(s:ints, n:int) -> int =
  (n == 7 && r(s,1100)==99 && r(s,1101)==111 && r(s,1102)==110 &&
   r(s,1103)==116 && r(s,1104)==114 && r(s,1105)==111 && r(s,1106)==108) ? 1 : 0;

fn is_master(s:ints, n:int) -> int =
  (n == 6 && r(s,1100)==109 && r(s,1101)==97 && r(s,1102)==115 &&
   r(s,1103)==116 && r(s,1104)==101 && r(s,1105)==114) ? 1 : 0;

fn is_group(s:ints, n:int) -> int =
  (n == 5 && r(s,1100)==103 && r(s,1101)==114 && r(s,1102)==111 &&
   r(s,1103)==117 && r(s,1104)==112) ? 1 : 0;

fn is_region(s:ints, n:int) -> int =
  (n == 6 && r(s,1100)==114 && r(s,1101)==101 && r(s,1102)==103 &&
   r(s,1103)==105 && r(s,1104)==111 && r(s,1105)==110) ? 1 : 0;

fn is_sample(s:ints, n:int) -> int =
  (n == 6 && r(s,1100)==115 && r(s,1101)==97 && r(s,1102)==109 &&
   r(s,1103)==112 && r(s,1104)==108 && r(s,1105)==101) ? 1 : 0;

fn is_key(s:ints, n:int) -> int =
  (n == 3 && r(s,1100)==107 && r(s,1101)==101 && r(s,1102)==121) ? 1 : 0;

fn is_lokey(s:ints, n:int) -> int =
  (n == 5 && r(s,1100)==108 && r(s,1101)==111 && r(s,1102)==107 &&
   r(s,1103)==101 && r(s,1104)==121) ? 1 : 0;

fn is_hikey(s:ints, n:int) -> int =
  (n == 5 && r(s,1100)==104 && r(s,1101)==105 && r(s,1102)==107 &&
   r(s,1103)==101 && r(s,1104)==121) ? 1 : 0;

fn is_lovel(s:ints, n:int) -> int =
  (n == 5 && r(s,1100)==108 && r(s,1101)==111 && r(s,1102)==118 &&
   r(s,1103)==101 && r(s,1104)==108) ? 1 : 0;

fn is_hivel(s:ints, n:int) -> int =
  (n == 5 && r(s,1100)==104 && r(s,1101)==105 && r(s,1102)==118 &&
   r(s,1103)==101 && r(s,1104)==108) ? 1 : 0;

fn op_classify(s:ints, klen:int) -> int =
  is_sample(s, klen) == 1 ? 1 :
  is_key(s, klen) == 1 ? 2 :
  is_lokey(s, klen) == 1 ? 3 :
  is_hikey(s, klen) == 1 ? 4 :
  is_lovel(s, klen) == 1 ? 5 :
  is_hivel(s, klen) == 1 ? 6 : 0;

// ---------------------------------------------------------------------------
// End-of-region & opcode finalizers
// Error codes:
//   0 = OK
//   1 = empty input
//   2 = non-printable ASCII / control byte
//   3 = unclosed <header>
//   4 = unknown <header>
//   5 = missing <region>
//   6 = missing sample= in <region>
//   7 = invalid MIDI key/velocity (not decimal, >127, or lo > hi)
//   8 = unsafe sample= path (leading /, \, :, or .. traversal)
// ---------------------------------------------------------------------------
fn check_bounds(s:ints) -> ints =
  let lok = r(s, 1032) in
  let hik = r(s, 1033) in
  let lov = r(s, 1034) in
  let hiv = r(s, 1035) in
  (lok >= 0 && hik >= 0 && lok > hik) ? fail(s, 7) :
  (lov >= 0 && hiv >= 0 && lov > hiv) ? fail(s, 7) : s;

fn finish_prev_region(s:ints) -> ints =
  let sec = r(s, 1028) in
  sec != 5 ? s :
  let hs = r(s, 1031) in
  hs == 0 ? fail(s, 6) : check_bounds(s);

fn start_region(s:ints) -> ints =
  let s0 = finish_prev_region(s) in
  r(s0, 1024) != 0 ? s0 :
  let rcnt = r(s0, 1029) + 1 in
  let hcnt = r(s0, 1044) + 1 in
  let s1 = w(w(w(w(s0, 1028, 5), 1029, rcnt), 1044, hcnt), 1031, 0) in
  w(w(w(w(s1, 1032, -1), 1033, -1), 1034, -1), 1035, -1);

fn finish_header(s:ints) -> ints =
  let n = r(s, 1026) in
  let hcnt = r(s, 1044) + 1 in
  is_global(s, n) == 1 ? w(w(w(s, 1028, 1), 1044, hcnt), 1025, 5) :
  is_control(s, n) == 1 ? w(w(w(s, 1028, 2), 1044, hcnt), 1025, 5) :
  is_master(s, n) == 1 ? w(w(w(s, 1028, 3), 1044, hcnt), 1025, 5) :
  is_group(s, n) == 1 ? w(w(w(s, 1028, 4), 1044, hcnt), 1025, 5) :
  is_region(s, n) == 1 ? w(start_region(s), 1025, 5) :
  fail(s, 4);

fn finish_val_sample(s0:ints, vlen:int, dstat:int) -> ints =
  (vlen == 0 || dstat == 2) ? fail(s0, 8) :
  let sc = r(s0, 1030) + 1 in
  w(w(s0, 1030, sc), 1031, 1);

fn finish_val(s:ints) -> ints =
  let kind = r(s, 1043) in
  let vlen = r(s, 1027) in
  let vnum = r(s, 1037) in
  let vok = r(s, 1038) in
  let dstat = r(s, 1039) in
  let ocnt = r(s, 1045) + 1 in
  let s0 = w(w(s, 1045, ocnt), 1025, 0) in
  kind == 1 ? finish_val_sample(s0, vlen, dstat) :
  kind == 0 ? s0 :
  (vlen == 0 || vok == 0 || vnum > 127) ? fail(s0, 7) :
  kind == 2 ? w(s0, 1036, vnum) :
  kind == 3 ? w(s0, 1032, vnum) :
  kind == 4 ? w(s0, 1033, vnum) :
  kind == 5 ? w(s0, 1034, vnum) :
  w(s0, 1035, vnum);

// ---------------------------------------------------------------------------
// Flat single-pass byte state machine
//   st 0 = LINE_START, 1 = COMMENT, 2 = HDR, 3 = KEY, 4 = VAL,
//      5 = SKIP_TO_LF, 6 = SLASH_CHECK
// ---------------------------------------------------------------------------
fn val_sample_byte(s:ints, c:int, vlen:int) -> ints =
  (vlen == 0 && (c == 47 || c == 92)) ? fail(s, 8) :
  c == 58 ? fail(s, 8) :
  let ds = r(s, 1039) in
  let seg = r(s, 1040) in
  (ds == 2 && (c == 47 || c == 92)) ? fail(s, 8) :
  let nds = (seg == 1 && c == 46) ? 1 : (ds == 1 && c == 46) ? 2 : 0 in
  let nseg = (c == 47 || c == 92) ? 1 : 0 in
  w(w(w(s, 1027, vlen + 1), 1039, nds), 1040, nseg);

fn val_num_byte(s:ints, c:int, vlen:int) -> ints =
  let vok = r(s, 1038) in
  let vnum = r(s, 1037) in
  let is_dig = (c >= 48 && c <= 57) ? 1 : 0 in
  let nnum = (is_dig == 1 && vnum < 1000) ? (vnum * 10 + (c - 48)) : 9999 in
  let nvok = (is_dig == 1 && vok == 1) ? 1 : 0 in
  w(w(w(s, 1027, vlen + 1), 1037, nnum), 1038, nvok);

fn handle_val_byte(s:ints, c:int) -> ints =
  let kind = r(s, 1043) in
  let vlen = r(s, 1027) in
  c == 10 ? finish_val(s) :
  kind == 1 ? val_sample_byte(s, c, vlen) :
  val_num_byte(s, c, vlen);

fn key_eq_start(s:ints) -> ints =
  let klen = r(s, 1026) in
  let kind = op_classify(s, klen) in
  let s1 = w(w(w(w(s, 1043, kind), 1025, 4), 1027, 0), 1037, 0) in
  w(w(w(s1, 1038, 1), 1039, 0), 1040, 1);

fn key_append_byte(s:ints, c:int) -> ints =
  let klen = r(s, 1026) in
  klen < 16 ? w(w(s, 1100 + klen, c), 1026, klen + 1) : w(s, 1026, klen + 1);

fn handle_key_byte(s:ints, c:int) -> ints =
  c == 10 ? w(s, 1025, 0) :
  c == 61 ? key_eq_start(s) :
  key_append_byte(s, c);

fn handle_hdr_byte(s:ints, c:int) -> ints =
  c == 10 ? fail(s, 3) :
  c == 62 ? finish_header(s) :
  key_append_byte(s, c);

fn handle_st0(s:ints, c:int) -> ints =
  (c == 32 || c == 10) ? s :
  c == 47 ? w(s, 1025, 6) :
  c == 60 ? w(w(s, 1025, 2), 1026, 0) :
  w(w(w(s, 1100, c), 1026, 1), 1025, 3);

fn handle_byte(s:ints, c:int) -> ints =
  let st = r(s, 1025) in
  st == 0 ? handle_st0(s, c) :
  st == 6 ? (c == 47 ? w(s, 1025, 1) : fail(s, 2)) :
  st == 1 ? (c == 10 ? w(s, 1025, 0) : s) :
  st == 5 ? (c == 10 ? w(s, 1025, 0) : s) :
  st == 2 ? handle_hdr_byte(s, c) :
  st == 3 ? handle_key_byte(s, c) :
  handle_val_byte(s, c);

fn scan_step(s:ints, i:int, _d:int) -> ints =
  r(s, 1024) != 0 ? s :
  let in_len = r(s, 1041) in
  i > in_len ? s :
  let c = i == in_len ? 10 : u8(s, i) in
  c == 13 ? w(s, 1042, 1) :
  (c != 10 && (c < 32 || c > 126)) ? fail(s, 2) :
  handle_byte(w(s, 1042, 0), c);

fn post_sfz(s:ints) -> ints =
  r(s, 1024) != 0 ? s :
  r(s, 1025) == 2 ? fail(s, 3) :
  r(s, 1029) == 0 ? fail(s, 5) :
  finish_prev_region(s);

fn parse_sfz(s:ints, in_len:int) -> ints =
  let s0 = zero_range(s, 1024, 24) in
  let s1 = w(w(w(w(s0, 1032, -1), 1033, -1), 1034, -1), 1035, -1) in
  let s2 = w(w(s1, 1036, -1), 1041, in_len) in
  in_len == 0 ? fail(s2, 1) :
  post_sfz(iterate(scan_step, 160, s2, 0));

// ---------------------------------------------------------------------------
// Compact ASCII writer helpers
// ---------------------------------------------------------------------------
fn p8(s:ints, i:int, a:int, b:int, c:int, d:int, e:int, f:int, g:int, h:int) -> ints =
  w(w(w(w(w(w(w(w(s, i, a), i+1, b), i+2, c), i+3, d), i+4, e), i+5, f), i+6, g), i+7, h);

// "<region>\n" = 9 B at offset o
fn put_reg_hdr(s:ints, o:int) -> ints =
  w(p8(s, o, 60, 114, 101, 103, 105, 111, 110, 62), o+8, 10);

// "sample=a.wav\n" = 13 B at offset o
fn put_sample_ok(s:ints, o:int) -> ints =
  let s1 = p8(s, o, 115, 97, 109, 112, 108, 101, 61, 97) in
  w(w(w(w(w(s1, o+8, 46), o+9, 119), o+10, 97), o+11, 118), o+12, 10);

// "<region>\nsample=a.wav\n" = 22 B
fn put_min_ok(s:ints) -> ints =
  put_sample_ok(put_reg_hdr(zero_range(s, 0, 160), 0), 9);

// "lokey=60\nhikey=72\n" = 18 B at offset o
fn put_key_range(s:ints, o:int, lo0:int, lo1:int, hi0:int, hi1:int) -> ints =
  let s1 = p8(s, o, 108, 111, 107, 101, 121, 61, lo0, lo1) in
  w(p8(s1, o+8, 10, 104, 105, 107, 101, 121, 61, hi0), o+16, hi1);

// "lovel=10\nhivel=99\n" = 18 B at offset o
fn put_vel_range(s:ints, o:int, lo0:int, lo1:int, hi0:int, hi1:int) -> ints =
  let s1 = p8(s, o, 108, 111, 118, 101, 108, 61, lo0, lo1) in
  w(p8(s1, o+8, 10, 104, 105, 118, 101, 108, 61, hi0), o+16, hi1);

fn chk_eq(s:ints, idx:int, slot:int, want:int) -> ints =
  w(s, 7944 + idx, r(s, slot) == want ? 1 : 0);

// ---------------------------------------------------------------------------
// Checks 0..11: Positive canonical SFZ & field extraction
// ---------------------------------------------------------------------------
fn run_p0(s:ints) -> ints =
  let s0 = chk_eq(parse_sfz(put_min_ok(s), 22), 0, 1024, 0) in
  let s1 = chk_eq(s0, 1, 1029, 1) in
  let s2 = chk_eq(s1, 2, 1030, 1) in
  let s3 = chk_eq(s2, 3, 1044, 1) in
  let s4 = chk_eq(s3, 4, 1045, 1) in
  // 5: no trailing LF still valid
  let s5 = chk_eq(parse_sfz(put_min_ok(s4), 21), 5, 1024, 0) in
  // 6: CRLF line endings valid ("<region>\r\nsample=a.wav\r\n" = 24 B)
  let s6a = p8(zero_range(s5, 0, 160), 0, 60,114,101,103,105,111,110,62) in
  let s6b = w(w(s6a, 8, 13), 9, 10) in
  let s6c = w(w(put_sample_ok(s6b, 10), 22, 13), 23, 10) in
  let s6 = chk_eq(parse_sfz(s6c, 24), 6, 1024, 0) in
  // 7: // comment + blank line ignored
  let s7a = p8(zero_range(s6, 0, 160), 0, 47,47,104,105,10,10,32,32) in
  let s7b = put_sample_ok(put_reg_hdr(s7a, 8), 17) in
  let s7 = chk_eq(parse_sfz(s7b, 30), 7, 1024, 0) in
  // 8: <global>\n<region>\nsample=a.wav\n (31 B)
  let s8a = p8(zero_range(s7, 0, 160), 0, 60,103,108,111,98,97,108,62) in
  let s8b = put_sample_ok(put_reg_hdr(w(s8a, 8, 10), 9), 18) in
  let s8 = chk_eq(parse_sfz(s8b, 31), 8, 1024, 0) in
  // 9: hdr_count == 2 for <global> + <region>
  let s9 = chk_eq(s8, 9, 1044, 2) in
  // 10: <control>\n (10 B) + min_ok (22 B) = 32 B
  let s10a = w(w(p8(zero_range(s9, 0, 160), 0, 60,99,111,110,116,114,111,108), 8, 62), 9, 10) in
  let s10b = put_sample_ok(put_reg_hdr(s10a, 10), 19) in
  let s10 = chk_eq(parse_sfz(s10b, 32), 10, 1024, 0) in
  // 11: <master>\n (9 B) + <group>\n (8 B) + min_ok (22 B) = 39 B
  let s11a = w(p8(zero_range(s10, 0, 160), 0, 60,109,97,115,116,101,114,62), 8, 10) in
  let s11b = p8(s11a, 9, 60,103,114,111,117,112,62,10) in
  let s11c = put_sample_ok(put_reg_hdr(s11b, 17), 26) in
  chk_eq(parse_sfz(s11c, 39), 11, 1024, 0);

// ---------------------------------------------------------------------------
// Checks 12..21: Positive key/vel ranges, subdir sample, multi-region
// ---------------------------------------------------------------------------
fn run_p1(s:ints) -> ints =
  // 12: lokey=60 hikey=72 valid (22 + 18 = 40 B)
  let s12a = w(put_key_range(put_min_ok(s), 22, 54, 48, 55, 50), 39, 10) in
  let s12 = chk_eq(parse_sfz(s12a, 40), 12, 1024, 0) in
  // 13: lokey == 60
  let s13 = chk_eq(s12, 13, 1032, 60) in
  // 14: hikey == 72
  let s14 = chk_eq(s13, 14, 1033, 72) in
  // 15: lovel=10 hivel=99 valid (40 B)
  let s15a = w(put_vel_range(put_min_ok(s14), 22, 49, 48, 57, 57), 39, 10) in
  let s15 = chk_eq(parse_sfz(s15a, 40), 15, 1024, 0) in
  // 16: lovel == 10
  let s16 = chk_eq(s15, 16, 1034, 10) in
  // 17: hivel == 99
  let s17 = chk_eq(s16, 17, 1035, 99) in
  // 18: key=0 lower bound (22 + 6 = 28 B)
  let s18a = p8(put_min_ok(s17), 22, 107,101,121,61,48,10,0,0) in
  let s18 = chk_eq(parse_sfz(s18a, 28), 18, 1036, 0) in
  // 19: key=127 upper bound (22 + 8 = 30 B)
  let s19a = p8(put_min_ok(s18), 22, 107,101,121,61,49,50,55,10) in
  let s19 = chk_eq(parse_sfz(s19a, 30), 19, 1036, 127) in
  // 20: relative subdir sample=wav/a.wav (26 B)
  let s20a = put_reg_hdr(zero_range(s19, 0, 160), 0) in
  let s20b = p8(s20a, 9, 115,97,109,112,108,101,61,119) in
  let s20c = w(p8(s20b, 17, 97,118,47,97,46,119,97,118), 25, 10) in
  let s20 = chk_eq(parse_sfz(s20c, 26), 20, 1024, 0) in
  // 21: two valid <region> blocks (44 B)
  let s21a = put_sample_ok(put_reg_hdr(put_min_ok(s20), 22), 31) in
  chk_eq(parse_sfz(s21a, 44), 21, 1029, 2);

// ---------------------------------------------------------------------------
// Checks 22..32: Negative empty, control bytes, headers, missing region/sample
// ---------------------------------------------------------------------------
fn run_n0(s:ints) -> ints =
  // 22: empty file (0 B -> err 1)
  let s22 = chk_eq(parse_sfz(zero_range(s, 0, 32), 0), 22, 1024, 1) in
  // 23: NUL byte in file (err 2)
  let s23 = chk_eq(parse_sfz(w(put_min_ok(s22), 10, 0), 22), 23, 1024, 2) in
  // 24: tab/control byte 0x07 (err 2)
  let s24 = chk_eq(parse_sfz(w(put_min_ok(s23), 10, 7), 22), 24, 1024, 2) in
  // 25: DEL byte 0x7F (err 2)
  let s25 = chk_eq(parse_sfz(w(put_min_ok(s24), 10, 127), 22), 25, 1024, 2) in
  // 26: single '/' not '//' comment (err 2)
  let s26 = chk_eq(parse_sfz(p8(zero_range(s25, 0, 32), 0, 47,97,10,0,0,0,0,0), 3), 26, 1024, 2) in
  // 27: unclosed '<region' at LF (err 3)
  let s27 = chk_eq(parse_sfz(p8(zero_range(s26, 0, 32), 0, 60,114,101,103,105,111,110,10), 8), 27, 1024, 3) in
  // 28: unclosed '<region' at EOF (err 3)
  let s28 = chk_eq(parse_sfz(p8(zero_range(s27, 0, 32), 0, 60,114,101,103,105,111,110,0), 7), 28, 1024, 3) in
  // 29: unknown header '<bogus>' (err 4)
  let s29 = chk_eq(parse_sfz(p8(zero_range(s28, 0, 32), 0, 60,98,111,103,117,115,62,10), 8), 29, 1024, 4) in
  // 30: <global> only, missing <region> (err 5)
  let s30 = chk_eq(parse_sfz(w(p8(zero_range(s29, 0, 32), 0, 60,103,108,111,98,97,108,62), 8, 10), 9), 30, 1024, 5) in
  // 31: <region> without sample= (err 6)
  let s31 = chk_eq(parse_sfz(put_reg_hdr(zero_range(s30, 0, 32), 0), 9), 31, 1024, 6) in
  // 32: first <region> missing sample= before second <region> (err 6)
  let s32a = put_sample_ok(put_reg_hdr(put_reg_hdr(zero_range(s31, 0, 64), 0), 9), 18) in
  chk_eq(parse_sfz(s32a, 31), 32, 1024, 6);

// ---------------------------------------------------------------------------
// Checks 33..43: Negative MIDI ranges & sample path traversal
// ---------------------------------------------------------------------------
fn run_n1(s:ints) -> ints =
  // 33: key=128 out of range (err 7)
  let s33a = p8(put_min_ok(s), 22, 107,101,121,61,49,50,56,10) in
  let s33 = chk_eq(parse_sfz(s33a, 30), 33, 1024, 7) in
  // 34: lokey=72 > hikey=60 (err 7)
  let s34a = w(put_key_range(put_min_ok(s33), 22, 55, 50, 54, 48), 39, 10) in
  let s34 = chk_eq(parse_sfz(s34a, 40), 34, 1024, 7) in
  // 35: lovel=99 > hivel=10 (err 7)
  let s35a = w(put_vel_range(put_min_ok(s34), 22, 57, 57, 49, 48), 39, 10) in
  let s35 = chk_eq(parse_sfz(s35a, 40), 35, 1024, 7) in
  // 36: non-numeric key=ab (err 7)
  let s36a = p8(put_min_ok(s35), 22, 107,101,121,61,97,98,10,0) in
  let s36 = chk_eq(parse_sfz(s36a, 29), 36, 1024, 7) in
  // 37: empty key= value (err 7)
  let s37a = p8(put_min_ok(s36), 22, 107,101,121,61,10,0,0,0) in
  let s37 = chk_eq(parse_sfz(s37a, 27), 37, 1024, 7) in
  // 38: hivel=128 out of range (err 7)
  let s38a = w(p8(put_min_ok(s37), 22, 104,105,118,101,108,61,49,50), 30, 56) in
  let s38 = chk_eq(parse_sfz(w(s38a, 31, 10), 32), 38, 1024, 7) in
  // 39: empty sample= (err 8)
  let s39a = p8(put_reg_hdr(zero_range(s38, 0, 32), 0), 9, 115,97,109,112,108,101,61,10) in
  let s39 = chk_eq(parse_sfz(s39a, 17), 39, 1024, 8) in
  // 40: leading '/' sample=/a.wav (err 8)
  let s40a = w(put_min_ok(s39), 16, 47) in
  let s40 = chk_eq(parse_sfz(s40a, 22), 40, 1024, 8) in
  // 41: leading '\\' sample=\a.wav (err 8)
  let s41a = w(put_min_ok(s40), 16, 92) in
  let s41 = chk_eq(parse_sfz(s41a, 22), 41, 1024, 8) in
  // 42: drive letter sample=C:a.wav (err 8)
  let s42a = w(w(put_min_ok(s41), 16, 67), 17, 58) in
  let s42 = chk_eq(parse_sfz(s42a, 22), 42, 1024, 8) in
  // 43: traversal sample=../a.wav (err 8)
  let s43a = put_reg_hdr(zero_range(s42, 0, 32), 0) in
  let s43b = p8(s43a, 9, 115,97,109,112,108,101,61,46) in
  let s43c = p8(s43b, 17, 46,47,97,46,119,97,118,10) in
  chk_eq(parse_sfz(s43c, 25), 43, 1024, 8);

// ---------------------------------------------------------------------------
// Summary aggregation over s[7944..7987] (44 checks)
// ---------------------------------------------------------------------------
fn sum_step(s:ints, i:int, _d:int) -> ints =
  let ok = r(s, 7944 + i) in
  let pc = r(s, 7937) in
  let tc = r(s, 7938) in
  ok == 1 ? w(w(s, 7937, pc + 1), 7938, tc + 1)
          : w(w(s, 7939, i + 1), 7938, tc + 1);

fn finalize_sum(s:ints) -> ints =
  let ok = (r(s, 7937) == 44 && r(s, 7938) == 44 && r(s, 7939) == 0) ? 1 : 0 in
  w(w(w(w(w(s, 7936, ok), 7940, ok), 7941, ok), 7942, 1), 7943, 1397119537);

fn main(s:ints) -> ints =
  finalize_sum(iterate(sum_step, 44,
    run_n1(run_n0(run_p1(run_p0(zero_range(s, 7936, 52))))), 0));
