// Atari ST DEGAS (.PI1/.PI2/.PI3/.PC1/.PC2/.PC3) 34-byte Header & 9-bit Palette Validator
// Pure-GS Zero-Libc ELF64. Strict linear s:ints, no recursion, no nested iterate, no bit-31 shifts.
// ABI: --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
//
// Header layout (34 bytes, big-endian, 0x00..0x21):
//   0x00        compression flag: 0x00 (uncompressed .PI*) or 0x80 (compressed .PC*)
//   0x01        resolution: 0 (low 320x200), 1 (med 640x200), 2 (high 640x400)
//   0x02..0x21  16 BE16 ST 9-bit RGB palette entries, each with (entry & 0xF888) == 0
//               i.e. hi <= 7 and ((lo / 8) % 2 == 0) and (lo / 128 == 0)
//
// Size rules:
//   uncompressed (.PI*): buf_len in {34 (header), 32034 (std), 32066 (DEGAS Elite)}
//   compressed (.PC*):   34 <= buf_len <= 65536
//
// Memory layout in s:ints (8192 ints):
//   [0..33]      working 34-byte header buffer
//   [7936..7943] summary tuple: (0, total, passed, failed, last_id, last_ok, magic_tag, all_ok)
//   [8000..8063] per-test result slots (1=PASS, 0=FAIL)

fn b_at(s:ints, off:int) -> int = ints_get(s, off, 0);

fn in_range(v:int, lo:int, hi:int) -> int =
  ((v >= lo) && (v <= hi)) ? 1 : 0;

// Check ST 9-bit palette entry at byte offset off: (entry & 0xF888) == 0
fn pal_ok(s:ints, off:int) -> int =
  ((b_at(s, off) <= 7) &&
   (((b_at(s, off + 1) / 8) % 2) == 0) &&
   ((b_at(s, off + 1) / 128) == 0)) ? 1 : 0;

fn pal_a(s:ints) -> int =
  ((pal_ok(s, 2) == 1) && (pal_ok(s, 4) == 1) &&
   (pal_ok(s, 6) == 1) && (pal_ok(s, 8) == 1) &&
   (pal_ok(s, 10) == 1) && (pal_ok(s, 12) == 1) &&
   (pal_ok(s, 14) == 1) && (pal_ok(s, 16) == 1)) ? 1 : 0;

fn pal_b(s:ints) -> int =
  ((pal_ok(s, 18) == 1) && (pal_ok(s, 20) == 1) &&
   (pal_ok(s, 22) == 1) && (pal_ok(s, 24) == 1) &&
   (pal_ok(s, 26) == 1) && (pal_ok(s, 28) == 1) &&
   (pal_ok(s, 30) == 1) && (pal_ok(s, 32) == 1)) ? 1 : 0;

fn res_ok(s:ints) -> int =
  (((b_at(s, 0) == 0) || (b_at(s, 0) == 128)) &&
   (in_range(b_at(s, 1), 0, 2) == 1)) ? 1 : 0;

fn size_ok(comp:int, buf_len:int) -> int =
  (comp == 0) ?
    (((buf_len == 34) || (buf_len == 32034) || (buf_len == 32066)) ? 1 : 0) :
    in_range(buf_len, 34, 65536);

fn validate_degas(s:ints, buf_len:int) -> int =
  ((buf_len >= 34) &&
   (res_ok(s) == 1) &&
   (size_ok(b_at(s, 0), buf_len) == 1) &&
   (pal_a(s) == 1) &&
   (pal_b(s) == 1)) ? 1 : 0;

fn __l_z1(s:ints, off:int) -> ints = ints_set(s, off, 0);
fn __l_z4(s:ints, off:int) -> ints = __l_z1(__l_z1(__l_z1(__l_z1(s, off), off + 1), off + 2), off + 3);
fn __l_z16(s:ints, off:int) -> ints = __l_z4(__l_z4(__l_z4(__l_z4(s, off), off + 4), off + 8), off + 12);
fn __l_clr(s:ints) -> ints = __l_z1(__l_z1(__l_z16(__l_z16(s, 0), 16), 32), 33);

