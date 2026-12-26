// Pure-GS zero-libc strict parser & security verifier for Red Hat GFS2 Superblock (BE 0x01161970)
// Strict linear s:ints, no recursion, no nested iterate, no signed i32 bit-31 shifts.
// ABI: --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
// Output summary tuple at s[7936..7943] (byte offset 31744).

fn b_get(s:ints, off:int) -> int = ints_get(s, off, 0);

fn be16(s:ints, off:int) -> int =
  (b_get(s, off) << 8) + b_get(s, off + 1);

fn be32_hi(s:ints, off:int) -> int = be16(s, off);
fn be32_lo(s:ints, off:int) -> int = be16(s, off + 2);

fn is_pow2_512_4096(v:int) -> int =
  ((v == 512) || (v == 1024) || (v == 2048) || (v == 4096)) ? 1 : 0;

fn log2_512_4096(v:int) -> int =
  (v == 512) ? 9 : ((v == 1024) ? 10 : ((v == 2048) ? 11 : ((v == 4096) ? 12 : -1)));

fn check_mh_magic(s:ints) -> int =
  ((b_get(s, 0) == 1) && (b_get(s, 1) == 22) && (b_get(s, 2) == 25) && (b_get(s, 3) == 112)) ? 1 : 0;

fn check_mh_type(s:ints) -> int =
  ((be32_hi(s, 4) == 0) && (be32_lo(s, 4) == 1)) ? 1 : 0;

fn check_mh_format(s:ints) -> int =
  ((be32_hi(s, 16) == 0) && (be32_lo(s, 16) == 100)) ? 1 : 0;

fn check_mh_jid(s:ints) -> int =
  ((be32_hi(s, 20) == 0) && (be32_lo(s, 20) == 0)) ? 1 : 0;

fn check_fs_format(s:ints) -> int =
  ((be32_hi(s, 24) == 0) && ((be32_lo(s, 24) == 1801) || (be32_lo(s, 24) == 1802))) ? 1 : 0;

fn check_mh_multihost(s:ints) -> int =
  ((be32_hi(s, 28) == 0) && (be32_lo(s, 28) == 1900)) ? 1 : 0;

fn check_pads(s:ints) -> int =
  ((be32_hi(s, 32) == 0) && (be32_lo(s, 32) == 0) &&
   (be32_hi(s, 44) == 0) && (be32_lo(s, 44) == 0)) ? 1 : 0;

fn check_bsize_pair(s:ints) -> int =
  ((be32_hi(s, 36) == 0) &&
   (is_pow2_512_4096(be32_lo(s, 36)) == 1) &&
   (be32_hi(s, 40) == 0) &&
   (log2_512_4096(be32_lo(s, 36)) == be32_lo(s, 40))) ? 1 : 0;

fn u64_nonzero(s:ints, off:int) -> int =
  ((be16(s, off) != 0) || (be16(s, off + 2) != 0) ||
   (be16(s, off + 4) != 0) || (be16(s, off + 6) != 0)) ? 1 : 0;

fn u64_no_msb_overflow(s:ints, off:int) -> int =
  (b_get(s, off) < 128) ? 1 : 0;

fn check_dirs(s:ints) -> int =
  ((u64_nonzero(s, 56) == 1) && (u64_no_msb_overflow(s, 56) == 1) &&
   (u64_nonzero(s, 72) == 1) && (u64_no_msb_overflow(s, 72) == 1)) ? 1 : 0;

fn all_zero_4(s:ints, off:int) -> int =
  ((b_get(s, off) == 0) && (b_get(s, off + 1) == 0) &&
   (b_get(s, off + 2) == 0) && (b_get(s, off + 3) == 0)) ? 1 : 0;

fn all_zero_16(s:ints, off:int) -> int =
  ((all_zero_4(s, off) == 1) && (all_zero_4(s, off + 4) == 1) &&
   (all_zero_4(s, off + 8) == 1) && (all_zero_4(s, off + 12) == 1)) ? 1 : 0;

