// MSX (.rom) Cartridge "AB" 16-byte Header & Z80 Vector Table Validator
// Pure-GS Zero-Libc ELF64. Strict linear s:ints, no recursion, no nested iterate, no bit-31 shifts.
// ABI: --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
//
// Header layout (16 bytes, 0x00..0x0F; mapped at 0x4000..0x400F or 0x8000..0x800F):
//   0x00..0x01  exact 2-byte signature "AB" (0x41 0x42 = 65, 66)
//   0x02..0x03  LE16 init_addr
//   0x04..0x05  LE16 statement_addr
//   0x06..0x07  LE16 device_addr
//   0x08..0x09  LE16 text_addr
//   0x0A..0x0F  6 zeroed reserved bytes
//
// Validation rules:
//   - buf_len in 16..512
//   - exact "AB" signature
//   - rom_size in {8192, 16384, 32768, 49152, 65536, 131072, 262144, 524288, 1048576}
//   - reserved bytes [0x0A..0x0F] all zero
//   - at least one non-zero entry vector (init, statement, device, text)
//   - every non-zero entry vector inside Z80 ROM window (0x0000..0x3FFF or 0x4000..0xBFFF, i.e. <= 49151)
//
// Memory layout in s:ints (8192 ints):
//   [0..511]     working ROM header buffer
//   [7936..7943] summary tuple: (0, total, passed, failed, last_id, last_ok, magic_tag, all_ok)
//   [8000..8063] per-test result slots (1=PASS, 0=FAIL)

fn b_at(s:ints, off:int) -> int = ints_get(s, off, 0);

fn le16(s:ints, off:int) -> int =
  b_at(s, off) + (b_at(s, off + 1) * 256);

fn in_range(v:int, lo:int, hi:int) -> int =
  ((v >= lo) && (v <= hi)) ? 1 : 0;

fn sig_ok(s:ints) -> int =
  ((b_at(s, 0) == 65) && (b_at(s, 1) == 66)) ? 1 : 0;

fn rsv_ok(s:ints) -> int =
  ((b_at(s, 10) == 0) &&
   (b_at(s, 11) == 0) &&
   (b_at(s, 12) == 0) &&
   (b_at(s, 13) == 0) &&
   (b_at(s, 14) == 0) &&
   (b_at(s, 15) == 0)) ? 1 : 0;

fn rom_size_ok(sz:int) -> int =
  ((sz == 8192) ||
   (sz == 16384) ||
   (sz == 32768) ||
   (sz == 49152) ||
   (sz == 65536) ||
   (sz == 131072) ||
   (sz == 262144) ||
   (sz == 524288) ||
   (sz == 1048576)) ? 1 : 0;

// Non-zero vector must be in 0x0000..0x3FFF or 0x4000..0xBFFF (i.e., 0 <= addr <= 49151)
fn vec_ok(addr:int) -> int =
  ((addr == 0) || ((addr >= 1) && (addr <= 49151))) ? 1 : 0;

fn vecs_ok(s:ints) -> int =
  (((le16(s, 2) != 0) || (le16(s, 4) != 0) || (le16(s, 6) != 0) || (le16(s, 8) != 0)) &&
   (vec_ok(le16(s, 2)) == 1) &&
   (vec_ok(le16(s, 4)) == 1) &&
   (vec_ok(le16(s, 6)) == 1) &&
   (vec_ok(le16(s, 8)) == 1)) ? 1 : 0;

fn validate_msx_rom(s:ints, buf_len:int, rom_size:int) -> int =
  ((in_range(buf_len, 16, 512) == 1) &&
   (sig_ok(s) == 1) &&
   (rom_size_ok(rom_size) == 1) &&
   (rsv_ok(s) == 1) &&
   (vecs_ok(s) == 1)) ? 1 : 0;

// Clear [0..15] header window
fn __l_z1(s:ints, off:int) -> ints = ints_set(s, off, 0);
fn __l_z4(s:ints, off:int) -> ints = __l_z1(__l_z1(__l_z1(__l_z1(s, off), off + 1), off + 2), off + 3);
fn __l_clr16(s:ints) -> ints = __l_z4(__l_z4(__l_z4(__l_z4(s, 0), 4), 8), 12);

// Base valid MSX ROM header: "AB", init=0x4010 (0x10, 0x40), statement=0, device=0, text=0, rsv=0
fn seed_ab(s:ints) -> ints =
  ints_set(ints_set(ints_set(ints_set(__l_clr16(s), 0, 65), 1, 66), 2, 16), 3, 64);

