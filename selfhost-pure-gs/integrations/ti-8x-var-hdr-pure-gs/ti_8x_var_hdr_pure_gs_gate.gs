// Texas Instruments TI-83/84 (.8xp/.8xv) "**TI83F*" 55-byte Header & Checksum Validator
// Pure-GS Zero-Libc ELF64. Strict linear s:ints, no recursion, no nested iterate, no bit-31 shifts.
// ABI: --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
//
// File layout:
//   0x00..0x07  8-byte ASCII signature "**TI83F*" (42,42,84,73,56,51,70,42)
//   0x08..0x0A  3-byte further signature (0x1A, 0x0A, 0x00 = 26, 10, 0)
//   0x0B..0x34  42-byte NUL/space-padded printable ASCII comment (0 or 32..126)
//   0x35..0x36  LE16 data_len (55 + data_len + 2 == buf_len)
//   55..55+n-1  variable data section (self-test supports n in 0..64)
//   55+n..+1    LE16 checksum = sum(bytes[55..55+n-1]) mod 65536
//
// Memory layout in s:ints (8192 ints):
//   [0..255]     working TI-83F buffer
//   [7936..7943] summary tuple: (0, total, passed, failed, last_id, last_ok, magic_tag, all_ok)
//   [8000..8063] per-test result slots (1=PASS, 0=FAIL)

fn b_at(s:ints, off:int) -> int = ints_get(s, off, 0);
fn le16(s:ints, off:int) -> int = b_at(s, off) + (b_at(s, off + 1) * 256);

fn in_range(v:int, lo:int, hi:int) -> int =
  ((v >= lo) && (v <= hi)) ? 1 : 0;

fn cmt_ch_ok(b:int) -> int =
  ((b == 0) || (in_range(b, 32, 126) == 1)) ? 1 : 0;

fn sig_ok(s:ints) -> int =
  ((b_at(s, 0) == 42) && (b_at(s, 1) == 42) &&
   (b_at(s, 2) == 84) && (b_at(s, 3) == 73) &&
   (b_at(s, 4) == 56) && (b_at(s, 5) == 51) &&
   (b_at(s, 6) == 70) && (b_at(s, 7) == 42) &&
   (b_at(s, 8) == 26) && (b_at(s, 9) == 10) &&
   (b_at(s, 10) == 0)) ? 1 : 0;

fn cmt_a(s:ints) -> int =
  ((cmt_ch_ok(b_at(s, 11)) == 1) && (cmt_ch_ok(b_at(s, 12)) == 1) &&
   (cmt_ch_ok(b_at(s, 13)) == 1) && (cmt_ch_ok(b_at(s, 14)) == 1) &&
   (cmt_ch_ok(b_at(s, 15)) == 1) && (cmt_ch_ok(b_at(s, 16)) == 1) &&
   (cmt_ch_ok(b_at(s, 17)) == 1) && (cmt_ch_ok(b_at(s, 18)) == 1) &&
   (cmt_ch_ok(b_at(s, 19)) == 1) && (cmt_ch_ok(b_at(s, 20)) == 1)) ? 1 : 0;

fn cmt_b(s:ints) -> int =
  ((cmt_ch_ok(b_at(s, 21)) == 1) && (cmt_ch_ok(b_at(s, 22)) == 1) &&
   (cmt_ch_ok(b_at(s, 23)) == 1) && (cmt_ch_ok(b_at(s, 24)) == 1) &&
   (cmt_ch_ok(b_at(s, 25)) == 1) && (cmt_ch_ok(b_at(s, 26)) == 1) &&
   (cmt_ch_ok(b_at(s, 27)) == 1) && (cmt_ch_ok(b_at(s, 28)) == 1) &&
   (cmt_ch_ok(b_at(s, 29)) == 1) && (cmt_ch_ok(b_at(s, 30)) == 1)) ? 1 : 0;

fn cmt_c(s:ints) -> int =
  ((cmt_ch_ok(b_at(s, 31)) == 1) && (cmt_ch_ok(b_at(s, 32)) == 1) &&
   (cmt_ch_ok(b_at(s, 33)) == 1) && (cmt_ch_ok(b_at(s, 34)) == 1) &&
   (cmt_ch_ok(b_at(s, 35)) == 1) && (cmt_ch_ok(b_at(s, 36)) == 1) &&
   (cmt_ch_ok(b_at(s, 37)) == 1) && (cmt_ch_ok(b_at(s, 38)) == 1) &&
   (cmt_ch_ok(b_at(s, 39)) == 1) && (cmt_ch_ok(b_at(s, 40)) == 1)) ? 1 : 0;

