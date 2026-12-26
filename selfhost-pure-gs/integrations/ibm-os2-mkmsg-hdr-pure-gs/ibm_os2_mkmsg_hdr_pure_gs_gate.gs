// IBM OS/2 / DOS .MSG Message File (0xFF "MKMSGF\0") 32-byte Header & Index Table Validator
// Pure-GS Zero-Libc ELF64. Strict linear s:ints, flat iterate, no bit-31 shifts, no reserved 'record'.
// ABI: --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
//
// Header layout (32 bytes, little-endian, 0x00..0x1F):
//   0x00..0x07  magic: 0xFF "MKMSGF\0" (255, 77, 75, 77, 83, 71, 70, 0)
//   0x08..0x0A  component_id: 3 uppercase ASCII bytes ('A'..'Z', 65..90)
//   0x0B..0x0C  num_msgs: LE16 in [1, 256]
//   0x0D..0x0E  first_msg_num: LE16
//   0x0F        offset_size: 0 (16-bit LE offsets) or 1 (32-bit LE offsets)
//   0x10..0x11  version: LE16 (0 or 2)
//   0x12..0x13  index_off (hdr_end_off): LE16 >= 32, table fits in [index_off, buf_len]
//   0x14..0x1F  reserved (12 bytes)
//
// Index table validation (flat iterate over 0..num_msgs-1):
//   Each message offset must lie in [32, buf_len) and be monotonically non-decreasing.
//   For 32-bit offsets, byte 3 >= 128 is rejected directly without bit-31 signed shifts.
//
// Memory layout in s:ints (8192 ints):
//   [0..1087]    working message file buffer
//   [7900..7905] scratch loop state: (valid, prev_off, index_off, offset_size, num_msgs, buf_len)
//   [7936..7943] summary tuple: (0, total, passed, failed, last_id, last_ok, magic_tag, all_ok)
//   [8000..8063] per-test result slots (1=PASS, 0=FAIL)

fn b_at(s:ints, off:int) -> int = ints_get(s, off, 0);

fn le16(s:ints, off:int) -> int =
  b_at(s, off) + (b_at(s, off + 1) * 256);

fn le32_nonneg(s:ints, off:int) -> int =
  b_at(s, off) + (b_at(s, off + 1) * 256) + (b_at(s, off + 2) * 65536) + (b_at(s, off + 3) * 16777216);

fn in_range(v:int, lo:int, hi:int) -> int =
  ((v >= lo) && (v <= hi)) ? 1 : 0;

fn is_upper(c:int) -> int =
  in_range(c, 65, 90);

fn magic_ok(s:ints) -> int =
  ((b_at(s, 0) == 255) &&
   (b_at(s, 1) == 77) &&
   (b_at(s, 2) == 75) &&
   (b_at(s, 3) == 77) &&
   (b_at(s, 4) == 83) &&
   (b_at(s, 5) == 71) &&
   (b_at(s, 6) == 70) &&
   (b_at(s, 7) == 0)) ? 1 : 0;

fn comp_ok(s:ints) -> int =
  ((is_upper(b_at(s, 8)) == 1) &&
   (is_upper(b_at(s, 9)) == 1) &&
   (is_upper(b_at(s, 10)) == 1)) ? 1 : 0;

fn ver_ok(s:ints) -> int =
  ((le16(s, 16) == 0) || (le16(s, 16) == 2)) ? 1 : 0;

fn hdr_fields_ok(s:ints, buf_len:int) -> int =
  ((buf_len >= 32) &&
   (magic_ok(s) == 1) &&
   (comp_ok(s) == 1) &&
   (in_range(le16(s, 11), 1, 256) == 1) &&
   ((b_at(s, 15) == 0) || (b_at(s, 15) == 1)) &&
   (ver_ok(s) == 1) &&
   (le16(s, 18) >= 32) &&
   ((le16(s, 18) + (le16(s, 11) * ((b_at(s, 15) == 0) ? 2 : 4))) <= buf_len)) ? 1 : 0;

fn step_idx_apply(s:ints, ok_i:int, next_prev:int) -> ints =
  ints_set(ints_set(s, 7900, ok_i), 7901, next_prev);

