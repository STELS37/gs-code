// Atari ST/TT TOS (.prg/.tos/.ttp) 28-byte GEMDOS Header & Section Bounds Validator
// Pure-GS Zero-Libc ELF64. Strict linear s:ints, no recursion, no nested iterate, no bit-31 shifts.
// ABI: --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
//
// Header layout (28 bytes, 0x00..0x1B):
//   0x00..0x01  BE16 ph_branch   == 0x601A (96, 26)
//   0x02..0x05  BE32 ph_tlen     text size (>= 2)
//   0x06..0x09  BE32 ph_dlen     data size
//   0x0A..0x0D  BE32 ph_blen     bss size (anti-bomb cap: hi16 <= 1024)
//   0x0E..0x11  BE32 ph_slen     symbol table size (multiple of 14 if > 0)
//   0x12..0x15  BE32 ph_res1     == 0
//   0x16..0x19  BE32 ph_prgflags valid mask (b22=0, b23=0, b24 in {0,16}, b25 in 0..63)
//   0x1A..0x1B  BE16 ph_absflag  0 or 1
//
// Overflow-safe bounds:
//   buf_len in 28..65536
//   t_hi == 0, d_hi == 0, s_hi == 0 (no bit-31 or 32-bit overflow)
//   28 + t_lo + d_lo + s_lo <= buf_len
//
// Memory layout in s:ints (8192 ints):
//   [0..511]     working PRG header buffer
//   [7936..7943] summary tuple: (0, total, passed, failed, last_id, last_ok, magic_tag, all_ok)
//   [8000..8063] per-test result slots (1=PASS, 0=FAIL)

fn b_at(s:ints, off:int) -> int = ints_get(s, off, 0);

fn be16(s:ints, off:int) -> int =
  (b_at(s, off) * 256) + b_at(s, off + 1);

fn in_range(v:int, lo:int, hi:int) -> int =
  ((v >= lo) && (v <= hi)) ? 1 : 0;

fn magic_ok(s:ints) -> int =
  ((b_at(s, 0) == 96) && (b_at(s, 1) == 26)) ? 1 : 0;

fn res1_ok(s:ints) -> int =
  ((b_at(s, 18) == 0) &&
   (b_at(s, 19) == 0) &&
   (b_at(s, 20) == 0) &&
   (b_at(s, 21) == 0)) ? 1 : 0;

fn prgflags_ok(s:ints) -> int =
  ((b_at(s, 22) == 0) &&
   (b_at(s, 23) == 0) &&
   ((b_at(s, 24) == 0) || (b_at(s, 24) == 16)) &&
   (in_range(b_at(s, 25), 0, 63) == 1)) ? 1 : 0;

fn absflag_ok(s:ints) -> int =
  ((b_at(s, 26) == 0) && ((b_at(s, 27) == 0) || (b_at(s, 27) == 1))) ? 1 : 0;

fn sections_ok(s:ints, buf_len:int) -> int =
  ((be16(s, 2) == 0) &&
   (be16(s, 4) >= 2) &&
   (be16(s, 6) == 0) &&
   (be16(s, 10) <= 1024) &&
   (be16(s, 14) == 0) &&
   ((be16(s, 16) % 14) == 0) &&
   ((28 + be16(s, 4) + be16(s, 8) + be16(s, 16)) <= buf_len)) ? 1 : 0;

fn validate_prg(s:ints, buf_len:int) -> int =
  ((in_range(buf_len, 28, 65536) == 1) &&
   (magic_ok(s) == 1) &&
   (res1_ok(s) == 1) &&
   (prgflags_ok(s) == 1) &&
   (absflag_ok(s) == 1) &&
   (sections_ok(s, buf_len) == 1)) ? 1 : 0;

// Clear [0..31] header window
fn __l_z1(s:ints, off:int) -> ints = ints_set(s, off, 0);
fn __l_z4(s:ints, off:int) -> ints = __l_z1(__l_z1(__l_z1(__l_z1(s, off), off + 1), off + 2), off + 3);
fn __l_z16(s:ints, off:int) -> ints = __l_z4(__l_z4(__l_z4(__l_z4(s, off), off + 4), off + 8), off + 12);
fn __l_clr32(s:ints) -> ints = __l_z16(__l_z16(s, 0), 16);