// All 4 vectors valid inside 0x4000..0xBFFF
fn seed_all4(s:ints) -> ints =
  ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(
    seed_ab(s),
    4, 0), 5, 80), 6, 32), 7, 128), 8, 255), 9, 191);

// Only statement vector set (init=0)
fn seed_stmt_only(s:ints) -> ints =
  ints_set(ints_set(ints_set(ints_set(seed_ab(s), 2, 0), 3, 0), 4, 1), 5, 64);

// Only device vector set
fn seed_dev_only(s:ints) -> ints =
  ints_set(ints_set(ints_set(ints_set(seed_ab(s), 2, 0), 3, 0), 6, 16), 7, 16);

// Only text vector set (mapped in 0x0000..0x3FFF page 0)
fn seed_text_only(s:ints) -> ints =
  ints_set(ints_set(ints_set(ints_set(seed_ab(s), 2, 0), 3, 0), 8, 255), 9, 63);

// All-zero vectors (invalid)
fn seed_zero_vecs(s:ints) -> ints =
  ints_set(ints_set(seed_ab(s), 2, 0), 3, 0);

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

fn __l_run_one(s:ints, id:int, buf_len:int, rom_size:int, expect:int) -> ints =
  __l_rec(s, id, (validate_msx_rom(s, buf_len, rom_size) == expect) ? 1 : 0);

// Batch 1: Valid ROM sizes (all 9 allowlisted) & valid vector combinations (tests 0..11)
fn t00(s:ints) -> ints = __l_run_one(seed_ab(s), 0, 16, 8192, 1);
fn t01(s:ints) -> ints = __l_run_one(seed_ab(s), 1, 16, 16384, 1);
fn t02(s:ints) -> ints = __l_run_one(seed_ab(s), 2, 16, 32768, 1);
fn t03(s:ints) -> ints = __l_run_one(seed_ab(s), 3, 16, 49152, 1);
fn t04(s:ints) -> ints = __l_run_one(seed_ab(s), 4, 16, 65536, 1);
fn t05(s:ints) -> ints = __l_run_one(seed_ab(s), 5, 16, 131072, 1);
fn t06(s:ints) -> ints = __l_run_one(seed_ab(s), 6, 16, 262144, 1);
fn t07(s:ints) -> ints = __l_run_one(seed_ab(s), 7, 16, 524288, 1);
fn t08(s:ints) -> ints = __l_run_one(seed_ab(s), 8, 16, 1048576, 1);
fn t09(s:ints) -> ints = __l_run_one(seed_all4(s), 9, 16, 32768, 1);
fn t10(s:ints) -> ints = __l_run_one(seed_stmt_only(s), 10, 16, 16384, 1);
fn t11(s:ints) -> ints = __l_run_one(seed_dev_only(s), 11, 16, 16384, 1);

// Batch 2: More valid boundaries & length/signature guards (tests 12..23)
fn t12(s:ints) -> ints = __l_run_one(seed_text_only(s), 12, 16, 16384, 1);
fn t13(s:ints) -> ints = __l_run_one(seed_ab(s), 13, 512, 32768, 1);
fn t14(s:ints) -> ints = __l_run_one(ints_set(ints_set(seed_ab(s), 2, 1), 3, 0), 14, 16, 8192, 1);
fn t15(s:ints) -> ints = __l_run_one(ints_set(ints_set(seed_ab(s), 2, 255), 3, 63), 15, 16, 8192, 1);
fn t16(s:ints) -> ints = __l_run_one(ints_set(ints_set(seed_ab(s), 2, 0), 3, 64), 16, 16, 16384, 1);
fn t17(s:ints) -> ints = __l_run_one(ints_set(ints_set(seed_ab(s), 2, 255), 3, 191), 17, 16, 32768, 1);
fn t18(s:ints) -> ints = __l_run_one(seed_ab(s), 18, 0, 16384, 0);
fn t19(s:ints) -> ints = __l_run_one(seed_ab(s), 19, 15, 16384, 0);
fn t20(s:ints) -> ints = __l_run_one(seed_ab(s), 20, 513, 16384, 0);
fn t21(s:ints) -> ints = __l_run_one(ints_set(seed_ab(s), 0, 66), 21, 16, 16384, 0);
fn t22(s:ints) -> ints = __l_run_one(ints_set(seed_ab(s), 1, 65), 22, 16, 16384, 0);
fn t23(s:ints) -> ints = __l_run_one(ints_set(seed_ab(s), 0, 97), 23, 16, 16384, 0);

