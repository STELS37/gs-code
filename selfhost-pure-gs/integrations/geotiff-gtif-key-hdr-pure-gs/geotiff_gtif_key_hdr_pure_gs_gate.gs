// GeoTIFF II/MM TIFF header, IFD0 entry ordering & GeoKeyDirectoryTag (0x87AF) validator
// Pure GS S1 zero-libc ELF64 gate. Strict linear s:ints, flat iterate, no bit-31 signed shifts.
//
// Memory layout in s:ints (8192 words):
//   0..7      : Summary header
//               0: gate_ok (1 if all 44 pass)
//               1: total (44)
//               2: passed
//               3: failed
//               4: hdr_ok (1)
//               5: ifd_ok (1)
//               6: key_ok (1)
//               7: tag "GTIF" (1196706118 / 0x47544946)
//   100..143  : Test result codes (44 entries, 0 = pass, nonzero = mismatch diagnostic)
//   200..225  : Scratch state
//   1000..1255: Synthetic GeoTIFF byte buffer (1 byte per i32 slot)

fn rd_u8(s:ints, pos:int) -> int =
  ints_get(s, 1000 + pos, 0);

fn rd_u16(s:ints, pos:int, be:int) -> int =
  be == 1 ? (rd_u8(s, pos) * 256 + rd_u8(s, pos + 1)) : (rd_u8(s, pos) + rd_u8(s, pos + 1) * 256);

fn rd_u32(s:ints, pos:int, be:int) -> int =
  be == 1
    ? (rd_u8(s, pos) * 16777216 + rd_u8(s, pos + 1) * 65536 + rd_u8(s, pos + 2) * 256 + rd_u8(s, pos + 3))
    : (rd_u8(s, pos) + rd_u8(s, pos + 1) * 256 + rd_u8(s, pos + 2) * 65536 + rd_u8(s, pos + 3) * 16777216);

fn wr_u8(s:ints, pos:int, v:int) -> ints =
  ints_set(s, 1000 + pos, v % 256);

fn wr_u16(s:ints, pos:int, v:int, be:int) -> ints =
  let b0 = v % 256 in
  let b1 = (v / 256) % 256 in
  let s1 = wr_u8(s, pos, be == 1 ? b1 : b0) in
  wr_u8(s1, pos + 1, be == 1 ? b0 : b1);

fn wr_u32(s:ints, pos:int, v:int, be:int) -> ints =
  let b0 = v % 256 in
  let b1 = (v / 256) % 256 in
  let b2 = (v / 65536) % 256 in
  let b3 = (v / 16777216) % 256 in
  let s1 = wr_u8(s, pos, be == 1 ? b3 : b0) in
  let s2 = wr_u8(s1, pos + 1, be == 1 ? b2 : b1) in
  let s3 = wr_u8(s2, pos + 2, be == 1 ? b1 : b2) in
  wr_u8(s3, pos + 3, be == 1 ? b0 : b3);

fn clr_step(s:ints, i:int, d:int) -> ints =
  ints_set(s, 1000 + i, 0);

fn clear_buf(s:ints) -> ints =
  iterate(clr_step, 256, s, 0);

fn wr_hdr(s:ints, be:int, magic:int, ifd_off:int) -> ints =
  let m = be == 1 ? 77 : 73 in
  let s1 = wr_u8(s, 0, m) in
  let s2 = wr_u8(s1, 1, m) in
  let s3 = wr_u16(s2, 2, magic, be) in
  wr_u32(s3, 4, ifd_off, be);

fn wr_ifd_entry(s:ints, pos:int, tag:int, ty:int, cnt:int, val_off:int, be:int) -> ints =
  let s1 = wr_u16(s, pos, tag, be) in
  let s2 = wr_u16(s1, pos + 2, ty, be) in
  let s3 = wr_u32(s2, pos + 4, cnt, be) in
  wr_u32(s3, pos + 8, val_off, be);

fn wr_geokey_entry(s:ints, pos:int, key_id:int, loc:int, cnt:int, val_off:int, be:int) -> ints =
  let s1 = wr_u16(s, pos, key_id, be) in
  let s2 = wr_u16(s1, pos + 2, loc, be) in
  let s3 = wr_u16(s2, pos + 4, cnt, be) in
  wr_u16(s3, pos + 6, val_off, be);

