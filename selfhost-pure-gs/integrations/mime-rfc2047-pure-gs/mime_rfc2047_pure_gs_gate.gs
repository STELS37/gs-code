// Standalone Pure-GS Zero-Libc RFC 2047 Encoded-Word & RFC 5322 Header Security Guard
// Subsystem: selfhost-pure-gs/integrations/mime-rfc2047-pure-gs/mime_rfc2047_pure_gs_gate.{gs,elf}
// Compiler: gs_driver_p3.elf --det-compile <src> <out> --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
//
// Zero libc, deterministic, fail-closed. Uses pure `iterate(...)` loops (zero recursion)
// and STRICT single-use linear `s:ints` passing per docs/PURE_GS_LINEAR_INTS_GUIDE.md.
// Does not modify std/, src/selfhost/, or selfhost-pure-gs/gen/*.elf.
//
// Region ABI (s: 8192 i32 words, 32768 bytes LE):
//   s[0..511]     : Input byte buffer (1 byte per i32 word, masked & 255)
//   s[1024..1079] : Metadata & error codes
//     1024 = err_code (0=OK, 1=BAD_CHARSET, 2=BAD_ENC, 3=MALFORMED, 4=NESTED,
//                      5=WORD_TOO_LONG, 6=BAD_Q, 7=INJECTED_CTRL, 8=BAD_B64,
//                      9=BARE_CR_LF, 10=HDR_TOO_LONG, 11=TOO_MANY_HDRS,
//                      12=MULTI_FROM, 13=MULTI_SUBJECT)
//     1025 = out_len, 1026 = charset_id (1=UTF-8, 2=US-ASCII, 3=ISO-8859-1)
//     1027 = enc_id (1=Q, 2=B), 1028 = pos, 1029 = q1_pos, 1030 = q2_pos
//     1031 = from_cnt, 1032 = subj_cnt, 1033 = reply_mismatch
//   s[2048..2559] : Decoded / unfolded output buffer
//   s[7936..7943] : Summary tuple (overall_ok, passed, total, last_fail, r2047_ok, hdr_ok, abi_ver, magic)
//     magic = 1295135799 (0x4D323437 "M247"), abi_ver = 1
//   s[7944..7983] : Per-check PASS(1)/FAIL(0) flags for checks 1..40

fn r(s:ints, i:int) -> int = ints_get(s, i, 0);
fn w(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);
fn b(s:ints, i:int) -> int = r(s, i) & 255;

fn zero_step(s:ints, i:int, base:int) -> ints = w(s, base + i, 0);
fn zero_range(s:ints, base:int, n:int) -> ints = iterate(zero_step, n, s, base);

fn set_err(s:ints, code:int) -> ints =
  r(s, 1024) == 0 ? w(s, 1024, code) : s;

fn reset_state(s:ints) -> ints =
  zero_range(zero_range(zero_range(s, 0, 128), 1024, 56), 2048, 64);

fn wb1(s:ints, off:int, c0:int) -> ints = w(s, off, c0 & 255);
fn wb4(s:ints, off:int, a:int, c1:int, c2:int, c3:int) -> ints =
  wb1(wb1(wb1(wb1(s, off, a), off+1, c1), off+2, c2), off+3, c3);
fn wb8(s:ints, off:int, a:int, c1:int, c2:int, c3:int, c4:int, c5:int, c6:int, c7:int) -> ints =
  wb4(wb4(s, off, a, c1, c2, c3), off+4, c4, c5, c6, c7);

fn emit1(s:ints, c:int) -> ints =
  let o = r(s, 1025) in w(w(s, 2048 + o, c & 255), 1025, o + 1);

fn emit_safe(s:ints, c:int) -> ints =
  (c == 0 || c == 10 || c == 13) ? set_err(s, 7) : emit1(s, c);

fn emit_opt(s:ints, skip:int, c:int) -> ints =
  (skip == 1 || r(s, 1024) != 0) ? s : emit_safe(s, c);

fn upper(c:int) -> int = (c >= 97 && c <= 122) ? (c - 32) : c;

fn hex_val(c:int) -> int =
  (c >= 48 && c <= 57) ? (c - 48) :
  (c >= 65 && c <= 70) ? (c - 55) :
  (c >= 97 && c <= 102) ? (c - 87) : -1;

fn b64_val(c:int) -> int =
  (c >= 65 && c <= 90) ? (c - 65) :
  (c >= 97 && c <= 122) ? (c - 71) :
  (c >= 48 && c <= 57) ? (c + 4) :
  c == 43 ? 62 : c == 47 ? 63 : -1;

