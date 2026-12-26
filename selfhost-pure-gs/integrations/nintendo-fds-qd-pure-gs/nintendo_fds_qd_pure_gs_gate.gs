// Nintendo Famicom Disk System QuickDisk (.qd) Block Framing & Header Validator
// Pure-GS Zero-Libc ELF64. Strict linear s:ints, no recursion, no nested iterate, no bit-31 shifts.
// ABI: --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
//
// QuickDisk (.qd) framing layout (minimum 62 bytes, buf_len in 62..512):
//   Block 0x01 (Disk Info block, 56 bytes + 2-byte CRC-16 placeholder):
//     0x00        block type == 0x01
//     0x01..0x0E  exact 14-byte ASCII "*NINTENDO-HVC*"
//                 (42,78,73,78,84,69,78,68,79,45,72,86,67,42)
//     0x0F        maker_code
//     0x10..0x12  3-byte printable ASCII game_name (32..126)
//     0x13        game_type (printable ASCII 32..126, e.g. ' ', 'E', 'R')
//     0x14        revision
//     0x15        side_num in {0, 1}
//     0x16        disk_num
//     0x38..0x39  2-byte CRC-16 placeholder
//   Block 0x02 (File Amount block, 2 bytes + 2-byte CRC-16 placeholder):
//     0x3A        block type == 0x02
//     0x3B        file_amount <= 64
//     0x3C..0x3D  2-byte CRC-16 placeholder
//
// Memory layout in s:ints (8192 ints):
//   [0..511]     working QD buffer
//   [7936..7943] summary tuple: (0, total, passed, failed, last_id, last_ok, magic_tag, all_ok)
//   [8000..8063] per-test result slots (1=PASS, 0=FAIL)

fn b_at(s:ints, off:int) -> int = ints_get(s, off, 0);

fn in_range(v:int, lo:int, hi:int) -> int =
  ((v >= lo) && (v <= hi)) ? 1 : 0;

fn ascii_ok(b:int) -> int = in_range(b, 32, 126);

fn hvc_magic_1(s:ints) -> int =
  ((b_at(s, 1) == 42) &&
   (b_at(s, 2) == 78) &&
   (b_at(s, 3) == 73) &&
   (b_at(s, 4) == 78) &&
   (b_at(s, 5) == 84) &&
   (b_at(s, 6) == 69) &&
   (b_at(s, 7) == 78)) ? 1 : 0;

fn hvc_magic_2(s:ints) -> int =
  ((b_at(s, 8) == 68) &&
   (b_at(s, 9) == 79) &&
   (b_at(s, 10) == 45) &&
   (b_at(s, 11) == 72) &&
   (b_at(s, 12) == 86) &&
   (b_at(s, 13) == 67) &&
   (b_at(s, 14) == 42)) ? 1 : 0;

fn game_name_ok(s:ints) -> int =
  ((ascii_ok(b_at(s, 16)) == 1) &&
   (ascii_ok(b_at(s, 17)) == 1) &&
   (ascii_ok(b_at(s, 18)) == 1)) ? 1 : 0;

fn blk1_ok(s:ints) -> int =
  ((b_at(s, 0) == 1) &&
   (hvc_magic_1(s) == 1) &&
   (hvc_magic_2(s) == 1) &&
   (game_name_ok(s) == 1) &&
   (ascii_ok(b_at(s, 19)) == 1) &&
   ((b_at(s, 21) == 0) || (b_at(s, 21) == 1))) ? 1 : 0;

fn blk2_ok(s:ints) -> int =
  ((b_at(s, 58) == 2) &&
   (in_range(b_at(s, 59), 0, 64) == 1)) ? 1 : 0;

fn validate_qd(s:ints, buf_len:int) -> int =
  ((in_range(buf_len, 62, 512) == 1) &&
   (blk1_ok(s) == 1) &&
   (blk2_ok(s) == 1)) ? 1 : 0;

// Clear [0..63] window
fn __l_z1(s:ints, off:int) -> ints = ints_set(s, off, 0);
fn __l_z4(s:ints, off:int) -> ints = __l_z1(__l_z1(__l_z1(__l_z1(s, off), off + 1), off + 2), off + 3);
fn __l_z16(s:ints, off:int) -> ints = __l_z4(__l_z4(__l_z4(__l_z4(s, off), off + 4), off + 8), off + 12);
fn __l_clr64(s:ints) -> ints = __l_z16(__l_z16(__l_z16(__l_z16(s, 0), 16), 32), 48);

