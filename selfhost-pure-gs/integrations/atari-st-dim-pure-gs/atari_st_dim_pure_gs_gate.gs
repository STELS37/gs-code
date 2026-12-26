// Atari ST FastCopy (.dim) 32-byte Disk Header & Floppy Geometry Validator
// Pure-GS Zero-Libc ELF64. Strict linear s:ints, no recursion, no nested iterate, no bit-31 shifts.
// ABI: --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
//
// Header layout (32 bytes, 0x00..0x1F; buf_len in 32..512):
//   0x00..0x01  BE16 magic == 0x4242 ("BB" = 66, 66)
//   0x02        used_sectors_flag in {0, 1}
//   0x03        reserved byte
//   0x04..0x05  BE16 sectors_per_track in {9, 10, 11, 18}
//   0x06..0x07  BE16 sides in {1, 2}
//   0x08..0x09  BE16 start_track (<= end_track)
//   0x0A..0x0B  BE16 end_track (0..85)
//   0x0C..0x0D  BE16 sector_size in {512, 1024}
//   0x0E..0x1F  header tail / optional metadata
//
// Memory layout in s:ints (8192 ints):
//   [0..511]     working DIM header buffer
//   [7936..7943] summary tuple: (0, total, passed, failed, last_id, last_ok, magic_tag, all_ok)
//   [8000..8063] per-test result slots (1=PASS, 0=FAIL)

fn b_at(s:ints, off:int) -> int = ints_get(s, off, 0);

fn be16(s:ints, off:int) -> int =
  (b_at(s, off) * 256) + b_at(s, off + 1);

fn in_range(v:int, lo:int, hi:int) -> int =
  ((v >= lo) && (v <= hi)) ? 1 : 0;

fn magic_ok(s:ints) -> int =
  ((b_at(s, 0) == 66) && (b_at(s, 1) == 66)) ? 1 : 0;

fn spt_ok(spt:int) -> int =
  ((spt == 9) || (spt == 10) || (spt == 11) || (spt == 18)) ? 1 : 0;

fn sides_ok(sides:int) -> int =
  ((sides == 1) || (sides == 2)) ? 1 : 0;

fn secsize_ok(sz:int) -> int =
  ((sz == 512) || (sz == 1024)) ? 1 : 0;

fn tracks_ok(st:int, et:int) -> int =
  ((et >= 0) && (et <= 85) && (st >= 0) && (st <= et)) ? 1 : 0;

fn validate_dim(s:ints, buf_len:int) -> int =
  ((in_range(buf_len, 32, 512) == 1) &&
   (magic_ok(s) == 1) &&
   ((b_at(s, 2) == 0) || (b_at(s, 2) == 1)) &&
   (spt_ok(be16(s, 4)) == 1) &&
   (sides_ok(be16(s, 6)) == 1) &&
   (tracks_ok(be16(s, 8), be16(s, 10)) == 1) &&
   (secsize_ok(be16(s, 12)) == 1)) ? 1 : 0;

// Clear [0..31] header window
fn __l_z1(s:ints, off:int) -> ints = ints_set(s, off, 0);
fn __l_z4(s:ints, off:int) -> ints = __l_z1(__l_z1(__l_z1(__l_z1(s, off), off + 1), off + 2), off + 3);
fn __l_z16(s:ints, off:int) -> ints = __l_z4(__l_z4(__l_z4(__l_z4(s, off), off + 4), off + 8), off + 12);
fn __l_clr32(s:ints) -> ints = __l_z16(__l_z16(s, 0), 16);

// Base valid DIM header: "BB", used=0, spt=9, sides=2, start=0, end=79, sec_size=512 (0x0200)
fn seed_dim(s:ints) -> ints =
  ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(
    __l_clr32(s),
    0, 66), 1, 66), 5, 9), 7, 2), 11, 79), 12, 2);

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

fn __l_run_one(s:ints, id:int, buf_len:int, expect:int) -> ints =
  __l_rec(s, id, (validate_dim(s, buf_len) == expect) ? 1 : 0);