// ---------------------------------------------------------------------------
// 1. Q-encoding decoder (with encoded CR/LF/NUL smuggling rejection)
// ---------------------------------------------------------------------------
fn q_step(s:ints, i:int, end_off:int) -> ints =
  let pos = r(s, 1028) in
  (r(s, 1024) != 0 || pos >= end_off) ? s :
  let c = b(s, pos) in
  c == 95 ? w(emit1(s, 32), 1028, pos + 1) :
  c != 61 ? w(emit_safe(s, c), 1028, pos + 1) :
  pos + 2 >= end_off ? set_err(s, 6) :
  let h1 = hex_val(b(s, pos + 1)) in
  let h2 = hex_val(b(s, pos + 2)) in
  (h1 < 0 || h2 < 0) ? set_err(s, 6) :
  w(emit_safe(s, (h1 * 16) + h2), 1028, pos + 3);

fn decode_q(s:ints, start_off:int, end_off:int) -> ints =
  iterate(q_step, 75, w(w(s, 1025, 0), 1028, start_off), end_off);

// ---------------------------------------------------------------------------
// 2. Base64 B-encoding decoder (with encoded CR/LF/NUL smuggling rejection)
// ---------------------------------------------------------------------------
fn b64_quad(s:ints, pos:int) -> ints =
  let c0 = b(s, pos) in let c1 = b(s, pos + 1) in
  let c2 = b(s, pos + 2) in let c3 = b(s, pos + 3) in
  let v0 = b64_val(c0) in let v1 = b64_val(c1) in
  let v2 = c2 == 61 ? 0 : b64_val(c2) in
  let v3 = c3 == 61 ? 0 : b64_val(c3) in
  (v0 < 0 || v1 < 0 || (c2 != 61 && v2 < 0) || (c3 != 61 && v3 < 0)) ? set_err(s, 8) :
  let n0 = ((v0 * 4) + (v1 / 16)) & 255 in
  let n1 = (((v1 & 15) * 16) + (v2 / 4)) & 255 in
  let n2 = (((v2 & 3) * 64) + v3) & 255 in
  emit_opt(emit_opt(emit_safe(s, n0), c2 == 61 ? 1 : 0, n1), c3 == 61 ? 1 : 0, n2);

fn b64_step(s:ints, i:int, end_off:int) -> ints =
  let pos = r(s, 1028) in
  (r(s, 1024) != 0 || pos >= end_off) ? s :
  w(b64_quad(s, pos), 1028, pos + 4);

fn decode_b64(s:ints, start_off:int, end_off:int) -> ints =
  let len = end_off - start_off in
  (len == 0 || (len & 3) != 0) ? set_err(s, 8) :
  iterate(b64_step, 20, w(w(s, 1025, 0), 1028, start_off), end_off);

// ---------------------------------------------------------------------------
// 3. RFC 2047 Encoded-Word Validator & Decoder (=?charset?Q|B?text?=)
// ---------------------------------------------------------------------------
fn match_utf8(s:ints, off:int, len:int) -> int =
  (len == 5 && upper(b(s, off)) == 85 && upper(b(s, off+1)) == 84 &&
   upper(b(s, off+2)) == 70 && b(s, off+3) == 45 && b(s, off+4) == 56) ? 1 : 0;

fn match_ascii(s:ints, off:int, len:int) -> int =
  (len == 8 && upper(b(s, off)) == 85 && upper(b(s, off+1)) == 83 &&
   b(s, off+2) == 45 && upper(b(s, off+3)) == 65 && upper(b(s, off+4)) == 83 &&
   upper(b(s, off+5)) == 67 && upper(b(s, off+6)) == 73 && upper(b(s, off+7)) == 73) ? 1 : 0;

fn match_latin1(s:ints, off:int, len:int) -> int =
  (len == 10 && upper(b(s, off)) == 73 && upper(b(s, off+1)) == 83 &&
   upper(b(s, off+2)) == 79 && b(s, off+3) == 45 && b(s, off+4) == 56 &&
   b(s, off+5) == 56 && b(s, off+6) == 53 && b(s, off+7) == 57 &&
   b(s, off+8) == 45 && b(s, off+9) == 49) ? 1 : 0;

fn find_q1_step(s:ints, i:int, n:int) -> ints =
  (r(s, 1029) != 0 || i < 2 || i >= n) ? s :
  b(s, i) == 63 ? w(s, 1029, i) : s;

fn scan_text_step(s:ints, i:int, end_off:int) -> ints =
  (r(s, 1024) != 0 || i < r(s, 1030) || i >= end_off) ? s :
  let c = b(s, i) in
  (c == 32 || c == 9 || c == 13 || c == 10) ? set_err(s, 3) :
  (c == 61 && i + 1 < end_off && b(s, i + 1) == 63) ? set_err(s, 4) : s;

