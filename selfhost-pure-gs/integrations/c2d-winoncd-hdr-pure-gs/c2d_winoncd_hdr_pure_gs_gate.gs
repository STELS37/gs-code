// WinOnCD (.c2d) CD Image Header & Track Descriptor Table Verifier (Pure-GS Zero-Libc)
// Strict linear s:ints, no recursion, no nested iterate, no signed i32 bit-31 shifts.
// ABI: --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
//
// Header layout (>= 64 bytes, little-endian):
//   0..15:  16-byte ASCII signature allowlist:
//             "Adaptec CeQuadra" (65,100,97,112,116,101,99,32,67,101,81,117,97,100,114,97) OR
//             "CeQuadrat WinOnC" (67,101,81,117,97,100,114,97,116,32,87,105,110,79,110,67)
//   16..17: LE16 hdr_size     (>= 64, <= buf_len)
//   18..19: LE16 num_tracks   (1..99; bounded descriptor walk of min(num_tracks, 16) entries)
//   20..23: LE32 data_offset  (b3 < 128, >= hdr_size, <= buf_len)
//   24..27: LE32 data_len     (b3 < 128, >= 0, data_offset + data_len <= buf_len)
//
// Track descriptor table (offset 64, stride 12 bytes, up to 16 entries):
//   +0:     track_num   (1..99, strictly increasing)
//   +1:     track_mode  (0..2)
//   +2..3:  LE16 sector_size in {2048, 2336, 2352}
//   +4..7:  LE32 first_lba   (b3 < 128, >= 0)
//   +8..11: LE32 last_lba    (b3 < 128, >= first_lba)
//
// Memory layout in s:ints (8192 ints):
//   [0..511]     working C2D buffer
//   [7900..7903] walker scratch (ok, prev_track, walk_cnt, idx)
//   [7936..7943] summary tuple: (0, total, passed, failed, last_id, last_ok, magic_tag, all_ok)
//   [8000..8063] per-test result slots (1=PASS, 0=FAIL)

fn b_at(s:ints, off:int) -> int = ints_get(s, off, 0);

fn le16(s:ints, off:int) -> int =
  b_at(s, off) + (b_at(s, off + 1) * 256);

fn le32_hi_ok(s:ints, off:int) -> int =
  ((b_at(s, off + 3) >= 0) && (b_at(s, off + 3) < 128)) ? 1 : 0;

fn le32_pos(s:ints, off:int) -> int =
  b_at(s, off) +
  (b_at(s, off + 1) * 256) +
  (b_at(s, off + 2) * 65536) +
  (b_at(s, off + 3) * 16777216);

fn in_range(v:int, lo:int, hi:int) -> int =
  ((v >= lo) && (v <= hi)) ? 1 : 0;

fn magic_adaptec_a(s:ints) -> int =
  ((b_at(s, 0) == 65) && (b_at(s, 1) == 100) && (b_at(s, 2) == 97) && (b_at(s, 3) == 112) &&
   (b_at(s, 4) == 116) && (b_at(s, 5) == 101) && (b_at(s, 6) == 99) && (b_at(s, 7) == 32)) ? 1 : 0;

fn magic_adaptec_b(s:ints) -> int =
  ((b_at(s, 8) == 67) && (b_at(s, 9) == 101) && (b_at(s, 10) == 81) && (b_at(s, 11) == 117) &&
   (b_at(s, 12) == 97) && (b_at(s, 13) == 100) && (b_at(s, 14) == 114) && (b_at(s, 15) == 97)) ? 1 : 0;

fn magic_cequad_a(s:ints) -> int =
  ((b_at(s, 0) == 67) && (b_at(s, 1) == 101) && (b_at(s, 2) == 81) && (b_at(s, 3) == 117) &&
   (b_at(s, 4) == 97) && (b_at(s, 5) == 100) && (b_at(s, 6) == 114) && (b_at(s, 7) == 97)) ? 1 : 0;

fn magic_cequad_b(s:ints) -> int =
  ((b_at(s, 8) == 116) && (b_at(s, 9) == 32) && (b_at(s, 10) == 87) && (b_at(s, 11) == 105) &&
   (b_at(s, 12) == 110) && (b_at(s, 13) == 79) && (b_at(s, 14) == 110) && (b_at(s, 15) == 67)) ? 1 : 0;

fn check_magic(s:ints) -> int =
  (((magic_adaptec_a(s) == 1) && (magic_adaptec_b(s) == 1)) ||
   ((magic_cequad_a(s) == 1) && (magic_cequad_b(s) == 1))) ? 1 : 0;