// Seed "*NINTENDO-HVC*" at 1..14
fn __l_seed_hvc1(s:ints) -> ints =
  ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(
    s, 1, 42), 2, 78), 3, 73), 4, 78), 5, 84), 6, 69), 7, 78);

fn __l_seed_hvc2(s:ints) -> ints =
  ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(
    s, 8, 68), 9, 79), 10, 45), 11, 72), 12, 86), 13, 67), 14, 42);

// Base valid QuickDisk header:
//   blk1=0x01, "*NINTENDO-HVC*", maker=0x01, game="ZLD", type=' ', rev=0, side=0, disk=0
//   blk2=0x02, file_amount=8
fn seed_qd(s:ints) -> ints =
  ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(
    __l_seed_hvc2(__l_seed_hvc1(__l_clr64(s))),
    0, 1), 15, 1), 16, 90), 17, 76), 18, 68), 19, 32), 58, 2), 59, 8);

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
  __l_rec(s, id, (validate_qd(s, buf_len) == expect) ? 1 : 0);

// Batch 1: Valid headers (tests 0..7) + length guards (tests 8..11)
fn t00(s:ints) -> ints = __l_run_one(seed_qd(s), 0, 62, 1);
fn t01(s:ints) -> ints = __l_run_one(ints_set(seed_qd(s), 21, 1), 1, 62, 1);
fn t02(s:ints) -> ints = __l_run_one(ints_set(seed_qd(s), 59, 0), 2, 62, 1);
fn t03(s:ints) -> ints = __l_run_one(ints_set(seed_qd(s), 59, 1), 3, 62, 1);
fn t04(s:ints) -> ints = __l_run_one(ints_set(seed_qd(s), 59, 64), 4, 62, 1);
fn t05(s:ints) -> ints = __l_run_one(ints_set(seed_qd(s), 19, 69), 5, 62, 1);
fn t06(s:ints) -> ints = __l_run_one(ints_set(seed_qd(s), 19, 82), 6, 62, 1);
fn t07(s:ints) -> ints = __l_run_one(seed_qd(s), 7, 512, 1);
fn t08(s:ints) -> ints = __l_run_one(seed_qd(s), 8, 0, 0);
fn t09(s:ints) -> ints = __l_run_one(seed_qd(s), 9, 55, 0);
fn t10(s:ints) -> ints = __l_run_one(seed_qd(s), 10, 61, 0);
fn t11(s:ints) -> ints = __l_run_one(seed_qd(s), 11, 513, 0);

// Batch 2: Bad block 1 type & magic bytes 1..9 (tests 12..23)
fn t12(s:ints) -> ints = __l_run_one(ints_set(seed_qd(s), 0, 0), 12, 62, 0);
fn t13(s:ints) -> ints = __l_run_one(ints_set(seed_qd(s), 0, 2), 13, 62, 0);
fn t14(s:ints) -> ints = __l_run_one(ints_set(seed_qd(s), 0, 255), 14, 62, 0);
fn t15(s:ints) -> ints = __l_run_one(ints_set(seed_qd(s), 1, 88), 15, 62, 0);
fn t16(s:ints) -> ints = __l_run_one(ints_set(seed_qd(s), 2, 88), 16, 62, 0);
fn t17(s:ints) -> ints = __l_run_one(ints_set(seed_qd(s), 3, 88), 17, 62, 0);
fn t18(s:ints) -> ints = __l_run_one(ints_set(seed_qd(s), 4, 88), 18, 62, 0);
fn t19(s:ints) -> ints = __l_run_one(ints_set(seed_qd(s), 5, 88), 19, 62, 0);
fn t20(s:ints) -> ints = __l_run_one(ints_set(seed_qd(s), 6, 88), 20, 62, 0);
fn t21(s:ints) -> ints = __l_run_one(ints_set(seed_qd(s), 7, 88), 21, 62, 0);
fn t22(s:ints) -> ints = __l_run_one(ints_set(seed_qd(s), 8, 88), 22, 62, 0);
fn t23(s:ints) -> ints = __l_run_one(ints_set(seed_qd(s), 9, 88), 23, 62, 0);

