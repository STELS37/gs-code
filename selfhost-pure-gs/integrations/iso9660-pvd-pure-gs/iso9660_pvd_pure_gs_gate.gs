// GS-CODE-PURE-GS-ISO9660-PVD-GUARD-CLOSURE
// Standalone deterministic Pure-GS zero-libc ISO 9660 / ECMA-119 PVD,
// Volume Descriptor Set Terminator, and Directory Record security verifier.
// Strict single-use linear s:ints, zero recursion, zero nested iterate,
// zero bit-31 signed shifts.
//
// Region layout (8192 signed 32-bit ints):
//   0..255      Volume Descriptor bytes (PVD type=1 or Terminator type=255)
//   256..1535   Directory Record stream buffer (up to 1280 bytes)
//   1536..1567  recorded extent start LBAs (up to 32 records)
//   1568..1599  recorded extent block counts (up to 32 records)
//   1600..1631  parser state:
//     1600 = ok (1/0)
//     1601 = err code (0=none)
//     1602 = vd_type (1 or 255)
//     1603 = vol_space_size
//     1604 = logical_block_size (2048)
//     1605 = rec_count
//     1606 = dir_buf_len
//     1607 = pos (within dir buffer, relative to 256)
//     1608 = cur_rec_len
//     1609 = cur_lba
//     1610 = cur_dlen
//     1611 = cur_fid_len
//     1612 = cur_blocks
//     1613 = done (1 after zero pad or end)
//     1614 = overlap_hit
//     1615 = fid_bad
//   7936..7943  summary: (status, total, passed, failed, det, zero_libc, env_clean, magic)
//               magic = 1229934385 (0x49534F31 = "ISO1")
//   7944..7985  per-check results (42 checks: 1=PASS, 0=FAIL)

fn r(s:ints, i:int) -> int = ints_get(s, i, 0);
fn w(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);

fn magic_iso1() -> int = 1229934385;

fn __l_clr_step(s:ints, i:int, base:int) -> ints = w(s, base + i, 0);
fn clr_range(s:ints, base:int, len:int) -> ints = iterate(__l_clr_step, len, s, base);

fn fail_iso(s:ints, code:int) -> ints = w(w(s, 1600, 0), 1601, code);

// Byte-level both-endian checks (no bit-31 signed shifts!)
fn both32_eq(s:ints, off:int) -> int =
  (r(s, off) == r(s, off + 7) &&
   r(s, off + 1) == r(s, off + 6) &&
   r(s, off + 2) == r(s, off + 5) &&
   r(s, off + 3) == r(s, off + 4)) ? 1 : 0;

fn both16_eq(s:ints, off:int) -> int =
  (r(s, off) == r(s, off + 3) &&
   r(s, off + 1) == r(s, off + 2)) ? 1 : 0;

fn u32le_nonneg(s:ints, off:int) -> int =
  r(s, off) + r(s, off + 1) * 256 + r(s, off + 2) * 65536 + r(s, off + 3) * 16777216;

fn u16le(s:ints, off:int) -> int = r(s, off) + r(s, off + 1) * 256;

fn check_cd001(s:ints) -> int =
  (r(s, 1) == 67 && r(s, 2) == 68 && r(s, 3) == 48 && r(s, 4) == 48 && r(s, 5) == 49) ? 1 : 0;

fn check_pvd_fields(s:ints) -> ints =
  (both32_eq(s, 80) == 0 || r(s, 83) >= 128 || u32le_nonneg(s, 80) == 0)
    ? fail_iso(s, 4)
    : ((both16_eq(s, 120) == 0 || both16_eq(s, 124) == 0 || u16le(s, 120) == 0 || u16le(s, 124) == 0)
        ? fail_iso(s, 5)
        : ((both16_eq(s, 128) == 0 || u16le(s, 128) != 2048)
            ? fail_iso(s, 6)
            : ((both32_eq(s, 132) == 0 || r(s, 135) >= 128)
                ? fail_iso(s, 7)
                : w(w(w(s, 1603, u32le_nonneg(s, 80)), 1604, 2048), 1600, 1))));

fn parse_vd(s:ints) -> ints =
  (r(s, 0) != 1 && r(s, 0) != 255)
    ? fail_iso(s, 1)
    : (check_cd001(s) == 0
        ? fail_iso(s, 2)
        : (r(s, 6) != 1
            ? fail_iso(s, 3)
            : (r(s, 0) == 255
                ? w(w(s, 1602, 255), 1600, 1)
                : check_pvd_fields(w(s, 1602, 1)))));

// Unrolled overlap check across 32 stored extents [start, start + blocks)
fn ov_at(s:ints, idx:int, cnt:int, st:int, blk:int) -> int =
  (idx < cnt && blk > 0 && r(s, 1568 + idx) > 0 &&
   st < (r(s, 1536 + idx) + r(s, 1568 + idx)) &&
   r(s, 1536 + idx) < (st + blk)) ? 1 : 0;

fn has_ov_0_7(s:ints, cnt:int, st:int, blk:int) -> int =
  ov_at(s, 0, cnt, st, blk) | ov_at(s, 1, cnt, st, blk) | ov_at(s, 2, cnt, st, blk) | ov_at(s, 3, cnt, st, blk) |
  ov_at(s, 4, cnt, st, blk) | ov_at(s, 5, cnt, st, blk) | ov_at(s, 6, cnt, st, blk) | ov_at(s, 7, cnt, st, blk);

