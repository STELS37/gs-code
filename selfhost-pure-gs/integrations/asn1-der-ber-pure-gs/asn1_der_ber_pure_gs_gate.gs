// Standalone Pure-GS Zero-Libc Strict ASN.1 DER/BER/TLV Parser & Canonical Guard Gate
// Subsystem: selfhost-pure-gs/integrations/asn1-der-ber-pure-gs/asn1_der_ber_pure_gs_gate.{gs,elf}
// Compiler: selfhost-pure-gs/bin/gs_driver_p3.elf --det-compile <src> <out> --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
//
// Zero libc, deterministic, fail-closed. Uses pure `iterate(...)` loops (zero recursion)
// and STRICT single-use linear `s:ints` passing per docs/PURE_GS_LINEAR_INTS_GUIDE.md.
// Avoids signed i32 shifts (`<<`, `>>`, `^`); uses arithmetic `/`, `*`, `&`, `|`.
//
// Region ABI (s: 8192 i32 words, 32768 bytes LE):
//   s[0..511]     : Input DER/BER byte buffer (1 byte per i32 word, masked & 255)
//   s[1024..1045] : Metadata & error codes
//     1024 = err_code (0=OK, 1=EMPTY, 2=TRUNCATED, 3=TRAILING_BYTES, 4=INDEFINITE_LEN,
//                      5=NON_MINIMAL_LEN, 6=LEN_OVERFLOW, 7=HIGH_TAG_UNSUPPORTED,
//                      8=DEPTH_EXCEEDED, 9=BAD_INT_ENCODING, 10=BAD_BOOL, 11=BAD_NULL,
//                      12=BAD_BITSTR, 13=BAD_OID, 14=BAD_TIME, 15=CONSTRUCTED_MISMATCH)
//     1025 = tag_raw, 1026 = tag_class, 1027 = tag_constructed, 1028 = tag_num
//     1029 = hdr_len, 1030 = val_len, 1031 = val_off, 1032 = next_off
//     1033 = max_depth_seen, 1034 = tlv_count, 1035 = cur_off, 1036 = stack_top
//   s[2048..2079] : Explicit nesting stack (end_off of open constructed TLVs)
//   s[7936..7943] : Summary tuple (overall_ok, passed, total, last_fail, tlv_ok, prim_ok, abi_ver, magic)
//     magic = 1095978545 (0x41534E31 "ASN1"), abi_ver = 1
//   s[7944..7985] : Per-check PASS(1)/FAIL(0) flags for checks 1..42

// ---------------------------------------------------------------------------
// Low-level strictly linear helpers
// ---------------------------------------------------------------------------
fn r(s:ints, i:int) -> int = ints_get(s, i, 0);
fn w(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);
fn b(s:ints, i:int) -> int = r(s, i) & 255;

fn zero_step(s:ints, i:int, base:int) -> ints = w(s, base + i, 0);
fn zero_range(s:ints, base:int, n:int) -> ints = iterate(zero_step, n, s, base);

fn set_err(s:ints, code:int) -> ints =
  r(s, 1024) == 0 ? w(s, 1024, code) : s;

fn reset_state(s:ints) -> ints =
  zero_range(zero_range(zero_range(s, 0, 280), 1024, 24), 2048, 32);

fn is_digit(c:int) -> int = (c >= 48 && c <= 57) ? 1 : 0;
fn d2(s:ints, off:int) -> int = ((b(s, off) - 48) * 10) + (b(s, off + 1) - 48);

// ---------------------------------------------------------------------------
// 1. ASN.1 DER/BER TLV Header Parser
// ---------------------------------------------------------------------------
fn len_acc_step(s:ints, i:int, base:int) -> ints =
  let cur = r(s, 1030) in
  w(s, 1030, (cur * 256) + b(s, base + i));

