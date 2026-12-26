// Bit Corp Gamate (.bin) 16-byte Cartridge Header, 6502 Vector & Checksum Validator
// Pure-GS Zero-Libc ELF64. Strict linear s:ints, no recursion, no nested iterate, no bit-31 shifts.
// ABI: --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
//
// Header layout (16 bytes, 0x00..0x0F):
//   0x00..0x01  magic: 0x47 0x00 ('G' + NUL) or 0x47 0x42 ("GB")
//   0x02..0x03  LE16 rom_size_kb: allowlist {16, 32, 64, 128, 256, 512}
//   0x04..0x05  LE16 entry_addr: 0x6000..0xFFFF (24576..65535)
//   0x06..0x07  LE16 nmi_vector: 0x6000..0xFFFF (24576..65535)
//   0x08..0x09  LE16 irq_vector: 0x6000..0xFFFF (24576..65535)
//   0x0A        bank_flags: low 4 bits allowed (0..15), reserved upper bits 0xF0 must be 0
//   0x0B..0x0D  3 reserved bytes (all 0x00)
//   0x0E..0x0F  LE16 hdr_checksum: sum of bytes 0x00..0x0D mod 65536
//
// Memory layout in s:ints (8192 ints):
//   [0..15]      working 16-byte header buffer
//   [7936..7943] summary tuple: (0, total, passed, failed, last_id, last_ok, magic_tag, all_ok)
//   [8000..8063] per-test result slots (1=PASS, 0=FAIL)

fn b_at(s:ints, off:int) -> int = ints_get(s, off, 0);
fn le16(s:ints, off:int) -> int = b_at(s, off) + (b_at(s, off + 1) * 256);

fn in_range(v:int, lo:int, hi:int) -> int =
  ((v >= lo) && (v <= hi)) ? 1 : 0;

fn magic_ok(s:ints) -> int =
  ((b_at(s, 0) == 71) && ((b_at(s, 1) == 0) || (b_at(s, 1) == 66))) ? 1 : 0;

fn size_kb_ok(kb:int) -> int =
  ((kb == 16) || (kb == 32) || (kb == 64) ||
   (kb == 128) || (kb == 256) || (kb == 512)) ? 1 : 0;

fn vec_ok(v:int) -> int = in_range(v, 24576, 65535);

fn flags_ok(s:ints) -> int = in_range(b_at(s, 10), 0, 15);

fn rsv_ok(s:ints) -> int =
  ((b_at(s, 11) == 0) && (b_at(s, 12) == 0) && (b_at(s, 13) == 0)) ? 1 : 0;

fn hdr_sum(s:ints) -> int =
  (b_at(s, 0) + b_at(s, 1) + b_at(s, 2) + b_at(s, 3) +
   b_at(s, 4) + b_at(s, 5) + b_at(s, 6) + b_at(s, 7) +
   b_at(s, 8) + b_at(s, 9) + b_at(s, 10) + b_at(s, 11) +
   b_at(s, 12) + b_at(s, 13)) % 65536;

fn csum_ok(s:ints) -> int =
  (le16(s, 14) == hdr_sum(s)) ? 1 : 0;

fn validate_gamate(s:ints, buf_len:int) -> int =
  ((in_range(buf_len, 16, 16777216) == 1) &&
   (magic_ok(s) == 1) &&
   (size_kb_ok(le16(s, 2)) == 1) &&
   ((le16(s, 2) * 1024) <= buf_len) &&
   (vec_ok(le16(s, 4)) == 1) &&
   (vec_ok(le16(s, 6)) == 1) &&
   (vec_ok(le16(s, 8)) == 1) &&
   (flags_ok(s) == 1) &&
   (rsv_ok(s) == 1) &&
   (csum_ok(s) == 1)) ? 1 : 0;

fn set_le16(s:ints, off:int, v:int) -> ints =
  ints_set(ints_set(s, off, v % 256), off + 1, (v / 256) % 256);

fn fix_csum(s:ints) -> ints =
  set_le16(s, 14, hdr_sum(s));

// Baseline valid header: 'G'\0, 32KB, entry=0x8000, nmi=0x8100, irq=0x8200, flags=0, rsv=0,0,0
fn seed_gamate(s:ints) -> ints =
  fix_csum(
    ints_set(ints_set(ints_set(ints_set(
      set_le16(set_le16(set_le16(set_le16(
        ints_set(ints_set(s, 0, 71), 1, 0),
        2, 32), 4, 32768), 6, 33024), 8, 33280),
      10, 0), 11, 0), 12, 0), 13, 0));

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
  __l_rec(s, tid, (validate_gamate(s, buf_len) == want) ? 1 : 0);

