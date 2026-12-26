// Sharp X68000 MXDRV .mdx music header, title terminator & PCM/voice offset validator
// Pure-GS S1 zero-libc static ELF64 self-test gate (44/44 vectors)
// Strict linear s:ints, zero recursion, zero nested iterate, no signed i32 bit-31 shifts.
// Avoids reserved keyword `record`.
//
// Memory map (geo=8192):
//   0..511     : .mdx buffer (1 byte per int slot, 0..255)
//   7800       : overall_valid (1=valid, 0=invalid)
//   7801       : err_code
//                0=OK
//                1=ERR_TRUNC (buf_len < 22)
//                2=ERR_NO_TITLE_TERM (missing 0x0D 0x0A 0x1A within 256 bytes)
//                3=ERR_TITLE_CHAR (control/unsafe byte in title)
//                4=ERR_NO_PDX_NUL (missing NUL within 64 bytes after title terminator)
//                5=ERR_PDX_CHAR (non-printable ASCII byte in PDX filename)
//                6=ERR_PDX_TRAVERSAL ('/', '\', or ".." in PDX filename)
//                7=ERR_BODY_TRUNC (data_len < min_hdr)
//                8=ERR_VOICE_OFF (voice_offset < min_hdr || voice_offset >= data_len)
//                9=ERR_CH_OFF (ch_offset[i] < min_hdr || ch_offset[i] >= data_len)
//   7802       : title_end (-1 if not found)
//   7803       : title_bad_char
//   7804       : pdx_start
//   7805       : pdx_end (-1 if not found)
//   7806       : pdx_bad_char
//   7807       : pdx_traversal
//   7808       : body_off
//   7809       : data_len
//   7810       : min_hdr (18 for 8ch, 34 for 16ch)
//   7811       : ch_bad
//   7936..7987 : ABI result slots (overall, passed, total, first_fail, g1, g2, g3, magic, per-test 1..44)

fn r(s:ints, i:int) -> int = ints_get(s, i, 0);
fn w(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);

fn __l_clr_step(s:ints, i:int, ctx:int) -> ints = w(s, i, 0);
fn clr_512(s:ints) -> ints = iterate(__l_clr_step, 512, s, 0);

fn be16(s:ints, off:int) -> int = r(s, off) * 256 + r(s, off + 1);

fn __l_put_be16(s:ints, off:int, v:int) -> ints =
  w(w(s, off, (v / 256) % 256), off + 1, v % 256);

fn title_byte_ok(c:int) -> int =
  ((c >= 32 && c <= 126) || (c >= 129 && c <= 159) || (c >= 161 && c <= 223) || (c >= 224 && c <= 252)) ? 1 : 0;

fn __l_find_title_step(s:ints, i:int, buf_len:int) -> ints =
  (r(s, 7802) >= 0 || (i + 2) >= buf_len) ? s :
  ((r(s, i) == 13 && r(s, i + 1) == 10 && r(s, i + 2) == 26) ?
    w(s, 7802, i) :
    (title_byte_ok(r(s, i)) == 0 ? w(s, 7803, 1) : s));

fn __l_find_pdx_step(s:ints, i:int, buf_len:int) -> ints =
  let pstart = r(s, 7804) in
  let pos = pstart + i in
  (r(s, 7805) >= 0 || pos >= buf_len) ? s :
  let c = r(s, pos) in
  c == 0 ? w(s, 7805, pos) :
  let s1 = (c < 32 || c > 126) ? w(s, 7806, 1) : s in
  let trav = (c == 47 || c == 92 || (c == 46 && (pos + 1) < buf_len && r(s1, pos + 1) == 46)) ? 1 : 0 in
  trav == 1 ? w(s1, 7807, 1) : s1;

fn __l_ch_step(s:ints, i:int, n_ch:int) -> ints =
  i >= n_ch ? s :
  let boff = r(s, 7808) in
  let dlen = r(s, 7809) in
  let mhdr = r(s, 7810) in
  let co = be16(s, boff + 2 + i * 2) in
  (co < mhdr || co >= dlen) ? w(s, 7811, 1) : s;