fn step_idx_chk(s:ints, i:int, idx_off:int, off_sz:int, blen:int, valid:int, prev:int) -> ints =
  let bad_hi = ((off_sz == 1) && (b_at(s, idx_off + (i * 4) + 3) >= 128)) ? 1 : 0 in
  let moff = (off_sz == 0) ? le16(s, idx_off + (i * 2)) : le32_nonneg(s, idx_off + (i * 4)) in
  let ok_i = ((valid == 1) && (bad_hi == 0) && (moff >= 32) && (moff < blen) && (moff >= prev)) ? 1 : 0 in
  step_idx_apply(s, ok_i, (ok_i == 1) ? moff : prev);

fn step_idx(s:ints, i:int, _d:int) -> ints =
  step_idx_chk(s, i, ints_get(s, 7902, 0), ints_get(s, 7903, 0), ints_get(s, 7905, 0), ints_get(s, 7900, 0), ints_get(s, 7901, 0));

fn init_walk(s:ints, buf_len:int) -> ints =
  ints_set(
    ints_set(
      ints_set(
        ints_set(
          ints_set(
            ints_set(s, 7900, hdr_fields_ok(s, buf_len)),
            7901, 32),
          7902, le16(s, 18)),
        7903, b_at(s, 15)),
      7904, le16(s, 11)),
    7905, buf_len);

fn run_walk(s:ints, n:int) -> ints =
  iterate(step_idx, n, s, 0);

fn validate_mkmsg_go(s:ints, buf_len:int) -> ints =
  let hok = hdr_fields_ok(s, buf_len) in
  let n = (hok == 1) ? le16(s, 11) : 0 in
  let s1 = init_walk(s, buf_len) in
  run_walk(s1, n);

// Buffer helpers
fn put16(s:ints, off:int, v:int) -> ints =
  ints_set(ints_set(s, off, v % 256), off + 1, (v / 256) % 256);

fn put32(s:ints, off:int, v:int) -> ints =
  ints_set(
    ints_set(
      ints_set(
        ints_set(s, off, v % 256),
        off + 1, (v / 256) % 256),
      off + 2, (v / 65536) % 256),
    off + 3, (v / 16777216) % 256);

fn __l_z1(s:ints, off:int) -> ints = ints_set(s, off, 0);
fn __l_z4(s:ints, off:int) -> ints = __l_z1(__l_z1(__l_z1(__l_z1(s, off), off + 1), off + 2), off + 3);
fn __l_z16(s:ints, off:int) -> ints = __l_z4(__l_z4(__l_z4(__l_z4(s, off), off + 4), off + 8), off + 12);
fn __l_clr48(s:ints) -> ints = __l_z16(__l_z16(__l_z16(s, 0), 16), 32);

// Baseline valid 16-bit header: magic 0xFF "MKMSGF\0", "SYS", num_msgs=1, first=1, off_size=0, ver=2, index_off=32, msg[0]=48
fn seed_mkmsg16(s:ints) -> ints =
  put16(
    put16(
      put16(
        ints_set(
          put16(
            put16(
              ints_set(
                ints_set(
                  ints_set(
                    ints_set(
                      ints_set(
                        ints_set(
                          ints_set(
                            ints_set(
                              ints_set(
                                ints_set(
                                  ints_set(__l_clr48(s), 0, 255),
                                  1, 77),
                                2, 75),
                              3, 77),
                            4, 83),
                          5, 71),
                        6, 70),
                      7, 0),
                    8, 83),
                  9, 89),
                10, 83),
              11, 1),
            13, 1),
          15, 0),
        16, 2),
      18, 32),
    32, 48);

// Baseline valid 32-bit header: offset_size=1, num_msgs=2, offsets [48, 80]
fn seed_mkmsg32(s:ints) -> ints =
  put32(
    put32(
      ints_set(
        put16(seed_mkmsg16(s), 11, 2),
        15, 1),
      32, 48),
    36, 80);

fn fill16_step(s:ints, i:int, _d:int) -> ints =
  put16(s, 32 + (i * 2), 544 + (i * 2));

fn seed_256_16(s:ints) -> ints =
  iterate(fill16_step, 256, put16(seed_mkmsg16(s), 11, 256), 0);

fn fill32_step(s:ints, i:int, _d:int) -> ints =
  put32(s, 32 + (i * 4), 1056 + (i * 2));

fn seed_256_32(s:ints) -> ints =
  iterate(fill32_step, 256, ints_set(put16(seed_mkmsg16(s), 11, 256), 15, 1), 0);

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

