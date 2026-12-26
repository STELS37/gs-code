// Commodore 128 (.d71) Double-Sided 1571 Floppy Image BAM Header & Geometry Verifier
// Pure-GS Zero-Libc ELF64. Strict linear s:ints, no recursion, no nested iterate, no bit-31 shifts.
// ABI: --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
//
// Full-image size check:
//   file_size == 0      -> compact BAM-only slice mode (256 bytes, sector 18/0)
//   file_size == 349696 -> standard 70-track double-sided .d71 (1366 * 256)
//   file_size == 351062 -> .d71 with 1366 error bytes (349696 + 1366)
//
// BAM sector 18/0 layout (256 bytes):
//   0x00 (0):        next_track        == 18
//   0x01 (1):        next_sector       == 1
//   0x02 (2):        dos_version       == 0x41 ('A' = 65)
//   0x03 (3):        double_sided_flag == 0x80 (128)
//   0x04..0x8F:      35 BAM entries (tracks 1..35, 4B each: free_count, bm0, bm1, bm2)
//                    0 <= free_count <= max_sectors_for_track(t)
//   0x90..0x9F:      16-byte disk name (printable ASCII 32..126 or 0xA0 pad)
//   0xA2..0xA3:      2-byte disk ID    (printable ASCII 32..126 or 0xA0)
//   0xA5..0xA6:      DOS type          == "2A" (50, 65)
//   0xDD..0xFF:      35 free-count bytes for tracks 36..70 (side 1, <= max_sectors_for_track(t))
//
// Memory layout in s:ints (8192 ints):
//   [0..255]     BAM sector 18/0 buffer
//   [7900..7902] walker scratch (ok, track_idx, unused)
//   [7936..7943] summary tuple: (0, total, passed, failed, last_id, last_ok, magic_tag, all_ok)
//   [8000..8063] per-test result slots (1=PASS, 0=FAIL)

fn b_at(s:ints, off:int) -> int = ints_get(s, off, 0);

fn in_range(v:int, lo:int, hi:int) -> int =
  ((v >= lo) && (v <= hi)) ? 1 : 0;

fn max_sec(tr:int) -> int =
  (tr <= 17) ? 21 :
  (tr <= 24) ? 19 :
  (tr <= 30) ? 18 :
  17;

fn file_size_ok(fsz:int) -> int =
  ((fsz == 0) || (fsz == 349696) || (fsz == 351062)) ? 1 : 0;

fn petscii_ok(b:int) -> int =
  (((b >= 32) && (b <= 126)) || (b == 160)) ? 1 : 0;

fn name_ok_4(s:ints, off:int) -> int =
  ((petscii_ok(b_at(s, off)) == 1) &&
   (petscii_ok(b_at(s, off + 1)) == 1) &&
   (petscii_ok(b_at(s, off + 2)) == 1) &&
   (petscii_ok(b_at(s, off + 3)) == 1)) ? 1 : 0;

fn disk_name_ok(s:ints) -> int =
  ((name_ok_4(s, 144) == 1) &&
   (name_ok_4(s, 148) == 1) &&
   (name_ok_4(s, 152) == 1) &&
   (name_ok_4(s, 156) == 1)) ? 1 : 0;

fn disk_id_ok(s:ints) -> int =
  ((petscii_ok(b_at(s, 162)) == 1) &&
   (petscii_ok(b_at(s, 163)) == 1)) ? 1 : 0;

fn check_bam_hdr(s:ints, buf_len:int, fsz:int) -> int =
  ((buf_len == 256) &&
   (file_size_ok(fsz) == 1) &&
   (b_at(s, 0) == 18) &&
   (b_at(s, 1) == 1) &&
   (b_at(s, 2) == 65) &&
   (b_at(s, 3) == 128) &&
   (disk_name_ok(s) == 1) &&
   (disk_id_ok(s) == 1) &&
   (b_at(s, 165) == 50) &&
   (b_at(s, 166) == 65)) ? 1 : 0;

fn byte_ok(b:int) -> int = in_range(b, 0, 255);

