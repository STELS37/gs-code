// Pure-GS zero-libc ICC v2/v4 profile header & tag-table security guard gate.
// Strict linear s:ints, zero recursion, zero nested iterate, no bit-31 shifts.
//
// Region ABI (8192 i32 words / 32768 B LE):
//   s[0..1023]    : ICC profile bytes (1 byte per word, & 255)
//   s[1024]       : buf_len
//   s[1025]       : err code (0=OK, 1..12)
//   s[1100..1131] : seen tag signatures (packed positive 31-bit ASCII4)
//   s[1132..1163] : seen tag offsets
//   s[1164..1195] : seen tag sizes
//   s[1200]       : tag_count
//   s[1201]       : table_end = 132 + tag_count * 12
//   s[1202]       : profile_size
//   s[7936..7943] : summary (overall_ok, passed, total, last_fail, parse_ok, guard_ok, abi_ver=1, magic=1229144882)
//   s[7944..7985] : per-check PASS(1)/FAIL(0) for checks 1..42

fn r(s:ints, i:int) -> int = ints_get(s, i, 0);
fn w(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);

fn zero_step(s:ints, i:int, base:int) -> ints = w(s, base + i, 0);
fn zero_range(s:ints, base:int, n:int) -> ints = iterate(zero_step, n, s, base);

fn set_err(s:ints, e:int) -> ints =
  (r(s, 1025) == 0) ? w(s, 1025, e) : s;

fn rb(s:ints, off:int) -> int = r(s, off) & 255;

// Safe BE32 decoder for values <= 65536 (avoids signed i32 bit-31 shifts).
// Returns -1 if byte 0 != 0 or byte 1 > 1 (i.e. > 131071).
fn rbe32_cap(s:ints, off:int) -> int =
  (rb(s, off) != 0 || rb(s, off + 1) > 1)
    ? -1
    : rb(s, off + 1) * 65536 + rb(s, off + 2) * 256 + rb(s, off + 3);

fn is_ascii_print(b:int) -> int = (b >= 32 && b <= 126) ? 1 : 0;

fn pack4(s:ints, off:int) -> int =
  rb(s, off) * 16777216 + rb(s, off + 1) * 65536 + rb(s, off + 2) * 256 + rb(s, off + 3);

fn eq4(s:ints, off:int, b0:int, b1:int, b2:int, b3:int) -> int =
  (rb(s, off) == b0 && rb(s, off + 1) == b1 && rb(s, off + 2) == b2 && rb(s, off + 3) == b3) ? 1 : 0;

fn eq4_int(v:int, b0:int, b1:int, b2:int, b3:int) -> int =
  (v == (b0 * 16777216 + b1 * 65536 + b2 * 256 + b3)) ? 1 : 0;

// Device class allowlist: scnr/mntr/prtr/link/spac/abst/nmcl
fn is_dev_class_val(v:int) -> int =
  (eq4_int(v, 115, 99, 110, 114) == 1 ||
   eq4_int(v, 109, 110, 116, 114) == 1 ||
   eq4_int(v, 112, 114, 116, 114) == 1 ||
   eq4_int(v, 108, 105, 110, 107) == 1 ||
   eq4_int(v, 115, 112, 97, 99) == 1 ||
   eq4_int(v, 97, 98, 115, 116) == 1 ||
   eq4_int(v, 110, 109, 99, 108) == 1) ? 1 : 0;

// Color space allowlist: 'RGB '/'GRAY'/'CMYK'/'XYZ '/'Lab '
fn is_colorspace_val(v:int) -> int =
  (eq4_int(v, 82, 71, 66, 32) == 1 ||
   eq4_int(v, 71, 82, 65, 89) == 1 ||
   eq4_int(v, 67, 77, 89, 75) == 1 ||
   eq4_int(v, 88, 89, 90, 32) == 1 ||
   eq4_int(v, 76, 97, 98, 32) == 1) ? 1 : 0;

