// Pure-GS zero-libc strict parser & security verifier for Oracle OCFS2 Superblock dinode ("OCFSV2")
// Strict linear s:ints, no recursion, no nested iterate, no signed i32 bit-31 shifts.
// ABI: --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
// Output summary tuple at s[7936..7943] (byte offset 31744).

fn b_get(s:ints, off:int) -> int = ints_get(s, off, 0);

fn le16(s:ints, off:int) -> int =
  b_get(s, off) + (b_get(s, off + 1) << 8);

fn check_signature(s:ints) -> int =
  ((b_get(s, 0) == 79) && (b_get(s, 1) == 67) && (b_get(s, 2) == 70) &&
   (b_get(s, 3) == 83) && (b_get(s, 4) == 86) && (b_get(s, 5) == 50) &&
   (b_get(s, 6) == 0) && (b_get(s, 7) == 0)) ? 1 : 0;

// i_flags at 0x28 (40): must have OCFS2_SUPER_BLOCK_FL (0x00000002), no upper/reserved bits
fn check_iflags(s:ints) -> int =
  (((le16(s, 40) & 2) == 2) && (le16(s, 42) == 0) && ((le16(s, 40) & 57344) == 0)) ? 1 : 0;

// s_major_rev_level == 0 (offset 184), s_minor_rev_level == 90 (offset 186)
fn check_rev(s:ints) -> int =
  ((le16(s, 184) == 0) && (le16(s, 186) == 90)) ? 1 : 0;

// s_blocksize_bits (offset 240) in 9..12; s_clustersize_bits (offset 244) in 12..20 and >= blocksize_bits
fn check_sizes(s:ints) -> int =
  ((le16(s, 242) == 0) && (le16(s, 240) >= 9) && (le16(s, 240) <= 12) &&
   (le16(s, 246) == 0) && (le16(s, 244) >= 12) && (le16(s, 244) <= 20) &&
   (le16(s, 244) >= le16(s, 240))) ? 1 : 0;

// 1 <= s_max_slots (offset 248) <= 255
fn check_max_slots(s:ints) -> int =
  ((le16(s, 248) >= 1) && (le16(s, 248) <= 255)) ? 1 : 0;

fn u64_nonzero(s:ints, off:int) -> int =
  ((le16(s, off) != 0) || (le16(s, off + 2) != 0) ||
   (le16(s, off + 4) != 0) || (le16(s, off + 6) != 0)) ? 1 : 0;

fn u64_no_msb(s:ints, off:int) -> int =
  (b_get(s, off + 7) < 128) ? 1 : 0;

fn u64_eq(s:ints, a:int, b:int) -> int =
  ((le16(s, a) == le16(s, b)) &&
   (le16(s, a + 2) == le16(s, b + 2)) &&
   (le16(s, a + 4) == le16(s, b + 4)) &&
   (le16(s, a + 6) == le16(s, b + 6))) ? 1 : 0;

// s_root_blkno (224), s_system_dir_blkno (232)
fn check_blknos(s:ints) -> int =
  ((u64_nonzero(s, 224) == 1) && (u64_no_msb(s, 224) == 1) &&
   (u64_nonzero(s, 232) == 1) && (u64_no_msb(s, 232) == 1) &&
   (u64_eq(s, 224, 232) == 0)) ? 1 : 0;

fn all_zero_4(s:ints, off:int) -> int =
  ((b_get(s, off) == 0) && (b_get(s, off + 1) == 0) &&
   (b_get(s, off + 2) == 0) && (b_get(s, off + 3) == 0)) ? 1 : 0;

fn all_zero_16(s:ints, off:int) -> int =
  ((all_zero_4(s, off) == 1) && (all_zero_4(s, off + 4) == 1) &&
   (all_zero_4(s, off + 8) == 1) && (all_zero_4(s, off + 12) == 1)) ? 1 : 0;

// Non-zero 16-byte s_uuid at offset 328 (0x148)
fn check_uuid(s:ints) -> int =
  (all_zero_16(s, 328) == 0) ? 1 : 0;

fn is_ascii_print(c:int) -> int =
  ((c >= 32) && (c <= 126)) ? 1 : 0;

fn lbl_byte(c:int, st:int) -> int =
  (st < 0) ? -1 :
  ((st == 1) ? ((c == 0) ? 1 : -1) :
   ((c == 0) ? 1 : ((is_ascii_print(c) == 1) ? 0 : -1)));

fn lbl_4(s:ints, off:int, st:int) -> int =
  lbl_byte(b_get(s, off + 3), lbl_byte(b_get(s, off + 2), lbl_byte(b_get(s, off + 1), lbl_byte(b_get(s, off), st))));

fn lbl_16(s:ints, off:int, st:int) -> int =
  lbl_4(s, off + 12, lbl_4(s, off + 8, lbl_4(s, off + 4, lbl_4(s, off, st))));

