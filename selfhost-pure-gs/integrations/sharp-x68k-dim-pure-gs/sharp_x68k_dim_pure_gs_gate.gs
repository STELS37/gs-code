// Sharp X68000 (.dim) 256-byte DIFC Disk Image Header & Track Bitmap Validator
// Pure-GS Zero-Libc ELF64. Strict linear s:ints, no recursion, no nested iterate, no bit-31 shifts.
// ABI: --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
//
// Header layout (256 bytes, 0x00..0xFF; buf_len >= 256):
//   0x00        media_byte in {0x00 (2HD), 0x01 (2HS), 0x02 (2HC), 0x03 (2HDE), 0x09 (2HQ), 0x11 (N88-BASIC)}
//   0x01..0xAA  170-byte track_bitmap (each byte in {0, 1})
//   0xAB..0xB5  exact 11-byte ASCII magic "DIFC HEADER"
//               (68,73,70,67,32,72,69,65,68,69,82)
//   0xB6..0xFF  74 zeroed reserved/padding bytes
//   Bounds:     track_size in 1..65536; 256 + popcount(track_bitmap) * track_size <= buf_len
//
// Memory layout in s:ints (8192 ints):
//   [0..511]     working 256-byte DIM header buffer
//   [7900..7902] bitmap scan scratch (ok, idx, popcount)
//   [7910..7911] reserved-tail scan scratch (ok, idx)
//   [7936..7943] summary tuple: (0, total, passed, failed, last_id, last_ok, magic_tag, all_ok)
//   [8000..8063] per-test result slots (1=PASS, 0=FAIL)

fn b_at(s:ints, off:int) -> int = ints_get(s, off, 0);

fn in_range(v:int, lo:int, hi:int) -> int =
  ((v >= lo) && (v <= hi)) ? 1 : 0;

fn media_ok(m:int) -> int =
  ((m == 0) || (m == 1) || (m == 2) || (m == 3) || (m == 9) || (m == 17)) ? 1 : 0;

fn difc_magic_ok(s:ints) -> int =
  ((b_at(s, 171) == 68) &&
   (b_at(s, 172) == 73) &&
   (b_at(s, 173) == 70) &&
   (b_at(s, 174) == 67) &&
   (b_at(s, 175) == 32) &&
   (b_at(s, 176) == 72) &&
   (b_at(s, 177) == 69) &&
   (b_at(s, 178) == 65) &&
   (b_at(s, 179) == 68) &&
   (b_at(s, 180) == 69) &&
   (b_at(s, 181) == 82)) ? 1 : 0;

// Flat bounded bitmap scanner over [1..170] (170 bytes, max 256 steps)
fn __l_bm_set(s:ints, ok:int, idx:int, pop:int) -> ints =
  ints_set(ints_set(ints_set(s, 7900, ok), 7901, idx), 7902, pop);

fn __l_bm_step_eval(s:ints, ok:int, idx:int, pop:int) -> ints =
  ((ok == 0) || (idx > 170)) ? s :
  ((b_at(s, idx) == 0) ? __l_bm_set(s, 1, idx + 1, pop) :
   ((b_at(s, idx) == 1) ? __l_bm_set(s, 1, idx + 1, pop + 1) :
    __l_bm_set(s, 0, idx + 1, pop)));

fn __l_bm_step(s:ints) -> ints =
  __l_bm_step_eval(s, ints_get(s, 7900, 0), ints_get(s, 7901, 0), ints_get(s, 7902, 0));

fn __l_bm4(s:ints) -> ints = __l_bm_step(__l_bm_step(__l_bm_step(__l_bm_step(s))));
fn __l_bm16(s:ints) -> ints = __l_bm4(__l_bm4(__l_bm4(__l_bm4(s))));
fn __l_bm64(s:ints) -> ints = __l_bm16(__l_bm16(__l_bm16(__l_bm16(s))));
fn __l_bm192(s:ints) -> ints = __l_bm64(__l_bm64(__l_bm64(s)));

// Flat bounded reserved-tail scanner over [182..255] (74 bytes, max 80 steps)
fn __l_rt_set(s:ints, ok:int, idx:int) -> ints =
  ints_set(ints_set(s, 7910, ok), 7911, idx);

fn __l_rt_step_eval(s:ints, ok:int, idx:int) -> ints =
  ((ok == 0) || (idx > 255)) ? s :
  __l_rt_set(s, (b_at(s, idx) == 0) ? 1 : 0, idx + 1);