fn parse_len_long(s:ints, off:int, total:int, lbyte:int) -> ints =
  lbyte == 128 ? set_err(s, 4) :
  lbyte == 255 ? set_err(s, 6) :
  let nbytes = lbyte & 127 in
  nbytes > 4 ? set_err(s, 6) :
  (off + 2 + nbytes > total) ? set_err(s, 2) :
  b(s, off + 2) == 0 ? set_err(s, 5) :
  let s1 = iterate(len_acc_step, nbytes, w(s, 1030, 0), off + 2) in
  let vlen = r(s1, 1030) in
  vlen < 128 ? set_err(s1, 5) :
  (nbytes > 1 && vlen < 256) ? set_err(s1, 5) :
  (nbytes > 2 && vlen < 65536) ? set_err(s1, 5) :
  let hdr = 2 + nbytes in
  let voff = off + hdr in
  (voff + vlen > total) ? set_err(s1, 2) :
  w(w(w(s1, 1029, hdr), 1031, voff), 1032, voff + vlen);

fn parse_tlv_at(s:ints, off:int, total:int) -> ints =
  total <= 0 ? set_err(s, 1) :
  (off + 2 > total) ? set_err(s, 2) :
  let tag = b(s, off) in
  let cls = (tag / 64) & 3 in
  let constr = (tag / 32) & 1 in
  let tnum = tag & 31 in
  let s1 = w(w(w(w(s, 1025, tag), 1026, cls), 1027, constr), 1028, tnum) in
  tnum == 31 ? set_err(s1, 7) :
  let lbyte = b(s1, off + 1) in
  lbyte < 128 ? (
    let voff = off + 2 in
    (voff + lbyte > total) ? set_err(s1, 2) :
    w(w(w(w(s1, 1029, 2), 1030, lbyte), 1031, voff), 1032, voff + lbyte)
  ) : parse_len_long(s1, off, total, lbyte);

// Validate single top-level TLV with no trailing bytes
fn parse_single_tlv(s:ints, total:int) -> ints =
  let s1 = parse_tlv_at(s, 0, total) in
  r(s1, 1024) != 0 ? s1 :
  r(s1, 1032) != total ? set_err(s1, 3) : s1;

// ---------------------------------------------------------------------------
// 2. Iterative Nesting Parser (max depth = 8)
// ---------------------------------------------------------------------------
fn pop_done_step(s:ints, i:int, cur:int) -> ints =
  let top = r(s, 1036) in
  top <= 0 ? s :
  r(s, 2048 + top - 1) <= cur ? w(s, 1036, top - 1) : s;

fn push_seq_and_count(s:ints, top:int, constr:int, voff:int, next_off:int) -> ints =
  let s1 = w(s, 1034, r(s, 1034) + 1) in
  constr == 1 ?
    w(w(w(s1, 2048 + top, next_off), 1036, top + 1), 1035, voff) :
    w(s1, 1035, next_off);

fn nest_step(s:ints, i:int, total:int) -> ints =
  let cur = r(s, 1035) in
  r(s, 1024) != 0 ? s :
  cur >= total ? s :
  let s1 = iterate(pop_done_step, 10, s, cur) in
  let top = r(s1, 1036) in
  let bound = top > 0 ? r(s1, 2048 + top - 1) : total in
  let s2 = parse_tlv_at(s1, cur, bound) in
  r(s2, 1024) != 0 ? s2 :
  let depth_now = top + 1 in
  let s3 = depth_now > r(s2, 1033) ? w(s2, 1033, depth_now) : s2 in
  depth_now > 8 ? set_err(s3, 8) :
  push_seq_and_count(s3, top, r(s3, 1027), r(s3, 1031), r(s3, 1032));

fn parse_nested(s:ints, total:int) -> ints =
  total <= 0 ? set_err(s, 1) :
  let s1 = iterate(nest_step, 32, w(w(w(w(s, 1033, 0), 1034, 0), 1035, 0), 1036, 0), total) in
  r(s1, 1024) != 0 ? s1 :
  r(s1, 1035) != total ? set_err(s1, 3) : s1;