// Batch 3: Invalid ROM sizes & non-zero reserved bytes (tests 24..35)
fn t24(s:ints) -> ints = __l_run_one(ints_set(seed_ab(s), 1, 98), 24, 16, 16384, 0);
fn t25(s:ints) -> ints = __l_run_one(seed_ab(s), 25, 16, 0, 0);
fn t26(s:ints) -> ints = __l_run_one(seed_ab(s), 26, 16, 4096, 0);
fn t27(s:ints) -> ints = __l_run_one(seed_ab(s), 27, 16, 12288, 0);
fn t28(s:ints) -> ints = __l_run_one(seed_ab(s), 28, 16, 24576, 0);
fn t29(s:ints) -> ints = __l_run_one(seed_ab(s), 29, 16, 2097152, 0);
fn t30(s:ints) -> ints = __l_run_one(ints_set(seed_ab(s), 10, 1), 30, 16, 16384, 0);
fn t31(s:ints) -> ints = __l_run_one(ints_set(seed_ab(s), 11, 1), 31, 16, 16384, 0);
fn t32(s:ints) -> ints = __l_run_one(ints_set(seed_ab(s), 12, 2), 32, 16, 16384, 0);
fn t33(s:ints) -> ints = __l_run_one(ints_set(seed_ab(s), 13, 128), 33, 16, 16384, 0);
fn t34(s:ints) -> ints = __l_run_one(ints_set(seed_ab(s), 14, 255), 34, 16, 16384, 0);
fn t35(s:ints) -> ints = __l_run_one(ints_set(seed_ab(s), 15, 1), 35, 16, 16384, 0);

// Batch 4: All-zero vectors & OOB vector guards (>= 0xC000) (tests 36..47)
fn t36(s:ints) -> ints = __l_run_one(seed_zero_vecs(s), 36, 16, 16384, 0);
fn t37(s:ints) -> ints = __l_run_one(ints_set(ints_set(seed_ab(s), 2, 0), 3, 192), 37, 16, 16384, 0);
fn t38(s:ints) -> ints = __l_run_one(ints_set(ints_set(seed_ab(s), 2, 255), 3, 255), 38, 16, 16384, 0);
fn t39(s:ints) -> ints = __l_run_one(ints_set(ints_set(seed_ab(s), 4, 0), 5, 192), 39, 16, 16384, 0);
fn t40(s:ints) -> ints = __l_run_one(ints_set(ints_set(seed_ab(s), 4, 1), 5, 224), 40, 16, 16384, 0);
fn t41(s:ints) -> ints = __l_run_one(ints_set(ints_set(seed_ab(s), 6, 0), 7, 192), 41, 16, 16384, 0);
fn t42(s:ints) -> ints = __l_run_one(ints_set(ints_set(seed_ab(s), 6, 16), 7, 240), 42, 16, 16384, 0);
fn t43(s:ints) -> ints = __l_run_one(ints_set(ints_set(seed_ab(s), 8, 0), 9, 192), 43, 16, 16384, 0);
fn t44(s:ints) -> ints = __l_run_one(ints_set(ints_set(seed_ab(s), 8, 255), 9, 255), 44, 16, 16384, 0);
fn t45(s:ints) -> ints = __l_run_one(seed_ab(s), 45, 16, 8191, 0);
fn t46(s:ints) -> ints = __l_run_one(seed_ab(s), 46, 16, 16385, 0);
fn t47(s:ints) -> ints = __l_run_one(seed_ab(s), 47, 16, 100000, 0);

fn run_b1(s:ints) -> ints = t11(t10(t09(t08(t07(t06(t05(t04(t03(t02(t01(t00(s))))))))))));
fn run_b2(s:ints) -> ints = t23(t22(t21(t20(t19(t18(t17(t16(t15(t14(t13(t12(s))))))))))));
fn run_b3(s:ints) -> ints = t35(t34(t33(t32(t31(t30(t29(t28(t27(t26(t25(t24(s))))))))))));
fn run_b4(s:ints) -> ints = t47(t46(t45(t44(t43(t42(t41(t40(t39(t38(t37(t36(s))))))))))));

// Summary tag: magic_tag = 0x4D535821 ("MSX!" = 1297307681), all_ok = 1
fn finalize_summary(s:ints) -> ints =
  ints_set(ints_set(ints_set(s, 7936, 0), 7942, 1297307681), 7943, (ints_get(s, 7939, 0) == 0) ? 1 : 0);

fn init_summary(s:ints) -> ints =
  ints_set(ints_set(ints_set(ints_set(s, 7936, 0), 7937, 0), 7938, 0), 7939, 0);

fn main(s:ints) -> ints =
  finalize_summary(run_b4(run_b3(run_b2(run_b1(init_summary(s))))));