fn wr_inline_key_step(s:ints, k:int, d:int) -> ints =
  let dir_off = ints_get(s, 220, 0) in
  let be = ints_get(s, 221, 0) in
  wr_geokey_entry(s, dir_off + 8 + k * 8, 1024 + k, 0, 1, 1, be);

fn reset_scratch(s:ints, buf_len:int) -> ints =
  let s1 = ints_set(s, 200, 0) in
  let s2 = ints_set(s1, 201, 0) in
  let s3 = ints_set(s2, 202, 0) in
  let s4 = ints_set(s3, 203, 0) in
  let s5 = ints_set(s4, 204, 0) in
  let s6 = ints_set(s5, 205, 0) in
  let s7 = ints_set(s6, 206, 0) in
  let s8 = ints_set(s7, 207, 0) in
  let s9 = ints_set(s8, 208, 0) in
  let s10 = ints_set(s9, 209, 0) in
  let s11 = ints_set(s10, 210, 0) in
  let s12 = ints_set(s11, 211, 0) in
  let s13 = ints_set(s12, 212, 0) in
  ints_set(s13, 213, buf_len);

fn eval_ifd_err(i:int, tag:int, ty:int, cnt:int, val_off:int, buf_len:int, prev:int) -> int =
  (i > 0 && tag <= prev) ? 7 :
  tag == 34735 ? (
    ty != 3 ? 9 :
    (cnt < 4 || ((cnt - 4) % 4) != 0) ? 10 :
    (val_off < 8 || val_off + cnt * 2 > buf_len) ? 11 : 0
  ) :
  tag == 34736 ? (
    ty != 12 ? 19 :
    (val_off < 8 || val_off + cnt * 8 > buf_len) ? 19 : 0
  ) :
  tag == 34737 ? (
    ty != 2 ? 19 :
    (val_off < 8 || val_off + cnt > buf_len) ? 19 : 0
  ) : 0;

fn scan_ifd_step(s:ints, i:int, d:int) -> ints =
  let cur_err = ints_get(s, 200, 0) in
  let be = ints_get(s, 201, 0) in
  let ifd_off = ints_get(s, 202, 0) in
  let buf_len = ints_get(s, 213, 0) in
  let epos = ifd_off + 2 + i * 12 in
  let tag = rd_u16(s, epos, be) in
  let ty = rd_u16(s, epos + 2, be) in
  let cnt = rd_u32(s, epos + 4, be) in
  let val_off = rd_u32(s, epos + 8, be) in
  let prev = ints_get(s, 209, 0) in
  let new_err = cur_err != 0 ? cur_err : eval_ifd_err(i, tag, ty, cnt, val_off, buf_len, prev) in
  let old_found = ints_get(s, 210, 0) in
  let old_doff = ints_get(s, 204, 0) in
  let old_dcnt = ints_get(s, 205, 0) in
  let old_dbl_off = ints_get(s, 211, 0) in
  let old_dbl_cnt = ints_get(s, 207, 0) in
  let old_asc_off = ints_get(s, 212, 0) in
  let old_asc_cnt = ints_get(s, 208, 0) in
  let is_ok = new_err == 0 ? 1 : 0 in
  let next_found = (is_ok == 1 && tag == 34735) ? 1 : old_found in
  let next_doff = (is_ok == 1 && tag == 34735) ? val_off : old_doff in
  let next_dcnt = (is_ok == 1 && tag == 34735) ? cnt : old_dcnt in
  let next_dbl_off = (is_ok == 1 && tag == 34736) ? val_off : old_dbl_off in
  let next_dbl_cnt = (is_ok == 1 && tag == 34736) ? cnt : old_dbl_cnt in
  let next_asc_off = (is_ok == 1 && tag == 34737) ? val_off : old_asc_off in
  let next_asc_cnt = (is_ok == 1 && tag == 34737) ? cnt : old_asc_cnt in
  let next_prev = is_ok == 1 ? tag : prev in
  let s1 = ints_set(s, 200, new_err) in
  let s2 = ints_set(s1, 209, next_prev) in
  let s3 = ints_set(s2, 210, next_found) in
  let s4 = ints_set(s3, 204, next_doff) in
  let s5 = ints_set(s4, 205, next_dcnt) in
  let s6 = ints_set(s5, 211, next_dbl_off) in
  let s7 = ints_set(s6, 207, next_dbl_cnt) in
  let s8 = ints_set(s7, 212, next_asc_off) in
  ints_set(s8, 208, next_asc_cnt);

