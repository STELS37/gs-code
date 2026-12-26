// Atari ST (.ym) YM5!/YM6! YM2149 Sound File Header & Metadata Verifier (Pure-GS Zero-Libc)
// Strict linear s:ints, no recursion, no nested iterate, no signed i32 bit-31 shifts.
// ABI: --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
//
// Header layout (34 bytes, big-endian):
//   0..3:   ASCII magic "YM5!" (89,77,53,33) or "YM6!" (89,77,54,33)
//   4..11:  8-byte check string "LeOnArD!" (76,101,79,110,65,114,68,33)
//   12..15: BE32 frame_count    (1..16384, b0 < 128)
//   16..19: BE32 song_attrs     (interleaved bit 0)
//   20..21: BE16 digidrum_count (<= 64)
//   22..25: BE32 master_clock   (1000000..4000000, b0 < 128)
//   26..27: BE16 player_freq    (1..200)
//   28..31: BE32 loop_frame     (< frame_count, b0 < 128)
//   32..33: BE16 future_data    (== 0)
//   34..:   3 bounded NUL-terminated printable ASCII strings: title, author, comment
//           followed by frame_count * 16 bytes fitting within buf_len.
//
// Memory layout in s:ints (8192 ints):
//   [0..511]     working YM buffer
//   [7900..7903] string scan scratch (pos, ok, found_nul, len_so_far)
//   [7936..7943] summary tuple: (0, total, passed, failed, last_id, last_ok, magic_tag, all_ok)
//   [8000..8063] per-test result slots (1=PASS, 0=FAIL)

fn b_at(s:ints, off:int) -> int = ints_get(s, off, 0);

fn be16(s:ints, off:int) -> int =
  (b_at(s, off) * 256) + b_at(s, off + 1);

fn be32_hi_ok(s:ints, off:int) -> int =
  ((b_at(s, off) >= 0) && (b_at(s, off) < 128)) ? 1 : 0;

fn be32_pos(s:ints, off:int) -> int =
  (b_at(s, off) * 16777216) +
  (b_at(s, off + 1) * 65536) +
  (b_at(s, off + 2) * 256) +
  b_at(s, off + 3);

fn in_range(v:int, lo:int, hi:int) -> int =
  (v >= lo) ? ((v <= hi) ? 1 : 0) : 0;

fn check_magic(s:ints) -> int =
  (b_at(s, 0) != 89) ? 0 :
  ((b_at(s, 1) != 77) ? 0 :
  ((in_range(b_at(s, 2), 53, 54) == 0) ? 0 :
   ((b_at(s, 3) != 33) ? 0 : 1)));

fn check_leonard(s:ints) -> int =
  (b_at(s, 4) != 76) ? 0 :
  ((b_at(s, 5) != 101) ? 0 :
  ((b_at(s, 6) != 79) ? 0 :
  ((b_at(s, 7) != 110) ? 0 :
  ((b_at(s, 8) != 65) ? 0 :
  ((b_at(s, 9) != 114) ? 0 :
  ((b_at(s, 10) != 68) ? 0 :
   ((b_at(s, 11) != 33) ? 0 : 1)))))));

fn check_hdr_fields(s:ints) -> int =
  (be32_hi_ok(s, 12) == 0) ? 0 :
  ((in_range(be32_pos(s, 12), 1, 16384) == 0) ? 0 :
  ((be16(s, 20) > 64) ? 0 :
  ((be32_hi_ok(s, 22) == 0) ? 0 :
  ((in_range(be32_pos(s, 22), 1000000, 4000000) == 0) ? 0 :
  ((in_range(be16(s, 26), 1, 200) == 0) ? 0 :
  ((be32_hi_ok(s, 28) == 0) ? 0 :
  ((be32_pos(s, 28) >= be32_pos(s, 12)) ? 0 :
   ((be16(s, 32) != 0) ? 0 : 1))))))));

fn __l_set_scan(s:ints, pos:int, ok:int, done:int, cnt:int) -> ints =
  ints_set(ints_set(ints_set(ints_set(s, 7900, pos), 7901, ok), 7902, done), 7903, cnt);

fn __l_scan_byte_eval(s:ints, pos:int, ok:int, done:int, cnt:int, buf_len:int) -> ints =
  (ok == 0) ? s :
  ((done == 1) ? s :
   ((pos >= buf_len) ? __l_set_scan(s, pos, 0, 1, cnt) :
    ((b_at(s, pos) == 0) ? __l_set_scan(s, pos + 1, 1, 1, cnt) :
     ((in_range(b_at(s, pos), 32, 126) == 1) ?
       __l_set_scan(s, pos + 1, 1, 0, cnt + 1) :
       __l_set_scan(s, pos, 0, 1, cnt)))));

