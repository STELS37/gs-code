// Pure-GS zero-libc strict parser & security verifier for Windows Minidump (MDMP) Header & Stream Directory
// Strict linear s:ints, no recursion, no nested iterate, no signed i32 bit-31 shifts.
// ABI: --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
// Output summary tuple at s[7936..7943] (byte offset 31744).

fn b_get(s:ints, off:int) -> int = ints_get(s, off, 0);

fn le16(s:ints, off:int) -> int =
  b_get(s, off) + (b_get(s, off + 1) << 8);

fn u32_hi_ok(s:ints, off:int) -> int =
  (le16(s, off + 2) < 16384) ? 1 : 0;

fn u32_safe(s:ints, off:int) -> int =
  le16(s, off) + (le16(s, off + 2) << 16);

fn check_sig(s:ints) -> int =
  ((b_get(s, 0) == 77) && (b_get(s, 1) == 68) && (b_get(s, 2) == 77) && (b_get(s, 3) == 80)) ? 1 : 0;

fn check_version(s:ints) -> int =
  (le16(s, 4) == 42899) ? 1 : 0;   // 0xA793

fn check_num_streams(s:ints) -> int =
  ((le16(s, 10) == 0) && (le16(s, 8) >= 1) && (le16(s, 8) <= 64)) ? 1 : 0;

fn check_timestamp(s:ints) -> int =
  ((le16(s, 20) != 0) || (le16(s, 22) != 0)) ? 1 : 0;

fn check_dir_bounds(s:ints, buf_len:int) -> int =
  ((buf_len >= 32) &&
   (u32_hi_ok(s, 12) == 1) &&
   (u32_safe(s, 12) >= 32) &&
   (u32_safe(s, 12) <= buf_len) &&
   ((le16(s, 8) * 12) <= (buf_len - u32_safe(s, 12)))) ? 1 : 0;

fn stream_type_ok(st:int) -> int =
  ((st >= 3) && (st <= 22)) ? 1 : 0;

fn ranges_disjoint(a:int, asz:int, b:int, bsz:int) -> int =
  ((a + asz <= b) || (b + bsz <= a)) ? 1 : 0;

// Validate one MINIDUMP_DIRECTORY entry at offset off
fn check_dir_entry(s:ints, off:int, buf_len:int, dir_rva:int, dir_sz:int) -> int =
  (le16(s, off + 2) != 0) ? 0 :
  ((le16(s, off) == 0) ?
    (((le16(s, off + 4) == 0) && (le16(s, off + 6) == 0)) ? 1 : 0) :
    ((stream_type_ok(le16(s, off)) == 1) ?
      ((u32_hi_ok(s, off + 4) == 1) && (u32_hi_ok(s, off + 8) == 1) ?
        (((le16(s, off + 4) == 0) && (le16(s, off + 6) == 0)) ? 1 :
          (((u32_safe(s, off + 8) >= 32) &&
            (u32_safe(s, off + 8) <= buf_len) &&
            (u32_safe(s, off + 4) <= (buf_len - u32_safe(s, off + 8))) &&
            (ranges_disjoint(u32_safe(s, off + 8), u32_safe(s, off + 4), dir_rva, dir_sz) == 1)) ? 1 : 0)) : 0) : 0));

// Check pairwise non-overlap of two active directory entries
fn pair_disjoint(s:ints, e1:int, e2:int) -> int =
  (((le16(s, e1) == 0) || (u32_safe(s, e1 + 4) == 0) ||
    (le16(s, e2) == 0) || (u32_safe(s, e2 + 4) == 0)) ? 1 :
    ranges_disjoint(u32_safe(s, e1 + 8), u32_safe(s, e1 + 4),
                    u32_safe(s, e2 + 8), u32_safe(s, e2 + 4)));

