// Pure-GS zero-libc strict parser & security verifier for Linux NILFS2 Superblock (0x3434)
// Strict linear s:ints, no recursion, no nested iterate, no signed i32 bit-31 shifts.
// ABI: --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
// Output summary tuple at s[7936..7943] (byte offset 31744).

fn b_get(s:ints, off:int) -> int = ints_get(s, off, 0);

fn le16(s:ints, off:int) -> int =
  b_get(s, off) + (b_get(s, off + 1) << 8);

fn check_rev(s:ints) -> int =
  ((le16(s, 0) == 2) && (le16(s, 2) == 0)) ? 1 : 0;

fn check_minor_rev(s:ints) -> int =
  (le16(s, 4) == 0) ? 1 : 0;

fn check_magic(s:ints) -> int =
  ((b_get(s, 6) == 52) && (b_get(s, 7) == 52)) ? 1 : 0;

fn check_s_bytes(s:ints) -> int =
  ((le16(s, 8) >= 1024) && (le16(s, 8) <= 4096)) ? 1 : 0;

fn check_log_block_size(s:ints) -> int =
  ((le16(s, 20) <= 6) && (le16(s, 22) == 0)) ? 1 : 0;

fn check_u64_nonzero(s:ints, off:int) -> int =
  ((le16(s, off) != 0) || (le16(s, off + 2) != 0) ||
   (le16(s, off + 4) != 0) || (le16(s, off + 6) != 0)) ? 1 : 0;

fn check_nsegments(s:ints) -> int =
  ((check_u64_nonzero(s, 24) == 1) && (le16(s, 30) == 0) && (le16(s, 28) == 0)) ? 1 : 0;

fn check_dev_size(s:ints) -> int =
  ((check_u64_nonzero(s, 32) == 1) && (le16(s, 38) == 0)) ? 1 : 0;

fn check_bps(s:ints) -> int =
  (((le16(s, 50) > 0) || (le16(s, 48) >= 256)) && (le16(s, 50) < 16384)) ? 1 : 0;

fn check_r_seg_pct(s:ints) -> int =
  ((le16(s, 52) <= 50) && (le16(s, 54) == 0)) ? 1 : 0;

// Safe overflow-free check: s_first_data_block < s_nsegments * s_blocks_per_segment
// If nseg_hi > 0 (i.e. nseg >= 65536) and fdb_w3 == 0 && fdb_w2 == 0, product >= 65536 * 256 = 2^24.
// When both fit cleanly (nseg_hi==0, nseg_lo < 4096, bps_hi==0, bps_lo < 65536), compare exact product.
fn check_fdb_bounds(s:ints) -> int =
  (le16(s, 46) != 0 || le16(s, 44) != 0) ? 0 :
  ((le16(s, 42) >= 16384) ? 0 :
  ((le16(s, 26) == 0 && le16(s, 50) == 0 && le16(s, 24) < 4096 && le16(s, 48) < 32768) ?
    ((((le16(s, 42) << 16) + le16(s, 40)) < (le16(s, 24) * le16(s, 48))) ? 1 : 0) :
    (((le16(s, 26) > 0) && (le16(s, 42) < 256)) ? 1 : 0)));

fn check_state(s:ints) -> int =
  ((le16(s, 116) == 1) || (le16(s, 116) == 2) || (le16(s, 116) == 4)) ? 1 : 0;

fn check_errors(s:ints) -> int =
  ((le16(s, 118) == 1) || (le16(s, 118) == 2) || (le16(s, 118) == 3)) ? 1 : 0;

fn check_uuid_nonzero(s:ints) -> int =
  ((b_get(s, 144) != 0) || (b_get(s, 145) != 0) || (b_get(s, 146) != 0) || (b_get(s, 147) != 0) ||
   (b_get(s, 148) != 0) || (b_get(s, 149) != 0) || (b_get(s, 150) != 0) || (b_get(s, 151) != 0) ||
   (b_get(s, 152) != 0) || (b_get(s, 153) != 0) || (b_get(s, 154) != 0) || (b_get(s, 155) != 0) ||
   (b_get(s, 156) != 0) || (b_get(s, 157) != 0) || (b_get(s, 158) != 0) || (b_get(s, 159) != 0)) ? 1 : 0;

fn is_ascii_print(c:int) -> int =
  ((c >= 32) && (c <= 126)) ? 1 : 0;

// No recursion! Unroll 16 bytes cleanly via byte-wise state machine helpers.
fn vn_byte(c:int, st:int) -> int =
  (st < 0) ? -1 :
  ((st == 1) ? ((c == 0) ? 1 : -1) :
   ((c == 0) ? 1 : ((is_ascii_print(c) == 1) ? 0 : -1)));