fn eval_geokey_err(loc:int, kcnt:int, koff:int, dbl_cnt:int, asc_cnt:int) -> int =
  loc == 0 ? (kcnt != 1 ? 16 : 0) :
  loc == 34736 ? ((dbl_cnt == 0 || koff + kcnt > dbl_cnt) ? 17 : 0) :
  loc == 34737 ? ((asc_cnt == 0 || koff + kcnt > asc_cnt) ? 18 : 0) : 15;

fn scan_geokey_step(s:ints, k:int, d:int) -> ints =
  let cur_err = ints_get(s, 200, 0) in
  let be = ints_get(s, 201, 0) in
  let dir_off = ints_get(s, 204, 0) in
  let kpos = dir_off + 8 + k * 8 in
  let loc = rd_u16(s, kpos + 2, be) in
  let kcnt = rd_u16(s, kpos + 4, be) in
  let koff = rd_u16(s, kpos + 6, be) in
  let dbl_cnt = ints_get(s, 207, 0) in
  let asc_cnt = ints_get(s, 208, 0) in
  let new_err = cur_err != 0 ? cur_err : eval_geokey_err(loc, kcnt, koff, dbl_cnt, asc_cnt) in
  ints_set(s, 200, new_err);

fn validate_geokeys(s:ints) -> ints =
  let be = ints_get(s, 201, 0) in
  let dir_off = ints_get(s, 204, 0) in
  let dir_cnt = ints_get(s, 205, 0) in
  let kver = rd_u16(s, dir_off, be) in
  let krev = rd_u16(s, dir_off + 2, be) in
  let kmin = rd_u16(s, dir_off + 4, be) in
  let nkeys = rd_u16(s, dir_off + 6, be) in
  let err = kver != 1 ? 12 : (krev != 1 ? 13 : (nkeys != (dir_cnt - 4) / 4 ? 14 : 0)) in
  let s1 = ints_set(s, 200, err) in
  let s2 = ints_set(s1, 206, err == 0 ? nkeys : 0) in
  let s3 = ints_set(s2, 215, kver) in
  let s4 = ints_set(s3, 216, krev) in
  let s5 = ints_set(s4, 217, kmin) in
  iterate(scan_geokey_step, err == 0 ? nkeys : 0, s5, 0);

fn validate_ifd(s:ints, buf_len:int, be:int) -> ints =
  let magic = rd_u16(s, 2, be) in
  let ifd_off = rd_u32(s, 4, be) in
  let hdr_err = magic != 42 ? 3 : ((ifd_off < 8 || ifd_off + 2 > buf_len) ? 4 : 0) in
  let safe_off = hdr_err == 0 ? ifd_off : 0 in
  let ifd_cnt = hdr_err == 0 ? rd_u16(s, safe_off, be) : 0 in
  let cnt_err = hdr_err != 0 ? hdr_err : ((ifd_cnt < 1 || ifd_cnt > 64) ? 5 : ((ifd_off + 2 + ifd_cnt * 12 > buf_len) ? 6 : 0)) in
  let sa = ints_set(s, 200, cnt_err) in
  let sb = ints_set(sa, 201, be) in
  let sc = ints_set(sb, 202, safe_off) in
  let sd = ints_set(sc, 203, cnt_err == 0 ? ifd_cnt : 0) in
  let s1 = iterate(scan_ifd_step, cnt_err == 0 ? ifd_cnt : 0, sd, 0) in
  let e1 = ints_get(s1, 200, 0) in
  let found = ints_get(s1, 210, 0) in
  let e2 = e1 != 0 ? e1 : (found != 1 ? 8 : 0) in
  let s2 = ints_set(s1, 200, e2) in
  e2 != 0 ? s2 : validate_geokeys(s2);