// Compare current tag (sig, off, sz) against previously stored tag j
fn chk_one_prev(s:ints, j:int, cur_i:int, sig:int, off:int, sz:int) -> ints =
  (j >= cur_i || r(s, 1025) != 0)
    ? s
    : (r(s, 1100 + j) == sig)
      ? set_err(s, 10)
      : ((off == r(s, 1132 + j) && sz == r(s, 1164 + j))
        ? s
        : (((off < r(s, 1132 + j) + r(s, 1164 + j)) && (r(s, 1132 + j) < off + sz))
          ? set_err(s, 12)
          : s));

fn chk_prev_0(s:ints, i:int, sig:int, off:int, sz:int) -> ints =
  chk_one_prev(chk_one_prev(chk_one_prev(chk_one_prev(
    chk_one_prev(chk_one_prev(chk_one_prev(chk_one_prev(s, 0, i, sig, off, sz), 1, i, sig, off, sz), 2, i, sig, off, sz), 3, i, sig, off, sz),
    4, i, sig, off, sz), 5, i, sig, off, sz), 6, i, sig, off, sz), 7, i, sig, off, sz);

fn chk_prev_1(s:ints, i:int, sig:int, off:int, sz:int) -> ints =
  chk_one_prev(chk_one_prev(chk_one_prev(chk_one_prev(
    chk_one_prev(chk_one_prev(chk_one_prev(chk_one_prev(s, 8, i, sig, off, sz), 9, i, sig, off, sz), 10, i, sig, off, sz), 11, i, sig, off, sz),
    12, i, sig, off, sz), 13, i, sig, off, sz), 14, i, sig, off, sz), 15, i, sig, off, sz);

fn chk_prev_2(s:ints, i:int, sig:int, off:int, sz:int) -> ints =
  chk_one_prev(chk_one_prev(chk_one_prev(chk_one_prev(
    chk_one_prev(chk_one_prev(chk_one_prev(chk_one_prev(s, 16, i, sig, off, sz), 17, i, sig, off, sz), 18, i, sig, off, sz), 19, i, sig, off, sz),
    20, i, sig, off, sz), 21, i, sig, off, sz), 22, i, sig, off, sz), 23, i, sig, off, sz);

fn chk_prev_3(s:ints, i:int, sig:int, off:int, sz:int) -> ints =
  chk_one_prev(chk_one_prev(chk_one_prev(chk_one_prev(
    chk_one_prev(chk_one_prev(chk_one_prev(chk_one_prev(s, 24, i, sig, off, sz), 25, i, sig, off, sz), 26, i, sig, off, sz), 27, i, sig, off, sz),
    28, i, sig, off, sz), 29, i, sig, off, sz), 30, i, sig, off, sz), 31, i, sig, off, sz);

fn chk_prev_all(s:ints, i:int, sig:int, off:int, sz:int) -> ints =
  chk_prev_3(chk_prev_2(chk_prev_1(chk_prev_0(s, i, sig, off, sz), i, sig, off, sz), i, sig, off, sz), i, sig, off, sz);

fn store_and_chk_tag(s:ints, i:int, sig:int, off:int, sz:int) -> ints =
  w(w(w(chk_prev_all(s, i, sig, off, sz), 1100 + i, sig), 1132 + i, off), 1164 + i, sz);

fn parse_tag_bounds(s:ints, i:int, eoff:int, sig:int) -> ints =
  let off = rbe32_cap(s, eoff + 4) in
  let sz = rbe32_cap(s, eoff + 8) in
  let tend = r(s, 1201) in
  let psz = r(s, 1202) in
  (off < 0 || sz < 0 || off < tend || (off & 3) != 0 || sz > psz || off > psz - sz)
    ? set_err(s, 11)
    : store_and_chk_tag(s, i, sig, off, sz);