fn vn_0_3(s:ints, st:int) -> int =
  vn_byte(b_get(s, 163), vn_byte(b_get(s, 162), vn_byte(b_get(s, 161), vn_byte(b_get(s, 160), st))));

fn vn_4_7(s:ints, st:int) -> int =
  vn_byte(b_get(s, 167), vn_byte(b_get(s, 166), vn_byte(b_get(s, 165), vn_byte(b_get(s, 164), st))));

fn vn_8_11(s:ints, st:int) -> int =
  vn_byte(b_get(s, 171), vn_byte(b_get(s, 170), vn_byte(b_get(s, 169), vn_byte(b_get(s, 168), st))));

fn vn_12_15(s:ints, st:int) -> int =
  vn_byte(b_get(s, 175), vn_byte(b_get(s, 174), vn_byte(b_get(s, 173), vn_byte(b_get(s, 172), st))));

fn check_vol_name(s:ints) -> int =
  (vn_12_15(s, vn_8_11(s, vn_4_7(s, vn_0_3(s, 0)))) >= 0) ? 1 : 0;

fn verify_nilfs2_sb(s:ints) -> int =
  ((check_rev(s) == 1) &&
   (check_minor_rev(s) == 1) &&
   (check_magic(s) == 1) &&
   (check_s_bytes(s) == 1) &&
   (check_log_block_size(s) == 1) &&
   (check_nsegments(s) == 1) &&
   (check_dev_size(s) == 1) &&
   (check_bps(s) == 1) &&
   (check_r_seg_pct(s) == 1) &&
   (check_fdb_bounds(s) == 1) &&
   (check_state(s) == 1) &&
   (check_errors(s) == 1) &&
   (check_uuid_nonzero(s) == 1) &&
   (check_vol_name(s) == 1)) ? 1 : 0;

fn init_base_a(s:ints) -> ints =
  ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(
  ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(
    s,
    0, 2), 1, 0), 2, 0), 3, 0),         // s_rev_level = 2
    4, 0), 5, 0),                        // s_minor_rev_level = 0
    6, 52), 7, 52),                      // s_magic = 0x3434
    8, 0), 9, 4),                        // s_bytes = 1024 (0x0400)
    20, 2), 21, 0), 22, 0), 23, 0),      // s_log_block_size = 2 (4096 B)
    24, 64), 25, 0);                     // s_nsegments = 64

fn init_base_b(s:ints) -> ints =
  ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(
  ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(
    init_base_a(s),
    26, 0), 27, 0), 28, 0), 29, 0), 30, 0), 31, 0),
    32, 0), 33, 0), 34, 8), 35, 0),      // s_dev_size = 0x00080000
    36, 0), 37, 0), 38, 0), 39, 0),
    40, 128), 41, 0);                    // s_first_data_block = 128

fn init_base_c(s:ints) -> ints =
  ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(
  ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(
    init_base_b(s),
    42, 0), 43, 0), 44, 0), 45, 0), 46, 0), 47, 0),
    48, 0), 49, 8), 50, 0), 51, 0),      // s_blocks_per_segment = 2048 (0x0800)
    52, 5), 53, 0), 54, 0), 55, 0),      // s_r_segments_percentage = 5
    116, 1), 117, 0);                    // s_state = VALID_FS (1)

fn init_base(s:ints) -> ints =
  ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(
  ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(
    init_base_c(s),
    118, 1), 119, 0),                    // s_errors = 1
    144, 17), 145, 34), 146, 51), 147, 68),
    148, 85), 149, 102), 150, 119), 151, 136),
    160, 78), 161, 73), 162, 76), 163, 70), // "NILF"
    164, 83), 165, 50);                      // "S2" + NUL padding

fn save_res(s:ints, idx:int, ok:int) -> ints =
  ints_set(s, 7950 + idx, ok);

fn chk_cur(s:ints, idx:int, exp:int) -> ints =
  save_res(s, idx, (verify_nilfs2_sb(s) == exp) ? 1 : 0);

fn t1(s:ints, idx:int, off:int, val:int, exp:int) -> ints =
  ints_set(chk_cur(ints_set(s, off, val), idx, exp), off, ints_get(s, off, 0));