// Baseline valid .PI1 header: uncompressed, low res, zeroed 16-entry palette
fn seed_degas(s:ints) -> ints = __l_clr(s);

fn set_pal(s:ints, idx:int, hi:int, lo:int) -> ints =
  ints_set(ints_set(s, 2 + (idx * 2), hi), 3 + (idx * 2), lo);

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
  __l_rec(s, tid, (validate_degas(s, buf_len) == want) ? 1 : 0);

// Batch 1: valid uncompressed/compressed modes, resolutions & palette (tests 0..11)
fn t00(s:ints) -> ints = __l_run_one(seed_degas(s), 0, 32034, 1);
fn t01(s:ints) -> ints = __l_run_one(ints_set(seed_degas(s), 1, 1), 1, 32034, 1);
fn t02(s:ints) -> ints = __l_run_one(ints_set(seed_degas(s), 1, 2), 2, 32034, 1);
fn t03(s:ints) -> ints = __l_run_one(seed_degas(s), 3, 34, 1);
fn t04(s:ints) -> ints = __l_run_one(seed_degas(s), 4, 32066, 1);
fn t05(s:ints) -> ints = __l_run_one(ints_set(seed_degas(s), 0, 128), 5, 4096, 1);
fn t06(s:ints) -> ints = __l_run_one(ints_set(ints_set(seed_degas(s), 0, 128), 1, 1), 6, 34, 1);
fn t07(s:ints) -> ints = __l_run_one(ints_set(ints_set(seed_degas(s), 0, 128), 1, 2), 7, 16384, 1);
fn t08(s:ints) -> ints = __l_run_one(set_pal(seed_degas(s), 0, 7, 119), 8, 32034, 1);
fn t09(s:ints) -> ints = __l_run_one(set_pal(seed_degas(s), 15, 7, 7), 9, 32034, 1);
fn t10(s:ints) -> ints = __l_run_one(set_pal(seed_degas(s), 5, 0, 112), 10, 32034, 1);
fn t11(s:ints) -> ints = __l_run_one(set_pal(seed_degas(s), 8, 3, 81), 11, 32034, 1);

// Batch 2: truncation, bad sizes & compression/resolution flags (tests 12..23)
fn t12(s:ints) -> ints = __l_run_one(seed_degas(s), 12, 0, 0);
fn t13(s:ints) -> ints = __l_run_one(seed_degas(s), 13, 33, 0);
fn t14(s:ints) -> ints = __l_run_one(seed_degas(s), 14, 1, 0);
fn t15(s:ints) -> ints = __l_run_one(seed_degas(s), 15, 35, 0);
fn t16(s:ints) -> ints = __l_run_one(seed_degas(s), 16, 32033, 0);
fn t17(s:ints) -> ints = __l_run_one(seed_degas(s), 17, 32035, 0);
fn t18(s:ints) -> ints = __l_run_one(ints_set(seed_degas(s), 0, 128), 18, 65537, 0);
fn t19(s:ints) -> ints = __l_run_one(ints_set(seed_degas(s), 0, 1), 19, 32034, 0);
fn t20(s:ints) -> ints = __l_run_one(ints_set(seed_degas(s), 0, 64), 20, 32034, 0);
fn t21(s:ints) -> ints = __l_run_one(ints_set(seed_degas(s), 0, 129), 21, 32034, 0);
fn t22(s:ints) -> ints = __l_run_one(ints_set(seed_degas(s), 0, 255), 22, 32034, 0);
fn t23(s:ints) -> ints = __l_run_one(ints_set(seed_degas(s), 1, 3), 23, 32034, 0);