// ---------------------------------------------------------------------------
// 3. DER Primitive Validators
// ---------------------------------------------------------------------------
fn check_der_int(s:ints, voff:int, vlen:int) -> ints =
  vlen <= 0 ? set_err(s, 9) :
  vlen == 1 ? s :
  let b0 = b(s, voff) in
  let b1 = b(s, voff + 1) in
  (b0 == 0 && b1 < 128) ? set_err(s, 9) :
  (b0 == 255 && b1 >= 128) ? set_err(s, 9) : s;

fn check_der_bool(s:ints, voff:int, vlen:int) -> ints =
  vlen != 1 ? set_err(s, 10) :
  let v = b(s, voff) in
  (v == 0 || v == 255) ? s : set_err(s, 10);

fn check_der_null(s:ints, vlen:int) -> ints =
  vlen == 0 ? s : set_err(s, 11);

fn pow2_small(n:int) -> int =
  n == 0 ? 1 : n == 1 ? 2 : n == 2 ? 4 : n == 3 ? 8 :
  n == 4 ? 16 : n == 5 ? 32 : n == 6 ? 64 : 128;

fn check_der_bitstr(s:ints, voff:int, vlen:int) -> ints =
  vlen <= 0 ? set_err(s, 12) :
  let unused = b(s, voff) in
  unused > 7 ? set_err(s, 12) :
  (vlen == 1 && unused != 0) ? set_err(s, 12) :
  unused == 0 ? s :
  let mask = pow2_small(unused) - 1 in
  (b(s, voff + vlen - 1) & mask) != 0 ? set_err(s, 12) : s;

// OID base-128 minimal encoding & continuation check
// 1037 = in_subid (0=start of subid, 1=continuation)
fn oid_step(s:ints, i:int, voff:int) -> ints =
  let c = b(s, voff + i) in
  r(s, 1024) != 0 ? s :
  (r(s, 1037) == 0 && c == 128) ? set_err(s, 13) :
  w(s, 1037, c >= 128 ? 1 : 0);

fn check_der_oid(s:ints, voff:int, vlen:int) -> ints =
  vlen <= 0 ? set_err(s, 13) :
  let s1 = iterate(oid_step, vlen, w(s, 1037, 0), voff) in
  r(s1, 1024) != 0 ? s1 :
  r(s1, 1037) != 0 ? set_err(s1, 13) : s1;

fn check_digits_step(s:ints, i:int, base:int) -> ints =
  is_digit(b(s, base + i)) == 0 ? set_err(s, 14) : s;

fn check_time_fields(s:ints, off:int) -> ints =
  let mo = d2(s, off) in
  let dy = d2(s, off + 2) in
  let hr = d2(s, off + 4) in
  let mn = d2(s, off + 6) in
  let sc = d2(s, off + 8) in
  (mo < 1 || mo > 12 || dy < 1 || dy > 31 || hr > 23 || mn > 59 || sc > 59) ?
    set_err(s, 14) : s;

fn check_der_utctime(s:ints, voff:int, vlen:int) -> ints =
  vlen != 13 ? set_err(s, 14) :
  b(s, voff + 12) != 90 ? set_err(s, 14) :
  let s1 = iterate(check_digits_step, 12, s, voff) in
  r(s1, 1024) != 0 ? s1 : check_time_fields(s1, voff + 2);

fn check_der_gentime(s:ints, voff:int, vlen:int) -> ints =
  vlen != 15 ? set_err(s, 14) :
  b(s, voff + 14) != 90 ? set_err(s, 14) :
  let s1 = iterate(check_digits_step, 14, s, voff) in
  r(s1, 1024) != 0 ? s1 : check_time_fields(s1, voff + 4);