fn sector_size_ok(ss:int) -> int =
  ((ss == 2048) || (ss == 2336) || (ss == 2352)) ? 1 : 0;

fn walk_count(ntracks:int) -> int =
  (ntracks <= 16) ? ntracks : 16;

fn check_data_bounds(s:ints, hdr_size:int, buf_len:int) -> int =
  ((le32_hi_ok(s, 20) == 1) &&
   (le32_hi_ok(s, 24) == 1) &&
   (le32_pos(s, 20) >= hdr_size) &&
   (le32_pos(s, 20) <= buf_len) &&
   (le32_pos(s, 24) >= 0) &&
   (le32_pos(s, 24) <= (buf_len - le32_pos(s, 20)))) ? 1 : 0;

fn check_hdr_fields(s:ints, buf_len:int) -> int =
  ((le16(s, 16) >= 64) &&
   (le16(s, 16) <= buf_len) &&
   (in_range(le16(s, 18), 1, 99) == 1) &&
   ((64 + (walk_count(le16(s, 18)) * 12)) <= le16(s, 16)) &&
   (check_data_bounds(s, le16(s, 16), buf_len) == 1)) ? 1 : 0;

fn check_hdr(s:ints, buf_len:int) -> int =
  ((buf_len >= 64) &&
   (buf_len <= 4096) &&
   (check_magic(s) == 1) &&
   (check_hdr_fields(s, buf_len) == 1)) ? 1 : 0;

// Track descriptor validation at offset pos
fn check_track_desc(s:ints, pos:int, prev_tr:int) -> int =
  ((in_range(b_at(s, pos), 1, 99) == 1) &&
   (b_at(s, pos) > prev_tr) &&
   (in_range(b_at(s, pos + 1), 0, 2) == 1) &&
   (sector_size_ok(le16(s, pos + 2)) == 1) &&
   (le32_hi_ok(s, pos + 4) == 1) &&
   (le32_hi_ok(s, pos + 8) == 1) &&
   (le32_pos(s, pos + 4) <= le32_pos(s, pos + 8))) ? 1 : 0;

fn __l_set_w(s:ints, ok:int, prev:int, wcnt:int, idx:int) -> ints =
  ints_set(ints_set(ints_set(ints_set(s, 7900, ok), 7901, prev), 7902, wcnt), 7903, idx);

fn __l_fail_w(s:ints) -> ints = ints_set(s, 7900, 0);

fn __l_step_eval(s:ints, ok:int, prev:int, wcnt:int, idx:int) -> ints =
  (ok == 0) ? s :
  (idx >= wcnt) ? s :
  (check_track_desc(s, 64 + (idx * 12), prev) == 1)
    ? __l_set_w(s, 1, b_at(s, 64 + (idx * 12)), wcnt, idx + 1)
    : __l_fail_w(s);

fn __l_step(s:ints) -> ints =
  __l_step_eval(s, ints_get(s, 7900, 0), ints_get(s, 7901, 0), ints_get(s, 7902, 0), ints_get(s, 7903, 0));

fn __l_step4(s:ints) -> ints =
  __l_step(__l_step(__l_step(__l_step(s))));

fn __l_walk16(s:ints) -> ints =
  __l_step4(__l_step4(__l_step4(__l_step4(s))));

fn __l_init_w(s:ints) -> ints =
  __l_set_w(s, 1, 0, walk_count(le16(s, 18)), 0);

fn __l_validate_c2d_state(s:ints, buf_len:int) -> ints =
  (check_hdr(s, buf_len) == 1)
    ? __l_walk16(__l_init_w(s))
    : __l_set_w(s, 0, 0, 0, 0);

// Summary recording helpers (strict single-use linear threading)
fn __l_rec_pass(s:ints, id:int, tot:int, pas:int, fai:int) -> ints =
  ints_set(
    ints_set(
      ints_set(
        ints_set(
          ints_set(
            ints_set(s, 8000 + id, 1),
            7937, tot + 1),
          7938, pas + 1),
        7939, fai),
      7940, id),
    7941, 1);

fn __l_rec_fail(s:ints, id:int, tot:int, pas:int, fai:int) -> ints =
  ints_set(
    ints_set(
      ints_set(
        ints_set(
          ints_set(
            ints_set(s, 8000 + id, 0),
            7937, tot + 1),
          7938, pas),
        7939, fai + 1),
      7940, id),
    7941, 0);

