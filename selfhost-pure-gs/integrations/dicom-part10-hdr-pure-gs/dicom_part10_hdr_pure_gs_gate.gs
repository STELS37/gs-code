// DICOM Part 10 (128-byte preamble + "DICM" magic + explicit-VR File Meta 0x0002) validator
// Pure-GS S1 zero-libc static ELF64 self-test gate (44/44 vectors)
// Strict linear s:ints, zero recursion, zero nested iterate, no signed i32 bit-31 shifts.
// Avoids reserved keyword `record`.
//
// Format:
//   0x00..0x7F  128-byte preamble
//   0x80..0x83  ASCII magic == "DICM" (68, 73, 67, 77)
//   0x84..      Explicit-VR File Meta group 0x0002 elements (flat iterative walk):
//                 LE16 group == 0x0002, LE16 element, 2-byte uppercase VR
//                 Short VR (UL, UI, SH, AE, CS, US, PN, LO): LE16 length, value
//                 Long VR  (OB, OW, UN, UT, SQ): 2 reserved 0x00 bytes, LE32 length, value
//
// Memory map (geo=16384,0,0):
//   0..255        input DICOM buffer
//   1024          err_code (0=OK, 1..7=error)
//   1025          elem_count
//   1026          short_count
//   1027          long_count
//   1028          pos
//   1029          done
//   1030          buf_len
//   4096..4139    per-test pass flags (44 tests: 22 Group A + 22 Group B)
//   16000..16006  summary: overall_ok, passed, total, first_fail, group_a_passed, group_b_ok, magic (0x444943)
//
// Error codes:
//   0 = OK
//   1 = ERR_TRUNC_HDR
//   2 = ERR_MAGIC
//   3 = ERR_TRUNC_ELEM
//   4 = ERR_GROUP
//   5 = ERR_BAD_VR
//   6 = ERR_LONG_RSVD
//   7 = ERR_VAL_OOB

fn r(s:ints, i:int) -> int = ints_get(s, i, 0);
fn w(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);

fn clr_step(s:ints, i:int, ctx:int) -> ints = w(s, i, 0);
fn clear_buf(s:ints) -> ints = iterate(clr_step, 256, s, 0);

fn le16(s:ints, off:int) -> int = r(s, off) + r(s, off + 1) * 256;

fn put_u16(s:ints, off:int, val:int) -> ints =
  w(w(s, off, val % 256), off + 1, (val / 256) % 256);

fn put_u32(s:ints, off:int, val:int) -> ints =
  let s1 = put_u16(s, off, val % 65536) in
  put_u16(s1, off + 2, (val / 65536) % 65536);

fn put_dicm_hdr(s:ints) -> ints =
  let s1 = clear_buf(s) in
  w(w(w(w(s1, 128, 68), 129, 73), 130, 67), 131, 77);

fn put_short(s:ints, off:int, grp:int, elem:int, v0:int, v1:int, vlen:int) -> ints =
  let s1 = put_u16(s, off, grp) in
  let s2 = put_u16(s1, off + 2, elem) in
  let s3 = w(w(s2, off + 4, v0), off + 5, v1) in
  put_u16(s3, off + 6, vlen);

fn put_long(s:ints, off:int, elem:int, v0:int, v1:int, rsvd:int, vlen:int) -> ints =
  let s1 = put_u16(s, off, 2) in
  let s2 = put_u16(s1, off + 2, elem) in
  let s3 = w(w(s2, off + 4, v0), off + 5, v1) in
  let s4 = put_u16(s3, off + 6, rsvd) in
  put_u32(s4, off + 8, vlen);

fn is_short_vr(v0:int, v1:int) -> int =
  ((v0 == 85 && v1 == 76) ||
   (v0 == 85 && v1 == 73) ||
   (v0 == 83 && v1 == 72) ||
   (v0 == 65 && v1 == 69) ||
   (v0 == 67 && v1 == 83) ||
   (v0 == 85 && v1 == 83) ||
   (v0 == 80 && v1 == 78) ||
   (v0 == 76 && v1 == 79)) ? 1 : 0;

fn is_long_vr(v0:int, v1:int) -> int =
  ((v0 == 79 && v1 == 66) ||
   (v0 == 79 && v1 == 87) ||
   (v0 == 85 && v1 == 78) ||
   (v0 == 85 && v1 == 84) ||
   (v0 == 83 && v1 == 81)) ? 1 : 0;