fn parse_der_prim(s:ints, total:int) -> ints =
  let s1 = parse_single_tlv(s, total) in
  r(s1, 1024) != 0 ? s1 :
  let cls = r(s1, 1026) in
  let constr = r(s1, 1027) in
  let tnum = r(s1, 1028) in
  let voff = r(s1, 1031) in
  let vlen = r(s1, 1030) in
  cls != 0 ? s1 :
  (constr == 1 && (tnum == 1 || tnum == 2 || tnum == 3 || tnum == 5 || tnum == 6 || tnum == 23 || tnum == 24)) ?
    set_err(s1, 15) :
  tnum == 1 ? check_der_bool(s1, voff, vlen) :
  tnum == 2 ? check_der_int(s1, voff, vlen) :
  tnum == 3 ? check_der_bitstr(s1, voff, vlen) :
  tnum == 5 ? check_der_null(s1, vlen) :
  tnum == 6 ? check_der_oid(s1, voff, vlen) :
  tnum == 23 ? check_der_utctime(s1, voff, vlen) :
  tnum == 24 ? check_der_gentime(s1, voff, vlen) : s1;

// ---------------------------------------------------------------------------
// Buffer writers & check helpers
// ---------------------------------------------------------------------------
fn wb1(s:ints, i:int, v:int) -> ints = w(s, i, v);
fn wb4(s:ints, i:int, a:int, b1:int, c:int, d:int) -> ints =
  w(w(w(w(s, i, a), i+1, b1), i+2, c), i+3, d);
fn wb8(s:ints, i:int, a0:int, a1:int, a2:int, a3:int, a4:int, a5:int, a6:int, a7:int) -> ints =
  wb4(wb4(s, i, a0, a1, a2, a3), i+4, a4, a5, a6, a7);

fn chk_eq(s:ints, id:int, slot:int, want:int) -> ints =
  w(s, 7943 + id, r(s, slot) == want ? 1 : 0);

fn chk_eq2(s:ints, id:int, sl1:int, w1:int, sl2:int, w2:int) -> ints =
  w(s, 7943 + id, (r(s, sl1) == w1 && r(s, sl2) == w2) ? 1 : 0);

fn chk_eq3(s:ints, id:int, sl1:int, w1:int, sl2:int, w2:int, sl3:int, w3:int) -> ints =
  w(s, 7943 + id, (r(s, sl1) == w1 && r(s, sl2) == w2 && r(s, sl3) == w3) ? 1 : 0);

// Build N nested SEQUENCE headers wrapping NULL (05 00)
fn put_nest_hdr(s:ints, i:int, depth:int) -> ints =
  let inner_len = 2 + ((depth - 1 - i) * 2) in
  wb1(wb1(s, i * 2, 48), (i * 2) + 1, inner_len);

fn put_nested_seq(s:ints, depth:int) -> ints =
  wb1(wb1(iterate(put_nest_hdr, depth, reset_state(s), depth), depth * 2, 5), (depth * 2) + 1, 0);

// ---------------------------------------------------------------------------
// Checks 1..16: TLV Header, Length & Nesting
// ---------------------------------------------------------------------------
fn run_c1_c16(s:ints) -> ints =
  let s1 = chk_eq3(parse_single_tlv(wb4(reset_state(s), 0, 1, 1, 255, 0), 3), 1, 1024, 0, 1028, 1, 1030, 1) in
  let s2 = chk_eq3(parse_single_tlv(wb8(reset_state(s1), 0, 160, 3, 2, 1, 5, 0, 0, 0), 5), 2, 1024, 0, 1026, 2, 1027, 1) in
  let s3 = chk_eq3(parse_single_tlv(wb4(reset_state(s2), 0, 69, 0, 0, 0), 2), 3, 1024, 0, 1026, 1, 1028, 5) in
  let s4 = chk_eq3(parse_single_tlv(wb4(reset_state(s3), 0, 4, 129, 128, 0), 131), 4, 1024, 0, 1029, 3, 1030, 128) in
  let s5 = chk_eq3(parse_single_tlv(wb4(reset_state(s4), 0, 4, 130, 1, 0), 260), 5, 1024, 0, 1029, 4, 1030, 256) in
  let s6 = chk_eq(parse_single_tlv(reset_state(s5), 0), 6, 1024, 1) in
  let s7 = chk_eq(parse_single_tlv(wb4(reset_state(s6), 0, 2, 2, 5, 0), 3), 7, 1024, 2) in
  let s8 = chk_eq(parse_single_tlv(wb4(reset_state(s7), 0, 5, 0, 153, 0), 3), 8, 1024, 3) in
  let s9 = chk_eq(parse_single_tlv(wb4(reset_state(s8), 0, 48, 128, 0, 0), 4), 9, 1024, 4) in
  let s10 = chk_eq(parse_single_tlv(wb4(reset_state(s9), 0, 4, 129, 127, 0), 130), 10, 1024, 5) in
  let s11 = chk_eq(parse_single_tlv(wb4(reset_state(s10), 0, 4, 130, 0, 128), 132), 11, 1024, 5) in
  let s12 = chk_eq(parse_single_tlv(wb4(reset_state(s11), 0, 4, 255, 0, 0), 4), 12, 1024, 6) in
  let s13 = chk_eq(parse_single_tlv(wb4(reset_state(s12), 0, 4, 133, 1, 0), 8), 13, 1024, 6) in
  let s14 = chk_eq(parse_single_tlv(wb4(reset_state(s13), 0, 31, 1, 0, 0), 3), 14, 1024, 7) in
  let s15 = chk_eq3(parse_nested(put_nested_seq(s14, 3), 8), 15, 1024, 0, 1033, 4, 1034, 4) in
  chk_eq(parse_nested(put_nested_seq(s15, 8), 18), 16, 1024, 8);