fn __l_rt_step(s:ints) -> ints =
  __l_rt_step_eval(s, ints_get(s, 7910, 0), ints_get(s, 7911, 0));

fn __l_rt4(s:ints) -> ints = __l_rt_step(__l_rt_step(__l_rt_step(__l_rt_step(s))));
fn __l_rt16(s:ints) -> ints = __l_rt4(__l_rt4(__l_rt4(__l_rt4(s))));
fn __l_rt80(s:ints) -> ints = __l_rt16(__l_rt16(__l_rt16(__l_rt16(__l_rt16(s)))));

fn __l_scan_all(s:ints) -> ints =
  __l_rt80(__l_rt_set(__l_bm192(__l_bm_set(s, 1, 1, 0)), 1, 182));

fn check_after_scan(s:ints, buf_len:int, track_size:int) -> int =
  ((buf_len >= 256) &&
   (in_range(track_size, 1, 65536) == 1) &&
   (media_ok(b_at(s, 0)) == 1) &&
   (difc_magic_ok(s) == 1) &&
   (ints_get(s, 7900, 0) == 1) &&
   (ints_get(s, 7910, 0) == 1) &&
   ((256 + (ints_get(s, 7902, 0) * track_size)) <= buf_len)) ? 1 : 0;

// Clear [0..255] header window
fn __l_z1(s:ints, off:int) -> ints = ints_set(s, off, 0);
fn __l_z4(s:ints, off:int) -> ints = __l_z1(__l_z1(__l_z1(__l_z1(s, off), off + 1), off + 2), off + 3);
fn __l_z16(s:ints, off:int) -> ints = __l_z4(__l_z4(__l_z4(__l_z4(s, off), off + 4), off + 8), off + 12);
fn __l_z64(s:ints, off:int) -> ints = __l_z16(__l_z16(__l_z16(__l_z16(s, off), off + 16), off + 32), off + 48);
fn __l_clr256(s:ints) -> ints = __l_z64(__l_z64(__l_z64(__l_z64(s, 0), 64), 128), 192);

// Fill track_bitmap [1..170] with 1
fn __l_o1(s:ints, off:int) -> ints = ints_set(s, off, 1);
fn __l_o4(s:ints, off:int) -> ints = __l_o1(__l_o1(__l_o1(__l_o1(s, off), off + 1), off + 2), off + 3);
fn __l_o16(s:ints, off:int) -> ints = __l_o4(__l_o4(__l_o4(__l_o4(s, off), off + 4), off + 8), off + 12);
fn __l_o64(s:ints, off:int) -> ints = __l_o16(__l_o16(__l_o16(__l_o16(s, off), off + 16), off + 32), off + 48);
fn __l_fill170(s:ints) -> ints =
  __l_o1(__l_o1(__l_o4(__l_o4(__l_o4(__l_o4(__l_o4(__l_o4(__l_o4(__l_o4(__l_o4(__l_o4(
  __l_o64(__l_o64(s, 1), 65),
  129), 133), 137), 141), 145), 149), 153), 157), 161), 165), 169), 170);

// Seed "DIFC HEADER" at 171..181
fn __l_seed_magic(s:ints) -> ints =
  ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(
  ints_set(ints_set(ints_set(ints_set(ints_set(
    s, 171, 68), 172, 73), 173, 70), 174, 67), 175, 32),
    176, 72), 177, 69), 178, 65), 179, 68), 180, 69), 181, 82);

// Base valid empty DIM (media=0x00, popcount=0, "DIFC HEADER", tail=0)
fn seed_dim0(s:ints) -> ints =
  __l_seed_magic(__l_clr256(s));

// Valid DIM with 1 track present (byte 1 = 1)
fn seed_dim1(s:ints) -> ints =
  ints_set(seed_dim0(s), 1, 1);

// Valid DIM with 2 tracks present
fn seed_dim2(s:ints) -> ints =
  ints_set(seed_dim1(s), 2, 1);

// Valid DIM with 170 tracks present
fn seed_dim170(s:ints) -> ints =
  __l_seed_magic(__l_fill170(__l_clr256(s)));

