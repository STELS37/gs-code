// SAM Coupe (.sad) Disk Image 22-Byte Header & Geometry Verifier (Pure-GS Zero-Libc)
// Strict linear s:ints, no recursion, no nested iterate, no signed i32 bit-31 shifts.
// ABI: --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
//
// Header layout (22 bytes, 0x00..0x15):
//   0..17: exact 18-byte ASCII signature "Aley's disk backup"
//   18:    sides              in {1, 2}
//   19:    tracks             in 1..85
//   20:    sectors_per_track  in 1..32
//   21:    sector_size_div64  in {2, 4, 8, 16} (sector_size = div64 * 64 in {128, 256, 512, 1024})
//
// Exact-size check (max valid = 22 + 2 * 85 * 32 * 1024 = 5,570,582, zero bit-31 overflow):
//   exact_mode == 1 -> buf_len == 22 + sides * tracks * sectors_per_track * (div64 * 64)
//   exact_mode == 0 -> header-only slice mode (buf_len == 22)
//
// Memory layout in s:ints (8192 ints):
//   [0..63]      working SAD header buffer
//   [7900..7901] validation result scratch (ok, expected_len)
//   [7936..7943] summary tuple: (0, total, passed, failed, last_id, last_ok, magic_tag, all_ok)
//   [8000..8063] per-test result slots (1=PASS, 0=FAIL)

fn b_at(s:ints, off:int) -> int = ints_get(s, off, 0);

fn in_range(v:int, lo:int, hi:int) -> int =
  ((v >= lo) && (v <= hi)) ? 1 : 0;

// Exact 18-byte signature "Aley's disk backup"
fn magic_a(s:ints) -> int =
  ((b_at(s, 0) == 65) && (b_at(s, 1) == 108) && (b_at(s, 2) == 101) && (b_at(s, 3) == 121) &&
   (b_at(s, 4) == 39) && (b_at(s, 5) == 115) && (b_at(s, 6) == 32) && (b_at(s, 7) == 100) &&
   (b_at(s, 8) == 105)) ? 1 : 0;

fn magic_b(s:ints) -> int =
  ((b_at(s, 9) == 115) && (b_at(s, 10) == 107) && (b_at(s, 11) == 32) && (b_at(s, 12) == 98) &&
   (b_at(s, 13) == 97) && (b_at(s, 14) == 99) && (b_at(s, 15) == 107) && (b_at(s, 16) == 117) &&
   (b_at(s, 17) == 112)) ? 1 : 0;

fn check_magic(s:ints) -> int =
  ((magic_a(s) == 1) && (magic_b(s) == 1)) ? 1 : 0;

fn sides_ok(v:int) -> int = ((v == 1) || (v == 2)) ? 1 : 0;

fn div64_ok(v:int) -> int =
  ((v == 2) || (v == 4) || (v == 8) || (v == 16)) ? 1 : 0;

fn expected_size(s:ints) -> int =
  22 + (b_at(s, 18) * b_at(s, 19) * b_at(s, 20) * (b_at(s, 21) * 64));

fn check_geom(s:ints) -> int =
  ((sides_ok(b_at(s, 18)) == 1) &&
   (in_range(b_at(s, 19), 1, 85) == 1) &&
   (in_range(b_at(s, 20), 1, 32) == 1) &&
   (div64_ok(b_at(s, 21)) == 1)) ? 1 : 0;

fn check_len(s:ints, buf_len:int, exact_mode:int) -> int =
  (exact_mode == 1)
    ? ((buf_len == expected_size(s)) ? 1 : 0)
    : ((buf_len == 22) ? 1 : 0);

fn check_sad(s:ints, buf_len:int, exact_mode:int) -> int =
  ((buf_len >= 22) &&
   ((exact_mode == 0) || (exact_mode == 1)) &&
   (check_magic(s) == 1) &&
   (check_geom(s) == 1) &&
   (check_len(s, buf_len, exact_mode) == 1)) ? 1 : 0;

// Strict single-use linear wrapper & summary helpers
fn __l_store_res(s:ints, ok:int) -> ints = ints_set(s, 7900, ok);

fn __l_validate_sad(s:ints, buf_len:int, exact_mode:int) -> ints =
  __l_store_res(s, check_sad(s, buf_len, exact_mode));

fn __l_rec_pass(s:ints, id:int, tot:int, pas:int, fai:int) -> ints =
  ints_set(
    ints_set(
      ints_set(
        ints_set(
          ints_set(
            ints_set(s, 8000 + id, 1),
            7937, tot + 1),
          7938, pas + 1),
        7939, fai),
      7940, id),
    7941, 1);

fn __l_rec_fail(s:ints, id:int, tot:int, pas:int, fai:int) -> ints =
  ints_set(
    ints_set(
      ints_set(
        ints_set(
          ints_set(
            ints_set(s, 8000 + id, 0),
            7937, tot + 1),
          7938, pas),
        7939, fai + 1),
      7940, id),
    7941, 0);