fn walk_step(s:ints, i:int, ctx:int) -> ints =
  let err = r(s, 1024) in
  let pos = r(s, 1028) in
  let done = r(s, 1029) in
  let blen = r(s, 1030) in
  let grp = le16(s, pos) in
  let v0 = r(s, pos + 4) in
  let v1 = r(s, pos + 5) in
  let sv_len = le16(s, pos + 6) in
  let lv_rsvd = le16(s, pos + 6) in
  let lv_len = le16(s, pos + 8) in
  let lv_hi = le16(s, pos + 10) in
  let skip = (done != 0 || err != 0) ? 1 : 0 in
  let at_end = (skip == 0 && pos == blen) ? 1 : 0 in
  let trunc8 = (skip == 0 && at_end == 0 && pos + 8 > blen) ? 1 : 0 in
  let active = (skip == 0 && at_end == 0 && trunc8 == 0) ? 1 : 0 in
  let sv = (active == 1 && grp == 2) ? is_short_vr(v0, v1) : 0 in
  let lv = (active == 1 && grp == 2 && sv == 0) ? is_long_vr(v0, v1) : 0 in
  let n_err =
    skip == 1 ? err :
    at_end == 1 ? 0 :
    trunc8 == 1 ? 3 :
    grp != 2 ? 4 :
    (sv == 0 && lv == 0) ? 5 :
    (sv == 1 && pos + 8 + sv_len > blen) ? 7 :
    (lv == 1 && pos + 12 > blen) ? 3 :
    (lv == 1 && lv_rsvd != 0) ? 6 :
    (lv == 1 && (lv_hi != 0 || pos + 12 + lv_len > blen)) ? 7 : 0 in
  let ok_s = (sv == 1 && n_err == 0) ? 1 : 0 in
  let ok_l = (lv == 1 && n_err == 0) ? 1 : 0 in
  let n_pos = ok_s == 1 ? pos + 8 + sv_len : ok_l == 1 ? pos + 12 + lv_len : pos in
  let n_done = (at_end == 1 || n_err != 0) ? 1 : done in
  let ec = r(s, 1025) + ((ok_s == 1 || ok_l == 1) ? 1 : 0) in
  let sc = r(s, 1026) + ok_s in
  let lc = r(s, 1027) + ok_l in
  let s1 = w(s, 1024, n_err) in
  let s2 = w(s1, 1025, ec) in
  let s3 = w(s2, 1026, sc) in
  let s4 = w(s3, 1027, lc) in
  let s5 = w(s4, 1028, n_pos) in
  w(s5, 1029, n_done);

fn validate_dicom(s:ints, blen:int) -> ints =
  let b0 = r(s, 128) in
  let b1 = r(s, 129) in
  let b2 = r(s, 130) in
  let b3 = r(s, 131) in
  let m_ok = (blen >= 132 && b0 == 68 && b1 == 73 && b2 == 67 && b3 == 77) ? 1 : 0 in
  let h_err = (blen < 132) ? 1 : (m_ok == 0) ? 2 : 0 in
  let s1 = w(s, 1024, h_err) in
  let s2 = w(s1, 1025, 0) in
  let s3 = w(s2, 1026, 0) in
  let s4 = w(s3, 1027, 0) in
  let s5 = w(s4, 1028, 132) in
  let s6 = w(s5, 1029, (h_err != 0) ? 1 : 0) in
  let s7 = w(s6, 1030, blen) in
  iterate(walk_step, 16, s7, 0);

fn mark_res(s:ints, idx:int, exp_err:int, exp_ec:int) -> ints =
  let err = r(s, 1024) in
  let ec = r(s, 1025) in
  let ok = (err == exp_err && (exp_ec < 0 || ec == exp_ec)) ? 1 : 0 in
  w(s, 4096 + idx, ok);

// Group A: 22 valid vectors (indices 0..21)
fn test_a0(s:ints) -> ints =
  mark_res(validate_dicom(put_dicm_hdr(s), 132), 0, 0, 0);

fn test_a1(s:ints) -> ints =
  let s1 = put_short(put_dicm_hdr(s), 132, 2, 0, 85, 76, 4) in
  mark_res(validate_dicom(s1, 144), 1, 0, 1);