fn parse_tag_step(s:ints, i:int, unused:int) -> ints =
  let eoff = 132 + i * 12 in
  (r(s, 1025) != 0)
    ? s
    : ((is_ascii_print(rb(s, eoff)) == 0 || is_ascii_print(rb(s, eoff + 1)) == 0 ||
        is_ascii_print(rb(s, eoff + 2)) == 0 || is_ascii_print(rb(s, eoff + 3)) == 0)
      ? set_err(s, 9)
      : parse_tag_bounds(s, i, eoff, pack4(s, eoff)));

fn parse_tags(s:ints) -> ints =
  let cnt = rbe32_cap(s, 128) in
  let blen = r(s, 1024) in
  (cnt < 1 || cnt > 32 || 132 + cnt * 12 > blen)
    ? set_err(s, 8)
    : iterate(parse_tag_step, cnt, w(w(s, 1200, cnt), 1201, 132 + cnt * 12), 0);

fn verify_hdr_fields(s:ints) -> ints =
  let intent = rbe32_cap(s, 64) in
  (eq4(s, 36, 97, 99, 115, 112) == 0) ? set_err(s, 3) :
  ((rb(s, 8) != 2 && rb(s, 8) != 4) ? set_err(s, 4) :
  ((is_dev_class_val(pack4(s, 12)) == 0) ? set_err(s, 5) :
  ((is_colorspace_val(pack4(s, 16)) == 0) ? set_err(s, 6) :
  ((intent < 0 || intent > 3) ? set_err(s, 7) :
  parse_tags(s)))));

fn verify_icc_inner(s:ints, blen:int) -> ints =
  let psz = rbe32_cap(s, 0) in
  (blen < 132 || blen > 65536) ? set_err(s, 1) :
  (psz < 0 || psz > 65536 || psz != blen) ? set_err(s, 2) :
  verify_hdr_fields(w(s, 1202, psz));

fn verify_icc(s:ints, blen:int) -> ints =
  verify_icc_inner(w(w(s, 1024, blen), 1025, 0), blen);

// ---------------------------------------------------------------------------
// Recording helpers
// ---------------------------------------------------------------------------
fn rec_res(s:ints, idx:int, ok:int) -> ints =
  w(w(w(w(s, 7944 + (idx - 1), ok), 7938, r(s, 7938) + 1),
      7937, r(s, 7937) + ok),
    7939, (ok == 0) ? idx : r(s, 7939));

fn rec_zero(s:ints, idx:int) -> ints = rec_res(s, idx, (r(s, 1025) == 0) ? 1 : 0);
fn rec_err(s:ints, idx:int, exp:int) -> ints = rec_res(s, idx, (r(s, 1025) == exp) ? 1 : 0);

// ---------------------------------------------------------------------------
// Fixture builders
// ---------------------------------------------------------------------------
fn w4(s:ints, off:int, b0:int, b1:int, b2:int, b3:int) -> ints =
  w(w(w(w(s, off, b0), off + 1, b1), off + 2, b2), off + 3, b3);

fn wbe32(s:ints, off:int, v:int) -> ints =
  w4(s, off, 0, (v / 65536) & 255, (v / 256) & 255, v & 255);

fn mk_hdr(s:ints, psz:int, maj:int, c0:int, c1:int, c2:int, c3:int, s0:int, s1:int, s2:int, s3:int, intent:int, cnt:int) -> ints =
  wbe32(wbe32(w4(w4(w4(w(wbe32(zero_range(s, 0, 600), 0, psz), 8, maj),
    12, c0, c1, c2, c3),
    16, s0, s1, s2, s3),
    36, 97, 99, 115, 112),
    64, intent),
    128, cnt);

fn set_tag(s:ints, i:int, b0:int, b1:int, b2:int, b3:int, off:int, sz:int) -> ints =
  let e = 132 + i * 12 in
  wbe32(wbe32(w4(s, e, b0, b1, b2, b3), e + 4, off), e + 8, sz);

// 'desc'=100,101,115,99  'cprt'=99,112,114,116  'wtpt'=119,116,112,116
fn mk_1tag(s:ints, maj:int, c0:int, c1:int, c2:int, c3:int, s0:int, s1:int, s2:int, s3:int, intent:int) -> ints =
  set_tag(mk_hdr(s, 152, maj, c0, c1, c2, c3, s0, s1, s2, s3, intent, 1), 0, 100, 101, 115, 99, 144, 8);

