// Standalone Pure-GS Zero-Libc ISO 8583 Financial Frame Parser & Validator
// Subsystem: selfhost-pure-gs/integrations/iso8583-pure-gs/iso8583_pure_gs_gate.{gs,elf}
// Compiler: ./selfhost-pure-gs/runtime/gs_driver_p3.elf --det-compile <src> <out> \
//           --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
//
// Zero libc, zero imports, deterministic, fail-closed.
// Strict single-use linear s:ints passing and flat iterate(...) loops (zero recursion,
// zero nested iterate) per docs/PURE_GS_LINEAR_INTS_GUIDE.md.
// All scalar values read before ints_set are passed as call-by-value int parameters.
//
// Error codes:
//   0  = OK
//   1  = ERR_MTI_TRUNC
//   2  = ERR_MTI_NON_DIGIT
//   3  = ERR_MTI_INVALID
//   4  = ERR_BITMAP_TRUNC
//   5  = ERR_FIELD_TRUNC
//   6  = ERR_FIELD_LEN_NON_DIGIT
//   7  = ERR_FIELD_LEN_OVERFLOW
//   8  = ERR_FIELD_NON_NUMERIC
//   9  = ERR_FIELD_BAD_ANS
//   10 = ERR_UNSUPPORTED_FIELD
//   11 = ERR_TRAILING_BYTES
//   12 = ERR_MISSING_MANDATORY
//   13 = ERR_PAN_LEN
//   14 = ERR_PAN_NON_DIGIT
//   15 = ERR_PAN_LUHN

// ---------------------------------------------------------------------------
// Basic linear ints helpers
// ---------------------------------------------------------------------------
fn r(s:ints, i:int) -> int = ints_get(s, i, 0);
fn w(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);

fn zero_step(s:ints, i:int, base:int) -> ints = w(s, base + i, 0);
fn zero_range(s:ints, base:int, n:int) -> ints = iterate(zero_step, n, s, base);

fn put4(s:ints, o:int, a:int, b:int, c:int, d:int) -> ints =
  w(w(w(w(s, o, a), o + 1, b), o + 2, c), o + 3, d);

fn put8(s:ints, o:int, a:int, b:int, c:int, d:int, e:int, f:int, g:int, h:int) -> ints =
  put4(put4(s, o, a, b, c, d), o + 4, e, f, g, h);

// Result slots: s[1120]=ok, s[1121]=err, s[1122]=aux1, s[1123]=aux2
fn set_res(s:ints, ok:int, err:int, aux1:int, aux2:int) -> ints =
  w(w(w(w(s, 1120, ok), 1121, err), 1122, aux1), 1123, aux2);

// Single-use linear check flag recorders (s[7944..7985])
fn rec(s:ints, idx:int, ok:int) -> ints = w(s, 7944 + (idx - 1), ok);
fn rec_ok(s:ints, idx:int) -> ints = rec(s, idx, r(s, 1120) == 1 ? 1 : 0);
fn rec_err(s:ints, idx:int, err:int) -> ints = rec(s, idx, (r(s, 1120) == 0 && r(s, 1121) == err) ? 1 : 0);
fn rec_eq(s:ints, idx:int, off:int, want:int) -> ints = rec(s, idx, r(s, off) == want ? 1 : 0);
fn rec_ok_acc(s:ints, acc:int) -> ints = w(s, acc, (r(s, acc) == 1 && r(s, 1120) == 1) ? 1 : 0);
fn rec_err_acc(s:ints, acc:int, err:int) -> ints = w(s, acc, (r(s, acc) == 1 && r(s, 1120) == 0 && r(s, 1121) == err) ? 1 : 0);
fn rec_eq_acc(s:ints, acc:int, off:int, want:int) -> ints = w(s, acc, (r(s, acc) == 1 && r(s, off) == want) ? 1 : 0);

// ---------------------------------------------------------------------------
// Character classification helpers
// ---------------------------------------------------------------------------
fn is_digit(c:int) -> int = (c >= 48 && c <= 57) ? 1 : 0;
fn is_alpha(c:int) -> int = ((c >= 65 && c <= 90) || (c >= 97 && c <= 122)) ? 1 : 0;
fn is_alnum(c:int) -> int = (is_digit(c) == 1 || is_alpha(c) == 1) ? 1 : 0;
fn is_ans(c:int) -> int = (c >= 32 && c <= 126) ? 1 : 0;

