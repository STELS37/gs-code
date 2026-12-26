// Pure-GS zero-libc strict parser & security verifier for lzop (.lzo) container header & block framing
// Strict linear s:ints, no recursion, no nested iterate, no signed i32 bit-31 shifts.
// ABI: --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
// Output summary tuple at s[7936..7943] (byte offset 31744).

fn b_get(s:ints, off:int) -> int = ints_get(s, off, 0);

fn be16(s:ints, off:int) -> int =
  (b_get(s, off) << 8) + b_get(s, off + 1);

fn be32_hi_ok(s:ints, off:int) -> int =
  (be16(s, off) < 16384) ? 1 : 0;

fn be32_safe(s:ints, off:int) -> int =
  (be16(s, off) << 16) + be16(s, off + 2);

fn check_magic(s:ints) -> int =
  ((b_get(s, 0) == 137) && (b_get(s, 1) == 76) && (b_get(s, 2) == 90) &&
   (b_get(s, 3) == 79) && (b_get(s, 4) == 0) && (b_get(s, 5) == 13) &&
   (b_get(s, 6) == 10) && (b_get(s, 7) == 26) && (b_get(s, 8) == 10)) ? 1 : 0;

fn check_versions(s:ints) -> int =
  ((be16(s, 9) >= 2368) && (be16(s, 13) <= be16(s, 9)) && (be16(s, 13) > 0)) ? 1 : 0;

fn check_method(s:ints) -> int =
  ((b_get(s, 15) == 1) || (b_get(s, 15) == 2) || (b_get(s, 15) == 3)) ? 1 : 0;

fn check_level(s:ints) -> int =
  ((b_get(s, 16) >= 1) && (b_get(s, 16) <= 9)) ? 1 : 0;

fn has_filter(s:ints) -> int = ((be16(s, 19) & 2048) != 0) ? 1 : 0;
fn cksum_d_sz(s:ints) -> int =
  (((be16(s, 19) & 1) != 0) ? 4 : 0) + (((be16(s, 19) & 256) != 0) ? 4 : 0);
fn cksum_c_sz(s:ints) -> int =
  (((be16(s, 19) & 2) != 0) ? 4 : 0) + (((be16(s, 19) & 512) != 0) ? 4 : 0);

fn fn_char_ok(c:int) -> int =
  ((c >= 32) && (c <= 126) && (c != 47) && (c != 92)) ? 1 : 0;

fn fn_step(c:int, st:int) -> int =
  (st < 0) ? -1 :
  ((fn_char_ok(c) == 0) ? -1 :
   ((c == 46) ? ((st == 1) ? -1 : 1) : 0));

fn fn_sc_i(s:ints, off:int, nlen:int, i:int, st:int) -> int =
  (i >= nlen) ? st : fn_step(b_get(s, off + i), st);

fn check_fn_scan16(s:ints, off:int, nlen:int) -> int =
  (fn_sc_i(s, off, nlen, 15,
   fn_sc_i(s, off, nlen, 14,
   fn_sc_i(s, off, nlen, 13,
   fn_sc_i(s, off, nlen, 12,
   fn_sc_i(s, off, nlen, 11,
   fn_sc_i(s, off, nlen, 10,
   fn_sc_i(s, off, nlen, 9,
   fn_sc_i(s, off, nlen, 8,
   fn_sc_i(s, off, nlen, 7,
   fn_sc_i(s, off, nlen, 6,
   fn_sc_i(s, off, nlen, 5,
   fn_sc_i(s, off, nlen, 4,
   fn_sc_i(s, off, nlen, 3,
   fn_sc_i(s, off, nlen, 2,
   fn_sc_i(s, off, nlen, 1,
   fn_sc_i(s, off, nlen, 0, 0)))))))))))))))) >= 0) ? 1 : 0;