// 64-byte s_label at offset 264 (0x108)
fn check_label(s:ints) -> int =
  (lbl_16(s, 312, lbl_16(s, 296, lbl_16(s, 280, lbl_16(s, 264, 0)))) >= 0) ? 1 : 0;

fn verify_ocfs2_sb(s:ints) -> int =
  ((check_signature(s) == 1) &&
   (check_iflags(s) == 1) &&
   (check_rev(s) == 1) &&
   (check_sizes(s) == 1) &&
   (check_max_slots(s) == 1) &&
   (check_blknos(s) == 1) &&
   (check_uuid(s) == 1) &&
   (check_label(s) == 1)) ? 1 : 0;

fn init_base_a(s:ints) -> ints =
  ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(
  ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(
    s,
    0, 79), 1, 67), 2, 70), 3, 83), 4, 86), 5, 50), 6, 0), 7, 0), // "OCFSV2\0\0"
    32, 1), 33, 0), 34, 0), 35, 0),                              // i_fs_generation = 1
    40, 2), 41, 0), 42, 0), 43, 0);                              // i_flags = OCFS2_SUPER_BLOCK_FL

fn init_base_b(s:ints) -> ints =
  ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(
  ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(
    init_base_a(s),
    184, 0), 185, 0),                                            // s_major_rev_level = 0
    186, 90), 187, 0),                                           // s_minor_rev_level = 90
    224, 5), 225, 0), 226, 0), 227, 0),                          // s_root_blkno = 5
    232, 6), 233, 0), 234, 0), 235, 0),                          // s_system_dir_blkno = 6
    240, 12), 241, 0),                                           // s_blocksize_bits = 12 (4096 B)
    244, 12), 245, 0);                                           // s_clustersize_bits = 12 (4096 B)

fn init_base(s:ints) -> ints =
  ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(
  ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(
    init_base_b(s),
    248, 8), 249, 0),                                            // s_max_slots = 8
    264, 79), 265, 67), 266, 70), 267, 83), 268, 50), 269, 0),   // "OCFS2\0"
    328, 17), 329, 34), 330, 51), 331, 68),
    332, 85), 333, 102), 334, 119), 335, 136);

fn save_res(s:ints, idx:int, ok:int) -> ints =
  ints_set(s, 7950 + idx, ok);

fn chk_cur(s:ints, idx:int, exp:int) -> ints =
  save_res(s, idx, (verify_ocfs2_sb(s) == exp) ? 1 : 0);

fn t1(s:ints, idx:int, off:int, val:int, exp:int) -> ints =
  ints_set(chk_cur(ints_set(s, off, val), idx, exp), off, ints_get(s, off, 0));

fn run_p1(s:ints) -> ints =
  t1(
  t1(
  t1(
  t1(
  t1(
  t1(
  t1(
  t1(
  t1(
    chk_cur(init_base(s), 0, 1),   // 0: valid baseline
    1, 0, 88, 0),                  // 1: bad sig byte 0
    2, 1, 88, 0),                  // 2: bad sig byte 1
    3, 2, 88, 0),                  // 3: bad sig byte 2
    4, 3, 88, 0),                  // 4: bad sig byte 3
    5, 4, 88, 0),                  // 5: bad sig byte 4
    6, 5, 51, 0),                  // 6: bad sig byte 5 ('3')
    7, 6, 1, 0),                   // 7: bad sig pad byte 6 != 0
    8, 7, 1, 0),                   // 8: bad sig pad byte 7 != 0
    9, 40, 0, 0);                  // 9: bad i_flags missing SUPER_BLOCK_FL

fn run_p2(s:ints) -> ints =
  t1(
  t1(
  t1(
  t1(
  t1(
  t1(
  t1(
  t1(
  t1(
  t1(
    run_p1(s),
    10, 40, 1, 0),                 // 10: bad i_flags=1 (no bit 1)
    11, 40, 3, 1),                 // 11: valid i_flags=3 (SUPER_BLOCK | VALID)
    12, 42, 1, 0),                 // 12: bad i_flags upper word != 0
    13, 41, 224, 0),               // 13: bad i_flags reserved bits (0xE000)
    14, 184, 1, 0),                // 14: bad s_major_rev_level=1
    15, 186, 89, 0),               // 15: bad s_minor_rev_level=89
    16, 186, 91, 0),               // 16: bad s_minor_rev_level=91
    17, 240, 8, 0),                // 17: bad blocksize_bits=8
    18, 240, 13, 0),               // 18: bad blocksize_bits=13
    19, 242, 1, 0);                // 19: bad blocksize_bits hi != 0