// Batch 1: valid baselines & truncation (tests 0..11)
fn t00(s:ints) -> ints = __l_run_one(seed_gamate(s), 0, 32768, 1);
fn t01(s:ints) -> ints = __l_run_one(fix_csum(ints_set(seed_gamate(s), 1, 66)), 1, 32768, 1);
fn t02(s:ints) -> ints = __l_run_one(fix_csum(set_le16(seed_gamate(s), 2, 16)), 2, 16384, 1);
fn t03(s:ints) -> ints = __l_run_one(fix_csum(set_le16(seed_gamate(s), 2, 64)), 3, 65536, 1);
fn t04(s:ints) -> ints = __l_run_one(fix_csum(set_le16(seed_gamate(s), 2, 128)), 4, 131072, 1);
fn t05(s:ints) -> ints = __l_run_one(fix_csum(set_le16(seed_gamate(s), 2, 256)), 5, 262144, 1);
fn t06(s:ints) -> ints = __l_run_one(fix_csum(set_le16(seed_gamate(s), 2, 512)), 6, 524288, 1);
fn t07(s:ints) -> ints = __l_run_one(fix_csum(ints_set(seed_gamate(s), 10, 15)), 7, 32768, 1);
fn t08(s:ints) -> ints = __l_run_one(fix_csum(set_le16(set_le16(set_le16(seed_gamate(s), 4, 24576), 6, 24576), 8, 24576)), 8, 32768, 1);
fn t09(s:ints) -> ints = __l_run_one(fix_csum(set_le16(set_le16(set_le16(seed_gamate(s), 4, 65535), 6, 65535), 8, 65535)), 9, 32768, 1);
fn t10(s:ints) -> ints = __l_run_one(seed_gamate(s), 10, 0, 0);
fn t11(s:ints) -> ints = __l_run_one(seed_gamate(s), 11, 15, 0);

// Batch 2: buffer bounds & magic signature (tests 12..23)
fn t12(s:ints) -> ints = __l_run_one(seed_gamate(s), 12, 1, 0);
fn t13(s:ints) -> ints = __l_run_one(seed_gamate(s), 13, 16, 0);
fn t14(s:ints) -> ints = __l_run_one(seed_gamate(s), 14, 32767, 0);
fn t15(s:ints) -> ints = __l_run_one(seed_gamate(s), 15, 65536, 1);
fn t16(s:ints) -> ints = __l_run_one(seed_gamate(s), 16, 16777217, 0);
fn t17(s:ints) -> ints = __l_run_one(fix_csum(ints_set(seed_gamate(s), 0, 0)), 17, 32768, 0);
fn t18(s:ints) -> ints = __l_run_one(fix_csum(ints_set(seed_gamate(s), 0, 72)), 18, 32768, 0);
fn t19(s:ints) -> ints = __l_run_one(fix_csum(ints_set(seed_gamate(s), 0, 103)), 19, 32768, 0);
fn t20(s:ints) -> ints = __l_run_one(fix_csum(ints_set(seed_gamate(s), 1, 65)), 20, 32768, 0);
fn t21(s:ints) -> ints = __l_run_one(fix_csum(ints_set(seed_gamate(s), 1, 67)), 21, 32768, 0);
fn t22(s:ints) -> ints = __l_run_one(fix_csum(ints_set(seed_gamate(s), 1, 255)), 22, 32768, 0);
fn t23(s:ints) -> ints = __l_run_one(ints_set(seed_gamate(s), 1, 66), 23, 32768, 0);