fn step_block(s:ints, pos:int, buf_len:int, d_ck:int, c_ck:int) -> int =
  (pos + 4 > buf_len) ? -1 :
  ((be32_hi_ok(s, pos) == 0) ? -1 :
   ((be32_safe(s, pos) == 0) ?
     ((pos + 4 == buf_len) ? -2 : -1) :
     ((be32_safe(s, pos) > 262144) ? -1 :
      ((pos + 8 > buf_len) ? -1 :
       ((be32_hi_ok(s, pos + 4) == 0) ? -1 :
        ((be32_safe(s, pos + 4) == 0 || be32_safe(s, pos + 4) > be32_safe(s, pos)) ? -1 :
         ((pos + 8 + d_ck + ((be32_safe(s, pos + 4) < be32_safe(s, pos)) ? c_ck : 0) + be32_safe(s, pos + 4) > buf_len) ? -1 :
          (pos + 8 + d_ck + ((be32_safe(s, pos + 4) < be32_safe(s, pos)) ? c_ck : 0) + be32_safe(s, pos + 4)))))))));

fn wk(s:ints, pos:int, buf_len:int, d_ck:int, c_ck:int) -> int =
  (pos < 0) ? pos : step_block(s, pos, buf_len, d_ck, c_ck);

fn walk_16(s:ints, start:int, buf_len:int, d_ck:int, c_ck:int) -> int =
  (wk(s, wk(s, wk(s, wk(s, wk(s, wk(s, wk(s, wk(s,
   wk(s, wk(s, wk(s, wk(s, wk(s, wk(s, wk(s, wk(s,
   wk(s, start, buf_len, d_ck, c_ck),
   buf_len, d_ck, c_ck), buf_len, d_ck, c_ck), buf_len, d_ck, c_ck), buf_len, d_ck, c_ck),
   buf_len, d_ck, c_ck), buf_len, d_ck, c_ck), buf_len, d_ck, c_ck), buf_len, d_ck, c_ck),
   buf_len, d_ck, c_ck), buf_len, d_ck, c_ck), buf_len, d_ck, c_ck), buf_len, d_ck, c_ck),
   buf_len, d_ck, c_ck), buf_len, d_ck, c_ck), buf_len, d_ck, c_ck), buf_len, d_ck, c_ck) == -2) ? 1 : 0;

fn verify_lzo_at_blocks(s:ints, buf_len:int, bpos:int) -> int =
  (bpos > buf_len) ? 0 :
  walk_16(s, bpos, buf_len, cksum_d_sz(s), cksum_c_sz(s));

fn verify_lzo_hdr(s:ints, buf_len:int) -> int =
  ((buf_len >= 38) &&
   (check_magic(s) == 1) &&
   (check_versions(s) == 1) &&
   (check_method(s) == 1) &&
   (check_level(s) == 1) &&
   ((has_filter(s) == 0) || (buf_len >= 42)) &&
   ((21 + (has_filter(s) * 4) + 12) < buf_len) &&
   (check_fn_scan16(s, 21 + (has_filter(s) * 4) + 13, b_get(s, 21 + (has_filter(s) * 4) + 12)) == 1) &&
   (verify_lzo_at_blocks(s, buf_len, 21 + (has_filter(s) * 4) + 13 + b_get(s, 21 + (has_filter(s) * 4) + 12) + 4) == 1)) ? 1 : 0;

fn init_base_a(s:ints) -> ints =
  ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(
  ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(
    s,
    0, 137), 1, 76), 2, 90), 3, 79), 4, 0), 5, 13), 6, 10), 7, 26), 8, 10),
    9, 16), 10, 64), 11, 32), 12, 160), 13, 9), 14, 64), 15, 1);

fn init_base_b(s:ints) -> ints =
  ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(
  ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(
    init_base_a(s),
    16, 5), 17, 0), 18, 0), 19, 0), 20, 0),
    21, 0), 22, 0), 23, 129), 24, 164),
    25, 101), 26, 0), 27, 0), 28, 1),
    33, 4), 34, 97), 35, 46);