// Record test result in summary tuple & slot [8000+id]
fn __l_rec(s:ints, id:int, ok:int) -> ints =
  ints_set(
    ints_set(
      ints_set(
        ints_set(
          ints_set(
            ints_set(s, 7937, ints_get(s, 7937, 0) + 1),
            7938, ints_get(s, 7938, 0) + ok),
          7939, ints_get(s, 7939, 0) + (1 - ok)),
        7940, id),
      7941, ok),
    8000 + id, ok);

fn __l_run_after(s:ints, id:int, buf_len:int, track_size:int, expect:int) -> ints =
  __l_rec(s, id, (check_after_scan(s, buf_len, track_size) == expect) ? 1 : 0);

fn __l_run_one(s:ints, id:int, buf_len:int, track_size:int, expect:int) -> ints =
  __l_run_after(__l_scan_all(s), id, buf_len, track_size, expect);

// Batch 1: Valid headers (tests 0..9) + length/track_size guards (tests 10..11)
fn t00(s:ints) -> ints = __l_run_one(seed_dim0(s), 0, 256, 8192, 1);
fn t01(s:ints) -> ints = __l_run_one(ints_set(seed_dim0(s), 0, 1), 1, 256, 9216, 1);
fn t02(s:ints) -> ints = __l_run_one(ints_set(seed_dim0(s), 0, 2), 2, 256, 7680, 1);
fn t03(s:ints) -> ints = __l_run_one(ints_set(seed_dim0(s), 0, 3), 3, 256, 9216, 1);
fn t04(s:ints) -> ints = __l_run_one(ints_set(seed_dim0(s), 0, 9), 4, 256, 9216, 1);
fn t05(s:ints) -> ints = __l_run_one(ints_set(seed_dim0(s), 0, 17), 5, 256, 4096, 1);
fn t06(s:ints) -> ints = __l_run_one(seed_dim1(s), 6, 8448, 8192, 1);
fn t07(s:ints) -> ints = __l_run_one(seed_dim2(s), 7, 16640, 8192, 1);
fn t08(s:ints) -> ints = __l_run_one(seed_dim170(s), 8, 1392896, 8192, 1);
fn t09(s:ints) -> ints = __l_run_one(seed_dim1(s), 9, 65792, 65536, 1);
fn t10(s:ints) -> ints = __l_run_one(seed_dim0(s), 10, 0, 8192, 0);
fn t11(s:ints) -> ints = __l_run_one(seed_dim0(s), 11, 255, 8192, 0);

// Batch 2: track_size, media_byte, non-boolean bitmap bytes (tests 12..23)
fn t12(s:ints) -> ints = __l_run_one(seed_dim0(s), 12, 256, 0, 0);
fn t13(s:ints) -> ints = __l_run_one(seed_dim0(s), 13, 256, 65537, 0);
fn t14(s:ints) -> ints = __l_run_one(ints_set(seed_dim0(s), 0, 4), 14, 256, 8192, 0);
fn t15(s:ints) -> ints = __l_run_one(ints_set(seed_dim0(s), 0, 8), 15, 256, 8192, 0);
fn t16(s:ints) -> ints = __l_run_one(ints_set(seed_dim0(s), 0, 10), 16, 256, 8192, 0);
fn t17(s:ints) -> ints = __l_run_one(ints_set(seed_dim0(s), 0, 16), 17, 256, 8192, 0);
fn t18(s:ints) -> ints = __l_run_one(ints_set(seed_dim0(s), 0, 18), 18, 256, 8192, 0);
fn t19(s:ints) -> ints = __l_run_one(ints_set(seed_dim0(s), 0, 255), 19, 256, 8192, 0);
fn t20(s:ints) -> ints = __l_run_one(ints_set(seed_dim0(s), 1, 2), 20, 256, 8192, 0);
fn t21(s:ints) -> ints = __l_run_one(ints_set(seed_dim0(s), 85, 2), 21, 256, 8192, 0);
fn t22(s:ints) -> ints = __l_run_one(ints_set(seed_dim0(s), 170, 128), 22, 256, 8192, 0);
fn t23(s:ints) -> ints = __l_run_one(ints_set(seed_dim0(s), 16, 255), 23, 256, 8192, 0);