// Batch 3: bad resolution & palette high-byte mask 0xF8 violations (tests 24..35)
fn t24(s:ints) -> ints = __l_run_one(ints_set(seed_degas(s), 1, 4), 24, 32034, 0);
fn t25(s:ints) -> ints = __l_run_one(ints_set(seed_degas(s), 1, 255), 25, 32034, 0);
fn t26(s:ints) -> ints = __l_run_one(ints_set(ints_set(seed_degas(s), 0, 128), 1, 3), 26, 4096, 0);
fn t27(s:ints) -> ints = __l_run_one(set_pal(seed_degas(s), 0, 8, 0), 27, 32034, 0);
fn t28(s:ints) -> ints = __l_run_one(set_pal(seed_degas(s), 0, 16, 0), 28, 32034, 0);
fn t29(s:ints) -> ints = __l_run_one(set_pal(seed_degas(s), 0, 128, 0), 29, 32034, 0);
fn t30(s:ints) -> ints = __l_run_one(set_pal(seed_degas(s), 0, 255, 0), 30, 32034, 0);
fn t31(s:ints) -> ints = __l_run_one(set_pal(seed_degas(s), 1, 8, 0), 31, 32034, 0);
fn t32(s:ints) -> ints = __l_run_one(set_pal(seed_degas(s), 4, 15, 0), 32, 32034, 0);
fn t33(s:ints) -> ints = __l_run_one(set_pal(seed_degas(s), 8, 9, 0), 33, 32034, 0);
fn t34(s:ints) -> ints = __l_run_one(set_pal(seed_degas(s), 12, 32, 0), 34, 32034, 0);
fn t35(s:ints) -> ints = __l_run_one(set_pal(seed_degas(s), 15, 8, 0), 35, 32034, 0);

// Batch 4: palette low-byte mask 0x88 violations (tests 36..47)
fn t36(s:ints) -> ints = __l_run_one(set_pal(seed_degas(s), 0, 0, 8), 36, 32034, 0);
fn t37(s:ints) -> ints = __l_run_one(set_pal(seed_degas(s), 0, 0, 128), 37, 32034, 0);
fn t38(s:ints) -> ints = __l_run_one(set_pal(seed_degas(s), 0, 0, 136), 38, 32034, 0);
fn t39(s:ints) -> ints = __l_run_one(set_pal(seed_degas(s), 0, 0, 255), 39, 32034, 0);
fn t40(s:ints) -> ints = __l_run_one(set_pal(seed_degas(s), 2, 0, 8), 40, 32034, 0);
fn t41(s:ints) -> ints = __l_run_one(set_pal(seed_degas(s), 5, 0, 128), 41, 32034, 0);
fn t42(s:ints) -> ints = __l_run_one(set_pal(seed_degas(s), 7, 0, 24), 42, 32034, 0);
fn t43(s:ints) -> ints = __l_run_one(set_pal(seed_degas(s), 10, 0, 132), 43, 32034, 0);
fn t44(s:ints) -> ints = __l_run_one(set_pal(seed_degas(s), 14, 0, 128), 44, 32034, 0);
fn t45(s:ints) -> ints = __l_run_one(set_pal(seed_degas(s), 15, 0, 8), 45, 32034, 0);
fn t46(s:ints) -> ints = __l_run_one(set_pal(seed_degas(s), 15, 0, 128), 46, 32034, 0);
fn t47(s:ints) -> ints = __l_run_one(set_pal(ints_set(seed_degas(s), 0, 128), 15, 7, 119), 47, 8192, 1);

fn run_b1(s:ints) -> ints = t11(t10(t09(t08(t07(t06(t05(t04(t03(t02(t01(t00(s))))))))))));
fn run_b2(s:ints) -> ints = t23(t22(t21(t20(t19(t18(t17(t16(t15(t14(t13(t12(s))))))))))));
fn run_b3(s:ints) -> ints = t35(t34(t33(t32(t31(t30(t29(t28(t27(t26(t25(t24(s))))))))))));
fn run_b4(s:ints) -> ints = t47(t46(t45(t44(t43(t42(t41(t40(t39(t38(t37(t36(s))))))))))));

// Summary tag: magic_tag = 0x44475321 ("DGS!" = 1145525025), all_ok = 1
fn finalize_summary(s:ints) -> ints =
  ints_set(ints_set(ints_set(s, 7936, 0), 7942, 1145525025), 7943, (ints_get(s, 7939, 0) == 0) ? 1 : 0);

fn init_summary(s:ints) -> ints =
  ints_set(ints_set(ints_set(ints_set(s, 7936, 0), 7937, 0), 7938, 0), 7939, 0);

fn main(s:ints) -> ints =
  finalize_summary(run_b4(run_b3(run_b2(run_b1(init_summary(s))))));