fn __l_rec_res(s:ints, tid:int, want:int) -> ints =
  __l_rec(s, tid, (ints_get(s, 7900, 0) == want) ? 1 : 0);

fn __l_run_one(s:ints, tid:int, buf_len:int, want:int) -> ints =
  __l_rec_res(validate_mkmsg_go(s, buf_len), tid, want);

// Batch 1: valid headers & index tables (tests 0..11)
fn t00(s:ints) -> ints = __l_run_one(seed_mkmsg16(s), 0, 128, 1);
fn t01(s:ints) -> ints = __l_run_one(put16(put16(put16(put16(seed_mkmsg16(s), 11, 3), 32, 48), 34, 64), 36, 96), 1, 128, 1);
fn t02(s:ints) -> ints = __l_run_one(put16(put16(put16(put16(seed_mkmsg16(s), 11, 3), 32, 48), 34, 48), 36, 64), 2, 128, 1);
fn t03(s:ints) -> ints = __l_run_one(put16(seed_mkmsg16(s), 16, 0), 3, 128, 1);
fn t04(s:ints) -> ints = __l_run_one(put16(seed_mkmsg16(s), 13, 0), 4, 128, 1);
fn t05(s:ints) -> ints = __l_run_one(put16(seed_mkmsg16(s), 13, 65535), 5, 128, 1);
fn t06(s:ints) -> ints = __l_run_one(put16(put16(seed_mkmsg16(s), 18, 48), 48, 64), 6, 128, 1);
fn t07(s:ints) -> ints = __l_run_one(seed_mkmsg32(s), 7, 128, 1);
fn t08(s:ints) -> ints = __l_run_one(put32(put32(put16(seed_mkmsg32(s), 16, 0), 32, 32), 36, 127), 8, 128, 1);
fn t09(s:ints) -> ints = __l_run_one(ints_set(ints_set(ints_set(seed_mkmsg16(s), 8, 65), 9, 65), 10, 90), 9, 128, 1);
fn t10(s:ints) -> ints = __l_run_one(seed_256_16(s), 10, 2048, 1);
fn t11(s:ints) -> ints = __l_run_one(seed_256_32(s), 11, 2048, 1);

// Batch 2: truncation & bad magic bytes (tests 12..23)
fn t12(s:ints) -> ints = __l_run_one(seed_mkmsg16(s), 12, 0, 0);
fn t13(s:ints) -> ints = __l_run_one(seed_mkmsg16(s), 13, 31, 0);
fn t14(s:ints) -> ints = __l_run_one(seed_mkmsg16(s), 14, 32, 0);
fn t15(s:ints) -> ints = __l_run_one(seed_mkmsg16(s), 15, 33, 0);
fn t16(s:ints) -> ints = __l_run_one(seed_mkmsg32(s), 16, 35, 0);
fn t17(s:ints) -> ints = __l_run_one(ints_set(seed_mkmsg16(s), 0, 254), 17, 128, 0);
fn t18(s:ints) -> ints = __l_run_one(ints_set(seed_mkmsg16(s), 1, 78), 18, 128, 0);
fn t19(s:ints) -> ints = __l_run_one(ints_set(seed_mkmsg16(s), 2, 76), 19, 128, 0);
fn t20(s:ints) -> ints = __l_run_one(ints_set(seed_mkmsg16(s), 3, 78), 20, 128, 0);
fn t21(s:ints) -> ints = __l_run_one(ints_set(seed_mkmsg16(s), 4, 84), 21, 128, 0);
fn t22(s:ints) -> ints = __l_run_one(ints_set(seed_mkmsg16(s), 5, 72), 22, 128, 0);
fn t23(s:ints) -> ints = __l_run_one(ints_set(seed_mkmsg16(s), 6, 69), 23, 128, 0);