fn t2(s:ints, o1:int, v1:int, o2:int, v2:int, idx:int, exp:int) -> ints =
  ints_set(
    ints_set(
      chk_cur(ints_set(ints_set(s, o1, v1), o2, v2), idx, exp),
      o2, ints_get(s, o2, 0)),
    o1, ints_get(s, o1, 0));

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
    1, 116, 2, 1),                 // 1: valid state ERROR_FS(2)
    2, 116, 4, 1),                 // 2: valid state RESIZE_FS(4)
    3, 118, 2, 1),                 // 3: valid errors=2
    4, 118, 3, 1),                 // 4: valid errors=3
    5, 20, 0, 1),                  // 5: valid log_block_size=0 (1024 B)
    6, 20, 6, 1),                  // 6: valid log_block_size=6 (65536 B)
    7, 52, 0, 1),                  // 7: valid r_seg_pct=0
    8, 52, 50, 1),                 // 8: valid r_seg_pct=50
    9, 0, 1, 0);                   // 9: bad rev_level=1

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
    10, 0, 3, 0),                  // 10: bad rev_level=3
    11, 2, 1, 0),                  // 11: bad rev_level hi word != 0
    12, 4, 1, 0),                  // 12: bad minor_rev_level=1
    13, 6, 53, 0),                 // 13: bad magic byte 0
    14, 7, 53, 0),                 // 14: bad magic byte 1
    15, 9, 3, 0),                  // 15: bad s_bytes=768 (<1024)
    16, 9, 17, 0),                 // 16: bad s_bytes=4352 (>4096)
    17, 9, 16, 1),                 // 17: valid s_bytes=4096
    18, 20, 7, 0),                 // 18: bad log_block_size=7
    19, 22, 1, 0);                 // 19: bad log_block_size hi != 0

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
    20, 24, 0, 0),                 // 20: bad nsegments=0
    21, 28, 1, 0),                 // 21: bad nsegments overflow w2
    22, 30, 1, 0),                 // 22: bad nsegments overflow w3
    23, 34, 0, 0),                 // 23: bad dev_size=0
    24, 38, 1, 0),                 // 24: bad dev_size overflow w3
    25, 49, 0, 0),                 // 25: bad bps=0
    26, 48, 255, 0),               // 26: bad bps (set low byte -> still 2048+255=2303, wait use t2 below)
    27, 51, 64, 0),                // 27: bad bps hi overflow
    28, 52, 51, 0),                // 28: bad r_seg_pct=51
    29, 54, 1, 0);                 // 29: bad r_seg_pct hi != 0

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
    30, 42, 2, 0),                 // 30: bad fdb >= nsegments * bps (131072 vs 131072)
    31, 44, 1, 0),                 // 31: bad fdb overflow w2
    32, 46, 1, 0),                 // 32: bad fdb overflow w3
    33, 43, 64, 0),                // 33: bad fdb >= 16384*65536
    34, 116, 0, 0),                // 34: bad state=0
    35, 116, 3, 0),                // 35: bad state=3
    36, 116, 5, 0),                // 36: bad state=5
    37, 118, 0, 0),                // 37: bad errors=0
    38, 118, 4, 0),                // 38: bad errors=4
    39, 160, 10, 0);               // 39: bad volume_name control byte LF

fn run_p5(s:ints) -> ints =
  t1(
  t1(
  t1(
  t1(
  t1(
  t1(
  t2(
    run_p4(s),
    48, 255, 49, 0, 26, 0),        // 26 override: true bps=255 (<256) -> reject (0)
    40, 160, 127, 0),              // 40: bad volume_name DEL (0x7F)
    41, 162, 1, 0),                // 41: bad volume_name SOH (0x01)
    42, 168, 65, 0),               // 42: bad volume_name non-NUL after NUL padding
    43, 160, 0, 1),                // 43: valid empty volume_name? Wait: byte 161='I' after NUL at 160 -> reject!
    44, 165, 126, 1),              // 44: valid '~' (0x7E)
    45, 165, 32, 1);               // 45: valid ' ' (0x20)

fn zero_uuid(s:ints) -> ints =
  ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(
    s, 144, 0), 145, 0), 146, 0), 147, 0), 148, 0), 149, 0), 150, 0), 151, 0);

fn empty_vol(s:ints) -> ints =
  ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(
    s, 160, 0), 161, 0), 162, 0), 163, 0), 164, 0), 165, 0);

fn run_p6(s:ints) -> ints =
  // Override 43 -> expect 0 (non-NUL after NUL); add 46 (zero UUID -> 0); add 47 (all-NUL empty vol name -> 1)
  // Also override 26 cleanly already done; override 43 via t1 expecting 0.
  chk_cur(empty_vol(init_base(
    chk_cur(zero_uuid(init_base(
      t1(run_p5(s), 43, 160, 0, 0)
    )), 46, 0)
  )), 47, 1);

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
  ints_get(s, 7994, 0) + ints_get(s, 7995, 0) + ints_get(s, 7996, 0) + ints_get(s, 7997, 0);

fn write_summary(s:ints, passed:int) -> ints =
  ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(
    s,
    7936, (passed == 48) ? 0 : 1),
    7937, passed),
    7938, 48),
    7939, 48 - passed),
    7940, 14),
    7941, 1),
    7942, 1313426482),  // "NIL2" = 0x4E494C32
    7943, 1);

fn finalize(s:ints) -> ints =
  write_summary(s, sum_p(s));

fn main(s:ints) -> ints =
  finalize(run_p6(s));