fn test_a2(s:ints) -> ints =
  let s1 = put_short(put_dicm_hdr(s), 132, 2, 2, 85, 73, 0) in
  mark_res(validate_dicom(s1, 140), 2, 0, 1);

fn test_a3(s:ints) -> ints =
  let s1 = put_short(put_dicm_hdr(s), 132, 2, 2, 85, 73, 16) in
  mark_res(validate_dicom(s1, 156), 3, 0, 1);

fn test_a4(s:ints) -> ints =
  let s1 = put_short(put_dicm_hdr(s), 132, 2, 19, 83, 72, 8) in
  mark_res(validate_dicom(s1, 148), 4, 0, 1);

fn test_a5(s:ints) -> ints =
  let s1 = put_short(put_dicm_hdr(s), 132, 2, 22, 65, 69, 6) in
  mark_res(validate_dicom(s1, 146), 5, 0, 1);

fn test_a6(s:ints) -> ints =
  let s1 = put_short(put_dicm_hdr(s), 132, 2, 18, 67, 83, 4) in
  mark_res(validate_dicom(s1, 144), 6, 0, 1);

fn test_a7(s:ints) -> ints =
  let s1 = put_short(put_dicm_hdr(s), 132, 2, 20, 85, 83, 2) in
  mark_res(validate_dicom(s1, 142), 7, 0, 1);

fn test_a8(s:ints) -> ints =
  let s1 = put_short(put_dicm_hdr(s), 132, 2, 21, 80, 78, 10) in
  mark_res(validate_dicom(s1, 150), 8, 0, 1);

fn test_a9(s:ints) -> ints =
  let s1 = put_short(put_dicm_hdr(s), 132, 2, 23, 76, 79, 12) in
  mark_res(validate_dicom(s1, 152), 9, 0, 1);

fn test_a10(s:ints) -> ints =
  let s1 = put_long(put_dicm_hdr(s), 132, 1, 79, 66, 0, 2) in
  mark_res(validate_dicom(s1, 146), 10, 0, 1);

fn test_a11(s:ints) -> ints =
  let s1 = put_long(put_dicm_hdr(s), 132, 1, 79, 66, 0, 0) in
  mark_res(validate_dicom(s1, 144), 11, 0, 1);

fn test_a12(s:ints) -> ints =
  let s1 = put_long(put_dicm_hdr(s), 132, 24, 79, 87, 0, 4) in
  mark_res(validate_dicom(s1, 148), 12, 0, 1);

fn test_a13(s:ints) -> ints =
  let s1 = put_long(put_dicm_hdr(s), 132, 25, 85, 78, 0, 8) in
  mark_res(validate_dicom(s1, 152), 13, 0, 1);

fn test_a14(s:ints) -> ints =
  let s1 = put_long(put_dicm_hdr(s), 132, 26, 85, 84, 0, 6) in
  mark_res(validate_dicom(s1, 150), 14, 0, 1);

fn test_a15(s:ints) -> ints =
  let s1 = put_long(put_dicm_hdr(s), 132, 27, 83, 81, 0, 0) in
  mark_res(validate_dicom(s1, 144), 15, 0, 1);

fn test_a16(s:ints) -> ints =
  let s1 = put_short(put_dicm_hdr(s), 132, 2, 0, 85, 76, 4) in
  let s2 = put_long(s1, 144, 1, 79, 66, 0, 2) in
  mark_res(validate_dicom(s2, 158), 16, 0, 2);

fn test_a17(s:ints) -> ints =
  let s1 = put_short(put_dicm_hdr(s), 132, 2, 0, 85, 76, 4) in
  let s2 = put_long(s1, 144, 1, 79, 66, 0, 2) in
  let s3 = put_short(s2, 158, 2, 2, 85, 73, 10) in
  mark_res(validate_dicom(s3, 176), 17, 0, 3);

fn test_a18(s:ints) -> ints =
  let s1 = put_short(put_dicm_hdr(s), 132, 2, 0, 85, 76, 4) in
  let s2 = put_short(s1, 144, 2, 16, 85, 73, 8) in
  let s3 = put_short(s2, 160, 2, 19, 83, 72, 4) in
  let s4 = put_short(s3, 172, 2, 22, 65, 69, 4) in
  mark_res(validate_dicom(s4, 184), 18, 0, 4);

