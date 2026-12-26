// Sharp X1 (.tap) 40-byte Tape Image Header & Block Descriptor Validator
// Pure-GS Zero-Libc ELF64. Strict linear s:ints, no recursion, no nested iterate, no bit-31 shifts.
// ABI: --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
//
// Header layout (40 bytes, 0x00..0x27):
//   0x00..0x03  "TAPE" ASCII magic (84, 65, 80, 69)
//   0x04..0x14  17-byte printable ASCII tape name (32..126) or NUL (0) padded
//   0x15..0x19  5 reserved zero bytes (all 0x00)
//   0x1A..0x1D  LE32 sampling_rate (4000..48000 Hz)
//   0x1E..0x21  LE32 bit_length (1..0x0FFFFFFF)
//   0x22        write_protect (0 or 1)
//   0x23        repeat_flag (0 or 1)
//   0x24..0x27  4 trailing header bytes
//
// Memory layout in s:ints (8192 ints):
//   [0..39]      working 40-byte header buffer
//   [7936..7943] summary tuple: (0, total, passed, failed, last_id, last_ok, magic_tag, all_ok)
//   [8000..8063] per-test result slots (1=PASS, 0=FAIL)

fn b_at(s:ints, off:int) -> int = ints_get(s, off, 0);

fn in_range(v:int, lo:int, hi:int) -> int =
  ((v >= lo) && (v <= hi)) ? 1 : 0;

fn name_ch_ok(b:int) -> int =
  ((b == 0) || (in_range(b, 32, 126) == 1)) ? 1 : 0;

fn magic_ok(s:ints) -> int =
  ((b_at(s, 0) == 84) && (b_at(s, 1) == 65) &&
   (b_at(s, 2) == 80) && (b_at(s, 3) == 69)) ? 1 : 0;

fn name_a(s:ints) -> int =
  ((name_ch_ok(b_at(s, 4)) == 1) && (name_ch_ok(b_at(s, 5)) == 1) &&
   (name_ch_ok(b_at(s, 6)) == 1) && (name_ch_ok(b_at(s, 7)) == 1) &&
   (name_ch_ok(b_at(s, 8)) == 1) && (name_ch_ok(b_at(s, 9)) == 1) &&
   (name_ch_ok(b_at(s, 10)) == 1) && (name_ch_ok(b_at(s, 11)) == 1) &&
   (name_ch_ok(b_at(s, 12)) == 1)) ? 1 : 0;

fn name_b(s:ints) -> int =
  ((name_ch_ok(b_at(s, 13)) == 1) && (name_ch_ok(b_at(s, 14)) == 1) &&
   (name_ch_ok(b_at(s, 15)) == 1) && (name_ch_ok(b_at(s, 16)) == 1) &&
   (name_ch_ok(b_at(s, 17)) == 1) && (name_ch_ok(b_at(s, 18)) == 1) &&
   (name_ch_ok(b_at(s, 19)) == 1) && (name_ch_ok(b_at(s, 20)) == 1)) ? 1 : 0;

fn rsv_ok(s:ints) -> int =
  ((b_at(s, 21) == 0) && (b_at(s, 22) == 0) &&
   (b_at(s, 23) == 0) && (b_at(s, 24) == 0) &&
   (b_at(s, 25) == 0)) ? 1 : 0;

// LE32 sampling_rate at 26..29 in [4000..48000]: upper 2 bytes must be 0
fn rate_ok(s:ints) -> int =
  ((b_at(s, 28) == 0) && (b_at(s, 29) == 0) &&
   (in_range(b_at(s, 26) + (b_at(s, 27) * 256), 4000, 48000) == 1)) ? 1 : 0;

// LE32 bit_length at 30..33 in [1..0x0FFFFFFF]: top byte must be <= 15, non-zero overall
fn bitlen_ok(s:ints) -> int =
  ((b_at(s, 33) <= 15) &&
   ((b_at(s, 30) + b_at(s, 31) + b_at(s, 32) + b_at(s, 33)) > 0)) ? 1 : 0;

fn flags_ok(s:ints) -> int =
  ((in_range(b_at(s, 34), 0, 1) == 1) &&
   (in_range(b_at(s, 35), 0, 1) == 1)) ? 1 : 0;

fn validate_x1tap(s:ints, buf_len:int) -> int =
  ((in_range(buf_len, 40, 67108864) == 1) &&
   (magic_ok(s) == 1) &&
   (name_a(s) == 1) &&
   (name_b(s) == 1) &&
   (rsv_ok(s) == 1) &&
   (rate_ok(s) == 1) &&
   (bitlen_ok(s) == 1) &&
   (flags_ok(s) == 1)) ? 1 : 0;