fn __l_record_res(s:ints, id:int, ok:int) -> ints =
  (ok == 1)
    ? __l_rec_pass(s, id, ints_get(s, 7937, 0), ints_get(s, 7938, 0), ints_get(s, 7939, 0))
    : __l_rec_fail(s, id, ints_get(s, 7937, 0), ints_get(s, 7938, 0), ints_get(s, 7939, 0));

fn __l_run_after(s:ints, id:int, want:int) -> ints =
  __l_record_res(s, id, (ints_get(s, 7900, 0) == want) ? 1 : 0);

fn __l_run_one(s:ints, id:int, buf_len:int, want:int) -> ints =
  __l_run_after(__l_validate_c2d_state(s, buf_len), id, want);

// Byte writers
fn __l_put_u16(s:ints, off:int, v:int) -> ints =
  ints_set(ints_set(s, off, v % 256), off + 1, (v / 256) % 256);

fn __l_put_u32(s:ints, off:int, v:int) -> ints =
  ints_set(
    ints_set(
      ints_set(
        ints_set(s, off, v % 256),
        off + 1, (v / 256) % 256),
      off + 2, (v / 65536) % 256),
    off + 3, (v / 16777216) % 256);

fn __l_clr8(s:ints, off:int) -> ints =
  ints_set(ints_set(ints_set(ints_set(
    ints_set(ints_set(ints_set(ints_set(s, off, 0), off+1, 0), off+2, 0), off+3, 0),
    off+4, 0), off+5, 0), off+6, 0), off+7, 0);

fn __l_clr32(s:ints, off:int) -> ints =
  __l_clr8(__l_clr8(__l_clr8(__l_clr8(s, off), off+8), off+16), off+24);

fn __l_clr128(s:ints, off:int) -> ints =
  __l_clr32(__l_clr32(__l_clr32(__l_clr32(s, off), off+32), off+64), off+96);

fn __l_put_adaptec_a(s:ints) -> ints =
  ints_set(ints_set(ints_set(ints_set(
    ints_set(ints_set(ints_set(ints_set(s, 0, 65), 1, 100), 2, 97), 3, 112),
    4, 116), 5, 101), 6, 99), 7, 32);

fn __l_put_adaptec_b(s:ints) -> ints =
  ints_set(ints_set(ints_set(ints_set(
    ints_set(ints_set(ints_set(ints_set(s, 8, 67), 9, 101), 10, 81), 11, 117),
    12, 97), 13, 100), 14, 114), 15, 97);

fn __l_put_cequad_a(s:ints) -> ints =
  ints_set(ints_set(ints_set(ints_set(
    ints_set(ints_set(ints_set(ints_set(s, 0, 67), 1, 101), 2, 81), 3, 117),
    4, 97), 5, 100), 6, 114), 7, 97);

fn __l_put_cequad_b(s:ints) -> ints =
  ints_set(ints_set(ints_set(ints_set(
    ints_set(ints_set(ints_set(ints_set(s, 8, 116), 9, 32), 10, 87), 11, 105),
    12, 110), 13, 79), 14, 110), 15, 67);

fn put_track(s:ints, pos:int, tr:int, mode:int, ss:int, lba0:int, lba1:int) -> ints =
  __l_put_u32(
    __l_put_u32(
      __l_put_u16(
        ints_set(ints_set(s, pos, tr), pos + 1, mode),
        pos + 2, ss),
      pos + 4, lba0),
    pos + 8, lba1);

fn __l_hdr_fields(s:ints, hdr_size:int, ntr:int, doff:int, dlen:int) -> ints =
  __l_put_u32(__l_put_u32(__l_put_u16(__l_put_u16(s, 16, hdr_size), 18, ntr), 20, doff), 24, dlen);

// Valid 1-track Adaptec header (hdr_size=76, doff=76, dlen=24, buf_len=100)
fn seed_valid(s:ints) -> ints =
  put_track(
    __l_hdr_fields(__l_put_adaptec_b(__l_put_adaptec_a(__l_clr128(s, 0))), 76, 1, 76, 24),
    64, 1, 1, 2048, 0, 100);

// Valid 1-track CeQuadrat header
fn seed_cequad(s:ints) -> ints =
  put_track(
    __l_hdr_fields(__l_put_cequad_b(__l_put_cequad_a(__l_clr128(s, 0))), 76, 1, 76, 24),
    64, 1, 0, 2352, 0, 50);