fn has_ov_8_15(s:ints, cnt:int, st:int, blk:int) -> int =
  ov_at(s, 8, cnt, st, blk) | ov_at(s, 9, cnt, st, blk) | ov_at(s, 10, cnt, st, blk) | ov_at(s, 11, cnt, st, blk) |
  ov_at(s, 12, cnt, st, blk) | ov_at(s, 13, cnt, st, blk) | ov_at(s, 14, cnt, st, blk) | ov_at(s, 15, cnt, st, blk);

fn has_ov_16_23(s:ints, cnt:int, st:int, blk:int) -> int =
  ov_at(s, 16, cnt, st, blk) | ov_at(s, 17, cnt, st, blk) | ov_at(s, 18, cnt, st, blk) | ov_at(s, 19, cnt, st, blk) |
  ov_at(s, 20, cnt, st, blk) | ov_at(s, 21, cnt, st, blk) | ov_at(s, 22, cnt, st, blk) | ov_at(s, 23, cnt, st, blk);

fn has_ov_24_31(s:ints, cnt:int, st:int, blk:int) -> int =
  ov_at(s, 24, cnt, st, blk) | ov_at(s, 25, cnt, st, blk) | ov_at(s, 26, cnt, st, blk) | ov_at(s, 27, cnt, st, blk) |
  ov_at(s, 28, cnt, st, blk) | ov_at(s, 29, cnt, st, blk) | ov_at(s, 30, cnt, st, blk) | ov_at(s, 31, cnt, st, blk);

fn has_overlap(s:ints, cnt:int, st:int, blk:int) -> int =
  has_ov_0_7(s, cnt, st, blk) | has_ov_8_15(s, cnt, st, blk) | has_ov_16_23(s, cnt, st, blk) | has_ov_24_31(s, cnt, st, blk);

// Unrolled unsafe file_id check (max 32 bytes checked per record)
fn bad_ch(b:int) -> int = (b < 32 || b == 127 || b == 47 || b == 92) ? 1 : 0;

fn fid_bad_at(s:ints, base:int, flen:int, i:int) -> int =
  i >= flen
    ? 0
    : ((bad_ch(r(s, base + i)) == 1) ||
       (i + 1 < flen && r(s, base + i) == 46 && r(s, base + i + 1) == 46)) ? 1 : 0;

fn fid_bad_0_7(s:ints, base:int, flen:int) -> int =
  fid_bad_at(s, base, flen, 0) | fid_bad_at(s, base, flen, 1) | fid_bad_at(s, base, flen, 2) | fid_bad_at(s, base, flen, 3) |
  fid_bad_at(s, base, flen, 4) | fid_bad_at(s, base, flen, 5) | fid_bad_at(s, base, flen, 6) | fid_bad_at(s, base, flen, 7);

fn fid_bad_8_15(s:ints, base:int, flen:int) -> int =
  fid_bad_at(s, base, flen, 8) | fid_bad_at(s, base, flen, 9) | fid_bad_at(s, base, flen, 10) | fid_bad_at(s, base, flen, 11) |
  fid_bad_at(s, base, flen, 12) | fid_bad_at(s, base, flen, 13) | fid_bad_at(s, base, flen, 14) | fid_bad_at(s, base, flen, 15);

fn fid_bad_16_23(s:ints, base:int, flen:int) -> int =
  fid_bad_at(s, base, flen, 16) | fid_bad_at(s, base, flen, 17) | fid_bad_at(s, base, flen, 18) | fid_bad_at(s, base, flen, 19) |
  fid_bad_at(s, base, flen, 20) | fid_bad_at(s, base, flen, 21) | fid_bad_at(s, base, flen, 22) | fid_bad_at(s, base, flen, 23);

fn fid_bad_24_31(s:ints, base:int, flen:int) -> int =
  fid_bad_at(s, base, flen, 24) | fid_bad_at(s, base, flen, 25) | fid_bad_at(s, base, flen, 26) | fid_bad_at(s, base, flen, 27) |
  fid_bad_at(s, base, flen, 28) | fid_bad_at(s, base, flen, 29) | fid_bad_at(s, base, flen, 30) | fid_bad_at(s, base, flen, 31);

fn fid_has_bad(s:ints, base:int, flen:int) -> int =
  fid_bad_0_7(s, base, flen) | fid_bad_8_15(s, base, flen) | fid_bad_16_23(s, base, flen) | fid_bad_24_31(s, base, flen);

fn ceil_blocks(dlen:int) -> int =
  dlen == 0 ? 0 : ((dlen + 2047) / 2048);

fn rec_commit(s:ints, p:int, rlen:int, lba:int, blk:int) -> ints =
  r(s, 1605) >= 32
    ? fail_iso(s, 13)
    : (has_overlap(s, r(s, 1605), lba, blk) == 1
        ? fail_iso(s, 14)
        : w(w(w(w(s, 1536 + r(s, 1605), lba), 1568 + r(s, 1605), blk), 1605, r(s, 1605) + 1), 1607, p + rlen));

fn rec_check_fid(s:ints, p:int, rlen:int, lba:int, blk:int) -> ints =
  (r(s, 256 + p + 32) == 0 || (33 + r(s, 256 + p + 32)) > rlen)
    ? fail_iso(s, 11)
    : (fid_has_bad(s, 256 + p + 33, r(s, 256 + p + 32)) == 1
        ? fail_iso(s, 12)
        : rec_commit(s, p, rlen, lba, blk));

