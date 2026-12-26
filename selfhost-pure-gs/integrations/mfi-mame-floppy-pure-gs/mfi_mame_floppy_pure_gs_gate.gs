// MAME Floppy Image (.mfi) Header & Track Descriptor Table Verifier (Pure-GS Zero-Libc)
// Strict linear s:ints, no recursion, no nested iterate, no signed i32 bit-31 shifts.
// ABI: --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
//
// Header layout (28 bytes, little-endian):
//   0..15:  exact 16-byte ASCII signature "MAMEFLOPPYIMAGE\x00"
//   16..19: LE32 cyl_field   (cylinders in low bits 1..84; b18==0; b19 in {0, 64} for resolution)
//   20..23: LE32 heads       (1..2, b23 < 128)
//   24..27: LE32 form_factor (0..6, b27 < 128)
//
// Track descriptor table (offset 28, stride 16 bytes, bounded flat walk of min(cyl*heads, 16)):
//   +0..3:   LE32 offset            (b3 < 128)
//   +4..7:   LE32 compressed_size   (b3 < 128)
//   +8..11:  LE32 uncompressed_size (b3 < 128)
//   +12..15: LE32 write_splice      (b3 < 128)
//
// Entry rules:
//   If offset==0 && compressed_size==0 -> empty slot (requires uncompressed_size==0).
//   Otherwise -> offset >= table_end, compressed_size >= 1,
//                offset + compressed_size <= buf_len (overflow-safe subtraction),
//                uncompressed_size >= compressed_size.
//
// Memory layout in s:ints (8192 ints):
//   [0..511]     working MFI buffer
//   [7900..7903] walker scratch (ok, walk_cnt, table_end, idx)
//   [7936..7943] summary tuple: (0, total, passed, failed, last_id, last_ok, magic_tag, all_ok)
//   [8000..8063] per-test result slots (1=PASS, 0=FAIL)

fn b_at(s:ints, off:int) -> int = ints_get(s, off, 0);

fn le16(s:ints, off:int) -> int =
  b_at(s, off) + (b_at(s, off + 1) * 256);

fn le32_hi_ok(s:ints, off:int) -> int =
  ((b_at(s, off + 3) >= 0) && (b_at(s, off + 3) < 128)) ? 1 : 0;

fn le32_pos(s:ints, off:int) -> int =
  b_at(s, off) +
  (b_at(s, off + 1) * 256) +
  (b_at(s, off + 2) * 65536) +
  (b_at(s, off + 3) * 16777216);

fn in_range(v:int, lo:int, hi:int) -> int =
  ((v >= lo) && (v <= hi)) ? 1 : 0;

// Exact 16-byte signature "MAMEFLOPPYIMAGE\x00"
fn magic_a(s:ints) -> int =
  ((b_at(s, 0) == 77) && (b_at(s, 1) == 65) && (b_at(s, 2) == 77) && (b_at(s, 3) == 69) &&
   (b_at(s, 4) == 70) && (b_at(s, 5) == 76) && (b_at(s, 6) == 79) && (b_at(s, 7) == 80)) ? 1 : 0;

fn magic_b(s:ints) -> int =
  ((b_at(s, 8) == 80) && (b_at(s, 9) == 89) && (b_at(s, 10) == 73) && (b_at(s, 11) == 77) &&
   (b_at(s, 12) == 65) && (b_at(s, 13) == 71) && (b_at(s, 14) == 69) && (b_at(s, 15) == 0)) ? 1 : 0;

fn check_magic(s:ints) -> int =
  ((magic_a(s) == 1) && (magic_b(s) == 1)) ? 1 : 0;

fn cyl_field_ok(s:ints) -> int =
  ((in_range(le16(s, 16), 1, 84) == 1) &&
   (b_at(s, 18) == 0) &&
   ((b_at(s, 19) == 0) || (b_at(s, 19) == 64))) ? 1 : 0;

