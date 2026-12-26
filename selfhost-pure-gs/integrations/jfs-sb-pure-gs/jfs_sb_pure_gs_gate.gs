// Pure-GS zero-libc strict parser & security verifier for IBM JFS Superblock ("JFS1")
// Strict linear s:ints, no recursion, no nested iterate, no signed i32 bit-31 shifts.
// ABI: --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
// Summary tuple at s[7936..7943] (byte offset 31744).

fn b_get(s:ints, off:int) -> int = ints_get(s, off, 0);

fn le16(s:ints, off:int) -> int =
  b_get(s, off) + (b_get(s, off + 1) << 8);

fn is_pow2_512_4096(v:int) -> int =
  ((v == 512) || (v == 1024) || (v == 2048) || (v == 4096)) ? 1 : 0;

fn log2_512_4096(v:int) -> int =
  (v == 512) ? 9 : ((v == 1024) ? 10 : ((v == 2048) ? 11 : ((v == 4096) ? 12 : -1)));

fn check_magic(s:ints) -> int =
  ((b_get(s, 0) == 74) && (b_get(s, 1) == 70) && (b_get(s, 2) == 83) && (b_get(s, 3) == 49)) ? 1 : 0;

fn check_version(s:ints) -> int =
  (((le16(s, 4) == 1) || (le16(s, 4) == 2)) && (le16(s, 6) == 0)) ? 1 : 0;

fn check_bsize_pair(s:ints) -> int =
  ((le16(s, 18) == 0) &&
   (is_pow2_512_4096(le16(s, 16)) == 1) &&
   (log2_512_4096(le16(s, 16)) == le16(s, 20))) ? 1 : 0;

fn check_pbsize_pair(s:ints) -> int =
  ((le16(s, 26) == 0) &&
   (is_pow2_512_4096(le16(s, 24)) == 1) &&
   (log2_512_4096(le16(s, 24)) == le16(s, 28)) &&
   (le16(s, 24) <= le16(s, 16))) ? 1 : 0;

fn check_l2bfactor(s:ints) -> int =
  ((le16(s, 22) >= 0) && (le16(s, 22) <= 3) &&
   (le16(s, 22) == (le16(s, 20) - le16(s, 28)))) ? 1 : 0;

fn check_s_size_nonzero(s:ints) -> int =
  ((le16(s, 8) != 0) || (le16(s, 10) != 0) || (le16(s, 12) != 0) || (le16(s, 14) != 0)) ? 1 : 0;

fn check_s_size_cap(s:ints) -> int =
  ((le16(s, 14) == 0) && (le16(s, 12) == 0) && (le16(s, 10) < 16384)) ? 1 : 0;

fn check_s_size_align(s:ints) -> int =
  ((le16(s, 8) & ((1 << le16(s, 22)) - 1)) == 0) ? 1 : 0;

fn check_agsize(s:ints) -> int =
  (((le16(s, 32) != 0) || (le16(s, 34) != 0)) && (le16(s, 34) < 16384)) ? 1 : 0;

fn check_agsize_le_agg(s:ints) -> int =
  (le16(s, 34) <= (((le16(s, 10) << 16) + le16(s, 8)) >> (le16(s, 22) + 16))) ?
    ((((le16(s, 34) << 16) + le16(s, 32)) <= (((le16(s, 10) << 16) + le16(s, 8)) >> le16(s, 22))) ? 1 : 0) : 0;

fn check_state(s:ints) -> int =
  ((le16(s, 42) == 0) &&
   ((le16(s, 40) == 0) || (le16(s, 40) == 1) || (le16(s, 40) == 2) || (le16(s, 40) == 4))) ? 1 : 0;

fn check_uuid_nonzero(s:ints) -> int =
  ((b_get(s, 136) != 0) || (b_get(s, 137) != 0) || (b_get(s, 138) != 0) || (b_get(s, 139) != 0) ||
   (b_get(s, 140) != 0) || (b_get(s, 141) != 0) || (b_get(s, 142) != 0) || (b_get(s, 143) != 0) ||
   (b_get(s, 144) != 0) || (b_get(s, 145) != 0) || (b_get(s, 146) != 0) || (b_get(s, 147) != 0) ||
   (b_get(s, 148) != 0) || (b_get(s, 149) != 0) || (b_get(s, 150) != 0) || (b_get(s, 151) != 0)) ? 1 : 0;