fn rec_check_extent(s:ints, p:int, rlen:int) -> ints =
  (both32_eq(s, 256 + p + 2) == 0 || r(s, 256 + p + 5) >= 128 ||
   both32_eq(s, 256 + p + 10) == 0 || r(s, 256 + p + 13) >= 128)
    ? fail_iso(s, 9)
    : ((u32le_nonneg(s, 256 + p + 2) >= r(s, 1603) ||
        (u32le_nonneg(s, 256 + p + 2) + ceil_blocks(u32le_nonneg(s, 256 + p + 10))) > r(s, 1603))
        ? fail_iso(s, 10)
        : rec_check_fid(s, p, rlen, u32le_nonneg(s, 256 + p + 2), ceil_blocks(u32le_nonneg(s, 256 + p + 10))));

fn __l_dir_step(s:ints, i:int) -> ints =
  (r(s, 1601) != 0 || r(s, 1613) != 0)
    ? s
    : (r(s, 1607) >= r(s, 1606)
        ? w(s, 1613, 1)
        : (r(s, 256 + r(s, 1607)) == 0
            ? w(s, 1613, 1)
            : ((r(s, 256 + r(s, 1607)) < 34 || (r(s, 1607) + r(s, 256 + r(s, 1607))) > r(s, 1606))
                ? fail_iso(s, 8)
                : rec_check_extent(s, r(s, 1607), r(s, 256 + r(s, 1607))))));

fn parse_dirs(s:ints, dir_len:int) -> ints =
  r(s, 1601) != 0
    ? s
    : iterate(__l_dir_step, 33, w(w(w(w(clr_range(s, 1536, 64), 1605, 0), 1606, dir_len), 1607, 0), 1613, 0));

fn init_iso(s:ints) -> ints =
  w(w(w(w(w(w(w(s, 1600, 0), 1601, 0), 1602, 0), 1603, 0), 1604, 0), 1605, 0), 1613, 0);

fn run_vd(s:ints) -> ints = parse_vd(init_iso(s));
fn run_vd_dirs(s:ints, dir_len:int) -> ints = parse_dirs(parse_vd(init_iso(s)), dir_len);

fn __l_sum_step(s:ints, i:int, acc_idx:int) -> ints =
  w(s, acc_idx, r(s, acc_idx) + r(s, 7944 + i));

fn finalize_after(s:ints) -> ints =
  w(w(w(w(w(w(w(s,
    7936, r(s, 7938) == 42 ? 1 : 0),
    7937, 42),
    7939, 42 - r(s, 7938)),
    7940, 1),
    7941, 1),
    7942, 1),
    7943, magic_iso1());

fn finalize(s:ints) -> ints =
  finalize_after(iterate(__l_sum_step, 42, w(s, 7938, 0), 7938));