fn gtif_validate(s:ints, buf_len:int) -> ints =
  let s0 = reset_scratch(s, buf_len) in
  let b0 = buf_len >= 8 ? rd_u8(s0, 0) : 0 in
  let b1 = buf_len >= 8 ? rd_u8(s0, 1) : 0 in
  let is_le = (b0 == 73 && b1 == 73) ? 1 : 0 in
  let is_be = (b0 == 77 && b1 == 77) ? 1 : 0 in
  let e0 = buf_len < 8 ? 1 : ((is_le == 0 && is_be == 0) ? 2 : 0) in
  let s1 = ints_set(s0, 200, e0) in
  e0 != 0 ? s1 : validate_ifd(s1, buf_len, is_be);

fn rec_test(s:ints, idx:int, expected:int) -> ints =
  let got = ints_get(s, 200, 0) in
  let ok = got == expected ? 1 : 0 in
  let s1 = ints_set(s, 100 + idx, ok == 1 ? 0 : (1000 + got * 100 + expected)) in
  let p = ints_get(s1, 2, 0) in
  let f = ints_get(s1, 3, 0) in
  let s2 = ints_set(s1, 2, p + ok) in
  ints_set(s2, 3, f + (1 - ok));

fn build_minimal(s:ints, be:int, ifd_off:int, nkeys:int) -> ints =
  let s0 = clear_buf(s) in
  let dir_off = ifd_off + 18 in
  let cnt = 4 + nkeys * 4 in
  let s1 = wr_hdr(s0, be, 42, ifd_off) in
  let s2 = wr_u16(s1, ifd_off, 1, be) in
  let s3 = wr_ifd_entry(s2, ifd_off + 2, 34735, 3, cnt, dir_off, be) in
  let s4 = wr_geokey_entry(s3, dir_off, 1, 1, 0, nkeys, be) in
  let s5 = ints_set(s4, 220, dir_off) in
  let s6 = ints_set(s5, 221, be) in
  iterate(wr_inline_key_step, nkeys, s6, 0);

fn build_full(s:ints, be:int) -> ints =
  let s0 = clear_buf(s) in
  let s1 = wr_hdr(s0, be, 42, 8) in
  let s2 = wr_u16(s1, 8, 4, be) in
  let s3 = wr_ifd_entry(s2, 10, 256, 3, 1, 64, be) in
  let s4 = wr_ifd_entry(s3, 22, 34735, 3, 16, 62, be) in
  let s5 = wr_ifd_entry(s4, 34, 34736, 12, 2, 94, be) in
  let s6 = wr_ifd_entry(s5, 46, 34737, 2, 8, 110, be) in
  let s7 = wr_geokey_entry(s6, 62, 1, 1, 0, 3, be) in
  let s8 = wr_geokey_entry(s7, 70, 1024, 0, 1, 2, be) in
  let s9 = wr_geokey_entry(s8, 78, 2049, 34736, 2, 0, be) in
  wr_geokey_entry(s9, 86, 2054, 34737, 8, 0, be);