// ---------------------------------------------------------------------------
// MTI Validator (4 ASCII digits: version, class, function, origin)
// ---------------------------------------------------------------------------
fn mti_validate_digits(s:ints, d0:int, d1:int, d2:int, d3:int) -> ints =
  (d0 < 0 || d0 > 9 || d1 < 1 || d1 > 9 || d2 < 0 || d2 > 4 || d3 < 0 || d3 > 5) ?
    set_res(s, 0, 3, d1, d2) :
  set_res(w(w(s, 1208, d1), 1209, d2), 1, 0, d1, d2);

fn mti_validate(s:ints, off:int, len:int) -> ints =
  len < 4 ? set_res(s, 0, 1, 0, 0) :
  (is_digit(r(s, off)) == 0 || is_digit(r(s, off + 1)) == 0 ||
   is_digit(r(s, off + 2)) == 0 || is_digit(r(s, off + 3)) == 0) ?
    set_res(s, 0, 2, 0, 0) :
  mti_validate_digits(s, r(s, off) - 48, r(s, off + 1) - 48, r(s, off + 2) - 48, r(s, off + 3) - 48);

// ---------------------------------------------------------------------------
// Luhn Checksum (ISO/IEC 7812) for PAN (12..19 ASCII digits)
// State: s[1740]=err, s[1741]=sum
// ---------------------------------------------------------------------------
fn luhn_add(s:ints, d:int, from_right:int) -> ints =
  let dbl = (from_right % 2) == 1 ? d * 2 : d in
  let adj = dbl > 9 ? dbl - 9 : dbl in
  w(s, 1741, r(s, 1741) + adj);

fn luhn_step(s:ints, i:int, off:int, len:int) -> ints =
  r(s, 1740) != 0 ? s :
  is_digit(r(s, off + i)) == 0 ? w(s, 1740, 14) :
  luhn_add(s, r(s, off + i) - 48, (len - 1) - i);

fn luhn_finish(s:ints, len:int) -> ints =
  r(s, 1740) != 0 ? set_res(s, 0, r(s, 1740), 0, len) :
  (r(s, 1741) % 10) == 0 ? set_res(s, 1, 0, r(s, 1741), len) :
  set_res(s, 0, 15, r(s, 1741), len);

fn luhn_check(s:ints, off:int, len:int) -> ints =
  (len < 12 || len > 19) ? set_res(s, 0, 13, 0, len) :
  let s0 = w(w(s, 1740, 0), 1741, 0) in
  luhn_finish(iterate(luhn_step, len, s0, off, len), len);

// ---------------------------------------------------------------------------
// PAN Masking / Redaction Guard: first6 + '*'*(len-10) + last4 -> s[1700..]
// ---------------------------------------------------------------------------
fn pan_mask_step(s:ints, i:int, off:int, len:int) -> ints =
  let ch = (i < 6 || i >= len - 4) ? r(s, off + i) : 42 in
  w(s, 1700 + i, ch);

fn pan_mask_validate_step(s:ints, i:int, off:int, len:int) -> ints =
  is_digit(r(s, off + i)) == 0 ? w(s, 1742, 14) : s;

fn pan_mask_after_val(s:ints, off:int, len:int) -> ints =
  r(s, 1742) != 0 ? set_res(s, 0, 14, 0, len) :
  set_res(iterate(pan_mask_step, len, zero_range(s, 1700, 32), off, len), 1, 0, len - 10, len);

fn pan_mask(s:ints, off:int, len:int) -> ints =
  (len < 12 || len > 19) ? set_res(s, 0, 13, 0, len) :
  pan_mask_after_val(iterate(pan_mask_validate_step, len, w(s, 1742, 0), off, len), off, len);

// ---------------------------------------------------------------------------
// ISO 8583 Field Spec Table
// kind: 0=unsupported, 1=fixed n, 2=fixed an, 3=fixed ans, 4=fixed b,
//       5=LLVAR n, 6=LLVAR ans, 7=LLLVAR b
// ---------------------------------------------------------------------------
fn field_kind(b:int) -> int =
  b == 2 ? 5 :
  b == 3 ? 1 :
  b == 4 ? 1 :
  b == 7 ? 1 :
  b == 11 ? 1 :
  b == 12 ? 1 :
  b == 13 ? 1 :
  b == 32 ? 5 :
  b == 37 ? 2 :
  b == 39 ? 2 :
  b == 41 ? 3 :
  b == 49 ? 1 :
  b == 52 ? 4 :
  b == 55 ? 7 :
  b == 64 ? 4 :
  b == 70 ? 1 :
  b == 102 ? 6 :
  b == 128 ? 4 :
  0;