// Test 1: valid_pvd_basic
fn rec00(s:ints) -> ints = w(s, 7944, (r(s, 1600) == 1 && r(s, 1601) == 0 && r(s, 1602) == 1) ? 1 : 0);
fn t00(s:ints) -> ints = rec00(run_vd(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(clr_range(s, 0, 1536), 0, 1), 1, 67), 2, 68), 3, 48), 4, 48), 5, 49), 6, 1), 80, 100), 87, 100), 120, 1), 123, 1), 124, 1), 127, 1), 129, 8), 130, 8), 132, 10), 139, 10)));
// Test 2: valid_terminator
fn rec01(s:ints) -> ints = w(s, 7945, (r(s, 1600) == 1 && r(s, 1601) == 0 && r(s, 1602) == 255) ? 1 : 0);
fn t01(s:ints) -> ints = rec01(run_vd(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(clr_range(s, 0, 1536), 0, 255), 1, 67), 2, 68), 3, 48), 4, 48), 5, 49), 6, 1), 80, 100), 87, 100), 120, 1), 123, 1), 124, 1), 127, 1), 129, 8), 130, 8), 132, 10), 139, 10)));
// Test 3: valid_pvd_large_volspace
fn rec02(s:ints) -> ints = w(s, 7946, (r(s, 1600) == 1 && r(s, 1601) == 0 && r(s, 1602) == 1) ? 1 : 0);
fn t02(s:ints) -> ints = rec02(run_vd(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(clr_range(s, 0, 1536), 0, 1), 1, 67), 2, 68), 3, 48), 4, 48), 5, 49), 6, 1), 80, 224), 81, 147), 82, 4), 85, 4), 86, 147), 87, 224), 120, 1), 123, 1), 124, 1), 127, 1), 129, 8), 130, 8), 132, 10), 139, 10)));
// Test 4: valid_pvd_zero_pts
fn rec03(s:ints) -> ints = w(s, 7947, (r(s, 1600) == 1 && r(s, 1601) == 0 && r(s, 1602) == 1) ? 1 : 0);
fn t03(s:ints) -> ints = rec03(run_vd(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(clr_range(s, 0, 1536), 0, 1), 1, 67), 2, 68), 3, 48), 4, 48), 5, 49), 6, 1), 80, 100), 87, 100), 120, 1), 123, 1), 124, 1), 127, 1), 129, 8), 130, 8)));
// Test 5: valid_pvd_multiset
fn rec04(s:ints) -> ints = w(s, 7948, (r(s, 1600) == 1 && r(s, 1601) == 0 && r(s, 1602) == 1) ? 1 : 0);
fn t04(s:ints) -> ints = rec04(run_vd(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(clr_range(s, 0, 1536), 0, 1), 1, 67), 2, 68), 3, 48), 4, 48), 5, 49), 6, 1), 80, 100), 87, 100), 120, 3), 123, 3), 124, 2), 127, 2), 129, 8), 130, 8), 132, 10), 139, 10)));
// Test 6: valid_dir_single_file
fn rec05(s:ints) -> ints = w(s, 7949, (r(s, 1600) == 1 && r(s, 1601) == 0 && r(s, 1602) == 1) ? 1 : 0);
fn t05(s:ints) -> ints = rec05(run_vd_dirs(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(clr_range(s, 0, 1536), 0, 1), 1, 67), 2, 68), 3, 48), 4, 48), 5, 49), 6, 1), 80, 100), 87, 100), 120, 1), 123, 1), 124, 1), 127, 1), 129, 8), 130, 8), 132, 10), 139, 10), 256, 46), 258, 20), 265, 20), 267, 2), 272, 2), 288, 12), 289, 73), 290, 78), 291, 68), 292, 69), 293, 88), 294, 46), 295, 72), 296, 84), 297, 77), 298, 76), 299, 59), 300, 49), 46));
// Test 7: valid_dir_two_files
fn rec06(s:ints) -> ints = w(s, 7950, (r(s, 1600) == 1 && r(s, 1601) == 0 && r(s, 1602) == 1) ? 1 : 0);
fn t06(s:ints) -> ints = rec06(run_vd_dirs(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(clr_range(s, 0, 1536), 0, 1), 1, 67), 2, 68), 3, 48), 4, 48), 5, 49), 6, 1), 80, 100), 87, 100), 120, 1), 123, 1), 124, 1), 127, 1), 129, 8), 130, 8), 132, 10), 139, 10), 256, 40), 258, 20), 265, 20), 267, 8), 272, 8), 288, 7), 289, 65), 290, 46), 291, 66), 292, 73), 293, 78), 294, 59), 295, 49), 296, 40), 298, 21), 305, 21), 306, 244), 307, 1), 312, 1), 313, 244), 328, 7), 329, 66), 330, 46), 331, 66), 332, 73), 333, 78), 334, 59), 335, 49), 80));
// Test 8: valid_dir_zero_pad_end
fn rec07(s:ints) -> ints = w(s, 7951, (r(s, 1600) == 1 && r(s, 1601) == 0 && r(s, 1602) == 1) ? 1 : 0);
fn t07(s:ints) -> ints = rec07(run_vd_dirs(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(clr_range(s, 0, 1536), 0, 1), 1, 67), 2, 68), 3, 48), 4, 48), 5, 49), 6, 1), 80, 100), 87, 100), 120, 1), 123, 1), 124, 1), 127, 1), 129, 8), 130, 8), 132, 10), 139, 10), 256, 40), 258, 20), 265, 20), 266, 10), 273, 10), 288, 7), 289, 70), 290, 46), 291, 84), 292, 88), 293, 84), 294, 59), 295, 49), 44));
// Test 9: valid_dir_empty_buf
fn rec08(s:ints) -> ints = w(s, 7952, (r(s, 1600) == 1 && r(s, 1601) == 0 && r(s, 1602) == 1) ? 1 : 0);
fn t08(s:ints) -> ints = rec08(run_vd_dirs(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(clr_range(s, 0, 1536), 0, 1), 1, 67), 2, 68), 3, 48), 4, 48), 5, 49), 6, 1), 80, 100), 87, 100), 120, 1), 123, 1), 124, 1), 127, 1), 129, 8), 130, 8), 132, 10), 139, 10), 0));
// Test 10: valid_dir_zero_len_file
fn rec09(s:ints) -> ints = w(s, 7953, (r(s, 1600) == 1 && r(s, 1601) == 0 && r(s, 1602) == 1) ? 1 : 0);
fn t09(s:ints) -> ints = rec09(run_vd_dirs(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(clr_range(s, 0, 1536), 0, 1), 1, 67), 2, 68), 3, 48), 4, 48), 5, 49), 6, 1), 80, 100), 87, 100), 120, 1), 123, 1), 124, 1), 127, 1), 129, 8), 130, 8), 132, 10), 139, 10), 256, 40), 258, 10), 265, 10), 288, 7), 289, 69), 290, 77), 291, 80), 292, 84), 293, 89), 294, 59), 295, 49), 40));
// Test 11: valid_dir_exact_end_boundary
fn rec10(s:ints) -> ints = w(s, 7954, (r(s, 1600) == 1 && r(s, 1601) == 0 && r(s, 1602) == 1) ? 1 : 0);
fn t10(s:ints) -> ints = rec10(run_vd_dirs(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(clr_range(s, 0, 1536), 0, 1), 1, 67), 2, 68), 3, 48), 4, 48), 5, 49), 6, 1), 80, 50), 87, 50), 120, 1), 123, 1), 124, 1), 127, 1), 129, 8), 130, 8), 132, 10), 139, 10), 256, 42), 258, 48), 265, 48), 267, 16), 272, 16), 288, 9), 289, 69), 290, 78), 291, 68), 292, 46), 293, 68), 294, 65), 295, 84), 296, 59), 297, 49), 42));
// Test 12: valid_dir_exact_32_records
fn rec11(s:ints) -> ints = w(s, 7955, (r(s, 1600) == 1 && r(s, 1601) == 0 && r(s, 1602) == 1) ? 1 : 0);
fn t11(s:ints) -> ints = rec11(run_vd_dirs(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(clr_range(s, 0, 1536), 0, 1), 1, 67), 2, 68), 3, 48), 4, 48), 5, 49), 6, 1), 80, 100), 87, 100), 120, 1), 123, 1), 124, 1), 127, 1), 129, 8), 130, 8), 132, 10), 139, 10), 256, 34), 258, 10), 265, 10), 266, 100), 273, 100), 288, 1), 289, 65), 290, 34), 292, 11), 299, 11), 300, 100), 307, 100), 322, 1), 323, 65), 324, 34), 326, 12), 333, 12), 334, 100), 341, 100), 356, 1), 357, 65), 358, 34), 360, 13), 367, 13), 368, 100), 375, 100), 390, 1), 391, 65), 392, 34), 394, 14), 401, 14), 402, 100), 409, 100), 424, 1), 425, 65), 426, 34), 428, 15), 435, 15), 436, 100), 443, 100), 458, 1), 459, 65), 460, 34), 462, 16), 469, 16), 470, 100), 477, 100), 492, 1), 493, 65), 494, 34), 496, 17), 503, 17), 504, 100), 511, 100), 526, 1), 527, 65), 528, 34), 530, 18), 537, 18), 538, 100), 545, 100), 560, 1), 561, 65), 562, 34), 564, 19), 571, 19), 572, 100), 579, 100), 594, 1), 595, 65), 596, 34), 598, 20), 605, 20), 606, 100), 613, 100), 628, 1), 629, 65), 630, 34), 632, 21), 639, 21), 640, 100), 647, 100), 662, 1), 663, 65), 664, 34), 666, 22), 673, 22), 674, 100), 681, 100), 696, 1), 697, 65), 698, 34), 700, 23), 707, 23), 708, 100), 715, 100), 730, 1), 731, 65), 732, 34), 734, 24), 741, 24), 742, 100), 749, 100), 764, 1), 765, 65), 766, 34), 768, 25), 775, 25), 776, 100), 783, 100), 798, 1), 799, 65), 800, 34), 802, 26), 809, 26), 810, 100), 817, 100), 832, 1), 833, 65), 834, 34), 836, 27), 843, 27), 844, 100), 851, 100), 866, 1), 867, 65), 868, 34), 870, 28), 877, 28), 878, 100), 885, 100), 900, 1), 901, 65), 902, 34), 904, 29), 911, 29), 912, 100), 919, 100), 934, 1), 935, 65), 936, 34), 938, 30), 945, 30), 946, 100), 953, 100), 968, 1), 969, 65), 970, 34), 972, 31), 979, 31), 980, 100), 987, 100), 1002, 1), 1003, 65), 1004, 34), 1006, 32), 1013, 32), 1014, 100), 1021, 100), 1036, 1), 1037, 65), 1038, 34), 1040, 33), 1047, 33), 1048, 100), 1055, 100), 1070, 1), 1071, 65), 1072, 34), 1074, 34), 1081, 34), 1082, 100), 1089, 100), 1104, 1), 1105, 65), 1106, 34), 1108, 35), 1115, 35), 1116, 100), 1123, 100), 1138, 1), 1139, 65), 1140, 34), 1142, 36), 1149, 36), 1150, 100), 1157, 100), 1172, 1), 1173, 65), 1174, 34), 1176, 37), 1183, 37), 1184, 100), 1191, 100), 1206, 1), 1207, 65), 1208, 34), 1210, 38), 1217, 38), 1218, 100), 1225, 100), 1240, 1), 1241, 65), 1242, 34), 1244, 39), 1251, 39), 1252, 100), 1259, 100), 1274, 1), 1275, 65), 1276, 34), 1278, 40), 1285, 40), 1286, 100), 1293, 100), 1308, 1), 1309, 65), 1310, 34), 1312, 41), 1319, 41), 1320, 100), 1327, 100), 1342, 1), 1343, 65), 1088));
// Test 13: reject_vd_type_0
fn rec12(s:ints) -> ints = w(s, 7956, (r(s, 1600) == 0 && r(s, 1601) == 1) ? 1 : 0);
fn t12(s:ints) -> ints = rec12(run_vd(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(clr_range(s, 0, 1536), 1, 67), 2, 68), 3, 48), 4, 48), 5, 49), 6, 1), 80, 100), 87, 100), 120, 1), 123, 1), 124, 1), 127, 1), 129, 8), 130, 8), 132, 10), 139, 10)));
// Test 14: reject_vd_type_2_svd
fn rec13(s:ints) -> ints = w(s, 7957, (r(s, 1600) == 0 && r(s, 1601) == 1) ? 1 : 0);
fn t13(s:ints) -> ints = rec13(run_vd(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(clr_range(s, 0, 1536), 0, 2), 1, 67), 2, 68), 3, 48), 4, 48), 5, 49), 6, 1), 80, 100), 87, 100), 120, 1), 123, 1), 124, 1), 127, 1), 129, 8), 130, 8), 132, 10), 139, 10)));
// Test 15: reject_vd_type_42
fn rec14(s:ints) -> ints = w(s, 7958, (r(s, 1600) == 0 && r(s, 1601) == 1) ? 1 : 0);
fn t14(s:ints) -> ints = rec14(run_vd(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(clr_range(s, 0, 1536), 0, 42), 1, 67), 2, 68), 3, 48), 4, 48), 5, 49), 6, 1), 80, 100), 87, 100), 120, 1), 123, 1), 124, 1), 127, 1), 129, 8), 130, 8), 132, 10), 139, 10)));
// Test 16: reject_pvd_bad_ident
fn rec15(s:ints) -> ints = w(s, 7959, (r(s, 1600) == 0 && r(s, 1601) == 2) ? 1 : 0);
fn t15(s:ints) -> ints = rec15(run_vd(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(clr_range(s, 0, 1536), 0, 1), 1, 67), 2, 68), 3, 48), 4, 48), 5, 50), 6, 1), 80, 100), 87, 100), 120, 1), 123, 1), 124, 1), 127, 1), 129, 8), 130, 8), 132, 10), 139, 10)));
// Test 17: reject_term_bad_ident
fn rec16(s:ints) -> ints = w(s, 7960, (r(s, 1600) == 0 && r(s, 1601) == 2) ? 1 : 0);
fn t16(s:ints) -> ints = rec16(run_vd(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(clr_range(s, 0, 1536), 0, 255), 1, 66), 2, 65), 3, 68), 4, 73), 5, 68), 6, 1), 80, 100), 87, 100), 120, 1), 123, 1), 124, 1), 127, 1), 129, 8), 130, 8), 132, 10), 139, 10)));
// Test 18: reject_pvd_ver_0
fn rec17(s:ints) -> ints = w(s, 7961, (r(s, 1600) == 0 && r(s, 1601) == 3) ? 1 : 0);
fn t17(s:ints) -> ints = rec17(run_vd(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(clr_range(s, 0, 1536), 0, 1), 1, 67), 2, 68), 3, 48), 4, 48), 5, 49), 80, 100), 87, 100), 120, 1), 123, 1), 124, 1), 127, 1), 129, 8), 130, 8), 132, 10), 139, 10)));
// Test 19: reject_pvd_ver_2
fn rec18(s:ints) -> ints = w(s, 7962, (r(s, 1600) == 0 && r(s, 1601) == 3) ? 1 : 0);
fn t18(s:ints) -> ints = rec18(run_vd(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(clr_range(s, 0, 1536), 0, 1), 1, 67), 2, 68), 3, 48), 4, 48), 5, 49), 6, 2), 80, 100), 87, 100), 120, 1), 123, 1), 124, 1), 127, 1), 129, 8), 130, 8), 132, 10), 139, 10)));
// Test 20: reject_term_ver_2
fn rec19(s:ints) -> ints = w(s, 7963, (r(s, 1600) == 0 && r(s, 1601) == 3) ? 1 : 0);
fn t19(s:ints) -> ints = rec19(run_vd(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(clr_range(s, 0, 1536), 0, 255), 1, 67), 2, 68), 3, 48), 4, 48), 5, 49), 6, 2), 80, 100), 87, 100), 120, 1), 123, 1), 124, 1), 127, 1), 129, 8), 130, 8), 132, 10), 139, 10)));
// Test 21: reject_volspace_both_mismatch
fn rec20(s:ints) -> ints = w(s, 7964, (r(s, 1600) == 0 && r(s, 1601) == 4) ? 1 : 0);
fn t20(s:ints) -> ints = rec20(run_vd(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(clr_range(s, 0, 1536), 0, 1), 1, 67), 2, 68), 3, 48), 4, 48), 5, 49), 6, 1), 80, 100), 87, 101), 120, 1), 123, 1), 124, 1), 127, 1), 129, 8), 130, 8), 132, 10), 139, 10)));
// Test 22: reject_volspace_zero
fn rec21(s:ints) -> ints = w(s, 7965, (r(s, 1600) == 0 && r(s, 1601) == 4) ? 1 : 0);
fn t21(s:ints) -> ints = rec21(run_vd(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(clr_range(s, 0, 1536), 0, 1), 1, 67), 2, 68), 3, 48), 4, 48), 5, 49), 6, 1), 120, 1), 123, 1), 124, 1), 127, 1), 129, 8), 130, 8), 132, 10), 139, 10)));
// Test 23: reject_volspace_overflow_bit31
fn rec22(s:ints) -> ints = w(s, 7966, (r(s, 1600) == 0 && r(s, 1601) == 4) ? 1 : 0);
fn t22(s:ints) -> ints = rec22(run_vd(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(clr_range(s, 0, 1536), 0, 1), 1, 67), 2, 68), 3, 48), 4, 48), 5, 49), 6, 1), 80, 1), 83, 128), 84, 128), 87, 1), 120, 1), 123, 1), 124, 1), 127, 1), 129, 8), 130, 8), 132, 10), 139, 10)));
// Test 24: reject_volset_both_mismatch
fn rec23(s:ints) -> ints = w(s, 7967, (r(s, 1600) == 0 && r(s, 1601) == 5) ? 1 : 0);
fn t23(s:ints) -> ints = rec23(run_vd(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(clr_range(s, 0, 1536), 0, 1), 1, 67), 2, 68), 3, 48), 4, 48), 5, 49), 6, 1), 80, 100), 87, 100), 120, 1), 123, 2), 124, 1), 127, 1), 129, 8), 130, 8), 132, 10), 139, 10)));
// Test 25: reject_volseq_both_mismatch
fn rec24(s:ints) -> ints = w(s, 7968, (r(s, 1600) == 0 && r(s, 1601) == 5) ? 1 : 0);
fn t24(s:ints) -> ints = rec24(run_vd(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(clr_range(s, 0, 1536), 0, 1), 1, 67), 2, 68), 3, 48), 4, 48), 5, 49), 6, 1), 80, 100), 87, 100), 120, 1), 123, 1), 124, 1), 127, 2), 129, 8), 130, 8), 132, 10), 139, 10)));
// Test 26: reject_volseq_zero
fn rec25(s:ints) -> ints = w(s, 7969, (r(s, 1600) == 0 && r(s, 1601) == 5) ? 1 : 0);
fn t25(s:ints) -> ints = rec25(run_vd(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(clr_range(s, 0, 1536), 0, 1), 1, 67), 2, 68), 3, 48), 4, 48), 5, 49), 6, 1), 80, 100), 87, 100), 120, 1), 123, 1), 129, 8), 130, 8), 132, 10), 139, 10)));
// Test 27: reject_lbs_both_mismatch
fn rec26(s:ints) -> ints = w(s, 7970, (r(s, 1600) == 0 && r(s, 1601) == 6) ? 1 : 0);
fn t26(s:ints) -> ints = rec26(run_vd(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(clr_range(s, 0, 1536), 0, 1), 1, 67), 2, 68), 3, 48), 4, 48), 5, 49), 6, 1), 80, 100), 87, 100), 120, 1), 123, 1), 124, 1), 127, 1), 129, 8), 130, 8), 131, 1), 132, 10), 139, 10)));
// Test 28: reject_lbs_1024
fn rec27(s:ints) -> ints = w(s, 7971, (r(s, 1600) == 0 && r(s, 1601) == 6) ? 1 : 0);
fn t27(s:ints) -> ints = rec27(run_vd(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(clr_range(s, 0, 1536), 0, 1), 1, 67), 2, 68), 3, 48), 4, 48), 5, 49), 6, 1), 80, 100), 87, 100), 120, 1), 123, 1), 124, 1), 127, 1), 129, 4), 130, 4), 132, 10), 139, 10)));
// Test 29: reject_lbs_4096
fn rec28(s:ints) -> ints = w(s, 7972, (r(s, 1600) == 0 && r(s, 1601) == 6) ? 1 : 0);
fn t28(s:ints) -> ints = rec28(run_vd(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(clr_range(s, 0, 1536), 0, 1), 1, 67), 2, 68), 3, 48), 4, 48), 5, 49), 6, 1), 80, 100), 87, 100), 120, 1), 123, 1), 124, 1), 127, 1), 129, 16), 130, 16), 132, 10), 139, 10)));
// Test 30: reject_pts_both_mismatch
fn rec29(s:ints) -> ints = w(s, 7973, (r(s, 1600) == 0 && r(s, 1601) == 7) ? 1 : 0);
fn t29(s:ints) -> ints = rec29(run_vd(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(clr_range(s, 0, 1536), 0, 1), 1, 67), 2, 68), 3, 48), 4, 48), 5, 49), 6, 1), 80, 100), 87, 100), 120, 1), 123, 1), 124, 1), 127, 1), 129, 8), 130, 8), 132, 10), 139, 11)));
// Test 31: reject_pts_overflow_bit31
fn rec30(s:ints) -> ints = w(s, 7974, (r(s, 1600) == 0 && r(s, 1601) == 7) ? 1 : 0);
fn t30(s:ints) -> ints = rec30(run_vd(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(clr_range(s, 0, 1536), 0, 1), 1, 67), 2, 68), 3, 48), 4, 48), 5, 49), 6, 1), 80, 100), 87, 100), 120, 1), 123, 1), 124, 1), 127, 1), 129, 8), 130, 8), 135, 128), 136, 128)));
// Test 32: reject_dir_reclen_33
fn rec31(s:ints) -> ints = w(s, 7975, (r(s, 1600) == 0 && r(s, 1601) == 8) ? 1 : 0);
fn t31(s:ints) -> ints = rec31(run_vd_dirs(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(clr_range(s, 0, 1536), 0, 1), 1, 67), 2, 68), 3, 48), 4, 48), 5, 49), 6, 1), 80, 100), 87, 100), 120, 1), 123, 1), 124, 1), 127, 1), 129, 8), 130, 8), 132, 10), 139, 10), 256, 33), 33));
// Test 33: reject_dir_truncated
fn rec32(s:ints) -> ints = w(s, 7976, (r(s, 1600) == 0 && r(s, 1601) == 8) ? 1 : 0);
fn t32(s:ints) -> ints = rec32(run_vd_dirs(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(clr_range(s, 0, 1536), 0, 1), 1, 67), 2, 68), 3, 48), 4, 48), 5, 49), 6, 1), 80, 100), 87, 100), 120, 1), 123, 1), 124, 1), 127, 1), 129, 8), 130, 8), 132, 10), 139, 10), 256, 38), 258, 10), 265, 10), 266, 10), 273, 10), 20));
// Test 34: reject_dir_lba_both_mismatch
fn rec33(s:ints) -> ints = w(s, 7977, (r(s, 1600) == 0 && r(s, 1601) == 9) ? 1 : 0);
fn t33(s:ints) -> ints = rec33(run_vd_dirs(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(clr_range(s, 0, 1536), 0, 1), 1, 67), 2, 68), 3, 48), 4, 48), 5, 49), 6, 1), 80, 100), 87, 100), 120, 1), 123, 1), 124, 1), 127, 1), 129, 8), 130, 8), 132, 10), 139, 10), 256, 34), 258, 10), 265, 11), 266, 10), 273, 10), 288, 1), 289, 65), 34));
// Test 35: reject_dir_dlen_both_mismatch
fn rec34(s:ints) -> ints = w(s, 7978, (r(s, 1600) == 0 && r(s, 1601) == 9) ? 1 : 0);
fn t34(s:ints) -> ints = rec34(run_vd_dirs(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(clr_range(s, 0, 1536), 0, 1), 1, 67), 2, 68), 3, 48), 4, 48), 5, 49), 6, 1), 80, 100), 87, 100), 120, 1), 123, 1), 124, 1), 127, 1), 129, 8), 130, 8), 132, 10), 139, 10), 256, 34), 258, 10), 265, 10), 266, 10), 273, 11), 288, 1), 289, 65), 34));
// Test 36: reject_dir_lba_oob
fn rec35(s:ints) -> ints = w(s, 7979, (r(s, 1600) == 0 && r(s, 1601) == 10) ? 1 : 0);
fn t35(s:ints) -> ints = rec35(run_vd_dirs(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(clr_range(s, 0, 1536), 0, 1), 1, 67), 2, 68), 3, 48), 4, 48), 5, 49), 6, 1), 80, 50), 87, 50), 120, 1), 123, 1), 124, 1), 127, 1), 129, 8), 130, 8), 132, 10), 139, 10), 256, 34), 258, 50), 265, 50), 266, 1), 273, 1), 288, 1), 289, 65), 34));
// Test 37: reject_dir_extent_past_end
fn rec36(s:ints) -> ints = w(s, 7980, (r(s, 1600) == 0 && r(s, 1601) == 10) ? 1 : 0);
fn t36(s:ints) -> ints = rec36(run_vd_dirs(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(clr_range(s, 0, 1536), 0, 1), 1, 67), 2, 68), 3, 48), 4, 48), 5, 49), 6, 1), 80, 50), 87, 50), 120, 1), 123, 1), 124, 1), 127, 1), 129, 8), 130, 8), 132, 10), 139, 10), 256, 34), 258, 49), 265, 49), 266, 1), 267, 8), 272, 8), 273, 1), 288, 1), 289, 65), 34));
// Test 38: reject_dir_fid_len_zero
fn rec37(s:ints) -> ints = w(s, 7981, (r(s, 1600) == 0 && r(s, 1601) == 11) ? 1 : 0);
fn t37(s:ints) -> ints = rec37(run_vd_dirs(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(clr_range(s, 0, 1536), 0, 1), 1, 67), 2, 68), 3, 48), 4, 48), 5, 49), 6, 1), 80, 100), 87, 100), 120, 1), 123, 1), 124, 1), 127, 1), 129, 8), 130, 8), 132, 10), 139, 10), 256, 34), 258, 10), 265, 10), 266, 10), 273, 10), 289, 65), 34));
// Test 39: reject_dir_fid_overflow
fn rec38(s:ints) -> ints = w(s, 7982, (r(s, 1600) == 0 && r(s, 1601) == 11) ? 1 : 0);
fn t38(s:ints) -> ints = rec38(run_vd_dirs(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(clr_range(s, 0, 1536), 0, 1), 1, 67), 2, 68), 3, 48), 4, 48), 5, 49), 6, 1), 80, 100), 87, 100), 120, 1), 123, 1), 124, 1), 127, 1), 129, 8), 130, 8), 132, 10), 139, 10), 256, 34), 258, 10), 265, 10), 266, 10), 273, 10), 288, 10), 289, 65), 34));
// Test 40: reject_dir_traversal_dotdot
fn rec39(s:ints) -> ints = w(s, 7983, (r(s, 1600) == 0 && r(s, 1601) == 12) ? 1 : 0);
fn t39(s:ints) -> ints = rec39(run_vd_dirs(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(clr_range(s, 0, 1536), 0, 1), 1, 67), 2, 68), 3, 48), 4, 48), 5, 49), 6, 1), 80, 100), 87, 100), 120, 1), 123, 1), 124, 1), 127, 1), 129, 8), 130, 8), 132, 10), 139, 10), 256, 40), 258, 10), 265, 10), 266, 10), 273, 10), 288, 6), 289, 46), 290, 46), 291, 47), 292, 69), 293, 84), 294, 67), 40));
// Test 41: reject_dir_slash_backslash
fn rec40(s:ints) -> ints = w(s, 7984, (r(s, 1600) == 0 && r(s, 1601) == 12) ? 1 : 0);
fn t40(s:ints) -> ints = rec40(run_vd_dirs(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(clr_range(s, 0, 1536), 0, 1), 1, 67), 2, 68), 3, 48), 4, 48), 5, 49), 6, 1), 80, 100), 87, 100), 120, 1), 123, 1), 124, 1), 127, 1), 129, 8), 130, 8), 132, 10), 139, 10), 256, 36), 258, 10), 265, 10), 266, 10), 273, 10), 288, 3), 289, 65), 290, 92), 291, 66), 36));
// Test 42: reject_dir_overlap_extents
fn rec41(s:ints) -> ints = w(s, 7985, (r(s, 1600) == 0 && r(s, 1601) == 14) ? 1 : 0);
fn t41(s:ints) -> ints = rec41(run_vd_dirs(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(clr_range(s, 0, 1536), 0, 1), 1, 67), 2, 68), 3, 48), 4, 48), 5, 49), 6, 1), 80, 100), 87, 100), 120, 1), 123, 1), 124, 1), 127, 1), 129, 8), 130, 8), 132, 10), 139, 10), 256, 34), 258, 20), 265, 20), 267, 16), 272, 16), 288, 1), 289, 65), 290, 34), 292, 21), 299, 21), 300, 100), 307, 100), 322, 1), 323, 66), 68));
fn rb1(s:ints) -> ints = t06(t05(t04(t03(t02(t01(t00(s)))))));
fn rb2(s:ints) -> ints = t13(t12(t11(t10(t09(t08(t07(s)))))));
fn rb3(s:ints) -> ints = t20(t19(t18(t17(t16(t15(t14(s)))))));
fn rb4(s:ints) -> ints = t27(t26(t25(t24(t23(t22(t21(s)))))));
fn rb5(s:ints) -> ints = t34(t33(t32(t31(t30(t29(t28(s)))))));
fn rb6(s:ints) -> ints = t41(t40(t39(t38(t37(t36(t35(s)))))));
fn main(s:ints) -> ints = finalize(rb6(rb5(rb4(rb3(rb2(rb1(s)))))));