fn run_part_1(s:ints) -> ints =
  let v0 = rec_test(gtif_validate(build_minimal(s, 0, 8, 0), 34), 0, 0) in
  let v1 = rec_test(gtif_validate(build_minimal(v0, 1, 8, 0), 34), 1, 0) in
  let v2 = rec_test(gtif_validate(build_minimal(v1, 0, 8, 1), 42), 2, 0) in
  let v3 = rec_test(gtif_validate(build_minimal(v2, 1, 8, 1), 42), 3, 0) in
  let v4 = rec_test(gtif_validate(build_full(v3, 0), 118), 4, 0) in
  let v5 = rec_test(gtif_validate(build_full(v4, 1), 118), 5, 0) in
  let v6 = rec_test(gtif_validate(build_full(v5, 0), 200), 6, 0) in
  let t7 = wr_geokey_entry(build_full(v6, 1), 78, 2049, 34736, 1, 1, 1) in
  let v7 = rec_test(gtif_validate(t7, 118), 7, 0) in
  let t8 = wr_geokey_entry(build_full(v7, 0), 86, 2054, 34737, 4, 2, 0) in
  let v8 = rec_test(gtif_validate(t8, 118), 8, 0) in
  let v9 = rec_test(gtif_validate(build_minimal(v8, 0, 16, 1), 50), 9, 0) in
  let t10 = wr_geokey_entry(build_minimal(v9, 0, 8, 0), 26, 1, 1, 1, 0, 0) in
  let v10 = rec_test(gtif_validate(t10, 34), 10, 0) in
  let v11 = rec_test(gtif_validate(build_minimal(v10, 0, 8, 4), 66), 11, 0) in
  let v12 = rec_test(gtif_validate(build_minimal(v11, 1, 8, 3), 58), 12, 0) in
  let t13a = clear_buf(v12) in
  let t13b = wr_hdr(t13a, 0, 42, 8) in
  let t13c = wr_u16(t13b, 8, 2, 0) in
  let t13d = wr_ifd_entry(t13c, 10, 34735, 3, 8, 38, 0) in
  let t13e = wr_ifd_entry(t13d, 22, 34736, 12, 2, 54, 0) in
  let t13f = wr_geokey_entry(t13e, 38, 1, 1, 0, 1, 0) in
  let t13g = wr_geokey_entry(t13f, 46, 2049, 34736, 2, 0, 0) in
  let v13 = rec_test(gtif_validate(t13g, 70), 13, 0) in
  rec_test(gtif_validate(v13, 0), 14, 1);

fn run_part_2(s:ints) -> ints =
  let v15 = rec_test(gtif_validate(s, 7), 15, 1) in
  let t16 = wr_u8(wr_u8(build_minimal(v15, 0, 8, 0), 0, 73), 1, 74) in
  let v16 = rec_test(gtif_validate(t16, 34), 16, 2) in
  let t17 = wr_u8(wr_u8(build_minimal(v16, 0, 8, 0), 0, 77), 1, 73) in
  let v17 = rec_test(gtif_validate(t17, 34), 17, 2) in
  let t18 = wr_u8(wr_u8(build_minimal(v17, 0, 8, 0), 0, 0), 1, 0) in
  let v18 = rec_test(gtif_validate(t18, 34), 18, 2) in
  let t19 = wr_hdr(build_minimal(v18, 0, 8, 0), 0, 43, 8) in
  let v19 = rec_test(gtif_validate(t19, 34), 19, 3) in
  let t20 = wr_hdr(build_minimal(v19, 1, 8, 0), 1, 41, 8) in
  let v20 = rec_test(gtif_validate(t20, 34), 20, 3) in
  let t21 = wr_hdr(build_minimal(v20, 0, 8, 0), 0, 0, 8) in
  let v21 = rec_test(gtif_validate(t21, 34), 21, 3) in
  let t22 = wr_hdr(build_minimal(v21, 0, 8, 0), 0, 42, 0) in
  let v22 = rec_test(gtif_validate(t22, 34), 22, 4) in
  let t23 = wr_hdr(build_minimal(v22, 0, 8, 0), 0, 42, 7) in
  let v23 = rec_test(gtif_validate(t23, 34), 23, 4) in
  let t24 = wr_hdr(build_minimal(v23, 0, 8, 0), 0, 42, 500) in
  let v24 = rec_test(gtif_validate(t24, 34), 24, 4) in
  let t25 = wr_hdr(build_minimal(v24, 0, 8, 0), 0, 42, 33) in
  let v25 = rec_test(gtif_validate(t25, 34), 25, 4) in
  let t26 = wr_u16(build_minimal(v25, 0, 8, 0), 8, 0, 0) in
  let v26 = rec_test(gtif_validate(t26, 34), 26, 5) in
  let t27 = wr_u16(build_minimal(v26, 0, 8, 0), 8, 65, 0) in
  let v27 = rec_test(gtif_validate(t27, 34), 27, 5) in
  let v28 = rec_test(gtif_validate(build_minimal(v27, 0, 8, 0), 21), 28, 6) in
  let t29a = clear_buf(v28) in
  let t29b = wr_hdr(t29a, 0, 42, 8) in
  let t29c = wr_u16(t29b, 8, 2, 0) in
  let t29d = wr_ifd_entry(t29c, 10, 34736, 12, 2, 54, 0) in
  let t29e = wr_ifd_entry(t29d, 22, 34735, 3, 4, 38, 0) in
  rec_test(gtif_validate(t29e, 70), 29, 7);