fn __l_scan_step(s:ints, buf_len:int) -> ints =
  __l_scan_byte_eval(
    s,
    ints_get(s, 7900, 0),
    ints_get(s, 7901, 0),
    ints_get(s, 7902, 0),
    ints_get(s, 7903, 0),
    buf_len
  );

fn __l_scan4(s:ints, buf_len:int) -> ints =
  __l_scan_step(__l_scan_step(__l_scan_step(__l_scan_step(s, buf_len), buf_len), buf_len), buf_len);

fn __l_scan16(s:ints, buf_len:int) -> ints =
  __l_scan4(__l_scan4(__l_scan4(__l_scan4(s, buf_len), buf_len), buf_len), buf_len);

fn __l_scan64(s:ints, buf_len:int) -> ints =
  __l_scan16(__l_scan16(__l_scan16(__l_scan16(s, buf_len), buf_len), buf_len), buf_len);

fn __l_finish_str(s:ints) -> ints =
  (ints_get(s, 7901, 0) == 0) ? s :
  ((ints_get(s, 7902, 0) == 0) ? __l_set_scan(s, ints_get(s, 7900, 0), 0, 0, 0) :
   __l_set_scan(s, ints_get(s, 7900, 0), 1, 0, 0));

fn __l_scan_one_str(s:ints, buf_len:int) -> ints =
  __l_finish_str(__l_scan64(s, buf_len));

fn __l_check_data_fit(s:ints, buf_len:int) -> ints =
  (ints_get(s, 7901, 0) == 0) ? s :
  (((be32_pos(s, 12) * 16) <= (buf_len - ints_get(s, 7900, 0))) ?
    s :
    __l_set_scan(s, ints_get(s, 7900, 0), 0, 0, 0));

fn __l_validate_ym_state(s:ints, buf_len:int) -> ints =
  (buf_len < 34) ? __l_set_scan(s, 0, 0, 0, 0) :
  ((check_magic(s) == 0) ? __l_set_scan(s, 0, 0, 0, 0) :
  ((check_leonard(s) == 0) ? __l_set_scan(s, 0, 0, 0, 0) :
  ((check_hdr_fields(s) == 0) ? __l_set_scan(s, 0, 0, 0, 0) :
   __l_check_data_fit(
     __l_scan_one_str(
       __l_scan_one_str(
         __l_scan_one_str(__l_set_scan(s, 34, 1, 0, 0), buf_len),
         buf_len),
       buf_len),
     buf_len))));

fn __l_put_u16_be(s:ints, off:int, v:int) -> ints =
  ints_set(ints_set(s, off, (v / 256) % 256), off + 1, v % 256);

fn __l_put_u32_be(s:ints, off:int, v:int) -> ints =
  ints_set(
    ints_set(
      ints_set(
        ints_set(s, off, (v / 16777216) % 256),
        off + 1, (v / 65536) % 256
      ),
      off + 2, (v / 256) % 256
    ),
    off + 3, v % 256
  );

fn __l_z16(s:ints, off:int) -> ints =
  __l_put_u32_be(
    __l_put_u32_be(
      __l_put_u32_be(
        __l_put_u32_be(s, off, 0),
        off + 4, 0),
      off + 8, 0),
    off + 12, 0);

fn __l_clear64(s:ints) -> ints =
  __l_z16(__l_z16(__l_z16(__l_z16(s, 0), 16), 32), 48);

// Seed valid YM6! (ver_ch=54) or YM5! (ver_ch=53) with title="A", author="B", comment="C" (offsets 34..39 -> data at 40)
// Default: frame_count=4 (64 bytes data -> min buf_len=104), master_clock=2000000, player_freq=50, loop=0
fn seed_ym(s:ints, ver_ch:int, frames:int, clock:int, freq:int, loop_f:int) -> ints =
  ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(
    __l_put_u16_be(
      __l_put_u32_be(
        __l_put_u16_be(
          __l_put_u32_be(
            __l_put_u16_be(
              __l_put_u32_be(
                __l_put_u32_be(
                  ints_set(ints_set(ints_set(ints_set(
                  ints_set(ints_set(ints_set(ints_set(
                  ints_set(ints_set(ints_set(ints_set(__l_clear64(s),
                    0, 89), 1, 77), 2, ver_ch), 3, 33),
                    4, 76), 5, 101), 6, 79), 7, 110),
                    8, 65), 9, 114), 10, 68), 11, 33),
                  12, frames),
                16, 1),
              20, 0),
            22, clock),
          26, freq),
        28, loop_f),
      32, 0),
    34, 65), 35, 0), 36, 66), 37, 0), 38, 67), 39, 0);

