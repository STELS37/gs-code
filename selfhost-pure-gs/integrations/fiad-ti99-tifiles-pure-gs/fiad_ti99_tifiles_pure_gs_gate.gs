// TI-99/4A TIFILES 128-byte FIAD Header Validator
// Pure-GS Zero-Libc ELF64. Strict linear s:ints, no recursion, no nested iterate, no bit-31 shifts.
// ABI: --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
//
// Header layout (128 bytes, 0x00..0x7F; buf_len in 128..512):
//   0x00..0x07  exact 8-byte signature "\x07TIFILES" (7,84,73,70,73,76,69,83)
//   0x08..0x09  BE16 total_sectors (>= 1)
//   0x0A        flags (valid bits: 0x01 PROGRAM, 0x02 INTERNAL, 0x08 PROTECTED, 0x80 VARIABLE)
//                 reject reserved bits (flags & 0x74 != 0)
//                 reject conflicting PROGRAM (0x01) + VARIABLE (0x80)
//   0x0B        records_per_sector
//   0x0C        eof_offset
//   0x0D        rec_len
//   0x0E..0x0F  BE16 level3_records (consistency with total_sectors)
//                 PROGRAM:  rps == 0, rec_len == 0, level3_records == 0
//                 FIXED:    rec_len >= 1, rps >= 1, rps * rec_len <= 255, level3_records <= total_sectors * rps
//                 VARIABLE: rec_len >= 1, (rps == 0 ? l3 <= total_sectors : l3 <= total_sectors * rps)
//   0x10..0x19  optional 10-byte printable ASCII filename (32..126) when any byte in 0x10..0x19 is non-zero
//
// Memory layout in s:ints (8192 ints):
//   [0..511]     working FIAD buffer
//   [7936..7943] summary tuple: (0, total, passed, failed, last_id, last_ok, magic_tag, all_ok)
//   [8000..8063] per-test result slots (1=PASS, 0=FAIL)

fn b_at(s:ints, off:int) -> int = ints_get(s, off, 0);

fn be16(s:ints, off:int) -> int =
  (b_at(s, off) * 256) + b_at(s, off + 1);

fn in_range(v:int, lo:int, hi:int) -> int =
  ((v >= lo) && (v <= hi)) ? 1 : 0;

fn ascii_ok(b:int) -> int = in_range(b, 32, 126);

fn sig_ok(s:ints) -> int =
  ((b_at(s, 0) == 7) &&
   (b_at(s, 1) == 84) &&
   (b_at(s, 2) == 73) &&
   (b_at(s, 3) == 70) &&
   (b_at(s, 4) == 73) &&
   (b_at(s, 5) == 76) &&
   (b_at(s, 6) == 69) &&
   (b_at(s, 7) == 83)) ? 1 : 0;

fn fname_any_nz(s:ints) -> int =
  ((b_at(s, 16) != 0) || (b_at(s, 17) != 0) || (b_at(s, 18) != 0) || (b_at(s, 19) != 0) || (b_at(s, 20) != 0) ||
   (b_at(s, 21) != 0) || (b_at(s, 22) != 0) || (b_at(s, 23) != 0) || (b_at(s, 24) != 0) || (b_at(s, 25) != 0)) ? 1 : 0;

fn fname_all_ascii(s:ints) -> int =
  ((ascii_ok(b_at(s, 16)) == 1) &&
   (ascii_ok(b_at(s, 17)) == 1) &&
   (ascii_ok(b_at(s, 18)) == 1) &&
   (ascii_ok(b_at(s, 19)) == 1) &&
   (ascii_ok(b_at(s, 20)) == 1) &&
   (ascii_ok(b_at(s, 21)) == 1) &&
   (ascii_ok(b_at(s, 22)) == 1) &&
   (ascii_ok(b_at(s, 23)) == 1) &&
   (ascii_ok(b_at(s, 24)) == 1) &&
   (ascii_ok(b_at(s, 25)) == 1)) ? 1 : 0;

fn fname_ok(s:ints) -> int =
  (fname_any_nz(s) == 0) ? 1 : fname_all_ascii(s);