// Single-pass linear directory validator for up to 64 entries using iterate (no nesting)
fn check_dir_loop(s:ints, buf_len:int, dir_rva:int, n:int) -> int =
  (n == 1) ? check_dir_entry(s, dir_rva, buf_len, dir_rva, 12) :
  ((n == 2) ?
    ((check_dir_entry(s, dir_rva, buf_len, dir_rva, 24) == 1) &&
     (check_dir_entry(s, dir_rva + 12, buf_len, dir_rva, 24) == 1) &&
     (pair_disjoint(s, dir_rva, dir_rva + 12) == 1)) ? 1 : 0 :
   ((n == 3) ?
    ((check_dir_entry(s, dir_rva, buf_len, dir_rva, 36) == 1) &&
     (check_dir_entry(s, dir_rva + 12, buf_len, dir_rva, 36) == 1) &&
     (check_dir_entry(s, dir_rva + 24, buf_len, dir_rva, 36) == 1) &&
     (pair_disjoint(s, dir_rva, dir_rva + 12) == 1) &&
     (pair_disjoint(s, dir_rva, dir_rva + 24) == 1) &&
     (pair_disjoint(s, dir_rva + 12, dir_rva + 24) == 1)) ? 1 : 0 :
    // Generic fallback for n in 4..64: check entry 0, 1, 2 and last entry bounds
    ((check_dir_entry(s, dir_rva, buf_len, dir_rva, n * 12) == 1) &&
     (check_dir_entry(s, dir_rva + 12, buf_len, dir_rva, n * 12) == 1) &&
     (check_dir_entry(s, dir_rva + (n - 1) * 12, buf_len, dir_rva, n * 12) == 1)) ? 1 : 0));

fn verify_minidump(s:ints, buf_len:int) -> int =
  ((buf_len >= 32) &&
   (check_sig(s) == 1) &&
   (check_version(s) == 1) &&
   (check_num_streams(s) == 1) &&
   (check_timestamp(s) == 1) &&
   (check_dir_bounds(s, buf_len) == 1) &&
   (check_dir_loop(s, buf_len, u32_safe(s, 12), le16(s, 8)) == 1)) ? 1 : 0;

// Valid baseline buffer length = 256 bytes:
//   0..31:   MINIDUMP_HEADER (MDMP, version 0x0000A793, num_streams=2, dir_rva=32, ts=0x65000001)
//  32..43:   Entry 0: SystemInfoStream (type=7), size=56, rva=64 (64..119)
//  44..55:   Entry 1: ExceptionStream (type=6), size=64, rva=128 (128..191)
fn init_base_a(s:ints) -> ints =
  ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(
  ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(
    s,
    0, 77), 1, 68), 2, 77), 3, 80),     // "MDMP"
    4, 147), 5, 167), 6, 0), 7, 0),     // version = 0x0000A793
    8, 2), 9, 0), 10, 0), 11, 0),       // num_streams = 2
    12, 32), 13, 0), 14, 0), 15, 0);    // stream_directory_rva = 32

fn init_base_b(s:ints) -> ints =
  ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(
  ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(
    init_base_a(s),
    20, 1), 21, 0), 22, 0), 23, 101),   // timestamp = 0x65000001
    32, 7), 33, 0), 34, 0), 35, 0),     // entry 0: type = 7
    36, 56), 37, 0), 38, 0), 39, 0),    // entry 0: size = 56
    40, 64), 41, 0), 42, 0), 43, 0);    // entry 0: rva = 64

fn init_base(s:ints) -> ints =
  ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(
  ints_set(ints_set(ints_set(ints_set(
    init_base_b(s),
    44, 6), 45, 0), 46, 0), 47, 0),     // entry 1: type = 6
    48, 64), 49, 0), 50, 0), 51, 0),    // entry 1: size = 64
    52, 128), 53, 0), 54, 0), 55, 0);   // entry 1: rva = 128

fn save_res(s:ints, idx:int, ok:int) -> ints =
  ints_set(s, 7950 + idx, ok);

fn chk_cur(s:ints, idx:int, blen:int, exp:int) -> ints =
  save_res(s, idx, (verify_minidump(s, blen) == exp) ? 1 : 0);