fn seed_valid(s:ints) -> ints = seed_ym(s, 54, 4, 2000000, 50, 0);

fn __l_write_res(s:ints, idx:int, ok:int, tot:int, pas:int, fal:int) -> ints =
  ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(
    s,
    8000 + idx, ok),
    7937, tot),
    7938, pas),
    7939, fal),
    7940, idx),
    7941, ok);

fn __l_record_res(s:ints, idx:int, ok:int) -> ints =
  __l_write_res(s, idx, ok,
    ints_get(s, 7937, 0) + 1,
    ints_get(s, 7938, 0) + ok,
    ints_get(s, 7939, 0) + (1 - ok));

fn __l_check_res(s:ints, idx:int, exp:int) -> ints =
  __l_record_res(s, idx, (ints_get(s, 7901, 0) == exp) ? 1 : 0);

fn __l_run_one(s:ints, idx:int, buf_len:int, exp:int) -> ints =
  __l_check_res(__l_validate_ym_state(s, buf_len), idx, exp);

// Batch 1: valid YM5!/YM6!, boundary clocks/freqs/digidrums/empty strings (tests 0..11)
fn t00(s:ints) -> ints = __l_run_one(seed_valid(s), 0, 104, 1);
fn t01(s:ints) -> ints = __l_run_one(seed_valid(s), 1, 256, 1);
fn t02(s:ints) -> ints = __l_run_one(seed_ym(s, 53, 4, 2000000, 50, 0), 2, 104, 1);
fn t03(s:ints) -> ints = __l_run_one(seed_ym(s, 54, 1, 1000000, 1, 0), 3, 56, 1);
fn t04(s:ints) -> ints = __l_run_one(seed_ym(s, 54, 1, 4000000, 200, 0), 4, 56, 1);
fn t05(s:ints) -> ints = __l_run_one(seed_ym(s, 54, 4, 2000000, 50, 3), 5, 104, 1);
fn t06(s:ints) -> ints = __l_run_one(__l_put_u16_be(seed_valid(s), 20, 64), 6, 104, 1);
fn t07(s:ints) -> ints = __l_run_one(__l_put_u32_be(seed_valid(s), 16, 0), 7, 104, 1);
fn t08(s:ints) -> ints = __l_run_one(ints_set(ints_set(ints_set(seed_valid(s), 34, 0), 36, 0), 38, 0), 8, 104, 1);
fn t09(s:ints) -> ints = __l_run_one(ints_set(seed_valid(s), 34, 126), 9, 104, 1);
fn t10(s:ints) -> ints = __l_run_one(seed_ym(s, 53, 10, 1773400, 60, 9), 10, 200, 1);
fn t11(s:ints) -> ints = __l_run_one(seed_ym(s, 54, 2, 2000000, 50, 1), 11, 72, 1);

// Batch 2: truncation, bad magic, bad "LeOnArD!" (tests 12..23)
fn t12(s:ints) -> ints = __l_run_one(seed_valid(s), 12, 0, 0);
fn t13(s:ints) -> ints = __l_run_one(seed_valid(s), 13, 33, 0);
fn t14(s:ints) -> ints = __l_run_one(seed_valid(s), 14, 34, 0);
fn t15(s:ints) -> ints = __l_run_one(seed_valid(s), 15, 39, 0);
fn t16(s:ints) -> ints = __l_run_one(seed_valid(s), 16, 103, 0);
fn t17(s:ints) -> ints = __l_run_one(ints_set(seed_valid(s), 0, 121), 17, 104, 0);
fn t18(s:ints) -> ints = __l_run_one(ints_set(seed_valid(s), 2, 52), 18, 104, 0);
fn t19(s:ints) -> ints = __l_run_one(ints_set(seed_valid(s), 2, 55), 19, 104, 0);
fn t20(s:ints) -> ints = __l_run_one(ints_set(seed_valid(s), 3, 63), 20, 104, 0);
fn t21(s:ints) -> ints = __l_run_one(ints_set(seed_valid(s), 4, 108), 21, 104, 0);
fn t22(s:ints) -> ints = __l_run_one(ints_set(seed_valid(s), 8, 97), 22, 104, 0);
fn t23(s:ints) -> ints = __l_run_one(ints_set(seed_valid(s), 11, 63), 23, 104, 0);