fn run_part_3(s:ints) -> ints =
  let t30a = clear_buf(s) in
  let t30b = wr_hdr(t30a, 0, 42, 8) in
  let t30c = wr_u16(t30b, 8, 2, 0) in
  let t30d = wr_ifd_entry(t30c, 10, 34735, 3, 4, 38, 0) in
  let t30e = wr_ifd_entry(t30d, 22, 34735, 3, 4, 38, 0) in
  let v30 = rec_test(gtif_validate(t30e, 70), 30, 7) in
  let t31a = clear_buf(v30) in
  let t31b = wr_hdr(t31a, 0, 42, 8) in
  let t31c = wr_u16(t31b, 8, 1, 0) in
  let t31d = wr_ifd_entry(t31c, 10, 256, 3, 1, 64, 0) in
  let v31 = rec_test(gtif_validate(t31d, 34), 31, 8) in
  let t32 = wr_ifd_entry(build_minimal(v31, 0, 8, 0), 10, 34735, 4, 4, 26, 0) in
  let v32 = rec_test(gtif_validate(t32, 34), 32, 9) in
  let t33 = wr_ifd_entry(build_minimal(v32, 0, 8, 0), 10, 34735, 3, 3, 26, 0) in
  let v33 = rec_test(gtif_validate(t33, 34), 33, 10) in
  let t34 = wr_ifd_entry(build_minimal(v33, 0, 8, 0), 10, 34735, 3, 5, 26, 0) in
  let v34 = rec_test(gtif_validate(t34, 40), 34, 10) in
  let v35 = rec_test(gtif_validate(build_minimal(v34, 0, 8, 0), 33), 35, 11) in
  let t36 = wr_geokey_entry(build_minimal(v35, 0, 8, 0), 26, 2, 1, 0, 0, 0) in
  let v36 = rec_test(gtif_validate(t36, 34), 36, 12) in
  let t37 = wr_geokey_entry(build_minimal(v36, 0, 8, 0), 26, 1, 0, 0, 0, 0) in
  let v37 = rec_test(gtif_validate(t37, 34), 37, 13) in
  let t38 = wr_geokey_entry(build_minimal(v37, 0, 8, 0), 26, 1, 1, 0, 1, 0) in
  let v38 = rec_test(gtif_validate(t38, 34), 38, 14) in
  let t39 = wr_geokey_entry(build_minimal(v38, 0, 8, 1), 34, 1024, 256, 1, 0, 0) in
  let v39 = rec_test(gtif_validate(t39, 42), 39, 15) in
  let t40 = wr_geokey_entry(build_minimal(v39, 0, 8, 1), 34, 1024, 0, 2, 1, 0) in
  let v40 = rec_test(gtif_validate(t40, 42), 40, 16) in
  let t41 = wr_geokey_entry(build_minimal(v40, 0, 8, 1), 34, 2049, 34736, 1, 0, 0) in
  let v41 = rec_test(gtif_validate(t41, 42), 41, 17) in
  let t42 = wr_geokey_entry(build_full(v41, 0), 78, 2049, 34736, 2, 1, 0) in
  let v42 = rec_test(gtif_validate(t42, 118), 42, 17) in
  let t43 = wr_geokey_entry(build_full(v42, 0), 86, 2054, 34737, 4, 5, 0) in
  rec_test(gtif_validate(t43, 118), 43, 18);

fn main(s:ints) -> ints =
  let s0 = ints_set(s, 2, 0) in
  let s1 = ints_set(s0, 3, 0) in
  let s2 = run_part_1(s1) in
  let s3 = run_part_2(s2) in
  let s4 = run_part_3(s3) in
  let passed = ints_get(s4, 2, 0) in
  let failed = ints_get(s4, 3, 0) in
  let ok = (passed == 44 && failed == 0) ? 1 : 0 in
  let r0 = ints_set(s4, 0, ok) in
  let r1 = ints_set(r0, 1, 44) in
  let r2 = ints_set(r1, 4, ok) in
  let r3 = ints_set(r2, 5, ok) in
  let r4 = ints_set(r3, 6, ok) in
  ints_set(r4, 7, 1196706118);