fn field_len(b:int) -> int =
  b == 2 ? 19 :
  b == 3 ? 6 :
  b == 4 ? 12 :
  b == 7 ? 10 :
  b == 11 ? 6 :
  b == 12 ? 6 :
  b == 13 ? 4 :
  b == 32 ? 11 :
  b == 37 ? 12 :
  b == 39 ? 2 :
  b == 41 ? 8 :
  b == 49 ? 3 :
  b == 52 ? 8 :
  b == 55 ? 999 :
  b == 64 ? 8 :
  b == 70 ? 3 :
  b == 102 ? 28 :
  b == 128 ? 8 :
  0;

// ---------------------------------------------------------------------------
// Bitmap extraction (raw 8B primary, optional 8B secondary when bit 1 == 1)
// ---------------------------------------------------------------------------
fn bm_extract_bit(s:ints, i:int, off:int) -> ints =
  let bi = i / 8 in
  let sh = 7 - (i % 8) in
  let bv = r(s, off + bi) in
  let bit_on = u32_and(u32_shr(bv, sh), 1) in
  w(s, 1300 + (i + 1), bit_on);

// ---------------------------------------------------------------------------
// Field content validators (flat iterate)
// State: s[1743]=err
// ---------------------------------------------------------------------------
fn chk_num_step(s:ints, i:int, off:int) -> ints =
  r(s, 1743) != 0 ? s :
  is_digit(r(s, off + i)) == 0 ? w(s, 1743, 8) : s;

fn chk_an_step(s:ints, i:int, off:int) -> ints =
  r(s, 1743) != 0 ? s :
  is_alnum(r(s, off + i)) == 0 ? w(s, 1743, 9) : s;

fn chk_ans_step(s:ints, i:int, off:int) -> ints =
  r(s, 1743) != 0 ? s :
  is_ans(r(s, off + i)) == 0 ? w(s, 1743, 9) : s;

fn validate_field_bytes(s:ints, kind:int, foff:int, flen:int) -> ints =
  (kind == 1 || kind == 5) ? iterate(chk_num_step, flen, w(s, 1743, 0), foff) :
  kind == 2 ? iterate(chk_an_step, flen, w(s, 1743, 0), foff) :
  (kind == 3 || kind == 6) ? iterate(chk_ans_step, flen, w(s, 1743, 0), foff) :
  w(s, 1743, 0);

// ---------------------------------------------------------------------------
// Frame decoder step over bits 2..128 (i = 0..126 -> bit = i + 2)
// ---------------------------------------------------------------------------
fn iso_fail(s:ints, err:int) -> ints = r(s, 1200) == 0 ? w(s, 1200, err) : s;

fn __l_store_field_ok(s:ints, bit:int, foff:int, flen:int, new_pos:int, new_cnt:int) -> ints =
  let s1 = w(w(s, 1440 + bit, foff), 1570 + bit, flen) in
  let s2 = w(w(s1, 1201, new_pos), 1205, new_cnt) in
  bit == 2 ? w(w(s2, 1206, foff), 1207, flen) : s2;

fn decode_field_body_done(s:ints, bit:int, foff:int, flen:int, new_pos:int) -> ints =
  r(s, 1743) != 0 ? iso_fail(s, r(s, 1743)) :
  __l_store_field_ok(s, bit, foff, flen, new_pos, r(s, 1205) + 1);

fn decode_field_body(s:ints, bit:int, kind:int, foff:int, flen:int, max_end:int) -> ints =
  foff + flen > max_end ? iso_fail(s, 5) :
  decode_field_body_done(validate_field_bytes(s, kind, foff, flen), bit, foff, flen, foff + flen);

fn decode_llvar(s:ints, bit:int, kind:int, max_len:int, pos:int, max_end:int) -> ints =
  pos + 2 > max_end ? iso_fail(s, 5) :
  (is_digit(r(s, pos)) == 0 || is_digit(r(s, pos + 1)) == 0) ? iso_fail(s, 6) :
  let vlen = (r(s, pos) - 48) * 10 + (r(s, pos + 1) - 48) in
  vlen > max_len ? iso_fail(s, 7) :
  decode_field_body(s, bit, kind, pos + 2, vlen, max_end);

fn decode_lllvar(s:ints, bit:int, kind:int, max_len:int, pos:int, max_end:int) -> ints =
  pos + 3 > max_end ? iso_fail(s, 5) :
  (is_digit(r(s, pos)) == 0 || is_digit(r(s, pos + 1)) == 0 || is_digit(r(s, pos + 2)) == 0) ? iso_fail(s, 6) :
  let vlen = (r(s, pos) - 48) * 100 + (r(s, pos + 1) - 48) * 10 + (r(s, pos + 2) - 48) in
  vlen > max_len ? iso_fail(s, 7) :
  decode_field_body(s, bit, kind, pos + 3, vlen, max_end);

