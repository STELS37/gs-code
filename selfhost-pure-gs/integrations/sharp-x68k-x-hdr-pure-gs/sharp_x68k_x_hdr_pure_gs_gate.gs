// Sharp X68000 Human68k (.X) 64-byte Executable Header Validator
// Pure-GS Zero-Libc ELF64. Strict linear s:ints, no recursion, no nested iterate, no bit-31 shifts.
// ABI: --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
//
// Header layout (64 bytes, 0x00..0x3F):
//   0x00..0x01  BE16 magic == 0x4855 ("HU")
//   0x02        reserved == 0x00
//   0x03        load_mode: 0 (normal), 1 (minimum), 2 (high)
//   0x04..0x07  BE32 base_addr
//   0x08..0x0B  BE32 exec_offset (< text_size when text_size > 0; 0 when text_size == 0)
//   0x0C..0x0F  BE32 text_size
//   0x10..0x13  BE32 data_size
//   0x14..0x17  BE32 bss_size
//   0x18..0x1B  BE32 reloc_size
//   0x1C..0x1F  BE32 sym_size
//   0x20..0x3F  reserved/debug bytes
//
// Memory layout in s:ints (8192 ints):
//   [0..63]      working 64-byte header buffer
//   [7936..7943] summary tuple: (0, total, passed, failed, last_id, last_ok, magic_tag, all_ok)
//   [8000..8063] per-test result slots (1=PASS, 0=FAIL)

fn b_at(s:ints, off:int) -> int = ints_get(s, off, 0);

// Safe BE32 reader assuming top byte <= 15 (result in 0..268435455, no bit-31 overflow)
fn be32(s:ints, off:int) -> int =
  (b_at(s, off) * 16777216) +
  (b_at(s, off + 1) * 65536) +
  (b_at(s, off + 2) * 256) +
  b_at(s, off + 3);

fn in_range(v:int, lo:int, hi:int) -> int =
  ((v >= lo) && (v <= hi)) ? 1 : 0;

fn safe_u28(s:ints, off:int) -> int =
  (b_at(s, off) <= 15) ? 1 : 0;

fn hdr_fixed_ok(s:ints) -> int =
  ((b_at(s, 0) == 72) && (b_at(s, 1) == 85) &&
   (b_at(s, 2) == 0) &&
   (in_range(b_at(s, 3), 0, 2) == 1)) ? 1 : 0;

fn u28_fields_ok(s:ints) -> int =
  ((safe_u28(s, 8) == 1) &&
   (safe_u28(s, 12) == 1) &&
   (safe_u28(s, 16) == 1) &&
   (safe_u28(s, 20) == 1) &&
   (safe_u28(s, 24) == 1) &&
   (safe_u28(s, 28) == 1)) ? 1 : 0;

fn exec_ok(exec_off:int, text_sz:int) -> int =
  (text_sz > 0) ? ((exec_off < text_sz) ? 1 : 0) : ((exec_off == 0) ? 1 : 0);

// Overflow-safe sequential subtraction against avail = buf_len - 64
fn bounds_ok(avail:int, text_sz:int, data_sz:int, reloc_sz:int, sym_sz:int) -> int =
  ((text_sz <= avail) &&
   (data_sz <= (avail - text_sz)) &&
   (reloc_sz <= ((avail - text_sz) - data_sz)) &&
   (sym_sz <= (((avail - text_sz) - data_sz) - reloc_sz))) ? 1 : 0;

fn validate_x68k_x(s:ints, buf_len:int) -> int =
  ((in_range(buf_len, 64, 1073741824) == 1) &&
   (hdr_fixed_ok(s) == 1) &&
   (u28_fields_ok(s) == 1) &&
   (exec_ok(be32(s, 8), be32(s, 12)) == 1) &&
   (bounds_ok(buf_len - 64, be32(s, 12), be32(s, 16), be32(s, 24), be32(s, 28)) == 1)) ? 1 : 0;

fn __l_z1(s:ints, off:int) -> ints = ints_set(s, off, 0);
fn __l_z4(s:ints, off:int) -> ints = __l_z1(__l_z1(__l_z1(__l_z1(s, off), off + 1), off + 2), off + 3);
fn __l_z16(s:ints, off:int) -> ints = __l_z4(__l_z4(__l_z4(__l_z4(s, off), off + 4), off + 8), off + 12);
fn __l_clr(s:ints) -> ints = __l_z16(__l_z16(__l_z16(__l_z16(s, 0), 16), 32), 48);