fn parse_ew_payload(s:ints, n:int) -> ints =
  let q1 = r(s, 1029) in
  let q2 = q1 + 2 in
  (q1 <= 2 || q2 >= n - 2 || b(s, q2) != 63) ? set_err(s, 3) :
  let cslen = q1 - 2 in
  let cs = match_utf8(s, 2, cslen) == 1 ? 1 :
           match_ascii(s, 2, cslen) == 1 ? 2 :
           match_latin1(s, 2, cslen) == 1 ? 3 : 0 in
  cs == 0 ? set_err(s, 1) :
  let ec = upper(b(s, q1 + 1)) in
  let enc = ec == 81 ? 1 : ec == 66 ? 2 : 0 in
  enc == 0 ? set_err(s, 2) :
  let t0 = q2 + 1 in
  let t1 = n - 2 in
  let s1 = iterate(scan_text_step, 75, w(w(w(s, 1026, cs), 1027, enc), 1030, t0), t1) in
  r(s1, 1024) != 0 ? s1 :
  enc == 1 ? decode_q(s1, t0, t1) : decode_b64(s1, t0, t1);

fn parse_encoded_word(s:ints, n:int) -> ints =
  n > 75 ? set_err(s, 5) :
  (n < 9 || b(s, 0) != 61 || b(s, 1) != 63 || b(s, n - 2) != 63 || b(s, n - 1) != 61) ? set_err(s, 3) :
  parse_ew_payload(iterate(find_q1_step, 24, w(s, 1029, 0), n), n);

// ---------------------------------------------------------------------------
// 4. RFC 5322 Header Folding/Unfolding & Spoofing Guards
// ---------------------------------------------------------------------------
fn unfold_step(s:ints, i:int, n:int) -> ints =
  let pos = r(s, 1028) in
  (r(s, 1024) != 0 || pos >= n) ? s :
  let c = b(s, pos) in
  let nxt = pos + 1 < n ? b(s, pos + 1) : 0 in
  let n2 = pos + 2 < n ? b(s, pos + 2) : 0 in
  c == 10 ? set_err(s, 9) :
  (c == 13 && nxt != 10) ? set_err(s, 9) :
  (c == 13 && nxt == 10 && (n2 == 32 || n2 == 9)) ? w(s, 1028, pos + 3) :
  (c == 13 && nxt == 10) ? w(emit1(emit1(s, 13), 10), 1028, pos + 2) :
  w(emit1(s, c), 1028, pos + 1);

fn unfold_hdr(s:ints, n:int) -> ints =
  iterate(unfold_step, 64, w(w(s, 1025, 0), 1028, 0), n);

fn check_hdr_limits(s:ints, line_len:int, hdr_cnt:int) -> ints =
  line_len > 998 ? set_err(s, 10) :
  hdr_cnt > 64 ? set_err(s, 11) : s;

fn hdr_reg(s:ints, kind:int) -> ints =
  kind == 1 ? (r(s, 1031) > 0 ? set_err(s, 12) : w(s, 1031, 1)) :
  kind == 2 ? (r(s, 1032) > 0 ? set_err(s, 13) : w(s, 1032, 1)) : s;

fn check_hdr_val_step(s:ints, i:int, n:int) -> ints =
  (i >= n || r(s, 1024) != 0) ? s :
  let c = b(s, i) in
  (c == 0 || c == 10 || c == 13) ? set_err(s, 7) : s;

fn check_hdr_val(s:ints, n:int) -> ints =
  iterate(check_hdr_val_step, 64, s, n);

fn check_reply_align(s:ints, from_dom:int, reply_dom:int) -> ints =
  w(s, 1033, from_dom == reply_dom ? 0 : 1);

// ---------------------------------------------------------------------------
// Assertion helpers
// ---------------------------------------------------------------------------
fn chk1(s:ints, idx:int, sl:int, e:int) -> ints =
  w(s, 7943 + idx, r(s, sl) == e ? 1 : 0);

fn chk2(s:ints, idx:int, s1:int, e1:int, s2:int, e2:int) -> ints =
  w(s, 7943 + idx, (r(s, s1) == e1 && r(s, s2) == e2) ? 1 : 0);

fn chk3(s:ints, idx:int, s1:int, e1:int, s2:int, e2:int, s3:int, e3:int) -> ints =
  w(s, 7943 + idx, (r(s, s1) == e1 && r(s, s2) == e2 && r(s, s3) == e3) ? 1 : 0);