fn heads_ok(s:ints) -> int =
  ((le32_hi_ok(s, 20) == 1) &&
   (in_range(le32_pos(s, 20), 1, 2) == 1)) ? 1 : 0;

fn form_factor_ok(s:ints) -> int =
  ((le32_hi_ok(s, 24) == 1) &&
   (in_range(le32_pos(s, 24), 0, 6) == 1)) ? 1 : 0;

fn walk_count(s:ints) -> int =
  ((le16(s, 16) * le32_pos(s, 20)) <= 16)
    ? (le16(s, 16) * le32_pos(s, 20))
    : 16;

fn check_hdr(s:ints, buf_len:int) -> int =
  ((buf_len >= 28) &&
   (buf_len <= 4096) &&
   (check_magic(s) == 1) &&
   (cyl_field_ok(s) == 1) &&
   (heads_ok(s) == 1) &&
   (form_factor_ok(s) == 1) &&
   ((28 + (walk_count(s) * 16)) <= buf_len)) ? 1 : 0;

// Track descriptor validation at offset pos
fn desc_hi_ok(s:ints, pos:int) -> int =
  ((le32_hi_ok(s, pos) == 1) &&
   (le32_hi_ok(s, pos + 4) == 1) &&
   (le32_hi_ok(s, pos + 8) == 1) &&
   (le32_hi_ok(s, pos + 12) == 1)) ? 1 : 0;

fn desc_bounds_ok(off:int, csz:int, usz:int, table_end:int, buf_len:int) -> int =
  ((off == 0) && (csz == 0))
    ? ((usz == 0) ? 1 : 0)
    : (((off >= table_end) &&
        (off <= buf_len) &&
        (csz >= 1) &&
        (csz <= (buf_len - off)) &&
        (usz >= csz)) ? 1 : 0);

fn check_desc(s:ints, pos:int, table_end:int, buf_len:int) -> int =
  (desc_hi_ok(s, pos) == 1)
    ? desc_bounds_ok(le32_pos(s, pos), le32_pos(s, pos + 4), le32_pos(s, pos + 8), table_end, buf_len)
    : 0;

// Flat bounded walker (up to 16 descriptors)
fn __l_set_w(s:ints, ok:int, wcnt:int, tend:int, idx:int) -> ints =
  ints_set(ints_set(ints_set(ints_set(s, 7900, ok), 7901, wcnt), 7902, tend), 7903, idx);

fn __l_fail_w(s:ints) -> ints = ints_set(s, 7900, 0);

fn __l_step_eval(s:ints, ok:int, wcnt:int, tend:int, idx:int, buf_len:int) -> ints =
  (ok == 0) ? s :
  (idx >= wcnt) ? s :
  (check_desc(s, 28 + (idx * 16), tend, buf_len) == 1)
    ? __l_set_w(s, 1, wcnt, tend, idx + 1)
    : __l_fail_w(s);

fn __l_step(s:ints, buf_len:int) -> ints =
  __l_step_eval(
    s,
    ints_get(s, 7900, 0),
    ints_get(s, 7901, 0),
    ints_get(s, 7902, 0),
    ints_get(s, 7903, 0),
    buf_len);

fn __l_step4(s:ints, buf_len:int) -> ints =
  __l_step(__l_step(__l_step(__l_step(s, buf_len), buf_len), buf_len), buf_len);

fn __l_walk16(s:ints, buf_len:int) -> ints =
  __l_step4(__l_step4(__l_step4(__l_step4(s, buf_len), buf_len), buf_len), buf_len);

fn __l_init_w(s:ints) -> ints =
  __l_set_w(s, 1, walk_count(s), 28 + (walk_count(s) * 16), 0);

fn __l_validate_mfi(s:ints, buf_len:int) -> ints =
  (check_hdr(s, buf_len) == 1)
    ? __l_walk16(__l_init_w(s), buf_len)
    : __l_set_w(s, 0, 0, 0, 0);