fn flags_ok(flags:int) -> int =
  ((flags >= 0) &&
   (flags <= 255) &&
   ((((flags / 4) % 2) + ((flags / 16) % 2) + ((flags / 32) % 2) + ((flags / 64) % 2)) == 0) &&
   (((flags % 2) == 0) || (((flags / 128) % 2) == 0))) ? 1 : 0;

fn geom_ok(total_sec:int, flags:int, rps:int, rec_len:int, l3:int) -> int =
  ((flags % 2) == 1) ?
    (((rps == 0) && (rec_len == 0) && (l3 == 0)) ? 1 : 0) :
    ((((flags / 128) % 2) == 0) ?
      (((rec_len >= 1) && (rps >= 1) && ((rps * rec_len) <= 255) && (l3 <= (total_sec * rps))) ? 1 : 0) :
      (((rec_len >= 1) && ((rps == 0) ? (l3 <= total_sec) : (l3 <= (total_sec * rps)))) ? 1 : 0));

fn validate_fiad(s:ints, buf_len:int) -> int =
  ((in_range(buf_len, 128, 512) == 1) &&
   (sig_ok(s) == 1) &&
   (be16(s, 8) >= 1) &&
   (flags_ok(b_at(s, 10)) == 1) &&
   (geom_ok(be16(s, 8), b_at(s, 10), b_at(s, 11), b_at(s, 13), be16(s, 14)) == 1) &&
   (fname_ok(s) == 1)) ? 1 : 0;

// Clear [0..127] header window (128 bytes)
fn __l_z1(s:ints, off:int) -> ints = ints_set(s, off, 0);
fn __l_z4(s:ints, off:int) -> ints = __l_z1(__l_z1(__l_z1(__l_z1(s, off), off + 1), off + 2), off + 3);
fn __l_z16(s:ints, off:int) -> ints = __l_z4(__l_z4(__l_z4(__l_z4(s, off), off + 4), off + 8), off + 12);
fn __l_z64(s:ints, off:int) -> ints = __l_z16(__l_z16(__l_z16(__l_z16(s, off), off + 16), off + 32), off + 48);
fn __l_clr128(s:ints) -> ints = __l_z64(__l_z64(s, 0), 64);

// Seed exact "\x07TIFILES" signature at 0..7
fn __l_seed_sig(s:ints) -> ints =
  ints_set(ints_set(ints_set(ints_set(
  ints_set(ints_set(ints_set(ints_set(
    s, 0, 7), 1, 84), 2, 73), 3, 70),
    4, 73), 5, 76), 6, 69), 7, 83);

// Seed 10-byte filename "TESTFILE  " at 16..25
fn __l_seed_name(s:ints) -> ints =
  ints_set(ints_set(ints_set(ints_set(ints_set(
  ints_set(ints_set(ints_set(ints_set(ints_set(
    s, 16, 84), 17, 69), 18, 83), 19, 84), 20, 70),
    21, 73), 22, 76), 23, 69), 24, 32), 25, 32);

// Base valid DIS/FIX 80: total_sec=2, flags=0x00, rps=3, eof=0, rec_len=80, l3=6
fn seed_df80(s:ints) -> ints =
  ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(
    __l_seed_sig(__l_clr128(s)),
    8, 0), 9, 2), 10, 0), 11, 3), 12, 0), 13, 80), 14, 0), 15, 6);

// Valid DIS/FIX 80 with filename
fn seed_df80_fn(s:ints) -> ints = __l_seed_name(seed_df80(s));

// Valid DIS/VAR 80: total_sec=2, flags=0x80, rps=3, eof=120, rec_len=80, l3=2
fn seed_dv80(s:ints) -> ints =
  ints_set(ints_set(ints_set(ints_set(
    seed_df80_fn(s),
    10, 128), 12, 120), 15, 2), 14, 0);

// Valid INT/FIX 128: total_sec=1, flags=0x02, rps=1, eof=0, rec_len=128, l3=1
fn seed_if128(s:ints) -> ints =
  ints_set(ints_set(ints_set(ints_set(ints_set(
    seed_df80(s),
    9, 1), 10, 2), 11, 1), 13, 128), 15, 1);