fn all_zero_48(s:ints, off:int) -> int =
  ((all_zero_16(s, off) == 1) && (all_zero_16(s, off + 16) == 1) && (all_zero_16(s, off + 32) == 1)) ? 1 : 0;

fn is_lock_prefix(s:ints) -> int =
  ((b_get(s, 80) == 108) && (b_get(s, 81) == 111) && (b_get(s, 82) == 99) &&
   (b_get(s, 83) == 107) && (b_get(s, 84) == 95)) ? 1 : 0;

fn is_lock_nolock(s:ints) -> int =
  ((is_lock_prefix(s) == 1) &&
   (b_get(s, 85) == 110) && (b_get(s, 86) == 111) && (b_get(s, 87) == 108) &&
   (b_get(s, 88) == 111) && (b_get(s, 89) == 99) && (b_get(s, 90) == 107) &&
   (b_get(s, 91) == 0) && (all_zero_4(s, 92) == 1) && (all_zero_48(s, 96) == 1)) ? 1 : 0;

fn is_lock_dlm(s:ints) -> int =
  ((is_lock_prefix(s) == 1) &&
   (b_get(s, 85) == 100) && (b_get(s, 86) == 108) && (b_get(s, 87) == 109) &&
   (all_zero_4(s, 88) == 1) && (all_zero_4(s, 92) == 1) && (all_zero_48(s, 96) == 1)) ? 1 : 0;

fn check_lockproto(s:ints) -> int =
  ((is_lock_nolock(s) == 1) || (is_lock_dlm(s) == 1)) ? 1 : 0;

fn is_ascii_print(c:int) -> int =
  ((c >= 32) && (c <= 126)) ? 1 : 0;

fn lt_byte(c:int, st:int) -> int =
  (st < 0) ? -1 :
  ((st == 1) ? ((c == 0) ? 1 : -1) :
   ((c == 0) ? 1 : ((is_ascii_print(c) == 1) ? 0 : -1)));

fn lt_4(s:ints, off:int, st:int) -> int =
  lt_byte(b_get(s, off + 3), lt_byte(b_get(s, off + 2), lt_byte(b_get(s, off + 1), lt_byte(b_get(s, off), st))));

fn lt_16(s:ints, off:int, st:int) -> int =
  lt_4(s, off + 12, lt_4(s, off + 8, lt_4(s, off + 4, lt_4(s, off, st))));

fn check_locktable(s:ints) -> int =
  (lt_16(s, 192, lt_16(s, 176, lt_16(s, 160, lt_16(s, 144, 0)))) >= 0) ? 1 : 0;

fn check_uuid_nonzero(s:ints) -> int =
  ((all_zero_16(s, 208) == 0)) ? 1 : 0;

fn verify_gfs2_sb(s:ints) -> int =
  ((check_mh_magic(s) == 1) &&
   (check_mh_type(s) == 1) &&
   (check_mh_format(s) == 1) &&
   (check_mh_jid(s) == 1) &&
   (check_fs_format(s) == 1) &&
   (check_mh_multihost(s) == 1) &&
   (check_pads(s) == 1) &&
   (check_bsize_pair(s) == 1) &&
   (check_dirs(s) == 1) &&
   (check_lockproto(s) == 1) &&
   (check_locktable(s) == 1) &&
   (check_uuid_nonzero(s) == 1)) ? 1 : 0;

fn init_base_a(s:ints) -> ints =
  ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(
  ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(
    s,
    0, 1), 1, 22), 2, 25), 3, 112),
    4, 0), 5, 0), 6, 0), 7, 1),
    16, 0), 17, 0), 18, 0), 19, 100),
    24, 0), 25, 0), 26, 7), 27, 9);

fn init_base_b(s:ints) -> ints =
  ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(
  ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(
    init_base_a(s),
    28, 0), 29, 0), 30, 7), 31, 108),
    36, 0), 37, 0), 38, 16), 39, 0),
    40, 0), 41, 0), 42, 0), 43, 12),
    62, 0), 63, 25),
    78, 0), 79, 26);