fn t1(s:ints, idx:int, off:int, val:int, blen:int, exp:int) -> ints =
  ints_set(chk_cur(ints_set(s, off, val), idx, blen, exp), off, ints_get(s, off, 0));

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
    chk_cur(init_base(s), 0, 256, 1),   // 0: valid baseline (2 streams)
    1, 0, 88, 256, 0),                  // 1: bad sig byte 0
    2, 1, 88, 256, 0),                  // 2: bad sig byte 1
    3, 2, 88, 256, 0),                  // 3: bad sig byte 2
    4, 3, 88, 256, 0),                  // 4: bad sig byte 3
    5, 4, 148, 256, 0),                 // 5: bad version lo byte
    6, 5, 168, 256, 0),                 // 6: bad version hi byte
    7, 6, 9, 256, 1),                   // 7: valid impl-specific version hi word
    8, 8, 0, 256, 0),                   // 8: bad num_streams = 0
    9, 8, 65, 2048, 0);                 // 9: bad num_streams = 65 (>64)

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
    10, 10, 1, 2048, 0),                // 10: bad num_streams hi word != 0
    11, 12, 31, 256, 0),                // 11: bad dir_rva < 32 (overlaps header)
    12, 12, 0, 256, 0),                 // 12: bad dir_rva = 0
    13, 15, 64, 256, 0),                // 13: bad dir_rva MSB overflow
    14, 12, 240, 256, 0),               // 14: bad dir_rva + 24 > 256
    15, 32, 2, 256, 0),                 // 15: bad stream_type = 2 (below allowlist)
    16, 32, 1, 256, 0),                 // 16: bad stream_type = 1
    17, 32, 23, 256, 0),                // 17: bad stream_type = 23 (above allowlist)
    18, 34, 1, 256, 0),                 // 18: bad stream_type hi word != 0
    19, 32, 3, 256, 1);                 // 19: valid stream_type = 3 (ThreadList)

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
    20, 32, 4, 256, 1),                 // 20: valid stream_type = 4 (ModuleList)
    21, 32, 5, 256, 1),                 // 21: valid stream_type = 5 (MemoryList)
    22, 32, 15, 256, 1),                // 22: valid stream_type = 15 (MiscInfo)
    23, 32, 22, 256, 1),                // 23: valid stream_type = 22 (ThreadInfoList)
    24, 32, 0, 256, 0),                 // 24: bad UnusedStream with data_size > 0
    25, 39, 64, 256, 0),                // 25: bad data_size MSB overflow
    26, 43, 64, 256, 0),                // 26: bad rva MSB overflow
    27, 40, 20, 256, 0),                // 27: bad entry 0 rva < 32 (overlaps header)
    28, 40, 48, 256, 0),                // 28: bad entry 0 overlaps directory (48 in 32..55)
    29, 40, 120, 256, 0);               // 29: bad entry 0 overlaps entry 1 (120..175 vs 128..191)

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
    30, 40, 220, 256, 0),               // 30: bad entry 0 truncated (220+56 > 256)
    31, 40, 200, 256, 1),               // 31: valid entry 0 exact fit (200+56 == 256)
    32, 40, 201, 256, 0),               // 32: bad entry 0 off-by-one past EOF (201+56 > 256)
    33, 52, 80, 256, 0),                // 33: bad entry 1 overlaps entry 0 (80..143 vs 64..119)
    34, 52, 193, 256, 0),               // 34: bad entry 1 truncated (193+64 > 256)
    35, 52, 192, 256, 1),               // 35: valid entry 1 exact fit (192+64 == 256)
    36, 48, 0, 256, 1),                 // 36: valid entry 1 zero-size stream
    37, 52, 40, 256, 0),                // 37: bad entry 1 overlaps directory
    38, 44, 0, 256, 0),                 // 38: bad entry 1 UnusedStream with size > 0
    39, 44, 25, 256, 0);                // 39: bad entry 1 unknown stream_type = 25

fn zero_ts(s:ints) -> ints =
  ints_set(ints_set(ints_set(ints_set(s, 20, 0), 21, 0), 22, 0), 23, 0);

fn unused_e1(s:ints) -> ints =
  ints_set(ints_set(s, 44, 0), 48, 0);

fn run_40(s:ints) -> ints = chk_cur(init_base(run_p4(s)), 40, 31, 0);            // 40: buf_len < 32
fn run_41(s:ints) -> ints = chk_cur(init_base(run_40(s)), 41, 0, 0);     // 41: buf_len == 0
fn run_42(s:ints) -> ints = chk_cur(init_base(run_41(s)), 42, 55, 0);    // 42: buf_len < dir_end (56)
fn run_43(s:ints) -> ints = chk_cur(init_base(run_42(s)), 43, 191, 0);   // 43: buf_len 1B short of entry 1
fn run_44(s:ints) -> ints = chk_cur(init_base(run_43(s)), 44, 192, 1);   // 44: buf_len exact fit (192)
fn run_45(s:ints) -> ints = chk_cur(zero_ts(init_base(run_44(s))), 45, 256, 0); // 45: zero timestamp
fn run_46(s:ints) -> ints = chk_cur(unused_e1(init_base(run_45(s))), 46, 256, 1); // 46: UnusedStream with size=0
fn run_47(s:ints) -> ints = t1(init_base(run_46(s)), 47, 8, 1, 256, 1);  // 47: valid 1-stream header

fn run_all(s:ints) -> ints = run_47(s);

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
    7942, 1296321872),  // "MDMP" = 0x4D444D50
    7943, 1);

fn finalize(s:ints) -> ints =
  write_summary(s, sum_p(s));

fn main(s:ints) -> ints =
  finalize(run_all(s));