fn decode_present_bit(s:ints, bit:int, kind:int, spec_len:int, pos:int, max_end:int) -> ints =
  kind == 0 ? iso_fail(s, 10) :
  (kind == 5 || kind == 6) ? decode_llvar(s, bit, kind, spec_len, pos, max_end) :
  kind == 7 ? decode_lllvar(s, bit, kind, spec_len, pos, max_end) :
  decode_field_body(s, bit, kind, pos, spec_len, max_end);

fn decode_bit_step(s:ints, i:int) -> ints =
  r(s, 1200) != 0 ? s :
  let bit = i + 2 in
  r(s, 1300 + bit) == 0 ? s :
  decode_present_bit(s, bit, field_kind(bit), field_len(bit), r(s, 1201), r(s, 1203) + r(s, 1202));

// ---------------------------------------------------------------------------
// Mandatory field check & PAN Luhn + mask enforcement
//   0200 (class=2, fn=0): require fields 2, 3, 4, 11, 49
//   0800 (class=8, fn=0): require fields 7, 11, 70
// ---------------------------------------------------------------------------
fn check_mandatory(s:ints) -> ints =
  let cls = r(s, 1208) in
  let fnc = r(s, 1209) in
  (cls == 2 && fnc == 0) ? (
    (r(s, 1302) == 1 && r(s, 1303) == 1 && r(s, 1304) == 1 && r(s, 1311) == 1 && r(s, 1349) == 1) ? s :
    iso_fail(s, 12)
  ) :
  (cls == 8 && fnc == 0) ? (
    (r(s, 1307) == 1 && r(s, 1311) == 1 && r(s, 1370) == 1) ? s :
    iso_fail(s, 12)
  ) : s;

fn iso_check_pan(s:ints) -> ints =
  r(s, 1206) == 0 ? set_res(s, 1, 0, r(s, 1205), r(s, 1204)) :
  let s1 = luhn_check(s, r(s, 1206), r(s, 1207)) in
  r(s1, 1120) == 0 ? set_res(s1, 0, r(s1, 1121), r(s1, 1205), r(s1, 1204)) :
  let s2 = pan_mask(s1, r(s1, 1206), r(s1, 1207)) in
  set_res(s2, 1, 0, r(s2, 1205), r(s2, 1204));

fn iso_finalize(s:ints) -> ints =
  r(s, 1200) != 0 ? set_res(s, 0, r(s, 1200), r(s, 1205), r(s, 1204)) :
  r(s, 1201) != r(s, 1203) + r(s, 1202) ? set_res(s, 0, 11, r(s, 1205), r(s, 1204)) :
  let s1 = check_mandatory(s) in
  r(s1, 1200) != 0 ? set_res(s1, 0, r(s1, 1200), r(s1, 1205), r(s1, 1204)) :
  iso_check_pan(s1);

fn iso_decode_fields(s:ints, n_bits:int) -> ints =
  iso_finalize(iterate(decode_bit_step, n_bits, s));

fn iso_after_sec_bm(s:ints, off:int, len:int) -> ints =
  len < 20 ? set_res(s, 0, 4, 0, 1) :
  let s1 = iterate(bm_extract_bit, 128, s, off + 4) in
  iso_decode_fields(w(w(s1, 1201, off + 20), 1204, 1), 127);

fn iso_after_pri_bm(s:ints, off:int, len:int) -> ints =
  len < 12 ? set_res(s, 0, 4, 0, 0) :
  u32_and(r(s, off + 4), 128) != 0 ? iso_after_sec_bm(s, off, len) :
  let s1 = iterate(bm_extract_bit, 64, s, off + 4) in
  iso_decode_fields(w(w(s1, 1201, off + 12), 1204, 0), 63);

fn iso_after_mti(s:ints, off:int, len:int) -> ints =
  r(s, 1120) == 0 ? s :
  iso_after_pri_bm(s, off, len);

fn iso_parse(s:ints, off:int, len:int) -> ints =
  let s0 = zero_range(zero_range(s, 1300, 130), 1200, 12) in
  let s1 = w(w(w(s0, 1203, off), 1202, len), 1206, 0) in
  iso_after_mti(mti_validate(s1, off, len), off, len);

// ---------------------------------------------------------------------------
// Fixtures in s[2048..]
// ---------------------------------------------------------------------------
fn write_str16(s:ints, o:int,
               a0:int, a1:int, a2:int, a3:int, a4:int, a5:int, a6:int, a7:int,
               b0:int, b1:int, b2:int, b3:int, b4:int, b5:int, b6:int, b7:int) -> ints =
  put8(put8(s, o, a0, a1, a2, a3, a4, a5, a6, a7), o + 8, b0, b1, b2, b3, b4, b5, b6, b7);