fn __l_record_res(s:ints, id:int, ok:int) -> ints =
  (ok == 1)
    ? __l_rec_pass(s, id, ints_get(s, 7937, 0), ints_get(s, 7938, 0), ints_get(s, 7939, 0))
    : __l_rec_fail(s, id, ints_get(s, 7937, 0), ints_get(s, 7938, 0), ints_get(s, 7939, 0));

fn __l_run_after(s:ints, id:int, want:int) -> ints =
  __l_record_res(s, id, (ints_get(s, 7900, 0) == want) ? 1 : 0);

fn __l_run_one(s:ints, id:int, buf_len:int, exact_mode:int, want:int) -> ints =
  __l_run_after(__l_validate_sad(s, buf_len, exact_mode), id, want);

// Seed helpers
fn __l_clr8(s:ints, off:int) -> ints =
  ints_set(ints_set(ints_set(ints_set(
    ints_set(ints_set(ints_set(ints_set(s, off, 0), off+1, 0), off+2, 0), off+3, 0),
    off+4, 0), off+5, 0), off+6, 0), off+7, 0);

fn __l_clr32(s:ints) -> ints =
  __l_clr8(__l_clr8(__l_clr8(__l_clr8(s, 0), 8), 16), 24);

fn __l_put_sig_a(s:ints) -> ints =
  ints_set(ints_set(ints_set(ints_set(
    ints_set(ints_set(ints_set(ints_set(ints_set(s,
      0, 65), 1, 108), 2, 101), 3, 121),
      4, 39), 5, 115), 6, 32), 7, 100), 8, 105);

fn __l_put_sig_b(s:ints) -> ints =
  ints_set(ints_set(ints_set(ints_set(
    ints_set(ints_set(ints_set(ints_set(ints_set(s,
      9, 115), 10, 107), 11, 32), 12, 98),
      13, 97), 14, 99), 15, 107), 16, 117), 17, 112);

fn seed_geom(s:ints, sides:int, tr:int, spt:int, d64:int) -> ints =
  ints_set(ints_set(ints_set(ints_set(
    __l_put_sig_b(__l_put_sig_a(__l_clr32(s))),
    18, sides), 19, tr), 20, spt), 21, d64);

// Standard SAM Coupe 800KB image: 2 sides, 80 tracks, 10 sectors, 512 B (div64=8) => 819222 B
fn seed_valid(s:ints) -> ints = seed_geom(s, 2, 80, 10, 8);

// Batch 1: valid standard & boundary geometries (exact-size + header-only modes) (tests 0..11)
fn t00(s:ints) -> ints = __l_run_one(seed_valid(s), 0, 819222, 1, 1);
fn t01(s:ints) -> ints = __l_run_one(seed_valid(s), 1, 22, 0, 1);
fn t02(s:ints) -> ints = __l_run_one(seed_geom(s, 1, 1, 1, 2), 2, 150, 1, 1);
fn t03(s:ints) -> ints = __l_run_one(seed_geom(s, 1, 40, 10, 4), 3, 102422, 1, 1);
fn t04(s:ints) -> ints = __l_run_one(seed_geom(s, 2, 85, 32, 16), 4, 5570582, 1, 1);
fn t05(s:ints) -> ints = __l_run_one(seed_geom(s, 1, 80, 9, 8), 5, 368662, 1, 1);
fn t06(s:ints) -> ints = __l_run_one(seed_geom(s, 2, 80, 18, 8), 6, 1474582, 1, 1);
fn t07(s:ints) -> ints = __l_run_one(seed_geom(s, 2, 80, 5, 16), 7, 819222, 1, 1);
fn t08(s:ints) -> ints = __l_run_one(seed_geom(s, 1, 1, 32, 2), 8, 4118, 1, 1);
fn t09(s:ints) -> ints = __l_run_one(seed_geom(s, 2, 85, 1, 4), 9, 43542, 1, 1);
fn t10(s:ints) -> ints = __l_run_one(seed_geom(s, 1, 85, 32, 16), 10, 2785302, 1, 1);
fn t11(s:ints) -> ints = __l_run_one(seed_geom(s, 2, 1, 1, 2), 11, 22, 0, 1);

// Batch 2: truncation, signature mismatch & high-bit guards (tests 12..23)
fn t12(s:ints) -> ints = __l_run_one(seed_valid(s), 12, 21, 0, 0);
fn t13(s:ints) -> ints = __l_run_one(seed_valid(s), 13, 0, 0, 0);
fn t14(s:ints) -> ints = __l_run_one(seed_valid(s), 14, 23, 0, 0);
fn t15(s:ints) -> ints = __l_run_one(seed_valid(s), 15, 22, 2, 0);
fn t16(s:ints) -> ints = __l_run_one(ints_set(seed_valid(s), 0, 66), 16, 22, 0, 0);
fn t17(s:ints) -> ints = __l_run_one(ints_set(seed_valid(s), 4, 34), 17, 22, 0, 0);
fn t18(s:ints) -> ints = __l_run_one(ints_set(seed_valid(s), 6, 95), 18, 22, 0, 0);
fn t19(s:ints) -> ints = __l_run_one(ints_set(seed_valid(s), 11, 95), 19, 22, 0, 0);
fn t20(s:ints) -> ints = __l_run_one(ints_set(seed_valid(s), 12, 66), 20, 22, 0, 0);
fn t21(s:ints) -> ints = __l_run_one(ints_set(seed_valid(s), 17, 113), 21, 22, 0, 0);
fn t22(s:ints) -> ints = __l_run_one(ints_set(seed_valid(s), 0, 128), 22, 22, 0, 0);
fn t23(s:ints) -> ints = __l_run_one(ints_set(seed_valid(s), 17, 0), 23, 22, 0, 0);