// ---------------------------------------------------------------------------
// Checks 17..30: DER INTEGER, BOOLEAN, NULL, BIT STRING
// ---------------------------------------------------------------------------
fn run_c17_c30(s:ints) -> ints =
  let s1 = chk_eq(parse_der_prim(wb4(reset_state(s), 0, 2, 1, 0, 0), 3), 17, 1024, 0) in
  let s2 = chk_eq(parse_der_prim(wb4(reset_state(s1), 0, 2, 1, 127, 0), 3), 18, 1024, 0) in
  let s3 = chk_eq(parse_der_prim(wb4(reset_state(s2), 0, 2, 2, 0, 128), 4), 19, 1024, 0) in
  let s4 = chk_eq(parse_der_prim(wb4(reset_state(s3), 0, 2, 1, 128, 0), 3), 20, 1024, 0) in
  let s5 = chk_eq(parse_der_prim(wb4(reset_state(s4), 0, 2, 2, 255, 127), 4), 21, 1024, 0) in
  let s6 = chk_eq(parse_der_prim(wb4(reset_state(s5), 0, 2, 0, 0, 0), 2), 22, 1024, 9) in
  let s7 = chk_eq(parse_der_prim(wb4(reset_state(s6), 0, 2, 2, 0, 127), 4), 23, 1024, 9) in
  let s8 = chk_eq(parse_der_prim(wb4(reset_state(s7), 0, 2, 2, 255, 128), 4), 24, 1024, 9) in
  let s9 = chk_eq(parse_der_prim(wb4(reset_state(s8), 0, 1, 1, 0, 0), 3), 25, 1024, 0) in
  let s10 = chk_eq(parse_der_prim(wb4(reset_state(s9), 0, 1, 1, 1, 0), 3), 26, 1024, 10) in
  let s11 = chk_eq(parse_der_prim(wb4(reset_state(s10), 0, 5, 0, 0, 0), 2), 27, 1024, 0) in
  let s12 = chk_eq(parse_der_prim(wb4(reset_state(s11), 0, 5, 1, 0, 0), 3), 28, 1024, 11) in
  let s13 = chk_eq(parse_der_prim(wb8(reset_state(s12), 0, 3, 3, 4, 160, 240, 0, 0, 0), 5), 29, 1024, 0) in
  chk_eq(parse_der_prim(wb4(reset_state(s13), 0, 3, 2, 8, 255), 4), 30, 1024, 12);

// ---------------------------------------------------------------------------
// Checks 31..42: BIT STRING pad, OID, UTCTime, GeneralizedTime, constructed guard
// ---------------------------------------------------------------------------
fn put_utctime(s:ints, m_hi:int, m_lo:int) -> ints =
  wb8(wb8(reset_state(s), 0, 23, 13, 50, 54, m_hi, m_lo, 50, 54), 8, 48, 51, 48, 48, 48, 48, 90, 0);