fn load_mti_fixtures(s:ints) -> ints =
  // s[2048]: "0200" valid financial request
  let a1 = put4(s, 2048, 48, 50, 48, 48) in
  // s[2056]: "0210" valid financial response
  let a2 = put4(a1, 2056, 48, 50, 49, 48) in
  // s[2064]: "0800" valid network mgmt
  let a3 = put4(a2, 2064, 48, 56, 48, 48) in
  // s[2072]: "02A0" non-digit
  let a4 = put4(a3, 2072, 48, 50, 65, 48) in
  // s[2080]: "0000" invalid class=0
  let a5 = put4(a4, 2080, 48, 48, 48, 48) in
  // s[2088]: "0290" invalid fn=9
  let a6 = put4(a5, 2088, 48, 50, 57, 48) in
  // s[2096]: "0209" invalid origin=9
  put4(a6, 2096, 48, 50, 48, 57);

fn load_pan_fixtures(s:ints) -> ints =
  // s[2112]: "4111111111111111" (16 B, valid Luhn, sum=30)
  let p1 = write_str16(s, 2112, 52,49,49,49,49,49,49,49, 49,49,49,49,49,49,49,49) in
  // s[2136]: "4111111111111112" (16 B, invalid Luhn, sum=31)
  let p2 = write_str16(p1, 2136, 52,49,49,49,49,49,49,49, 49,49,49,49,49,49,49,50) in
  // s[2160]: "5500000000000004" (16 B, valid Luhn)
  let p3 = write_str16(p2, 2160, 53,53,48,48,48,48,48,48, 48,48,48,48,48,48,48,52) in
  // s[2184]: "378282246310005" (15 B, valid Amex Luhn)
  let p4 = write_str16(p3, 2184, 51,55,56,50,56,50,50,52, 54,51,49,48,48,48,53,0) in
  // s[2208]: "4222222222222" (13 B, valid Visa13 Luhn)
  let p5 = write_str16(p4, 2208, 52,50,50,50,50,50,50,50, 50,50,50,50,50,0,0,0) in
  // s[2232]: "411111111111111A" (16 B, non-digit)
  let p6 = write_str16(p5, 2232, 52,49,49,49,49,49,49,49, 49,49,49,49,49,49,49,65) in
  // s[2256]: "41111111111" (11 B, too short)
  write_str16(p6, 2256, 52,49,49,49,49,49,49,49, 49,49,49,0,0,0,0,0);

// Frame 1 at s[2304], len=57 B: valid 0200 with bits 2,3,4,11,49 (no secondary)
//   MTI "0200" (4 B)
//   Primary bitmap: 0x70,0x20,0x00,0x00,0x00,0x00,0x80,0x00 (bits 2,3,4,11,49)
//   F2:  "164111111111111111" (18 B)
//   F3:  "000000" (6 B)
//   F4:  "000000001000" (12 B)
//   F11: "123456" (6 B)
//   F49: "840" (3 B)
//   Total = 4 + 8 + 18 + 6 + 12 + 6 + 3 = 57 B
fn load_frame1(s:ints) -> ints =
  let a = put4(s, 2304, 48, 50, 48, 48) in
  let b = put8(a, 2308, 112, 32, 0, 0, 0, 0, 128, 0) in
  let c = w(w(b, 2316, 49), 2317, 54) in
  let d = write_str16(c, 2318, 52,49,49,49,49,49,49,49, 49,49,49,49,49,49,49,49) in
  let e = put8(d, 2334, 48,48,48,48,48,48, 48,48) in
  let f = put8(e, 2342, 48,48,48,48,48,48, 49,48) in
  let g = put8(f, 2350, 48,48, 49,50,51,52,53,54) in
  put4(g, 2358, 56, 52, 48, 0);

// Frame 2 at s[2400], len=40 B: valid 0800 with secondary bitmap (bits 1,7,11,70)
//   MTI "0800" (4 B)
//   Pri BM: 0x82,0x20,0x00,0x00,0x00,0x00,0x00,0x00 (bits 1,7,11)
//   Sec BM: 0x04,0x00,0x00,0x00,0x00,0x00,0x00,0x00 (bit 70 -> byte 0 bit 5 from left -> 0x04)
//   F7:  "1226025200" (10 B)
//   F11: "000042" (6 B)
//   F70: "301" (3 B)
//   Total = 4 + 8 + 8 + 10 + 6 + 3 = 39 B
fn load_frame2(s:ints) -> ints =
  let a = put4(s, 2400, 48, 56, 48, 48) in
  let b = put8(a, 2404, 130, 32, 0, 0, 0, 0, 0, 0) in
  let c = put8(b, 2412, 4, 0, 0, 0, 0, 0, 0, 0) in
  let d = put8(c, 2420, 49,50,50,54,48,50,53,50) in
  let e = put8(d, 2428, 48,48, 48,48,48,48,52,50) in
  put4(e, 2436, 51, 48, 49, 0);