// Summary recording helpers (strict single-use linear threading)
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

fn __l_run_one(s:ints, id:int, buf_len:int, want:int) -> ints =
  __l_run_after(__l_validate_mfi(s, buf_len), id, want);

// Byte writers
fn __l_put_u32(s:ints, off:int, v:int) -> ints =
  ints_set(
    ints_set(
      ints_set(
        ints_set(s, off, v % 256),
        off + 1, (v / 256) % 256),
      off + 2, (v / 65536) % 256),
    off + 3, (v / 16777216) % 256);

fn __l_clr8(s:ints, off:int) -> ints =
  ints_set(ints_set(ints_set(ints_set(
    ints_set(ints_set(ints_set(ints_set(s, off, 0), off+1, 0), off+2, 0), off+3, 0),
    off+4, 0), off+5, 0), off+6, 0), off+7, 0);

fn __l_clr32(s:ints, off:int) -> ints =
  __l_clr8(__l_clr8(__l_clr8(__l_clr8(s, off), off+8), off+16), off+24);

fn __l_clr96(s:ints, off:int) -> ints =
  __l_clr32(__l_clr32(__l_clr32(s, off), off+32), off+64);

fn __l_put_magic_a(s:ints) -> ints =
  ints_set(ints_set(ints_set(ints_set(
    ints_set(ints_set(ints_set(ints_set(s, 0, 77), 1, 65), 2, 77), 3, 69),
    4, 70), 5, 76), 6, 79), 7, 80);

fn __l_put_magic_b(s:ints) -> ints =
  ints_set(ints_set(ints_set(ints_set(
    ints_set(ints_set(ints_set(ints_set(s, 8, 80), 9, 89), 10, 73), 11, 77),
    12, 65), 13, 71), 14, 69), 15, 0);

fn put_desc(s:ints, pos:int, off:int, csz:int, usz:int, wsp:int) -> ints =
  __l_put_u32(__l_put_u32(__l_put_u32(__l_put_u32(s, pos, off), pos+4, csz), pos+8, usz), pos+12, wsp);

fn __l_hdr_fields(s:ints, cyl:int, heads:int, ff:int) -> ints =
  __l_put_u32(__l_put_u32(__l_put_u32(s, 16, cyl), 20, heads), 24, ff);

// Valid 1-cyl, 1-head MFI (table_end=44, desc[0]=(44, 16, 32, 0), buf_len=60)
fn seed_valid(s:ints) -> ints =
  put_desc(
    __l_hdr_fields(__l_put_magic_b(__l_put_magic_a(__l_clr96(s, 0))), 1, 1, 2),
    28, 44, 16, 32, 0);

// Valid 2-cyl, 1-head MFI (table_end=60, 2 descriptors, buf_len=92)
fn __l_two_base(s:ints) -> ints =
  __l_hdr_fields(__l_put_magic_b(__l_put_magic_a(__l_clr96(s, 0))), 2, 1, 1);
fn __l_two_d0(s:ints) -> ints = put_desc(__l_two_base(s), 28, 60, 16, 32, 0);
fn seed_two(s:ints) -> ints = put_desc(__l_two_d0(s), 44, 76, 16, 16, 4);

// Valid 1-cyl, 2-head MFI (one formatted + one empty descriptor, table_end=60, buf_len=76)
fn __l_2h_base(s:ints) -> ints =
  __l_hdr_fields(__l_put_magic_b(__l_put_magic_a(__l_clr96(s, 0))), 1, 2, 0);
fn __l_2h_d0(s:ints) -> ints = put_desc(__l_2h_base(s), 28, 60, 16, 64, 0);
fn seed_2h(s:ints) -> ints = put_desc(__l_2h_d0(s), 44, 0, 0, 0, 0);