fn test_a19(s:ints) -> ints =
  let s1 = w(w(put_dicm_hdr(s), 0, 255), 127, 170) in
  let s2 = put_short(s1, 132, 2, 0, 85, 76, 4) in
  mark_res(validate_dicom(s2, 144), 19, 0, 1);

fn test_a20(s:ints) -> ints =
  let s1 = put_long(put_dicm_hdr(s), 132, 1, 79, 66, 0, 100) in
  mark_res(validate_dicom(s1, 244), 20, 0, 1);

fn test_a21(s:ints) -> ints =
  let s1 = put_short(put_dicm_hdr(s), 132, 2, 0, 85, 76, 4) in
  let s2 = put_short(s1, 144, 2, 1, 85, 73, 2) in
  let s3 = put_long(s2, 154, 2, 79, 87, 0, 6) in
  let s4 = put_short(s3, 172, 2, 3, 65, 69, 0) in
  let s5 = put_short(s4, 180, 2, 4, 83, 72, 2) in
  mark_res(validate_dicom(s5, 190), 21, 0, 5);

// Group B: 22 reject vectors (indices 22..43)
fn test_b0(s:ints) -> ints =
  mark_res(validate_dicom(clear_buf(s), 0), 22, 1, -1);

fn test_b1(s:ints) -> ints =
  mark_res(validate_dicom(put_dicm_hdr(s), 127), 23, 1, -1);

fn test_b2(s:ints) -> ints =
  mark_res(validate_dicom(put_dicm_hdr(s), 131), 24, 1, -1);

fn test_b3(s:ints) -> ints =
  mark_res(validate_dicom(w(put_dicm_hdr(s), 128, 100), 132), 25, 2, -1);

fn test_b4(s:ints) -> ints =
  mark_res(validate_dicom(w(put_dicm_hdr(s), 129, 74), 132), 26, 2, -1);

fn test_b5(s:ints) -> ints =
  mark_res(validate_dicom(w(put_dicm_hdr(s), 130, 88), 132), 27, 2, -1);

fn test_b6(s:ints) -> ints =
  mark_res(validate_dicom(w(put_dicm_hdr(s), 131, 78), 132), 28, 2, -1);

fn test_b7(s:ints) -> ints =
  mark_res(validate_dicom(put_dicm_hdr(s), 133), 29, 3, -1);

fn test_b8(s:ints) -> ints =
  mark_res(validate_dicom(put_dicm_hdr(s), 139), 30, 3, -1);

fn test_b9(s:ints) -> ints =
  let s1 = put_long(put_dicm_hdr(s), 132, 1, 79, 66, 0, 0) in
  mark_res(validate_dicom(s1, 143), 31, 3, -1);

fn test_b10(s:ints) -> ints =
  let s1 = put_short(put_dicm_hdr(s), 132, 8, 1, 85, 76, 4) in
  mark_res(validate_dicom(s1, 144), 32, 4, -1);

fn test_b11(s:ints) -> ints =
  let s1 = put_short(put_dicm_hdr(s), 132, 0, 0, 85, 76, 4) in
  mark_res(validate_dicom(s1, 144), 33, 4, -1);

fn test_b12(s:ints) -> ints =
  let s1 = put_short(put_dicm_hdr(s), 132, 2, 0, 88, 88, 4) in
  mark_res(validate_dicom(s1, 144), 34, 5, -1);

fn test_b13(s:ints) -> ints =
  let s1 = put_short(put_dicm_hdr(s), 132, 2, 0, 117, 108, 4) in
  mark_res(validate_dicom(s1, 144), 35, 5, -1);

fn test_b14(s:ints) -> ints =
  let s1 = put_short(put_dicm_hdr(s), 132, 2, 0, 48, 49, 4) in
  mark_res(validate_dicom(s1, 144), 36, 5, -1);

fn test_b15(s:ints) -> ints =
  let s1 = put_long(put_dicm_hdr(s), 132, 1, 79, 66, 1, 2) in
  mark_res(validate_dicom(s1, 146), 37, 6, -1);

fn test_b16(s:ints) -> ints =
  let s1 = put_long(put_dicm_hdr(s), 132, 1, 79, 66, 65280, 2) in
  mark_res(validate_dicom(s1, 146), 38, 6, -1);