// Frame 3 at s[2464], len=41 B: valid 0210 with F39="00", F41="TERM0001", F55 LLLVAR(len=5)
//   MTI "0210" (4 B)
//   Pri BM: bits 39, 41, 55
//     bit 39 -> byte 4 (32..39), bit 7 -> 0x02
//     bit 41 -> byte 5 (40..47), bit 1 -> 0x40? Wait: byte 5 is bits 41..48! bit 41 is MSB=0x80!
//     bit 39 -> byte 4 is bits 33..40! bit 39 is 0x02.
//     bit 55 -> byte 6 is bits 49..56! bit 55 is 0x02.
//   F39: "00" (2 B)
//   F41: "TERM0001" (8 B)
//   F55: "005" + [0x9F, 0x02, 0x01, 0x00, 0xAA] (8 B)
//   Total = 4 + 8 + 2 + 8 + 8 = 30 B
fn load_frame3(s:ints) -> ints =
  let a = put4(s, 2464, 48, 50, 49, 48) in
  let b = put8(a, 2468, 0, 0, 0, 0, 2, 128, 2, 0) in
  let c = put8(b, 2476, 48, 48, 84, 69, 82, 77, 48, 48) in
  let d = put8(c, 2484, 48, 49, 48, 48, 53, 159, 2, 1) in
  put4(d, 2492, 0, 170, 0, 0);

// Frame 4 at s[2512], copy of Frame 1 with BAD Luhn PAN (last digit '2')
fn copy_step(s:ints, i:int, src:int, dst:int) -> ints = w(s, dst + i, r(s, src + i));

fn load_frame_variants(s:ints) -> ints =
  // Frame 4 (bad Luhn in F2) at s[2512], len=57
  let v1 = w(iterate(copy_step, 57, s, 2304, 2512), 2512 + 29, 50) in
  // Frame 5 (non-digit in F3 at s[2592+30]) at s[2592], len=57
  let v2 = w(iterate(copy_step, 57, v1, 2304, 2592), 2592 + 30, 88) in
  // Frame 6 (LLVAR overflow "20" > 19 in F2) at s[2672], len=57
  let v3 = w(w(iterate(copy_step, 57, v2, 2304, 2672), 2672 + 12, 50), 2672 + 13, 48) in
  // Frame 7 (LLVAR non-digit "1A") at s[2752], len=57
  let v4 = w(iterate(copy_step, 57, v3, 2304, 2752), 2752 + 13, 65) in
  // Frame 8 (unsupported bit 15 -> byte 1 bit 1 -> 0x02) at s[2832], len=12
  let v5 = put8(put4(v4, 2832, 48, 50, 48, 48), 2836, 0, 2, 0, 0, 0, 0, 0, 0) in
  // Frame 9 (missing mandatory F49 on 0200: pri BM=0x70,0x20,0,0,0,0,0,0) at s[2864], len=54
  let v6 = w(iterate(copy_step, 54, v5, 2304, 2864), 2864 + 10, 0) in
  // Frame 10 (secondary bitmap F102 LLVAR ans + F128 binary MAC, MTI 0810) at s[2944]
  //   MTI "0810" (4 B)
  //   Pri BM: bit 1=0x80
  //   Sec BM: bit 102 (byte 4 is bits 97..104 -> bit 102 is 0x04), bit 128 (byte 7 -> 0x01)
  //   F102: "06ACC123" (8 B)
  //   F128: 8 B binary
  //   Total = 4 + 8 + 8 + 8 + 8 = 36 B
  let v7 = put4(v6, 2944, 48, 56, 49, 48) in
  let v8 = put8(v7, 2948, 128, 0, 0, 0, 0, 0, 0, 0) in
  let v9 = put8(v8, 2956, 0, 0, 0, 0, 4, 0, 0, 1) in
  let v10 = put8(v9, 2964, 48, 54, 65, 67, 67, 49, 50, 51) in
  let v11 = put8(v10, 2972, 1, 2, 3, 4, 5, 6, 7, 8) in
  // Frame 11 (bad ans NUL in F41 on Frame 3 copy) at s[3008], len=30
  let v12 = w(iterate(copy_step, 30, v11, 2464, 3008), 3008 + 14, 0) in
  // Frame 12 (bad an char '-' in F39 on Frame 3 copy) at s[3056], len=30
  w(iterate(copy_step, 30, v12, 2464, 3056), 3056 + 12, 45);