fn set_be32(s:ints, off:int, v:int) -> ints =
  ints_set(
    ints_set(
      ints_set(
        ints_set(s, off, (v / 16777216) % 256),
        off + 1, (v / 65536) % 256),
      off + 2, (v / 256) % 256),
    off + 3, v % 256);

// Baseline valid header: "HU", rsv=0, mode=0, base=0, exec=0, text=256, data=128, bss=64, reloc=32, sym=16
// Minimum file size: 64 + 256 + 128 + 32 + 16 = 496
fn seed_x(s:ints) -> ints =
  set_be32(
    set_be32(
      set_be32(
        set_be32(
          set_be32(
            ints_set(ints_set(__l_clr(s), 0, 72), 1, 85),
            12, 256),
          16, 128),
        20, 64),
      24, 32),
    28, 16);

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
  __l_rec(s, tid, (validate_x68k_x(s, buf_len) == want) ? 1 : 0);

// Batch 1: valid baselines, load modes & truncation (tests 0..11)
fn t00(s:ints) -> ints = __l_run_one(seed_x(s), 0, 496, 1);
fn t01(s:ints) -> ints = __l_run_one(seed_x(s), 1, 1024, 1);
fn t02(s:ints) -> ints = __l_run_one(ints_set(seed_x(s), 3, 1), 2, 496, 1);
fn t03(s:ints) -> ints = __l_run_one(ints_set(seed_x(s), 3, 2), 3, 496, 1);
fn t04(s:ints) -> ints = __l_run_one(set_be32(seed_x(s), 8, 255), 4, 496, 1);
fn t05(s:ints) -> ints = __l_run_one(set_be32(set_be32(set_be32(set_be32(seed_x(s), 12, 0), 16, 0), 24, 0), 28, 0), 5, 64, 1);
fn t06(s:ints) -> ints = __l_run_one(set_be32(seed_x(s), 20, 0), 6, 496, 1);
fn t07(s:ints) -> ints = __l_run_one(set_be32(seed_x(s), 20, 16777216), 7, 496, 1);
fn t08(s:ints) -> ints = __l_run_one(set_be32(seed_x(s), 4, 1048576), 8, 496, 1);
fn t09(s:ints) -> ints = __l_run_one(set_be32(set_be32(seed_x(s), 24, 0), 28, 0), 9, 448, 1);
fn t10(s:ints) -> ints = __l_run_one(seed_x(s), 10, 0, 0);
fn t11(s:ints) -> ints = __l_run_one(seed_x(s), 11, 63, 0);

// Batch 2: buffer cap, magic "HU", reserved & load_mode (tests 12..23)
fn t12(s:ints) -> ints = __l_run_one(seed_x(s), 12, 1, 0);
fn t13(s:ints) -> ints = __l_run_one(seed_x(s), 13, 32, 0);
fn t14(s:ints) -> ints = __l_run_one(seed_x(s), 14, 495, 0);
fn t15(s:ints) -> ints = __l_run_one(seed_x(s), 15, 1073741825, 0);
fn t16(s:ints) -> ints = __l_run_one(ints_set(seed_x(s), 0, 104), 16, 496, 0);
fn t17(s:ints) -> ints = __l_run_one(ints_set(seed_x(s), 0, 0), 17, 496, 0);
fn t18(s:ints) -> ints = __l_run_one(ints_set(seed_x(s), 1, 117), 18, 496, 0);
fn t19(s:ints) -> ints = __l_run_one(ints_set(seed_x(s), 1, 0), 19, 496, 0);
fn t20(s:ints) -> ints = __l_run_one(ints_set(seed_x(s), 1, 255), 20, 496, 0);
fn t21(s:ints) -> ints = __l_run_one(ints_set(seed_x(s), 2, 1), 21, 496, 0);
fn t22(s:ints) -> ints = __l_run_one(ints_set(seed_x(s), 2, 255), 22, 496, 0);
fn t23(s:ints) -> ints = __l_run_one(ints_set(seed_x(s), 3, 3), 23, 496, 0);