// Batch 3: sides, tracks & sectors_per_track bounds guards (tests 24..35)
fn t24(s:ints) -> ints = __l_run_one(seed_geom(s, 0, 80, 10, 8), 24, 22, 0, 0);
fn t25(s:ints) -> ints = __l_run_one(seed_geom(s, 3, 80, 10, 8), 25, 22, 0, 0);
fn t26(s:ints) -> ints = __l_run_one(seed_geom(s, 128, 80, 10, 8), 26, 22, 0, 0);
fn t27(s:ints) -> ints = __l_run_one(seed_geom(s, 0 - 1, 80, 10, 8), 27, 22, 0, 0);
fn t28(s:ints) -> ints = __l_run_one(seed_geom(s, 2, 0, 10, 8), 28, 22, 0, 0);
fn t29(s:ints) -> ints = __l_run_one(seed_geom(s, 2, 86, 10, 8), 29, 22, 0, 0);
fn t30(s:ints) -> ints = __l_run_one(seed_geom(s, 2, 255, 10, 8), 30, 22, 0, 0);
fn t31(s:ints) -> ints = __l_run_one(seed_geom(s, 2, 0 - 5, 10, 8), 31, 22, 0, 0);
fn t32(s:ints) -> ints = __l_run_one(seed_geom(s, 2, 80, 0, 8), 32, 22, 0, 0);
fn t33(s:ints) -> ints = __l_run_one(seed_geom(s, 2, 80, 33, 8), 33, 22, 0, 0);
fn t34(s:ints) -> ints = __l_run_one(seed_geom(s, 2, 80, 255, 8), 34, 22, 0, 0);
fn t35(s:ints) -> ints = __l_run_one(seed_geom(s, 2, 80, 128, 8), 35, 22, 0, 0);

// Batch 4: sector_size_div64 allowlist & exact-size mismatch guards (tests 36..47)
fn t36(s:ints) -> ints = __l_run_one(seed_geom(s, 2, 80, 10, 0), 36, 22, 0, 0);
fn t37(s:ints) -> ints = __l_run_one(seed_geom(s, 2, 80, 10, 1), 37, 22, 0, 0);
fn t38(s:ints) -> ints = __l_run_one(seed_geom(s, 2, 80, 10, 3), 38, 22, 0, 0);
fn t39(s:ints) -> ints = __l_run_one(seed_geom(s, 2, 80, 10, 5), 39, 22, 0, 0);
fn t40(s:ints) -> ints = __l_run_one(seed_geom(s, 2, 80, 10, 6), 40, 22, 0, 0);
fn t41(s:ints) -> ints = __l_run_one(seed_geom(s, 2, 80, 10, 12), 41, 22, 0, 0);
fn t42(s:ints) -> ints = __l_run_one(seed_geom(s, 2, 80, 10, 17), 42, 22, 0, 0);
fn t43(s:ints) -> ints = __l_run_one(seed_geom(s, 2, 80, 10, 128), 43, 22, 0, 0);
fn t44(s:ints) -> ints = __l_run_one(seed_valid(s), 44, 819221, 1, 0);
fn t45(s:ints) -> ints = __l_run_one(seed_valid(s), 45, 819223, 1, 0);
fn t46(s:ints) -> ints = __l_run_one(seed_valid(s), 46, 22, 1, 0);
fn t47(s:ints) -> ints = __l_run_one(seed_geom(s, 2, 85, 32, 16), 47, 5570581, 1, 0);

fn run_b1(s:ints) -> ints = t11(t10(t09(t08(t07(t06(t05(t04(t03(t02(t01(t00(s))))))))))));
fn run_b2(s:ints) -> ints = t23(t22(t21(t20(t19(t18(t17(t16(t15(t14(t13(t12(s))))))))))));
fn run_b3(s:ints) -> ints = t35(t34(t33(t32(t31(t30(t29(t28(t27(t26(t25(t24(s))))))))))));
fn run_b4(s:ints) -> ints = t47(t46(t45(t44(t43(t42(t41(t40(t39(t38(t37(t36(s))))))))))));

// Summary tag: magic_tag = 0x53414421 ("SAD!" = 1396786209), all_ok = 1
fn finalize_summary(s:ints) -> ints =
  ints_set(ints_set(ints_set(s, 7936, 0), 7942, 1396786209), 7943, (ints_get(s, 7939, 0) == 0) ? 1 : 0);

fn init_summary(s:ints) -> ints =
  ints_set(ints_set(ints_set(ints_set(s, 7936, 0), 7937, 0), 7938, 0), 7939, 0);

fn main(s:ints) -> ints =
  finalize_summary(run_b4(run_b3(run_b2(run_b1(init_summary(s))))));