fn load_fixtures(s:ints) -> ints =
  load_frame_variants(load_frame3(load_frame2(load_frame1(load_pan_fixtures(load_mti_fixtures(s))))));

// ---------------------------------------------------------------------------
// Group 1: MTI & Field Spec Checks (1-12)
// ---------------------------------------------------------------------------
fn run_group1(s:ints) -> ints =
  let s1 = rec_ok(mti_validate(s, 2048, 4), 1) in
  let s2 = rec_ok(mti_validate(s1, 2056, 4), 2) in
  let s3 = rec_ok(mti_validate(s2, 2064, 4), 3) in
  let s4 = rec_err(mti_validate(s3, 2048, 3), 4, 1) in
  let s5 = rec_err(mti_validate(s4, 2072, 4), 5, 2) in
  let s6 = rec_err(mti_validate(s5, 2080, 4), 6, 3) in
  let s7 = rec_err(mti_validate(s6, 2088, 4), 7, 3) in
  let s8 = rec_err(mti_validate(s7, 2096, 4), 8, 3) in
  let s9 = rec(s8, 9, (field_kind(2) == 5 && field_len(2) == 19) ? 1 : 0) in
  let s10 = rec(s9, 10, (field_kind(55) == 7 && field_len(55) == 999) ? 1 : 0) in
  let s11 = rec(s10, 11, (field_kind(70) == 1 && field_len(70) == 3) ? 1 : 0) in
  rec(s11, 12, field_kind(15) == 0 ? 1 : 0);

// ---------------------------------------------------------------------------
// Group 2: Luhn & PAN Masking / Redaction Guard Checks (13-24)
// ---------------------------------------------------------------------------
fn run_group2(s:ints) -> ints =
  let s13 = rec_ok(luhn_check(s, 2112, 16), 13) in
  let s14 = rec_ok(luhn_check(s13, 2160, 16), 14) in
  let s15 = rec_ok(luhn_check(s14, 2184, 15), 15) in
  let s16 = rec_ok(luhn_check(s15, 2208, 13), 16) in
  let s17 = rec_err(luhn_check(s16, 2136, 16), 17, 15) in
  let s18 = rec_err(luhn_check(s17, 2232, 16), 18, 14) in
  let s19 = rec_err(luhn_check(s18, 2256, 11), 19, 13) in
  let s20 = rec_err(luhn_check(s19, 2112, 20), 20, 13) in
  // 21. pan_mask produces 411111******1111
  let m21 = pan_mask(s20, 2112, 16) in
  let s21a = rec_ok_acc(w(m21, 1128, 1), 1128) in
  let s21b = rec_eq_acc(rec_eq_acc(s21a, 1128, 1700, 52), 1128, 1705, 49) in
  let s21c = rec_eq_acc(rec_eq_acc(s21b, 1128, 1706, 42), 1128, 1711, 42) in
  let s21 = rec_eq(rec_eq_acc(s21c, 1128, 1712, 49), 21, 1128, 1) in
  // 22. pan_mask hides all 6 middle digits (all '*')
  let s22 = rec(s21, 22, (r(s21, 1706) == 42 && r(s21, 1707) == 42 && r(s21, 1708) == 42 &&
                          r(s21, 1709) == 42 && r(s21, 1710) == 42 && r(s21, 1711) == 42) ? 1 : 0) in
  // 23. pan_mask rejects too-short PAN
  let s23 = rec_err(pan_mask(s22, 2256, 11), 23, 13) in
  // 24. pan_mask rejects non-digit PAN
  rec_err(pan_mask(s23, 2232, 16), 24, 14);