fn run_p3(s:ints) -> ints =
  t1(
  t1(
  t1(
  t1(
  t1(
  t1(
  t1(
  t1(
  t1(
  t1(
    run_p2(s),
    20, 240, 9, 1),                // 20: valid blocksize_bits=9 (512 B)
    21, 240, 10, 1),               // 21: valid blocksize_bits=10 (1024 B)
    22, 240, 11, 1),               // 22: valid blocksize_bits=11 (2048 B)
    23, 244, 11, 0),               // 23: bad clustersize_bits=11 (<12)
    24, 244, 21, 0),               // 24: bad clustersize_bits=21 (>20)
    25, 244, 20, 1),               // 25: valid clustersize_bits=20 (1 MiB)
    26, 246, 1, 0),                // 26: bad clustersize_bits hi != 0
    27, 248, 0, 0),                // 27: bad max_slots=0
    28, 248, 1, 1),                // 28: valid max_slots=1
    29, 248, 255, 1);              // 29: valid max_slots=255

fn run_p4(s:ints) -> ints =
  t1(
  t1(
  t1(
  t1(
  t1(
  t1(
  t1(
  t1(
  t1(
  t1(
    run_p3(s),
    30, 249, 1, 0),                // 30: bad max_slots=256
    31, 224, 0, 0),                // 31: bad s_root_blkno=0
    32, 231, 128, 0),              // 32: bad s_root_blkno MSB overflow
    33, 232, 0, 0),                // 33: bad s_system_dir_blkno=0
    34, 239, 128, 0),              // 34: bad s_system_dir_blkno MSB overflow
    35, 232, 5, 0),                // 35: bad system_dir_blkno == root_blkno
    36, 264, 10, 0),               // 36: bad label control byte LF
    37, 264, 127, 0),              // 37: bad label DEL (0x7F)
    38, 266, 1, 0),                // 38: bad label SOH
    39, 270, 65, 0);               // 39: bad label non-NUL after NUL

fn zero_uuid(s:ints) -> ints =
  ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(
    s, 328, 0), 329, 0), 330, 0), 331, 0), 332, 0), 333, 0), 334, 0), 335, 0);

fn empty_lbl(s:ints) -> ints =
  ints_set(ints_set(ints_set(ints_set(ints_set(
    s, 264, 0), 265, 0), 266, 0), 267, 0), 268, 0);

fn run_40(s:ints) -> ints = t1(run_p4(s), 40, 264, 0, 0);                 // NUL before 'C'
fn run_41(s:ints) -> ints = t1(run_40(s), 41, 268, 126, 1);               // '~' (0x7E)
fn run_42(s:ints) -> ints = t1(run_41(s), 42, 268, 32, 1);                // ' ' (0x20)
fn run_43(s:ints) -> ints = t1(run_42(s), 43, 320, 1, 0);                 // control byte near end of 64B label
fn run_44(s:ints) -> ints = chk_cur(zero_uuid(init_base(run_43(s))), 44, 0); // all-zero UUID
fn run_45(s:ints) -> ints = chk_cur(empty_lbl(init_base(run_44(s))), 45, 1); // empty all-NUL label

fn sum_p(s:ints) -> int =
  ints_get(s, 7950, 0) + ints_get(s, 7951, 0) + ints_get(s, 7952, 0) + ints_get(s, 7953, 0) +
  ints_get(s, 7954, 0) + ints_get(s, 7955, 0) + ints_get(s, 7956, 0) + ints_get(s, 7957, 0) +
  ints_get(s, 7958, 0) + ints_get(s, 7959, 0) + ints_get(s, 7960, 0) + ints_get(s, 7961, 0) +
  ints_get(s, 7962, 0) + ints_get(s, 7963, 0) + ints_get(s, 7964, 0) + ints_get(s, 7965, 0) +
  ints_get(s, 7966, 0) + ints_get(s, 7967, 0) + ints_get(s, 7968, 0) + ints_get(s, 7969, 0) +
  ints_get(s, 7970, 0) + ints_get(s, 7971, 0) + ints_get(s, 7972, 0) + ints_get(s, 7973, 0) +
  ints_get(s, 7974, 0) + ints_get(s, 7975, 0) + ints_get(s, 7976, 0) + ints_get(s, 7977, 0) +
  ints_get(s, 7978, 0) + ints_get(s, 7979, 0) + ints_get(s, 7980, 0) + ints_get(s, 7981, 0) +
  ints_get(s, 7982, 0) + ints_get(s, 7983, 0) + ints_get(s, 7984, 0) + ints_get(s, 7985, 0) +
  ints_get(s, 7986, 0) + ints_get(s, 7987, 0) + ints_get(s, 7988, 0) + ints_get(s, 7989, 0) +
  ints_get(s, 7990, 0) + ints_get(s, 7991, 0) + ints_get(s, 7992, 0) + ints_get(s, 7993, 0) +
  ints_get(s, 7994, 0) + ints_get(s, 7995, 0);

fn write_summary(s:ints, passed:int) -> ints =
  ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(
    s,
    7936, (passed == 46) ? 0 : 1),
    7937, passed),
    7938, 46),
    7939, 46 - passed),
    7940, 8),
    7941, 1),
    7942, 1329811027),  // "OCFS" = 0x4F434653
    7943, 1);

fn finalize(s:ints) -> ints =
  write_summary(s, sum_p(s));

fn main(s:ints) -> ints =
  finalize(run_45(s));