// Batch 3: magic nul, component_id, num_msgs, offset_size, version (tests 24..35)
fn t24(s:ints) -> ints = __l_run_one(ints_set(seed_mkmsg16(s), 7, 1), 24, 128, 0);
fn t25(s:ints) -> ints = __l_run_one(ints_set(seed_mkmsg16(s), 8, 97), 25, 128, 0);
fn t26(s:ints) -> ints = __l_run_one(ints_set(seed_mkmsg16(s), 9, 48), 26, 128, 0);
fn t27(s:ints) -> ints = __l_run_one(ints_set(seed_mkmsg16(s), 10, 64), 27, 128, 0);
fn t28(s:ints) -> ints = __l_run_one(ints_set(seed_mkmsg16(s), 8, 91), 28, 128, 0);
fn t29(s:ints) -> ints = __l_run_one(ints_set(seed_mkmsg16(s), 9, 32), 29, 128, 0);
fn t30(s:ints) -> ints = __l_run_one(put16(seed_mkmsg16(s), 11, 0), 30, 128, 0);
fn t31(s:ints) -> ints = __l_run_one(put16(seed_mkmsg16(s), 11, 257), 31, 2048, 0);
fn t32(s:ints) -> ints = __l_run_one(put16(seed_mkmsg16(s), 11, 65535), 32, 2048, 0);
fn t33(s:ints) -> ints = __l_run_one(ints_set(seed_mkmsg16(s), 15, 2), 33, 128, 0);
fn t34(s:ints) -> ints = __l_run_one(ints_set(seed_mkmsg16(s), 15, 255), 34, 128, 0);
fn t35(s:ints) -> ints = __l_run_one(put16(seed_mkmsg16(s), 16, 1), 35, 128, 0);

// Batch 4: bad version, bad index_off, OOB & inverted offsets (tests 36..47)
fn t36(s:ints) -> ints = __l_run_one(put16(seed_mkmsg16(s), 16, 3), 36, 128, 0);
fn t37(s:ints) -> ints = __l_run_one(put16(seed_mkmsg16(s), 18, 0), 37, 128, 0);
fn t38(s:ints) -> ints = __l_run_one(put16(seed_mkmsg16(s), 18, 31), 38, 128, 0);
fn t39(s:ints) -> ints = __l_run_one(put16(seed_mkmsg16(s), 18, 128), 39, 128, 0);
fn t40(s:ints) -> ints = __l_run_one(put16(seed_mkmsg16(s), 32, 31), 40, 128, 0);
fn t41(s:ints) -> ints = __l_run_one(put16(seed_mkmsg16(s), 32, 0), 41, 128, 0);
fn t42(s:ints) -> ints = __l_run_one(put16(seed_mkmsg16(s), 32, 128), 42, 128, 0);
fn t43(s:ints) -> ints = __l_run_one(put16(seed_mkmsg16(s), 32, 500), 43, 128, 0);
fn t44(s:ints) -> ints = __l_run_one(put16(put16(put16(put16(seed_mkmsg16(s), 11, 3), 32, 64), 34, 48), 36, 96), 44, 128, 0);
fn t45(s:ints) -> ints = __l_run_one(put32(put32(seed_mkmsg32(s), 32, 80), 36, 48), 45, 128, 0);
fn t46(s:ints) -> ints = __l_run_one(ints_set(seed_mkmsg32(s), 39, 128), 46, 128, 0);
fn t47(s:ints) -> ints = __l_run_one(put32(seed_mkmsg32(s), 32, 128), 47, 128, 0);

fn run_b1(s:ints) -> ints = t11(t10(t09(t08(t07(t06(t05(t04(t03(t02(t01(t00(s))))))))))));
fn run_b2(s:ints) -> ints = t23(t22(t21(t20(t19(t18(t17(t16(t15(t14(t13(t12(s))))))))))));
fn run_b3(s:ints) -> ints = t35(t34(t33(t32(t31(t30(t29(t28(t27(t26(t25(t24(s))))))))))));
fn run_b4(s:ints) -> ints = t47(t46(t45(t44(t43(t42(t41(t40(t39(t38(t37(t36(s))))))))))));

// Summary tag: magic_tag = 0x4D4D5347 ("MMSG" = 1296913223), all_ok = 1
fn finalize_summary(s:ints) -> ints =
  ints_set(ints_set(ints_set(s, 7936, 0), 7942, 1296913223), 7943, (ints_get(s, 7939, 0) == 0) ? 1 : 0);

fn init_summary(s:ints) -> ints =
  ints_set(ints_set(ints_set(ints_set(s, 7936, 0), 7937, 0), 7938, 0), 7939, 0);

fn main(s:ints) -> ints =
  finalize_summary(run_b4(run_b3(run_b2(run_b1(init_summary(s))))));