// Batch 1: valid headers, form factors, resolution bit & descriptors (tests 0..11)
fn t00(s:ints) -> ints = __l_run_one(seed_valid(s), 0, 60, 1);
fn t01(s:ints) -> ints = __l_run_one(seed_two(s), 1, 92, 1);
fn t02(s:ints) -> ints = __l_run_one(seed_2h(s), 2, 76, 1);
fn t03(s:ints) -> ints = __l_run_one(ints_set(seed_valid(s), 19, 64), 3, 60, 1);
fn t04(s:ints) -> ints = __l_run_one(__l_put_u32(seed_valid(s), 24, 0), 4, 60, 1);
fn t05(s:ints) -> ints = __l_run_one(__l_put_u32(seed_valid(s), 24, 6), 5, 60, 1);
fn t06(s:ints) -> ints = __l_run_one(put_desc(seed_valid(s), 28, 0, 0, 0, 0), 6, 44, 1);
fn t07(s:ints) -> ints = __l_run_one(put_desc(seed_valid(s), 28, 44, 16, 16, 0), 7, 60, 1);
fn t08(s:ints) -> ints = __l_run_one(put_desc(seed_valid(s), 28, 44, 1, 1000, 123), 8, 45, 1);
fn t09(s:ints) -> ints = __l_run_one(put_desc(seed_valid(s), 28, 50, 10, 20, 0), 9, 60, 1);
fn t10(s:ints) -> ints = __l_run_one(put_desc(__l_put_u32(seed_valid(s), 16, 84), 28, 0, 0, 0, 0), 10, 284, 1);
fn t11(s:ints) -> ints = __l_run_one(put_desc(__l_put_u32(__l_put_u32(seed_valid(s), 16, 80), 20, 2), 28, 0, 0, 0, 0), 11, 284, 1);

// Batch 2: magic signature & buffer size guards (tests 12..23)
fn t12(s:ints) -> ints = __l_run_one(seed_valid(s), 12, 27, 0);
fn t13(s:ints) -> ints = __l_run_one(seed_valid(s), 13, 0, 0);
fn t14(s:ints) -> ints = __l_run_one(seed_valid(s), 14, 4097, 0);
fn t15(s:ints) -> ints = __l_run_one(seed_valid(s), 15, 43, 0);
fn t16(s:ints) -> ints = __l_run_one(ints_set(seed_valid(s), 0, 78), 16, 60, 0);
fn t17(s:ints) -> ints = __l_run_one(ints_set(seed_valid(s), 4, 71), 17, 60, 0);
fn t18(s:ints) -> ints = __l_run_one(ints_set(seed_valid(s), 10, 74), 18, 60, 0);
fn t19(s:ints) -> ints = __l_run_one(ints_set(seed_valid(s), 14, 70), 19, 60, 0);
fn t20(s:ints) -> ints = __l_run_one(ints_set(seed_valid(s), 15, 1), 20, 60, 0);
fn t21(s:ints) -> ints = __l_run_one(ints_set(seed_valid(s), 15, 255), 21, 60, 0);
fn t22(s:ints) -> ints = __l_run_one(ints_set(seed_valid(s), 0, 128), 22, 60, 0);
fn t23(s:ints) -> ints = __l_run_one(seed_two(s), 23, 59, 0);