fn mk_2tag(s:ints, psz:int, o1:int, sz1:int, o2:int, sz2:int, b0:int, b1:int, b2:int, b3:int) -> ints =
  set_tag(set_tag(mk_hdr(s, psz, 4, 109, 110, 116, 114, 82, 71, 66, 32, 0, 2),
    0, 100, 101, 115, 99, o1, sz1),
    1, b0, b1, b2, b3, o2, sz2);

fn fill_32_step(s:ints, i:int, unused:int) -> ints =
  set_tag(s, i, 65, 66, 67, 48 + i, 516 + i * 4, 4);

fn mk_32tag(s:ints) -> ints =
  iterate(fill_32_step, 32, mk_hdr(s, 644, 4, 109, 110, 116, 114, 82, 71, 66, 32, 0, 32), 0);

// ---------------------------------------------------------------------------
// 42 Checks (1..18 valid, 19..42 framing/security rejects)
// ---------------------------------------------------------------------------
fn t01(s:ints) -> ints = rec_zero(verify_icc(mk_1tag(s, 2, 109, 110, 116, 114, 82, 71, 66, 32, 0), 152), 1);  // v2 mntr RGB
fn t02(s:ints) -> ints = rec_zero(verify_icc(mk_1tag(s, 4, 109, 110, 116, 114, 82, 71, 66, 32, 1), 152), 2);  // v4 mntr RGB
fn t03(s:ints) -> ints = rec_zero(verify_icc(mk_1tag(s, 2, 115, 99, 110, 114, 82, 71, 66, 32, 2), 152), 3);   // scnr
fn t04(s:ints) -> ints = rec_zero(verify_icc(mk_1tag(s, 2, 112, 114, 116, 114, 67, 77, 89, 75, 3), 152), 4);  // prtr CMYK
fn t05(s:ints) -> ints = rec_zero(verify_icc(mk_1tag(s, 4, 108, 105, 110, 107, 76, 97, 98, 32, 0), 152), 5);  // link Lab
fn t06(s:ints) -> ints = rec_zero(verify_icc(mk_1tag(s, 4, 115, 112, 97, 99, 88, 89, 90, 32, 0), 152), 6);    // spac XYZ
fn t07(s:ints) -> ints = rec_zero(verify_icc(mk_1tag(s, 2, 97, 98, 115, 116, 71, 82, 65, 89, 0), 152), 7);    // abst GRAY
fn t08(s:ints) -> ints = rec_zero(verify_icc(mk_1tag(s, 2, 110, 109, 99, 108, 82, 71, 66, 32, 0), 152), 8);   // nmcl
fn t09(s:ints) -> ints = rec_zero(verify_icc(mk_2tag(s, 176, 156, 8, 168, 8, 99, 112, 114, 116), 176), 9);    // 2 tags
fn t10(s:ints) -> ints = rec_zero(verify_icc(set_tag(set_tag(set_tag(mk_hdr(s, 192, 4, 109, 110, 116, 114, 82, 71, 66, 32, 0, 3),
  0, 100, 101, 115, 99, 168, 8), 1, 99, 112, 114, 116, 176, 8), 2, 119, 116, 112, 116, 184, 8), 192), 10);    // 3 tags