fn put_gentime(s:ints, h_hi:int, h_lo:int) -> ints =
  wb1(wb8(wb8(reset_state(s), 0, 24, 15, 50, 48, 50, 54, 49, 50), 8, 50, 54, h_hi, h_lo, 48, 48, 48, 48), 16, 90);

fn run_c31_c42(s:ints) -> ints =
  // 31: BIT STRING non-zero pad bits (unused=4, last=0xF1)
  let s1 = chk_eq(parse_der_prim(wb4(reset_state(s), 0, 3, 2, 4, 241), 4), 31, 1024, 12) in
  // 32: BIT STRING empty
  let s2 = chk_eq(parse_der_prim(wb4(reset_state(s1), 0, 3, 0, 0, 0), 2), 32, 1024, 12) in
  // 33: valid OID 1.2.840.113549 (06 06 2A 86 48 86 F7 0D)
  let s3 = chk_eq(parse_der_prim(wb8(reset_state(s2), 0, 6, 6, 42, 134, 72, 134, 247, 13), 8), 33, 1024, 0) in
  // 34: empty OID
  let s4 = chk_eq(parse_der_prim(wb4(reset_state(s3), 0, 6, 0, 0, 0), 2), 34, 1024, 13) in
  // 35: non-minimal OID subid (leading 0x80)
  let s5 = chk_eq(parse_der_prim(wb4(reset_state(s4), 0, 6, 2, 42, 128), 4), 35, 1024, 13) in
  // 36: truncated OID continuation (ends with 0x86)
  let s6 = chk_eq(parse_der_prim(wb4(reset_state(s5), 0, 6, 2, 42, 134), 4), 36, 1024, 13) in
  // 37: valid UTCTime 261226030000Z
  let s7 = chk_eq(parse_der_prim(put_utctime(s6, 49, 50), 15), 37, 1024, 0) in
  // 38: UTCTime missing trailing 'Z'
  let s8 = chk_eq(parse_der_prim(wb1(put_utctime(s7, 49, 50), 14, 88), 15), 38, 1024, 14) in
  // 39: UTCTime bad month 13
  let s9 = chk_eq(parse_der_prim(put_utctime(s8, 49, 51), 15), 39, 1024, 14) in
  // 40: valid GeneralizedTime 20261226030000Z
  let s10 = chk_eq(parse_der_prim(put_gentime(s9, 48, 51), 17), 40, 1024, 0) in
  // 41: GeneralizedTime bad hour 24
  let s11 = chk_eq(parse_der_prim(put_gentime(s10, 50, 52), 17), 41, 1024, 14) in
  // 42: constructed INTEGER (0x22 03 02 01 05) rejected
  chk_eq(parse_der_prim(wb8(reset_state(s11), 0, 34, 3, 2, 1, 5, 0, 0, 0), 5), 42, 1024, 15);

// ---------------------------------------------------------------------------
// Summary aggregation over s[7944..7985]
// ---------------------------------------------------------------------------
fn sum_step(s:ints, i:int, dummy:int) -> ints =
  let ok = r(s, 7944 + i) in
  ok == 1 ? w(w(s, 7937, r(s, 7937) + 1), 7938, r(s, 7938) + 1)
          : w(w(s, 7939, i + 1), 7938, r(s, 7938) + 1);

fn finalize_sum(s:ints) -> ints =
  let ok = (r(s, 7937) == 42 && r(s, 7938) == 42 && r(s, 7939) == 0) ? 1 : 0 in
  w(w(w(w(w(s, 7936, ok), 7940, ok), 7941, ok), 7942, 1), 7943, 1095978545);

fn main(s:ints) -> ints =
  finalize_sum(iterate(sum_step, 42,
    run_c31_c42(run_c17_c30(run_c1_c16(zero_range(s, 7936, 50)))), 0));