// Check one track pair (side 0 entry at 4 + (tr-1)*4, side 1 free count at 221 + (tr-1))
fn check_track(s:ints, tr:int) -> int =
  ((in_range(b_at(s, 4 + ((tr - 1) * 4)), 0, max_sec(tr)) == 1) &&
   (byte_ok(b_at(s, 5 + ((tr - 1) * 4))) == 1) &&
   (byte_ok(b_at(s, 6 + ((tr - 1) * 4))) == 1) &&
   (byte_ok(b_at(s, 7 + ((tr - 1) * 4))) == 1) &&
   (in_range(b_at(s, 221 + (tr - 1)), 0, max_sec(tr)) == 1)) ? 1 : 0;

// Flat bounded walk across all 35 track pairs (1..35)
fn __l_set_w(s:ints, ok:int, tr:int) -> ints =
  ints_set(ints_set(s, 7900, ok), 7901, tr);

fn __l_fail_w(s:ints) -> ints = ints_set(s, 7900, 0);

fn __l_step_eval(s:ints, ok:int, tr:int) -> ints =
  (ok == 0) ? s :
  (tr > 35) ? s :
  (check_track(s, tr) == 1)
    ? __l_set_w(s, 1, tr + 1)
    : __l_fail_w(s);

fn __l_step(s:ints) -> ints =
  __l_step_eval(s, ints_get(s, 7900, 0), ints_get(s, 7901, 0));

fn __l_step4(s:ints) -> ints =
  __l_step(__l_step(__l_step(__l_step(s))));

fn __l_step16(s:ints) -> ints =
  __l_step4(__l_step4(__l_step4(__l_step4(s))));

fn __l_walk36(s:ints) -> ints =
  __l_step4(__l_step16(__l_step16(s)));

fn __l_validate_d71(s:ints, buf_len:int, fsz:int) -> ints =
  (check_bam_hdr(s, buf_len, fsz) == 1)
    ? __l_walk36(__l_set_w(s, 1, 1))
    : __l_set_w(s, 0, 0);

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

fn __l_run_one(s:ints, id:int, buf_len:int, fsz:int, want:int) -> ints =
  __l_run_after(__l_validate_d71(s, buf_len, fsz), id, want);

// Seed helpers (minimal flat writes)
fn __l_clr8(s:ints, off:int) -> ints =
  ints_set(ints_set(ints_set(ints_set(
    ints_set(ints_set(ints_set(ints_set(s, off, 0), off+1, 0), off+2, 0), off+3, 0),
    off+4, 0), off+5, 0), off+6, 0), off+7, 0);

fn __l_clr32(s:ints, off:int) -> ints =
  __l_clr8(__l_clr8(__l_clr8(__l_clr8(s, off), off+8), off+16), off+24);

fn __l_clr256(s:ints) -> ints =
  __l_clr32(__l_clr32(__l_clr32(__l_clr32(
    __l_clr32(__l_clr32(__l_clr32(__l_clr32(s, 0), 32), 64), 96),
    128), 160), 192), 224);

fn __l_pad_name_a0(s:ints) -> ints =
  ints_set(ints_set(ints_set(ints_set(
    ints_set(ints_set(ints_set(ints_set(s, 144, 160), 145, 160), 146, 160), 147, 160),
    148, 160), 149, 160), 150, 160), 151, 160);

fn __l_pad_name_b0(s:ints) -> ints =
  ints_set(ints_set(ints_set(ints_set(
    ints_set(ints_set(ints_set(ints_set(s, 152, 160), 153, 160), 154, 160), 155, 160),
    156, 160), 157, 160), 158, 160), 159, 160);

fn __l_put_name_text(s:ints) -> ints =
  ints_set(ints_set(ints_set(ints_set(s, 144, 67), 145, 49), 146, 50), 147, 56);

fn __l_put_hdr_meta(s:ints) -> ints =
  ints_set(ints_set(ints_set(ints_set(
    ints_set(ints_set(ints_set(ints_set(s, 0, 18), 1, 1), 2, 65), 3, 128),
    162, 65), 163, 66), 165, 50), 166, 65);

fn __l_put_sample_bam(s:ints) -> ints =
  ints_set(ints_set(ints_set(ints_set(s, 4, 21), 72, 19), 100, 18), 124, 17);