// Checks 1..10: RFC 2047 token, charset, enc, nested, len
fn run_c1_c10(s:ints) -> ints =
  // 1: "=?UTF-8?Q?Hi?=" (len 14)
  let s1 = chk3(parse_encoded_word(wb8(wb8(reset_state(s), 0, 61,63,85,84,70,45,56,63), 8, 81,63,72,105,63,61,0,0), 14), 1, 1024, 0, 1026, 1, 1027, 1) in
  // 2: "=?us-ascii?Q?ok?=" (len 17)
  let s2 = chk3(parse_encoded_word(wb1(wb8(wb8(reset_state(s1), 0, 61,63,117,115,45,97,115,99), 8, 105,105,63,81,63,111,107,63), 16, 61), 17), 2, 1024, 0, 1026, 2, 1025, 2) in
  // 3: "=?ISO-8859-1?B?SGk=?=" (len 21)
  let s3 = chk3(parse_encoded_word(wb8(wb8(wb8(reset_state(s2), 0, 61,63,73,83,79,45,56,56), 8, 53,57,45,49,63,66,63,83), 16, 71,107,61,63,61,0,0,0), 21), 3, 1024, 0, 1026, 3, 1027, 2) in
  // 4: "=?KOI8-R?Q?x?=" -> ERR_BAD_CHARSET (1)
  let s4 = chk1(parse_encoded_word(wb8(wb8(reset_state(s3), 0, 61,63,75,79,73,56,45,82), 8, 63,81,63,120,63,61,0,0), 14), 4, 1024, 1) in
  // 5: "=?UTF-8?X?a?=" -> ERR_BAD_ENC (2)
  let s5 = chk1(parse_encoded_word(wb8(wb8(reset_state(s4), 0, 61,63,85,84,70,45,56,63), 8, 88,63,97,63,61,0,0,0), 13), 5, 1024, 2) in
  // 6: missing "=?" -> ERR_MALFORMED (3)
  let s6 = chk1(parse_encoded_word(wb8(reset_state(s5), 0, 85,84,70,45,56,63,81,63), 12), 6, 1024, 3) in
  // 7: unclosed (missing "?=") -> ERR_MALFORMED (3)
  let s7 = chk1(parse_encoded_word(wb8(wb8(reset_state(s6), 0, 61,63,85,84,70,45,56,63), 8, 81,63,72,105,0,0,0,0), 12), 7, 1024, 3) in
  // 8: nested "=?" inside text -> ERR_NESTED (4)
  let s8 = chk1(parse_encoded_word(wb8(wb8(reset_state(s7), 0, 61,63,85,84,70,45,56,63), 8, 81,63,61,63,63,61,0,0), 14), 8, 1024, 4) in
  // 9: len=76 > 75 -> ERR_WORD_TOO_LONG (5)
  let s9 = chk1(parse_encoded_word(reset_state(s8), 76), 9, 1024, 5) in
  // 10: space inside text "=?UTF-8?Q?a b?=" -> ERR_MALFORMED (3)
  chk1(parse_encoded_word(wb8(wb8(reset_state(s9), 0, 61,63,85,84,70,45,56,63), 8, 81,63,97,32,98,63,61,0), 15), 10, 1024, 3);

// Checks 11..18: Q-decoding & CRLF/NUL smuggling
fn run_c11_c18(s:ints) -> ints =
  let s1 = chk3(decode_q(wb8(reset_state(s), 0, 72,101,108,108,111,0,0,0), 0, 5), 11, 1024, 0, 1025, 5, 2048, 72) in
  let s2 = chk3(decode_q(wb4(reset_state(s1), 0, 97,95,98,0), 0, 3), 12, 1024, 0, 1025, 3, 2049, 32) in
  let s3 = chk3(decode_q(wb4(reset_state(s2), 0, 61,52,49,0), 0, 3), 13, 1024, 0, 1025, 1, 2048, 65) in
  let s4 = chk3(decode_q(wb4(reset_state(s3), 0, 61,54,97,0), 0, 3), 14, 1024, 0, 1025, 1, 2048, 106) in
  let s5 = chk1(decode_q(wb4(reset_state(s4), 0, 61,90,90,0), 0, 3), 15, 1024, 6) in
  let s6 = chk1(decode_q(wb8(reset_state(s5), 0, 97,61,48,68,61,48,65,98), 0, 8), 16, 1024, 7) in
  let s7 = chk1(decode_q(wb8(reset_state(s6), 0, 97,61,48,65,98,0,0,0), 0, 5), 17, 1024, 7) in
  chk1(decode_q(wb8(reset_state(s7), 0, 97,61,48,48,98,0,0,0), 0, 5), 18, 1024, 7);