// Base valid PRG: 0x601A, tlen=2, dlen=0, blen=0, slen=0, res1=0, flags=0, abs=0
fn seed_prg(s:ints) -> ints =
  ints_set(ints_set(ints_set(__l_clr32(s), 0, 96), 1, 26), 5, 2);

// PRG with text=256, data=64, bss=128, sym=28 (2 * 14)
fn seed_full(s:ints) -> ints =
  ints_set(ints_set(ints_set(ints_set(ints_set(
    seed_prg(s),
    4, 1), 5, 0), 9, 64), 13, 128), 17, 28);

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
  __l_rec(s, id, (validate_prg(s, buf_len) == expect) ? 1 : 0);

// Batch 1: Valid headers (tests 0..9) + length guards (tests 10..11)
fn t00(s:ints) -> ints = __l_run_one(seed_prg(s), 0, 30, 1);
fn t01(s:ints) -> ints = __l_run_one(ints_set(seed_prg(s), 9, 10), 1, 40, 1);
fn t02(s:ints) -> ints = __l_run_one(ints_set(seed_prg(s), 13, 255), 2, 30, 1);
fn t03(s:ints) -> ints = __l_run_one(ints_set(seed_prg(s), 17, 14), 3, 44, 1);
fn t04(s:ints) -> ints = __l_run_one(seed_full(s), 4, 376, 1);
fn t05(s:ints) -> ints = __l_run_one(ints_set(seed_prg(s), 25, 7), 5, 30, 1);
fn t06(s:ints) -> ints = __l_run_one(ints_set(seed_prg(s), 25, 48), 6, 30, 1);
fn t07(s:ints) -> ints = __l_run_one(ints_set(seed_prg(s), 24, 16), 7, 30, 1);
fn t08(s:ints) -> ints = __l_run_one(ints_set(seed_prg(s), 27, 1), 8, 30, 1);
fn t09(s:ints) -> ints = __l_run_one(seed_full(s), 9, 65536, 1);
fn t10(s:ints) -> ints = __l_run_one(seed_prg(s), 10, 0, 0);
fn t11(s:ints) -> ints = __l_run_one(seed_prg(s), 11, 27, 0);

// Batch 2: Oversized buf_len, magic, text, data, bss guards (tests 12..23)
fn t12(s:ints) -> ints = __l_run_one(seed_prg(s), 12, 65537, 0);
fn t13(s:ints) -> ints = __l_run_one(ints_set(seed_prg(s), 1, 27), 13, 30, 0);
fn t14(s:ints) -> ints = __l_run_one(ints_set(seed_prg(s), 0, 97), 14, 30, 0);
fn t15(s:ints) -> ints = __l_run_one(ints_set(ints_set(seed_prg(s), 0, 0), 1, 0), 15, 30, 0);
fn t16(s:ints) -> ints = __l_run_one(ints_set(ints_set(seed_prg(s), 0, 255), 1, 255), 16, 30, 0);
fn t17(s:ints) -> ints = __l_run_one(ints_set(seed_prg(s), 5, 0), 17, 30, 0);
fn t18(s:ints) -> ints = __l_run_one(ints_set(seed_prg(s), 5, 1), 18, 30, 0);
fn t19(s:ints) -> ints = __l_run_one(ints_set(seed_prg(s), 3, 1), 19, 30, 0);
fn t20(s:ints) -> ints = __l_run_one(ints_set(seed_prg(s), 7, 1), 20, 30, 0);
fn t21(s:ints) -> ints = __l_run_one(ints_set(seed_prg(s), 6, 128), 21, 30, 0);
fn t22(s:ints) -> ints = __l_run_one(ints_set(seed_prg(s), 9, 10), 22, 39, 0);
fn t23(s:ints) -> ints = __l_run_one(ints_set(ints_set(seed_prg(s), 10, 4), 11, 1), 23, 30, 0);