// Batch 1: Valid geometries (tests 0..11)
fn t00(s:ints) -> ints = __l_run_one(ints_set(seed_dim(s), 7, 1), 0, 32, 1);
fn t01(s:ints) -> ints = __l_run_one(seed_dim(s), 1, 32, 1);
fn t02(s:ints) -> ints = __l_run_one(ints_set(seed_dim(s), 5, 10), 2, 32, 1);
fn t03(s:ints) -> ints = __l_run_one(ints_set(seed_dim(s), 5, 11), 3, 32, 1);
fn t04(s:ints) -> ints = __l_run_one(ints_set(seed_dim(s), 5, 18), 4, 32, 1);
fn t05(s:ints) -> ints = __l_run_one(ints_set(seed_dim(s), 12, 4), 5, 32, 1);
fn t06(s:ints) -> ints = __l_run_one(ints_set(seed_dim(s), 2, 1), 6, 32, 1);
fn t07(s:ints) -> ints = __l_run_one(ints_set(seed_dim(s), 11, 0), 7, 32, 1);
fn t08(s:ints) -> ints = __l_run_one(ints_set(ints_set(seed_dim(s), 9, 10), 11, 85), 8, 32, 1);
fn t09(s:ints) -> ints = __l_run_one(seed_dim(s), 9, 32, 1);
fn t10(s:ints) -> ints = __l_run_one(seed_dim(s), 10, 512, 1);
fn t11(s:ints) -> ints = __l_run_one(ints_set(ints_set(seed_dim(s), 9, 40), 11, 40), 11, 32, 1);

// Batch 2: Length, magic, used_sectors_flag (tests 12..23)
fn t12(s:ints) -> ints = __l_run_one(seed_dim(s), 12, 0, 0);
fn t13(s:ints) -> ints = __l_run_one(seed_dim(s), 13, 16, 0);
fn t14(s:ints) -> ints = __l_run_one(seed_dim(s), 14, 31, 0);
fn t15(s:ints) -> ints = __l_run_one(seed_dim(s), 15, 513, 0);
fn t16(s:ints) -> ints = __l_run_one(ints_set(seed_dim(s), 1, 65), 16, 32, 0);
fn t17(s:ints) -> ints = __l_run_one(ints_set(seed_dim(s), 0, 67), 17, 32, 0);
fn t18(s:ints) -> ints = __l_run_one(ints_set(ints_set(seed_dim(s), 0, 0), 1, 0), 18, 32, 0);
fn t19(s:ints) -> ints = __l_run_one(ints_set(ints_set(seed_dim(s), 0, 98), 1, 98), 19, 32, 0);
fn t20(s:ints) -> ints = __l_run_one(ints_set(ints_set(seed_dim(s), 0, 255), 1, 255), 20, 32, 0);
fn t21(s:ints) -> ints = __l_run_one(ints_set(seed_dim(s), 2, 2), 21, 32, 0);
fn t22(s:ints) -> ints = __l_run_one(ints_set(seed_dim(s), 2, 3), 22, 32, 0);
fn t23(s:ints) -> ints = __l_run_one(ints_set(seed_dim(s), 2, 128), 23, 32, 0);