// Valid .d71 BAM sector 18/0 ("C128" + 0xA0 pad, ID "AB", DOS "2A")
fn seed_valid(s:ints) -> ints =
  __l_put_sample_bam(__l_put_hdr_meta(__l_put_name_text(__l_pad_name_b0(__l_pad_name_a0(__l_clr256(s))))));

// Batch 1: valid modes, geometry bounds & PETSCII/ID checks (tests 0..11)
fn t00(s:ints) -> ints = __l_run_one(seed_valid(s), 0, 256, 0, 1);
fn t01(s:ints) -> ints = __l_run_one(seed_valid(s), 1, 256, 349696, 1);
fn t02(s:ints) -> ints = __l_run_one(seed_valid(s), 2, 256, 351062, 1);
fn t03(s:ints) -> ints = __l_run_one(ints_set(seed_valid(s), 4, 0), 3, 256, 0, 1);
fn t04(s:ints) -> ints = __l_run_one(ints_set(seed_valid(s), 4, 21), 4, 256, 0, 1);
fn t05(s:ints) -> ints = __l_run_one(ints_set(seed_valid(s), 72, 19), 5, 256, 0, 1);
fn t06(s:ints) -> ints = __l_run_one(ints_set(seed_valid(s), 100, 18), 6, 256, 0, 1);
fn t07(s:ints) -> ints = __l_run_one(ints_set(seed_valid(s), 140, 17), 7, 256, 0, 1);
fn t08(s:ints) -> ints = __l_run_one(ints_set(seed_valid(s), 221, 21), 8, 256, 0, 1);
fn t09(s:ints) -> ints = __l_run_one(ints_set(seed_valid(s), 255, 17), 9, 256, 0, 1);
fn t10(s:ints) -> ints = __l_run_one(ints_set(seed_valid(s), 144, 32), 10, 256, 0, 1);
fn t11(s:ints) -> ints = __l_run_one(ints_set(seed_valid(s), 159, 126), 11, 256, 0, 1);

// Batch 2: buffer size, file_size & BAM link guards (tests 12..23)
fn t12(s:ints) -> ints = __l_run_one(seed_valid(s), 12, 255, 0, 0);
fn t13(s:ints) -> ints = __l_run_one(seed_valid(s), 13, 257, 0, 0);
fn t14(s:ints) -> ints = __l_run_one(seed_valid(s), 14, 0, 0, 0);
fn t15(s:ints) -> ints = __l_run_one(seed_valid(s), 15, 256, 174848, 0);
fn t16(s:ints) -> ints = __l_run_one(seed_valid(s), 16, 256, 349695, 0);
fn t17(s:ints) -> ints = __l_run_one(seed_valid(s), 17, 256, 349697, 0);
fn t18(s:ints) -> ints = __l_run_one(seed_valid(s), 18, 256, 351063, 0);
fn t19(s:ints) -> ints = __l_run_one(ints_set(seed_valid(s), 0, 17), 19, 256, 0, 0);
fn t20(s:ints) -> ints = __l_run_one(ints_set(seed_valid(s), 0, 19), 20, 256, 0, 0);
fn t21(s:ints) -> ints = __l_run_one(ints_set(seed_valid(s), 1, 0), 21, 256, 0, 0);
fn t22(s:ints) -> ints = __l_run_one(ints_set(seed_valid(s), 1, 2), 22, 256, 0, 0);
fn t23(s:ints) -> ints = __l_run_one(ints_set(seed_valid(s), 2, 66), 23, 256, 0, 0);