fn pxd_len(s:ints, off:int) -> int =
  b_get(s, off) + (b_get(s, off + 1) << 8) + (b_get(s, off + 2) << 16);

fn pxd_addr_hi(s:ints, off:int) -> int =
  b_get(s, off + 3);

fn pxd_addr_lo_ok(s:ints, off:int) -> int =
  (le16(s, off + 6) < 16384) ? 1 : 0;

fn pxd_addr_lo(s:ints, off:int) -> int =
  le16(s, off + 4) + (le16(s, off + 6) << 16);

fn is_inlinelog(s:ints) -> int =
  ((le16(s, 36) & 8) != 0) ? 1 : 0;

fn check_log_bounds(s:ints) -> int =
  (is_inlinelog(s) == 1) ?
    (((pxd_len(s, 72) > 0) &&
      (pxd_len(s, 72) <= 131072) &&
      (pxd_addr_hi(s, 72) == 0) &&
      (pxd_addr_lo_ok(s, 72) == 1) &&
      (pxd_addr_lo(s, 72) > 0) &&
      (pxd_addr_lo(s, 72) <= (((le16(s, 10) << 16) + le16(s, 8)) >> le16(s, 22))) &&
      (pxd_len(s, 72) <= ((((le16(s, 10) << 16) + le16(s, 8)) >> le16(s, 22)) - pxd_addr_lo(s, 72))) &&
      (le16(s, 64) == 0) && (le16(s, 66) == 0)) ? 1 : 0) :
    (((le16(s, 64) != 0) || (le16(s, 66) != 0)) ? 1 : 0);

fn verify_jfs_sb(s:ints) -> int =
  ((check_magic(s) == 1) &&
   (check_version(s) == 1) &&
   (check_bsize_pair(s) == 1) &&
   (check_pbsize_pair(s) == 1) &&
   (check_l2bfactor(s) == 1) &&
   (check_s_size_nonzero(s) == 1) &&
   (check_s_size_cap(s) == 1) &&
   (check_s_size_align(s) == 1) &&
   (check_agsize(s) == 1) &&
   (check_agsize_le_agg(s) == 1) &&
   (check_state(s) == 1) &&
   (check_uuid_nonzero(s) == 1) &&
   (check_log_bounds(s) == 1)) ? 1 : 0;

fn z192(s:ints) -> ints =
  ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(
  ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(
  ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(
    s, 0, 0), 1, 0), 2, 0), 3, 0), 4, 0), 5, 0), 6, 0), 7, 0),
    8, 0), 9, 0), 10, 0), 11, 0), 12, 0), 13, 0), 14, 0), 15, 0),
    16, 0), 17, 0), 18, 0), 19, 0), 20, 0), 21, 0), 22, 0), 23, 0);

fn init_base_a(s:ints) -> ints =
  ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(
  ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(
    z192(s),
    0, 74), 1, 70), 2, 83), 3, 49),
    4, 2), 5, 0), 6, 0), 7, 0),
    8, 0), 9, 0), 10, 8), 11, 0),
    12, 0), 13, 0), 14, 0), 15, 0);

fn init_base_b(s:ints) -> ints =
  ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(
  ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(
    init_base_a(s),
    16, 0), 17, 16), 18, 0), 19, 0),
    20, 12), 21, 0),
    22, 3), 23, 0),
    24, 0), 25, 2), 26, 0), 27, 0),
    28, 9), 29, 0),
    30, 0), 31, 0);

fn init_base_c(s:ints) -> ints =
  ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(
  ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(
    init_base_b(s),
    32, 0), 33, 64), 34, 0), 35, 0),
    36, 8), 37, 0), 38, 0), 39, 0),
    40, 0), 41, 0), 42, 0), 43, 0),
    64, 0), 65, 0), 66, 0), 67, 0);

fn init_base(s:ints) -> ints =
  ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(
  ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(
    init_base_c(s),
    72, 0), 73, 4), 74, 0), 75, 0),
    76, 0), 77, 16), 78, 0), 79, 0),
    136, 17), 137, 34), 138, 51), 139, 68),
    140, 85), 141, 102), 142, 119), 143, 136);