// Batch 3: frame_count, digidrum, clock, freq, loop, future_data, bit-31 (tests 24..37)
fn t24(s:ints) -> ints = __l_run_one(__l_put_u32_be(seed_valid(s), 12, 0), 24, 104, 0);
fn t25(s:ints) -> ints = __l_run_one(__l_put_u32_be(seed_valid(s), 12, 16385), 25, 300000, 0);
fn t26(s:ints) -> ints = __l_run_one(ints_set(seed_valid(s), 12, 128), 26, 104, 0);
fn t27(s:ints) -> ints = __l_run_one(__l_put_u16_be(seed_valid(s), 20, 65), 27, 104, 0);
fn t28(s:ints) -> ints = __l_run_one(__l_put_u32_be(seed_valid(s), 22, 999999), 28, 104, 0);
fn t29(s:ints) -> ints = __l_run_one(__l_put_u32_be(seed_valid(s), 22, 4000001), 29, 104, 0);
fn t30(s:ints) -> ints = __l_run_one(ints_set(seed_valid(s), 22, 128), 30, 104, 0);
fn t31(s:ints) -> ints = __l_run_one(__l_put_u16_be(seed_valid(s), 26, 0), 31, 104, 0);
fn t32(s:ints) -> ints = __l_run_one(__l_put_u16_be(seed_valid(s), 26, 201), 32, 104, 0);
fn t33(s:ints) -> ints = __l_run_one(__l_put_u32_be(seed_valid(s), 28, 4), 33, 104, 0);
fn t34(s:ints) -> ints = __l_run_one(__l_put_u32_be(seed_valid(s), 28, 10), 34, 104, 0);
fn t35(s:ints) -> ints = __l_run_one(ints_set(seed_valid(s), 28, 128), 35, 104, 0);
fn t36(s:ints) -> ints = __l_run_one(__l_put_u16_be(seed_valid(s), 32, 1), 36, 104, 0);
fn t37(s:ints) -> ints = __l_run_one(__l_put_u16_be(seed_valid(s), 32, 256), 37, 104, 0);

// Batch 4: metadata string ASCII / NUL-termination / anti-bomb guards (tests 38..47)
fn t38(s:ints) -> ints = __l_run_one(ints_set(seed_valid(s), 34, 1), 38, 104, 0);
fn t39(s:ints) -> ints = __l_run_one(ints_set(seed_valid(s), 34, 127), 39, 104, 0);
fn t40(s:ints) -> ints = __l_run_one(ints_set(seed_valid(s), 36, 10), 40, 104, 0);
fn t41(s:ints) -> ints = __l_run_one(ints_set(seed_valid(s), 36, 128), 41, 104, 0);
fn t42(s:ints) -> ints = __l_run_one(ints_set(seed_valid(s), 38, 31), 42, 104, 0);
fn t43(s:ints) -> ints = __l_run_one(ints_set(seed_valid(s), 38, 255), 43, 104, 0);
fn t44(s:ints) -> ints = __l_run_one(ints_set(seed_valid(s), 39, 68), 44, 104, 0);
fn t45(s:ints) -> ints = __l_run_one(ints_set(seed_valid(s), 35, 65), 45, 104, 0);
fn t46(s:ints) -> ints = __l_run_one(ints_set(seed_valid(s), 37, 65), 46, 104, 0);
fn t47(s:ints) -> ints = __l_run_one(seed_ym(s, 54, 16384, 2000000, 50, 0), 47, 1024, 0);

fn run_b1(s:ints) -> ints = t11(t10(t09(t08(t07(t06(t05(t04(t03(t02(t01(t00(s))))))))))));
fn run_b2(s:ints) -> ints = t23(t22(t21(t20(t19(t18(t17(t16(t15(t14(t13(t12(s))))))))))));
fn run_b3(s:ints) -> ints = t37(t36(t35(t34(t33(t32(t31(t30(t29(t28(t27(t26(t25(t24(s))))))))))))));
fn run_b4(s:ints) -> ints = t47(t46(t45(t44(t43(t42(t41(t40(t39(t38(s))))))))));

// Summary tag: magic_tag = 0x594D3621 ("YM6!" = 1498232353), all_ok = 1
fn finalize_summary(s:ints) -> ints =
  ints_set(ints_set(ints_set(s, 7936, 0), 7942, 1498232353), 7943, (ints_get(s, 7939, 0) == 0) ? 1 : 0);

fn init_summary(s:ints) -> ints =
  ints_set(ints_set(ints_set(ints_set(s, 7936, 0), 7937, 0), 7938, 0), 7939, 0);

fn main(s:ints) -> ints =
  finalize_summary(run_b4(run_b3(run_b2(run_b1(init_summary(s))))));