// Batch 3: bitmap byte & all 11 "DIFC HEADER" magic bytes (tests 24..35)
fn t24(s:ints) -> ints = __l_run_one(ints_set(seed_dim0(s), 169, 3), 24, 256, 8192, 0);
fn t25(s:ints) -> ints = __l_run_one(ints_set(seed_dim0(s), 171, 88), 25, 256, 8192, 0);
fn t26(s:ints) -> ints = __l_run_one(ints_set(seed_dim0(s), 172, 88), 26, 256, 8192, 0);
fn t27(s:ints) -> ints = __l_run_one(ints_set(seed_dim0(s), 173, 88), 27, 256, 8192, 0);
fn t28(s:ints) -> ints = __l_run_one(ints_set(seed_dim0(s), 174, 88), 28, 256, 8192, 0);
fn t29(s:ints) -> ints = __l_run_one(ints_set(seed_dim0(s), 175, 88), 29, 256, 8192, 0);
fn t30(s:ints) -> ints = __l_run_one(ints_set(seed_dim0(s), 176, 88), 30, 256, 8192, 0);
fn t31(s:ints) -> ints = __l_run_one(ints_set(seed_dim0(s), 177, 88), 31, 256, 8192, 0);
fn t32(s:ints) -> ints = __l_run_one(ints_set(seed_dim0(s), 178, 88), 32, 256, 8192, 0);
fn t33(s:ints) -> ints = __l_run_one(ints_set(seed_dim0(s), 179, 88), 33, 256, 8192, 0);
fn t34(s:ints) -> ints = __l_run_one(ints_set(seed_dim0(s), 180, 88), 34, 256, 8192, 0);
fn t35(s:ints) -> ints = __l_run_one(ints_set(seed_dim0(s), 181, 88), 35, 256, 8192, 0);

// Batch 4: reserved tail & OOB payload bounds (tests 36..47)
fn t36(s:ints) -> ints = __l_run_one(ints_set(seed_dim0(s), 182, 1), 36, 256, 8192, 0);
fn t37(s:ints) -> ints = __l_run_one(ints_set(seed_dim0(s), 183, 1), 37, 256, 8192, 0);
fn t38(s:ints) -> ints = __l_run_one(ints_set(seed_dim0(s), 200, 1), 38, 256, 8192, 0);
fn t39(s:ints) -> ints = __l_run_one(ints_set(seed_dim0(s), 220, 128), 39, 256, 8192, 0);
fn t40(s:ints) -> ints = __l_run_one(ints_set(seed_dim0(s), 254, 1), 40, 256, 8192, 0);
fn t41(s:ints) -> ints = __l_run_one(ints_set(seed_dim0(s), 255, 255), 41, 256, 8192, 0);
fn t42(s:ints) -> ints = __l_run_one(seed_dim1(s), 42, 8447, 8192, 0);
fn t43(s:ints) -> ints = __l_run_one(seed_dim2(s), 43, 16639, 8192, 0);
fn t44(s:ints) -> ints = __l_run_one(seed_dim170(s), 44, 1392895, 8192, 0);
fn t45(s:ints) -> ints = __l_run_one(seed_dim1(s), 45, 256, 8192, 0);
fn t46(s:ints) -> ints = __l_run_one(seed_dim1(s), 46, 65791, 65536, 0);
fn t47(s:ints) -> ints = __l_run_one(seed_dim2(s), 47, 8448, 8192, 0);

fn run_b1(s:ints) -> ints = t11(t10(t09(t08(t07(t06(t05(t04(t03(t02(t01(t00(s))))))))))));
fn run_b2(s:ints) -> ints = t23(t22(t21(t20(t19(t18(t17(t16(t15(t14(t13(t12(s))))))))))));
fn run_b3(s:ints) -> ints = t35(t34(t33(t32(t31(t30(t29(t28(t27(t26(t25(t24(s))))))))))));
fn run_b4(s:ints) -> ints = t47(t46(t45(t44(t43(t42(t41(t40(t39(t38(t37(t36(s))))))))))));

// Summary tag: magic_tag = 0x44494621 ("DIF!" = 1145652769), all_ok = 1
fn finalize_summary(s:ints) -> ints =
  ints_set(ints_set(ints_set(s, 7936, 0), 7942, 1145652769), 7943, (ints_get(s, 7939, 0) == 0) ? 1 : 0);

fn init_summary(s:ints) -> ints =
  ints_set(ints_set(ints_set(ints_set(s, 7936, 0), 7937, 0), 7938, 0), 7939, 0);

fn main(s:ints) -> ints =
  finalize_summary(run_b4(run_b3(run_b2(run_b1(init_summary(s))))));