// Batch 3: dos_version, double_sided_flag & BAM free_count overflow guards (tests 24..35)
fn t24(s:ints) -> ints = __l_run_one(ints_set(seed_valid(s), 2, 0), 24, 256, 0, 0);
fn t25(s:ints) -> ints = __l_run_one(ints_set(seed_valid(s), 3, 0), 25, 256, 0, 0);
fn t26(s:ints) -> ints = __l_run_one(ints_set(seed_valid(s), 3, 127), 26, 256, 0, 0);
fn t27(s:ints) -> ints = __l_run_one(ints_set(seed_valid(s), 3, 129), 27, 256, 0, 0);
fn t28(s:ints) -> ints = __l_run_one(ints_set(seed_valid(s), 4, 22), 28, 256, 0, 0);
fn t29(s:ints) -> ints = __l_run_one(ints_set(seed_valid(s), 68, 22), 29, 256, 0, 0);
fn t30(s:ints) -> ints = __l_run_one(ints_set(seed_valid(s), 72, 20), 30, 256, 0, 0);
fn t31(s:ints) -> ints = __l_run_one(ints_set(seed_valid(s), 96, 20), 31, 256, 0, 0);
fn t32(s:ints) -> ints = __l_run_one(ints_set(seed_valid(s), 100, 19), 32, 256, 0, 0);
fn t33(s:ints) -> ints = __l_run_one(ints_set(seed_valid(s), 120, 19), 33, 256, 0, 0);
fn t34(s:ints) -> ints = __l_run_one(ints_set(seed_valid(s), 124, 18), 34, 256, 0, 0);
fn t35(s:ints) -> ints = __l_run_one(ints_set(seed_valid(s), 140, 18), 35, 256, 0, 0);

// Batch 4: side-1 free_count, disk name/ID PETSCII, DOS type & negative guards (tests 36..47)
fn t36(s:ints) -> ints = __l_run_one(ints_set(seed_valid(s), 221, 22), 36, 256, 0, 0);
fn t37(s:ints) -> ints = __l_run_one(ints_set(seed_valid(s), 255, 18), 37, 256, 0, 0);
fn t38(s:ints) -> ints = __l_run_one(ints_set(seed_valid(s), 144, 0), 38, 256, 0, 0);
fn t39(s:ints) -> ints = __l_run_one(ints_set(seed_valid(s), 144, 31), 39, 256, 0, 0);
fn t40(s:ints) -> ints = __l_run_one(ints_set(seed_valid(s), 159, 127), 40, 256, 0, 0);
fn t41(s:ints) -> ints = __l_run_one(ints_set(seed_valid(s), 159, 161), 41, 256, 0, 0);
fn t42(s:ints) -> ints = __l_run_one(ints_set(seed_valid(s), 162, 10), 42, 256, 0, 0);
fn t43(s:ints) -> ints = __l_run_one(ints_set(seed_valid(s), 163, 255), 43, 256, 0, 0);
fn t44(s:ints) -> ints = __l_run_one(ints_set(seed_valid(s), 165, 51), 44, 256, 0, 0);
fn t45(s:ints) -> ints = __l_run_one(ints_set(seed_valid(s), 166, 66), 45, 256, 0, 0);
fn t46(s:ints) -> ints = __l_run_one(ints_set(seed_valid(s), 5, 256), 46, 256, 0, 0);
fn t47(s:ints) -> ints = __l_run_one(ints_set(seed_valid(s), 4, 0 - 1), 47, 256, 0, 0);

fn run_b1(s:ints) -> ints = t11(t10(t09(t08(t07(t06(t05(t04(t03(t02(t01(t00(s))))))))))));
fn run_b2(s:ints) -> ints = t23(t22(t21(t20(t19(t18(t17(t16(t15(t14(t13(t12(s))))))))))));
fn run_b3(s:ints) -> ints = t35(t34(t33(t32(t31(t30(t29(t28(t27(t26(t25(t24(s))))))))))));
fn run_b4(s:ints) -> ints = t47(t46(t45(t44(t43(t42(t41(t40(t39(t38(t37(t36(s))))))))))));

// Summary tag: magic_tag = 0x44373121 ("D71!" = 1144467745), all_ok = 1
fn finalize_summary(s:ints) -> ints =
  ints_set(ints_set(ints_set(s, 7936, 0), 7942, 1144467745), 7943, (ints_get(s, 7939, 0) == 0) ? 1 : 0);

fn init_summary(s:ints) -> ints =
  ints_set(ints_set(ints_set(ints_set(s, 7936, 0), 7937, 0), 7938, 0), 7939, 0);

fn main(s:ints) -> ints =
  finalize_summary(run_b4(run_b3(run_b2(run_b1(init_summary(s))))));