// Batch 3: BSS bomb, symbol alignment/overflow, reserved bytes (tests 24..35)
fn t24(s:ints) -> ints = __l_run_one(ints_set(seed_prg(s), 10, 128), 24, 30, 0);
fn t25(s:ints) -> ints = __l_run_one(ints_set(ints_set(seed_prg(s), 10, 255), 11, 255), 25, 30, 0);
fn t26(s:ints) -> ints = __l_run_one(ints_set(seed_prg(s), 17, 1), 26, 100, 0);
fn t27(s:ints) -> ints = __l_run_one(ints_set(seed_prg(s), 17, 7), 27, 100, 0);
fn t28(s:ints) -> ints = __l_run_one(ints_set(seed_prg(s), 17, 13), 28, 100, 0);
fn t29(s:ints) -> ints = __l_run_one(ints_set(seed_prg(s), 17, 15), 29, 100, 0);
fn t30(s:ints) -> ints = __l_run_one(ints_set(seed_prg(s), 15, 1), 30, 100, 0);
fn t31(s:ints) -> ints = __l_run_one(ints_set(seed_prg(s), 17, 14), 31, 43, 0);
fn t32(s:ints) -> ints = __l_run_one(ints_set(seed_prg(s), 18, 1), 32, 30, 0);
fn t33(s:ints) -> ints = __l_run_one(ints_set(seed_prg(s), 19, 1), 33, 30, 0);
fn t34(s:ints) -> ints = __l_run_one(ints_set(seed_prg(s), 20, 1), 34, 30, 0);
fn t35(s:ints) -> ints = __l_run_one(ints_set(seed_prg(s), 21, 128), 35, 30, 0);

// Batch 4: Invalid flags, absflag, and exact off-by-one bounds (tests 36..47)
fn t36(s:ints) -> ints = __l_run_one(ints_set(seed_prg(s), 22, 128), 36, 30, 0);
fn t37(s:ints) -> ints = __l_run_one(ints_set(seed_prg(s), 22, 1), 37, 30, 0);
fn t38(s:ints) -> ints = __l_run_one(ints_set(seed_prg(s), 23, 1), 38, 30, 0);
fn t39(s:ints) -> ints = __l_run_one(ints_set(seed_prg(s), 24, 1), 39, 30, 0);
fn t40(s:ints) -> ints = __l_run_one(ints_set(seed_prg(s), 24, 17), 40, 30, 0);
fn t41(s:ints) -> ints = __l_run_one(ints_set(seed_prg(s), 25, 64), 41, 30, 0);
fn t42(s:ints) -> ints = __l_run_one(ints_set(seed_prg(s), 27, 2), 42, 30, 0);
fn t43(s:ints) -> ints = __l_run_one(ints_set(seed_prg(s), 27, 255), 43, 30, 0);
fn t44(s:ints) -> ints = __l_run_one(ints_set(seed_prg(s), 26, 1), 44, 30, 0);
fn t45(s:ints) -> ints = __l_run_one(ints_set(ints_set(seed_prg(s), 26, 255), 27, 255), 45, 30, 0);
fn t46(s:ints) -> ints = __l_run_one(seed_full(s), 46, 375, 0);
fn t47(s:ints) -> ints = __l_run_one(seed_prg(s), 47, 28, 0);

fn run_b1(s:ints) -> ints = t11(t10(t09(t08(t07(t06(t05(t04(t03(t02(t01(t00(s))))))))))));
fn run_b2(s:ints) -> ints = t23(t22(t21(t20(t19(t18(t17(t16(t15(t14(t13(t12(s))))))))))));
fn run_b3(s:ints) -> ints = t35(t34(t33(t32(t31(t30(t29(t28(t27(t26(t25(t24(s))))))))))));
fn run_b4(s:ints) -> ints = t47(t46(t45(t44(t43(t42(t41(t40(t39(t38(t37(t36(s))))))))))));

// Summary tag: magic_tag = 0x50524721 ("PRG!" = 1347569441), all_ok = 1
fn finalize_summary(s:ints) -> ints =
  ints_set(ints_set(ints_set(s, 7936, 0), 7942, 1347569441), 7943, (ints_get(s, 7939, 0) == 0) ? 1 : 0);

fn init_summary(s:ints) -> ints =
  ints_set(ints_set(ints_set(ints_set(s, 7936, 0), 7937, 0), 7938, 0), 7939, 0);

fn main(s:ints) -> ints =
  finalize_summary(run_b4(run_b3(run_b2(run_b1(init_summary(s))))));