fn __l_check_body(s:ints, buf_len:int, n_ch:int) -> ints =
  let boff = r(s, 7805) + 1 in
  let dlen = buf_len - boff in
  let mhdr = 2 + n_ch * 2 in
  let s1 = w(w(w(w(s, 7808, boff), 7809, dlen), 7810, mhdr), 7811, 0) in
  dlen < mhdr ? w(w(s1, 7800, 0), 7801, 7) :
    let voff = be16(s1, boff) in
    let s2 = iterate(__l_ch_step, 16, s1, n_ch) in
    let e =
      (voff < mhdr || voff >= dlen) ? 8 :
      (r(s2, 7811) != 0 ? 9 : 0) in
    e == 0 ? s2 : w(w(s2, 7800, 0), 7801, e);

fn __l_check_pdx(s:ints, buf_len:int, n_ch:int) -> ints =
  let pstart = r(s, 7802) + 3 in
  let s1 = w(w(w(w(s, 7804, pstart), 7805, -1), 7806, 0), 7807, 0) in
  let s2 = iterate(__l_find_pdx_step, 65, s1, buf_len) in
  let e =
    r(s2, 7805) < 0 ? 4 :
    (r(s2, 7806) != 0 ? 5 :
    (r(s2, 7807) != 0 ? 6 : 0)) in
  e == 0 ? __l_check_body(s2, buf_len, n_ch) : w(w(s2, 7800, 0), 7801, e);

fn __l_parse_mdx(s:ints, buf_len:int, n_ch:int) -> ints =
  let s1 = w(w(s, 7802, -1), 7803, 0) in
  let s2 = iterate(__l_find_title_step, 257, s1, buf_len) in
  let e =
    r(s2, 7802) < 0 ? 2 :
    (r(s2, 7803) != 0 ? 3 : 0) in
  e == 0 ? __l_check_pdx(s2, buf_len, n_ch) : w(w(s2, 7800, 0), 7801, e);

fn validate_mdx(s:ints, buf_len:int, n_ch:int) -> ints =
  let s0 = w(w(s, 7800, 1), 7801, 0) in
  buf_len < 22 ? w(w(s0, 7800, 0), 7801, 1) : __l_parse_mdx(s0, buf_len, n_ch);

// Standard valid 8ch .mdx fixture:
// Title "TEST" (0..3) + 0D 0A 1A (4..6) + PDX "PCM" + 00 (7..10)
// body_off = 11, buf_len = 11 + 64 = 75, data_len = 64
// voice_offset = 40, ch_offset[0..7] = 18..25
fn __l_write_ch_step(s:ints, i:int, ctx:int) -> ints =
  __l_put_be16(s, 11 + 2 + i * 2, 18 + i);

fn __l_basic(s:ints) -> ints =
  let s1 = clr_512(s) in
  let s2 = w(w(w(w(s1, 0, 84), 1, 69), 2, 83), 3, 84) in
  let s3 = w(w(w(s2, 4, 13), 5, 10), 6, 26) in
  let s4 = w(w(w(w(s3, 7, 80), 8, 67), 9, 77), 10, 0) in
  let s5 = __l_put_be16(s4, 11, 40) in
  iterate(__l_write_ch_step, 8, s5, 0);

// 16ch valid fixture: body_off=11, min_hdr=34, buf_len=11+80=91
fn __l_write_ch16_step(s:ints, i:int, ctx:int) -> ints =
  __l_put_be16(s, 11 + 2 + i * 2, 34 + i);

fn __l_basic16(s:ints) -> ints =
  let s1 = __l_basic(s) in
  let s2 = __l_put_be16(s1, 11, 60) in
  iterate(__l_write_ch16_step, 16, s2, 0);

fn __l_fill_title_step(s:ints, i:int, ch:int) -> ints = w(s, i, ch);
fn __l_fill_pdx_step(s:ints, i:int, ch:int) -> ints = w(s, 7 + i, ch);

fn __l_rec(s:ints, t:int, exp_ok:int, exp_err:int) -> ints =
  let pass = (r(s, 7800) == exp_ok && r(s, 7801) == exp_err) ? 1 : 0 in
  w(s, 7943 + t, pass);