fn init_base(s:ints) -> ints =
  ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(
  ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(
    init_base_b(s),
    36, 103), 37, 115),
    38, 1), 39, 2), 40, 3), 41, 4),
    42, 0), 43, 0), 44, 0), 45, 12),
    46, 0), 47, 0), 48, 0), 49, 7),
    57, 0), 58, 0);

fn save_res(s:ints, idx:int, ok:int) -> ints =
  ints_set(s, 7950 + idx, ok);

fn chk_cur(s:ints, idx:int, blen:int, exp:int) -> ints =
  save_res(s, idx, (verify_lzo_hdr(s, blen) == exp) ? 1 : 0);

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
    chk_cur(init_base(s), 0, 61, 1),
    1, 0, 138, 61, 0),
    2, 1, 77, 61, 0),
    3, 2, 91, 61, 0),
    4, 3, 80, 61, 0),
    5, 4, 1, 61, 0),
    6, 5, 14, 61, 0),
    7, 6, 11, 61, 0),
    8, 7, 27, 61, 0),
    9, 8, 11, 61, 0);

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
    10, 9, 8, 61, 0),                   // 10: bad version 0x0840 < 0x0940
    11, 9, 9, 61, 1),                   // 11: valid version 0x0940 == min
    12, 13, 17, 61, 0),
    13, 13, 0, 61, 1),
    14, 15, 0, 61, 0),
    15, 15, 4, 61, 0),
    16, 15, 2, 61, 1),
    17, 15, 3, 61, 1),
    18, 16, 0, 61, 0),
    19, 16, 10, 61, 0);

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
    20, 16, 1, 61, 1),
    21, 16, 9, 61, 1),
    22, 34, 47, 61, 0),
    23, 34, 92, 61, 0),
    24, 34, 10, 61, 0),
    25, 34, 127, 61, 0),
    26, 34, 46, 61, 0),
    27, 36, 46, 61, 0),
    28, 45, 0, 61, 0),
    29, 43, 5, 61, 0);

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
    30, 42, 64, 61, 0),
    31, 49, 0, 61, 0),
    32, 49, 13, 61, 0),
    33, 46, 64, 61, 0),
    34, 57, 1, 61, 0),
    35, 49, 12, 66, 1),
    36, 49, 12, 67, 0),
    37, 20, 1, 65, 1),
    38, 20, 1, 61, 0),
    39, 20, 2, 65, 1);

fn set_ver_zero(s:ints) -> ints =
  ints_set(ints_set(s, 13, 0), 14, 0);

fn set_ver_93f(s:ints) -> ints =
  ints_set(ints_set(s, 9, 9), 10, 63);

fn run_40(s:ints) -> ints = chk_cur(init_base(run_p4(s)), 40, 62, 0);
fn run_41(s:ints) -> ints = chk_cur(init_base(run_40(s)), 41, 60, 0);
fn run_42(s:ints) -> ints = chk_cur(init_base(run_41(s)), 42, 37, 0);
fn run_43(s:ints) -> ints = chk_cur(init_base(run_42(s)), 43, 0, 0);
fn run_44(s:ints) -> ints = chk_cur(set_ver_zero(init_base(run_43(s))), 44, 61, 0);
fn run_45(s:ints) -> ints = chk_cur(set_ver_93f(init_base(run_44(s))), 45, 61, 0);
fn run_46(s:ints) -> ints = t1(init_base(run_45(s)), 46, 20, 3, 69, 1);
fn run_47(s:ints) -> ints = t1(init_base(run_46(s)), 47, 19, 1, 65, 1);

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
    7940, 11),
    7941, 1),
    7942, 1280986960),
    7943, 1);

fn finalize(s:ints) -> ints =
  write_summary(s, sum_p(s));

fn main(s:ints) -> ints =
  finalize(run_47(s));