fn cmt_d(s:ints) -> int =
  ((cmt_ch_ok(b_at(s, 41)) == 1) && (cmt_ch_ok(b_at(s, 42)) == 1) &&
   (cmt_ch_ok(b_at(s, 43)) == 1) && (cmt_ch_ok(b_at(s, 44)) == 1) &&
   (cmt_ch_ok(b_at(s, 45)) == 1) && (cmt_ch_ok(b_at(s, 46)) == 1) &&
   (cmt_ch_ok(b_at(s, 47)) == 1) && (cmt_ch_ok(b_at(s, 48)) == 1) &&
   (cmt_ch_ok(b_at(s, 49)) == 1) && (cmt_ch_ok(b_at(s, 50)) == 1) &&
   (cmt_ch_ok(b_at(s, 51)) == 1) && (cmt_ch_ok(b_at(s, 52)) == 1)) ? 1 : 0;

fn sum_b(s:ints, idx:int, n:int) -> int =
  (idx < n) ? b_at(s, 55 + idx) : 0;

fn sum8(s:ints, base:int, n:int) -> int =
  sum_b(s, base, n) + sum_b(s, base + 1, n) +
  sum_b(s, base + 2, n) + sum_b(s, base + 3, n) +
  sum_b(s, base + 4, n) + sum_b(s, base + 5, n) +
  sum_b(s, base + 6, n) + sum_b(s, base + 7, n);

fn sum64(s:ints, n:int) -> int =
  (sum8(s, 0, n) + sum8(s, 8, n) + sum8(s, 16, n) + sum8(s, 24, n) +
   sum8(s, 32, n) + sum8(s, 40, n) + sum8(s, 48, n) + sum8(s, 56, n)) % 65536;

fn csum_ok(s:ints, n:int) -> int =
  (le16(s, 55 + n) == sum64(s, n)) ? 1 : 0;

fn validate_ti8x(s:ints, buf_len:int) -> int =
  ((in_range(buf_len, 57, 65592) == 1) &&
   (sig_ok(s) == 1) &&
   (cmt_a(s) == 1) &&
   (cmt_b(s) == 1) &&
   (cmt_c(s) == 1) &&
   (cmt_d(s) == 1) &&
   ((55 + le16(s, 53) + 2) == buf_len) &&
   (csum_ok(s, le16(s, 53)) == 1)) ? 1 : 0;

fn __l_z1(s:ints, off:int) -> ints = ints_set(s, off, 0);
fn __l_z4(s:ints, off:int) -> ints = __l_z1(__l_z1(__l_z1(__l_z1(s, off), off + 1), off + 2), off + 3);
fn __l_z16(s:ints, off:int) -> ints = __l_z4(__l_z4(__l_z4(__l_z4(s, off), off + 4), off + 8), off + 12);
fn __l_clr(s:ints) -> ints = __l_z16(__l_z16(__l_z16(__l_z16(__l_z16(__l_z16(__l_z16(__l_z16(s, 0), 16), 32), 48), 64), 80), 96), 112);

fn set_le16(s:ints, off:int, v:int) -> ints =
  ints_set(ints_set(s, off, v % 256), off + 1, (v / 256) % 256);

fn fix_csum(s:ints, n:int) -> ints =
  set_le16(s, 55 + n, sum64(s, n));

fn set_dlen(s:ints, n:int) -> ints =
  fix_csum(set_le16(s, 53, n), n);

// Baseline valid header: "**TI83F*", 0x1A 0x0A 0x00, "TEST", data_len=8, bytes=[1..8], valid csum
fn seed_ti(s:ints) -> ints =
  set_dlen(
    ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(
      ints_set(ints_set(ints_set(ints_set(
        ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(
          ints_set(ints_set(ints_set(__l_clr(s),
            0, 42), 1, 42), 2, 84), 3, 73), 4, 56), 5, 51), 6, 70), 7, 42),
          8, 26), 9, 10), 10, 0),
        11, 84), 12, 69), 13, 83), 14, 84),
      55, 1), 56, 2), 57, 3), 58, 4), 59, 5), 60, 6), 61, 7), 62, 8),
    8);