// Group 1: Truncation, title terminator & Shift-JIS/ASCII allowlist (tests 1..15)
fn __l_t1(s:ints) -> ints = __l_rec(validate_mdx(__l_basic(s), 75, 8), 1, 1, 0);
fn __l_t2(s:ints) -> ints = __l_rec(validate_mdx(__l_basic(s), 0, 8), 2, 0, 1);
fn __l_t3(s:ints) -> ints = __l_rec(validate_mdx(__l_basic(s), 21, 8), 3, 0, 1);
fn __l_t4(s:ints) -> ints = __l_rec(validate_mdx(w(__l_basic(s), 4, 10), 75, 8), 4, 0, 2);
fn __l_t5(s:ints) -> ints = __l_rec(validate_mdx(w(__l_basic(s), 5, 13), 75, 8), 5, 0, 2);
fn __l_t6(s:ints) -> ints = __l_rec(validate_mdx(w(__l_basic(s), 6, 27), 75, 8), 6, 0, 2);
fn __l_t7(s:ints) -> ints = __l_rec(validate_mdx(w(__l_basic(s), 0, 0), 75, 8), 7, 0, 3);
fn __l_t8(s:ints) -> ints = __l_rec(validate_mdx(w(__l_basic(s), 1, 7), 75, 8), 8, 0, 3);
fn __l_t9(s:ints) -> ints = __l_rec(validate_mdx(w(__l_basic(s), 2, 127), 75, 8), 9, 0, 3);
fn __l_t10(s:ints) -> ints = __l_rec(validate_mdx(w(__l_basic(s), 3, 253), 75, 8), 10, 0, 3);
fn __l_t11(s:ints) -> ints = __l_rec(validate_mdx(w(__l_basic(s), 0, 130), 75, 8), 11, 1, 0);
fn __l_t12(s:ints) -> ints = __l_rec(validate_mdx(w(__l_basic(s), 1, 165), 75, 8), 12, 1, 0);
fn __l_t13(s:ints) -> ints = __l_rec(validate_mdx(w(__l_basic(s), 2, 224), 75, 8), 13, 1, 0);
// Empty title (0D 0A 1A at 0..2), empty PDX (00 at 3), body_off=4, buf_len=4+32=36
fn __l_mk_empty_tp(s:ints) -> ints =
  let s1 = clr_512(s) in
  let s2 = w(w(w(w(s1, 0, 13), 1, 10), 2, 26), 3, 0) in
  let s3 = __l_put_be16(s2, 4, 20) in
  let s4 = __l_put_be16(s3, 6, 18) in
  let s5 = __l_put_be16(s4, 8, 18) in
  let s6 = __l_put_be16(s5, 10, 18) in
  let s7 = __l_put_be16(s6, 12, 18) in
  let s8 = __l_put_be16(s7, 14, 18) in
  let s9 = __l_put_be16(s8, 16, 18) in
  let s10 = __l_put_be16(s9, 18, 18) in
  __l_put_be16(s10, 20, 18);
fn __l_t14(s:ints) -> ints = __l_rec(validate_mdx(__l_mk_empty_tp(s), 36, 8), 14, 1, 0);
// Title too long (> 256 bytes, no terminator in 0..256)
fn __l_t15(s:ints) -> ints = __l_rec(validate_mdx(iterate(__l_fill_title_step, 260, clr_512(s), 65), 320, 8), 15, 0, 2);

fn __l_group1(s:ints) -> ints =
  let s1 = __l_t1(s) in
  let s2 = __l_t2(s1) in
  let s3 = __l_t3(s2) in
  let s4 = __l_t4(s3) in
  let s5 = __l_t5(s4) in
  let s6 = __l_t6(s5) in
  let s7 = __l_t7(s6) in
  let s8 = __l_t8(s7) in
  let s9 = __l_t9(s8) in
  let s10 = __l_t10(s9) in
  let s11 = __l_t11(s10) in
  let s12 = __l_t12(s11) in
  let s13 = __l_t13(s12) in
  let s14 = __l_t14(s13) in
  __l_t15(s14);