fn t11(s:ints) -> ints = rec_zero(verify_icc(mk_2tag(s, 164, 156, 8, 156, 8, 99, 112, 114, 116), 164), 11);   // shared slice
fn t12(s:ints) -> ints = rec_zero(verify_icc(set_tag(mk_hdr(s, 144, 4, 109, 110, 116, 114, 82, 71, 66, 32, 0, 1), 0, 100, 101, 115, 99, 144, 0), 144), 12); // size=0
fn t13(s:ints) -> ints = rec_zero(verify_icc(set_tag(mk_hdr(s, 160, 4, 109, 110, 116, 114, 82, 71, 66, 32, 0, 1), 0, 100, 101, 115, 99, 144, 16), 160), 13); // exact end
fn t14(s:ints) -> ints = rec_zero(verify_icc(mk_32tag(s), 644), 14);                                           // 32 tags max
fn t15(s:ints) -> ints = rec_zero(verify_icc(set_tag(mk_hdr(s, 152, 4, 109, 110, 116, 114, 82, 71, 66, 32, 0, 1), 0, 32, 126, 65, 90, 144, 8), 152), 15); // ASCII edge
fn t16(s:ints) -> ints = rec_zero(verify_icc(set_tag(mk_hdr(s, 156, 4, 109, 110, 116, 114, 82, 71, 66, 32, 0, 1), 0, 100, 101, 115, 99, 148, 8), 156), 16); // padded off
fn t17(s:ints) -> ints = rec_zero(verify_icc(mk_2tag(s, 172, 156, 8, 164, 8, 99, 112, 114, 116), 172), 17);   // back-to-back
fn t18(s:ints) -> ints = rec_zero(verify_icc(mk_2tag(s, 180, 156, 4, 172, 8, 99, 112, 114, 116), 180), 18);   // gap

// Rejects 19..21: buf_len bounds (err 1)
fn t19(s:ints) -> ints = rec_err(verify_icc(mk_1tag(s, 4, 109, 110, 116, 114, 82, 71, 66, 32, 0), 0), 19, 1);
fn t20(s:ints) -> ints = rec_err(verify_icc(mk_1tag(s, 4, 109, 110, 116, 114, 82, 71, 66, 32, 0), 131), 20, 1);
fn t21(s:ints) -> ints = rec_err(verify_icc(mk_1tag(s, 4, 109, 110, 116, 114, 82, 71, 66, 32, 0), 65537), 21, 1);

// Rejects 22..24: profile_size mismatch / overflow (err 2)
fn t22(s:ints) -> ints = rec_err(verify_icc(mk_1tag(s, 4, 109, 110, 116, 114, 82, 71, 66, 32, 0), 156), 22, 2);
fn t23(s:ints) -> ints = rec_err(verify_icc(mk_1tag(s, 4, 109, 110, 116, 114, 82, 71, 66, 32, 0), 148), 23, 2);
fn t24(s:ints) -> ints = rec_err(verify_icc(w(mk_1tag(s, 4, 109, 110, 116, 114, 82, 71, 66, 32, 0), 0, 128), 152), 24, 2);

// Rejects 25..26: bad 'acsp' signature (err 3)
fn t25(s:ints) -> ints = rec_err(verify_icc(w4(mk_1tag(s, 4, 109, 110, 116, 114, 82, 71, 66, 32, 0), 36, 97, 99, 115, 113), 152), 25, 3);
fn t26(s:ints) -> ints = rec_err(verify_icc(w4(mk_1tag(s, 4, 109, 110, 116, 114, 82, 71, 66, 32, 0), 36, 0, 0, 0, 0), 152), 26, 3);

// Rejects 27..29: bad major version (err 4)
fn t27(s:ints) -> ints = rec_err(verify_icc(mk_1tag(s, 1, 109, 110, 116, 114, 82, 71, 66, 32, 0), 152), 27, 4);
fn t28(s:ints) -> ints = rec_err(verify_icc(mk_1tag(s, 3, 109, 110, 116, 114, 82, 71, 66, 32, 0), 152), 28, 4);
fn t29(s:ints) -> ints = rec_err(verify_icc(mk_1tag(s, 5, 109, 110, 116, 114, 82, 71, 66, 32, 0), 152), 29, 4);