fn init_base_c(s:ints) -> ints =
  ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(
  ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(
    init_base_b(s),
    80, 108), 81, 111), 82, 99), 83, 107), 84, 95),
    85, 110), 86, 111), 87, 108), 88, 111), 89, 99), 90, 107),
    144, 99), 145, 108), 146, 58), 147, 102), 148, 115);

fn init_base(s:ints) -> ints =
  ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(
    init_base_c(s),
    208, 17), 209, 34), 210, 51), 211, 68),
    212, 85), 213, 102), 214, 119), 215, 136);

fn save_res(s:ints, idx:int, ok:int) -> ints =
  ints_set(s, 7950 + idx, ok);

fn chk_cur(s:ints, idx:int, exp:int) -> ints =
  save_res(s, idx, (verify_gfs2_sb(s) == exp) ? 1 : 0);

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
    chk_cur(init_base(s), 0, 1),
    1, 27, 10, 1),
    2, 0, 2, 0),
    3, 1, 23, 0),
    4, 2, 26, 0),
    5, 3, 113, 0),
    6, 7, 2, 0),
    7, 7, 0, 0),
    8, 5, 1, 0),
    9, 19, 101, 0);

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
    10, 19, 99, 0),
    11, 17, 1, 0),
    12, 23, 1, 0),
    13, 27, 8, 0),
    14, 27, 11, 0),
    15, 25, 1, 0),
    16, 31, 109, 0),
    17, 31, 107, 0),
    18, 35, 1, 0),
    19, 47, 1, 0);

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
    20, 38, 0, 0),
    21, 38, 1, 0),
    22, 38, 12, 0),
    23, 38, 32, 0),
    24, 37, 1, 0),
    25, 43, 11, 0),
    26, 41, 1, 0),
    27, 63, 0, 0),
    28, 56, 128, 0),
    29, 79, 0, 0);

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
    30, 72, 128, 0),
    31, 80, 120, 0),
    32, 85, 120, 0),
    33, 91, 65, 0),
    34, 140, 1, 0),
    35, 144, 10, 0),
    36, 144, 127, 0),
    37, 146, 1, 0),
    38, 150, 65, 0),
    39, 144, 0, 0);

fn set_dlm(s:ints) -> ints =
  ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(
    s, 85, 100), 86, 108), 87, 109), 88, 0), 89, 0), 90, 0);

fn set_bsize(s:ints, b_hi:int, shift:int) -> ints =
  ints_set(ints_set(s, 38, b_hi), 43, shift);

fn zero_uuid(s:ints) -> ints =
  ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(
    s, 208, 0), 209, 0), 210, 0), 211, 0), 212, 0), 213, 0), 214, 0), 215, 0);

fn empty_lt(s:ints) -> ints =
  ints_set(ints_set(ints_set(ints_set(ints_set(
    s, 144, 0), 145, 0), 146, 0), 147, 0), 148, 0);

fn run_40(s:ints) -> ints = chk_cur(set_dlm(init_base(run_p4(s))), 40, 1);
fn run_41(s:ints) -> ints = chk_cur(set_bsize(init_base(run_40(s)), 2, 9), 41, 1);
fn run_42(s:ints) -> ints = chk_cur(set_bsize(init_base(run_41(s)), 4, 10), 42, 1);
fn run_43(s:ints) -> ints = chk_cur(set_bsize(init_base(run_42(s)), 8, 11), 43, 1);
fn run_44(s:ints) -> ints = chk_cur(zero_uuid(init_base(run_43(s))), 44, 0);
fn run_45(s:ints) -> ints = chk_cur(ints_set(set_dlm(init_base(run_44(s))), 88, 65), 45, 0);
fn run_46(s:ints) -> ints = t1(init_base(run_45(s)), 46, 200, 1, 0);
fn run_p6(s:ints) -> ints = chk_cur(empty_lt(init_base(run_46(s))), 47, 1);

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
    7940, 12),
    7941, 1),
    7942, 1195791154),
    7943, 1);

fn finalize(s:ints) -> ints =
  write_summary(s, sum_p(s));

fn main(s:ints) -> ints =
  finalize(run_p6(s));