// Group 2: PDX filename NUL terminator, printable check & path traversal (tests 16..30)
fn __l_t16(s:ints) -> ints = __l_rec(validate_mdx(iterate(__l_fill_pdx_step, 66, __l_basic(s), 65), 140, 8), 16, 0, 4);
fn __l_t17(s:ints) -> ints = __l_rec(validate_mdx(w(__l_basic(s), 7, 1), 75, 8), 17, 0, 5);
fn __l_t18(s:ints) -> ints = __l_rec(validate_mdx(w(__l_basic(s), 8, 127), 75, 8), 18, 0, 5);
fn __l_t19(s:ints) -> ints = __l_rec(validate_mdx(w(__l_basic(s), 9, 200), 75, 8), 19, 0, 5);
fn __l_t20(s:ints) -> ints = __l_rec(validate_mdx(w(__l_basic(s), 7, 47), 75, 8), 20, 0, 6);
fn __l_t21(s:ints) -> ints = __l_rec(validate_mdx(w(__l_basic(s), 8, 47), 75, 8), 21, 0, 6);
fn __l_t22(s:ints) -> ints = __l_rec(validate_mdx(w(__l_basic(s), 7, 92), 75, 8), 22, 0, 6);
fn __l_t23(s:ints) -> ints = __l_rec(validate_mdx(w(__l_basic(s), 9, 92), 75, 8), 23, 0, 6);
fn __l_t24(s:ints) -> ints = __l_rec(validate_mdx(w(w(__l_basic(s), 7, 46), 8, 46), 75, 8), 24, 0, 6);
fn __l_t25(s:ints) -> ints = __l_rec(validate_mdx(w(w(__l_basic(s), 8, 46), 9, 46), 75, 8), 25, 0, 6);
// Single dot inside PDX filename (e.g. "A.B") is allowed!
fn __l_t26(s:ints) -> ints = __l_rec(validate_mdx(w(__l_basic(s), 8, 46), 75, 8), 26, 1, 0);
// Body truncation: data_len = 17 < 18
fn __l_t27(s:ints) -> ints = __l_rec(validate_mdx(__l_basic(s), 28, 8), 27, 0, 7);
// Exact body_len = 18 with valid voice_offset = 18 -> 18 >= dlen -> ERR_VOICE_OFF
fn __l_t28(s:ints) -> ints = __l_rec(validate_mdx(__l_put_be16(__l_basic(s), 11, 18), 29, 8), 28, 0, 8);
// Valid voice_offset = 18 when dlen = 19 (buf_len = 30)
fn __l_t29(s:ints) -> ints = __l_rec(validate_mdx(__l_put_be16(__l_basic(s), 11, 18), 75, 8), 29, 1, 0);
fn __l_t30(s:ints) -> ints = __l_rec(validate_mdx(__l_put_be16(__l_basic(s), 11, 17), 75, 8), 30, 0, 8);

fn __l_group2(s:ints) -> ints =
  let s1 = __l_t16(s) in
  let s2 = __l_t17(s1) in
  let s3 = __l_t18(s2) in
  let s4 = __l_t19(s3) in
  let s5 = __l_t20(s4) in
  let s6 = __l_t21(s5) in
  let s7 = __l_t22(s6) in
  let s8 = __l_t23(s7) in
  let s9 = __l_t24(s8) in
  let s10 = __l_t25(s9) in
  let s11 = __l_t26(s10) in
  let s12 = __l_t27(s11) in
  let s13 = __l_t28(s12) in
  let s14 = __l_t29(s13) in
  __l_t30(s14);