// Batch 3: rom_size_kb allowlist & entry_addr (tests 24..35)
fn t24(s:ints) -> ints = __l_run_one(fix_csum(set_le16(seed_gamate(s), 2, 0)), 24, 32768, 0);
fn t25(s:ints) -> ints = __l_run_one(fix_csum(set_le16(seed_gamate(s), 2, 8)), 25, 32768, 0);
fn t26(s:ints) -> ints = __l_run_one(fix_csum(set_le16(seed_gamate(s), 2, 24)), 26, 32768, 0);
fn t27(s:ints) -> ints = __l_run_one(fix_csum(set_le16(seed_gamate(s), 2, 48)), 27, 65536, 0);
fn t28(s:ints) -> ints = __l_run_one(fix_csum(set_le16(seed_gamate(s), 2, 96)), 28, 131072, 0);
fn t29(s:ints) -> ints = __l_run_one(fix_csum(set_le16(seed_gamate(s), 2, 1024)), 29, 1048576, 0);
fn t30(s:ints) -> ints = __l_run_one(fix_csum(ints_set(seed_gamate(s), 3, 1)), 30, 524288, 0);
fn t31(s:ints) -> ints = __l_run_one(fix_csum(set_le16(seed_gamate(s), 4, 0)), 31, 32768, 0);
fn t32(s:ints) -> ints = __l_run_one(fix_csum(set_le16(seed_gamate(s), 4, 24575)), 32, 32768, 0);
fn t33(s:ints) -> ints = __l_run_one(fix_csum(set_le16(seed_gamate(s), 4, 16384)), 33, 32768, 0);
fn t34(s:ints) -> ints = __l_run_one(fix_csum(set_le16(seed_gamate(s), 4, 256)), 34, 32768, 0);
fn t35(s:ints) -> ints = __l_run_one(fix_csum(set_le16(seed_gamate(s), 4, 24577)), 35, 32768, 1);

// Batch 4: nmi_vector, irq_vector, bank_flags, reserved bytes & checksum (tests 36..47)
fn t36(s:ints) -> ints = __l_run_one(fix_csum(set_le16(seed_gamate(s), 6, 24575)), 36, 32768, 0);
fn t37(s:ints) -> ints = __l_run_one(fix_csum(set_le16(seed_gamate(s), 6, 0)), 37, 32768, 0);
fn t38(s:ints) -> ints = __l_run_one(fix_csum(set_le16(seed_gamate(s), 8, 24575)), 38, 32768, 0);
fn t39(s:ints) -> ints = __l_run_one(fix_csum(set_le16(seed_gamate(s), 8, 0)), 39, 32768, 0);
fn t40(s:ints) -> ints = __l_run_one(fix_csum(ints_set(seed_gamate(s), 10, 16)), 40, 32768, 0);
fn t41(s:ints) -> ints = __l_run_one(fix_csum(ints_set(seed_gamate(s), 10, 128)), 41, 32768, 0);
fn t42(s:ints) -> ints = __l_run_one(fix_csum(ints_set(seed_gamate(s), 10, 255)), 42, 32768, 0);
fn t43(s:ints) -> ints = __l_run_one(fix_csum(ints_set(seed_gamate(s), 11, 1)), 43, 32768, 0);
fn t44(s:ints) -> ints = __l_run_one(fix_csum(ints_set(seed_gamate(s), 12, 85)), 44, 32768, 0);
fn t45(s:ints) -> ints = __l_run_one(fix_csum(ints_set(seed_gamate(s), 13, 255)), 45, 32768, 0);
fn t46(s:ints) -> ints = __l_run_one(ints_set(seed_gamate(s), 14, (b_at(seed_gamate(s), 14) + 1) % 256), 46, 32768, 0);
fn t47(s:ints) -> ints = __l_run_one(ints_set(seed_gamate(s), 15, (b_at(seed_gamate(s), 15) + 1) % 256), 47, 32768, 0);

fn run_b1(s:ints) -> ints = t11(t10(t09(t08(t07(t06(t05(t04(t03(t02(t01(t00(s))))))))))));
fn run_b2(s:ints) -> ints = t23(t22(t21(t20(t19(t18(t17(t16(t15(t14(t13(t12(s))))))))))));
fn run_b3(s:ints) -> ints = t35(t34(t33(t32(t31(t30(t29(t28(t27(t26(t25(t24(s))))))))))));
fn run_b4(s:ints) -> ints = t47(t46(t45(t44(t43(t42(t41(t40(t39(t38(t37(t36(s))))))))))));

// Summary tag: magic_tag = 0x474D5421 ("GMT!" = 1196250145), all_ok = 1
fn finalize_summary(s:ints) -> ints =
  ints_set(ints_set(ints_set(s, 7936, 0), 7942, 1196250145), 7943, (ints_get(s, 7939, 0) == 0) ? 1 : 0);

fn init_summary(s:ints) -> ints =
  ints_set(ints_set(ints_set(ints_set(s, 7936, 0), 7937, 0), 7938, 0), 7939, 0);

fn main(s:ints) -> ints =
  finalize_summary(run_b4(run_b3(run_b2(run_b1(init_summary(s))))));