fn __l_z1(s:ints, off:int) -> ints = ints_set(s, off, 0);
fn __l_z4(s:ints, off:int) -> ints = __l_z1(__l_z1(__l_z1(__l_z1(s, off), off + 1), off + 2), off + 3);
fn __l_z8(s:ints, off:int) -> ints = __l_z4(__l_z4(s, off), off + 4);
fn __l_clr(s:ints) -> ints = __l_z8(__l_z8(__l_z8(__l_z8(__l_z8(s, 0), 8), 16), 24), 32);

fn set_le16(s:ints, off:int, v:int) -> ints =
  ints_set(ints_set(s, off, v % 256), off + 1, (v / 256) % 256);

// Baseline valid header: "TAPE", "SHARPX1", rsv=0, rate=8000, bitlen=65536, wp=0, rpt=0
fn seed_x1(s:ints) -> ints =
  ints_set(
    set_le16(
      ints_set(ints_set(ints_set(ints_set(
        ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(
          ints_set(ints_set(ints_set(ints_set(__l_clr(s), 0, 84), 1, 65), 2, 80), 3, 69),
          4, 83), 5, 72), 6, 65), 7, 82), 8, 80), 9, 88), 10, 49),
        28, 0), 29, 0), 32, 1), 33, 0),
      26, 8000),
    34, 0);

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
  __l_rec(s, tid, (validate_x1tap(s, buf_len) == want) ? 1 : 0);

// Batch 1: valid baselines, name padding & truncation (tests 0..11)
fn t00(s:ints) -> ints = __l_run_one(seed_x1(s), 0, 40, 1);
fn t01(s:ints) -> ints = __l_run_one(seed_x1(s), 1, 4096, 1);
fn t02(s:ints) -> ints = __l_run_one(set_le16(seed_x1(s), 26, 4000), 2, 40, 1);
fn t03(s:ints) -> ints = __l_run_one(set_le16(seed_x1(s), 26, 48000), 3, 40, 1);
fn t04(s:ints) -> ints = __l_run_one(ints_set(ints_set(seed_x1(s), 30, 1), 32, 0), 4, 40, 1);
fn t05(s:ints) -> ints = __l_run_one(ints_set(ints_set(ints_set(ints_set(seed_x1(s), 30, 255), 31, 255), 32, 255), 33, 15), 5, 40, 1);
fn t06(s:ints) -> ints = __l_run_one(ints_set(seed_x1(s), 34, 1), 6, 40, 1);
fn t07(s:ints) -> ints = __l_run_one(ints_set(seed_x1(s), 35, 1), 7, 40, 1);
fn t08(s:ints) -> ints = __l_run_one(ints_set(ints_set(seed_x1(s), 34, 1), 35, 1), 8, 40, 1);
fn t09(s:ints) -> ints = __l_run_one(ints_set(seed_x1(s), 11, 32), 9, 40, 1);
fn t10(s:ints) -> ints = __l_run_one(seed_x1(s), 10, 0, 0);
fn t11(s:ints) -> ints = __l_run_one(seed_x1(s), 11, 39, 0);

// Batch 2: buffer cap, "TAPE" magic & name start (tests 12..23)
fn t12(s:ints) -> ints = __l_run_one(seed_x1(s), 12, 1, 0);
fn t13(s:ints) -> ints = __l_run_one(seed_x1(s), 13, 20, 0);
fn t14(s:ints) -> ints = __l_run_one(seed_x1(s), 14, 67108865, 0);
fn t15(s:ints) -> ints = __l_run_one(ints_set(seed_x1(s), 0, 116), 15, 40, 0);
fn t16(s:ints) -> ints = __l_run_one(ints_set(seed_x1(s), 0, 0), 16, 40, 0);
fn t17(s:ints) -> ints = __l_run_one(ints_set(seed_x1(s), 1, 97), 17, 40, 0);
fn t18(s:ints) -> ints = __l_run_one(ints_set(seed_x1(s), 2, 112), 18, 40, 0);
fn t19(s:ints) -> ints = __l_run_one(ints_set(seed_x1(s), 3, 70), 19, 40, 0);
fn t20(s:ints) -> ints = __l_run_one(ints_set(seed_x1(s), 3, 0), 20, 40, 0);
fn t21(s:ints) -> ints = __l_run_one(ints_set(seed_x1(s), 2, 255), 21, 40, 0);
fn t22(s:ints) -> ints = __l_run_one(ints_set(seed_x1(s), 4, 127), 22, 40, 0);
fn t23(s:ints) -> ints = __l_run_one(ints_set(seed_x1(s), 4, 31), 23, 40, 0);