// Group 3: Voice offset, 8ch/16ch channel offset bounds & exact boundaries (tests 31..44)
fn __l_t31(s:ints) -> ints = __l_rec(validate_mdx(__l_put_be16(__l_basic(s), 11, 63), 75, 8), 31, 1, 0);
fn __l_t32(s:ints) -> ints = __l_rec(validate_mdx(__l_put_be16(__l_basic(s), 11, 64), 75, 8), 32, 0, 8);
fn __l_t33(s:ints) -> ints = __l_rec(validate_mdx(__l_put_be16(__l_basic(s), 11, 65535), 75, 8), 33, 0, 8);
fn __l_t34(s:ints) -> ints = __l_rec(validate_mdx(__l_put_be16(__l_basic(s), 13, 17), 75, 8), 34, 0, 9);
fn __l_t35(s:ints) -> ints = __l_rec(validate_mdx(__l_put_be16(__l_basic(s), 13, 64), 75, 8), 35, 0, 9);
fn __l_t36(s:ints) -> ints = __l_rec(validate_mdx(__l_put_be16(__l_basic(s), 27, 0), 75, 8), 36, 0, 9);
fn __l_t37(s:ints) -> ints = __l_rec(validate_mdx(__l_put_be16(__l_basic(s), 27, 63), 75, 8), 37, 1, 0);
fn __l_t38(s:ints) -> ints = __l_rec(validate_mdx(__l_put_be16(__l_basic(s), 27, 64), 75, 8), 38, 0, 9);
fn __l_t39(s:ints) -> ints = __l_rec(validate_mdx(__l_basic16(s), 91, 16), 39, 1, 0);
fn __l_t40(s:ints) -> ints = __l_rec(validate_mdx(__l_basic16(s), 44, 16), 40, 0, 7);
fn __l_t41(s:ints) -> ints = __l_rec(validate_mdx(__l_put_be16(__l_basic16(s), 11, 33), 91, 16), 41, 0, 8);
fn __l_t42(s:ints) -> ints = __l_rec(validate_mdx(__l_put_be16(__l_basic16(s), 43, 33), 91, 16), 42, 0, 9);
fn __l_t43(s:ints) -> ints = __l_rec(validate_mdx(__l_put_be16(__l_basic16(s), 43, 79), 91, 16), 43, 1, 0);
fn __l_t44(s:ints) -> ints = __l_rec(validate_mdx(__l_put_be16(__l_basic16(s), 43, 80), 91, 16), 44, 0, 9);

fn __l_group3(s:ints) -> ints =
  let s1 = __l_t31(s) in
  let s2 = __l_t32(s1) in
  let s3 = __l_t33(s2) in
  let s4 = __l_t34(s3) in
  let s5 = __l_t35(s4) in
  let s6 = __l_t36(s5) in
  let s7 = __l_t37(s6) in
  let s8 = __l_t38(s7) in
  let s9 = __l_t39(s8) in
  let s10 = __l_t40(s9) in
  let s11 = __l_t41(s10) in
  let s12 = __l_t42(s11) in
  let s13 = __l_t43(s12) in
  __l_t44(s13);

fn __l_sum_step(s:ints, i:int, ctx:int) -> ints =
  let p = r(s, 7944 + i) in
  let s1 = w(s, 7937, r(s, 7937) + p) in
  (p == 0 && r(s1, 7939) == 0) ? w(s1, 7939, i + 1) : s1;

fn __l_g1_step(s:ints, i:int, ctx:int) -> ints = w(s, 7940, r(s, 7940) + r(s, 7944 + i));
fn __l_g2_step(s:ints, i:int, ctx:int) -> ints = w(s, 7941, r(s, 7941) + r(s, 7959 + i));
fn __l_g3_step(s:ints, i:int, ctx:int) -> ints = w(s, 7942, r(s, 7942) + r(s, 7974 + i));

fn finalize(s:ints) -> ints =
  let s0 = w(w(w(w(w(w(w(s, 7936, 0), 7937, 0), 7938, 44), 7939, 0), 7940, 0), 7941, 0), 7942, 0) in
  let s1 = iterate(__l_sum_step, 44, s0, 0) in
  let s2 = iterate(__l_g1_step, 15, s1, 0) in
  let s3 = iterate(__l_g2_step, 15, s2, 0) in
  let s4 = iterate(__l_g3_step, 14, s3, 0) in
  let overall = r(s4, 7937) == 44 ? 1 : 0 in
  let g1 = r(s4, 7940) == 15 ? 1 : 0 in
  let g2 = r(s4, 7941) == 15 ? 1 : 0 in
  let g3 = r(s4, 7942) == 14 ? 1 : 0 in
  w(w(w(w(w(s4, 7936, overall), 7940, g1), 7941, g2), 7942, g3), 7943, 1296324656);

fn main(s:ints) -> ints =
  let s1 = __l_group1(s) in
  let s2 = __l_group2(s1) in
  let s3 = __l_group3(s2) in
  finalize(s3);