// Valid 2-track header (hdr_size=88, doff=88, dlen=12, buf_len=100)
fn __l_two_base(s:ints) -> ints =
  __l_hdr_fields(__l_put_adaptec_b(__l_put_adaptec_a(__l_clr128(s, 0))), 88, 2, 88, 12);
fn __l_two_t1(s:ints) -> ints = put_track(__l_two_base(s), 64, 1, 1, 2048, 0, 10);
fn seed_two(s:ints) -> ints = put_track(__l_two_t1(s), 76, 2, 2, 2336, 11, 20);

// Valid 3-track header (hdr_size=100, doff=100, dlen=0, buf_len=100)
fn __l_three_base(s:ints) -> ints =
  __l_hdr_fields(__l_put_adaptec_b(__l_put_adaptec_a(__l_clr128(s, 0))), 100, 3, 100, 0);
fn __l_three_t1(s:ints) -> ints = put_track(__l_three_base(s), 64, 1, 0, 2352, 0, 5);
fn __l_three_t2(s:ints) -> ints = put_track(__l_three_t1(s), 76, 5, 1, 2048, 6, 12);
fn seed_three(s:ints) -> ints = put_track(__l_three_t2(s), 88, 99, 2, 2336, 13, 13);

// Batch 1: valid signatures, header sizes & multi-track tables (tests 0..11)
fn t00(s:ints) -> ints = __l_run_one(seed_valid(s), 0, 100, 1);
fn t01(s:ints) -> ints = __l_run_one(seed_cequad(s), 1, 100, 1);
fn t02(s:ints) -> ints = __l_run_one(seed_two(s), 2, 100, 1);
fn t03(s:ints) -> ints = __l_run_one(seed_three(s), 3, 100, 1);
fn t04(s:ints) -> ints = __l_run_one(__l_put_u32(seed_valid(s), 24, 0), 4, 76, 1);
fn t05(s:ints) -> ints = __l_run_one(__l_put_u16(seed_valid(s), 66, 2336), 5, 100, 1);
fn t06(s:ints) -> ints = __l_run_one(__l_put_u16(seed_valid(s), 66, 2352), 6, 100, 1);
fn t07(s:ints) -> ints = __l_run_one(ints_set(seed_valid(s), 65, 0), 7, 100, 1);
fn t08(s:ints) -> ints = __l_run_one(ints_set(seed_valid(s), 65, 2), 8, 100, 1);
fn t09(s:ints) -> ints = __l_run_one(ints_set(seed_valid(s), 64, 99), 9, 100, 1);
fn t10(s:ints) -> ints = __l_run_one(__l_put_u32(seed_valid(s), 72, 0), 10, 100, 1);
fn t11(s:ints) -> ints = __l_run_one(__l_put_u32(__l_put_u32(seed_valid(s), 20, 80), 24, 20), 11, 100, 1);

// Batch 2: magic signature & buffer/header length guards (tests 12..23)
fn t12(s:ints) -> ints = __l_run_one(seed_valid(s), 12, 63, 0);
fn t13(s:ints) -> ints = __l_run_one(seed_valid(s), 13, 0, 0);
fn t14(s:ints) -> ints = __l_run_one(seed_valid(s), 14, 4097, 0);
fn t15(s:ints) -> ints = __l_run_one(ints_set(seed_valid(s), 0, 66), 15, 100, 0);
fn t16(s:ints) -> ints = __l_run_one(ints_set(seed_valid(s), 7, 33), 16, 100, 0);
fn t17(s:ints) -> ints = __l_run_one(ints_set(seed_valid(s), 15, 98), 17, 100, 0);
fn t18(s:ints) -> ints = __l_run_one(ints_set(seed_cequad(s), 0, 68), 18, 100, 0);
fn t19(s:ints) -> ints = __l_run_one(ints_set(seed_cequad(s), 15, 68), 19, 100, 0);
fn t20(s:ints) -> ints = __l_run_one(__l_put_u16(seed_valid(s), 16, 63), 20, 100, 0);
fn t21(s:ints) -> ints = __l_run_one(__l_put_u16(seed_valid(s), 16, 101), 21, 100, 0);
fn t22(s:ints) -> ints = __l_run_one(__l_put_u16(seed_valid(s), 16, 75), 22, 100, 0);
fn t23(s:ints) -> ints = __l_run_one(seed_valid(s), 23, 75, 0);