// Valid INT/VAR 254: total_sec=1, flags=0x82, rps=1, eof=50, rec_len=254, l3=1
fn seed_iv254(s:ints) -> ints =
  ints_set(ints_set(ints_set(ints_set(
    seed_if128(s),
    10, 130), 12, 50), 13, 254), 15, 1);

// Valid PROGRAM: total_sec=4, flags=0x01, rps=0, eof=100, rec_len=0, l3=0
fn seed_prog(s:ints) -> ints =
  ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(
    seed_df80(s),
    9, 4), 10, 1), 11, 0), 12, 100), 13, 0), 15, 0);

// Valid DIS/VAR rps=0: total_sec=3, flags=0x80, rps=0, eof=20, rec_len=80, l3=3
fn seed_dv_rps0(s:ints) -> ints =
  ints_set(ints_set(ints_set(ints_set(
    seed_df80(s),
    9, 3), 10, 128), 11, 0), 15, 3);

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
  __l_rec(s, id, (validate_fiad(s, buf_len) == expect) ? 1 : 0);

// Batch 1: Valid headers & length boundaries (tests 0..11)
fn t00(s:ints) -> ints = __l_run_one(seed_df80(s), 0, 128, 1);
fn t01(s:ints) -> ints = __l_run_one(seed_df80_fn(s), 1, 128, 1);
fn t02(s:ints) -> ints = __l_run_one(seed_dv80(s), 2, 128, 1);
fn t03(s:ints) -> ints = __l_run_one(seed_if128(s), 3, 128, 1);
fn t04(s:ints) -> ints = __l_run_one(seed_iv254(s), 4, 128, 1);
fn t05(s:ints) -> ints = __l_run_one(seed_prog(s), 5, 128, 1);
fn t06(s:ints) -> ints = __l_run_one(ints_set(seed_prog(s), 10, 9), 6, 128, 1);
fn t07(s:ints) -> ints = __l_run_one(ints_set(seed_df80(s), 10, 8), 7, 128, 1);
fn t08(s:ints) -> ints = __l_run_one(seed_dv_rps0(s), 8, 128, 1);
fn t09(s:ints) -> ints = __l_run_one(seed_df80(s), 9, 256, 1);
fn t10(s:ints) -> ints = __l_run_one(seed_df80(s), 10, 0, 0);
fn t11(s:ints) -> ints = __l_run_one(seed_df80(s), 11, 7, 0);

// Batch 2: Length & signature guards (tests 12..23)
fn t12(s:ints) -> ints = __l_run_one(seed_df80(s), 12, 127, 0);
fn t13(s:ints) -> ints = __l_run_one(seed_df80(s), 13, 513, 0);
fn t14(s:ints) -> ints = __l_run_one(ints_set(seed_df80(s), 0, 6), 14, 128, 0);
fn t15(s:ints) -> ints = __l_run_one(ints_set(seed_df80(s), 0, 8), 15, 128, 0);
fn t16(s:ints) -> ints = __l_run_one(ints_set(seed_df80(s), 1, 116), 16, 128, 0);
fn t17(s:ints) -> ints = __l_run_one(ints_set(seed_df80(s), 2, 88), 17, 128, 0);
fn t18(s:ints) -> ints = __l_run_one(ints_set(seed_df80(s), 3, 88), 18, 128, 0);
fn t19(s:ints) -> ints = __l_run_one(ints_set(seed_df80(s), 4, 88), 19, 128, 0);
fn t20(s:ints) -> ints = __l_run_one(ints_set(seed_df80(s), 5, 88), 20, 128, 0);
fn t21(s:ints) -> ints = __l_run_one(ints_set(seed_df80(s), 6, 88), 21, 128, 0);
fn t22(s:ints) -> ints = __l_run_one(ints_set(seed_df80(s), 7, 88), 22, 128, 0);
fn t23(s:ints) -> ints = __l_run_one(ints_set(ints_set(seed_df80(s), 8, 0), 9, 0), 23, 128, 0);