// Batch 3: Magic bytes 10..14, game_name, game_type (tests 24..35)
fn t24(s:ints) -> ints = __l_run_one(ints_set(seed_qd(s), 10, 88), 24, 62, 0);
fn t25(s:ints) -> ints = __l_run_one(ints_set(seed_qd(s), 11, 88), 25, 62, 0);
fn t26(s:ints) -> ints = __l_run_one(ints_set(seed_qd(s), 12, 88), 26, 62, 0);
fn t27(s:ints) -> ints = __l_run_one(ints_set(seed_qd(s), 13, 88), 27, 62, 0);
fn t28(s:ints) -> ints = __l_run_one(ints_set(seed_qd(s), 14, 88), 28, 62, 0);
fn t29(s:ints) -> ints = __l_run_one(ints_set(seed_qd(s), 16, 0), 29, 62, 0);
fn t30(s:ints) -> ints = __l_run_one(ints_set(seed_qd(s), 17, 31), 30, 62, 0);
fn t31(s:ints) -> ints = __l_run_one(ints_set(seed_qd(s), 18, 127), 31, 62, 0);
fn t32(s:ints) -> ints = __l_run_one(ints_set(seed_qd(s), 16, 128), 32, 62, 0);
fn t33(s:ints) -> ints = __l_run_one(ints_set(seed_qd(s), 19, 0), 33, 62, 0);
fn t34(s:ints) -> ints = __l_run_one(ints_set(seed_qd(s), 19, 31), 34, 62, 0);
fn t35(s:ints) -> ints = __l_run_one(ints_set(seed_qd(s), 19, 255), 35, 62, 0);

// Batch 4: side_num, block 2 type, excessive file_amount (tests 36..47)
fn t36(s:ints) -> ints = __l_run_one(ints_set(seed_qd(s), 21, 2), 36, 62, 0);
fn t37(s:ints) -> ints = __l_run_one(ints_set(seed_qd(s), 21, 3), 37, 62, 0);
fn t38(s:ints) -> ints = __l_run_one(ints_set(seed_qd(s), 21, 128), 38, 62, 0);
fn t39(s:ints) -> ints = __l_run_one(ints_set(seed_qd(s), 21, 255), 39, 62, 0);
fn t40(s:ints) -> ints = __l_run_one(ints_set(seed_qd(s), 58, 0), 40, 62, 0);
fn t41(s:ints) -> ints = __l_run_one(ints_set(seed_qd(s), 58, 1), 41, 62, 0);
fn t42(s:ints) -> ints = __l_run_one(ints_set(seed_qd(s), 58, 3), 42, 62, 0);
fn t43(s:ints) -> ints = __l_run_one(ints_set(seed_qd(s), 59, 65), 43, 62, 0);
fn t44(s:ints) -> ints = __l_run_one(ints_set(seed_qd(s), 59, 66), 44, 62, 0);
fn t45(s:ints) -> ints = __l_run_one(ints_set(seed_qd(s), 59, 127), 45, 62, 0);
fn t46(s:ints) -> ints = __l_run_one(ints_set(seed_qd(s), 59, 128), 46, 62, 0);
fn t47(s:ints) -> ints = __l_run_one(ints_set(seed_qd(s), 59, 255), 47, 62, 0);

fn run_b1(s:ints) -> ints = t11(t10(t09(t08(t07(t06(t05(t04(t03(t02(t01(t00(s))))))))))));
fn run_b2(s:ints) -> ints = t23(t22(t21(t20(t19(t18(t17(t16(t15(t14(t13(t12(s))))))))))));
fn run_b3(s:ints) -> ints = t35(t34(t33(t32(t31(t30(t29(t28(t27(t26(t25(t24(s))))))))))));
fn run_b4(s:ints) -> ints = t47(t46(t45(t44(t43(t42(t41(t40(t39(t38(t37(t36(s))))))))))));

// Summary tag: magic_tag = 0x46445321 ("FDS!" = 1178882849), all_ok = 1
fn finalize_summary(s:ints) -> ints =
  ints_set(ints_set(ints_set(s, 7936, 0), 7942, 1178882849), 7943, (ints_get(s, 7939, 0) == 0) ? 1 : 0);

fn init_summary(s:ints) -> ints =
  ints_set(ints_set(ints_set(ints_set(s, 7936, 0), 7937, 0), 7938, 0), 7939, 0);

fn main(s:ints) -> ints =
  finalize_summary(run_b4(run_b3(run_b2(run_b1(init_summary(s))))));