// Rejects 30..32: device class (err 5), color space (err 6), intent (err 7)
fn t30(s:ints) -> ints = rec_err(verify_icc(mk_1tag(s, 4, 101, 118, 105, 108, 82, 71, 66, 32, 0), 152), 30, 5);
fn t31(s:ints) -> ints = rec_err(verify_icc(mk_1tag(s, 4, 109, 110, 116, 114, 72, 83, 86, 32, 0), 152), 31, 6);
fn t32(s:ints) -> ints = rec_err(verify_icc(mk_1tag(s, 4, 109, 110, 116, 114, 82, 71, 66, 32, 4), 152), 32, 7);

// Rejects 33..35: tag_count bounds (err 8)
fn t33(s:ints) -> ints = rec_err(verify_icc(mk_hdr(s, 144, 4, 109, 110, 116, 114, 82, 71, 66, 32, 0, 0), 144), 33, 8);
fn t34(s:ints) -> ints = rec_err(verify_icc(mk_hdr(s, 540, 4, 109, 110, 116, 114, 82, 71, 66, 32, 0, 33), 540), 34, 8);
fn t35(s:ints) -> ints = rec_err(verify_icc(mk_hdr(s, 140, 4, 109, 110, 116, 114, 82, 71, 66, 32, 0, 1), 140), 35, 8);

// Rejects 36..37: non-printable tag sig (err 9)
fn t36(s:ints) -> ints = rec_err(verify_icc(set_tag(mk_hdr(s, 152, 4, 109, 110, 116, 114, 82, 71, 66, 32, 0, 1), 0, 31, 101, 115, 99, 144, 8), 152), 36, 9);
fn t37(s:ints) -> ints = rec_err(verify_icc(set_tag(mk_hdr(s, 152, 4, 109, 110, 116, 114, 82, 71, 66, 32, 0, 1), 0, 127, 101, 115, 99, 144, 8), 152), 37, 9);

// Reject 38: duplicate tag signature (err 10)
fn t38(s:ints) -> ints = rec_err(verify_icc(mk_2tag(s, 176, 156, 8, 168, 8, 100, 101, 115, 99), 176), 38, 10);

// Rejects 39..41: offset/size bounds (err 11)
fn t39(s:ints) -> ints = rec_err(verify_icc(set_tag(mk_hdr(s, 152, 4, 109, 110, 116, 114, 82, 71, 66, 32, 0, 1), 0, 100, 101, 115, 99, 140, 8), 152), 39, 11);
fn t40(s:ints) -> ints = rec_err(verify_icc(set_tag(mk_hdr(s, 152, 4, 109, 110, 116, 114, 82, 71, 66, 32, 0, 1), 0, 100, 101, 115, 99, 146, 4), 152), 40, 11);
fn t41(s:ints) -> ints = rec_err(verify_icc(set_tag(mk_hdr(s, 152, 4, 109, 110, 116, 114, 82, 71, 66, 32, 0, 1), 0, 100, 101, 115, 99, 144, 12), 152), 41, 11);

// Reject 42: overlapping non-shared tag slices (err 12)
fn t42(s:ints) -> ints = rec_err(verify_icc(mk_2tag(s, 176, 156, 12, 164, 8, 99, 112, 114, 116), 176), 42, 12);

fn run_p1(s:ints) -> ints = t11(t10(t09(t08(t07(t06(t05(t04(t03(t02(t01(s)))))))))));
fn run_p2(s:ints) -> ints = t22(t21(t20(t19(t18(t17(t16(t15(t14(t13(t12(s)))))))))));
fn run_p3(s:ints) -> ints = t32(t31(t30(t29(t28(t27(t26(t25(t24(t23(s))))))))));
fn run_p4(s:ints) -> ints = t42(t41(t40(t39(t38(t37(t36(t35(t34(t33(s))))))))));

fn finalize(s:ints) -> ints =
  let ok = (r(s, 7937) == 42 && r(s, 7938) == 42) ? 1 : 0 in
  w(w(w(w(w(s, 7936, ok), 7940, ok), 7941, ok), 7942, 1), 7943, 1229144882);

fn main(s:ints) -> ints =
  finalize(run_p4(run_p3(run_p2(run_p1(zero_range(s, 7936, 50))))));