// Batch 3: num_tracks, data_offset & data_len overflow guards (tests 24..35)
fn t24(s:ints) -> ints = __l_run_one(__l_put_u16(seed_valid(s), 18, 0), 24, 100, 0);
fn t25(s:ints) -> ints = __l_run_one(__l_put_u16(seed_valid(s), 18, 100), 25, 100, 0);
fn t26(s:ints) -> ints = __l_run_one(__l_put_u16(seed_valid(s), 18, 2), 26, 100, 0);
fn t27(s:ints) -> ints = __l_run_one(__l_put_u16(seed_valid(s), 18, 16), 27, 100, 0);
fn t28(s:ints) -> ints = __l_run_one(__l_put_u32(seed_valid(s), 20, 75), 28, 100, 0);
fn t29(s:ints) -> ints = __l_run_one(__l_put_u32(seed_valid(s), 20, 101), 29, 100, 0);
fn t30(s:ints) -> ints = __l_run_one(ints_set(seed_valid(s), 23, 128), 30, 100, 0);
fn t31(s:ints) -> ints = __l_run_one(__l_put_u32(seed_valid(s), 24, 25), 31, 100, 0);
fn t32(s:ints) -> ints = __l_run_one(ints_set(seed_valid(s), 27, 128), 32, 100, 0);
fn t33(s:ints) -> ints = __l_run_one(__l_put_u32(seed_valid(s), 24, 1000), 33, 100, 0);
fn t34(s:ints) -> ints = __l_run_one(ints_set(seed_valid(s), 2, 128), 34, 100, 0);
fn t35(s:ints) -> ints = __l_run_one(ints_set(seed_valid(s), 17, 128), 35, 100, 0);

// Batch 4: track descriptor guards (monotonicity, sector size, mode, LBA, bit-31) (tests 36..47)
fn t36(s:ints) -> ints = __l_run_one(ints_set(seed_valid(s), 64, 0), 36, 100, 0);
fn t37(s:ints) -> ints = __l_run_one(ints_set(seed_valid(s), 64, 100), 37, 100, 0);
fn t38(s:ints) -> ints = __l_run_one(ints_set(seed_two(s), 76, 1), 38, 100, 0);
fn t39(s:ints) -> ints = __l_run_one(ints_set(seed_three(s), 88, 5), 39, 100, 0);
fn t40(s:ints) -> ints = __l_run_one(ints_set(seed_three(s), 88, 4), 40, 100, 0);
fn t41(s:ints) -> ints = __l_run_one(ints_set(seed_valid(s), 65, 3), 41, 100, 0);
fn t42(s:ints) -> ints = __l_run_one(__l_put_u16(seed_valid(s), 66, 2047), 42, 100, 0);
fn t43(s:ints) -> ints = __l_run_one(__l_put_u16(seed_valid(s), 66, 512), 43, 100, 0);
fn t44(s:ints) -> ints = __l_run_one(__l_put_u16(seed_two(s), 78, 4096), 44, 100, 0);
fn t45(s:ints) -> ints = __l_run_one(__l_put_u32(seed_valid(s), 68, 101), 45, 100, 0);
fn t46(s:ints) -> ints = __l_run_one(ints_set(seed_valid(s), 71, 128), 46, 100, 0);
fn t47(s:ints) -> ints = __l_run_one(ints_set(seed_valid(s), 75, 128), 47, 100, 0);

fn run_b1(s:ints) -> ints = t11(t10(t09(t08(t07(t06(t05(t04(t03(t02(t01(t00(s))))))))))));
fn run_b2(s:ints) -> ints = t23(t22(t21(t20(t19(t18(t17(t16(t15(t14(t13(t12(s))))))))))));
fn run_b3(s:ints) -> ints = t35(t34(t33(t32(t31(t30(t29(t28(t27(t26(t25(t24(s))))))))))));
fn run_b4(s:ints) -> ints = t47(t46(t45(t44(t43(t42(t41(t40(t39(t38(t37(t36(s))))))))))));

// Summary tag: magic_tag = 0x43324421 ("C2D!" = 1127367713), all_ok = 1
fn finalize_summary(s:ints) -> ints =
  ints_set(ints_set(ints_set(s, 7936, 0), 7942, 1127367713), 7943, (ints_get(s, 7939, 0) == 0) ? 1 : 0);

fn init_summary(s:ints) -> ints =
  ints_set(ints_set(ints_set(ints_set(s, 7936, 0), 7937, 0), 7938, 0), 7939, 0);

fn main(s:ints) -> ints =
  finalize_summary(run_b4(run_b3(run_b2(run_b1(init_summary(s))))));