// Batch 3: name ASCII bounds & reserved bytes (tests 24..35)
fn t24(s:ints) -> ints = __l_run_one(ints_set(seed_x1(s), 10, 1), 24, 40, 0);
fn t25(s:ints) -> ints = __l_run_one(ints_set(seed_x1(s), 16, 128), 25, 40, 0);
fn t26(s:ints) -> ints = __l_run_one(ints_set(seed_x1(s), 20, 255), 26, 40, 0);
fn t27(s:ints) -> ints = __l_run_one(ints_set(seed_x1(s), 20, 126), 27, 40, 1);
fn t28(s:ints) -> ints = __l_run_one(ints_set(seed_x1(s), 4, 0), 28, 40, 1);
fn t29(s:ints) -> ints = __l_run_one(ints_set(seed_x1(s), 5, 10), 29, 40, 0);
fn t30(s:ints) -> ints = __l_run_one(ints_set(seed_x1(s), 21, 1), 30, 40, 0);
fn t31(s:ints) -> ints = __l_run_one(ints_set(seed_x1(s), 22, 85), 31, 40, 0);
fn t32(s:ints) -> ints = __l_run_one(ints_set(seed_x1(s), 23, 255), 32, 40, 0);
fn t33(s:ints) -> ints = __l_run_one(ints_set(seed_x1(s), 24, 1), 33, 40, 0);
fn t34(s:ints) -> ints = __l_run_one(ints_set(seed_x1(s), 25, 128), 34, 40, 0);
fn t35(s:ints) -> ints = __l_run_one(set_le16(seed_x1(s), 26, 44100), 35, 40, 1);

// Batch 4: sampling_rate, bit_length & flags (tests 36..47)
fn t36(s:ints) -> ints = __l_run_one(set_le16(seed_x1(s), 26, 3999), 36, 40, 0);
fn t37(s:ints) -> ints = __l_run_one(set_le16(seed_x1(s), 26, 0), 37, 40, 0);
fn t38(s:ints) -> ints = __l_run_one(set_le16(seed_x1(s), 26, 48001), 38, 40, 0);
fn t39(s:ints) -> ints = __l_run_one(ints_set(seed_x1(s), 29, 1), 39, 40, 0);
fn t40(s:ints) -> ints = __l_run_one(ints_set(seed_x1(s), 28, 1), 40, 40, 0);
fn t41(s:ints) -> ints = __l_run_one(ints_set(ints_set(ints_set(ints_set(seed_x1(s), 30, 0), 31, 0), 32, 0), 33, 0), 41, 40, 0);
fn t42(s:ints) -> ints = __l_run_one(ints_set(seed_x1(s), 33, 16), 42, 40, 0);
fn t43(s:ints) -> ints = __l_run_one(ints_set(seed_x1(s), 33, 128), 43, 40, 0);
fn t44(s:ints) -> ints = __l_run_one(ints_set(seed_x1(s), 33, 255), 44, 40, 0);
fn t45(s:ints) -> ints = __l_run_one(ints_set(seed_x1(s), 34, 2), 45, 40, 0);
fn t46(s:ints) -> ints = __l_run_one(ints_set(seed_x1(s), 34, 255), 46, 40, 0);
fn t47(s:ints) -> ints = __l_run_one(ints_set(seed_x1(s), 35, 2), 47, 40, 0);

fn run_b1(s:ints) -> ints = t11(t10(t09(t08(t07(t06(t05(t04(t03(t02(t01(t00(s))))))))))));
fn run_b2(s:ints) -> ints = t23(t22(t21(t20(t19(t18(t17(t16(t15(t14(t13(t12(s))))))))))));
fn run_b3(s:ints) -> ints = t35(t34(t33(t32(t31(t30(t29(t28(t27(t26(t25(t24(s))))))))))));
fn run_b4(s:ints) -> ints = t47(t46(t45(t44(t43(t42(t41(t40(t39(t38(t37(t36(s))))))))))));

// Summary tag: magic_tag = 0x58315421 ("X1T!" = 1479627809), all_ok = 1
fn finalize_summary(s:ints) -> ints =
  ints_set(ints_set(ints_set(s, 7936, 0), 7942, 1479627809), 7943, (ints_get(s, 7939, 0) == 0) ? 1 : 0);

fn init_summary(s:ints) -> ints =
  ints_set(ints_set(ints_set(ints_set(s, 7936, 0), 7937, 0), 7938, 0), 7939, 0);

fn main(s:ints) -> ints =
  finalize_summary(run_b4(run_b3(run_b2(run_b1(init_summary(s))))));