// Batch 3: Flags & PROGRAM field constraints (tests 24..35)
fn t24(s:ints) -> ints = __l_run_one(ints_set(seed_df80(s), 10, 129), 24, 128, 0);
fn t25(s:ints) -> ints = __l_run_one(ints_set(seed_df80(s), 10, 131), 25, 128, 0);
fn t26(s:ints) -> ints = __l_run_one(ints_set(seed_df80(s), 10, 137), 26, 128, 0);
fn t27(s:ints) -> ints = __l_run_one(ints_set(seed_df80(s), 10, 4), 27, 128, 0);
fn t28(s:ints) -> ints = __l_run_one(ints_set(seed_df80(s), 10, 16), 28, 128, 0);
fn t29(s:ints) -> ints = __l_run_one(ints_set(seed_df80(s), 10, 32), 29, 128, 0);
fn t30(s:ints) -> ints = __l_run_one(ints_set(seed_df80(s), 10, 64), 30, 128, 0);
fn t31(s:ints) -> ints = __l_run_one(ints_set(seed_prog(s), 11, 1), 31, 128, 0);
fn t32(s:ints) -> ints = __l_run_one(ints_set(seed_prog(s), 13, 80), 32, 128, 0);
fn t33(s:ints) -> ints = __l_run_one(ints_set(seed_prog(s), 15, 1), 33, 128, 0);
fn t34(s:ints) -> ints = __l_run_one(ints_set(seed_df80(s), 11, 0), 34, 128, 0);
fn t35(s:ints) -> ints = __l_run_one(ints_set(seed_df80(s), 13, 0), 35, 128, 0);

// Batch 4: Geometry consistency & optional filename ASCII guards (tests 36..47)
fn t36(s:ints) -> ints = __l_run_one(ints_set(ints_set(seed_df80(s), 11, 4), 13, 64), 36, 128, 0);
fn t37(s:ints) -> ints = __l_run_one(ints_set(seed_df80(s), 15, 7), 37, 128, 0);
fn t38(s:ints) -> ints = __l_run_one(ints_set(seed_dv80(s), 13, 0), 38, 128, 0);
fn t39(s:ints) -> ints = __l_run_one(ints_set(seed_dv_rps0(s), 15, 4), 39, 128, 0);
fn t40(s:ints) -> ints = __l_run_one(ints_set(seed_dv80(s), 15, 7), 40, 128, 0);
fn t41(s:ints) -> ints = __l_run_one(ints_set(seed_df80_fn(s), 16, 7), 41, 128, 0);
fn t42(s:ints) -> ints = __l_run_one(ints_set(seed_df80_fn(s), 20, 31), 42, 128, 0);
fn t43(s:ints) -> ints = __l_run_one(ints_set(seed_df80_fn(s), 25, 127), 43, 128, 0);
fn t44(s:ints) -> ints = __l_run_one(ints_set(seed_df80_fn(s), 18, 128), 44, 128, 0);
fn t45(s:ints) -> ints = __l_run_one(ints_set(seed_df80_fn(s), 21, 255), 45, 128, 0);
fn t46(s:ints) -> ints = __l_run_one(ints_set(seed_df80_fn(s), 16, 0), 46, 128, 0);
fn t47(s:ints) -> ints = __l_run_one(ints_set(seed_df80_fn(s), 21, 0), 47, 128, 0);

fn run_b1(s:ints) -> ints = t11(t10(t09(t08(t07(t06(t05(t04(t03(t02(t01(t00(s))))))))))));
fn run_b2(s:ints) -> ints = t23(t22(t21(t20(t19(t18(t17(t16(t15(t14(t13(t12(s))))))))))));
fn run_b3(s:ints) -> ints = t35(t34(t33(t32(t31(t30(t29(t28(t27(t26(t25(t24(s))))))))))));
fn run_b4(s:ints) -> ints = t47(t46(t45(t44(t43(t42(t41(t40(t39(t38(t37(t36(s))))))))))));

// Summary tag: magic_tag = 0x54494621 ("TIF!" = 1414088225), all_ok = 1
fn finalize_summary(s:ints) -> ints =
  ints_set(ints_set(ints_set(s, 7936, 0), 7942, 1414088225), 7943, (ints_get(s, 7939, 0) == 0) ? 1 : 0);

fn init_summary(s:ints) -> ints =
  ints_set(ints_set(ints_set(ints_set(s, 7936, 0), 7937, 0), 7938, 0), 7939, 0);

fn main(s:ints) -> ints =
  finalize_summary(run_b4(run_b3(run_b2(run_b1(init_summary(s))))));