fn record_res(s:ints, idx:int, ok:int) -> ints =
  ints_set(s, 7950 + idx, ok);

fn rec_cur(s:ints, idx:int, exp:int) -> ints =
  record_res(s, idx, (verify_jfs_sb(s) == exp) ? 1 : 0);

fn test1(s:ints, idx:int, off:int, val:int, exp:int) -> ints =
  ints_set(rec_cur(ints_set(s, off, val), idx, exp), off, ints_get(s, off, 0));

fn t_set2(s:ints, o1:int, v1:int, o2:int, v2:int, idx:int, exp:int) -> ints =
  ints_set(
    ints_set(
      rec_cur(ints_set(ints_set(s, o1, v1), o2, v2), idx, exp),
      o2, ints_get(s, o2, 0)),
    o1, ints_get(s, o1, 0));

fn run_p1(s:ints) -> ints =
  test1(
  test1(
  test1(
  test1(
  test1(
  test1(
  test1(
  test1(
  test1(
    rec_cur(init_base(s), 0, 1),
    1, 4, 1, 1),
    2, 40, 1, 1),
    3, 40, 2, 1),
    4, 40, 4, 1),
    5, 0, 88, 0),
    6, 1, 88, 0),
    7, 2, 88, 0),
    8, 3, 50, 0),
    9, 4, 0, 0);

fn run_p2(s:ints) -> ints =
  test1(
  test1(
  test1(
  test1(
  test1(
  test1(
  test1(
  test1(
  test1(
  test1(
    run_p1(s),
    10, 4, 3, 0),
    11, 6, 1, 0),
    12, 17, 0, 0),
    13, 17, 1, 0),
    14, 17, 12, 0),
    15, 17, 32, 0),
    16, 20, 11, 0),
    17, 25, 1, 0),
    18, 25, 6, 0),
    19, 28, 10, 0);

fn run_p3(s:ints) -> ints =
  test1(
  test1(
  test1(
  test1(
  test1(
  test1(
  test1(
  test1(
  test1(
  test1(
    run_p2(s),
    20, 22, 2, 0),
    21, 22, 4, 0),
    22, 25, 16, 0),
    23, 40, 0, 1),
    24, 10, 0, 0),
    25, 14, 1, 0),
    26, 12, 1, 0),
    27, 11, 64, 0),
    28, 8, 3, 0),
    29, 33, 0, 0);

fn run_p4(s:ints) -> ints =
  test1(
  test1(
  test1(
  test1(
  test1(
  test1(
  test1(
  test1(
  test1(
  test1(
    run_p3(s),
    30, 34, 16, 0),
    31, 35, 64, 0),
    32, 40, 3, 0),
    33, 40, 5, 0),
    34, 40, 8, 0),
    35, 42, 1, 0),
    36, 73, 0, 0),
    37, 74, 3, 0),
    38, 75, 1, 0),
    39, 77, 0, 0);

fn run_p5(s:ints) -> ints =
  t_set2(
  t_set2(
  test1(
  test1(
  test1(
    run_p4(s),
    40, 78, 1, 0),
    41, 64, 1, 0),
    42, 36, 0, 0),
    36, 0, 64, 1, 43, 1),
    17, 4, 20, 10, 44, 0);

fn zero_uuid(s:ints) -> ints =
  ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(
    s, 136, 0), 137, 0), 138, 0), 139, 0), 140, 0), 141, 0), 142, 0), 143, 0);

fn set_geom_512(s:ints) -> ints =
  ints_set(ints_set(ints_set(ints_set(
    s, 17, 2), 20, 9), 22, 0), 77, 16);

fn set_geom_1024(s:ints) -> ints =
  ints_set(ints_set(ints_set(ints_set(
    s, 17, 4), 20, 10), 22, 1), 77, 16);

fn run_p6(s:ints) -> ints =
  rec_cur(set_geom_1024(init_base(
    rec_cur(set_geom_512(init_base(
      rec_cur(zero_uuid(init_base(run_p5(s))), 45, 0)
    )), 46, 1)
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
    7940, 16),
    7941, 1),
    7942, 1246122801),
    7943, 1);

fn finalize(s:ints) -> ints =
  write_summary(s, sum_p(s));

fn main(s:ints) -> ints =
  finalize(run_p6(s));