// Batch 3: used_sectors_flag, sectors_per_track, sides (tests 24..35)
fn t24(s:ints) -> ints = __l_run_one(ints_set(seed_dim(s), 2, 255), 24, 32, 0);
fn t25(s:ints) -> ints = __l_run_one(ints_set(seed_dim(s), 5, 0), 25, 32, 0);
fn t26(s:ints) -> ints = __l_run_one(ints_set(seed_dim(s), 5, 1), 26, 32, 0);
fn t27(s:ints) -> ints = __l_run_one(ints_set(seed_dim(s), 5, 8), 27, 32, 0);
fn t28(s:ints) -> ints = __l_run_one(ints_set(seed_dim(s), 5, 12), 28, 32, 0);
fn t29(s:ints) -> ints = __l_run_one(ints_set(seed_dim(s), 5, 17), 29, 32, 0);
fn t30(s:ints) -> ints = __l_run_one(ints_set(seed_dim(s), 5, 19), 30, 32, 0);
fn t31(s:ints) -> ints = __l_run_one(ints_set(ints_set(seed_dim(s), 4, 1), 5, 0), 31, 32, 0);
fn t32(s:ints) -> ints = __l_run_one(ints_set(ints_set(seed_dim(s), 4, 255), 5, 255), 32, 32, 0);
fn t33(s:ints) -> ints = __l_run_one(ints_set(seed_dim(s), 7, 0), 33, 32, 0);
fn t34(s:ints) -> ints = __l_run_one(ints_set(seed_dim(s), 7, 3), 34, 32, 0);
fn t35(s:ints) -> ints = __l_run_one(ints_set(seed_dim(s), 7, 4), 35, 32, 0);

// Batch 4: sides, track range, sector_size (tests 36..47)
fn t36(s:ints) -> ints = __l_run_one(ints_set(ints_set(seed_dim(s), 6, 1), 7, 0), 36, 32, 0);
fn t37(s:ints) -> ints = __l_run_one(ints_set(ints_set(seed_dim(s), 6, 255), 7, 255), 37, 32, 0);
fn t38(s:ints) -> ints = __l_run_one(ints_set(ints_set(seed_dim(s), 9, 1), 11, 0), 38, 32, 0);
fn t39(s:ints) -> ints = __l_run_one(ints_set(ints_set(seed_dim(s), 9, 80), 11, 79), 39, 32, 0);
fn t40(s:ints) -> ints = __l_run_one(ints_set(seed_dim(s), 11, 86), 40, 32, 0);
fn t41(s:ints) -> ints = __l_run_one(ints_set(seed_dim(s), 11, 255), 41, 32, 0);
fn t42(s:ints) -> ints = __l_run_one(ints_set(ints_set(seed_dim(s), 9, 86), 11, 86), 42, 32, 0);
fn t43(s:ints) -> ints = __l_run_one(ints_set(ints_set(seed_dim(s), 10, 3), 11, 232), 43, 32, 0);
fn t44(s:ints) -> ints = __l_run_one(ints_set(ints_set(seed_dim(s), 12, 0), 13, 0), 44, 32, 0);
fn t45(s:ints) -> ints = __l_run_one(ints_set(seed_dim(s), 12, 1), 45, 32, 0);
fn t46(s:ints) -> ints = __l_run_one(ints_set(seed_dim(s), 13, 1), 46, 32, 0);
fn t47(s:ints) -> ints = __l_run_one(ints_set(seed_dim(s), 12, 8), 47, 32, 0);

fn run_b1(s:ints) -> ints = t11(t10(t09(t08(t07(t06(t05(t04(t03(t02(t01(t00(s))))))))))));
fn run_b2(s:ints) -> ints = t23(t22(t21(t20(t19(t18(t17(t16(t15(t14(t13(t12(s))))))))))));
fn run_b3(s:ints) -> ints = t35(t34(t33(t32(t31(t30(t29(t28(t27(t26(t25(t24(s))))))))))));
fn run_b4(s:ints) -> ints = t47(t46(t45(t44(t43(t42(t41(t40(t39(t38(t37(t36(s))))))))))));

// Summary tag: magic_tag = 0x44494D21 ("DIM!" = 1145654561), all_ok = 1
fn finalize_summary(s:ints) -> ints =
  ints_set(ints_set(ints_set(s, 7936, 0), 7942, 1145654561), 7943, (ints_get(s, 7939, 0) == 0) ? 1 : 0);

fn init_summary(s:ints) -> ints =
  ints_set(ints_set(ints_set(ints_set(s, 7936, 0), 7937, 0), 7938, 0), 7939, 0);

fn main(s:ints) -> ints =
  finalize_summary(run_b4(run_b3(run_b2(run_b1(init_summary(s))))));