fn __l_rec(s:ints, tid:int, ok:int) -> ints =
  ints_set(
    ints_set(
      ints_set(
        ints_set(
          ints_set(
            ints_set(s, 8000 + tid, ok),
            7937, ints_get(s, 7937, 0) + 1),
          7938, ints_get(s, 7938, 0) + ok),
        7939, ints_get(s, 7939, 0) + ((ok == 1) ? 0 : 1)),
      7940, tid),
    7941, ok);

fn __l_run_one(s:ints, tid:int, buf_len:int, want:int) -> ints =
  __l_rec(s, tid, (validate_ti8x(s, buf_len) == want) ? 1 : 0);

// Batch 1: valid baselines, payload sizes & truncation (tests 0..11)
fn t00(s:ints) -> ints = __l_run_one(seed_ti(s), 0, 65, 1);
fn t01(s:ints) -> ints = __l_run_one(set_dlen(seed_ti(s), 0), 1, 57, 1);
fn t02(s:ints) -> ints = __l_run_one(set_dlen(seed_ti(s), 1), 2, 58, 1);
fn t03(s:ints) -> ints = __l_run_one(set_dlen(seed_ti(s), 16), 3, 73, 1);
fn t04(s:ints) -> ints = __l_run_one(set_dlen(seed_ti(s), 32), 4, 89, 1);
fn t05(s:ints) -> ints = __l_run_one(set_dlen(seed_ti(s), 64), 5, 121, 1);
fn t06(s:ints) -> ints = __l_run_one(ints_set(seed_ti(s), 11, 32), 6, 65, 1);
fn t07(s:ints) -> ints = __l_run_one(ints_set(seed_ti(s), 52, 126), 7, 65, 1);
fn t08(s:ints) -> ints = __l_run_one(seed_ti(s), 8, 0, 0);
fn t09(s:ints) -> ints = __l_run_one(seed_ti(s), 9, 54, 0);
fn t10(s:ints) -> ints = __l_run_one(seed_ti(s), 10, 55, 0);
fn t11(s:ints) -> ints = __l_run_one(seed_ti(s), 11, 56, 0);

// Batch 2: 8-byte signature & 3-byte further signature (tests 12..23)
fn t12(s:ints) -> ints = __l_run_one(ints_set(seed_ti(s), 0, 32), 12, 65, 0);
fn t13(s:ints) -> ints = __l_run_one(ints_set(seed_ti(s), 1, 35), 13, 65, 0);
fn t14(s:ints) -> ints = __l_run_one(ints_set(seed_ti(s), 2, 116), 14, 65, 0);
fn t15(s:ints) -> ints = __l_run_one(ints_set(seed_ti(s), 3, 105), 15, 65, 0);
fn t16(s:ints) -> ints = __l_run_one(ints_set(seed_ti(s), 4, 57), 16, 65, 0);
fn t17(s:ints) -> ints = __l_run_one(ints_set(seed_ti(s), 5, 50), 17, 65, 0);
fn t18(s:ints) -> ints = __l_run_one(ints_set(seed_ti(s), 6, 102), 18, 65, 0);
fn t19(s:ints) -> ints = __l_run_one(ints_set(seed_ti(s), 7, 0), 19, 65, 0);
fn t20(s:ints) -> ints = __l_run_one(ints_set(seed_ti(s), 8, 27), 20, 65, 0);
fn t21(s:ints) -> ints = __l_run_one(ints_set(seed_ti(s), 9, 13), 21, 65, 0);
fn t22(s:ints) -> ints = __l_run_one(ints_set(seed_ti(s), 10, 1), 22, 65, 0);
fn t23(s:ints) -> ints = __l_run_one(ints_set(seed_ti(s), 10, 255), 23, 65, 0);