// Batch 3: cylinders, resolution, heads & form_factor guards (tests 24..35)
fn t24(s:ints) -> ints = __l_run_one(__l_put_u32(seed_valid(s), 16, 0), 24, 60, 0);
fn t25(s:ints) -> ints = __l_run_one(__l_put_u32(seed_valid(s), 16, 85), 25, 60, 0);
fn t26(s:ints) -> ints = __l_run_one(ints_set(seed_valid(s), 18, 1), 26, 60, 0);
fn t27(s:ints) -> ints = __l_run_one(ints_set(seed_valid(s), 19, 1), 27, 60, 0);
fn t28(s:ints) -> ints = __l_run_one(ints_set(seed_valid(s), 19, 128), 28, 60, 0);
fn t29(s:ints) -> ints = __l_run_one(__l_put_u32(seed_valid(s), 20, 0), 29, 60, 0);
fn t30(s:ints) -> ints = __l_run_one(__l_put_u32(seed_valid(s), 20, 3), 30, 60, 0);
fn t31(s:ints) -> ints = __l_run_one(ints_set(seed_valid(s), 23, 128), 31, 60, 0);
fn t32(s:ints) -> ints = __l_run_one(__l_put_u32(seed_valid(s), 24, 7), 32, 60, 0);
fn t33(s:ints) -> ints = __l_run_one(__l_put_u32(seed_valid(s), 24, 255), 33, 60, 0);
fn t34(s:ints) -> ints = __l_run_one(ints_set(seed_valid(s), 27, 128), 34, 60, 0);
fn t35(s:ints) -> ints = __l_run_one(__l_put_u32(seed_valid(s), 16, 2), 35, 59, 0);

// Batch 4: track descriptor bounds, compression & bit-31 overflow guards (tests 36..47)
fn t36(s:ints) -> ints = __l_run_one(put_desc(seed_valid(s), 28, 43, 16, 32, 0), 36, 60, 0);
fn t37(s:ints) -> ints = __l_run_one(put_desc(seed_valid(s), 28, 44, 17, 32, 0), 37, 60, 0);
fn t38(s:ints) -> ints = __l_run_one(put_desc(seed_valid(s), 28, 61, 1, 32, 0), 38, 60, 0);
fn t39(s:ints) -> ints = __l_run_one(put_desc(seed_valid(s), 28, 44, 0, 32, 0), 39, 60, 0);
fn t40(s:ints) -> ints = __l_run_one(put_desc(seed_valid(s), 28, 44, 16, 15, 0), 40, 60, 0);
fn t41(s:ints) -> ints = __l_run_one(put_desc(seed_valid(s), 28, 0, 0, 1, 0), 41, 60, 0);
fn t42(s:ints) -> ints = __l_run_one(put_desc(seed_valid(s), 28, 0, 10, 20, 0), 42, 60, 0);
fn t43(s:ints) -> ints = __l_run_one(ints_set(seed_valid(s), 31, 128), 43, 60, 0);
fn t44(s:ints) -> ints = __l_run_one(ints_set(seed_valid(s), 35, 128), 44, 60, 0);
fn t45(s:ints) -> ints = __l_run_one(ints_set(seed_valid(s), 39, 128), 45, 60, 0);
fn t46(s:ints) -> ints = __l_run_one(ints_set(seed_valid(s), 43, 128), 46, 60, 0);
fn t47(s:ints) -> ints = __l_run_one(put_desc(seed_two(s), 44, 76, 17, 32, 0), 47, 92, 0);

fn run_b1(s:ints) -> ints = t11(t10(t09(t08(t07(t06(t05(t04(t03(t02(t01(t00(s))))))))))));
fn run_b2(s:ints) -> ints = t23(t22(t21(t20(t19(t18(t17(t16(t15(t14(t13(t12(s))))))))))));
fn run_b3(s:ints) -> ints = t35(t34(t33(t32(t31(t30(t29(t28(t27(t26(t25(t24(s))))))))))));
fn run_b4(s:ints) -> ints = t47(t46(t45(t44(t43(t42(t41(t40(t39(t38(t37(t36(s))))))))))));

// Summary tag: magic_tag = 0x4D464921 ("MFI!" = 1296451873), all_ok = 1
fn finalize_summary(s:ints) -> ints =
  ints_set(ints_set(ints_set(s, 7936, 0), 7942, 1296451873), 7943, (ints_get(s, 7939, 0) == 0) ? 1 : 0);

fn init_summary(s:ints) -> ints =
  ints_set(ints_set(ints_set(ints_set(s, 7936, 0), 7937, 0), 7938, 0), 7939, 0);

fn main(s:ints) -> ints =
  finalize_summary(run_b4(run_b3(run_b2(run_b1(init_summary(s))))));