fn test_b17(s:ints) -> ints =
  let s1 = put_short(put_dicm_hdr(s), 132, 2, 0, 85, 76, 5) in
  mark_res(validate_dicom(s1, 144), 39, 7, -1);

fn test_b18(s:ints) -> ints =
  let s1 = put_short(put_dicm_hdr(s), 132, 2, 0, 85, 76, 1000) in
  mark_res(validate_dicom(s1, 144), 40, 7, -1);

fn test_b19(s:ints) -> ints =
  let s1 = put_long(put_dicm_hdr(s), 132, 1, 79, 66, 0, 10) in
  mark_res(validate_dicom(s1, 150), 41, 7, -1);

fn test_b20(s:ints) -> ints =
  let s1 = put_long(put_dicm_hdr(s), 132, 1, 79, 66, 0, 0) in
  let s2 = w(s1, 143, 128) in
  mark_res(validate_dicom(s2, 150), 42, 7, -1);

fn test_b21(s:ints) -> ints =
  let s1 = put_short(put_dicm_hdr(s), 132, 2, 0, 85, 76, 4) in
  let s2 = put_short(s1, 144, 16, 16, 80, 78, 4) in
  mark_res(validate_dicom(s2, 156), 43, 4, -1);

fn run_a(s:ints) -> ints =
  let s0 = test_a0(s) in
  let s1 = test_a1(s0) in
  let s2 = test_a2(s1) in
  let s3 = test_a3(s2) in
  let s4 = test_a4(s3) in
  let s5 = test_a5(s4) in
  let s6 = test_a6(s5) in
  let s7 = test_a7(s6) in
  let s8 = test_a8(s7) in
  let s9 = test_a9(s8) in
  let s10 = test_a10(s9) in
  let s11 = test_a11(s10) in
  let s12 = test_a12(s11) in
  let s13 = test_a13(s12) in
  let s14 = test_a14(s13) in
  let s15 = test_a15(s14) in
  let s16 = test_a16(s15) in
  let s17 = test_a17(s16) in
  let s18 = test_a18(s17) in
  let s19 = test_a19(s18) in
  let s20 = test_a20(s19) in
  test_a21(s20);

fn run_b(s:ints) -> ints =
  let s0 = test_b0(s) in
  let s1 = test_b1(s0) in
  let s2 = test_b2(s1) in
  let s3 = test_b3(s2) in
  let s4 = test_b4(s3) in
  let s5 = test_b5(s4) in
  let s6 = test_b6(s5) in
  let s7 = test_b7(s6) in
  let s8 = test_b8(s7) in
  let s9 = test_b9(s8) in
  let s10 = test_b10(s9) in
  let s11 = test_b11(s10) in
  let s12 = test_b12(s11) in
  let s13 = test_b13(s12) in
  let s14 = test_b14(s13) in
  let s15 = test_b15(s14) in
  let s16 = test_b16(s15) in
  let s17 = test_b17(s16) in
  let s18 = test_b18(s17) in
  let s19 = test_b19(s18) in
  let s20 = test_b20(s19) in
  test_b21(s20);

fn agg_step(s:ints, i:int, ctx:int) -> ints =
  let ok = r(s, 4096 + i) in
  let p = r(s, 16001) in
  let ff = r(s, 16003) in
  let ga = r(s, 16004) in
  let gb = r(s, 16005) in
  let np = (ok == 1) ? p + 1 : p in
  let nff = (ok == 0 && ff == 0) ? i + 1 : ff in
  let nga = (ok == 1 && i < 22) ? ga + 1 : ga in
  let ngb = (ok == 0 && i >= 22) ? 0 : gb in
  let s1 = w(s, 16001, np) in
  let s2 = w(s1, 16003, nff) in
  let s3 = w(s2, 16004, nga) in
  w(s3, 16005, ngb);

fn main(s:ints) -> ints =
  let s1 = run_a(s) in
  let s2 = run_b(s1) in
  let s3 = w(w(w(w(w(w(w(s2, 16000, 0), 16001, 0), 16002, 44), 16003, 0), 16004, 0), 16005, 1), 16006, 4475203) in
  let s4 = iterate(agg_step, 44, s3, 0) in
  let passed = r(s4, 16001) in
  w(s4, 16000, (passed == 44) ? 1 : 0);