// Batch 3: load_mode, exec_offset & text_size overflow (tests 24..35)
fn t24(s:ints) -> ints = __l_run_one(ints_set(seed_x(s), 3, 255), 24, 496, 0);
fn t25(s:ints) -> ints = __l_run_one(set_be32(seed_x(s), 8, 256), 25, 496, 0);
fn t26(s:ints) -> ints = __l_run_one(set_be32(seed_x(s), 8, 257), 26, 496, 0);
fn t27(s:ints) -> ints = __l_run_one(ints_set(seed_x(s), 8, 16), 27, 496, 0);
fn t28(s:ints) -> ints = __l_run_one(ints_set(seed_x(s), 8, 128), 28, 496, 0);
fn t29(s:ints) -> ints = __l_run_one(set_be32(set_be32(seed_x(s), 12, 0), 8, 1), 29, 496, 0);
fn t30(s:ints) -> ints = __l_run_one(set_be32(seed_x(s), 12, 1024), 30, 496, 0);
fn t31(s:ints) -> ints = __l_run_one(ints_set(seed_x(s), 12, 16), 31, 496, 0);
fn t32(s:ints) -> ints = __l_run_one(ints_set(seed_x(s), 12, 128), 32, 496, 0);
fn t33(s:ints) -> ints = __l_run_one(set_be32(set_be32(set_be32(set_be32(seed_x(s), 12, 432), 16, 0), 24, 0), 28, 0), 33, 496, 1);
fn t34(s:ints) -> ints = __l_run_one(set_be32(set_be32(set_be32(set_be32(seed_x(s), 12, 433), 16, 0), 24, 0), 28, 0), 34, 496, 0);
fn t35(s:ints) -> ints = __l_run_one(set_be32(seed_x(s), 16, 1024), 35, 496, 0);

// Batch 4: data/bss/reloc/sym overflow & cumulative bounds (tests 36..47)
fn t36(s:ints) -> ints = __l_run_one(ints_set(seed_x(s), 16, 16), 36, 496, 0);
fn t37(s:ints) -> ints = __l_run_one(ints_set(seed_x(s), 16, 128), 37, 496, 0);
fn t38(s:ints) -> ints = __l_run_one(ints_set(seed_x(s), 20, 16), 38, 496, 0);
fn t39(s:ints) -> ints = __l_run_one(ints_set(seed_x(s), 20, 128), 39, 496, 0);
fn t40(s:ints) -> ints = __l_run_one(set_be32(seed_x(s), 24, 1024), 40, 496, 0);
fn t41(s:ints) -> ints = __l_run_one(ints_set(seed_x(s), 24, 16), 41, 496, 0);
fn t42(s:ints) -> ints = __l_run_one(ints_set(seed_x(s), 24, 128), 42, 496, 0);
fn t43(s:ints) -> ints = __l_run_one(set_be32(seed_x(s), 28, 1024), 43, 496, 0);
fn t44(s:ints) -> ints = __l_run_one(ints_set(seed_x(s), 28, 16), 44, 496, 0);
fn t45(s:ints) -> ints = __l_run_one(ints_set(seed_x(s), 28, 128), 45, 496, 0);
fn t46(s:ints) -> ints = __l_run_one(set_be32(seed_x(s), 28, 17), 46, 496, 0);
fn t47(s:ints) -> ints = __l_run_one(seed_x(s), 47, 496, 1);

fn run_b1(s:ints) -> ints = t11(t10(t09(t08(t07(t06(t05(t04(t03(t02(t01(t00(s))))))))))));
fn run_b2(s:ints) -> ints = t23(t22(t21(t20(t19(t18(t17(t16(t15(t14(t13(t12(s))))))))))));
fn run_b3(s:ints) -> ints = t35(t34(t33(t32(t31(t30(t29(t28(t27(t26(t25(t24(s))))))))))));
fn run_b4(s:ints) -> ints = t47(t46(t45(t44(t43(t42(t41(t40(t39(t38(t37(t36(s))))))))))));

// Summary tag: magic_tag = 0x58363858 ("X68X" = 1479948376), all_ok = 1
fn finalize_summary(s:ints) -> ints =
  ints_set(ints_set(ints_set(s, 7936, 0), 7942, 1479948376), 7943, (ints_get(s, 7939, 0) == 0) ? 1 : 0);

fn init_summary(s:ints) -> ints =
  ints_set(ints_set(ints_set(ints_set(s, 7936, 0), 7937, 0), 7938, 0), 7939, 0);

fn main(s:ints) -> ints =
  finalize_summary(run_b4(run_b3(run_b2(run_b1(init_summary(s))))));