// ---------------------------------------------------------------------------
// Group 3: Full ISO 8583 Frame Parser, Bounds & E2E Checks (25-42)
// ---------------------------------------------------------------------------
fn run_group3(s:ints) -> ints =
  // 25. Valid 0200 frame (57 B) PASS, 5 fields, has_sec=0
  let p25 = iso_parse(s, 2304, 57) in
  let s25 = rec(p25, 25, (r(p25, 1120) == 1 && r(p25, 1122) == 5 && r(p25, 1123) == 0) ? 1 : 0) in
  // 26. Valid 0200 masked PAN populated in s[1700..1715]
  let s26 = rec(s25, 26, (r(s25, 1700) == 52 && r(s25, 1706) == 42 && r(s25, 1715) == 49) ? 1 : 0) in
  // 27. Valid 0200 field offsets/lengths recorded (F4 len=12, F49 len=3)
  let s27 = rec(s26, 27, (r(s26, 1574) == 12 && r(s26, 1619) == 3) ? 1 : 0) in
  // 28. Valid 0800 secondary bitmap frame (39 B) PASS, 3 fields, has_sec=1
  let p28 = iso_parse(s27, 2400, 39) in
  let s28 = rec(p28, 28, (r(p28, 1120) == 1 && r(p28, 1122) == 3 && r(p28, 1123) == 1) ? 1 : 0) in
  // 29. Valid 0210 with F39, F41, F55 LLLVAR (30 B) PASS, 3 fields
  let p29 = iso_parse(s28, 2464, 30) in
  let s29 = rec(p29, 29, (r(p29, 1120) == 1 && r(p29, 1122) == 3 && r(p29, 1625) == 5) ? 1 : 0) in
  // 30. Valid 0810 secondary bitmap F102 LLVAR + F128 MAC (36 B) PASS, 2 fields, has_sec=1
  let p30 = iso_parse(s29, 2944, 36) in
  let s30 = rec(p30, 30, (r(p30, 1120) == 1 && r(p30, 1122) == 2 && r(p30, 1123) == 1) ? 1 : 0) in
  // 31. Truncated MTI rejected (err=1)
  let s31 = rec_err(iso_parse(s30, 2304, 3), 31, 1) in
  // 32. Truncated primary bitmap rejected (err=4)
  let s32 = rec_err(iso_parse(s31, 2304, 11), 32, 4) in
  // 33. Truncated secondary bitmap rejected (err=4)
  let s33 = rec_err(iso_parse(s32, 2400, 19), 33, 4) in
  // 34. Truncated field body rejected (err=5)
  let s34 = rec_err(iso_parse(s33, 2304, 56), 34, 5) in
  // 35. Trailing byte rejected (err=11)
  let s35 = rec_err(iso_parse(s34, 2304, 58), 35, 11) in
  // 36. Bad Luhn in F2 rejected (err=15)
  let s36 = rec_err(iso_parse(s35, 2512, 57), 36, 15) in
  // 37. Non-numeric byte in F3 rejected (err=8)
  let s37 = rec_err(iso_parse(s36, 2592, 57), 37, 8) in
  // 38. LLVAR length overflow (20 > 19) rejected (err=7)
  let s38 = rec_err(iso_parse(s37, 2672, 57), 38, 7) in
  // 39. LLVAR non-digit length prefix rejected (err=6)
  let s39 = rec_err(iso_parse(s38, 2752, 57), 39, 6) in
  // 40. Unsupported bitmap field (bit 15) rejected (err=10)
  let s40 = rec_err(iso_parse(s39, 2832, 12), 40, 10) in
  // 41. Missing mandatory F49 on 0200 rejected (err=12)
  let s41 = rec_err(iso_parse(s40, 2864, 54), 41, 12) in
  // 42. Bad ans NUL in F41 and bad an '-' in F39 rejected (err=9)
  let t42a = iso_parse(s41, 3008, 30) in
  let s42a = rec_err_acc(w(t42a, 1128, 1), 1128, 9) in
  let t42b = iso_parse(s42a, 3056, 30) in
  rec_eq(rec_err_acc(t42b, 1128, 9), 42, 1128, 1);

fn sum_flag_step(s:ints, i:int, start:int, n_off:int) -> ints =
  let v = r(s, 7944 + start + i) in
  w(s, n_off, r(s, n_off) + (v == 1 ? 1 : 0));

fn first_fail_step(s:ints, i:int) -> ints =
  (r(s, 7939) == 0 && r(s, 7944 + i) != 1) ? w(s, 7939, i + 1) : s;

fn main(s:ints) -> ints =
  let s0 = zero_range(s, 7936, 56) in
  let s1 = load_fixtures(s0) in
  let s2 = run_group1(s1) in
  let s3 = run_group2(s2) in
  let s4 = run_group3(s3) in
  let s5 = iterate(sum_flag_step, 12, w(s4, 7940, 0), 0, 7940) in
  let s6 = iterate(sum_flag_step, 12, w(s5, 7941, 0), 12, 7941) in
  let s7 = iterate(sum_flag_step, 18, w(s6, 7942, 0), 24, 7942) in
  let g1 = r(s7, 7940) == 12 ? 1 : 0 in
  let g2 = r(s7, 7941) == 12 ? 1 : 0 in
  let g3 = r(s7, 7942) == 18 ? 1 : 0 in
  let passed = r(s7, 7940) + r(s7, 7941) + r(s7, 7942) in
  let s8 = iterate(first_fail_step, 42, w(s7, 7939, 0)) in
  let all_ok = (passed == 42 && r(s8, 7939) == 0) ? 1 : 0 in
  let s9 = w(w(w(s8, 7936, all_ok), 7937, passed), 7938, 42) in
  w(w(w(w(s9, 7940, g1), 7941, g2), 7942, g3), 7943, 1228420408);