// Checks 19..26: Base64 B-decoding & CRLF/NUL smuggling
fn run_c19_c26(s:ints) -> ints =
  let s1 = chk3(decode_b64(wb4(reset_state(s), 0, 83,71,107,61), 0, 4), 19, 1024, 0, 1025, 2, 2049, 105) in
  let s2 = chk3(decode_b64(wb4(reset_state(s1), 0, 89,87,74,106), 0, 4), 20, 1024, 0, 1025, 3, 2050, 99) in
  let s3 = chk3(decode_b64(wb4(reset_state(s2), 0, 84,81,61,61), 0, 4), 21, 1024, 0, 1025, 1, 2048, 77) in
  let s4 = chk1(decode_b64(wb4(reset_state(s3), 0, 83,71,107,0), 0, 3), 22, 1024, 8) in
  let s5 = chk1(decode_b64(wb4(reset_state(s4), 0, 83,71,33,107), 0, 4), 23, 1024, 8) in
  let s6 = chk1(decode_b64(wb4(reset_state(s5), 0, 68,81,111,61), 0, 4), 24, 1024, 7) in
  let s7 = chk1(decode_b64(wb4(reset_state(s6), 0, 67,103,61,61), 0, 4), 25, 1024, 7) in
  chk1(decode_b64(wb4(reset_state(s7), 0, 65,65,61,61), 0, 4), 26, 1024, 7);

// Checks 27..32: Header folding/unfolding & limits
fn run_c27_c32(s:ints) -> ints =
  let s1 = chk3(unfold_hdr(wb8(reset_state(s), 0, 65,13,10,32,66,0,0,0), 5), 27, 1024, 0, 1025, 2, 2049, 66) in
  let s2 = chk3(unfold_hdr(wb8(reset_state(s1), 0, 65,13,10,9,66,0,0,0), 5), 28, 1024, 0, 1025, 2, 2049, 66) in
  let s3 = chk1(unfold_hdr(wb4(reset_state(s2), 0, 65,10,66,0), 3), 29, 1024, 9) in
  let s4 = chk1(unfold_hdr(wb4(reset_state(s3), 0, 65,13,66,0), 3), 30, 1024, 9) in
  let s5 = chk1(check_hdr_limits(reset_state(s4), 999, 5), 31, 1024, 10) in
  chk1(check_hdr_limits(reset_state(s5), 80, 65), 32, 1024, 11);

// Checks 33..40: Spoofing, dup From/Subject, CRLF & full B end-to-end
fn run_c33_c40(s:ints) -> ints =
  let s1 = chk3(hdr_reg(hdr_reg(reset_state(s), 1), 2), 33, 1024, 0, 1031, 1, 1032, 1) in
  let s2 = chk1(hdr_reg(hdr_reg(reset_state(s1), 1), 1), 34, 1024, 12) in
  let s3 = chk1(hdr_reg(hdr_reg(reset_state(s2), 2), 2), 35, 1024, 13) in
  let s4 = chk1(check_hdr_val(wb4(reset_state(s3), 0, 97,64,98,0), 3), 36, 1024, 0) in
  let s5 = chk1(check_hdr_val(wb4(reset_state(s4), 0, 97,13,10,98), 4), 37, 1024, 7) in
  let s6 = chk1(check_reply_align(reset_state(s5), 42, 42), 38, 1033, 0) in
  let s7 = chk1(check_reply_align(reset_state(s6), 42, 99), 39, 1033, 1) in
  chk3(parse_encoded_word(wb8(wb8(reset_state(s7), 0, 61,63,85,84,70,45,56,63), 8, 66,63,83,71,107,61,63,61), 16), 40, 1024, 0, 1025, 2, 2048, 72);

fn sum_step(s:ints, i:int, dummy:int) -> ints =
  let ok = r(s, 7944 + i) in
  ok == 1 ? w(w(s, 7937, r(s, 7937) + 1), 7938, r(s, 7938) + 1)
          : w(w(s, 7939, i + 1), 7938, r(s, 7938) + 1);

fn finalize_sum(s:ints) -> ints =
  let ok = (r(s, 7937) == 40 && r(s, 7938) == 40 && r(s, 7939) == 0) ? 1 : 0 in
  w(w(w(w(w(s, 7936, ok), 7940, ok), 7941, ok), 7942, 1), 7943, 1295135799);

fn main(s:ints) -> ints =
  finalize_sum(iterate(sum_step, 40,
    run_c33_c40(run_c27_c32(run_c19_c26(run_c11_c18(run_c1_c10(zero_range(s, 7936, 48)))))), 0));