// Batch 3: comment ASCII bounds (tests 24..35)
fn t24(s:ints) -> ints = __l_run_one(ints_set(seed_ti(s), 11, 31), 24, 65, 0);
fn t25(s:ints) -> ints = __l_run_one(ints_set(seed_ti(s), 11, 127), 25, 65, 0);
fn t26(s:ints) -> ints = __l_run_one(ints_set(seed_ti(s), 15, 10), 26, 65, 0);
fn t27(s:ints) -> ints = __l_run_one(ints_set(seed_ti(s), 20, 13), 27, 65, 0);
fn t28(s:ints) -> ints = __l_run_one(ints_set(seed_ti(s), 25, 1), 28, 65, 0);
fn t29(s:ints) -> ints = __l_run_one(ints_set(seed_ti(s), 30, 128), 29, 65, 0);
fn t30(s:ints) -> ints = __l_run_one(ints_set(seed_ti(s), 35, 255), 30, 65, 0);
fn t31(s:ints) -> ints = __l_run_one(ints_set(seed_ti(s), 40, 9), 31, 65, 0);
fn t32(s:ints) -> ints = __l_run_one(ints_set(seed_ti(s), 45, 27), 32, 65, 0);
fn t33(s:ints) -> ints = __l_run_one(ints_set(seed_ti(s), 52, 127), 33, 65, 0);
fn t34(s:ints) -> ints = __l_run_one(ints_set(seed_ti(s), 52, 1), 34, 65, 0);
fn t35(s:ints) -> ints = __l_run_one(ints_set(seed_ti(s), 52, 0), 35, 65, 1);

// Batch 4: data_len mismatch, bounds & checksum (tests 36..47)
fn t36(s:ints) -> ints = __l_run_one(seed_ti(s), 36, 64, 0);
fn t37(s:ints) -> ints = __l_run_one(seed_ti(s), 37, 66, 0);
fn t38(s:ints) -> ints = __l_run_one(set_dlen(seed_ti(s), 7), 38, 65, 0);
fn t39(s:ints) -> ints = __l_run_one(set_dlen(seed_ti(s), 9), 39, 65, 0);
fn t40(s:ints) -> ints = __l_run_one(set_le16(seed_ti(s), 53, 65535), 40, 65, 0);
fn t41(s:ints) -> ints = __l_run_one(ints_set(seed_ti(s), 63, (b_at(seed_ti(s), 63) + 1) % 256), 41, 65, 0);
fn t42(s:ints) -> ints = __l_run_one(ints_set(seed_ti(s), 64, (b_at(seed_ti(s), 64) + 1) % 256), 42, 65, 0);
fn t43(s:ints) -> ints = __l_run_one(set_le16(seed_ti(s), 63, 0), 43, 65, 0);
fn t44(s:ints) -> ints = __l_run_one(ints_set(seed_ti(s), 55, 99), 44, 65, 0);
fn t45(s:ints) -> ints = __l_run_one(fix_csum(ints_set(seed_ti(s), 55, 99), 8), 45, 65, 1);
fn t46(s:ints) -> ints = __l_run_one(set_le16(set_dlen(seed_ti(s), 0), 55, 1), 46, 57, 0);
fn t47(s:ints) -> ints = __l_run_one(seed_ti(s), 47, 65593, 0);

fn run_b1(s:ints) -> ints = t11(t10(t09(t08(t07(t06(t05(t04(t03(t02(t01(t00(s))))))))))));
fn run_b2(s:ints) -> ints = t23(t22(t21(t20(t19(t18(t17(t16(t15(t14(t13(t12(s))))))))))));
fn run_b3(s:ints) -> ints = t35(t34(t33(t32(t31(t30(t29(t28(t27(t26(t25(t24(s))))))))))));
fn run_b4(s:ints) -> ints = t47(t46(t45(t44(t43(t42(t41(t40(t39(t38(t37(t36(s))))))))))));

// Summary tag: magic_tag = 0x54493833 ("TI83" = 1414084659), all_ok = 1
fn finalize_summary(s:ints) -> ints =
  ints_set(ints_set(ints_set(s, 7936, 0), 7942, 1414084659), 7943, (ints_get(s, 7939, 0) == 0) ? 1 : 0);

fn init_summary(s:ints) -> ints =
  ints_set(ints_set(ints_set(ints_set(s, 7936, 0), 7937, 0), 7938, 0), 7939, 0);

fn main(s:ints) -> ints =
  finalize_summary(run_b4(run_b3(run_b2(run_b1(init_summary(s))))));
